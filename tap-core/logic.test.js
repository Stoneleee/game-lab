import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GENERATORS,
  PRESTIGE_THRESHOLD,
  createInitialState,
  getGeneratorCost,
  getEnergyPerSecond,
  getTapPower,
  applyTap,
  tickState,
  buyGenerator,
  buyUpgrade,
  getPendingShards,
  applyPrestige,
  formatNum,
} from './logic.js';

test('generator costs scale exponentially and start at base cost', () => {
  assert.equal(getGeneratorCost('spark-coil', 0), 10);
  assert.ok(getGeneratorCost('spark-coil', 1) > 10);
  assert.ok(getGeneratorCost('spark-coil', 5) > getGeneratorCost('spark-coil', 4));
  assert.ok(GENERATORS.length >= 3);
});

test('tapping adds energy and builds combo heat multiplier', () => {
  let state = createInitialState();
  const base = getTapPower(state);
  const first = applyTap(state);
  assert.equal(first.gain, base);
  assert.ok(first.state.comboHeat > 0);
  const second = applyTap(first.state);
  assert.ok(second.gain > first.gain);
});

test('buying generator deducts energy and boosts energy per second', () => {
  let state = createInitialState();
  state.energy = 15;
  const res = buyGenerator(state, 'spark-coil');
  assert.equal(res.ok, true);
  assert.equal(res.state.energy, 5);
  assert.equal(res.state.owned['spark-coil'], 1);
  assert.ok(getEnergyPerSecond(res.state) > 1);

  const ticked = tickState(res.state, 1);
  assert.ok(ticked.energy > 6);
});

test('overclock upgrade doubles passive energy per second', () => {
  let state = createInitialState();
  state.owned['flux-conduit'] = 2;
  state.energy = 500;
  const before = getEnergyPerSecond(state);
  const res = buyUpgrade(state, 'overclock');
  assert.equal(res.ok, true);
  assert.equal(getEnergyPerSecond(res.state), before * 2);
});

test('prestige requires threshold, awards shards, and resets run safely', () => {
  let state = createInitialState();
  state.runEarned = PRESTIGE_THRESHOLD - 1;
  assert.equal(getPendingShards(state.runEarned), 0);
  assert.equal(applyPrestige(state).ok, false);

  state.runEarned = PRESTIGE_THRESHOLD * 4;
  state.energy = 5000;
  state.owned['spark-coil'] = 10;
  const res = applyPrestige(state);
  assert.equal(res.ok, true);
  assert.equal(res.gainedShards, 2);
  assert.equal(res.state.shards, 2);
  assert.equal(res.state.energy, 0);
  assert.equal(res.state.owned['spark-coil'], 0);
  assert.equal(getTapPower(res.state), 2); // 1 base * (1 + 2*0.5)
});

test('formatNum formats small and large values cleanly', () => {
  assert.equal(formatNum(42), '42');
  assert.equal(formatNum(1500), '1.50K');
  assert.equal(formatNum(2500000), '2.50M');
});
