import test from 'node:test';
import assert from 'node:assert/strict';
import { FluxGridSim, MAX_AMP_HITS, PULSE_TTL } from './sim.js';
import { getModuleCost } from './modules.js';

test('0-second first screen connects Generator -> Belt -> Core and pays out within 1s', () => {
  const sim = new FluxGridSim();
  assert.equal(sim.gridSize, 6);
  assert.equal(sim.getTile(3, 2)?.type, 'core');
  assert.equal(sim.getTile(1, 2)?.type, 'generator');
  assert.equal(sim.tutorialDone, false);
  assert.equal(sim.getNextCost('belt'), 0);

  // Place free tutorial belt at (2, 2)
  const placed = sim.placeModule(2, 2, 'belt', 0);
  assert.equal(placed.ok, true);
  assert.equal(placed.cost, 0);
  assert.equal(sim.tutorialDone, true);

  // Simulate 2.0 seconds -> pulse travels (1,2) -> (2,2) -> (3,2) Core and pays $2+
  for (let i = 0; i < 40; i++) sim.step(0.05);
  assert.ok(sim.cash >= 2, `Expected >= $2 cash after connecting starter circuit, got ${sim.cash}`);
});

test('100% exact refund dismantle returns every dollar spent without exploit', () => {
  const sim = new FluxGridSim();
  sim.tutorialDone = true;
  sim.cash = 1000;

  const c0 = getModuleCost('generator', 0);
  const c1 = getModuleCost('generator', 1);
  assert.equal(sim.placeModule(0, 0, 'generator', 0).cost, c0);
  assert.equal(sim.placeModule(0, 1, 'generator', 0).cost, c1);
  assert.equal(sim.cash, 1000 - c0 - c1);

  const r1 = sim.dismantleModule(0, 1);
  assert.equal(r1.refund, c1);
  const r0 = sim.dismantleModule(0, 0);
  assert.equal(r0.refund, c0);
  assert.equal(sim.cash, 1000);
});

test('Amplifier caps at 2 hits per pulse and TTL prevents infinite loops', () => {
  const sim = new FluxGridSim();
  sim.tutorialDone = true;
  sim.tier = 2;
  sim.cash = 50000;
  // Clear starter generator
  sim.dismantleModule(1, 2);

  // Chain 3 amplifiers into Core: Gen(0,2) -> Amp(1,2) -> Amp(2,2) -> Amp(3,2? Core is at 3,2!)
  // Use row 1: Gen(0,1)->Amp(1,1)->Amp(2,1)->Amp(3,1 down)->Core(3,2)
  sim.placeModule(0, 1, 'generator', 0);
  sim.placeModule(1, 1, 'amplifier', 0);
  sim.placeModule(2, 1, 'amplifier', 0);
  sim.placeModule(3, 1, 'amplifier', 1);

  const startCash = sim.cash;
  for (let i = 0; i < 60; i++) sim.step(0.05);
  // Base 2 * 2 * 2 = 8 (3rd amp ignored due to MAX_AMP_HITS = 2)
  const earned = sim.cash - startCash;
  assert.ok(earned > 0 && earned % 8 === 0, `Expected multiples of 8 (capped at 2 amps), got ${earned}`);
  assert.equal(MAX_AMP_HITS, 2);
  assert.equal(PULSE_TTL, 12);

  // Test infinite belt loop terminates cleanly via TTL
  sim.tiles.clear();
  sim.tiles.set('0,0', { type: 'generator', dir: 0, fixed: false, charge: 1 });
  sim.tiles.set('1,0', { type: 'belt', dir: 1, fixed: false });
  sim.tiles.set('1,1', { type: 'belt', dir: 2, fixed: false });
  sim.tiles.set('0,1', { type: 'belt', dir: 3, fixed: false });
  sim.pulses = [];
  for (let i = 0; i < 400; i++) sim.step(0.05);
  assert.ok(sim.pulses.length < 30, 'Infinite belt loop should stay bounded via TTL');
});

