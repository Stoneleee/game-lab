export const ARENA = { w: 640, h: 420 };

export const WEAPONS = {
  pulse: {
    id: 'pulse',
    name: 'Pulse',
    cooldown: 0.16,
    damage: 12,
    speed: 520,
    pellets: 1,
    spread: 0.04,
    pierce: 0,
    radius: 4.5,
    color: '#38bdf8',
  },
  scatter: {
    id: 'scatter',
    name: 'Scatter',
    cooldown: 0.44,
    damage: 8,
    speed: 440,
    pellets: 5,
    spread: 0.46,
    pierce: 0,
    radius: 4,
    color: '#fbbf24',
  },
  rail: {
    id: 'rail',
    name: 'Rail',
    cooldown: 0.56,
    damage: 28,
    speed: 740,
    pellets: 1,
    spread: 0,
    pierce: 3,
    radius: 5.5,
    color: '#c084fc',
  },
};

export const ENEMY_TYPES = {
  scout: { hp: 20, speed: 95, radius: 13, score: 40, color: '#fb7185', shoots: false },
  charger: { hp: 26, speed: 138, radius: 12, score: 65, color: '#f97316', shoots: false },
  turret: { hp: 36, speed: 56, radius: 15, score: 85, color: '#a855f7', shoots: true, fireRate: 2.1 },
  brute: { hp: 85, speed: 62, radius: 20, score: 140, color: '#ef4444', shoots: false },
  boss: { hp: 320, speed: 52, radius: 30, score: 600, color: '#f43f5e', shoots: true, fireRate: 1.45, isBoss: true },
};

export const WAVES = [
  { name: 'Scout Swarm', spawns: [{ type: 'scout', count: 7 }], interval: 0.85 },
  { name: 'Plasma Crossfire', spawns: [{ type: 'scout', count: 6 }, { type: 'turret', count: 4 }], interval: 0.82 },
  { name: 'Flank Blitz', spawns: [{ type: 'charger', count: 6 }, { type: 'scout', count: 4 }, { type: 'turret', count: 2 }], interval: 0.72 },
  { name: 'Heavy Vanguard', spawns: [{ type: 'brute', count: 3 }, { type: 'charger', count: 6 }, { type: 'turret', count: 4 }], interval: 0.7 },
  { name: 'Neon Siege', spawns: [{ type: 'scout', count: 9 }, { type: 'brute', count: 4 }, { type: 'turret', count: 5 }], interval: 0.62 },
  { name: 'Overlord Core', spawns: [{ type: 'boss', count: 1 }, { type: 'scout', count: 6 }, { type: 'turret', count: 2 }], interval: 0.9 },
];

export function buildSpawnQueue(waveIndex) {
  const def = WAVES[waveIndex];
  if (!def) return [];
  const queue = [];
  // Interleave types so waves feel varied right away
  const pools = def.spawns.map((s) => ({ type: s.type, left: s.count }));
  let remaining = pools.reduce((acc, p) => acc + p.left, 0);
  while (remaining > 0) {
    for (const p of pools) {
      if (p.left > 0) {
        queue.push(p.type);
        p.left -= 1;
        remaining -= 1;
      }
    }
  }
  return queue;
}

export function createWaveProjectiles(weaponId, x, y, angle, rng = Math.random) {
  const w = WEAPONS[weaponId] || WEAPONS.pulse;
  const list = [];
  for (let i = 0; i < w.pellets; i++) {
    let offset = 0;
    if (w.pellets > 1) {
      const frac = i / (w.pellets - 1) - 0.5;
      offset = frac * w.spread;
    } else if (w.spread > 0) {
      offset = (rng() - 0.5) * w.spread;
    }
    const a = angle + offset;
    list.push({
      x,
      y,
      vx: Math.cos(a) * w.speed,
      vy: Math.sin(a) * w.speed,
      damage: w.damage,
      radius: w.radius,
      pierceLeft: w.pierce,
      color: w.color,
      hitIds: [],
      life: 1.4,
    });
  }
  return list;
}

export function circlesOverlap(ax, ay, ar, bx, by, br) {
  const dx = ax - bx;
  const dy = ay - by;
  const r = ar + br;
  return dx * dx + dy * dy <= r * r;
}

