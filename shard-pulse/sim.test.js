import test from 'node:test';
import assert from 'node:assert/strict';
import { SKILL_NODES, getAffordableNodes, getSkillCost, isSkillUnlocked } from './skills.js';
import {
  DEMO_SHARD_GOAL,
  MAX_ARCS_PER_FRAME,
  MAX_SHAPES_HARD,
  ShardPulseSim,
} from './sim.js';
import { hudDisplay } from './rewards.js';

function makeDeterministicRng(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

test('v2 skill tree has 15 nodes with multiplicative scaling and exact Run 1 affordability', () => {
  assert.equal(SKILL_NODES.length, 15);
  assert.equal(getSkillCost('C0', 0), 5);
  assert.equal(getSkillCost('A1', 0), 12);
  assert.equal(getSkillCost('B1', 0), 15);
  assert.equal(getSkillCost('T2', 3), Infinity);
});

test('0-second onboarding state machine freezes timer until first hit and highlights guide cube', () => {
  const sim = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(1) });
  assert.equal(sim.phase, 'arena');
  assert.equal(sim.onboarding, 'wait_move');
  assert.equal(sim.shapes.length, 12);
  assert.ok(sim.guideShapeId !== null);
  assert.equal(sim.timerStarted, false);
  assert.equal(sim.timeLeft, 30);

  for (let i = 0; i < 60; i++) sim.step(1 / 60);
  assert.equal(sim.timerStarted, false);
  assert.equal(sim.timeLeft, 30);

  const target = sim.shapes[0];
  sim.setCursor(target.x, target.y, true);
  sim.step(0.05);
  assert.equal(sim.timerStarted, true);
  assert.equal(sim.onboarding, 'first_hit');
});

test('Forced-magnet failsafe prevents orbiting shards from ever getting stuck', () => {
  const sim = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(3) });
  sim.setCursor(100, 100, true);
  sim._spawnShardPickup(860, 560, 7, '#22E5FF');
  const before = sim.shards;

  // Whip cursor back and forth for 1.6s — failsafe must still collect shard!
  for (let i = 0; i < 96; i++) {
    sim.setCursor(i % 2 === 0 ? 100 : 860, i % 2 === 0 ? 100 : 560, true);
    sim.step(1 / 60);
  }
  assert.equal(sim.shards, before + 7, 'Forced magnet failsafe must guarantee collection by 1.45s');
});

test('Hard shape cap (54), per-frame Chain Arc budget (10), and boundary clamping hold under stress', () => {
  const sim = new ShardPulseSim({ width: 800, height: 600, rng: makeDeterministicRng(5) });
  sim.shards = 100000;
  for (const id of ['C0', 'A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'E1', 'E2', 'E3']) {
    while (sim.buySkill(id)) {}
  }
  sim.startRun(false);
  // Spawn up to overflow and verify hard cap
  for (let i = 0; i < 80; i++) sim._spawnShape('splitter');
  assert.ok(sim.shapes.length <= MAX_SHAPES_HARD, `Shapes exceeded hard cap: ${sim.shapes.length}`);

  // Corrupt an orb position & NaN velocity and verify strict boundary clamping recovers cleanly
  sim.orbs[0].x = -500;
  sim.orbs[0].y = 9999;
  sim.orbs[0].vx = Number.NaN;
  sim.setCursor(sim.shapes[0].x, sim.shapes[0].y, true);
  sim.step(0.05);

  assert.ok(sim.arcsThisFrame <= MAX_ARCS_PER_FRAME);
  for (const orb of sim.orbs) {
    assert.ok(orb.x >= 0 && orb.x <= sim.width, `Orb X out of bounds: ${orb.x}`);
    assert.ok(orb.y >= 0 && orb.y <= sim.height, `Orb Y out of bounds: ${orb.y}`);
    assert.ok(Number.isFinite(orb.vx) && Number.isFinite(orb.vy));
  }
});

test('Chill Mode, Auto-Pause, Hide Numbers, and Schema v1->v2 save migration work cleanly', () => {
  const sim = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(7) });
  sim.setSetting('chillMode', true);
  assert.equal(sim.timeLeft, 40, 'Chill Mode adds +10s base duration');
  sim.setSetting('hideNumbers', true);
  sim.setSetting('reducedFx', true);

  // Auto-pause freezes timer cleanly
  sim.setCursor(sim.shapes[0].x, sim.shapes[0].y, true);
  sim.step(0.05);
  const frozenTime = sim.timeLeft;
  sim.setPaused(true);
  for (let i = 0; i < 60; i++) sim.step(1 / 60);
  assert.equal(sim.timeLeft, frozenTime, 'Paused arena must not tick countdown');
  sim.setPaused(false);

  // Test v1 save migration + corrupted NaN sanitization
  const v1Save = {
    v: 1,
    shards: 120,
    lifetimeShards: 350,
    levels: { C0: 2, B1: 1, A1: 999, BAD: 'oops' },
    runCount: 3,
    bestRunShards: 'NaN',
  };
  assert.equal(sim.importSave(v1Save), true);
  assert.equal(sim.shards, 120);
  assert.equal(sim.levels.C0, 2);
  assert.equal(sim.levels.A1, 5, 'Out-of-range level must clamp to maxLevel');
  assert.equal(sim.bestRunShards, 0);
  assert.equal(sim.exportSave().v, 2);
});

