export const GRID_SIZE = 6;
export const EXIT_ROW = 2;

export const LEVELS = [
  {
    id: 1,
    name: 'First Out',
    moveLimit: 6,
    cars: [
      { id: 'H', x: 1, y: 2, len: 2, dir: 'h', color: 'hero', label: 'EXIT' },
      { id: 'A', x: 3, y: 1, len: 3, dir: 'v', color: 'cobalt' },
      { id: 'B', x: 1, y: 4, len: 3, dir: 'h', color: 'amber' }
    ]
  },
  {
    id: 2,
    name: 'Crosswalk',
    moveLimit: 8,
    cars: [
      { id: 'H', x: 0, y: 2, len: 2, dir: 'h', color: 'hero', label: 'EXIT' },
      { id: 'A', x: 2, y: 1, len: 2, dir: 'v', color: 'teal' },
      { id: 'B', x: 1, y: 3, len: 2, dir: 'h', color: 'amber' },
      { id: 'C', x: 4, y: 1, len: 3, dir: 'v', color: 'violet' },
      { id: 'D', x: 3, y: 4, len: 3, dir: 'h', color: 'slate' }
    ]
  },
  {
    id: 3,
    name: 'Boxed In',
    moveLimit: 10,
    cars: [
      { id: 'H', x: 1, y: 2, len: 2, dir: 'h', color: 'hero', label: 'EXIT' },
      { id: 'A', x: 0, y: 0, len: 3, dir: 'v', color: 'cobalt' },
      { id: 'B', x: 1, y: 0, len: 2, dir: 'h', color: 'lime' },
      { id: 'C', x: 3, y: 0, len: 3, dir: 'v', color: 'amber' },
      { id: 'D', x: 2, y: 3, len: 2, dir: 'h', color: 'teal' },
      { id: 'E', x: 5, y: 1, len: 3, dir: 'v', color: 'violet' },
      { id: 'F', x: 3, y: 5, len: 3, dir: 'h', color: 'slate' }
    ]
  },
  {
    id: 4,
    name: 'Valet Shuffle',
    moveLimit: 9,
    cars: [
      { id: 'H', x: 1, y: 2, len: 2, dir: 'h', color: 'hero', label: 'EXIT' },
      { id: 'A', x: 0, y: 0, len: 2, dir: 'h', color: 'teal' },
      { id: 'B', x: 0, y: 1, len: 3, dir: 'v', color: 'cobalt' },
      { id: 'C', x: 3, y: 1, len: 3, dir: 'v', color: 'amber' },
      { id: 'D', x: 1, y: 4, len: 3, dir: 'h', color: 'violet' },
      { id: 'E', x: 4, y: 3, len: 2, dir: 'v', color: 'lime' },
      { id: 'F', x: 2, y: 0, len: 3, dir: 'h', color: 'slate' },
      { id: 'G', x: 5, y: 0, len: 3, dir: 'v', color: 'pink' },
      { id: 'I', x: 2, y: 5, len: 3, dir: 'h', color: 'teal' }
    ]
  },
  {
    id: 5,
    name: 'Compact Alley',
    moveLimit: 10,
    cars: [
      { id: 'H', x: 0, y: 2, len: 2, dir: 'h', color: 'hero', label: 'EXIT' },
      { id: 'A', x: 1, y: 3, len: 2, dir: 'h', color: 'amber' },
      { id: 'B', x: 3, y: 5, len: 2, dir: 'h', color: 'teal' },
      { id: 'C', x: 0, y: 0, len: 2, dir: 'v', color: 'violet' },
      { id: 'D', x: 2, y: 4, len: 2, dir: 'v', color: 'lime' },
      { id: 'E', x: 3, y: 1, len: 2, dir: 'v', color: 'pink' },
      { id: 'F', x: 2, y: 0, len: 2, dir: 'h', color: 'slate' },
      { id: 'G', x: 4, y: 1, len: 2, dir: 'v', color: 'cobalt' },
      { id: 'I', x: 2, y: 1, len: 2, dir: 'v', color: 'amber' },
      { id: 'J', x: 5, y: 0, len: 3, dir: 'v', color: 'teal' },
      { id: 'K', x: 0, y: 4, len: 2, dir: 'v', color: 'violet' }
    ]
  },
  {
    id: 6,
    name: 'Tight Corner',
    moveLimit: 12,
    cars: [
      { id: 'H', x: 0, y: 2, len: 2, dir: 'h', color: 'hero', label: 'EXIT' },
      { id: 'A', x: 0, y: 0, len: 2, dir: 'v', color: 'cobalt' },
      { id: 'B', x: 1, y: 0, len: 3, dir: 'h', color: 'amber' },
      { id: 'C', x: 2, y: 1, len: 2, dir: 'v', color: 'teal' },
      { id: 'D', x: 4, y: 0, len: 3, dir: 'v', color: 'violet' },
      { id: 'E', x: 0, y: 3, len: 3, dir: 'h', color: 'lime' },
      { id: 'F', x: 3, y: 2, len: 2, dir: 'v', color: 'pink' },
      { id: 'G', x: 3, y: 4, len: 2, dir: 'h', color: 'slate' },
      { id: 'I', x: 5, y: 2, len: 3, dir: 'v', color: 'cobalt' },
      { id: 'J', x: 0, y: 5, len: 3, dir: 'h', color: 'amber' }
    ]
  },
  {
    id: 7,
    name: 'Double Lock',
    moveLimit: 13,
    cars: [
      { id: 'H', x: 0, y: 2, len: 2, dir: 'h', color: 'hero', label: 'EXIT' },
      { id: 'A', x: 2, y: 0, len: 3, dir: 'v', color: 'amber' },
      { id: 'B', x: 0, y: 3, len: 2, dir: 'h', color: 'cobalt' },
      { id: 'C', x: 3, y: 1, len: 2, dir: 'v', color: 'teal' },
      { id: 'D', x: 3, y: 3, len: 2, dir: 'h', color: 'violet' },
      { id: 'E', x: 4, y: 0, len: 2, dir: 'h', color: 'lime' },
      { id: 'F', x: 5, y: 1, len: 3, dir: 'v', color: 'pink' },
      { id: 'G', x: 2, y: 5, len: 3, dir: 'h', color: 'slate' },
      { id: 'I', x: 0, y: 4, len: 2, dir: 'v', color: 'amber' }
    ]
  },
  {
    id: 8,
    name: 'Gridlock Plaza',
    moveLimit: 14,
    cars: [
      { id: 'H', x: 1, y: 2, len: 2, dir: 'h', color: 'hero', label: 'EXIT' },
      { id: 'A', x: 3, y: 4, len: 3, dir: 'h', color: 'amber' },
      { id: 'B', x: 4, y: 3, len: 2, dir: 'h', color: 'teal' },
      { id: 'C', x: 1, y: 5, len: 3, dir: 'h', color: 'violet' },
      { id: 'D', x: 0, y: 0, len: 2, dir: 'v', color: 'lime' },
      { id: 'E', x: 0, y: 3, len: 2, dir: 'v', color: 'pink' },
      { id: 'F', x: 1, y: 0, len: 2, dir: 'h', color: 'slate' },
      { id: 'G', x: 3, y: 1, len: 2, dir: 'v', color: 'cobalt' },
      { id: 'I', x: 5, y: 0, len: 2, dir: 'v', color: 'amber' },
      { id: 'J', x: 3, y: 0, len: 2, dir: 'h', color: 'teal' },
      { id: 'K', x: 2, y: 3, len: 2, dir: 'v', color: 'violet' }
    ]
  },
  {
    id: 9,
    name: 'Service Bay',
    moveLimit: 16,
    cars: [
      { id: 'H', x: 0, y: 2, len: 2, dir: 'h', color: 'hero', label: 'EXIT' },
      { id: 'A', x: 3, y: 1, len: 2, dir: 'v', color: 'amber' },
      { id: 'B', x: 5, y: 3, len: 2, dir: 'v', color: 'teal' },
      { id: 'C', x: 2, y: 3, len: 3, dir: 'h', color: 'violet' },
      { id: 'D', x: 2, y: 0, len: 2, dir: 'h', color: 'lime' },
      { id: 'E', x: 4, y: 4, len: 2, dir: 'v', color: 'pink' },
      { id: 'F', x: 2, y: 1, len: 2, dir: 'v', color: 'slate' },
      { id: 'G', x: 2, y: 4, len: 2, dir: 'h', color: 'cobalt' },
      { id: 'I', x: 0, y: 0, len: 2, dir: 'v', color: 'amber' },
      { id: 'J', x: 1, y: 4, len: 2, dir: 'v', color: 'teal' },
      { id: 'K', x: 4, y: 1, len: 2, dir: 'v', color: 'violet' }
    ]
  },
  {
    id: 10,
    name: 'Penthouse Exit',
    moveLimit: 19,
    cars: [
      { id: 'H', x: 0, y: 2, len: 2, dir: 'h', color: 'hero', label: 'EXIT' },
      { id: 'A', x: 0, y: 4, len: 2, dir: 'v', color: 'amber' },
      { id: 'B', x: 2, y: 0, len: 3, dir: 'h', color: 'teal' },
      { id: 'C', x: 2, y: 1, len: 2, dir: 'v', color: 'violet' },
      { id: 'D', x: 5, y: 3, len: 2, dir: 'v', color: 'lime' },
      { id: 'E', x: 3, y: 4, len: 2, dir: 'h', color: 'pink' },
      { id: 'F', x: 1, y: 0, len: 2, dir: 'v', color: 'slate' },
      { id: 'G', x: 1, y: 4, len: 2, dir: 'h', color: 'cobalt' },
      { id: 'I', x: 2, y: 5, len: 3, dir: 'h', color: 'amber' },
      { id: 'J', x: 2, y: 3, len: 2, dir: 'h', color: 'teal' },
      { id: 'K', x: 4, y: 1, len: 2, dir: 'v', color: 'violet' },
      { id: 'L', x: 5, y: 0, len: 2, dir: 'v', color: 'lime' }
    ]
  }
];

