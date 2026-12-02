export const ARENA_WIDTH = 1200;
export const ARENA_HEIGHT = 840;
export const MATCH_DURATION = 75;
export const INITIAL_PIP_COUNT = 70;
export const BASE_MASS = 24;
export const MIN_MASS = 12;
export const ABSORB_RATIO = 1.15;
export const SHOT_COST = 4;
export const SHOT_DAMAGE = 9;
export const SHOT_COOLDOWN = 0.42;
export const SHOT_SPEED = 520;
export const SHOT_LIFE = 0.85;

export const BOT_ROSTER = [
  { name: 'Vex', color: '#fb7185' },
  { name: 'Nova', color: '#fbbf24' },
  { name: 'Kilo', color: '#a78bfa' },
  { name: 'Brim', color: '#f97316' },
  { name: 'Sora', color: '#34d399' },
  { name: 'Tusk', color: '#e879f9' },
  { name: 'Mina', color: '#60a5fa' },
];

export const PIP_COLORS = ['#38bdf8', '#fbbf24', '#34d399', '#f472b6', '#a78bfa', '#fb923c'];

export function createRng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function massToRadius(mass) {
  return 11 + Math.sqrt(Math.max(MIN_MASS, mass)) * 2.35;
}

export function massToSpeed(mass) {
  return Math.max(105, 225 - Math.sqrt(Math.max(MIN_MASS, mass)) * 9.5);
}

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function distSq(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function makePip(id, rng, x, y, value = 3) {
  const margin = 42;
  return {
    id,
    x: x ?? margin + rng() * (ARENA_WIDTH - margin * 2),
    y: y ?? margin + rng() * (ARENA_HEIGHT - margin * 2),
    value,
    radius: value >= 6 ? 7 : 5,
    color: PIP_COLORS[Math.floor(rng() * PIP_COLORS.length)],
  };
}

export function createArenaState(options = {}) {
  const rng = options.rng || createRng(options.seed ?? Math.floor(Math.random() * 1e9));
  const botCount = clamp(options.botCount ?? BOT_ROSTER.length, 6, BOT_ROSTER.length);

  const entities = [];
  entities.push({
    id: 'player',
    name: 'You',
    isPlayer: true,
    color: '#38bdf8',
    x: ARENA_WIDTH / 2,
    y: ARENA_HEIGHT / 2,
    vx: 0,
    vy: 0,
    aimX: 1,
    aimY: 0,
    mass: BASE_MASS,
    score: 0,
    kos: 0,
    alive: true,
    fireCd: 0,
    hitFlash: 0,
    aiTimer: 0,
    wanderAngle: 0,
  });

  for (let i = 0; i < botCount; i++) {
    const angle = (Math.PI * 2 * i) / botCount + 0.3;
    const ring = 260 + (i % 2) * 105;
    const x = clamp(ARENA_WIDTH / 2 + Math.cos(angle) * ring, 80, ARENA_WIDTH - 80);
    const y = clamp(ARENA_HEIGHT / 2 + Math.sin(angle) * ring, 80, ARENA_HEIGHT - 80);
    const spec = BOT_ROSTER[i];
    entities.push({
      id: `bot-${i}`,
      name: spec.name,
      isPlayer: false,
      color: spec.color,
      x,
      y,
      vx: 0,
      vy: 0,
      aimX: Math.cos(angle + Math.PI),
      aimY: Math.sin(angle + Math.PI),
      mass: BASE_MASS + Math.floor(rng() * 8) - 2,
      score: 0,
      kos: 0,
      alive: true,
      fireCd: 0.6 + rng() * 0.8,
      hitFlash: 0,
      aiTimer: rng() * 0.5,
      wanderAngle: rng() * Math.PI * 2,
    });
  }

  let nextId = 1;
  const pips = [];
  for (let i = 0; i < INITIAL_PIP_COUNT; i++) {
    pips.push(makePip(nextId++, rng, undefined, undefined, i % 9 === 0 ? 6 : 3));
  }

  return {
    width: ARENA_WIDTH,
    height: ARENA_HEIGHT,
    timeLeft: options.duration ?? MATCH_DURATION,
    elapsed: 0,
    status: 'playing', // 'playing' | 'won' | 'eliminated' | 'finished'
    eliminatedBy: null,
    winnerName: null,
    entities,
    pips,
    bolts: [],
    bursts: [],
    feed: [],
    nextId,
    rng,
  };
}

export function getLeaderboard(state) {
  return [...state.entities]
    .sort((a, b) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      if (b.mass !== a.mass) return b.mass - a.mass;
      return b.score - a.score;
    })
    .map((e, idx) => ({
      rank: idx + 1,
      id: e.id,
      name: e.name,
      isPlayer: e.isPlayer,
      mass: Math.round(e.mass),
      score: Math.round(e.score),
      kos: e.kos,
      alive: e.alive,
      color: e.color,
    }));
}

