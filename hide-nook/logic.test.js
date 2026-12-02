import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NOOKS,
  createHideNookState,
  hasLineOfSight,
  isPointInCone,
  stepHideNook,
  triggerPlayerAction,
} from './logic.js';

test('walls occlude line of sight between separated rooms', () => {
  // Left room to right room straight through center vertical wall (x=312..328, y=158..262)
  assert.equal(hasLineOfSight(200, 190, 420, 190), false);
  // Open hallway path through doorway at y=124
  assert.equal(hasLineOfSight(200, 124, 420, 124), true);
  assert.equal(isPointInCone(200, 124, 0, 290, 124), true);
  assert.equal(isPointInCone(200, 124, Math.PI, 290, 124), false);
});

test('HIDE mode lets player tuck into a nook and win when the round timer expires', () => {
  const state = createHideNookState('hide', { seed: 10, prepSeconds: 0.04, roundSeconds: 0.1 });
  const sofa = NOOKS[0];
  state.player.x = sofa.x;
  state.player.y = sofa.y;

  assert.equal(triggerPlayerAction(state), true);
  assert.equal(state.player.hiddenNookId, sofa.id);

  // Move seekers far away so they don't check sofa in this short timer test
  for (const s of state.seekers) {
    s.x = 500;
    s.y = 320;
  }

  stepHideNook(state, 0.05, {});
  assert.equal(state.phase, 'active');
  stepHideNook(state, 0.05, {});
  stepHideNook(state, 0.06, {});
  assert.equal(state.phase, 'won');
});

test('HIDE mode catches an exposed player when a seeker sees and tags them', () => {
  const state = createHideNookState('hide', { seed: 22, prepSeconds: 0 });
  state.phase = 'active';
  const seeker = state.seekers[0];
  seeker.x = 200;
  seeker.y = 124;
  seeker.facing = 0;

  state.player.x = 218;
  state.player.y = 124;
  state.player.hiddenNookId = null;

  stepHideNook(state, 0.02, {});
  assert.equal(state.phase, 'lost');
});

test('SEEK mode lets player find all 4 hidden AI targets to win the round', () => {
  const state = createHideNookState('seek', { seed: 33 });
  assert.equal(state.hiders.length, 4);
  assert.equal(state.phase, 'active');

  for (const hider of state.hiders) {
    state.player.x = hider.x;
    state.player.y = hider.y;
    state.player.actionCd = 0;
    assert.equal(triggerPlayerAction(state), true);
  }

  assert.equal(state.foundCount, 4);
  assert.equal(state.phase, 'won');
});

test('SEEK mode loses cleanly when timer expires before all hiders are found', () => {
  const state = createHideNookState('seek', { seed: 44, roundSeconds: 0.05 });
  stepHideNook(state, 0.06, {});
  assert.equal(state.phase, 'lost');
});
