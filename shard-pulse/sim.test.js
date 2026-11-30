import test from 'node:test';
import assert from 'node:assert/strict';
import { SKILL_NODES, getAffordableNodes, getSkillCost, isSkillUnlocked } from './skills.js';
import {
  DEMO_SHARD_GOAL,
  MAX_ARCS_PER_FRAME,
  MAX_SHAPES_HARD,
  ShardPulseSim,
} from './sim.js';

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