export function fireBolt(state, shooter, dirX, dirY) {
  if (!shooter.alive || shooter.fireCd > 0) return false;
  if (shooter.mass <= MIN_MASS + SHOT_COST) return false;
  const len = Math.hypot(dirX, dirY);
  if (len < 0.01) return false;
  const nx = dirX / len;
  const ny = dirY / len;
  const r = massToRadius(shooter.mass);

  shooter.mass = Math.max(MIN_MASS, shooter.mass - SHOT_COST);
  shooter.fireCd = SHOT_COOLDOWN;
  shooter.aimX = nx;
  shooter.aimY = ny;

  state.bolts.push({
    id: state.nextId++,
    ownerId: shooter.id,
    color: shooter.color,
    x: shooter.x + nx * (r + 8),
    y: shooter.y + ny * (r + 8),
    vx: nx * SHOT_SPEED,
    vy: ny * SHOT_SPEED,
    life: SHOT_LIFE,
    radius: 6,
  });
  return true;
}

function pushFeed(state, text) {
  state.feed.unshift({ text, ttl: 3.2 });
  if (state.feed.length > 4) state.feed.length = 4;
}

function dropLootPips(state, x, y, count) {
  for (let i = 0; i < count; i++) {
    const a = state.rng() * Math.PI * 2;
    const d = 10 + state.rng() * 34;
    const px = clamp(x + Math.cos(a) * d, 30, state.width - 30);
    const py = clamp(y + Math.sin(a) * d, 30, state.height - 30);
    state.pips.push(makePip(state.nextId++, state.rng, px, py, 5));
  }
}

function eliminateEntity(state, victim, attacker, reason) {
  if (!victim.alive) return;
  victim.alive = false;
  state.bursts.push({ x: victim.x, y: victim.y, color: victim.color, life: 0.45, maxLife: 0.45, radius: massToRadius(victim.mass) * 1.4 });
  dropLootPips(state, victim.x, victim.y, Math.min(8, Math.max(3, Math.floor(victim.mass / 12))));

  if (attacker) {
    attacker.kos += 1;
    attacker.score += Math.round(45 + victim.mass * 1.5);
    pushFeed(state, `${attacker.name} ${reason} ${victim.name}`);
  }

  if (victim.isPlayer) {
    state.status = 'eliminated';
    state.eliminatedBy = attacker ? attacker.name : 'Arena';
    const board = getLeaderboard(state);
    state.winnerName = board[0]?.name ?? 'Bot';
  }
}