test('15-run full progression audit verifies Run 1 >= 20 shards and Demo Completion within ~12-15 runs', () => {
  const sim = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(21) });
  const priority = ['C0', 'B1', 'E1', 'A1', 'A2', 'B2', 'E2', 'A3', 'E3', 'A4', 'B3', 'T1', 'B4', 'E4', 'T2'];
  const snapshots = {};

  for (let run = 1; run <= 15; run++) {
    // Active sweep simulation: cursor smoothly tracks nearest shape
    let steps = 0;
    while (sim.phase === 'arena' && steps < 4000) {
      if (sim.shapes.length > 0) {
        const target = sim.shapes[0];
        sim.setCursor(target.x, target.y, true);
      }
      sim.step(1 / 30);
      steps++;
    }
    if (sim.phase === 'overtime_prompt') sim.endRun(false);
    if (sim.purchasesBlocked()) sim.skipDoubleRun();

    const runEarned = sim.lastRunSummary.shards;
    let bought = [];
    // Buy greedily from priority order (always buy cheapest affordable unlocked from priority)
    for (let pass = 0; pass < 12; pass++) {
      const affordable = getAffordableNodes(sim.levels, sim.shards);
      if (affordable.length === 0) break;
      affordable.sort((a, b) => {
        const ca = getSkillCost(a, sim.levels[a] || 0);
        const cb = getSkillCost(b, sim.levels[b] || 0);
        return ca - cb || priority.indexOf(a) - priority.indexOf(b);
      });
      const pick = affordable[0];
      if (sim.buySkill(pick)) bought.push(pick);
    }

    if ([1, 3, 6, 10, 15].includes(run)) {
      snapshots[run] = {
        runEarned,
        lifetime: sim.lifetimeShards,
        boughtCount: bought.length,
        totalLevels: Object.values(sim.levels).reduce((a, b) => a + b, 0),
        orbs: sim.levels.B1,
        lasers: sim.levels.B4,
      };
    }
    sim.startRun(false);
  }

  console.log('# Progression Audit Snapshots:', JSON.stringify(snapshots));
  assert.ok(snapshots[1].runEarned >= 20, `Run 1 must earn >= 20 shards, got ${snapshots[1].runEarned}`);
  assert.ok(snapshots[1].boughtCount >= 2, `Run 1 must buy >= 2 upgrades, got ${snapshots[1].boughtCount}`);
  assert.ok(snapshots[6].runEarned >= 150, `Run 6 should ramp >= 150/run, got ${snapshots[6].runEarned}`);
  assert.ok(
    snapshots[15].lifetime >= DEMO_SHARD_GOAL,
    `15 runs should reach ${DEMO_SHARD_GOAL} lifetime shards, got ${snapshots[15].lifetime}`
  );
});

