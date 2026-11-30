import test from 'node:test';
import assert from 'node:assert/strict';
import { SKILL_NODES, getSkillCost, isSkillUnlocked } from './skills.js';
import { DEMO_SHARD_GOAL, ShardPulseSim } from './sim.js';

function makeDeterministicRng(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

test('has all 15 skill nodes with exact GDD base cost formula', () => {
  assert.equal(SKILL_NODES.length, 15);
  assert.equal(getSkillCost('C0', 0), 5);
  assert.equal(getSkillCost('C0', 1), Math.floor(5 * 1.8));
  assert.equal(getSkillCost('B1', 0), 15);
  assert.equal(getSkillCost('B4', 0), 120);
  assert.equal(getSkillCost('T2', 0), 150);
  assert.equal(getSkillCost('T2', 3), Infinity);
});

test('0-second first screen starts with 12 cubes and pauses timer until first hit', () => {
  const sim = new ShardPulseSim({ width: 900, height: 600, rng: makeDeterministicRng(1) });
  assert.equal(sim.phase, 'arena');
  assert.equal(sim.shapes.length, 12);
  assert.ok(sim.shapes.every((s) => s.type === 'cube'));
  assert.equal(sim.timerStarted, false);
  assert.equal(sim.timeLeft, 30);

  // Stepping without touching any shape keeps timer frozen at 30.0s
  for (let i = 0; i < 60; i++) sim.step(1 / 60);
  assert.equal(sim.timerStarted, false);
  assert.equal(sim.timeLeft, 30);

  // Move cursor onto first cube -> triggers damage & starts countdown
  const target = sim.shapes[0];
  sim.setCursor(target.x, target.y, true);
  sim.step(0.05);
  assert.equal(sim.timerStarted, true);
});

test('Run 1 pacing reliably earns >= 20 shards to buy Core Pulse (5) + Auto Orb (15)', () => {
  const sim = new ShardPulseSim({ width: 900, height: 600, rng: makeDeterministicRng(7) });

  // Simulate player actively sweeping cursor toward nearest living shape for 30s
  for (let step = 0; step < 30 * 60 + 20 && sim.phase === 'arena'; step++) {
    if (sim.shapes.length > 0) {
      const target = sim.shapes[0];
      sim.setCursor(target.x, target.y, true);
    }
    sim.step(1 / 60);
  }

  assert.equal(sim.phase, 'tree');
  assert.ok(sim.shards >= 20, `Expected >= 20 shards on Run 1, got ${sim.shards}`);
  assert.equal(sim.buySkill('C0'), true);
  assert.equal(isSkillUnlocked('B1', sim.levels), true);
  assert.equal(sim.buySkill('B1'), true);

  // Run 2 starts with 1 Auto Orb immediately!
  sim.startRun(false);
  assert.equal(sim.orbs.length, 1);
});

test('Splitter Tri splits into 3 mini triangles and Golden Prism grants +3s time', () => {
  const sim = new ShardPulseSim({ width: 900, height: 600, rng: makeDeterministicRng(9) });
  sim.shapes = [];
  const sp = sim._spawnShape('splitter', 450, 300, 0, 0);
  sim._damageShape(sp, 50, { source: 'pulse' });
  const minis = sim.shapes.filter((s) => s.type === 'mini');
  assert.equal(minis.length, 3);

  const beforeTime = sim.timeLeft;
  const prism = sim._spawnShape('prism', 450, 300, 0, 0);
  sim._damageShape(prism, 200, { source: 'pulse' });
  assert.ok(sim.timeLeft >= beforeTime + 2.9);
});

test('Chain Arc, Laser Turret, Overdrive, and Demo Completion work end-to-end', () => {
  let completed = false;
  const sim = new ShardPulseSim({
    width: 900,
    height: 600,
    rng: makeDeterministicRng(11),
    events: {
      onDemoComplete() {
        completed = true;
      },
    },
  });

  sim.shards = 20000;
  sim.lifetimeShards = 20000;
  for (const id of ['C0', 'A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4', 'T1', 'T2']) {
    assert.equal(sim.buySkill(id), true, `Failed to buy ${id}`);
  }
  assert.equal(completed, true);
  assert.ok(sim.lifetimeShards >= DEMO_SHARD_GOAL);

  sim.startRun(false);
  assert.equal(sim.lasers.length, 1);
  assert.equal(sim.orbs.length, 1);

  // Trigger first damage & verify lasers lock on and overdrive triggers at 25 kills
  sim.setCursor(sim.shapes[0].x, sim.shapes[0].y, true);
  sim.step(0.05);
  assert.ok(sim.lasers[0].beamTo !== null);

  for (let i = 0; i < 25; i++) {
    const c = sim._spawnShape('cube', 300 + i * 5, 300, 0, 0);
    sim._damageShape(c, 100, { source: 'pulse' });
  }
  assert.ok(sim.overdriveTimer > 0, 'Overdrive should trigger at 25 kills');
});