function computeBotInput(state, bot, dt) {
  bot.aiTimer -= dt;
  if (bot.aiTimer <= 0) {
    bot.aiTimer = 0.25 + state.rng() * 0.25;
    bot.wanderAngle += (state.rng() - 0.5) * 1.4;
  }

  let threat = null;
  let threatDistSq = 250 * 250;
  let prey = null;
  let preyDistSq = 280 * 280;
  let shootTarget = null;
  let shootDistSq = 260 * 260;

  for (const other of state.entities) {
    if (!other.alive || other.id === bot.id) continue;
    const d2 = distSq(bot.x, bot.y, other.x, other.y);
    if (other.mass >= bot.mass * ABSORB_RATIO && d2 < threatDistSq) {
      threat = other;
      threatDistSq = d2;
    } else if (bot.mass >= other.mass * ABSORB_RATIO && d2 < preyDistSq) {
      prey = other;
      preyDistSq = d2;
    }
    if (d2 < shootDistSq && bot.mass > 28) {
      shootTarget = other;
      shootDistSq = d2;
    }
  }

  let moveX = Math.cos(bot.wanderAngle);
  let moveY = Math.sin(bot.wanderAngle);
  let wantFire = false;
  let aimX = bot.aimX;
  let aimY = bot.aimY;

  if (threat) {
    moveX = bot.x - threat.x;
    moveY = bot.y - threat.y;
    aimX = threat.x - bot.x;
    aimY = threat.y - bot.y;
    if (threatDistSq < 210 * 210 && bot.mass > 30 && state.rng() < 0.08) {
      wantFire = true;
    }
  } else if (prey) {
    moveX = prey.x - bot.x;
    moveY = prey.y - bot.y;
    aimX = moveX;
    aimY = moveY;
    if (preyDistSq < 230 * 230 && bot.mass > 32 && state.rng() < 0.06) {
      wantFire = true;
    }
  } else {
    let bestPip = null;
    let bestD2 = Infinity;
    for (const pip of state.pips) {
      const d2 = distSq(bot.x, bot.y, pip.x, pip.y);
      const weighted = pip.value >= 6 ? d2 * 0.65 : d2;
      if (weighted < bestD2) {
        bestD2 = weighted;
        bestPip = pip;
      }
    }
    if (bestPip) {
      moveX = bestPip.x - bot.x;
      moveY = bestPip.y - bot.y;
    }
    if (shootTarget && bot.mass > 36 && state.rng() < 0.03) {
      aimX = shootTarget.x - bot.x;
      aimY = shootTarget.y - bot.y;
      wantFire = true;
    }
  }

  // Keep bots softly steered away from walls
  const edge = 75;
  if (bot.x < edge) moveX += 140;
  if (bot.x > state.width - edge) moveX -= 140;
  if (bot.y < edge) moveY += 140;
  if (bot.y > state.height - edge) moveY -= 140;

  return { moveX, moveY, wantFire, aimX, aimY };
}

