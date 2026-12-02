export const PLAYER = 1;
export const AI = 2;

// 24 standard Nine Men's Morris intersections on a 7x7 grid (0..6)
export const NODE_COORDS = [
  // Outer ring (0..7)
  { x: 0, y: 0 }, { x: 3, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 3 },
  { x: 6, y: 6 }, { x: 3, y: 6 }, { x: 0, y: 6 }, { x: 0, y: 3 },
  // Middle ring (8..15)
  { x: 1, y: 1 }, { x: 3, y: 1 }, { x: 5, y: 1 }, { x: 5, y: 3 },
  { x: 5, y: 5 }, { x: 3, y: 5 }, { x: 1, y: 5 }, { x: 1, y: 3 },
  // Inner ring (16..23)
  { x: 2, y: 2 }, { x: 3, y: 2 }, { x: 4, y: 2 }, { x: 4, y: 3 },
  { x: 4, y: 4 }, { x: 3, y: 4 }, { x: 2, y: 4 }, { x: 2, y: 3 },
];

export const MILLS = [
  // Outer
  [0, 1, 2], [2, 3, 4], [4, 5, 6], [6, 7, 0],
  // Middle
  [8, 9, 10], [10, 11, 12], [12, 13, 14], [14, 15, 8],
  // Inner
  [16, 17, 18], [18, 19, 20], [20, 21, 22], [22, 23, 16],
  // Cross spokes
  [1, 9, 17], [3, 11, 19], [5, 13, 21], [7, 15, 23],
];

export const EDGES = [
  // Outer ring
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0],
  // Middle ring
  [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14], [14, 15], [15, 8],
  // Inner ring
  [16, 17], [17, 18], [18, 19], [19, 20], [20, 21], [21, 22], [22, 23], [23, 16],
  // Spokes
  [1, 9], [9, 17], [3, 11], [11, 19], [5, 13], [13, 21], [7, 15], [15, 23],
];

export const ADJACENCY = (() => {
  const adj = Array.from({ length: 24 }, () => []);
  for (const [a, b] of EDGES) {
    adj[a].push(b);
    adj[b].push(a);
  }
  return adj;
})();

export const NODE_MILLS = (() => {
  const map = Array.from({ length: 24 }, () => []);
  for (const mill of MILLS) {
    for (const n of mill) map[n].push(mill);
  }
  return map;
})();

export function opponentOf(side) {
  return side === PLAYER ? AI : PLAYER;
}

export function countPieces(board, side) {
  let count = 0;
  for (let i = 0; i < 24; i++) if (board[i] === side) count++;
  return count;
}

export function isPartOfMill(board, node, side = board[node]) {
  if (!side) return false;
  for (const [a, b, c] of NODE_MILLS[node]) {
    if (board[a] === side && board[b] === side && board[c] === side) return true;
  }
  return false;
}

export function getCapturableNodes(board, victimSide) {
  const all = [];
  const unprotected = [];
  for (let i = 0; i < 24; i++) {
    if (board[i] === victimSide) {
      all.push(i);
      if (!isPartOfMill(board, i, victimSide)) unprotected.push(i);
    }
  }
  return unprotected.length > 0 ? unprotected : all;
}

export function getPlayerPhase(state, side = state.turn) {
  if (state.toPlace[side] > 0) return 'placing';
  if (countPieces(state.board, side) === 3) return 'flying';
  return 'moving';
}

export function createInitialState() {
  return {
    board: Array(24).fill(0),
    turn: PLAYER,
    toPlace: { [PLAYER]: 9, [AI]: 9 },
    pendingCapture: false,
    winner: 0, // 0 = ongoing, 1 = PLAYER, 2 = AI, 'draw' = draw
    winReason: '',
    noCapturePlies: 0,
    positionCounts: {},
    lastAction: null,
  };
}

export function getLegalDestinations(state, fromNode) {
  if (state.winner || state.pendingCapture) return [];
  const side = state.turn;
  if (state.board[fromNode] !== side) return [];
  const phase = getPlayerPhase(state, side);
  if (phase === 'placing') return [];
  if (phase === 'flying') {
    const dests = [];
    for (let i = 0; i < 24; i++) if (state.board[i] === 0) dests.push(i);
    return dests;
  }
  return ADJACENCY[fromNode].filter((n) => state.board[n] === 0);
}

