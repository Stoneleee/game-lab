export const MAP_WIDTH = 640;
export const MAP_HEIGHT = 420;
export const PLAYER_RADIUS = 13;
export const HIDE_PREP_SECONDS = 5;
export const HIDE_ROUND_SECONDS = 35;
export const SEEK_ROUND_SECONDS = 40;
export const SEEKER_CONE_RANGE = 148;
export const SEEKER_CONE_HALF_ANGLE = 0.54; // ~31 deg each side

// Solid interior walls dividing the cozy house into 4 connected rooms with doorways
export const WALLS = [
  // Outer frame
  { x: 0, y: 0, w: MAP_WIDTH, h: 16 },
  { x: 0, y: MAP_HEIGHT - 16, w: MAP_WIDTH, h: 16 },
  { x: 0, y: 0, w: 16, h: MAP_HEIGHT },
  { x: MAP_WIDTH - 16, y: 0, w: 16, h: MAP_HEIGHT },
  // Vertical central divider with top & bottom doorways
  { x: 312, y: 16, w: 16, h: 78 },
  { x: 312, y: 158, w: 16, h: 104 },
  { x: 312, y: 326, w: 16, h: 78 },
  // Horizontal left divider with doorway
  { x: 16, y: 204, w: 112, h: 16 },
  { x: 194, y: 204, w: 118, h: 16 },
  // Horizontal right divider with doorway
  { x: 328, y: 204, w: 118, h: 16 },
  { x: 512, y: 204, w: 112, h: 16 },
];

// 8 interactive hiding nooks scattered across the 4 rooms
export const NOOKS = [
  { id: 'sofa', label: 'Blue Sofa', x: 76, y: 64, r: 28, color: '#3b82f6' },
  { id: 'wardrobe', label: 'Oak Wardrobe', x: 248, y: 58, r: 27, color: '#b45309' },
  { id: 'curtain', label: 'Curtain Alcove', x: 562, y: 66, r: 28, color: '#ec4899' },
  { id: 'bookshelf', label: 'Book Corner', x: 64, y: 158, r: 26, color: '#8b5cf6' },
  { id: 'table', label: 'Dining Table', x: 422, y: 116, r: 30, color: '#d97706' },
  { id: 'planter', label: 'Fern Planter', x: 72, y: 348, r: 27, color: '#10b981' },
  { id: 'chest', label: 'Toy Chest', x: 246, y: 346, r: 26, color: '#ef4444' },
  { id: 'bed', label: 'Canopy Bed', x: 552, y: 342, r: 30, color: '#6366f1' },
];

const PATROL_ROUTES = [
  [
    { x: 162, y: 124 },
    { x: 252, y: 124 },
    { x: 382, y: 124 },
    { x: 478, y: 124 },
    { x: 478, y: 290 },
    { x: 382, y: 290 },
    { x: 162, y: 290 },
  ],
  [
    { x: 478, y: 290 },
    { x: 556, y: 288 },
    { x: 478, y: 124 },
    { x: 368, y: 64 },
    { x: 162, y: 124 },
    { x: 162, y: 310 },
    { x: 248, y: 290 },
  ],
];

const HIDER_NAMES = ['Mochi', 'Boba', 'Pebble', 'Sprout'];
const HIDER_COLORS = ['#fb7185', '#fbbf24', '#34d399', '#a78bfa'];

export function createRng(seed = 808) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function circleIntersectsRect(cx, cy, r, rect) {
  const nearestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const nearestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy < r * r;
}

export function moveWithWallCollision(entity, dx, dy, radius = PLAYER_RADIUS) {
  let nx = entity.x + dx;
  let blockedX = false;
  for (const w of WALLS) {
    if (circleIntersectsRect(nx, entity.y, radius, w)) {
      blockedX = true;
      break;
    }
  }
  if (!blockedX) entity.x = nx;

  let ny = entity.y + dy;
  let blockedY = false;
  for (const w of WALLS) {
    if (circleIntersectsRect(entity.x, ny, radius, w)) {
      blockedY = true;
      break;
    }
  }
  if (!blockedY) entity.y = ny;
}

