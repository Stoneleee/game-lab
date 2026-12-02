import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_SPEED,
  createRunnerState,
  switchLane,
  triggerJump,
  triggerSlide,
  isCollision,
  stepRunner
} from './logic.js';

test('lane switching clamps cleanly between lanes 0 and 2', () => {
  const s = createRunnerState(12);
  assert.equal(s.lane, 1);
  assert.equal(switchLane(s, -1), true);
  assert.equal(s.lane, 0);
  assert.equal(switchLane(s, -1), false);
  assert.equal(switchLane(s, 1), true);
  assert.equal(switchLane(s, 1), true);
  assert.equal(s.lane, 2);
  assert.equal(switchLane(s, 1), false);
});

test('collision matrix clears hurdles on jump and beams on slide, never walls', () => {
  assert.equal(isCollision('wall', 0.4, 0), true);
  assert.equal(isCollision('wall', 0, 0.4), true);

  assert.equal(isCollision('hurdle', 0, 0), true);
  assert.equal(isCollision('hurdle', 0.3, 0), false);

  assert.equal(isCollision('beam', 0, 0), true);
  assert.equal(isCollision('beam', 0, 0.3), false);
});

test('speed ramps over time and jumping over a hurdle avoids crash', () => {
  const s = createRunnerState(42);
  s.items.push({ id: 99, lane: 1, z: 3.0, kind: 'hurdle', collected: false });
  triggerJump(s);
  for (let i = 0; i < 20; i++) stepRunner(s, 1 / 60);
  assert.equal(s.status, 'playing');
  assert.ok(s.speed > BASE_SPEED);
  assert.ok(s.score > 0);
});

test('running directly into a wall crashes cleanly', () => {
  const s = createRunnerState(42);
  s.items.push({ id: 100, lane: 1, z: 2.5, kind: 'wall', collected: false });
  for (let i = 0; i < 15; i++) {
    stepRunner(s, 1 / 60);
    if (s.status === 'crashed') break;
  }
  assert.equal(s.status, 'crashed');
  assert.match(s.crashReason, /barrier/i);
});