export function spawnPointOnEdge(rng = Math.random) {
  const edge = Math.floor(rng() * 4);
  if (edge === 0) return { x: rng() * ARENA.w, y: -18 };
  if (edge === 1) return { x: ARENA.w + 18, y: rng() * ARENA.h };
  if (edge === 2) return { x: rng() * ARENA.w, y: ARENA.h + 18 };
  return { x: -18, y: rng() * ARENA.h };
}

export function createGameState() {
  return {
    status: 'playing', // 'playing' | 'won' | 'lost'
    waveIndex: 0,
    spawnQueue: buildSpawnQueue(0),
    spawnTimer: 0.35,
    waveBannerTimer: 1.4,
    score: 0,
    kills: 0,
    nextEntityId: 1,
    player: {
      x: ARENA.w / 2,
      y: ARENA.h / 2,
      radius: 14,
      hp: 5,
      maxHp: 5,
      speed: 205,
      weaponId: 'pulse',
      fireCooldown: 0,
      invulnTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashDx: 1,
      dashDy: 0,
      aimAngle: 0,
    },
    enemies: [],
    bullets: [],
    enemyOrbs: [],
  };
}

export function triggerDash(player, moveX, moveY) {
  if (player.dashCooldown > 0 || player.dashTimer > 0) return false;
  let dx = moveX;
  let dy = moveY;
  const len = Math.hypot(dx, dy);
  if (len > 0.01) {
    dx /= len;
    dy /= len;
  } else {
    dx = Math.cos(player.aimAngle);
    dy = Math.sin(player.aimAngle);
  }
  player.dashDx = dx;
  player.dashDy = dy;
  player.dashTimer = 0.16;
  player.dashCooldown = 1.35;
  player.invulnTimer = Math.max(player.invulnTimer, 0.24);
  return true;
}

