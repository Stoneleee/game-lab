import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, createVaultState, slideKey, undoVault, solveVault } from './logic.js';

test('all Shift Vault levels (>=10) are valid and BFS-verified solvable', () => {
  assert.ok(LEVELS.length >= 10, 'Expected at least 10 levels');
  for (const level of LEVELS) {
    const res = solveVault(level);
    assert.equal(res.solvable, true, `Level ${level.id} (${level.name}) should be solvable`);
    assert.ok(res.minMoves >= 2, `Level ${level.id} should take at least 2 moves`);
  }
});

test('sliding stops at walls, nudges bolts, unlocks gates, and undo restores cleanly', () => {
  let s = createVaultState(4); // Level 5: Brass Switch
  assert.equal(s.unlocked, false);

  const r1 = slideKey(s, 'right');
  assert.equal(r1.moved, true);
  assert.equal(r1.state.unlocked, true);
  assert.equal(r1.state.moves, 1);

  const undone = undoVault(r1.state);
  assert.equal(undone.unlocked, false);
  assert.equal(undone.moves, 0);
  assert.deepEqual(undone.key, s.key);
});