export function stepArena(state, dt, playerInput = {}) {
  if (state.status !== 'playing') return state;
  const clampedDt = Math.min(0.05, Math.max(0, dt));
  state.elapsed += clampedDt;
  state.timeLeft = Math.max(0, state.timeLeft - clampedDt);

  // Update feed and bursts
  for (const item of state.feed) item.ttl -= clampedDt;
  state.feed = state.feed.filter((f) => f.ttl > 0);
  for (const b of state.bursts) b.life -= clampedDt;
  state.bursts = state.bursts.filter((b) => b.life > 0);

  // Move entities
  for (const ent of state.entities) {
    if (!ent.alive) continue;
    ent.fireCd = Math.max(0, ent.fireCd - clampedDt);
    ent.hitFlash = Math.max(0, ent.hitFlash - clampedDt);

    let mx = 0;
    let my = 0;
    let wantFire = false;
    let aimX = ent.aimX;
    let aimY = ent.aimY;

    if (ent.isPlayer) {
      mx = playerInput.moveX || 0;
      my = playerInput.moveY || 0;
      wantFire = Boolean(playerInput.fire);
      if (playerInput.aimX !== undefined && playerInput.aimY !== undefined) {
        const alen = Math.hypot(playerInput.aimX, playerInput.aimY);
        if (alen > 0.01) {
          aimX = playerInput.aimX / alen;
          aimY = playerInput.aimY / alen;
        }
      } else if (Math.hypot(mx, my) > 0.05) {
        const mlen = Math.hypot(mx, my);
        aimX = mx / mlen;
        aimY = my / mlen;
      }
    } else {
      const ai = computeBotInput(state, ent, clampedDt);
      mx = ai.moveX;
      my = ai.moveY;
      wantFire = ai.wantFire;
      aimX = ai.aimX;
      aimY = ai.aimY;
    }

    const mlen = Math.hypot(mx, my);
    const speed = massToSpeed(ent.mass);
    if (mlen > 0.01) {
      const scale = Math.min(1, mlen);
      ent.vx = (mx / mlen) * speed * scale;
      ent.vy = (my / mlen) * speed * scale;
      if (!ent.isPlayer) {
        ent.aimX = mx / mlen;
        ent.aimY = my / mlen;
      }
    } else {
      ent.vx *= 0.82;
      ent.vy *= 0.82;
    }

    if (ent.isPlayer && Math.hypot(aimX, aimY) > 0.01) {
      const al = Math.hypot(aimX, aimY);
      ent.aimX = aimX / al;
      ent.aimY = aimY / al;
    }

    const r = massToRadius(ent.mass);
    ent.x = clamp(ent.x + ent.vx * clampedDt, r + 6, state.width - r - 6);
    ent.y = clamp(ent.y + ent.vy * clampedDt, r + 6, state.height - r - 6);

    if (wantFire) {
      fireBolt(state, ent, aimX, aimY);
    }
  }

  // Pip collection
  for (let i = state.pips.length - 1; i >= 0; i--) {
    const pip = state.pips[i];
    let eaten = false;
    for (const ent of state.entities) {
      if (!ent.alive) continue;
      const r = massToRadius(ent.mass) + pip.radius;
      if (distSq(ent.x, ent.y, pip.x, pip.y) <= r * r) {
        ent.mass += pip.value;
        ent.score += pip.value * 4;
        eaten = true;
        break;
      }
    }
    if (eaten) {
      state.pips.splice(i, 1);
    }
  }

  // Maintain baseline pip density
  while (state.pips.length < INITIAL_PIP_COUNT) {
    state.pips.push(makePip(state.nextId++, state.rng, undefined, undefined, state.rng() < 0.12 ? 6 : 3));
  }

  // Move bolts & check bolt hits
  for (let i = state.bolts.length - 1; i >= 0; i--) {
    const bolt = state.bolts[i];
    bolt.x += bolt.vx * clampedDt;
    bolt.y += bolt.vy * clampedDt;
    bolt.life -= clampedDt;

    if (bolt.life <= 0 || bolt.x < 6 || bolt.x > state.width - 6 || bolt.y < 6 || bolt.y > state.height - 6) {
      state.bolts.splice(i, 1);
      continue;
    }

    let consumed = false;
    for (const target of state.entities) {
      if (!target.alive || target.id === bolt.ownerId) continue;
      const hitR = massToRadius(target.mass) + bolt.radius;
      if (distSq(bolt.x, bolt.y, target.x, target.y) <= hitR * hitR) {
        const owner = state.entities.find((e) => e.id === bolt.ownerId);
        target.mass -= SHOT_DAMAGE;
        target.hitFlash = 0.22;
        if (owner) owner.score += 12;
        state.bursts.push({ x: bolt.x, y: bolt.y, color: bolt.color, life: 0.22, maxLife: 0.22, radius: 14 });
        if (target.mass < MIN_MASS) {
          eliminateEntity(state, target, owner, 'blasted');
        } else {
          // Drop one pip chunk off hit target
          state.pips.push(makePip(state.nextId++, state.rng, target.x, target.y, 4));
        }
        consumed = true;
        break;
      }
    }
    if (consumed) {
      state.bolts.splice(i, 1);
    }
  }

  // Entity vs entity bump / absorb
  for (let i = 0; i < state.entities.length; i++) {
    const a = state.entities[i];
    if (!a.alive) continue;
    for (let j = i + 1; j < state.entities.length; j++) {
      const b = state.entities[j];
      if (!b.alive) continue;
      const ra = massToRadius(a.mass);
      const rb = massToRadius(b.mass);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = ra + rb;
      if (dist >= minDist) continue;

      if (a.mass >= b.mass * ABSORB_RATIO && dist < ra + rb * 0.45) {
        a.mass += Math.round(b.mass * 0.45);
        eliminateEntity(state, b, a, 'absorbed');
      } else if (b.mass >= a.mass * ABSORB_RATIO && dist < rb + ra * 0.45) {
        b.mass += Math.round(a.mass * 0.45);
        eliminateEntity(state, a, b, 'absorbed');
      } else {
        // Soft elastic bump separation
        const nx = dist > 0.001 ? dx / dist : 1;
        const ny = dist > 0.001 ? dy / dist : 0;
        const push = (minDist - dist) * 0.55;
        a.x = clamp(a.x - nx * push, ra + 6, state.width - ra - 6);
        a.y = clamp(a.y - ny * push, ra + 6, state.height - ra - 6);
        b.x = clamp(b.x + nx * push, rb + 6, state.width - rb - 6);
        b.y = clamp(b.y + ny * push, rb + 6, state.height - rb - 6);
      }
    }
  }

  // Check last-standing or timer end
  if (state.status === 'playing') {
    const alive = state.entities.filter((e) => e.alive);
    const player = state.entities[0];
    if (alive.length === 1 && player.alive) {
      state.status = 'won';
      state.winnerName = player.name;
    } else if (state.timeLeft <= 0) {
      const board = getLeaderboard(state);
      state.winnerName = board[0]?.name ?? 'You';
      state.status = board[0]?.isPlayer ? 'won' : 'finished';
    }
  }

  return state;
}
