export const MAP_WIDTH = 640;
export const MAP_HEIGHT = 420;
export const PLAYER_RADIUS = 11;
export const ROUND_SECONDS = 75;
export const GUARD_CONE_RANGE = 165;
export const GUARD_CONE_HALF_ANGLE = 0.44;
export const MAX_LURES = 2;

export const SWITCH_POS = { x: 568, y: 352, r: 22 };
export const EXTRACT_POS = { x: 566, y: 68, r: 24 };

// Solid facility walls and cover crates (all block movement AND guard sightlines)
export const OBSTACLES = [
  // Outer walls
  { x: 0, y: 0, w: MAP_WIDTH, h: 16, kind: 'wall' },
  { x: 0, y: MAP_HEIGHT - 16, w: MAP_WIDTH, h: 16, kind: 'wall' },
  { x: 0, y: 0, w: 16, h: MAP_HEIGHT, kind: 'wall' },
  { x: MAP_WIDTH - 16, y: 0, w: 16, h: MAP_HEIGHT, kind: 'wall' },

  // Central horizontal bulkhead with left passage (x=76..156) & right passage (x=438..518)
  { x: 16, y: 202, w: 60, h: 16, kind: 'wall' },
  { x: 156, y: 202, w: 282, h: 16, kind: 'wall' },
  { x: 518, y: 202, w: 106, h: 16, kind: 'wall' },

  // Lower room cover crates & server racks
  { x: 146, y: 286, w: 46, h: 52, kind: 'crate' },
  { x: 284, y: 256, w: 54, h: 42, kind: 'crate' },
  { x: 396, y: 312, w: 48, h: 48, kind: 'crate' },

  // Upper room cover crates & partition
  { x: 292, y: 16, w: 16, h: 86, kind: 'wall' },
  { x: 164, y: 82, w: 48, h: 46, kind: 'crate' },
  { x: 378, y: 104, w: 52, h: 44, kind: 'crate' },
];

const GUARD_SPECS = [
  {
    id: 'guard-south',
    name: 'Patrol-01',
    route: [
      { x: 230, y: 358 },
      { x: 482, y: 358 },
      { x: 482, y: 256 },
      { x: 230, y: 256 },
    ],
    speed: 74,
  },
  {
    id: 'guard-west',
    name: 'Patrol-02',
    route: [
      { x: 98, y: 164 },
      { x: 98, y: 54 },
      { x: 246, y: 54 },
      { x: 246, y: 158 },
    ],
    speed: 78,
  },
  {
    id: 'guard-east',
    name: 'Patrol-03',
    route: [
      { x: 344, y: 62 },
      { x: 506, y: 62 },
      { x: 506, y: 166 },
      { x: 344, y: 166 },
    ],
    speed: 80,
  },
];

export function circleIntersectsRect(cx, cy, r, rect) {
  const nx = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const ny = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy < r * r;
}

export function moveWithCollision(entity, dx, dy, radius = PLAYER_RADIUS) {
  const tx = entity.x + dx;
  let blockedX = false;
  for (const ob of OBSTACLES) {
    if (circleIntersectsRect(tx, entity.y, radius, ob)) {
      blockedX = true;
      break;
    }
  }
  if (!blockedX) entity.x = tx;

  const ty = entity.y + dy;
  let blockedY = false;
  for (const ob of OBSTACLES) {
    if (circleIntersectsRect(entity.x, ty, radius, ob)) {
      blockedY = true;
      break;
    }
  }
  if (!blockedY) entity.y = ty;
}

function segmentIntersectsRect(x1, y1, x2, y2, rect) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let t0 = 0;
  let t1 = 1;
  const edges = [
    [-dx, x1 - rect.x],
    [dx, rect.x + rect.w - x1],
    [-dy, y1 - rect.y],
    [dy, rect.y + rect.h - y1],
  ];
  for (const [p, q] of edges) {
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

export function hasSightline(ax, ay, bx, by) {
  for (const ob of OBSTACLES) {
    if (segmentIntersectsRect(ax, ay, bx, by, ob)) return false;
  }
  return true;
}

export function isSeenByGuard(guard, px, py) {
  const dx = px - guard.x;
  const dy = py - guard.y;
  const dist = Math.hypot(dx, dy);
  if (dist > GUARD_CONE_RANGE) return { seen: false, dist };
  if (dist < 22) return { seen: hasSightline(guard.x, guard.y, px, py), dist };
  const angle = Math.atan2(dy, dx);
  let diff = angle - guard.facing;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) > GUARD_CONE_HALF_ANGLE) return { seen: false, dist };
  return { seen: hasSightline(guard.x, guard.y, px, py), dist };
}