test('Mid-run skill tree view pauses run without settling and preserves timer/state until explicit settle', () => {
  const sim = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(11) });

  // Play enough to trigger first hit, kill at least one shape, and earn shards
  for (let i = 0; i < 120; i++) {
    if (sim.shapes.length > 0) {
      sim.setCursor(sim.shapes[0].x, sim.shapes[0].y, true);
    }
    sim.step(1 / 30);
  }
  assert.equal(sim.phase, 'arena');
  assert.equal(sim.timerStarted, true);
  assert.ok(sim.runShards > 0, 'Expected earned shards mid-run');
  assert.equal(sim.runCount, 0);

  const timeBefore = sim.timeLeft;
  const runShardsBefore = sim.runShards;
  const killsBefore = sim.runKills;
  const shapesBefore = sim.shapes.length;

  // Open skill tree mid-run: must freeze arena and NOT settle
  assert.equal(sim.openInRunSkillTree(), true);
  assert.equal(sim.phase, 'arena');
  assert.equal(sim.inRunTreeOpen, true);
  assert.equal(sim.paused, true);
  assert.equal(sim.runCount, 0);
  assert.equal(sim.lastRunSummary, null);
  assert.equal(sim.canOfferDoubleRun(), false);
  assert.equal(sim.buySkill('C0'), false, 'Mid-run skill tree preview must not buy before settlement');

  // Stepping while tree is open must not advance timer or state
  for (let i = 0; i < 120; i++) sim.step(1 / 60);
  assert.equal(sim.timeLeft, timeBefore);
  assert.equal(sim.runShards, runShardsBefore);
  assert.equal(sim.runKills, killsBefore);
  assert.equal(sim.shapes.length, shapesBefore);

  // Close mid-run skill tree: run resumes cleanly from preserved timer
  assert.equal(sim.closeInRunSkillTree(), true);
  assert.equal(sim.inRunTreeOpen, false);
  assert.equal(sim.paused, false);
  assert.equal(sim.phase, 'arena');
  sim.step(0.05);
  assert.ok(sim.timeLeft < timeBefore, 'Timer should resume after closing mid-run skill tree');

  // Explicit settle action ends and records Game 1
  assert.equal(sim.endRun(true), true);
  assert.equal(sim.phase, 'tree');
  assert.equal(sim.runCount, 1);
  assert.ok(sim.lastRunSummary && sim.lastRunSummary.baseShards >= runShardsBefore);
});

test('Intro/tutorial skill tree view and empty-run abort do not record Game 1', () => {
  const sim = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(13) });
  assert.equal(sim.runCount, 0);
  assert.equal(sim.onboarding, 'wait_move');
  assert.equal(sim.timerStarted, false);
  assert.equal(sim.hasRealPlay(), false);

  // Opening and closing skill tree during intro must not count a run
  assert.equal(sim.openInRunSkillTree(), true);
  for (let i = 0; i < 60; i++) sim.step(1 / 60);
  assert.equal(sim.runCount, 0);
  assert.equal(sim.lastRunSummary, null);
  assert.equal(sim.recentRuns.length, 0);

  assert.equal(sim.closeInRunSkillTree(), true);
  assert.equal(sim.phase, 'arena');
  assert.equal(sim.onboarding, 'wait_move');
  assert.equal(sim.timerStarted, false);
  assert.equal(sim.timeLeft, 30);

  // Aborting an unstarted tutorial run via endRun(true) must not record Game 1
  assert.equal(sim.endRun(true), false);
  assert.equal(sim.phase, 'arena');
  assert.equal(sim.runCount, 0);
  assert.equal(sim.recentRuns.length, 0);
  assert.equal(sim.lastRunSummary, null);

  // After real play begins, settling genuinely counts as Game 1
  sim.setCursor(sim.shapes[0].x, sim.shapes[0].y, true);
  sim.step(0.05);
  assert.equal(sim.hasRealPlay(), true);
  assert.equal(sim.endRun(true), true);
  assert.equal(sim.phase, 'tree');
  assert.equal(sim.runCount, 1);
});