export function getLegalActions(state) {
  if (state.winner) return [];
  const side = state.turn;
  const opp = opponentOf(side);

  if (state.pendingCapture) {
    return getCapturableNodes(state.board, opp).map((target) => ({ type: 'capture', target }));
  }

  const phase = getPlayerPhase(state, side);
  if (phase === 'placing') {
    const actions = [];
    for (let i = 0; i < 24; i++) {
      if (state.board[i] === 0) actions.push({ type: 'place', to: i });
    }
    return actions;
  }

  const actions = [];
  for (let from = 0; from < 24; from++) {
    if (state.board[from] !== side) continue;
    const dests = getLegalDestinations(state, from);
    for (const to of dests) actions.push({ type: 'move', from, to });
  }
  return actions;
}

function positionKey(board, turn, toPlace) {
  return `${turn}|${toPlace[PLAYER]},${toPlace[AI]}|${board.join('')}`;
}

function checkPostTurnOutcome(nextState) {
  const sideToMove = nextState.turn;
  const prevSide = opponentOf(sideToMove);

  // Only check elimination / blocked-move losses once a player has finished placing
  if (nextState.toPlace[sideToMove] === 0) {
    const remaining = countPieces(nextState.board, sideToMove);
    if (remaining < 3) {
      return {
        ...nextState,
        winner: prevSide,
        winReason: prevSide === PLAYER ? 'AI reduced below 3 pieces!' : 'You have fewer than 3 pieces.',
      };
    }
    const moves = getLegalActions(nextState);
    if (moves.length === 0) {
      return {
        ...nextState,
        winner: prevSide,
        winReason: prevSide === PLAYER ? 'AI has no legal moves!' : 'You have no legal moves.',
      };
    }
  }

  // Draw rules: 50 half-moves without capture after placing, or threefold repetition
  if (nextState.toPlace[PLAYER] === 0 && nextState.toPlace[AI] === 0) {
    if (nextState.noCapturePlies >= 50) {
      return { ...nextState, winner: 'draw', winReason: '50 moves without a capture.' };
    }
    const key = positionKey(nextState.board, nextState.turn, nextState.toPlace);
    const prevCount = nextState.positionCounts[key] || 0;
    const nextCounts = { ...nextState.positionCounts, [key]: prevCount + 1 };
    if (nextCounts[key] >= 3) {
      return {
        ...nextState,
        positionCounts: nextCounts,
        winner: 'draw',
        winReason: 'Threefold position repetition.',
      };
    }
    return { ...nextState, positionCounts: nextCounts };
  }

  return nextState;
}

export function applyAction(state, action) {
  if (state.winner) throw new Error('Game is already finished');
  const side = state.turn;
  const opp = opponentOf(side);
  const board = [...state.board];
  const toPlace = { ...state.toPlace };

  if (action.type === 'capture') {
    if (!state.pendingCapture) throw new Error('No capture is pending');
    const legal = getCapturableNodes(board, opp);
    if (!legal.includes(action.target)) throw new Error(`Illegal capture target: ${action.target}`);
    board[action.target] = 0;
    const next = {
      ...state,
      board,
      toPlace,
      pendingCapture: false,
      turn: opp,
      noCapturePlies: 0,
      lastAction: { ...action, side },
    };
    return checkPostTurnOutcome(next);
  }

  if (state.pendingCapture) throw new Error('Must capture a piece before continuing');

  let landedNode = -1;
  if (action.type === 'place') {
    if (toPlace[side] <= 0 || board[action.to] !== 0) {
      throw new Error(`Illegal placement at ${action.to}`);
    }
    board[action.to] = side;
    toPlace[side] -= 1;
    landedNode = action.to;
  } else if (action.type === 'move') {
    const dests = getLegalDestinations(state, action.from);
    if (!dests.includes(action.to)) {
      throw new Error(`Illegal move ${action.from} -> ${action.to}`);
    }
    board[action.from] = 0;
    board[action.to] = side;
    landedNode = action.to;
  } else {
    throw new Error(`Unknown action type: ${action.type}`);
  }

  const formedMill = isPartOfMill(board, landedNode, side);
  if (formedMill && getCapturableNodes(board, opp).length > 0) {
    return {
      ...state,
      board,
      toPlace,
      pendingCapture: true,
      lastAction: { ...action, side, formedMill: true },
    };
  }

  const bothPlaced = toPlace[PLAYER] === 0 && toPlace[AI] === 0;
  const next = {
    ...state,
    board,
    toPlace,
    pendingCapture: false,
    turn: opp,
    noCapturePlies: bothPlaced ? state.noCapturePlies + 1 : 0,
    lastAction: { ...action, side, formedMill: false },
  };
  return checkPostTurnOutcome(next);
}