function segmentIntersectsRect(x1, y1, x2, y2, rect) {
  // Parametric Liang-Barsky clipping test
  const dx = x2 - x1;
  const dy = y2 - y1;
  let t0 = 0;
  let t1 = 1;
  const checks = [
    [-dx, x1 - rect.x],
    [dx, rect.x + rect.w - x1],
    [-dy, y1 - rect.y],
    [dy, rect.y + rect.h - y1],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-8) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 <= t1;
}

export function hasLineOfSight(ax, ay, bx, by) {
  for (const w of WALLS) {
    if (segmentIntersectsRect(ax, ay, bx, by, w)) return false;
  }
  return true;
}

export function isPointInCone(ox, oy, facingAngle, tx, ty, range = SEEKER_CONE_RANGE, halfAngle = SEEKER_CONE_HALF_ANGLE) {
  const dx = tx - ox;
  const dy = ty - oy;
  const dist = Math.hypot(dx, dy);
  if (dist > range) return false;
  if (dist < 18) return hasLineOfSight(ox, oy, tx, ty);
  const angle = Math.atan2(dy, dx);
  let diff = angle - facingAngle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) > halfAngle) return false;
  return hasLineOfSight(ox, oy, tx, ty);
}

export function findNearestNook(x, y, maxDist = 42) {
  let best = null;
  let bestDist = maxDist;
  for (const nook of NOOKS) {
    const d = Math.hypot(nook.x - x, nook.y - y);
    if (d <= bestDist) {
      bestDist = d;
      best = nook;
    }
  }
  return best;
}

export function createHideNookState(mode = 'hide', options = {}) {
  const rng = options.rng || createRng(options.seed ?? Math.floor(Math.random() * 1e9));
  const safeMode = mode === 'seek' ? 'seek' : 'hide';

  const player = {
    x: safeMode === 'hide' ? 164 : 320,
    y: safeMode === 'hide' ? 124 : 292,
    facing: 0,
    speed: 175,
    hiddenNookId: null,
    actionCd: 0,
  };

  const seekers = [];
  const hiders = [];

  if (safeMode === 'hide') {
    const seekerNames = ['Inspector Pip', 'Captain Bloop'];
    const seekerColors = ['#f97316', '#f43f5e'];
    for (let i = 0; i < 2; i++) {
      const route = PATROL_ROUTES[i];
      seekers.push({
        id: `seeker-${i}`,
        name: seekerNames[i],
        color: seekerColors[i],
        x: i === 0 ? 480 : 478,
        y: i === 0 ? 124 : 290,
        facing: Math.PI,
        speed: 112 + i * 10,
        route,
        wpIndex: 0,
        checkTimer: 0,
        checkingNookId: null,
        checkedCooldowns: {},
        alertTarget: null,
      });
    }
  } else {
    // Pick 4 distinct nooks for AI hiders
    const pool = [...NOOKS];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    for (let i = 0; i < 4; i++) {
      const nook = pool[i];
      hiders.push({
        id: `hider-${i}`,
        name: HIDER_NAMES[i],
        color: HIDER_COLORS[i],
        nookId: nook.id,
        x: nook.x,
        y: nook.y,
        found: false,
        popTimer: 0,
      });
    }
  }

  return {
    mode: safeMode,
    phase: safeMode === 'hide' ? 'prep' : 'active', // 'prep' | 'active' | 'won' | 'lost'
    prepLeft: safeMode === 'hide' ? (options.prepSeconds ?? HIDE_PREP_SECONDS) : 0,
    timeLeft: safeMode === 'hide' ? (options.roundSeconds ?? HIDE_ROUND_SECONDS) : (options.roundSeconds ?? SEEK_ROUND_SECONDS),
    player,
    seekers,
    hiders,
    foundCount: 0,
    ripples: [],
    giggleTimer: 2.8,
    message: safeMode === 'hide' ? 'Run and press HIDE inside a nook before seekers wake up!' : 'Check nooks and follow giggle ripples to find all 4 hiders!',
    lastEvent: null,
    rng,
  };
}