export function cloneCars(cars) {
  return cars.map((c) => ({ ...c }));
}

export function buildOccupancy(cars, ignoreId = null) {
  const grid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
  for (const car of cars) {
    if (car.id === ignoreId) continue;
    for (let i = 0; i < car.len; i++) {
      const cx = car.dir === 'h' ? car.x + i : car.x;
      const cy = car.dir === 'v' ? car.y + i : car.y;
      if (cx < 0 || cx >= GRID_SIZE || cy < 0 || cy >= GRID_SIZE) {
        throw new Error(`Car ${car.id} out of bounds at (${cx},${cy})`);
      }
      if (grid[cy][cx] !== null) {
        throw new Error(`Overlap at (${cx},${cy}) between ${grid[cy][cx]} and ${car.id}`);
      }
      grid[cy][cx] = car.id;
    }
  }
  return grid;
}

export function getMoveBounds(cars, carId) {
  const car = cars.find((c) => c.id === carId);
  if (!car) return { min: 0, max: 0 };
  const grid = buildOccupancy(cars, carId);
  if (car.dir === 'h') {
    let min = car.x;
    while (min > 0 && grid[car.y][min - 1] === null) min--;
    let max = car.x;
    while (max + car.len < GRID_SIZE && grid[car.y][max + car.len] === null) max++;
    return { min, max };
  }
  let min = car.y;
  while (min > 0 && grid[min - 1][car.x] === null) min--;
  let max = car.y;
  while (max + car.len < GRID_SIZE && grid[max + car.len][car.x] === null) max++;
  return { min, max };
}

