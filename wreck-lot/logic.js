export const WORLD_WIDTH = 640;
export const WORLD_HEIGHT = 400;
export const GROUND_Y = 356;
export const LAUNCHER_X = 96;
export const LAUNCHER_Y = 286;
export const GRAVITY = 560;
export const MAX_SHOTS = 5;

export const MATERIALS = {
  wood: { hp: 38, mass: 1.0, points: 30, color: '#c98a4b', border: '#6e4520', shardColor: '#d99e62' },
  glass: { hp: 16, mass: 0.65, points: 25, color: '#7dd3fc', border: '#0284c7', shardColor: '#bae6fd' },
  brick: { hp: 62, mass: 1.5, points: 45, color: '#c25442', border: '#75291d', shardColor: '#d96b59' },
  concrete: { hp: 96, mass: 2.2, points: 65, color: '#94a3b8', border: '#475569', shardColor: '#cbd5e1' },
  barrel: { hp: 20, mass: 0.9, points: 80, color: '#f97316', border: '#9a3412', shardColor: '#fb923c', explosive: true },
};

export const YARD_PRESETS = [
  {
    id: 'stack-tower',
    name: 'Stack Tower',
    build() {
      const g = GROUND_Y;
      return [
        // Base floor pillars
        { x: 370, y: g - 56, w: 22, h: 56, material: 'brick' },
        { x: 430, y: g - 56, w: 22, h: 56, material: 'wood' },
        { x: 490, y: g - 56, w: 22, h: 56, material: 'brick' },
        // Mid barrel + crates
        { x: 400, y: g - 34, w: 24, h: 34, material: 'barrel' },
        { x: 460, y: g - 32, w: 24, h: 32, material: 'wood' },
        // Floor 1 deck
        { x: 364, y: g - 72, w: 78, h: 16, material: 'wood' },
        { x: 444, y: g - 72, w: 78, h: 16, material: 'wood' },
        // Floor 2 columns + glass
        { x: 378, y: g - 124, w: 20, h: 52, material: 'wood' },
        { x: 432, y: g - 124, w: 20, h: 52, material: 'glass' },
        { x: 486, y: g - 124, w: 20, h: 52, material: 'wood' },
        { x: 456, y: g - 104, w: 24, h: 32, material: 'barrel' },
        // Floor 2 deck
        { x: 374, y: g - 140, w: 136, h: 16, material: 'concrete' },
        // Penthouse glass & crate crown
        { x: 396, y: g - 180, w: 24, h: 40, material: 'glass' },
        { x: 430, y: g - 180, w: 24, h: 40, material: 'wood' },
        { x: 464, y: g - 180, w: 24, h: 40, material: 'glass' },
        { x: 392, y: g - 196, w: 100, h: 16, material: 'wood' },
      ];
    },
  },
  {
    id: 'twin-sheds',
    name: 'Twin Sheds',
    build() {
      const g = GROUND_Y;
      return [
        // Left shed
        { x: 322, y: g - 56, w: 20, h: 56, material: 'wood' },
        { x: 392, y: g - 56, w: 20, h: 56, material: 'wood' },
        { x: 354, y: g - 34, w: 24, h: 34, material: 'barrel' },
        { x: 316, y: g - 72, w: 102, h: 16, material: 'brick' },
        { x: 336, y: g - 110, w: 22, h: 38, material: 'glass' },
        { x: 376, y: g - 110, w: 22, h: 38, material: 'glass' },
        { x: 328, y: g - 124, w: 78, h: 14, material: 'wood' },
        // Center bridge crate + barrel
        { x: 434, y: g - 34, w: 26, h: 34, material: 'wood' },
        { x: 435, y: g - 68, w: 24, h: 34, material: 'barrel' },
        // Right shed
        { x: 482, y: g - 56, w: 20, h: 56, material: 'brick' },
        { x: 552, y: g - 56, w: 20, h: 56, material: 'brick' },
        { x: 514, y: g - 36, w: 28, h: 36, material: 'wood' },
        { x: 476, y: g - 72, w: 102, h: 16, material: 'concrete' },
        { x: 496, y: g - 114, w: 22, h: 42, material: 'wood' },
        { x: 536, y: g - 114, w: 22, h: 42, material: 'wood' },
        { x: 490, y: g - 128, w: 74, h: 14, material: 'glass' },
      ];
    },
  },
  {
    id: 'domino-wall',
    name: 'Domino Wall',
    build() {
      const g = GROUND_Y;
      return [
        // 4 tall domino columns
        { x: 312, y: g - 92, w: 20, h: 92, material: 'wood' },
        { x: 356, y: g - 108, w: 20, h: 108, material: 'brick' },
        { x: 400, y: g - 122, w: 20, h: 122, material: 'wood' },
        { x: 444, y: g - 134, w: 20, h: 134, material: 'brick' },
        // Glass caps on columns
        { x: 310, y: g - 114, w: 24, h: 22, material: 'glass' },
        { x: 354, y: g - 130, w: 24, h: 22, material: 'glass' },
        { x: 398, y: g - 144, w: 24, h: 22, material: 'glass' },
        // Rear bunker with barrels
        { x: 488, y: g - 34, w: 24, h: 34, material: 'barrel' },
        { x: 520, y: g - 34, w: 24, h: 34, material: 'barrel' },
        { x: 482, y: g - 90, w: 18, h: 56, material: 'concrete' },
        { x: 552, y: g - 90, w: 18, h: 56, material: 'concrete' },
        { x: 478, y: g - 106, w: 96, h: 16, material: 'concrete' },
        { x: 500, y: g - 144, w: 24, h: 38, material: 'wood' },
        { x: 528, y: g - 144, w: 24, h: 38, material: 'glass' },
        { x: 494, y: g - 158, w: 64, h: 14, material: 'wood' },
      ];
    },
  },
];