test('Manual pause and settings pause freeze the timer independently and compose cleanly', () => {
  const sim = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(17) });
  sim.setCursor(sim.shapes[0].x, sim.shapes[0].y, true);
  sim.step(0.05);
  assert.equal(sim.timerStarted, true);

  // Manual pause freezes timer
  const t1 = sim.timeLeft;
  sim.setPauseReason('manual', true);
  assert.equal(sim.paused, true);
  for (let i = 0; i < 60; i++) sim.step(1 / 60);
  assert.equal(sim.timeLeft, t1, 'Manual pause must freeze countdown');
  sim.setPauseReason('manual', false);
  assert.equal(sim.paused, false);
  sim.step(0.05);
  assert.ok(sim.timeLeft < t1, 'Timer must resume after clearing manual pause');

  // Settings panel freezes timer
  const t2 = sim.timeLeft;
  sim.setPauseReason('settings', true);
  assert.equal(sim.paused, true);
  for (let i = 0; i < 60; i++) sim.step(1 / 60);
  assert.equal(sim.timeLeft, t2, 'Opening settings must freeze countdown');

  // Overlapping pause reasons: clearing settings while manual pause is active must stay paused
  sim.setPauseReason('manual', true);
  sim.setPauseReason('settings', false);
  assert.equal(sim.paused, true);
  for (let i = 0; i < 30; i++) sim.step(1 / 60);
  assert.equal(sim.timeLeft, t2, 'Clearing settings must not unfreeze an active manual pause');

  sim.setPauseReason('manual', false);
  assert.equal(sim.paused, false);
  sim.step(0.05);
  assert.ok(sim.timeLeft < t2, 'Timer must resume once all pause reasons are cleared');
});

test('2X shards doubles the immutable settlement snapshot regardless of post-settlement spending and blocks double grants', () => {
  const sim = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(29) });

  // Run 1: play until we have enough shards to buy multiple upgrades
  let steps = 0;
  while (sim.phase === 'arena' && steps < 2000) {
    if (sim.shapes.length > 0) sim.setCursor(sim.shapes[0].x, sim.shapes[0].y, true);
    sim.step(1 / 30);
    steps++;
  }
  if (sim.phase === 'overtime_prompt') sim.endRun(false);
  assert.equal(sim.phase, 'tree');

  const settledRunShards = sim.lastRunSummary.baseShards;
  assert.ok(settledRunShards >= 20, `Expected >= 20 shards in Run 1, got ${settledRunShards}`);
  assert.equal(sim.canOfferDoubleRun(), true);
  assert.equal(sim.purchasesBlocked(), true);
  assert.equal(sim.getDoubleRunPayout(), settledRunShards);

  // v1: purchases stay locked until the 2X offer is resolved. The payout is the
  // unspent settlement packet, which is the full snapshot when nothing was spent.
  assert.equal(sim.buySkill('C0'), false);
  const bonus = sim.applyDoubleRun();
  assert.equal(bonus, settledRunShards);
  assert.equal(sim.shards, settledRunShards * 2);
  assert.equal(sim.lifetimeShards, settledRunShards * 2);
  assert.equal(sim.lastRunSummary.doubleClaimed, true);
  assert.equal(sim.canOfferDoubleRun(), false);
  assert.equal(sim.purchasesBlocked(), false);
  assert.equal(sim.buySkill('C0'), true);

  // Second 2X claim for the same settlement must be rejected
  assert.equal(sim.applyDoubleRun(), 0);
  assert.equal(sim.shards, settledRunShards * 2 - 5);

  // Carryover wallet: Run 2 starts with banked shards. 2X adds only that run's packet.
  sim.shards = 200;
  sim.startRun(false);
  assert.equal(sim.canOfferDoubleRun(), false);
  assert.equal(sim.applyDoubleRun(), 0);

  steps = 0;
  while (sim.phase === 'arena' && steps < 2500) {
    if (sim.shapes.length > 0) sim.setCursor(sim.shapes[0].x, sim.shapes[0].y, true);
    sim.step(1 / 30);
    steps++;
  }
  if (sim.phase === 'overtime_prompt') sim.endRun(false);
  assert.equal(sim.phase, 'tree');

  const run2Snapshot = sim.lastRunSummary.baseShards;
  assert.ok(run2Snapshot > 0);
  const walletBefore = sim.shards;
  assert.equal(walletBefore, 200 + run2Snapshot);
  if (sim.purchasesBlocked()) assert.equal(sim.buySkill('A1'), false);

  const bonus2 = sim.applyDoubleRun();
  assert.equal(bonus2, run2Snapshot);
  assert.equal(sim.shards, walletBefore + run2Snapshot);
  assert.equal(sim.applyDoubleRun(), 0);
});

