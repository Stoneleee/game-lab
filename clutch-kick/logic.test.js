import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampTarget,
  advanceTiming,
  evaluateTiming,
  resolveShot,
  createMatchState,
  recordShotResult,
} from './logic.js';

test('clampTarget keeps aim inside goal mouth', () => {
  const clamped = clampTarget(2.5, -0.5);
  assert.equal(clamped.x, 0.92);
  assert.equal(clamped.y, 0.1);
});

test('advanceTiming oscillates needle between 0 and 1', () => {
  let raw = 0;
  for (let i = 0; i < 40; i++) {
    const res = advanceTiming(raw, 0.05, 0);
    raw = res.rawPhase;
    assert.ok(res.needle >= 0 && res.needle <= 1);
  }
});

test('evaluateTiming classifies perfect, good, and wild', () => {
  assert.equal(evaluateTiming(0.5, 0).grade, 'perfect');
  assert.equal(evaluateTiming(0.65, 0).grade, 'good');
  assert.equal(evaluateTiming(0.05, 0).grade, 'wild');
});

test('resolveShot scores top bins when aimed high corner with perfect timing and keeper dives opposite', () => {
  // rng sequence: readChance check -> 0.99 (no read), diveX -> 0.1 (left side), diveY -> 0.2, offsetX -> 0.5 (0), offsetY -> 0.5 (0)
  const seq = [0.99, 0.1, 0.2, 0.5, 0.5];
  let idx = 0;
  const rng = () => seq[idx++] ?? 0.5;

  const shot = resolveShot({
    targetX: 0.78,
    targetY: 0.76,
    needle: 0.5,
    kickIndex: 0,
    rng,
  });

  assert.equal(shot.outcome, 'goal');
  assert.equal(shot.topBins, true);
  assert.ok(shot.points > 150);
});

test('resolveShot records keeper save when ball lands inside keeper reach', () => {
  // rng: readChance check -> 0.0 (reads), diveX -> 0.5, diveY -> 0.5, offsetX -> 0.5, offsetY -> 0.5
  const seq = [0.0, 0.5, 0.5, 0.5, 0.5];
  let idx = 0;
  const rng = () => seq[idx++] ?? 0.5;

  const shot = resolveShot({
    targetX: 0.6,
    targetY: 0.5,
    needle: 0.65,
    kickIndex: 2,
    rng,
  });

  assert.equal(shot.outcome, 'saved');
  assert.equal(shot.points, 0);
});

test('5-kick round finishes after 5 shots and computes win state + streak', () => {
  let state = createMatchState('round', 5, 0);
  const goalShot = { outcome: 'goal', points: 150 };
  const saveShot = { outcome: 'saved', points: 0 };

  state = recordShotResult(state, goalShot);
  state = recordShotResult(state, goalShot);
  state = recordShotResult(state, saveShot);
  state = recordShotResult(state, goalShot);
  assert.equal(state.finished, false);
  state = recordShotResult(state, goalShot);

  assert.equal(state.finished, true);
  assert.equal(state.won, true);
  assert.equal(state.goals, 4);
  assert.equal(state.bestStreak, 2);
  assert.ok(state.score > 600);
});

test('streak mode ends immediately on miss', () => {
  let state = createMatchState('streak', 5, 0);
  state = recordShotResult(state, { outcome: 'goal', points: 100 });
  assert.equal(state.finished, false);
  state = recordShotResult(state, { outcome: 'miss', points: 0 });
  assert.equal(state.finished, true);
  assert.equal(state.streak, 0);
  assert.equal(state.bestStreak, 1);
});
