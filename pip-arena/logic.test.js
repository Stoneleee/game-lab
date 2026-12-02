import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ABSORB_RATIO,
  BASE_MASS,
  MIN_MASS,
  SHOT_COST,
  createArenaState,
  createRng,
  fireBolt,
  getLeaderboard,
  stepArena,
} from './logic.js';

test('initializes player plus 7 named bot opponents and pips', () => {
  const state = createArenaState({ seed: 42 });
  assert.equal(state.entities.length, 8);
  assert.equal(state.entities[0].isPlayer, true);
  const bots = state.entities.slice(1);
  assert.equal(bots.length, 7);
  assert.equal(new Set(bots.map((b) => b.name)).size, 7);
  assert.ok(state.pips.length >= 60);
});

test('collecting a pip grows mass, increases score, and keeps pip pool replenished', () => {
  const state = createArenaState({ seed: 7 });
  const player = state.entities[0];
  const startMass = player.mass;
  const startPips = state.pips.length;

  // Place a pip right on the player
  state.pips[0].x = player.x;
  state.pips[0].y = player.y;
  state.pips[0].value = 6;

  stepArena(state, 0.016, { moveX: 0, moveY: 0 });
  assert.ok(player.mass >= startMass + 6);
  assert.ok(player.score >= 24);
  assert.equal(state.pips.length, startPips);
});

test('larger player absorbs smaller bot on overlap and earns KO', () => {
  const state = createArenaState({ seed: 11 });
  const player = state.entities[0];
  const bot = state.entities[1];

  player.mass = 60;
  bot.mass = 24;
  bot.x = player.x + 4;
  bot.y = player.y;

  stepArena(state, 0.016, {});
  assert.equal(bot.alive, false);
  assert.equal(player.kos, 1);
  assert.ok(player.mass > 60);
});

test('larger bot absorbing player sets eliminated status with killer name', () => {
  const state = createArenaState({ seed: 12 });
  const player = state.entities[0];
  const bot = state.entities[1];

  player.mass = 20;
  bot.mass = Math.ceil(player.mass * ABSORB_RATIO) + 20;
  bot.x = player.x + 2;
  bot.y = player.y;

  stepArena(state, 0.016, {});
  assert.equal(player.alive, false);
  assert.equal(state.status, 'eliminated');
  assert.equal(state.eliminatedBy, bot.name);
});

test('firing bolt costs mass and eliminates low-mass rival on hit', () => {
  const state = createArenaState({ seed: 99, rng: createRng(99) });
  const player = state.entities[0];
  const target = state.entities[1];

  player.mass = BASE_MASS + 10;
  target.mass = MIN_MASS + 2;
  target.x = player.x + 55;
  target.y = player.y;

  const fired = fireBolt(state, player, 1, 0);
  assert.equal(fired, true);
  assert.equal(player.mass, BASE_MASS + 10 - SHOT_COST);
  assert.equal(state.bolts.length, 1);

  for (let i = 0; i < 10 && target.alive; i++) {
    stepArena(state, 0.02, {});
  }
  assert.equal(target.alive, false);
  assert.equal(player.kos, 1);
});

test('match finishes when timer expires and crowns highest mass contender', () => {
  const state = createArenaState({ seed: 5, duration: 0.05 });
  state.entities[0].mass = 120;
  stepArena(state, 0.04, {});
  stepArena(state, 0.04, {});

  assert.equal(state.status, 'won');
  assert.equal(state.winnerName, 'You');
  const board = getLeaderboard(state);
  assert.equal(board[0].isPlayer, true);
});