test('2X only doubles the unspent settlement packet and a skip unlocks purchases', () => {
  const sim = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(31) });
  let steps = 0;
  while (sim.phase === 'arena' && steps < 2000) {
    if (sim.shapes.length > 0) sim.setCursor(sim.shapes[0].x, sim.shapes[0].y, true);
    sim.step(1 / 30);
    steps++;
  }
  if (sim.phase === 'overtime_prompt') sim.endRun(false);
  const settled = sim.lastRunSummary.baseShards;
  assert.equal(sim.purchasesBlocked(), true);

  // Forced spend of part of the packet: double the remainder only, never refund.
  sim.lastRunSummary.packetRemaining = settled - 20;
  sim.shards -= 20;
  assert.equal(sim.getDoubleRunPayout(), settled - 20);
  const bonus = sim.applyDoubleRun();
  assert.equal(bonus, settled - 20);
  assert.equal(sim.shards, settled - 20 + (settled - 20));
  assert.equal(sim.applyDoubleRun(), 0);

  sim.shards = 30;
  sim.startRun(false);
  steps = 0;
  while (sim.phase === 'arena' && steps < 2000) {
    if (sim.shapes.length > 0) sim.setCursor(sim.shapes[0].x, sim.shapes[0].y, true);
    sim.step(1 / 30);
    steps++;
  }
  if (sim.phase === 'overtime_prompt') sim.endRun(false);
  if (sim.purchasesBlocked()) {
    assert.equal(sim.skipDoubleRun(), true);
    assert.equal(sim.purchasesBlocked(), false);
    assert.equal(sim.applyDoubleRun(), 0);
    assert.equal(sim.buySkill('C0'), true);
  }
});

test('Clear is 63/63 only — 10000 lifetime shards do not clear', () => {
  const sim = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(4) });
  let clears = 0;
  sim.events.onCoreClear = () => {
    clears += 1;
  };
  sim.lifetimeShards = 10000;
  sim.shards = 10000;
  assert.equal(sim.checkCoreClear(), false);
  assert.equal(sim.clearShown, false);
  assert.equal(clears, 0);

  for (const node of SKILL_NODES) sim.levels[node.id] = node.maxLevel;
  assert.equal(sim.checkCoreClear(), true);
  assert.equal(sim.clearShown, true);
  assert.equal(sim.endlessMode, true);
  assert.equal(clears, 1);
  assert.equal(sim.checkCoreClear(), false);
  assert.equal(clears, 1);
});