export function triggerPlayerAction(state) {
  if (state.phase === 'won' || state.phase === 'lost') return false;
  if (state.player.actionCd > 0) return false;
  state.player.actionCd = 0.28;

  if (state.mode === 'hide') {
    if (state.player.hiddenNookId) {
      state.player.hiddenNookId = null;
      state.message = 'You stepped out of cover — stay out of sight cones!';
      state.lastEvent = 'unhide';
      return true;
    }
    const nook = findNearestNook(state.player.x, state.player.y, 44);
    if (!nook) {
      state.message = 'Move closer to a sofa, wardrobe, table, or plant to hide!';
      return false;
    }
    state.player.hiddenNookId = nook.id;
    state.player.x = nook.x;
    state.player.y = nook.y;
    state.message = `Tucked inside ${nook.label}. Stay still — or bolt if a seeker peeks!`;
    state.lastEvent = 'hide';
    return true;
  }

  // SEEK mode: check nearby nook
  const nook = findNearestNook(state.player.x, state.player.y, 54);
  state.ripples.push({ x: state.player.x, y: state.player.y, radius: 46, life: 0.35, maxLife: 0.35, color: '#38bdf8' });
  if (!nook) {
    state.message = 'Walk closer to a furniture nook to peek inside!';
    state.lastEvent = 'miss';
    return false;
  }

  const hider = state.hiders.find((h) => !h.found && h.nookId === nook.id);
  if (hider) {
    hider.found = true;
    hider.popTimer = 1.2;
    state.foundCount += 1;
    state.ripples.push({ x: nook.x, y: nook.y, radius: 58, life: 0.5, maxLife: 0.5, color: '#34d399' });
    state.message = `Found ${hider.name} hiding in ${nook.label}! (${state.foundCount} / ${state.hiders.length})`;
    state.lastEvent = 'found';
    if (state.foundCount >= state.hiders.length) {
      state.phase = 'won';
      state.message = `All ${state.hiders.length} hiders found with ${Math.ceil(state.timeLeft)}s to spare!`;
    }
    return true;
  }

  state.message = `Nothing in ${nook.label}... keep listening for giggles!`;
  state.lastEvent = 'empty';
  return true;
}

