export const LANE_COUNT = 3;
export const BASE_SPEED = 11.5;
export const MAX_SPEED = 24.5;
export const SPEED_RAMP = 0.24; // units/sec^2
export const JUMP_DURATION = 0.56;
export const SLIDE_DURATION = 0.52;
export const SPAWN_Z = 34;

export function createRng(seed = 5150) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createRunnerState(seed = Date.now(), best = 0) {
  return {
    rng: createRng(seed),
    status: 'playing', // 'playing' | 'crashed'
    lane: 1,
    visualLane: 1,
    jumpTimer: 0,
    slideTimer: 0,
    speed: BASE_SPEED,
    distance: 0,
    chips: 0,
    score: 0,
    best,
    spawnDist: 10,
    nextId: 1,
    items: [], // { id, lane, z, kind: 'wall'|'hurdle'|'beam'|'chip', collected }
    crashReason: '',
    lastEvent: '' // 'chip' | 'crash' | ''
  };
}

export function switchLane(state, delta) {
  if (state.status !== 'playing') return false;
  const next = Math.max(0, Math.min(LANE_COUNT - 1, state.lane + delta));
  if (next === state.lane) return false;
  state.lane = next;
  return true;
}

export function triggerJump(state) {
  if (state.status !== 'playing') return false;
  if (state.jumpTimer > 0.08) return false;
  state.slideTimer = 0;
  state.jumpTimer = JUMP_DURATION;
  return true;
}

export function triggerSlide(state) {
  if (state.status !== 'playing') return false;
  state.jumpTimer = 0;
  state.slideTimer = SLIDE_DURATION;
  return true;
}

export function isCollision(kind, jumpTimer, slideTimer) {
  if (kind === 'wall') return true;
  if (kind === 'hurdle') return jumpTimer <= 0.04;
  if (kind === 'beam') return slideTimer <= 0.04;
  return false;
}

function spawnWave(state) {
  const r = state.rng;
  // Always keep at least 1 open lane so every wave is fair
  const openLane = Math.floor(r() * LANE_COUNT);
  const kinds = ['wall', 'hurdle', 'beam'];
  for (let lane = 0; lane < LANE_COUNT; lane++) {
    if (lane === openLane) {
      if (r() < 0.7) {
        state.items.push({ id: state.nextId++, lane, z: SPAWN_Z, kind: 'chip', collected: false });
      }
      continue;
    }
    if (r() < 0.78) {
      const kind = kinds[Math.floor(r() * kinds.length)];
      state.items.push({ id: state.nextId++, lane, z: SPAWN_Z, kind, collected: false });
    }
  }
}

export function stepRunner(state, dt) {
  const stepDt = Math.min(0.05, Math.max(0, dt));
  state.lastEvent = '';

  if (state.status !== 'playing') return state;

  state.speed = Math.min(MAX_SPEED, state.speed + SPEED_RAMP * stepDt);
  const dz = state.speed * stepDt;
  state.distance += dz;
  state.score = Math.floor(state.distance * 4) + state.chips * 25;
  if (state.score > state.best) state.best = state.score;

  state.visualLane += (state.lane - state.visualLane) * Math.min(1, stepDt * 18);
  state.jumpTimer = Math.max(0, state.jumpTimer - stepDt);
  state.slideTimer = Math.max(0, state.slideTimer - stepDt);

  state.spawnDist -= dz;
  if (state.spawnDist <= 0) {
    spawnWave(state);
    // Spacing tightens gently as speed rises, staying readable
    state.spawnDist = Math.max(8.5, 13.5 - (state.speed - BASE_SPEED) * 0.25);
  }

  for (const item of state.items) {
    const prevZ = item.z;
    item.z -= dz;

    // Player sits at z = 1.6 .. 2.4
    if (!item.collected && item.lane === state.lane && prevZ >= 1.2 && item.z <= 2.3 && item.z >= 0.7) {
      if (item.kind === 'chip') {
        item.collected = true;
        state.chips += 1;
        state.score = Math.floor(state.distance * 4) + state.chips * 25;
        if (state.score > state.best) state.best = state.score;
        state.lastEvent = 'chip';
      } else if (isCollision(item.kind, state.jumpTimer, state.slideTimer)) {
        state.status = 'crashed';
        state.lastEvent = 'crash';
        state.crashReason =
          item.kind === 'wall'
            ? 'Slammed a red barrier!'
            : item.kind === 'hurdle'
            ? 'Clipped a low hurdle — Jump or dodge!'
            : 'Bumped an overhead beam — Slide or dodge!';
        return state;
      }
    }
  }

  state.items = state.items.filter((it) => !it.collected && it.z > -2);
  return state;
}