test('+15s offers without Overdrive; skip and a failed claim grant no time', () => {
  const sim = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(8) });
  sim.runCount = 0;
  sim.timerStarted = true;
  sim.timeLeft = 0.01;
  sim.step(0.05);
  assert.equal(sim.phase, 'tree', 'Run 1 must settle instead of offering +15s');

  const prompt = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(8) });
  prompt.runCount = 2;
  prompt.timerStarted = true;
  prompt.timeLeft = 0.02;
  prompt.overdriveTimer = 0;
  prompt.stats.overdriveLevel = 0;
  prompt.phase = 'arena';
  prompt.paused = false;
  prompt.step(0.05);
  assert.equal(prompt.phase, 'overtime_prompt');
  assert.equal(prompt.skipOvertime(), true);
  assert.equal(prompt.phase, 'tree');
  assert.notEqual(prompt.timeLeft, 15);

  const granted = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(8) });
  granted.runCount = 2;
  granted.timerStarted = true;
  granted.timeLeft = 0.02;
  granted.stats.overdriveLevel = 0;
  granted.overdriveTimer = 0;
  granted.phase = 'arena';
  granted.step(0.05);
  assert.equal(granted.claimOvertime(), true);
  assert.equal(granted.timeLeft, 15);
  assert.equal(granted.overdriveTimer, 0);
  assert.equal(granted.freeClaims.overtime, 1);
  granted.freeClaims.overtime = 5;
  granted.phase = 'overtime_prompt';
  granted.overtimeUsedThisRun = false;
  assert.equal(granted.claimOvertime(), false);

  const burst = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(8) });
  burst.runCount = 2;
  burst.timerStarted = true;
  burst.timeLeft = 0.02;
  burst.stats.overdriveLevel = 1;
  burst.stats.overdriveDuration = 6;
  burst.overdriveTimer = 0;
  burst.phase = 'arena';
  burst.step(0.05);
  assert.equal(burst.claimOvertime(), true);
  assert.equal(burst.overdriveTimer, 6);
});

test('Laser trial is once per save, persisted, and has no convert path', () => {
  const sim = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(9) });
  sim.setCursor(sim.shapes[0].x, sim.shapes[0].y, true);
  sim.step(0.05);
  assert.equal(sim.openInRunSkillTree(), true);
  assert.equal(sim.claimLaser(), false);
  assert.equal(sim.claimDoubleRun(), 0);
  assert.equal(sim.runCount, 0);
  sim.closeInRunSkillTree();

  assert.equal(sim.endRun(true), true);
  assert.equal(sim.claimLaser(), true);
  assert.equal(sim.freeClaims.laser, 1);
  assert.equal(sim.claimLaser(), false);
  const raw = sim.exportSave();
  assert.equal(raw.trialClaimed, true);
  assert.equal(raw.trialLaserRuns, 1);

  const loaded = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(9) });
  assert.equal(loaded.importSave(raw), true);
  assert.equal(loaded.trialClaimed, true);
  assert.equal(loaded.lasers.length, 2);
  assert.equal(loaded.canOfferLaser(), false);
  assert.equal(loaded.claimLaser(), false);
  assert.equal(loaded.exportSave().trialLaserRuns, 0);
});

test('Convert pays from the pre-run bank and does not spend a free-claim', () => {
  const sim = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(12) });
  let steps = 0;
  while (sim.phase === 'arena' && steps < 2000) {
    if (sim.shapes.length > 0) sim.setCursor(sim.shapes[0].x, sim.shapes[0].y, true);
    sim.step(1 / 30);
    steps++;
  }
  if (sim.phase === 'overtime_prompt') sim.endRun(false);
  assert.equal(sim.canOfferDoubleRun(), true);
  sim.preRunBank = 0;
  assert.equal(sim.convertDoubleRun(), 0);
  assert.equal(sim.canOfferDoubleRun(), true);

  sim.preRunBank = 80;
  sim.shards += 80;
  const claimsBefore = sim.freeClaims.double;
  const bonus = sim.convertDoubleRun();
  assert.ok(bonus > 0);
  assert.equal(sim.freeClaims.double, claimsBefore);
  assert.equal(sim.canOfferDoubleRun(), false);
});

