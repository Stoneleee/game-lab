import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SHIFT_DURATION,
  UPGRADES,
  createShiftState,
  startPrep,
  stepShift,
  buyUpgrade,
  getPrepDuration,
  getMaxSlots
} from './logic.js';

test('serving a customer order completes prep and awards coins + speed tip', () => {
  const s = createShiftState(10);
  const cust = s.slots[0];
  assert.ok(cust, 'Initial customer should be seated');
  const wanted = cust.order[0];

  assert.equal(startPrep(s, wanted, 0), true);
  assert.ok(s.prep !== null);

  // Step through prep duration
  const frames = Math.ceil(getPrepDuration(s) * 60) + 2;
  for (let i = 0; i < frames; i++) stepShift(s, 1 / 60);

  assert.equal(s.prep, null);
  assert.equal(s.served, 1);
  assert.ok(s.coins > 0);
});

test('purchasing upgrades speeds up prep, increases slots, and boosts tip payout', () => {
  const s = createShiftState(22);
  s.coins = 200;

  const basePrep = getPrepDuration(s);
  assert.equal(buyUpgrade(s, 'speed'), true);
  assert.ok(getPrepDuration(s) < basePrep);

  assert.equal(getMaxSlots(s), 2);
  assert.equal(buyUpgrade(s, 'slots'), true);
  assert.equal(getMaxSlots(s), 3);
  assert.equal(s.slots.length, 3);

  assert.equal(buyUpgrade(s, 'tip'), true);
  assert.equal(s.upgrades.tip, 1);
  assert.equal(s.coins, 200 - UPGRADES.speed.costs[0] - UPGRADES.slots.costs[0] - UPGRADES.tip.costs[0]);
});

test('unserved customer leaves when patience expires and shift ends at timeLeft=0', () => {
  const s = createShiftState(33);
  for (let i = 0; i < 20 * 60; i++) {
    stepShift(s, 1 / 60);
    if (s.missed > 0) break;
  }
  assert.ok(s.missed >= 1);

  s.timeLeft = 0.05;
  stepShift(s, 0.1);
  assert.equal(s.status, 'ended');
  assert.equal(SHIFT_DURATION, 150);
});
