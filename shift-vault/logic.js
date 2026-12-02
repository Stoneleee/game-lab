// Tile legend:
// '#' = stone wall
// '.' = smooth vault floor
// 'K' = Key Core start
// 'G' = Gem Socket (goal: Key Core must STOP here)
// 'B' = Heavy Bolt (stops Key Core, nudges 1 tile forward if next cell is passable)
// 'S' = Brass Switch (sliding over or stopping on it unlocks all 'D' vault gates)
// 'D' = Locked Vault Gate (solid until 'S' is triggered)

export const LEVELS = [
  {
    id: 1,
    name: 'First Ricochet',
    tip: 'Slide the Key Core — it glides until it hits a wall.',
    grid: [
      '#######',
      '#K....#',
      '###...#',
      '#.#...#',
      '#G....#',
      '#######'
    ]
  },
  {
    id: 2,
    name: 'Quick Bank',
    tip: 'Bank off pillars to stop cleanly on the emerald socket.',
    grid: [
      '#######',
      '#K..#.#',
      '#G....#',
      '#.#...#',
      '#....##',
      '#######'
    ]
  },
  {
    id: 3,
    name: 'Pinball Vault',
    tip: 'You must STOP on the gem, not just glide past it.',
    grid: [
      '#######',
      '#K....#',
      '#.#..##',
      '#.....#',
      '##..#.#',
      '#G....#',
      '#######'
    ]
  },
  {
    id: 4,
    name: 'Nudge the Bolt',
    tip: 'Bumping a Heavy Bolt nudges it 1 tile forward to reshape the room.',
    grid: [
      '#######',
      '#K..B.#',
      '#....##',
      '#.#G..#',
      '#.....#',
      '#######'
    ]
  },
  {
    id: 5,
    name: 'Brass Switch',
    tip: 'Glide across the Brass Switch (S) to unlock the red Vault Gate.',
    grid: [
      '#######',
      '#K.G.S#',
      '###...#',
      '#..D..#',
      '#.#...#',
      '#######'
    ]
  },
  {
    id: 6,
    name: 'Switch & Bolt',
    tip: 'Use the bolt and brass switch together to reach the vault core.',
    grid: [
      '########',
      '#K..B.S#',
      '#.#....#',
      '#..D...#',
      '#..#G..#',
      '#.....##',
      '########'
    ]
  },
  {
    id: 7,
    name: 'Corner Bank',
    tip: 'Six crisp slides around the center pillar.',
    grid: [
      '#######',
      '#K.#..#',
      '#.....#',
      '#..#G.#',
      '#....##',
      '#######'
    ]
  },
  {
    id: 8,
    name: 'Twin Stoppers',
    tip: 'Push the bolt upward to build your own stopping wall.',
    grid: [
      '########',
      '#K...#.#',
      '#G.B...#',
      '#.#..#.#',
      '#....#.#',
      '#.#....#',
      '########'
    ]
  },
  {
    id: 9,
    name: 'Gatekeeper',
    tip: 'Hit the brass switch, then line up the gate corridor.',
    grid: [
      '########',
      '#K.#..S#',
      '#.....##',
      '###GDD##',
      '#...#..#',
      '#.#....#',
      '########'
    ]
  },
  {
    id: 10,
    name: 'Labyrinth Bank',
    tip: 'Read two rebounds ahead to land on the gem.',
    grid: [
      '########',
      '#K.#...#',
      '#....#.#',
      '#.#..G.#',
      '#...#..#',
      '#.#...##',
      '#......#',
      '########'
    ]
  },
  {
    id: 11,
    name: 'Inner Sanctum',
    tip: 'Nudge the central bolt repeatedly to unlock the right bank.',
    grid: [
      '#########',
      '#K...#..#',
      '#.#.....#',
      '#..B.#.G#',
      '#.#...#.#',
      '#...#...#',
      '#.#....##',
      '#########'
    ]
  },
  {
    id: 12,
    name: 'Master Vault',
    tip: 'Switch, bolt nudging, and bank shots combined.',
    grid: [
      '#########',
      '#K..#..S#',
      '#..B....#',
      '###.D.#.#',
      '#...#...#',
      '#.#..G..#',
      '#.....#.#',
      '#########'
    ]
  }
];

export const DIRS = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 }
};

export function parseLevel(level) {
  const rows = level.grid.length;
  const cols = level.grid[0].length;
  const walls = [];
  const gates = [];
  const switches = [];
  const bolts = [];
  let key = null;
  let goal = null;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const ch = level.grid[y][x];
      if (ch === '#') walls.push({ x, y });
      else if (ch === 'K') key = { x, y };
      else if (ch === 'G') goal = { x, y };
      else if (ch === 'B') bolts.push({ x, y });
      else if (ch === 'S') switches.push({ x, y });
      else if (ch === 'D') gates.push({ x, y });
    }
  }
  if (!key || !goal) throw new Error(`Level ${level.id} missing K or G`);
  return { rows, cols, walls, gates, switches, bolts, key, goal };
}

