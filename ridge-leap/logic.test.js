import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, PHYSICS, aabbOverlap, createLevelState, stepLevel } from './logic.js';

test('has at least 10 complete handcrafted levels with valid spawn and goal', () => {
  assert.ok(LEVELS.length >= 10, `expected >= 10 levels, got ${LEVELS.length}`);
  for (const lvl of LEVELS) {
    assert.ok(lvl.name.length > 0);
    assert.ok(lvl.width >= 640);
    assert.ok(lvl.platforms.length >= 2);
    assert.ok(lvl.goal.x > lvl.spawn.x);
    assert.ok(lvl.goal.x < lvl.width);
  }
});

test('player lands cleanly on floor platform without falling through', () => {
  let st = createLevelState(0);
  for (let i = 0; i < 30; i++) {
    st = stepLevel(st, { left: false, right: false, jumpPressed: false, jumpHeld: false }, 1 / 60).state;
  }
  assert.equal(st.player.grounded, true);
  assert.equal(st.player.y + st.player.h, st.def.platforms[0].y);
});

test('coyote time lets player jump right after stepping off a ledge', () => {
  let st = createLevelState(0);
  // Settle on ground, then place player just past edge of first platform
  st.player.grounded = true;
  st.player.coyoteTimer = PHYSICS.coyoteTime;
  st.player.x = 305;
  st.player.y = 270;

  // Step 1 frame without jumping -> loses grounded, keeps coyote timer > 0
  st = stepLevel(st, { left: false, right: true, jumpPressed: false, jumpHeld: false }, 1 / 60).state;
  assert.equal(st.player.grounded, false);
  assert.ok(st.player.coyoteTimer > 0);

  // Press jump during coyote window -> triggers jump
  const res = stepLevel(st, { left: false, right: true, jumpPressed: true, jumpHeld: true }, 1 / 60);
  assert.ok(res.events.includes('jump'));
  assert.ok(res.state.player.vy < -400);
});

test('jump buffer executes jump automatically upon landing', () => {
  let st = createLevelState(0);
  st.player.x = 60;
  st.player.y = 258; // 12px above floor at y=300 (playerH=30 -> bottom 288)
  st.player.vy = 200;
  st.player.grounded = false;
  st.player.coyoteTimer = 0;

  // Press jump slightly before touching ground
  let res = stepLevel(st, { left: false, right: false, jumpPressed: true, jumpHeld: true }, 1 / 60);
  st = res.state;
  assert.ok(st.player.jumpBufferTimer > 0);

  let jumped = false;
  for (let i = 0; i < 10; i++) {
    res = stepLevel(st, { left: false, right: false, jumpPressed: false, jumpHeld: true }, 1 / 60);
    st = res.state;
    if (res.events.includes('jump')) {
      jumped = true;
      break;
    }
  }
  assert.equal(jumped, true);
});

test('spikes and pits trigger dead status and flag triggers win status', () => {
  // Spike collision in level 2 (index 2)
  let st = createLevelState(2);
  const spike = st.def.spikes[0];
  st.player.x = spike.x + 2;
  st.player.y = spike.y - st.player.h + 10;
  const deadRes = stepLevel(st, { left: false, right: false, jumpPressed: false, jumpHeld: false }, 1 / 60);
  assert.equal(deadRes.state.status, 'dead');

  // Goal collision in level 0
  let stWin = createLevelState(0);
  stWin.player.x = stWin.def.goal.x;
  stWin.player.y = stWin.def.goal.y;
  const winRes = stepLevel(stWin, { left: false, right: false, jumpPressed: false, jumpHeld: false }, 1 / 60);
  assert.equal(winRes.state.status, 'won');
});

test('aabbOverlap detects overlapping and non-overlapping boxes accurately', () => {
  assert.equal(aabbOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 }), true);
  assert.equal(aabbOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 10, h: 10 }), false);
});