export function createRng(seed = 2026) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createYardState(presetIndex = 0, options = {}) {
  const idx = ((presetIndex % YARD_PRESETS.length) + YARD_PRESETS.length) % YARD_PRESETS.length;
  const preset = YARD_PRESETS[idx];
  const rng = options.rng || createRng(options.seed ?? Math.floor(Math.random() * 1e9));

  const blocks = preset.build().map((raw, i) => {
    const mat = MATERIALS[raw.material];
    return {
      id: i + 1,
      x: raw.x,
      y: raw.y,
      w: raw.w,
      h: raw.h,
      vx: 0,
      vy: 0,
      angle: 0,
      av: 0,
      material: raw.material,
      hp: mat.hp,
      maxHp: mat.hp,
      mass: mat.mass,
      points: mat.points,
      initialX: raw.x,
      initialY: raw.y,
      broken: false,
      collapsed: false,
      grounded: true,
    };
  });

  return {
    presetIndex: idx,
    presetId: preset.id,
    presetName: preset.name,
    blocks,
    totalBlocks: blocks.length,
    projectiles: [],
    debris: [],
    blasts: [],
    shotsLeft: MAX_SHOTS,
    ammoType: 'iron', // 'iron' | 'cluster'
    angleDeg: 34,
    power: 0.78,
    score: 0,
    brokenCount: 0,
    collapsedCount: 0,
    destructionPct: 0,
    shake: 0,
    settleTimer: 0,
    status: 'ready', // 'ready' | 'active' | 'summary'
    lastEvent: null,
    nextId: 100,
    rng,
  };
}

export function launchVector(angleDeg, power) {
  const rad = (angleDeg * Math.PI) / 180;
  const speed = 260 + Math.max(0.2, Math.min(1, power)) * 410;
  return {
    vx: Math.cos(rad) * speed,
    vy: -Math.sin(rad) * speed,
  };
}

