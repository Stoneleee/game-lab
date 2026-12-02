export const WELL_W = 360;
export const WELL_H = 490;
export const WALL_PAD = 14;
export const OVERFLOW_Y = 88;
export const DROP_Y = 46;
export const GRAVITY = 1050;
export const OVERFLOW_GRACE = 2.0;
export const CHAIN_WINDOW = 1.45;
export const DROP_COOLDOWN = 0.34;

export const TIERS = [
  { tier: 0, name: 'Spark',  r: 16, color: '#38bdf8', rim: '#bae6fd', pts: 10 },
  { tier: 1, name: 'Mint',   r: 22, color: '#34d399', rim: '#a7f3d0', pts: 25 },
  { tier: 2, name: 'Lime',   r: 29, color: '#a3e635', rim: '#ecfccb', pts: 50 },
  { tier: 3, name: 'Amber',  r: 36, color: '#fbbf24', rim: '#fef3c7', pts: 100 },
  { tier: 4, name: 'Coral',  r: 44, color: '#fb7185', rim: '#ffe4e6', pts: 200 },
  { tier: 5, name: 'Berry',  r: 53, color: '#e879f9', rim: '#fae8ff', pts: 350 },
  { tier: 6, name: 'Violet', r: 63, color: '#818cf8', rim: '#e0e7ff', pts: 550 },
  { tier: 7, name: 'Solar',  r: 74, color: '#f97316', rim: '#ffedd5', pts: 800 },
  { tier: 8, name: 'Nova',   r: 86, color: '#facc15', rim: '#ffffff', pts: 1200 }
];

// Scripted opening drops guarantee a juicy chain merge within seconds
const OPENING_QUEUE = [0, 0, 1, 0, 1];

export function createRng(seed = 2026) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawNextTier(state) {
  if (state.dropCount < OPENING_QUEUE.length) {
    return OPENING_QUEUE[state.dropCount];
  }
  const r = state.rng();
  if (r < 0.38) return 0;
  if (r < 0.68) return 1;
  if (r < 0.88) return 2;
  return 3;
}

export function createBoardState(seed = Date.now(), best = 0) {
  const state = {
    rng: createRng(seed),
    nextId: 1,
    dropCount: 0,
    orbs: [],
    currentTier: 0,
    nextTier: 0,
    aimX: WELL_W / 2,
    cooldown: 0,
    score: 0,
    best,
    highestTier: 0,
    chain: 0,
    chainTimer: 0,
    overflowTimer: 0,
    status: 'playing', // 'playing' | 'gameover'
    popups: [],
    rings: [],
    lastMergeTier: -1
  };
  state.currentTier = drawNextTier(state);
  state.dropCount += 1;
  state.nextTier = drawNextTier(state);
  state.dropCount += 1;
  return state;
}

export function clampAimX(tier, x) {
  const r = TIERS[tier].r;
  const minX = WALL_PAD + r + 2;
  const maxX = WELL_W - WALL_PAD - r - 2;
  return Math.max(minX, Math.min(maxX, x));
}

export function dropOrb(state, x = state.aimX) {
  if (state.status !== 'playing' || state.cooldown > 0) return null;
  const tier = state.currentTier;
  const spec = TIERS[tier];
  const cx = clampAimX(tier, x);
  const orb = {
    id: state.nextId++,
    tier,
    r: spec.r,
    x: cx,
    y: DROP_Y,
    vx: 0,
    vy: 20,
    age: 0,
    merged: false
  };
  state.orbs.push(orb);
  state.aimX = cx;
  state.cooldown = DROP_COOLDOWN;
  state.currentTier = state.nextTier;
  state.nextTier = drawNextTier(state);
  state.dropCount += 1;
  return orb;
}