// Strategic evaluation from AI's perspective
export function evaluateState(state) {
  if (state.winner === AI) return 10000;
  if (state.winner === PLAYER) return -10000;
  if (state.winner === 'draw') return 0;

  const board = state.board;
  const aiCount = countPieces(board, AI) + state.toPlace[AI];
  const plCount = countPieces(board, PLAYER) + state.toPlace[PLAYER];
  let score = (aiCount - plCount) * 45;

  // Count completed mills and open 2-in-a-row threats
  for (const [a, b, c] of MILLS) {
    const vals = [board[a], board[b], board[c]];
    const aiN = vals.filter((v) => v === AI).length;
    const plN = vals.filter((v) => v === PLAYER).length;
    const emptyN = 3 - aiN - plN;

    if (aiN === 3) score += 26;
    else if (plN === 3) score -= 26;
    else if (aiN === 2 && emptyN === 1) score += 16;
    else if (plN === 2 && emptyN === 1) score -= 18;
  }

  // Control of 4-way spoke hubs (9, 11, 13, 15) & mobility
  for (const hub of [9, 11, 13, 15]) {
    if (board[hub] === AI) score += 8;
    else if (board[hub] === PLAYER) score -= 8;
  }

  // Mobility bonus once placing ends
  if (state.toPlace[AI] === 0 && state.toPlace[PLAYER] === 0) {
    let aiMob = 0;
    let plMob = 0;
    for (let i = 0; i < 24; i++) {
      if (board[i] === AI) aiMob += ADJACENCY[i].filter((n) => board[n] === 0).length;
      else if (board[i] === PLAYER) plMob += ADJACENCY[i].filter((n) => board[n] === 0).length;
    }
    score += (aiMob - plMob) * 3;
  }

  // Pending capture bonus for whoever currently holds it
  if (state.pendingCapture) {
    score += state.turn === AI ? 38 : -38;
  }

  return score;
}

/**
 * Choose a legal tactical action for the AI using bounded depth-2 alpha-beta search.
 */
export function chooseAiAction(state, rng = Math.random) {
  const actions = getLegalActions(state);
  if (actions.length === 0) return null;
  if (actions.length === 1) return actions[0];

  function search(st, depth, alpha, beta) {
    if (depth === 0 || st.winner) return evaluateState(st);
    const acts = getLegalActions(st);
    if (acts.length === 0) return evaluateState(st);

    const maximizing = st.turn === AI;
    // Cap branching order cleanly if flying gives lots of moves
    let ordered = acts;
    if (acts.length > 24) {
      ordered = acts
        .map((act) => ({ act, quick: evaluateState(applyAction(st, act)) }))
        .sort((a, b) => (maximizing ? b.quick - a.quick : a.quick - b.quick))
        .slice(0, 18)
        .map((x) => x.act);
    }

    if (maximizing) {
      let best = -Infinity;
      for (const act of ordered) {
        const next = applyAction(st, act);
        // Keep depth when capture stays on same player
        const nextDepth = next.pendingCapture ? depth : depth - 1;
        const val = search(next, nextDepth, alpha, beta);
        if (val > best) best = val;
        if (best > alpha) alpha = best;
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = Infinity;
      for (const act of ordered) {
        const next = applyAction(st, act);
        const nextDepth = next.pendingCapture ? depth : depth - 1;
        const val = search(next, nextDepth, alpha, beta);
        if (val < best) best = val;
        if (best < beta) beta = best;
        if (beta <= alpha) break;
      }
      return best;
    }
  }

  let bestScore = -Infinity;
  let bestActions = [];

  for (const act of actions) {
    const next = applyAction(state, act);
    const val = search(next, next.pendingCapture ? 1 : 1, -Infinity, Infinity);
    if (val > bestScore + 0.001) {
      bestScore = val;
      bestActions = [act];
    } else if (Math.abs(val - bestScore) <= 0.001) {
      bestActions.push(act);
    }
  }

  return bestActions[Math.floor(rng() * bestActions.length)];
}