export function fireProjectile(state, angleDeg = state.angleDeg, power = state.power) {
  if (state.shotsLeft <= 0 || state.status === 'summary') return false;
  state.angleDeg = Math.max(8, Math.min(76, angleDeg));
  state.power = Math.max(0.25, Math.min(1, power));
  const { vx, vy } = launchVector(state.angleDeg, state.power);

  state.shotsLeft -= 1;
  state.status = 'active';
  state.settleTimer = 0;

  const isCluster = state.ammoType === 'cluster';
  state.projectiles.push({
    id: state.nextId++,
    x: LAUNCHER_X,
    y: LAUNCHER_Y,
    vx,
    vy,
    radius: isCluster ? 10 : 13,
    mass: isCluster ? 2.2 : 3.8,
    type: state.ammoType,
    splitDone: false,
    life: 6.5,
  });
  state.lastEvent = 'launch';
  return true;
}

export function splitClusterProjectile(state) {
  let didSplit = false;
  const spawned = [];
  for (const p of state.projectiles) {
    if (p.type === 'cluster' && !p.splitDone) {
      p.splitDone = true;
      didSplit = true;
      for (const offset of [-0.22, 0.22]) {
        const speed = Math.hypot(p.vx, p.vy) * 1.05;
        const baseAngle = Math.atan2(p.vy, p.vx) + offset;
        spawned.push({
          id: state.nextId++,
          x: p.x,
          y: p.y,
          vx: Math.cos(baseAngle) * speed,
          vy: Math.sin(baseAngle) * speed,
          radius: 8,
          mass: 1.8,
          type: 'pellet',
          splitDone: true,
          life: 4.5,
        });
      }
      state.blasts.push({ x: p.x, y: p.y, radius: 28, life: 0.2, maxLife: 0.2, color: '#38bdf8' });
    }
  }
  state.projectiles.push(...spawned);
  if (didSplit) state.lastEvent = 'split';
  return didSplit;
}

function spawnDebris(state, block, count = 8) {
  const mat = MATERIALS[block.material];
  const cx = block.x + block.w / 2;
  const cy = block.y + block.h / 2;
  for (let i = 0; i < count; i++) {
    const a = state.rng() * Math.PI * 2;
    const sp = 70 + state.rng() * 210;
    state.debris.push({
      x: cx + (state.rng() - 0.5) * block.w * 0.6,
      y: cy + (state.rng() - 0.5) * block.h * 0.6,
      vx: block.vx * 0.35 + Math.cos(a) * sp,
      vy: block.vy * 0.35 + Math.sin(a) * sp - 90,
      size: 4 + state.rng() * 6,
      angle: state.rng() * Math.PI * 2,
      av: (state.rng() - 0.5) * 10,
      color: mat.shardColor,
      life: 1.1 + state.rng() * 0.7,
    });
  }
}

export function triggerExplosion(state, cx, cy, blastRadius = 115, blastForce = 390) {
  state.blasts.push({ x: cx, y: cy, radius: blastRadius, life: 0.38, maxLife: 0.38, color: '#fb923c' });
  state.shake = Math.max(state.shake, 11);
  state.lastEvent = 'boom';

  const pendingBarrels = [];
  for (const b of state.blocks) {
    if (b.broken) continue;
    const bx = b.x + b.w / 2;
    const by = b.y + b.h / 2;
    const dx = bx - cx;
    const dy = by - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > blastRadius) continue;

    const falloff = 1 - dist / blastRadius;
    const nx = dist > 0.01 ? dx / dist : 0;
    const ny = dist > 0.01 ? dy / dist : -1;

    b.vx += (nx * blastForce * falloff) / b.mass;
    b.vy += ((ny * blastForce - 130) * falloff) / b.mass;
    b.av += (nx * 4.2 * falloff) / b.mass;
    b.grounded = false;

    const dmg = 78 * falloff;
    b.hp -= dmg;
    if (b.hp <= 0) {
      b.broken = true;
      state.brokenCount += 1;
      state.score += b.points;
      spawnDebris(state, b, 10);
      if (MATERIALS[b.material].explosive) {
        pendingBarrels.push({ x: bx, y: by });
      }
    }
  }

  for (const next of pendingBarrels) {
    triggerExplosion(state, next.x, next.y, blastRadius * 0.95, blastForce * 0.9);
  }
}

