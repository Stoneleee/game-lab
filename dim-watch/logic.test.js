import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXTRACT_POS,
  MAX_LURES,
  SWITCH_POS,
  createStealthState,
  hasSightline,
  isSeenByGuard,
  stepStealth,
  tossLure,
} from './logic.js';

test('walls and cover crates accurately occlude guard line of sight', () => {
  // Across solid central wall at y=202..218 (x=240)
  assert.equal(hasSightline(240, 150, 240, 260), false);
  // Across cover crate at x=146..192, y=286..338
  assert.equal(hasSightline(110, 310, 220, 310), false);
  // Clear corridor path
  assert.equal(hasSightline(220, 358, 360, 358), true);
});

test('standing in an unoccluded guard cone raises alert to full alarm, while cover lets alert decay', () => {
  const state = createStealthState();
  const guard = state.guards[0];
  guard.x = 240;
  guard.y = 358;
  guard.facing = 0;

  state.player.x = 320;
  state.player.y = 358;
  assert.equal(isSeenByGuard(guard, state.player.x, state.player.y).seen, true);

  stepStealth(state, 0.05, {});
  assert.ok(state.alert > 0);
  const midAlert = state.alert;

  // Move player behind cover out of sight
  state.player.x = 60;
  state.player.y = 360;
  stepStealth(state, 0.05, {});
  assert.ok(state.alert < midAlert);

  // Put player back in sight until full alarm triggers
  state.player.x = 285;
  state.player.y = 358;
  guard.x = 240;
  guard.y = 358;
  guard.facing = 0;
  for (let i = 0; i < 40 && state.status === 'playing'; i++) {
    stepStealth(state, 0.04, {});
  }
  assert.equal(state.status, 'caught');
  assert.equal(state.alert, 100);
});

test('extraction requires flipping the security switch first', () => {
  const state = createStealthState();
  // Move guards away from switch/extract
  for (const g of state.guards) {
    g.x = 80;
    g.y = 80;
    g.facing = Math.PI;
  }

  // Stand on Extract while locked -> still playing
  state.player.x = EXTRACT_POS.x;
  state.player.y = EXTRACT_POS.y;
  stepStealth(state, 0.02, {});
  assert.equal(state.switchUnlocked, false);
  assert.equal(state.status, 'playing');

  // Flip Security Switch
  state.player.x = SWITCH_POS.x;
  state.player.y = SWITCH_POS.y;
  stepStealth(state, 0.02, {});
  assert.equal(state.switchUnlocked, true);

  // Now Extract succeeds
  state.player.x = EXTRACT_POS.x;
  state.player.y = EXTRACT_POS.y;
  stepStealth(state, 0.02, {});
  assert.equal(state.status, 'extracted');
});

test('tossing a lure chime consumes a charge and redirects the nearest guard', () => {
  const state = createStealthState();
  state.player.x = 190;
  state.player.y = 358;
  state.player.facing = 0;

  const ok = tossLure(state);
  assert.equal(ok, true);
  assert.equal(state.luresLeft, MAX_LURES - 1);
  assert.equal(state.guards[0].mode, 'investigate');
  assert.ok(state.guards[0].investigatePos !== null);
});

test('lockdown timer reaching zero ends the run with timeout status', () => {
  const state = createStealthState({ duration: 0.04 });
  stepStealth(state, 0.05, {});
  assert.equal(state.status, 'timeout');
});