export function isHeroClearToExit(cars) {
  const hero = cars.find((c) => c.id === 'H');
  if (!hero || hero.dir !== 'h' || hero.y !== EXIT_ROW) return false;
  const grid = buildOccupancy(cars, 'H');
  for (let x = hero.x + hero.len; x < GRID_SIZE; x++) {
    if (grid[EXIT_ROW][x] !== null) return false;
  }
  return true;
}

export function createState(levelIndex = 0) {
  const idx = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
  const level = LEVELS[idx];
  return {
    levelIndex: idx,
    level,
    cars: cloneCars(level.cars),
    moves: 0,
    history: [],
    status: 'playing' // 'playing' | 'won' | 'failed'
  };
}

export function applyMove(state, carId, targetPos) {
  if (state.status !== 'playing') return { state, moved: false, clampedPos: targetPos };
  const carIndex = state.cars.findIndex((c) => c.id === carId);
  if (carIndex < 0) return { state, moved: false, clampedPos: targetPos };
  const car = state.cars[carIndex];
  const bounds = getMoveBounds(state.cars, carId);
  const clamped = Math.max(bounds.min, Math.min(bounds.max, Math.round(targetPos)));
  const prevPos = car.dir === 'h' ? car.x : car.y;
  if (clamped === prevPos) {
    return { state, moved: false, clampedPos: clamped };
  }
  const nextCars = cloneCars(state.cars);
  if (car.dir === 'h') nextCars[carIndex].x = clamped;
  else nextCars[carIndex].y = clamped;

  const nextMoves = state.moves + 1;
  const hero = nextCars.find((c) => c.id === 'H');
  const won = hero.x + hero.len === GRID_SIZE || isHeroClearToExit(nextCars);
  let status = 'playing';
  if (won) {
    // Snap hero to exit edge on win
    hero.x = GRID_SIZE - hero.len;
    status = 'won';
  } else if (nextMoves >= state.level.moveLimit) {
    status = 'failed';
  }

  return {
    moved: true,
    clampedPos: clamped,
    state: {
      ...state,
      cars: nextCars,
      moves: nextMoves,
      history: [...state.history, cloneCars(state.cars)],
      status
    }
  };
}