export function stepBoard(state, dt) {
  const stepDt = Math.min(0.035, Math.max(0, dt));
  state.lastMergeTier = -1;

  // Update visual FX
  for (const p of state.popups) {
    p.y -= 36 * stepDt;
    p.life -= stepDt;
  }
  state.popups = state.popups.filter((p) => p.life > 0);

  for (const ring of state.rings) {
    ring.r += 140 * stepDt;
    ring.life -= stepDt;
  }
  state.rings = state.rings.filter((r) => r.life > 0);

  if (state.status !== 'playing') return state;

  state.cooldown = Math.max(0, state.cooldown - stepDt);
  if (state.chainTimer > 0) {
    state.chainTimer -= stepDt;
    if (state.chainTimer <= 0) state.chain = 0;
  }

  const substeps = 4;
  const subDt = stepDt / substeps;
  const leftWall = WALL_PAD;
  const rightWall = WELL_W - WALL_PAD;
  const floorY = WELL_H - WALL_PAD;

  for (let s = 0; s < substeps; s++) {
    // Integrate
    for (const o of state.orbs) {
      o.age += subDt;
      o.vy += GRAVITY * subDt;
      o.x += o.vx * subDt;
      o.y += o.vy * subDt;
      o.vx *= 0.996;
      o.vy *= 0.998;

      if (o.x - o.r < leftWall) {
        o.x = leftWall + o.r;
        o.vx = Math.abs(o.vx) * 0.25;
      } else if (o.x + o.r > rightWall) {
        o.x = rightWall - o.r;
        o.vx = -Math.abs(o.vx) * 0.25;
      }
      if (o.y + o.r > floorY) {
        o.y = floorY - o.r;
        if (Math.abs(o.vy) > 40) o.vy = -o.vy * 0.18;
        else o.vy = 0;
        o.vx *= 0.92;
      }
    }

    // Circle-circle collision & fusion
    const spawned = [];
    for (let i = 0; i < state.orbs.length; i++) {
      const a = state.orbs[i];
      if (a.merged) continue;
      for (let j = i + 1; j < state.orbs.length; j++) {
        const b = state.orbs[j];
        if (b.merged) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy;
        const minDist = a.r + b.r;

        if (distSq < minDist * minDist) {
          if (a.tier === b.tier) {
            a.merged = true;
            b.merged = true;
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2;

            state.chain += 1;
            state.chainTimer = CHAIN_WINDOW;
            const mult = Math.min(4, state.chain);

            if (a.tier < TIERS.length - 1) {
              const nextT = a.tier + 1;
              const spec = TIERS[nextT];
              const pts = spec.pts * mult;
              state.score += pts;
              if (state.score > state.best) state.best = state.score;
              if (nextT > state.highestTier) state.highestTier = nextT;
              state.lastMergeTier = Math.max(state.lastMergeTier, nextT);

              spawned.push({
                id: state.nextId++,
                tier: nextT,
                r: spec.r,
                x: clampAimX(nextT, mx),
                y: Math.min(floorY - spec.r, my),
                vx: (a.vx + b.vx) * 0.2,
                vy: -95,
                age: 0.35,
                merged: false
              });
              state.rings.push({ x: mx, y: my, r: spec.r * 0.6, color: spec.color, life: 0.38 });
              state.popups.push({
                x: mx,
                y: my - 8,
                text: state.chain > 1 ? `+${pts} x${state.chain}!` : `+${pts}`,
                color: spec.rim,
                life: 0.85
              });
            } else {
              // Max tier supernova bonus!
              const pts = 2000 * mult;
              state.score += pts;
              if (state.score > state.best) state.best = state.score;
              state.lastMergeTier = TIERS.length;
              state.rings.push({ x: mx, y: my, r: 40, color: '#facc15', life: 0.6 });
              state.popups.push({
                x: mx,
                y: my - 10,
                text: `SUPERNOVA +${pts}!`,
                color: '#fef08a',
                life: 1.1
              });
            }
            break;
          } else {
            // Elastic-damped separation
            const dist = Math.sqrt(distSq) || 0.001;
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = minDist - dist;
            const ma = a.r * a.r;
            const mb = b.r * b.r;
            const total = ma + mb;

            a.x -= nx * overlap * (mb / total);
            a.y -= ny * overlap * (mb / total);
            b.x += nx * overlap * (ma / total);
            b.y += ny * overlap * (ma / total);

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const velAlongNormal = rvx * nx + rvy * ny;
            if (velAlongNormal < 0) {
              const restitution = 0.14;
              const jImp = (-(1 + restitution) * velAlongNormal) / (1 / ma + 1 / mb);
              a.vx -= (jImp / ma) * nx;
              a.vy -= (jImp / ma) * ny;
              b.vx += (jImp / mb) * nx;
              b.vy += (jImp / mb) * ny;
            }
          }
        }
      }
    }

    if (spawned.length > 0 || state.orbs.some((o) => o.merged)) {
      state.orbs = state.orbs.filter((o) => !o.merged).concat(spawned);
    }
  }

  // Overflow check (settled orbs age >= 0.85s whose top crosses OVERFLOW_Y)
  const overflowing = state.orbs.some((o) => o.age >= 0.85 && o.y - o.r < OVERFLOW_Y);
  if (overflowing) {
    state.overflowTimer += stepDt;
    if (state.overflowTimer >= OVERFLOW_GRACE) {
      state.status = 'gameover';
    }
  } else {
    state.overflowTimer = Math.max(0, state.overflowTimer - stepDt * 2.5);
  }

  return state;
}
