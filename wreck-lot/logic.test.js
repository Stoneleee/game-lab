import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GROUND_Y,
  MAX_SHOTS,
  YARD_PRESETS,
  createYardState,
  fireProjectile,
  splitClusterProjectile,
  stepYard,
  triggerExplosion,
} from './logic.js';

test('all 3 yard presets initialize intact breakable blocks within bounds', () => {
  assert.equal(YARD_PRESETS.length, 3);
  for (let i = 0; i < YARD_PRESETS.length; i++) {
    const state = createYardState(i, { seed: 100 + i });
    assert.ok(state.blocks.length >= 12);
    assert.equal(state.shotsLeft, MAX_SHOTS);
    assert.equal(state.destructionPct, 0);
    for (const b of state.blocks) {
      assert.ok(b.y + b.h <= GROUND_Y + 0.01);
    }
  }
});

test('firing a projectile decrements ammo and spawns moving wrecking ball', () => {
  const state = createYardState(0, { seed: 1 });
  const ok = fireProjectile(state, 32, 0.85);
  assert.equal(ok, true);
  assert.equal(state.shotsLeft, MAX_SHOTS - 1);
  assert.equal(state.projectiles.length, 1);
  assert.ok(state.projectiles[0].vx > 200);
  assert.ok(state.projectiles[0].vy < -100);
});

test('cluster projectile splits into 3 flying projectiles', () => {
  const state = createYardState(0, { seed: 2 });
  state.ammoType = 'cluster';
  fireProjectile(state, 35, 0.8);
  assert.equal(state.projectiles.length, 1);

  const split = splitClusterProjectile(state);
  assert.equal(split, true);
  assert.equal(state.projectiles.length, 3);
});

test('projectile smash and barrel chain detonation shatter props and score points', () => {
  const state = createYardState(0, { seed: 3 });
  const barrel = state.blocks.find((b) => b.material === 'barrel');
  assert.ok(barrel);

  triggerExplosion(state, barrel.x + barrel.w / 2, barrel.y + barrel.h / 2);
  for (let i = 0; i < 40; i++) {
    stepYard(state, 0.02);
  }

  assert.ok(state.brokenCount >= 3);
  assert.ok(state.score > 100);
  assert.ok(state.destructionPct > 20);
});

test('removing lower supports causes upper blocks to fall under gravity', () => {
  const state = createYardState(0, { seed: 4 });
  const topBlock = state.blocks.reduce((highest, b) => (b.y < highest.y ? b : highest), state.blocks[0]);
  const initialTopY = topBlock.y;

  // Break everything below the top block
  for (const b of state.blocks) {
    if (b !== topBlock) b.broken = true;
  }

  for (let i = 0; i < 35; i++) {
    stepYard(state, 0.02);
  }

  assert.ok(topBlock.y > initialTopY + 30);
});