function angleLerp(cur, target, t) {
  let diff = target - cur;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return cur + diff * Math.min(1, t);
}

export function createStealthState(options = {}) {
  const guards = GUARD_SPECS.map((spec) => ({
    id: spec.id,
    name: spec.name,
    x: spec.route[0].x,
    y: spec.route[0].y,
    facing: 0,
    speed: spec.speed,
    route: spec.route,
    wpIndex: 1,
    pauseTimer: 0,
    mode: 'patrol', // 'patrol' | 'investigate' | 'alert'
    investigatePos: null,
    investigateWait: 0,
  }));

  return {
    status: 'playing', // 'playing' | 'extracted' | 'caught' | 'timeout'
    timeLeft: options.duration ?? ROUND_SECONDS,
    elapsed: 0,
    alert: 0,
    seenNow: false,
    switchUnlocked: false,
    luresLeft: MAX_LURES,
    sprinting: false,
    player: {
      x: 56,
      y: 360,
      facing: 0,
      stepRippleCd: 0,
    },
    guards,
    ripples: [],
    caughtBy: null,
    message: 'Sneak behind crates to flip the cyan Security Switch, then reach Extract.',
    lastEvent: null,
  };
}

export function tossLure(state) {
  if (state.status !== 'playing' || state.luresLeft <= 0) return false;
  state.luresLeft -= 1;

  const lx = Math.max(28, Math.min(MAP_WIDTH - 28, state.player.x + Math.cos(state.player.facing) * 62));
  const ly = Math.max(28, Math.min(MAP_HEIGHT - 28, state.player.y + Math.sin(state.player.facing) * 62));
  state.ripples.push({ x: lx, y: ly, radius: 145, life: 0.9, maxLife: 0.9, color: '#38bdf8' });

  // Alert nearest guard within 260px to investigate chime
  let nearest = null;
  let bestDist = 260;
  for (const g of state.guards) {
    const d = Math.hypot(g.x - lx, g.y - ly);
    if (d < bestDist) {
      bestDist = d;
      nearest = g;
    }
  }
  if (nearest) {
    nearest.mode = 'investigate';
    nearest.investigatePos = { x: lx, y: ly };
    nearest.investigateWait = 2.4;
    state.message = `${nearest.name} heard your chime and moved to investigate.`;
  } else {
    state.message = 'Chime echoed — no guard was close enough to hear it.';
  }
  state.lastEvent = 'lure';
  return true;
}