function damageBlock(state, block, dmg, impulseX, impulseY) {
  if (block.broken) return;
  block.vx += impulseX / block.mass;
  block.vy += impulseY / block.mass;
  block.av += ((impulseX * 0.012) / block.mass);
  block.hp -= dmg;
  if (block.hp <= 0) {
    block.broken = true;
    state.brokenCount += 1;
    state.score += block.points;
    state.shake = Math.max(state.shake, block.material === 'concrete' ? 7 : 4);
    spawnDebris(state, block, block.material === 'glass' ? 11 : 7);
    state.lastEvent = block.material === 'glass' ? 'glass' : 'crunch';
    if (MATERIALS[block.material].explosive) {
      triggerExplosion(state, block.x + block.w / 2, block.y + block.h / 2);
    }
  }
}

export function recalcMetrics(state) {
  let collapsed = 0;
  for (const b of state.blocks) {
    if (b.broken) continue;
    const moved = Math.hypot(b.x - b.initialX, b.y - b.initialY);
    if (!b.collapsed && (moved > 26 || Math.abs(b.angle) > 0.45)) {
      b.collapsed = true;
      state.score += Math.round(b.points * 0.45);
    }
    if (b.collapsed) collapsed += 1;
  }
  state.collapsedCount = collapsed;
  const weighted = state.brokenCount + collapsed * 0.6;
  state.destructionPct = Math.min(100, Math.round((weighted / Math.max(1, state.totalBlocks)) * 100));
}

