export const MAP = { w: 640, h: 380 };

export const PATH = [
  { x: -16, y: 80 },
  { x: 165, y: 80 },
  { x: 165, y: 275 },
  { x: 420, y: 275 },
  { x: 420, y: 110 },
  { x: 656, y: 110 },
];

export const PADS = [
  { id: 0, x: 95, y: 145 },
  { id: 1, x: 235, y: 120 },
  { id: 2, x: 235, y: 210 },
  { id: 3, x: 100, y: 275 },
  { id: 4, x: 325, y: 205 },
  { id: 5, x: 325, y: 335 },
  { id: 6, x: 495, y: 185 },
  { id: 7, x: 520, y: 52 },
];

export const TOWERS = {
  dart: {
    id: 'dart',
    name: 'Dart',
    role: 'Fast single-target',
    cost: 40,
    upgradeCost: 45,
    color: '#38bdf8',
    levels: [
      { range: 128, damage: 16, cooldown: 0.42, splash: 0, slow: 0, slowDur: 0 },
      { range: 152, damage: 28, cooldown: 0.28, splash: 0, slow: 0, slowDur: 0 },
    ],
  },
  frost: {
    id: 'frost',
    name: 'Frost',
    role: 'Chill & AoE slow',
    cost: 55,
    upgradeCost: 55,
    color: '#2dd4bf',
    levels: [
      { range: 116, damage: 8, cooldown: 0.85, splash: 42, slow: 0.42, slowDur: 1.8 },
      { range: 138, damage: 15, cooldown: 0.68, splash: 56, slow: 0.56, slowDur: 2.3 },
    ],
  },
  mortar: {
    id: 'mortar',
    name: 'Mortar',
    role: 'Heavy AoE blast',
    cost: 75,
    upgradeCost: 70,
    color: '#f59e0b',
    levels: [
      { range: 155, damage: 34, cooldown: 1.35, splash: 52, slow: 0, slowDur: 0 },
      { range: 180, damage: 58, cooldown: 1.05, splash: 70, slow: 0, slowDur: 0 },
    ],
  },
};

export const ENEMIES = {
  runner: { hp: 44, speed: 78, reward: 13, leakCost: 1, radius: 11, color: '#fb7185' },
  brute: { hp: 120, speed: 48, reward: 24, leakCost: 2, radius: 15, color: '#f97316' },
  golem: { hp: 380, speed: 38, reward: 65, leakCost: 4, radius: 20, color: '#c084fc' },
};

export const WAVES = [
  { name: 'Scout Column', queue: ['runner', 'runner', 'runner', 'runner', 'runner', 'runner', 'runner', 'runner'], interval: 0.95 },
  { name: 'Armored Push', queue: ['runner', 'brute', 'runner', 'brute', 'runner', 'brute', 'runner', 'brute', 'runner', 'brute', 'runner'], interval: 0.9 },
  { name: 'Siege Finale', queue: ['brute', 'runner', 'runner', 'brute', 'runner', 'golem', 'runner', 'brute', 'runner', 'runner', 'brute', 'runner'], interval: 0.85 },
];