export function stepStealth(state, dt, input = {}) {
  state.lastEvent = null;
  if (state.status !== 'playing') return state;
  const step = Math.min(0.05, Math.max(0, dt));
  state.elapsed += step;
  state.timeLeft = Math.max(0, state.timeLeft - step);

  if (state.timeLeft <= 0) {
    state.status = 'timeout';
    state.message = 'Lockdown sealed the wing before you extracted.';
    state.lastEvent = 'timeout';
    return state;
  }

  for (const r of state.ripples) r.life -= step;
  state.ripples = state.ripples.filter((r) => r.life > 0);
  state.player.stepRippleCd = Math.max(0, state.player.stepRippleCd - step);

  if (input.lure) {
    tossLure(state);
  }

  // Player movement
  const mx = input.moveX || 0;
  const my = input.moveY || 0;
  const mlen = Math.hypot(mx, my);
  const sprint = Boolean(input.sprint);
  state.sprinting = sprint && mlen > 0.05;

  if (mlen > 0.05) {
    const nx = mx / mlen;
    const ny = my / mlen;
    const scale = Math.min(1, mlen);
    const speed = sprint ? 168 : 108;
    moveWithCollision(state.player, nx * speed * scale * step, ny * speed * scale * step);
    state.player.facing = Math.atan2(ny, nx);

    // Sprinting creates noise ripples that attract nearby guards
    if (sprint && state.player.stepRippleCd <= 0) {
      state.player.stepRippleCd = 0.42;
      state.ripples.push({ x: state.player.x, y: state.player.y, radius: 95, life: 0.45, maxLife: 0.45, color: '#fbbf24' });
      for (const g of state.guards) {
        if (Math.hypot(g.x - state.player.x, g.y - state.player.y) < 115) {
          g.mode = 'investigate';
          g.investigatePos = { x: state.player.x, y: state.player.y };
          g.investigateWait = 1.6;
        }
      }
    }
  }

  // Check Security Switch unlock
  if (!state.switchUnlocked) {
    if (Math.hypot(state.player.x - SWITCH_POS.x, state.player.y - SWITCH_POS.y) <= SWITCH_POS.r + PLAYER_RADIUS) {
      state.switchUnlocked = true;
      state.ripples.push({ x: SWITCH_POS.x, y: SWITCH_POS.y, radius: 75, life: 0.6, maxLife: 0.6, color: '#34d399' });
      state.message = 'Security Switch flipped! Extraction Hatch is now UNLOCKED (top-right).';
      state.lastEvent = 'switch';
    }
  }

  // Check Extraction Hatch victory
  if (state.switchUnlocked) {
    if (Math.hypot(state.player.x - EXTRACT_POS.x, state.player.y - EXTRACT_POS.y) <= EXTRACT_POS.r + PLAYER_RADIUS) {
      state.status = 'extracted';
      state.message = `Extracted cleanly in ${Math.round(state.elapsed)}s with ${Math.round(state.alert)}% max alert!`;
      state.lastEvent = 'extract';
      return state;
    }
  }

  // Guards patrol, investigate, and scan vision cones
  let anySeen = false;
  let maxRate = 0;

  for (const g of state.guards) {
    const check = isSeenByGuard(g, state.player.x, state.player.y);

    // Direct contact catch
    if (check.dist < 22 && hasSightline(g.x, g.y, state.player.x, state.player.y)) {
      state.alert = 100;
      state.status = 'caught';
      state.caughtBy = g.name;
      state.message = `Bumped right into ${g.name} — Full Alarm!`;
      state.lastEvent = 'alarm';
      return state;
    }

    if (check.seen) {
      anySeen = true;
      g.mode = 'alert';
      g.investigatePos = { x: state.player.x, y: state.player.y };
      g.investigateWait = 2.0;
      const closeness = 1 - Math.min(1, check.dist / GUARD_CONE_RANGE);
      maxRate = Math.max(maxRate, 54 + closeness * 68);
    }

    let target = g.route[g.wpIndex];
    let speed = g.speed;

    if (g.mode === 'alert' || g.mode === 'investigate') {
      if (g.investigatePos) {
        target = g.investigatePos;
        speed = g.mode === 'alert' ? g.speed * 1.32 : g.speed * 1.1;
      }
    }

    const dx = target.x - g.x;
    const dy = target.y - g.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 10) {
      if (g.mode === 'alert' || g.mode === 'investigate') {
        g.investigateWait -= step;
        // Look around while investigating
        g.facing += Math.sin(state.elapsed * 3.4) * 1.4 * step;
        if (g.investigateWait <= 0) {
          g.mode = 'patrol';
          g.investigatePos = null;
        }
      } else {
        g.pauseTimer += step;
        if (g.pauseTimer >= 0.45) {
          g.pauseTimer = 0;
          g.wpIndex = (g.wpIndex + 1) % g.route.length;
        }
      }
    } else {
      const desiredAngle = Math.atan2(dy, dx);
      g.facing = angleLerp(g.facing, desiredAngle, 7.5 * step);
      moveWithCollision(g, (dx / dist) * speed * step, (dy / dist) * speed * step, 11);
    }
  }

  state.seenNow = anySeen;
  if (anySeen) {
    state.alert = Math.min(100, state.alert + maxRate * step);
    if (state.alert >= 100) {
      const spotter = state.guards.find((g) => g.mode === 'alert') || state.guards[0];
      state.status = 'caught';
      state.caughtBy = spotter.name;
      state.message = `${spotter.name} triggered a Full Alarm!`;
      state.lastEvent = 'alarm';
    }
  } else {
    state.alert = Math.max(0, state.alert - 22 * step);
  }

  return state;
}
