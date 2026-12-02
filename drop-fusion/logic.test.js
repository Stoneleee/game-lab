import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TIERS,
  OVERFLOW_Y,
  OVERFLOW_GRACE,
  createBoardState,
  dropOrb,
  stepBoard
} from './logic.js';

test('opening drops are tuned so two identical orbs merge quickly on first play', () => {
  const s = createBoardState(42);
  assert.equal(s.currentTier, 0);
  assert.equal(s.nextTier, 0);

  dropOrb(s, 180);
  for (let i = 0; i < 35; i++) stepBoard(s, 1 / 60);
  dropOrb(s, 180);

  let merged = false;
  for (let i = 0; i < 80; i++) {
    stepBoard(s, 1 / 60);
    if (s.score > 0) { merged = true; break; }
  }
  assert.equal(merged, true);
  assert.equal(s.highestTier, 1);
  assert.equal(s.orbs.length, 1);
  assert.equal(s.orbs[0].tier, 1);
});

test('chain merges multiply points cleanly', () => {
  const s = createBoardState(7);
  // Drop tier 0, tier 0, then tier 1 right on top -> chain x2!
  dropOrb(s, 180);
  for (let i = 0; i < 40; i++) stepBoard(s, 1 / 60);
  dropOrb(s, 180);
  for (let i = 0; i < 40; i++) stepBoard(s, 1 / 60);
  dropOrb(s, 180); // tier 1!
  for (let i = 0; i < 70; i++) stepBoard(s, 1 / 60);

  assert.equal(s.highestTier, 2);
  // First merge = 25 * 1, second merge = 50 * 2 -> total 125
  assert.equal(s.score, TIERS[1].pts + TIERS[2].pts * 2);
});

test('settled orb above overflow line triggers gameover after grace period', () => {
  const s = createBoardState(99);
  s.orbs.push({
    id: 99,
    tier: 5,
    r: TIERS[5].r,
    x: 180,
    y: OVERFLOW_Y,
    vx: 0,
    vy: 0,
    age: 1.5,
    merged: false
  });
  // Hold it near overflow line to simulate a full stack
  for (let i = 0; i < Math.ceil(OVERFLOW_GRACE * 60) + 10; i++) {
    s.orbs[0].y = OVERFLOW_Y;
    s.orbs[0].vy = 0;
    stepBoard(s, 1 / 60);
    if (s.status === 'gameover') break;
  }
  assert.equal(s.status, 'gameover');
});