export const PATH_SEGMENTS = (() => {
  const segs = [];
  let total = 0;
  for (let i = 0; i < PATH.length - 1; i++) {
    const a = PATH[i];
    const b = PATH[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    segs.push({ a, b, len, start: total, end: total + len });
    total += len;
  }
  return { segs, total };
})();

export function pointAlongPath(dist) {
  if (dist <= 0) return { x: PATH[0].x, y: PATH[0].y };
  if (dist >= PATH_SEGMENTS.total) {
    const last = PATH[PATH.length - 1];
    return { x: last.x, y: last.y };
  }
  for (const s of PATH_SEGMENTS.segs) {
    if (dist <= s.end) {
      const t = (dist - s.start) / (s.len || 1);
      return {
        x: s.a.x + (s.b.x - s.a.x) * t,
        y: s.a.y + (s.b.y - s.a.y) * t,
      };
    }
  }
  const last = PATH[PATH.length - 1];
  return { x: last.x, y: last.y };
}

export function createInitialState() {
  return {
    status: 'playing', // 'playing' | 'won' | 'lost'
    gold: 135,
    lives: 10,
    waveIndex: -1, // -1 before Wave 1 starts, 0..2 active waves
    waveActive: false,
    spawnQueue: [],
    spawnTimer: 0,
    nextId: 1,
    towers: [], // { id, padId, type, level (0|1), x, y, cooldown, angle, invested }
    enemies: [], // { id, type, dist, x, y, hp, maxHp, speed, reward, leakCost, radius, color, slowTimer, slowFactor }
    shots: [], // { x, y, tx, ty, color, splash, ttl }
  };
}

export function getTowerStats(tower) {
  return TOWERS[tower.type].levels[tower.level];
}

export function placeTower(state, padId, towerType) {
  if (state.status !== 'playing') return { ok: false, reason: 'ended' };
  const pad = PADS.find((p) => p.id === padId);
  const spec = TOWERS[towerType];
  if (!pad || !spec) return { ok: false, reason: 'invalid' };
  if (state.towers.some((t) => t.padId === padId)) return { ok: false, reason: 'occupied' };
  if (state.gold < spec.cost) return { ok: false, reason: 'gold' };

  state.gold -= spec.cost;
  const tower = {
    id: state.nextId++,
    padId,
    type: towerType,
    level: 0,
    x: pad.x,
    y: pad.y,
    cooldown: 0,
    angle: 0,
    invested: spec.cost,
  };
  state.towers.push(tower);
  return { ok: true, tower };
}

export function upgradeTower(state, towerId) {
  if (state.status !== 'playing') return { ok: false, reason: 'ended' };
  const tower = state.towers.find((t) => t.id === towerId);
  if (!tower) return { ok: false, reason: 'missing' };
  if (tower.level >= 1) return { ok: false, reason: 'maxed' };
  const spec = TOWERS[tower.type];
  if (state.gold < spec.upgradeCost) return { ok: false, reason: 'gold' };

  state.gold -= spec.upgradeCost;
  tower.level = 1;
  tower.invested += spec.upgradeCost;
  return { ok: true, tower };
}

export function sellTower(state, towerId) {
  const idx = state.towers.findIndex((t) => t.id === towerId);
  if (idx === -1) return { ok: false, refund: 0 };
  const tower = state.towers[idx];
  const refund = Math.floor(tower.invested * 0.7);
  state.gold += refund;
  state.towers.splice(idx, 1);
  return { ok: true, refund };
}

export function startNextWave(state) {
  if (state.status !== 'playing' || state.waveActive) return { ok: false };
  const nextIdx = state.waveIndex + 1;
  if (nextIdx >= WAVES.length) return { ok: false };
  state.waveIndex = nextIdx;
  state.waveActive = true;
  state.spawnQueue = [...WAVES[nextIdx].queue];
  state.spawnTimer = 0.1;
  return { ok: true, waveIndex: nextIdx };
}

export function stepDefense(state, dt) {
  if (state.status !== 'playing') return { state, events: [] };
  const clampedDt = Math.min(0.05, Math.max(0.001, dt));
  const events = [];

  // Decay shot visual trails
  for (let i = state.shots.length - 1; i >= 0; i--) {
    state.shots[i].ttl -= clampedDt;
    if (state.shots[i].ttl <= 0) state.shots.splice(i, 1);
  }

  // Spawn enemies
  if (state.waveActive && state.spawnQueue.length > 0) {
    state.spawnTimer -= clampedDt;
    if (state.spawnTimer <= 0) {
      const type = state.spawnQueue.shift();
      const spec = ENEMIES[type];
      const pos = pointAlongPath(0);
      state.enemies.push({
        id: state.nextId++,
        type,
        dist: 0,
        x: pos.x,
        y: pos.y,
        hp: spec.hp,
        maxHp: spec.hp,
        speed: spec.speed,
        reward: spec.reward,
        leakCost: spec.leakCost,
        radius: spec.radius,
        color: spec.color,
        slowTimer: 0,
        slowFactor: 0,
      });
      state.spawnTimer = WAVES[state.waveIndex].interval;
    }
  }

  // Move enemies along lane
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    if (e.slowTimer > 0) {
      e.slowTimer = Math.max(0, e.slowTimer - clampedDt);
      if (e.slowTimer <= 0) e.slowFactor = 0;
    }
    const effSpeed = e.speed * (1 - e.slowFactor);
    e.dist += effSpeed * clampedDt;
    const pt = pointAlongPath(e.dist);
    e.x = pt.x;
    e.y = pt.y;

    if (e.dist >= PATH_SEGMENTS.total) {
      state.lives = Math.max(0, state.lives - e.leakCost);
      state.enemies.splice(i, 1);
      events.push('leak');
      if (state.lives <= 0) {
        state.status = 'lost';
        events.push('lost');
        return { state, events };
      }
    }
  }

  // Towers acquire furthest-along-path enemy in range & fire
  for (const t of state.towers) {
    t.cooldown = Math.max(0, t.cooldown - clampedDt);
    if (t.cooldown > 0) continue;
    const stats = getTowerStats(t);
    let bestTarget = null;
    let bestDist = -1;
    for (const e of state.enemies) {
      const d = Math.hypot(e.x - t.x, e.y - t.y);
      if (d <= stats.range && e.dist > bestDist) {
        bestDist = e.dist;
        bestTarget = e;
      }
    }
    if (!bestTarget) continue;

    t.angle = Math.atan2(bestTarget.y - t.y, bestTarget.x - t.x);
    t.cooldown = stats.cooldown;
    state.shots.push({
      x: t.x,
      y: t.y,
      tx: bestTarget.x,
      ty: bestTarget.y,
      color: TOWERS[t.type].color,
      splash: stats.splash,
      ttl: 0.14,
    });
    events.push(`fire:${t.type}`);

    // Apply damage (single or splash)
    const affected =
      stats.splash > 0
        ? state.enemies.filter((e) => Math.hypot(e.x - bestTarget.x, e.y - bestTarget.y) <= stats.splash)
        : [bestTarget];

    for (const enemy of affected) {
      enemy.hp -= stats.damage;
      if (stats.slow > 0) {
        enemy.slowFactor = Math.max(enemy.slowFactor, stats.slow);
        enemy.slowTimer = Math.max(enemy.slowTimer, stats.slowDur);
      }
    }
  }

  // Clean up killed enemies & award gold
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    if (state.enemies[i].hp <= 0) {
      state.gold += state.enemies[i].reward;
      state.enemies.splice(i, 1);
      events.push('kill');
    }
  }

  // Wave finished check
  if (state.waveActive && state.spawnQueue.length === 0 && state.enemies.length === 0) {
    state.waveActive = false;
    if (state.waveIndex + 1 >= WAVES.length) {
      state.status = 'won';
      events.push('won');
    } else {
      state.gold += 25; // Wave clear bonus
      events.push('wave-clear');
    }
  }

  return { state, events };
}