export function undoMove(state) {
  if (state.history.length === 0) return state;
  const prevCars = state.history[state.history.length - 1];
  return {
    ...state,
    cars: cloneCars(prevCars),
    moves: Math.max(0, state.moves - 1),
    history: state.history.slice(0, -1),
    status: 'playing'
  };
}

export function solveLevel(level, maxStates = 60000) {
  const start = cloneCars(level.cars);
  buildOccupancy(start); // validates no overlap/bounds
  const keyOf = (cars) => cars.map((c) => (c.dir === 'h' ? c.x : c.y)).join(',');
  if (isHeroClearToExit(start)) return { solvable: true, minMoves: 1 };

  const visited = new Set([keyOf(start)]);
  const queue = [{ cars: start, depth: 0 }];
  let head = 0;

  while (head < queue.length && visited.size < maxStates) {
    const { cars, depth } = queue[head++];
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i];
      const { min, max } = getMoveBounds(cars, car.id);
      const cur = car.dir === 'h' ? car.x : car.y;
      for (let pos = min; pos <= max; pos++) {
        if (pos === cur) continue;
        const next = cloneCars(cars);
        if (car.dir === 'h') next[i].x = pos;
        else next[i].y = pos;
        if (isHeroClearToExit(next)) {
          return { solvable: true, minMoves: depth + 1 };
        }
        const k = keyOf(next);
        if (!visited.has(k)) {
          visited.add(k);
          queue.push({ cars: next, depth: depth + 1 });
        }
      }
    }
  }
  return { solvable: false, minMoves: -1, explored: visited.size };
}