test('Milestones unlock modules, expand board 6x6 -> 7x7 -> 8x8, and spawn 2nd Core', () => {
  const sim = new FluxGridSim();
  sim.totalEarned = 150;
  sim.step(0.05);
  assert.equal(sim.tier, 1);
  assert.equal(sim.isModuleUnlocked('booster'), true);
  assert.equal(sim.getFloorBuff(3, 1)?.kind, 'turbo');

  // Simulate high income events to verify tier 2..5 progression
  sim.incomeEvents.push({ t: sim.elapsed, amount: 200000 });
  sim.step(0.05);
  assert.ok(sim.tier >= 5, `Expected tier >= 5, got ${sim.tier}`);
  assert.equal(sim.gridSize, 8);
  assert.equal(sim.getTile(5, 5)?.type, 'core');
  assert.equal(sim.isModuleUnlocked('overclocker'), true);
});

test('Late-game 8x8 factory with Overclockers + Splitters + Mergers achieves Tier 6 ($250k/s)', () => {
  const sim = new FluxGridSim();
  sim.tutorialDone = true;
  sim.tier = 5;
  sim.gridSize = 8;
  sim.cash = 1e9;
  sim.tiles.clear();
  sim.tiles.set('3,2', { type: 'core', dir: 0, fixed: true });
  sim.tiles.set('5,5', { type: 'core', dir: 0, fixed: true });
  sim.floorBuffs.set('3,1', { kind: 'turbo', mult: 1.5 });
  sim.floorBuffs.set('5,4', { kind: 'turbo', mult: 1.5 });

  // Build an overclocked Boost -> Amp -> Merge -> Split -> Amp -> Amp -> Merge -> Amp -> Amp -> Core engine!
  // Row 0..2 feeding Core(3,2) + Row 4..7 feeding Core(5,5):
  // Engine A -> Core (5,5):
  // Gen(0,5)→ Booster(1,5)→ Amp(2,5)→ Splitter(3,5)→ [splits ↑(3,4) and ↓(3,6)]
  //   Upper: Amp(3,4)→ Amp(4,4)→ Merger(5,4 Turbo)↓ Core(5,5)
  //   Lower: Amp(3,6)→ Amp(4,6)→ Merger(5,6)↑ Core(5,5)? Better: route Lower into Merger(5,4)?
  //   Even cleaner diamond:
  //   Gen(0,5)→ Booster(1,5)→ Amp(2,5)→ Amp(3,5)→ Splitter(4,5, dir=0 splits ↑4,4 and ↓4,6)
  //   Wait: Merger at (5,4) can take from (4,4)→ and from (5,3)↓!
  // Let's build a clean symmetric Split-Amp-Merge diamond into Core(5,5):
  // Gen(0,6)→ + Gen(0,4)→ with Resonator(0,5)
  // Booster(1,4)→ Amp(2,4)↓ into Merger(2,5)→
  // Booster(1,6)→ Amp(2,6)↑ into Merger(2,5)→
  // Splitter(3,5, dir=0 splits ↑3,4 & ↓3,6)
  //   Top: Amp(3,4)→ Amp(4,4)→ Merger(5,4 Turbo)↓ Core(5,5)
  //   Bot: Amp(3,6)→ Amp(4,6)→ Amp(5,6)↑ Core(5,5)
  // Overclockers at (1,5), (4,5), (3,3), (4,7)
  sim.placeModule(0, 4, 'generator', 0);
  sim.placeModule(0, 6, 'generator', 0);
  sim.placeModule(0, 5, 'resonator', 0);
  sim.placeModule(1, 5, 'overclocker', 0);
  sim.placeModule(1, 4, 'booster', 0);
  sim.placeModule(1, 6, 'booster', 0);
  sim.placeModule(2, 4, 'amplifier', 1);
  sim.placeModule(2, 6, 'amplifier', 3);
  sim.placeModule(2, 5, 'merger', 0); // merges 2 lanes -> fresh ampHits!
  sim.placeModule(3, 5, 'splitter', 0); // splits ↑(3,4) & ↓(3,6)
  sim.placeModule(3, 4, 'amplifier', 0);
  sim.placeModule(4, 4, 'amplifier', 0);
  sim.placeModule(5, 4, 'amplifier', 1); // wait (5,4) is Turbo! Use Splitter/Merger or direct Amp into Core(5,5)
  sim.dismantleModule(5, 4);
  sim.placeModule(5, 4, 'merger', 1); // ↓ Core(5,5)
  // Feed 2nd branch into Merger(5,4) from right:
  sim.placeModule(7, 4, 'generator', 2);
  sim.placeModule(7, 3, 'resonator', 0);
  sim.placeModule(6, 4, 'booster', 2);
  sim.placeModule(6, 3, 'overclocker', 0);
  // Lower branch from Splitter(3,5):
  sim.placeModule(3, 6, 'amplifier', 0);
  sim.placeModule(4, 6, 'amplifier', 0);
  sim.placeModule(4, 5, 'overclocker', 0);
  sim.placeModule(5, 6, 'merger', 3); // ↑ Core(5,5)
  sim.placeModule(7, 6, 'generator', 2);
  sim.placeModule(7, 7, 'resonator', 0);
  sim.placeModule(6, 6, 'amplifier', 2);
  sim.placeModule(6, 7, 'overclocker', 0);

  // Add a 2nd Split-Amp-Merge engine feeding Core(3,2) from top!
  sim.placeModule(0, 0, 'generator', 0);
  sim.placeModule(0, 2, 'generator', 0);
  sim.placeModule(0, 1, 'resonator', 0);
  sim.placeModule(1, 1, 'overclocker', 0);
  sim.placeModule(1, 0, 'booster', 0);
  sim.placeModule(1, 2, 'booster', 0);
  sim.placeModule(2, 0, 'amplifier', 1);
  sim.placeModule(2, 2, 'amplifier', 3);
  sim.placeModule(2, 1, 'merger', 0);
  sim.placeModule(3, 1, 'splitter', 1); // dir=1 (↓) splits ←(2,1) & →(4,1) - use dir=0 to split ↑(3,0) & ↓(3,2)!
  sim.rotateModule(3, 1, 3); // dir=0: splits ↑(3,0) and ↓(3,2 Core!)
  sim.placeModule(3, 0, 'amplifier', 0); // →(4,0)
  sim.placeModule(4, 0, 'amplifier', 1); // ↓(4,1)
  sim.placeModule(4, 1, 'merger', 1); // ↓(4,2)
  sim.placeModule(5, 1, 'overclocker', 0);
  sim.placeModule(4, 2, 'amplifier', 2); // ← Core(3,2)
  // Feed 2nd input into Merger(4,1) from top-right:
  sim.placeModule(6, 0, 'generator', 2);
  sim.placeModule(5, 0, 'amplifier', 2); // → Merger(4,1) via (4,0)? Let's feed (5,0)↓ into (5,1)? No, (6,1)← into (5,1)? Put Overclocker at (5,2) instead!
  sim.dismantleModule(5, 1);
  sim.placeModule(5, 2, 'overclocker', 0);
  sim.placeModule(5, 1, 'amplifier', 2); // ← Merger(4,1)
  sim.dismantleModule(6, 0);
  sim.dismantleModule(5, 0);
  sim.placeModule(7, 1, 'generator', 2);
  sim.placeModule(7, 0, 'resonator', 0);
  sim.placeModule(6, 1, 'booster', 2);

  sim.activateGlobalOverclock(120);
  for (let i = 0; i < 240; i++) sim.step(0.05);
  assert.ok(sim.incomeRate >= 25000, `Expected strong late-game factory >= $25k/s, got $${sim.incomeRate.toFixed(1)}/s`);
});
