import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WAVES,
  TOWERS,
  PATH_SEGMENTS,
  pointAlongPath,
  createInitialState,
  placeTower,
  upgradeTower,
  sellTower,
  startNextWave,
  stepDefense,
  getTowerStats,
} from './logic.js';

test('placeTower validates gold and prevents duplicate placement on same pad', () => {
  const st = createInitialState();
  const r1 = placeTower(st, 0, 'dart');
  assert.equal(r1.ok, true);
  assert.equal(st.gold, 135 - TOWERS.dart.cost);

  const dup = placeTower(st, 0, 'frost');
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, 'occupied');
});

test('upgradeTower boosts stats to Lv2 and sellTower refunds 70% of invested gold', () => {
  const st = createInitialState();
  const placed = placeTower(st, 1, 'dart');
  const lv1Dmg = getTowerStats(placed.tower).damage;

  const upg = upgradeTower(st, placed.tower.id);
  assert.equal(upg.ok, true);
  assert.equal(placed.tower.level, 1);
  assert.ok(getTowerStats(placed.tower).damage > lv1Dmg);

  // Second upgrade rejected
  assert.equal(upgradeTower(st, placed.tower.id).ok, false);

  const goldBeforeSell = st.gold;
  const sold = sellTower(st, placed.tower.id);
  assert.equal(sold.ok, true);
  assert.equal(sold.refund, Math.floor((TOWERS.dart.cost + TOWERS.dart.upgradeCost) * 0.7));
  assert.equal(st.gold, goldBeforeSell + sold.refund);
  assert.equal(st.towers.length, 0);
});

test('pointAlongPath interpolates from start to end of lane', () => {
  const start = pointAlongPath(0);
  const mid = pointAlongPath(PATH_SEGMENTS.total / 2);
  const end = pointAlongPath(PATH_SEGMENTS.total);
  assert.ok(end.x > start.x);
  assert.ok(Number.isFinite(mid.x) && Number.isFinite(mid.y));
});

test('towers fire at enemies, apply frost slow, and clearing wave 3 wins', () => {
  const st = createInitialState();
  placeTower(st, 0, 'frost');
  placeTower(st, 1, 'dart');
  const startRes = startNextWave(st);
  assert.equal(startRes.ok, true);

  let fired = false;
  let slowed = false;
  for (let i = 0; i < 160; i++) {
    const res = stepDefense(st, 0.05);
    if (res.events.some((e) => e.startsWith('fire:'))) fired = true;
    if (st.enemies.some((e) => e.slowFactor > 0)) slowed = true;
  }
  assert.equal(fired, true);
  assert.equal(slowed, true);

  // Simulate finishing final wave
  st.waveIndex = WAVES.length - 1;
  st.waveActive = true;
  st.spawnQueue = [];
  st.enemies = [];
  const winRes = stepDefense(st, 0.05);
  assert.equal(st.status, 'won');
  assert.ok(winRes.events.includes('won'));
});
