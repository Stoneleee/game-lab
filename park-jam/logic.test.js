import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVELS,
  buildOccupancy,
  createState,
  getMoveBounds,
  applyMove,
  undoMove,
  solveLevel
} from './logic.js';

test('all Park Jam levels have valid grids and verified solutions within moveLimit', () => {
  assert.ok(LEVELS.length >= 8, 'Expected at least 8 levels');
  for (const level of LEVELS) {
    assert.doesNotThrow(() => buildOccupancy(level.cars), `Level ${level.id} layout invalid`);
    const res = solveLevel(level);
    assert.equal(res.solvable, true, `Level ${level.id} (${level.name}) should be solvable`);
    assert.ok(
      res.minMoves <= level.moveLimit,
      `Level ${level.id} (${level.name}) minMoves=${res.minMoves} exceeds moveLimit=${level.moveLimit}`
    );
  }
});

test('move bounds block sliding through other cars and undo restores state', () => {
  let s = createState(0);
  const heroBounds = getMoveBounds(s.cars, 'H');
  assert.deepEqual(heroBounds, { min: 0, max: 1 });

  // Move vertical car A down to y=3? B is at (1..3, y=4), so A (len 3 at x=3) cannot reach y=2 without moving B
  const aBounds = getMoveBounds(s.cars, 'A');
  assert.deepEqual(aBounds, { min: 0, max: 1 });

  // Move B left to x=0
  const m1 = applyMove(s, 'B', 0);
  assert.equal(m1.moved, true);
  assert.equal(m1.state.moves, 1);

  // Now A can slide all the way down to y=3 (rows 3,4,5) clearing row 2 -> win!
  const m2 = applyMove(m1.state, 'A', 3);
  assert.equal(m2.moved, true);
  assert.equal(m2.state.status, 'won');

  // Undo works from prior state
  const undone = undoMove(m1.state);
  assert.equal(undone.moves, 0);
  assert.equal(undone.cars.find((c) => c.id === 'B').x, 1);
});

test('running out of moves triggers failed state and undo recovers', () => {
  let s = createState(0);
  for (let i = 0; i < s.level.moveLimit; i++) {
    const target = i % 2 === 0 ? 0 : 1;
    s = applyMove(s, 'H', target).state;
  }
  assert.equal(s.status, 'failed');
  const recovered = undoMove(s);
  assert.equal(recovered.status, 'playing');
  assert.equal(recovered.moves, s.level.moveLimit - 1);
});
