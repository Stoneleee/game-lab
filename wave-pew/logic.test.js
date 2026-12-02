import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WAVES,
  WEAPONS,
  buildSpawnQueue,
  createWaveProjectiles,
  createGameState,
  triggerDash,
  stepGame,
} from './logic.js';

test('defines at least 5 escalating waves with non-empty spawn queues', () => {
  assert.ok(WAVES.length >= 5);
  for (let i = 0; i < WAVES.length; i++) {
    const q = buildSpawnQueue(i);
    assert.ok(q.length >= 5, `wave ${i} should have enemies`);
  }
});

test('scatter spawns 5 pellets and rail has piercing capability', () => {
  const scatter = createWaveProjectiles('scatter', 100, 100, 0, () => 0.5);
  assert.equal(scatter.length, 5);
  const rail = createWaveProjectiles('rail', 100, 100, 0, () => 0.5);
  assert.equal(rail.length, 1);
  assert.equal(rail[0].pierceLeft, WEAPONS.rail.pierce);
  assert.ok(rail[0].pierceLeft >= 2);
});

test('triggerDash grants temporary invulnerability and starts cooldown', () => {
  const st = createGameState();
  const ok = triggerDash(st.player, 1, 0);
  assert.equal(ok, true);
  assert.ok(st.player.invulnTimer > 0);
  assert.ok(st.player.dashCooldown > 1);
  assert.equal(triggerDash(st.player, 1, 0), false);
});

test('clearing enemies advances wave and heals player up to maxHp', () => {
  const st = createGameState();
  st.spawnQueue = [];
  st.enemies = [];
  st.player.hp = 3;

  const res = stepGame(st, { moveX: 0, moveY: 0, firing: false, aimAngle: 0 }, 0.016);
  assert.ok(res.events.includes('wave-clear'));
  assert.equal(st.waveIndex, 1);
  assert.equal(st.player.hp, 4);
  assert.ok(st.spawnQueue.length > 0);
});

test('clearing final wave sets status to won and 0 HP sets status to lost', () => {
  const stWin = createGameState();
  stWin.waveIndex = WAVES.length - 1;
  stWin.spawnQueue = [];
  stWin.enemies = [];
  stepGame(stWin, { moveX: 0, moveY: 0, firing: false, aimAngle: 0 }, 0.016);
  assert.equal(stWin.status, 'won');

  const stLose = createGameState();
  stLose.player.hp = 1;
  stLose.player.invulnTimer = 0;
  stLose.enemies.push({
    id: 99,
    type: 'scout',
    x: stLose.player.x,
    y: stLose.player.y,
    hp: 20,
    maxHp: 20,
    speed: 90,
    radius: 14,
    score: 40,
    color: '#fb7185',
    shoots: false,
  });
  stepGame(stLose, { moveX: 0, moveY: 0, firing: false, aimAngle: 0 }, 0.016);
  assert.equal(stLose.status, 'lost');
});
