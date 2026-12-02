import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRunState,
  launchFlip,
  stepRun,
  classifyLanding
} from './logic.js';

test('classifyLanding distinguishes clean stick, wobbly save, and faceplant/splash', () => {
  assert.equal(classifyLanding(0.1, 0, 80).ok, true);
  assert.equal(classifyLanding(0.1, 0, 80).points, 2);

  assert.equal(classifyLanding(0.55, 10, 80).ok, true);
  assert.equal(classifyLanding(0.55, 10, 80).points, 1);

  assert.equal(classifyLanding(1.5, 0, 80).ok, false);
  assert.equal(classifyLanding(0, 70, 80).ok, false);
});

test('sweet-spot tap launches a full flip that sticks on the next pad', () => {
  const s = createRunState(101);
  s.meterValue = 0.5;
  assert.equal(launchFlip(s), true);
  assert.equal(s.phase, 'flying');

  for (let i = 0; i < 90; i++) {
    stepRun(s, 1 / 60);
    if (s.phase !== 'flying') break;
  }
  assert.equal(s.phase, 'aiming');
  assert.equal(s.padIndex, 1);
  assert.equal(s.score, 2);
});

test('badly timed tap flops and allows instant clean reset', () => {
  const s = createRunState(101);
  s.meterValue = 0.02; // way too short
  launchFlip(s);
  for (let i = 0; i < 120; i++) {
    stepRun(s, 1 / 60);
    if (s.phase === 'flopped') break;
  }
  assert.equal(s.phase, 'flopped');
  assert.equal(s.streak, 0);

  const fresh = createRunState(102, s.best);
  assert.equal(fresh.phase, 'aiming');
  assert.equal(fresh.score, 0);
});
