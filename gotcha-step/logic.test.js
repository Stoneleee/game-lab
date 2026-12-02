import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, createLevelState, stepGame, GOTCHA_DELAY } from './logic.js';

function runSteps(state, frames, inputFn) {
  let s = state;
  for (let i = 0; i < frames; i++) {
    s = stepGame(s, inputFn(i, s), 1 / 60);
  }
  return s;
}

test('has at least 8 distinct prank levels', () => {
  assert.ok(LEVELS.length >= 8);
  const ids = new Set(LEVELS.map((l) => l.id));
  assert.equal(ids.size, LEVELS.length);
});

function runUntil(state, maxFrames, inputFn, stopFn) {
  let s = state;
  for (let i = 0; i < maxFrames; i++) {
    s = stepGame(s, inputFn(i, s), 1 / 60);
    if (stopFn && stopFn(s)) break;
  }
  return s;
}

test('Level 1 traps an unsuspecting walker, shows Gotcha beat, then auto-respawns', () => {
  let s = createLevelState(0);
  s = runUntil(s, 140, () => ({ right: true }), (st) => st.status === 'gotcha');
  assert.equal(s.status, 'gotcha');
  assert.equal(s.deaths, 1);
  assert.match(s.gotchaQuip, /Floor/i);

  // Advance past GOTCHA_DELAY -> instant respawn at level 1 with death counter preserved
  s = runSteps(s, Math.ceil(GOTCHA_DELAY * 60) + 2, () => ({}));
  assert.equal(s.status, 'playing');
  assert.equal(s.deaths, 1);
  assert.equal(s.player.x, LEVELS[0].spawn.x);
});

test('Level 1 is cleanly beatable by jumping over the fake floor', () => {
  let s = createLevelState(0);
  s = runSteps(s, 220, (_i, st) => ({
    right: true,
    jumpPressed: st.player.x > 218 && st.player.x < 235 && st.player.onGround
  }));
  assert.equal(s.status, 'won');
});

test('Level 3 bait button triggers crusher, skipping it wins', () => {
  // Stepping on the button kills player
  let s1 = createLevelState(2);
  s1 = runUntil(s1, 140, () => ({ right: true }), (st) => st.status === 'gotcha');
  assert.equal(s1.status, 'gotcha');
  assert.match(s1.gotchaQuip, /WIN/i);

  // Jumping over the bait button wins
  let s2 = createLevelState(2);
  s2 = runSteps(s2, 220, (_i, st) => ({
    right: true,
    jumpPressed: st.player.x > 205 && st.player.x < 230 && st.player.onGround
  }));
  assert.equal(s2.status, 'won');
});