export function stepYard(state, dt) {
  const step = Math.min(0.03, Math.max(0, dt));
  state.lastEvent = null;
  state.shake = Math.max(0, state.shake - step * 26);

  // Update blasts
  for (const bl of state.blasts) bl.life -= step;
  state.blasts = state.blasts.filter((bl) => bl.life > 0);

  // Update debris
  for (const d of state.debris) {
    d.vy += GRAVITY * step;
    d.x += d.vx * step;
    d.y += d.vy * step;
    d.angle += d.av * step;
    if (d.y + d.size > GROUND_Y) {
      d.y = GROUND_Y - d.size;
      d.vy *= -0.35;
      d.vx *= 0.72;
    }
    d.life -= step;
  }
  state.debris = state.debris.filter((d) => d.life > 0);

  // Update projectiles & collide with blocks
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    p.vy += GRAVITY * step;
    p.x += p.vx * step;
    p.y += p.vy * step;
    p.life -= step;

    // Ground bounce
    if (p.y + p.radius > GROUND_Y) {
      p.y = GROUND_Y - p.radius;
      p.vy *= -0.42;
      p.vx *= 0.78;
      if (Math.hypot(p.vx, p.vy) < 28) p.life = Math.min(p.life, 0.25);
    }

    // Collide with intact blocks
    for (const b of state.blocks) {
      if (b.broken) continue;
      const closestX = Math.max(b.x, Math.min(p.x, b.x + b.w));
      const closestY = Math.max(b.y, Math.min(p.y, b.y + b.h));
      const dx = p.x - closestX;
      const dy = p.y - closestY;
      if (dx * dx + dy * dy <= p.radius * p.radius) {
        const speed = Math.hypot(p.vx, p.vy);
        if (speed > 25) {
          const dmg = speed * 0.12 * (p.mass / 2.6);
          damageBlock(state, b, dmg, p.vx * 0.55, p.vy * 0.45);
          // Heavy wrecking ball punches through broken blocks with momentum loss
          if (b.broken) {
            p.vx *= 0.82;
            p.vy *= 0.82;
          } else {
            p.vx *= -0.35;
            p.vy *= 0.55;
            p.x += dx > 0 ? 4 : -4;
          }
        }
      }
    }

    if (p.life <= 0 || p.x > WORLD_WIDTH + 60 || p.x < -60) {
      state.projectiles.splice(i, 1);
    }
  }

  // Update blocks (gravity + ground + stacked block support & knock collisions)
  const intact = state.blocks.filter((b) => !b.broken);
  // Process bottom-up so lower supports settle first
  intact.sort((a, b) => (b.y + b.h) - (a.y + a.h));

  for (const b of intact) {
    b.vy += GRAVITY * step;
    b.x += b.vx * step;
    b.y += b.vy * step;
    b.angle = Math.max(-1.2, Math.min(1.2, b.angle + b.av * step));
    b.av *= 0.92;
    b.grounded = false;

    // Ground collision
    if (b.y + b.h >= GROUND_Y) {
      const impact = Math.abs(b.vy);
      b.y = GROUND_Y - b.h;
      if (impact > 185) {
        damageBlock(state, b, (impact - 150) * 0.22, 0, 0);
      }
      b.vy = 0;
      b.vx *= 0.8;
      b.angle *= 0.88;
      b.grounded = true;
    }

    // Keep inside right wall lightly
    if (b.x + b.w > WORLD_WIDTH - 8) {
      b.x = WORLD_WIDTH - 8 - b.w;
      b.vx *= -0.4;
    }
  }

  // Pairwise AABB resolution among intact blocks
  for (let i = 0; i < intact.length; i++) {
    const a = intact[i];
    if (a.broken) continue;
    for (let j = i + 1; j < intact.length; j++) {
      const b = intact[j];
      if (b.broken) continue;
      const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (overlapX <= 0 || overlapY <= 0) continue;

      if (overlapY <= overlapX) {
        // Vertical stacking separation
        const upper = a.y < b.y ? a : b;
        const lower = upper === a ? b : a;
        const relVy = upper.vy - lower.vy;
        upper.y = lower.y - upper.h;
        if (relVy > 190) {
          const crush = (relVy - 160) * 0.18;
          damageBlock(state, upper, crush, 0, 0);
          damageBlock(state, lower, crush * 0.7, 0, 0);
        }
        upper.vy = Math.min(upper.vy, lower.vy);
        upper.vx = upper.vx * 0.86 + lower.vx * 0.14;
        if (lower.grounded) upper.grounded = true;

        // Tip-over nudge if upper center hangs far off lower edge
        const ucx = upper.x + upper.w / 2;
        if (ucx < lower.x + 2) {
          upper.vx -= 22 * step * 60;
          upper.av -= 0.12;
        } else if (ucx > lower.x + lower.w - 2) {
          upper.vx += 22 * step * 60;
          upper.av += 0.12;
        }
      } else {
        // Horizontal push/domino transfer
        const left = a.x < b.x ? a : b;
        const right = left === a ? b : a;
        const push = overlapX * 0.5;
        left.x -= push;
        right.x += push;
        const relVx = left.vx - right.vx;
        if (relVx > 60) {
          const transfer = relVx * 0.45;
          right.vx += transfer;
          left.vx -= transfer * 0.5;
          if (relVx > 155) {
            damageBlock(state, right, (relVx - 130) * 0.16, transfer * 0.25, 0);
          }
        }
      }
    }
  }

  recalcMetrics(state);

  // Check if run should wrap up
  if (state.status === 'active') {
    const movingBlocks = state.blocks.some((b) => !b.broken && Math.hypot(b.vx, b.vy) > 22);
    const activeProjectiles = state.projectiles.length > 0;
    if (state.destructionPct >= 88 && !activeProjectiles) {
      state.settleTimer += step;
      if (state.settleTimer >= 0.75) {
        state.score += state.shotsLeft * 60;
        state.status = 'summary';
      }
    } else if (state.shotsLeft === 0 && !activeProjectiles && !movingBlocks) {
      state.settleTimer += step;
      if (state.settleTimer >= 0.9) {
        state.status = 'summary';
      }
    } else {
      state.settleTimer = 0;
    }
  }

  return state;
}