export function stepHideNook(state, dt, input = {}) {
  state.lastEvent = null;
  if (state.phase === 'won' || state.phase === 'lost') return state;
  const step = Math.min(0.05, Math.max(0, dt));

  state.player.actionCd = Math.max(0, state.player.actionCd - step);
  for (const r of state.ripples) r.life -= step;
  state.ripples = state.ripples.filter((r) => r.life > 0);

  // Player movement (moving while hidden automatically steps out!)
  const mx = input.moveX || 0;
  const my = input.moveY || 0;
  const mlen = Math.hypot(mx, my);
  if (mlen > 0.05) {
    const nx = mx / mlen;
    const ny = my / mlen;
    const scale = Math.min(1, mlen);
    if (state.player.hiddenNookId && mlen > 0.35) {
      state.player.hiddenNookId = null;
    }
    if (!state.player.hiddenNookId) {
      moveWithWallCollision(state.player, nx * state.player.speed * scale * step, ny * state.player.speed * scale * step);
      state.player.facing = Math.atan2(ny, nx);
    }
  }

  if (input.action) {
    triggerPlayerAction(state);
  }

  if (state.mode === 'hide') {
    if (state.phase === 'prep') {
      state.prepLeft = Math.max(0, state.prepLeft - step);
      if (state.prepLeft <= 0) {
        state.phase = 'active';
        state.message = 'Seekers are patrolling! Stay out of sight!';
        state.lastEvent = 'huntStart';
      }
      return state;
    }

    state.timeLeft = Math.max(0, state.timeLeft - step);
    if (state.timeLeft <= 0) {
      state.phase = 'won';
      state.message = 'Time is up! You stayed hidden and won the round!';
      state.lastEvent = 'win';
      return state;
    }

    // Update AI seekers
    for (const s of state.seekers) {
      for (const key of Object.keys(s.checkedCooldowns)) {
        s.checkedCooldowns[key] = Math.max(0, s.checkedCooldowns[key] - step);
      }

      // Check direct line-of-sight if player is NOT tucked inside a nook
      if (!state.player.hiddenNookId && isPointInCone(s.x, s.y, s.facing, state.player.x, state.player.y)) {
        s.alertTarget = { x: state.player.x, y: state.player.y };
        s.checkingNookId = null;
        s.checkTimer = 0;
        if (Math.hypot(s.x - state.player.x, s.y - state.player.y) < 30) {
          state.phase = 'lost';
          state.message = `${s.name} spotted and tagged you!`;
          state.lastEvent = 'caught';
          return state;
        }
      }

      // If seeker is currently peeking into a nook
      if (s.checkingNookId) {
        s.checkTimer -= step;
        if (s.checkTimer <= 0) {
          const checkedId = s.checkingNookId;
          s.checkingNookId = null;
          s.checkedCooldowns[checkedId] = 11;
          if (state.player.hiddenNookId === checkedId) {
            state.phase = 'lost';
            const nook = NOOKS.find((n) => n.id === checkedId);
            state.message = `${s.name} peeked inside ${nook?.label ?? 'your nook'} and found you!`;
            state.lastEvent = 'caught';
            return state;
          }
        }
        continue;
      }

      // Determine target waypoint or alert chase
      let target = s.alertTarget || s.route[s.wpIndex];
      const dx = target.x - s.x;
      const dy = target.y - s.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 14) {
        if (s.alertTarget) {
          s.alertTarget = null;
        } else {
          s.wpIndex = (s.wpIndex + 1) % s.route.length;
        }
      } else {
        const speed = s.alertTarget ? s.speed * 1.24 : s.speed;
        const vx = (dx / dist) * speed * step;
        const vy = (dy / dist) * speed * step;
        moveWithWallCollision(s, vx, vy, 13);
        s.facing = Math.atan2(dy, dx);
      }

      // Occasionally pause to peek a nearby unchecked nook
      if (!s.alertTarget) {
        const nearNook = findNearestNook(s.x, s.y, 76);
        if (nearNook && (s.checkedCooldowns[nearNook.id] || 0) <= 0 && hasLineOfSight(s.x, s.y, nearNook.x, nearNook.y)) {
          s.checkingNookId = nearNook.id;
          s.checkTimer = 1.15;
          s.facing = Math.atan2(nearNook.y - s.y, nearNook.x - s.x);
          state.ripples.push({ x: nearNook.x, y: nearNook.y, radius: 42, life: 0.7, maxLife: 0.7, color: '#fb923c' });
        }
      }
    }
  } else {
    // SEEK mode timer & playful giggle clues
    state.timeLeft = Math.max(0, state.timeLeft - step);
    if (state.timeLeft <= 0) {
      state.phase = 'lost';
      state.message = `Time's up! You found ${state.foundCount} / ${state.hiders.length} hiders.`;
      state.lastEvent = 'timeout';
      return state;
    }

    for (const h of state.hiders) {
      if (h.popTimer > 0) h.popTimer = Math.max(0, h.popTimer - step);
    }

    state.giggleTimer -= step;
    if (state.giggleTimer <= 0) {
      state.giggleTimer = 3.6;
      const hiddenOnes = state.hiders.filter((h) => !h.found);
      if (hiddenOnes.length > 0) {
        const pick = hiddenOnes[Math.floor(state.rng() * hiddenOnes.length)];
        state.ripples.push({ x: pick.x, y: pick.y, radius: 66, life: 1.1, maxLife: 1.1, color: '#fbbf24', giggle: true });
        state.lastEvent = 'giggle';
      }
    }
  }

  return state;
}