export function createVaultState(levelIndex = 0) {
  const idx = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
  const level = LEVELS[idx];
  const parsed = parseLevel(level);
  return {
    levelIndex: idx,
    level,
    rows: parsed.rows,
    cols: parsed.cols,
    walls: parsed.walls,
    gates: parsed.gates,
    switches: parsed.switches,
    goal: parsed.goal,
    key: { ...parsed.key },
    bolts: parsed.bolts.map((b) => ({ ...b })),
    unlocked: parsed.gates.length === 0,
    moves: 0,
    history: [],
    status: 'playing' // 'playing' | 'won'
  };
}

function hasAt(list, x, y) {
  return list.some((p) => p.x === x && p.y === y);
}

function isSolidWallOrGate(state, x, y, unlocked) {
  if (x < 0 || y < 0 || x >= state.cols || y >= state.rows) return true;
  if (hasAt(state.walls, x, y)) return true;
  if (!unlocked && hasAt(state.gates, x, y)) return true;
  return false;
}

export function slideKey(state, dirName) {
  if (state.status !== 'playing') return { state, moved: false, path: [] };
  const dir = DIRS[dirName];
  if (!dir) return { state, moved: false, path: [] };

  let kx = state.key.x;
  let ky = state.key.y;
  let unlocked = state.unlocked;
  const bolts = state.bolts.map((b) => ({ ...b }));
  const path = [{ x: kx, y: ky }];
  let boltNudged = null;

  while (true) {
    const nx = kx + dir.dx;
    const ny = ky + dir.dy;
    if (isSolidWallOrGate(state, nx, ny, unlocked)) break;

    const boltIdx = bolts.findIndex((b) => b.x === nx && b.y === ny);
    if (boltIdx >= 0) {
      // Nudge bolt 1 cell forward if clear of walls, locked gates, other bolts
      const bx = nx + dir.dx;
      const by = ny + dir.dy;
      const blocked =
        isSolidWallOrGate(state, bx, by, unlocked) ||
        bolts.some((b, idx) => idx !== boltIdx && b.x === bx && b.y === by);
      if (!blocked) {
        bolts[boltIdx] = { x: bx, y: by };
        boltNudged = { from: { x: nx, y: ny }, to: { x: bx, y: by } };
        if (hasAt(state.switches, bx, by)) unlocked = true;
      }
      break;
    }

    kx = nx;
    ky = ny;
    path.push({ x: kx, y: ky });
    if (hasAt(state.switches, kx, ky)) {
      unlocked = true;
    }
  }

  const changed =
    kx !== state.key.x ||
    ky !== state.key.y ||
    unlocked !== state.unlocked ||
    boltNudged !== null;

  if (!changed) {
    return { state, moved: false, path, boltNudged: null };
  }

  const won = kx === state.goal.x && ky === state.goal.y;
  const snapshot = {
    key: { ...state.key },
    bolts: state.bolts.map((b) => ({ ...b })),
    unlocked: state.unlocked
  };

  return {
    moved: true,
    path,
    boltNudged,
    state: {
      ...state,
      key: { x: kx, y: ky },
      bolts,
      unlocked,
      moves: state.moves + 1,
      history: [...state.history, snapshot],
      status: won ? 'won' : 'playing'
    }
  };
}

export function undoVault(state) {
  if (state.history.length === 0) return state;
  const prev = state.history[state.history.length - 1];
  return {
    ...state,
    key: { ...prev.key },
    bolts: prev.bolts.map((b) => ({ ...b })),
    unlocked: prev.unlocked,
    moves: Math.max(0, state.moves - 1),
    history: state.history.slice(0, -1),
    status: 'playing'
  };
}

export function solveVault(level, maxStates = 25000) {
  const initial = createVaultState(LEVELS.indexOf(level) >= 0 ? LEVELS.indexOf(level) : 0);
  // Build directly from passed level so ad-hoc tests work too
  const parsed = parseLevel(level);
  const start = {
    ...initial,
    level,
    rows: parsed.rows,
    cols: parsed.cols,
    walls: parsed.walls,
    gates: parsed.gates,
    switches: parsed.switches,
    goal: parsed.goal,
    key: { ...parsed.key },
    bolts: parsed.bolts.map((b) => ({ ...b })),
    unlocked: parsed.gates.length === 0,
    moves: 0,
    history: [],
    status: 'playing'
  };

  const sig = (s) =>
    `${s.key.x},${s.key.y}|${s.unlocked ? 1 : 0}|${s.bolts.map((b) => `${b.x},${b.y}`).join(';')}`;

  const visited = new Set([sig(start)]);
  const queue = [{ s: start, path: [] }];
  let head = 0;

  while (head < queue.length && visited.size < maxStates) {
    const { s, path } = queue[head++];
    for (const dirName of ['up', 'down', 'left', 'right']) {
      const res = slideKey(s, dirName);
      if (!res.moved) continue;
      const nextPath = [...path, dirName];
      if (res.state.status === 'won') {
        return { solvable: true, minMoves: nextPath.length, solution: nextPath };
      }
      const k = sig(res.state);
      if (!visited.has(k)) {
        visited.add(k);
        queue.push({ s: res.state, path: nextPath });
      }
    }
  }
  return { solvable: false, minMoves: -1, solution: [] };
}
