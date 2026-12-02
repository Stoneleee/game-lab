import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLAYER,
  AI,
  ADJACENCY,
  MILLS,
  createInitialState,
  getLegalActions,
  getCapturableNodes,
  applyAction,
  isPartOfMill,
  chooseAiAction,
} from './logic.js';

test('board topology has 24 nodes, symmetric adjacency, and 16 mill lines', () => {
  assert.equal(ADJACENCY.length, 24);
  assert.equal(MILLS.length, 16);
  for (let i = 0; i < 24; i++) {
    assert.ok(ADJACENCY[i].length >= 2 && ADJACENCY[i].length <= 4);
    for (const nb of ADJACENCY[i]) {
      assert.ok(ADJACENCY[nb].includes(i));
    }
  }
});

test('forming a mill triggers pendingCapture and protects opponent mills unless all are in mills', () => {
  let st = createInitialState();
  // Set up AI with a mill on [16,17,18] and one loose piece on 10
  st.board[16] = AI;
  st.board[17] = AI;
  st.board[18] = AI;
  st.board[10] = AI;
  st.board[0] = PLAYER;
  st.board[1] = PLAYER;
  st.toPlace = { [PLAYER]: 7, [AI]: 5 };

  // Player completes mill [0,1,2]
  st = applyAction(st, { type: 'place', to: 2 });
  assert.equal(isPartOfMill(st.board, 2, PLAYER), true);
  assert.equal(st.pendingCapture, true);
  assert.equal(st.turn, PLAYER);

  // Only loose piece 10 should be capturable
  assert.deepEqual(getCapturableNodes(st.board, AI), [10]);

  // If AI only has mill pieces, all of them become capturable
  const allInMillBoard = Array(24).fill(0);
  allInMillBoard[16] = AI;
  allInMillBoard[17] = AI;
  allInMillBoard[18] = AI;
  assert.deepEqual(getCapturableNodes(allInMillBoard, AI), [16, 17, 18]);

  st = applyAction(st, { type: 'capture', target: 10 });
  assert.equal(st.board[10], 0);
  assert.equal(st.pendingCapture, false);
  assert.equal(st.turn, AI);
});

test('flying phase activates at 3 pieces and winning triggers below 3 pieces', () => {
  let st = createInitialState();
  st.toPlace = { [PLAYER]: 0, [AI]: 0 };
  st.turn = PLAYER;
  // Player has 3 pieces and can fly from 0 to 2 to complete mill [0,1,2] -> no, [1,2] + fly 20->0
  st.board[1] = PLAYER;
  st.board[2] = PLAYER;
  st.board[20] = PLAYER;
  // AI has 3 pieces
  st.board[8] = AI;
  st.board[10] = AI;
  st.board[12] = AI;

  // Non-adjacent fly from 20 to 0 is legal when player has 3 pieces
  st = applyAction(st, { type: 'move', from: 20, to: 0 });
  assert.equal(st.pendingCapture, true);

  // Capturing drops AI to 2 pieces -> Player wins immediately
  st = applyAction(st, { type: 'capture', target: 8 });
  assert.equal(st.winner, PLAYER);
});

test('AI immediately completes available mill and always picks legal actions', () => {
  let st = createInitialState();
  st.turn = AI;
  st.board[8] = AI;
  st.board[9] = AI;
  st.board[0] = PLAYER;
  st.board[3] = PLAYER;
  st.toPlace = { [PLAYER]: 7, [AI]: 7 };

  const act = chooseAiAction(st, () => 0);
  assert.deepEqual(act, { type: 'place', to: 10 });

  const afterPlace = applyAction(st, act);
  assert.equal(afterPlace.pendingCapture, true);

  const capAct = chooseAiAction(afterPlace, () => 0);
  assert.equal(capAct.type, 'capture');
  const legalTargets = getLegalActions(afterPlace).map((a) => a.target);
  assert.ok(legalTargets.includes(capAct.target));
});