test('v2 save migration keeps shards and levels and defaults ship fields', () => {
  const sim = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(14) });
  const v2 = {
    v: 2,
    shards: 400,
    lifetimeShards: 900,
    levels: { C0: 3, B1: 2 },
    runCount: 4,
    bestRunShards: 80,
    recentRuns: [10, 40, 80],
    demoCompleteShown: true,
    endlessMode: false,
    settings: { chillMode: true, hideNumbers: true, reducedFx: false, muted: true },
  };
  assert.equal(sim.importSave(v2), true);
  assert.equal(sim.shards, 400);
  assert.equal(sim.levels.C0, 3);
  assert.equal(sim.levels.B1, 2);
  assert.equal(sim.levels.A1, 0);
  assert.equal(sim.runCount, 4);
  assert.equal(sim.bestRunShards, 80);
  assert.equal(sim.settings.chillMode, true);
  assert.equal(sim.settings.muted, true);
  assert.equal(sim.clearShown, false);
  assert.equal(sim.trialClaimed, false);
  assert.equal(sim.freeClaims.double, 0);
  assert.equal(sim.freeClaims.overtime, 0);
  assert.equal(sim.freeClaims.laser, 0);
  const round = sim.exportSave();
  assert.equal(round.v, 2);
  assert.equal(round.shards, 400);
  assert.equal(round.levels.C0, 3);

  const full = { ...v2, demoCompleteShown: true, levels: {} };
  for (const node of SKILL_NODES) full.levels[node.id] = node.maxLevel;
  const done = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(14) });
  assert.equal(done.importSave(full), true);
  assert.equal(done.clearShown, true);
  assert.equal(done.endlessMode, true);
  assert.equal(done.levels.T2, 3);
});

test('HUD RUN/BANK match settlement panel after claimDoubleRun and convertDoubleRun', () => {
  const sim = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(41) });
  let steps = 0;
  while (sim.phase === 'arena' && steps < 2500) {
    if (sim.shapes.length > 0) sim.setCursor(sim.shapes[0].x, sim.shapes[0].y, true);
    sim.step(1 / 30);
    steps++;
  }
  if (sim.phase === 'overtime_prompt') sim.endRun(false);
  assert.equal(sim.phase, 'tree');
  const base = sim.lastRunSummary.baseShards;
  assert.ok(base > 0);

  let hud = hudDisplay(sim);
  assert.equal(hud.run, sim.lastRunSummary.shards);
  assert.equal(hud.bank, sim.shards);
  assert.equal(hud.run, base);

  const bonus = sim.claimDoubleRun();
  assert.equal(bonus, base);
  hud = hudDisplay(sim);
  assert.equal(hud.run, sim.lastRunSummary.shards);
  assert.equal(hud.run, base * 2);
  assert.equal(hud.bank, sim.shards);
  assert.equal(hud.bank, base * 2);
  // runShards stays at the pre-double settlement figure; HUD must not use it here.
  assert.equal(sim.runShards, base);
  assert.notEqual(hud.run, sim.runShards);

  // Convert path on a fresh settlement that is 2X-eligible.
  const sim2 = new ShardPulseSim({ width: 960, height: 640, rng: makeDeterministicRng(12) });
  steps = 0;
  while (sim2.phase === 'arena' && steps < 2000) {
    if (sim2.shapes.length > 0) sim2.setCursor(sim2.shapes[0].x, sim2.shapes[0].y, true);
    sim2.step(1 / 30);
    steps++;
  }
  if (sim2.phase === 'overtime_prompt') sim2.endRun(false);
  assert.equal(sim2.canOfferDoubleRun(), true);
  const base2 = sim2.lastRunSummary.baseShards;
  sim2.preRunBank = 80;
  sim2.shards += 80;
  const bankBefore = sim2.shards;
  const cost = Math.max(5, Math.floor(base2 * 0.25));
  const bonus2 = sim2.convertDoubleRun();
  assert.ok(bonus2 > 0);
  hud = hudDisplay(sim2);
  assert.equal(hud.run, sim2.lastRunSummary.shards);
  assert.equal(hud.run, base2 * 2);
  assert.equal(hud.bank, sim2.shards);
  assert.equal(hud.bank, bankBefore + bonus2 - cost);

  // Mid-run preview still uses runShards.
  sim2.startRun(false);
  sim2.runShards = 12;
  sim2.openInRunSkillTree();
  hud = hudDisplay(sim2);
  assert.equal(hud.run, 12);
});