export function stepGame(state, input, dt, rng = Math.random) {
  if (state.status !== 'playing') return { state, events: [] };
  const clampedDt = Math.min(0.05, Math.max(0.001, dt));
  const events = [];
  const p = state.player;

  if (state.waveBannerTimer > 0) {
    state.waveBannerTimer = Math.max(0, state.waveBannerTimer - clampedDt);
  }

  // Player timers
  p.fireCooldown = Math.max(0, p.fireCooldown - clampedDt);
  p.invulnTimer = Math.max(0, p.invulnTimer - clampedDt);
  p.dashCooldown = Math.max(0, p.dashCooldown - clampedDt);

  if (input.weaponId && WEAPONS[input.weaponId]) {
    p.weaponId = input.weaponId;
  }

  if (input.dashPressed) {
    if (triggerDash(p, input.moveX, input.moveY)) events.push('dash');
  }

  // Movement
  if (p.dashTimer > 0) {
    p.dashTimer = Math.max(0, p.dashTimer - clampedDt);
    p.x += p.dashDx * 560 * clampedDt;
    p.y += p.dashDy * 560 * clampedDt;
  } else {
    let mx = input.moveX || 0;
    let my = input.moveY || 0;
    const mLen = Math.hypot(mx, my);
    if (mLen > 1) {
      mx /= mLen;
      my /= mLen;
    }
    p.x += mx * p.speed * clampedDt;
    p.y += my * p.speed * clampedDt;
  }
  p.x = Math.max(p.radius + 4, Math.min(ARENA.w - p.radius - 4, p.x));
  p.y = Math.max(p.radius + 4, Math.min(ARENA.h - p.radius - 4, p.y));

  // Aim angle
  if (Number.isFinite(input.aimAngle)) {
    p.aimAngle = input.aimAngle;
  }

  // Firing
  if (input.firing && p.fireCooldown <= 0) {
    const w = WEAPONS[p.weaponId];
    const shots = createWaveProjectiles(
      p.weaponId,
      p.x + Math.cos(p.aimAngle) * (p.radius + 6),
      p.y + Math.sin(p.aimAngle) * (p.radius + 6),
      p.aimAngle,
      rng
    );
    state.bullets.push(...shots);
    p.fireCooldown = w.cooldown;
    events.push(`fire:${p.weaponId}`);
  }

  // Spawn enemies for active wave
  const waveDef = WAVES[state.waveIndex];
  if (state.spawnQueue.length > 0) {
    state.spawnTimer -= clampedDt;
    if (state.spawnTimer <= 0) {
      const type = state.spawnQueue.shift();
      const spec = ENEMY_TYPES[type];
      const pos = spawnPointOnEdge(rng);
      state.enemies.push({
        id: state.nextEntityId++,
        type,
        x: pos.x,
        y: pos.y,
        hp: spec.hp,
        maxHp: spec.hp,
        speed: spec.speed,
        radius: spec.radius,
        score: spec.score,
        color: spec.color,
        shoots: Boolean(spec.shoots),
        isBoss: Boolean(spec.isBoss),
        fireTimer: spec.fireRate ? 0.9 + rng() * 0.7 : 0,
        fireRate: spec.fireRate || 2,
      });
      state.spawnTimer = waveDef.interval;
    }
  }

  // Update player bullets
  for (let i = state.bullets.length - 1; i >= 0; i--) {
    const b = state.bullets[i];
    b.x += b.vx * clampedDt;
    b.y += b.vy * clampedDt;
    b.life -= clampedDt;
    if (b.life <= 0 || b.x < -20 || b.x > ARENA.w + 20 || b.y < -20 || b.y > ARENA.h + 20) {
      state.bullets.splice(i, 1);
      continue;
    }

    let consumed = false;
    for (let j = state.enemies.length - 1; j >= 0; j--) {
      const e = state.enemies[j];
      if (b.hitIds.includes(e.id)) continue;
      if (circlesOverlap(b.x, b.y, b.radius, e.x, e.y, e.radius)) {
        e.hp -= b.damage;
        b.hitIds.push(e.id);
        events.push('hit');
        if (e.hp <= 0) {
          state.score += e.score;
          state.kills += 1;
          state.enemies.splice(j, 1);
          events.push('kill');
        }
        if (b.pierceLeft > 0) {
          b.pierceLeft -= 1;
        } else {
          consumed = true;
          break;
        }
      }
    }
    if (consumed) state.bullets.splice(i, 1);
  }

  // Update enemies & enemy shots
  for (const e of state.enemies) {
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const keepDist = e.shoots ? (e.isBoss ? 140 : 175) : 0;
    if (dist > keepDist) {
      e.x += (dx / dist) * e.speed * clampedDt;
      e.y += (dy / dist) * e.speed * clampedDt;
    }
    if (e.shoots) {
      e.fireTimer -= clampedDt;
      if (e.fireTimer <= 0) {
        e.fireTimer = e.fireRate;
        const baseA = Math.atan2(dy, dx);
        const count = e.isBoss ? 5 : 1;
        for (let k = 0; k < count; k++) {
          const spread = count === 1 ? 0 : (k - 2) * 0.28;
          const a = baseA + spread;
          state.enemyOrbs.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * (e.isBoss ? 185 : 165),
            vy: Math.sin(a) * (e.isBoss ? 185 : 165),
            radius: e.isBoss ? 7 : 5.5,
            life: 4.5,
          });
        }
      }
    }

    // Contact damage
    if (p.invulnTimer <= 0 && circlesOverlap(p.x, p.y, p.radius - 2, e.x, e.y, e.radius - 2)) {
      p.hp -= 1;
      p.invulnTimer = 0.95;
      events.push('hurt');
    }
  }

  // Update enemy orbs
  for (let i = state.enemyOrbs.length - 1; i >= 0; i--) {
    const orb = state.enemyOrbs[i];
    orb.x += orb.vx * clampedDt;
    orb.y += orb.vy * clampedDt;
    orb.life -= clampedDt;
    if (orb.life <= 0 || orb.x < -20 || orb.x > ARENA.w + 20 || orb.y < -20 || orb.y > ARENA.h + 20) {
      state.enemyOrbs.splice(i, 1);
      continue;
    }
    if (p.invulnTimer <= 0 && circlesOverlap(p.x, p.y, p.radius - 2, orb.x, orb.y, orb.radius)) {
      p.hp -= 1;
      p.invulnTimer = 0.95;
      state.enemyOrbs.splice(i, 1);
      events.push('hurt');
    }
  }

  if (p.hp <= 0) {
    p.hp = 0;
    state.status = 'lost';
    events.push('lost');
    return { state, events };
  }

  // Wave cleared check
  if (state.spawnQueue.length === 0 && state.enemies.length === 0) {
    if (state.waveIndex + 1 >= WAVES.length) {
      state.status = 'won';
      events.push('won');
    } else {
      state.waveIndex += 1;
      state.spawnQueue = buildSpawnQueue(state.waveIndex);
      state.spawnTimer = 1.0;
      state.waveBannerTimer = 1.6;
      state.enemyOrbs = [];
      p.hp = Math.min(p.maxHp, p.hp + 1);
      events.push('wave-clear');
    }
  }

  return { state, events };
}
