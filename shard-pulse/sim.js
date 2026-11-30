// Pure simulation engine for SHARD PULSE (decoupled from DOM/Canvas for deterministic testing)
import {
  computeStats,
  createInitialLevels,
  getSkillCost,
  isAllMaxed,
  isSkillUnlocked,
} from './skills.js';

export const SHAPE_SPECS = {
  cube: {
    name: 'Basic Cube',
    hp: 10,
    drop: 1,
    radius: 21,
    color: '#22E5FF',
    glow: 'rgba(34, 229, 255, 0.55)',
    speed: 26,
  },
  hex: {
    name: 'Armored Hex',
    hp: 45,
    drop: 6,
    radius: 28,
    color: '#FF9F1C',
    glow: 'rgba(255, 159, 28, 0.55)',
    speed: 18,
  },
  splitter: {
    name: 'Splitter Tri',
    hp: 20,
    drop: 3,
    radius: 23,
    color: '#FF2E93',
    glow: 'rgba(255, 46, 147, 0.6)',
    speed: 34,
  },
  mini: {
    name: 'Mini Tri',
    hp: 4,
    drop: 1,
    radius: 12,
    color: '#FF6CB8',
    glow: 'rgba(255, 108, 184, 0.5)',
    speed: 74,
  },
  prism: {
    name: 'Golden Prism',
    hp: 80,
    drop: 25,
    radius: 25,
    color: '#FFD700',
    glow: 'rgba(255, 215, 0, 0.72)',
    speed: 58,
    ttl: 10.0,
    timeBonus: 3.0,
  },
};

export const DEMO_SHARD_GOAL = 10000;
const MAX_PARTICLES = 320;
const MAX_TEXTS = 90;

export class ShardPulseSim {
  constructor(opts = {}) {
    this.width = opts.width || 960;
    this.height = opts.height || 640;
    this.rng = opts.rng || Math.random;
    this.events = opts.events || {};

    // Persistent meta progression
    this.shards = 0;
    this.lifetimeShards = 0;
    this.levels = createInitialLevels();
    this.runCount = 0;
    this.bestRunShards = 0;
    this.recentRuns = [];
    this.demoCompleteShown = false;
    this.endlessMode = false;

    // Optional demo trial unit for next run
    this.trialLaserRuns = 0;

    // Active run state
    this.phase = 'arena'; // 'arena' | 'tree' | 'overtime_prompt'
    this.timerStarted = false;
    this.timeLeft = 30;
    this.maxTime = 30;
    this.runShards = 0;
    this.runKills = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.overdriveCharge = 0;
    this.overdriveTimer = 0;
    this.overtimeUsedThisRun = false;
    this.lastRunDoubled = false;
    this.lastRunSummary = null;

    // Pointer state
    this.cursor = {
      x: this.width * 0.5,
      y: this.height * 0.5,
      active: false,
      down: false,
    };

    // Dynamic entities
    this.nextId = 1;
    this.shapes = [];
    this.orbs = [];
    this.lasers = [];
    this.pickups = [];
    this.arcs = [];
    this.shockwaves = [];
    this.pulseRings = [];

    // Pre-allocated object pools (GC-friendly)
    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({ active: false }));
    this.particleCursor = 0;
    this.texts = Array.from({ length: MAX_TEXTS }, () => ({ active: false }));
    this.textCursor = 0;

    // Timers & screen juice
    this.pulseCooldown = 0;
    this.spawnCooldown = 0;
    this.goldenCooldown = 8;
    this.shake = 0;
    this.elapsed = 0;

    this.stats = computeStats(this.levels, 0);
    this.startRun(true);
  }

  resize(width, height) {
    this.width = Math.max(320, width);
    this.height = Math.max(320, height);
    if (!this.cursor.active) {
      this.cursor.x = this.width * 0.5;
      this.cursor.y = this.height * 0.5;
    }
    this._layoutLasers();
  }

  exportSave() {
    return {
      v: 1,
      shards: this.shards,
      lifetimeShards: this.lifetimeShards,
      levels: { ...this.levels },
      runCount: this.runCount,
      bestRunShards: this.bestRunShards,
      recentRuns: this.recentRuns.slice(-8),
      demoCompleteShown: this.demoCompleteShown,
      endlessMode: this.endlessMode,
    };
  }

  importSave(data) {
    if (!data || typeof data !== 'object') return false;
    this.shards = Math.max(0, Math.floor(Number(data.shards) || 0));
    this.lifetimeShards = Math.max(this.shards, Math.floor(Number(data.lifetimeShards) || 0));
    const fresh = createInitialLevels();
    if (data.levels && typeof data.levels === 'object') {
      for (const k of Object.keys(fresh)) {
        fresh[k] = Math.max(0, Math.floor(Number(data.levels[k]) || 0));
      }
    }
    this.levels = fresh;
    this.runCount = Math.max(0, Math.floor(Number(data.runCount) || 0));
    this.bestRunShards = Math.max(0, Math.floor(Number(data.bestRunShards) || 0));
    this.recentRuns = Array.isArray(data.recentRuns) ? data.recentRuns.slice(-8) : [];
    this.demoCompleteShown = Boolean(data.demoCompleteShown);
    this.endlessMode = Boolean(data.endlessMode);
    this.stats = computeStats(this.levels, 0);
    this.startRun(this.runCount === 0);
    return true;
  }

  resetSave() {
    this.shards = 0;
    this.lifetimeShards = 0;
    this.levels = createInitialLevels();
    this.runCount = 0;
    this.bestRunShards = 0;
    this.recentRuns = [];
    this.demoCompleteShown = false;
    this.endlessMode = false;
    this.trialLaserRuns = 0;
    this.stats = computeStats(this.levels, 0);
    this.startRun(true);
  }

  buySkill(id) {
    const lv = this.levels[id] || 0;
    if (!isSkillUnlocked(id, this.levels)) return false;
    const cost = getSkillCost(id, lv);
    if (!Number.isFinite(cost) || this.shards < cost) return false;
    this.shards -= cost;
    this.levels[id] = lv + 1;
    this.stats = computeStats(this.levels, this.trialLaserRuns > 0 ? 2 : 0);
    this.events.onUpgrade?.(id, lv + 1);
    this._checkDemoComplete();
    return true;
  }

  canOfferDoubleRun() {
    if (this.lastRunDoubled || !this.lastRunSummary || this.lastRunSummary.shards <= 0) return false;
    const avg =
      this.recentRuns.length > 1
        ? this.recentRuns.slice(0, -1).reduce((a, b) => a + b, 0) / (this.recentRuns.length - 1)
        : 0;
    return this.lastRunSummary.isNewBest || (avg > 0 && this.lastRunSummary.shards >= avg * 1.5);
  }

  applyDoubleRun() {
    if (!this.lastRunSummary || this.lastRunDoubled) return 0;
    const bonus = this.lastRunSummary.shards;
    this.shards += bonus;
    this.lifetimeShards += bonus;
    this.lastRunSummary.shards += bonus;
    this.lastRunDoubled = true;
    this._checkDemoComplete();
    return bonus;
  }

  activateTrialLasers() {
    if ((this.levels.B4 || 0) > 0) return false;
    this.trialLaserRuns = 1;
    return true;
  }

  grantOvertime(seconds = 15) {
    if (this.phase !== 'overtime_prompt') return false;
    this.phase = 'arena';
    this.overtimeUsedThisRun = true;
    this.timeLeft = seconds;
    this.maxTime = Math.max(this.maxTime, seconds);
    this.overdriveTimer = Math.max(this.overdriveTimer, Math.min(seconds, 8));
    this.events.onOverdrive?.();
    return true;
  }

  startRun(isInitialZeroTutorial = false) {
    const trialLasers = this.trialLaserRuns > 0 ? 2 : 0;
    if (this.trialLaserRuns > 0) this.trialLaserRuns--;

    this.stats = computeStats(this.levels, trialLasers);
    this.phase = 'arena';
    this.timerStarted = !isInitialZeroTutorial && this.runCount > 0 ? false : false;
    // Per GDD: countdown starts ONLY after first damage is dealt!
    this.timerStarted = false;
    this.timeLeft = this.stats.runDuration;
    this.maxTime = this.stats.runDuration;
    this.runShards = 0;
    this.runKills = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.overdriveCharge = 0;
    this.overdriveTimer = 0;
    this.overtimeUsedThisRun = false;
    this.lastRunDoubled = false;
    this.pulseCooldown = 0;
    this.spawnCooldown = 0.25;
    this.goldenCooldown = this.stats.goldenLevel > 0 ? Math.max(6, 14 - this.stats.goldenLevel * 2.5) : 999;

    this.shapes = [];
    this.pickups = [];
    this.arcs = [];
    this.shockwaves = [];
    this.pulseRings = [];
    for (const p of this.particles) p.active = false;
    for (const t of this.texts) t.active = false;

    // Spawn initial shapes: 12 Cyan Basic Cubes arranged cleanly around the center
    const initialCount = isInitialZeroTutorial ? 12 : Math.min(this.stats.maxShapes, 12 + this.levels.E2 * 2);
    const cx = this.width * 0.5;
    const cy = this.height * 0.5;
    const ringR = Math.min(this.width, this.height) * 0.31;
    for (let i = 0; i < initialCount; i++) {
      const ang = (Math.PI * 2 * i) / initialCount + (this.rng() - 0.5) * 0.28;
      const dist = ringR * (0.58 + this.rng() * 0.52);
      const sx = Math.max(48, Math.min(this.width - 48, cx + Math.cos(ang) * dist));
      const sy = Math.max(88, Math.min(this.height - 48, cy + Math.sin(ang) * dist));
      const type = isInitialZeroTutorial ? 'cube' : this._pickSpawnType(true);
      this._spawnShape(type, sx, sy);
    }

    // Spawn Auto Orbs
    this.orbs = [];
    for (let i = 0; i < this.stats.orbCount; i++) {
      const ang = (Math.PI * 2 * i) / Math.max(1, this.stats.orbCount) + 0.55;
      this.orbs.push({
        x: cx + Math.cos(ang) * 40,
        y: cy + Math.sin(ang) * 40,
        vx: Math.cos(ang) * this.stats.orbSpeed,
        vy: Math.sin(ang) * this.stats.orbSpeed,
        radius: 9,
        trail: [],
        hitGrace: new Map(),
      });
    }

    // Spawn Laser Turrets
    this.lasers = [];
    for (let i = 0; i < this.stats.laserCount; i++) {
      this.lasers.push({
        x: cx,
        y: cy,
        angle: -Math.PI / 2,
        targetId: null,
        beamTo: null,
        tickAcc: 0,
      });
    }
    this._layoutLasers();
  }

  _layoutLasers() {
    const n = this.lasers.length;
    if (!n) return;
    const cx = this.width * 0.5;
    const cy = this.height * 0.5;
    const spread = Math.min(this.width, this.height) * 0.14;
    for (let i = 0; i < n; i++) {
      if (n === 1) {
        this.lasers[i].x = cx;
        this.lasers[i].y = cy;
      } else {
        const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
        this.lasers[i].x = cx + Math.cos(ang) * spread;
        this.lasers[i].y = cy + Math.sin(ang) * spread;
      }
    }
  }

  setCursor(x, y, active = true) {
    this.cursor.x = Math.max(0, Math.min(this.width, x));
    this.cursor.y = Math.max(0, Math.min(this.height, y));
    this.cursor.active = active;
  }

  setCursorDown(down) {
    this.cursor.down = !!down;
  }

  endRun(early = false) {
    if (this.phase !== 'arena' && this.phase !== 'overtime_prompt') return;

    // Auto-collect any shards still flying in the arena so nothing is lost
    for (const pk of this.pickups) {
      this._creditShard(pk.value, pk.x, pk.y, true);
    }
    this.pickups = [];

    this.runCount++;
    const isNewBest = this.runShards > this.bestRunShards && this.runShards > 0;
    if (isNewBest) this.bestRunShards = this.runShards;
    this.recentRuns.push(this.runShards);
    if (this.recentRuns.length > 8) this.recentRuns.shift();

    this.lastRunSummary = {
      shards: this.runShards,
      kills: this.runKills,
      isNewBest,
      early,
    };

    this.phase = 'tree';
    this.events.onRoundEnd?.(this.lastRunSummary);
    this._checkDemoComplete();
  }

  _checkDemoComplete() {
    if (this.demoCompleteShown) return;
    if (this.lifetimeShards >= DEMO_SHARD_GOAL || isAllMaxed(this.levels)) {
      this.demoCompleteShown = true;
      this.events.onDemoComplete?.({
        lifetimeShards: this.lifetimeShards,
        runCount: this.runCount,
        allMaxed: isAllMaxed(this.levels),
      });
    }
  }

  _pickSpawnType(initialWave = false) {
    const r = this.rng();
    const sLv = this.stats.splitterLevel;
    const hasMeta = (this.levels.C0 || 0) >= 1;

    // Splitter probability scales with E3
    const splitterProb = sLv > 0 ? 0.14 + (sLv - 1) * 0.08 : 0;
    // Armored Hex appears once player has at least some progress (or 10% after initial wave)
    const hexProb = hasMeta ? 0.22 : initialWave ? 0 : 0.1;

    if (r < splitterProb) return 'splitter';
    if (r < splitterProb + hexProb) return 'hex';
    return 'cube';
  }

  _spawnShape(type, x, y, vxOverride, vyOverride) {
    const spec = SHAPE_SPECS[type];
    const pad = spec.radius + 18;
    const sx =
      x !== undefined ? x : pad + this.rng() * Math.max(40, this.width - pad * 2);
    const sy =
      y !== undefined ? y : 82 + pad + this.rng() * Math.max(40, this.height - 82 - pad * 2);
    const ang = this.rng() * Math.PI * 2;
    const spd = spec.speed * (0.75 + this.rng() * 0.5);
    const shape = {
      id: this.nextId++,
      type,
      x: sx,
      y: sy,
      vx: vxOverride !== undefined ? vxOverride : Math.cos(ang) * spd,
      vy: vyOverride !== undefined ? vyOverride : Math.sin(ang) * spd,
      radius: spec.radius,
      hp: spec.hp,
      maxHp: spec.hp,
      drop: spec.drop,
      color: spec.color,
      glow: spec.glow,
      rot: this.rng() * Math.PI * 2,
      rotSpeed: (this.rng() - 0.5) * (type === 'prism' ? 3.2 : 1.3),
      hitFlash: 0,
      scalePop: 0.25, // pops in smoothly
      ttl: spec.ttl || Infinity,
      maxTtl: spec.ttl || Infinity,
    };
    this.shapes.push(shape);
    return shape;
  }

  _emitParticle(x, y, vx, vy, color, size, life, shape = 'square') {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.color = color;
    p.size = size;
    p.life = life;
    p.maxLife = life;
    p.rot = this.rng() * Math.PI * 2;
    p.vrot = (this.rng() - 0.5) * 12;
    p.shape = shape;
  }

  _emitBurst(x, y, color, count = 10, speed = 170) {
    for (let i = 0; i < count; i++) {
      const ang = this.rng() * Math.PI * 2;
      const spd = speed * (0.35 + this.rng() * 0.9);
      this._emitParticle(
        x,
        y,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        color,
        3 + this.rng() * 4.5,
        0.26 + this.rng() * 0.28,
        i % 3 === 0 ? 'tri' : 'square'
      );
    }
  }

  _emitText(x, y, text, color, scale = 1, vy = -54) {
    const t = this.texts[this.textCursor];
    this.textCursor = (this.textCursor + 1) % MAX_TEXTS;
    t.active = true;
    t.x = x + (this.rng() - 0.5) * 12;
    t.y = y;
    t.vy = vy;
    t.text = text;
    t.color = color;
    t.scale = scale;
    t.life = 0.65;
    t.maxLife = 0.65;
  }

  _spawnShardPickup(x, y, value, color = '#22E5FF') {
    const ang = this.rng() * Math.PI * 2;
    const spd = 75 + this.rng() * 90;
    this.pickups.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      value,
      color,
      age: 0,
      radius: value >= 10 ? 7 : 5,
    });
  }

  _creditShard(amount, x, y, silent = false) {
    const val = Math.max(1, Math.round(amount));
    this.shards += val;
    this.lifetimeShards += val;
    this.runShards += val;
    if (!silent) {
      this.events.onShard?.(val);
      this._emitText(x, y - 8, `+${val}`, '#7CF8FF', 0.92, -44);
    }
  }

  _damageShape(shape, rawAmount, opts = {}) {
    if (!shape || shape.hp <= 0) return false;

    if (!this.timerStarted) {
      this.timerStarted = true;
      this.events.onFirstDamage?.();
    }

    let dmg = rawAmount;
    let isCrit = false;
    if (opts.canCrit && this.stats.critChance > 0 && this.rng() < this.stats.critChance) {
      dmg *= this.stats.critMult;
      isCrit = true;
    }

    shape.hp -= dmg;
    shape.hitFlash = 0.12;
    this.events.onHit?.(isCrit);

    if (isCrit) {
      this.shake = Math.min(12, this.shake + 4.5);
      this._emitText(shape.x, shape.y - shape.radius, `${Math.round(dmg)}!`, '#FFE44D', 1.38, -76);
      this._emitBurst(shape.x, shape.y, '#FFE44D', 7, 190);
    } else if (!opts.quietText) {
      this._emitText(shape.x, shape.y - shape.radius * 0.7, `${Math.round(dmg)}`, '#E8F6FF', 0.88, -46);
    }

    if (shape.hp <= 0) {
      this._killShape(shape, opts.source || 'pulse');
      return true;
    }
    return false;
  }

  _killShape(shape, source) {
    this.runKills++;
    this.combo++;
    this.comboTimer = 1.65;

    // Overdrive charge
    if (this.stats.overdriveLevel > 0 && this.overdriveTimer <= 0) {
      this.overdriveCharge++;
      if (this.overdriveCharge >= this.stats.overdriveKills) {
        this.overdriveCharge = 0;
        this.overdriveTimer = this.stats.overdriveDuration;
        this.shake = Math.min(14, this.shake + 8);
        this._emitText(this.width * 0.5, this.height * 0.32, 'OVERDRIVE ×2!', '#FFD700', 1.6, -34);
        this.events.onOverdrive?.();
      }
    }

    this.events.onBreak?.(this.combo, shape.type);
    this._emitBurst(
      shape.x,
      shape.y,
      shape.color,
      shape.type === 'prism' ? 28 : shape.type === 'hex' ? 18 : 11,
      shape.type === 'prism' ? 280 : 185
    );
    this.shake = Math.min(12, this.shake + (shape.type === 'prism' ? 8 : shape.type === 'hex' ? 3.5 : 1.5));

    // Calculate shard drop value
    let totalDrop = shape.drop * this.stats.shardValueMult;
    if (shape.type === 'prism' && this.stats.goldenLevel > 1) {
      totalDrop *= 1 + (this.stats.goldenLevel - 1) * 0.3;
    }
    const roundedDrop = Math.max(1, Math.round(totalDrop));
    const chunks = shape.type === 'prism' ? 7 : shape.type === 'hex' ? 3 : 1;
    const perChunk = Math.max(1, Math.floor(roundedDrop / chunks));
    let rem = roundedDrop - perChunk * chunks;
    for (let i = 0; i < chunks; i++) {
      const val = perChunk + (rem > 0 ? 1 : 0);
      if (rem > 0) rem--;
      this._spawnShardPickup(shape.x, shape.y, val, shape.color);
    }

    // Special target mechanics
    if (shape.type === 'splitter') {
      for (let i = 0; i < 3; i++) {
        const ang = (Math.PI * 2 * i) / 3 + this.rng() * 0.4;
        const dist = 16;
        this._spawnShape(
          'mini',
          shape.x + Math.cos(ang) * dist,
          shape.y + Math.sin(ang) * dist,
          Math.cos(ang) * 95,
          Math.sin(ang) * 95
        );
      }
    } else if (shape.type === 'prism') {
      const bonus = SHAPE_SPECS.prism.timeBonus;
      this.timeLeft = Math.min(this.maxTime + 15, this.timeLeft + bonus);
      this._emitText(shape.x, shape.y - 26, `+${bonus}s TIME!`, '#FFD700', 1.4, -65);
    }

    // Chain Arc (A4) on kill (avoid infinite recursion by checking source !== 'arc')
    if (this.stats.chainTargets > 0 && source !== 'arc') {
      this._triggerChainArc(shape);
    }
  }

  _triggerChainArc(originShape) {
    const candidates = this.shapes
      .filter((s) => s.id !== originShape.id && s.hp > 0)
      .map((s) => ({
        shape: s,
        distSq: (s.x - originShape.x) ** 2 + (s.y - originShape.y) ** 2,
      }))
      .filter((c) => c.distSq <= 250 * 250)
      .sort((a, b) => a.distSq - b.distSq)
      .slice(0, this.stats.chainTargets);

    if (candidates.length > 0) {
      this.events.onArc?.();
      for (const c of candidates) {
        this.arcs.push({
          x1: originShape.x,
          y1: originShape.y,
          x2: c.shape.x,
          y2: c.shape.y,
          life: 0.22,
          maxLife: 0.22,
        });
        this._damageShape(c.shape, this.stats.chainDamage, {
          canCrit: true,
          source: 'arc',
        });
      }
    }
  }

  step(rawDt) {
    const dt = Math.min(0.05, Math.max(0, rawDt));
    this.elapsed += dt;

    if (this.phase === 'tree') return;
    if (this.phase === 'overtime_prompt') {
      // Visual slow-mo linger while prompt is up (2.2s auto-dismiss handled in main.js)
      return;
    }

    const odMult = this.overdriveTimer > 0 ? 2.0 : 1.0;
    if (this.overdriveTimer > 0) {
      this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    this.shake = Math.max(0, this.shake - dt * 28);

    // Countdown (only after first damage!)
    if (this.timerStarted) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        // Check if eligible for lightweight +15s OVERDRIVE prompt (every 3 runs when overdrive was active or runCount >= 2)
        if (
          !this.overtimeUsedThisRun &&
          this.runCount >= 2 &&
          this.runCount % 3 === 2 &&
          this.overdriveTimer > 0
        ) {
          this.phase = 'overtime_prompt';
          this.events.onOvertimeOffer?.();
          return;
        }
        this.endRun(false);
        return;
      }
    }

    // 1. Spawn shapes (only replenish after timer starts, or keep arena lively)
    if (this.timerStarted) {
      this.spawnCooldown -= dt;
      const nonMiniCount = this.shapes.filter((s) => s.type !== 'mini').length;
      if (this.spawnCooldown <= 0 && nonMiniCount < this.stats.maxShapes) {
        this._spawnShape(this._pickSpawnType(false));
        this.spawnCooldown = this.stats.spawnInterval;
      }

      // Golden Prism timed spawns when E4 unlocked
      if (this.stats.goldenLevel > 0) {
        this.goldenCooldown -= dt;
        const hasPrism = this.shapes.some((s) => s.type === 'prism');
        if (this.goldenCooldown <= 0 && !hasPrism) {
          this._spawnShape('prism');
          this.goldenCooldown = Math.max(7.5, 16 - this.stats.goldenLevel * 2.8);
          this._emitText(this.width * 0.5, 108, '✦ GOLDEN PRISM! ✦', '#FFD700', 1.25, -20);
        }
      }
    }

    // 2. Update shapes movement & TTL
    for (let i = this.shapes.length - 1; i >= 0; i--) {
      const s = this.shapes[i];
      if (s.hp <= 0) {
        this.shapes.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.rotSpeed * dt;
      s.hitFlash = Math.max(0, s.hitFlash - dt);
      if (s.scalePop < 1) s.scalePop = Math.min(1, s.scalePop + dt * 5.2);

      // Gentle arena bounce
      const topPad = 76 + s.radius;
      const sidePad = 14 + s.radius;
      if (s.x < sidePad) {
        s.x = sidePad;
        s.vx = Math.abs(s.vx);
      } else if (s.x > this.width - sidePad) {
        s.x = this.width - sidePad;
        s.vx = -Math.abs(s.vx);
      }
      if (s.y < topPad) {
        s.y = topPad;
        s.vy = Math.abs(s.vy);
      } else if (s.y > this.height - sidePad) {
        s.y = this.height - sidePad;
        s.vy = -Math.abs(s.vy);
      }

      // Golden prism escape timer
      if (Number.isFinite(s.ttl)) {
        s.ttl -= dt;
        if (s.ttl <= 0) {
          this._emitBurst(s.x, s.y, '#FFD700', 8, 90);
          this.shapes.splice(i, 1);
        }
      }
    }

    // 3. Cursor Pulse Ring attack
    const holdBoost = this.cursor.down ? 1.12 : 1.0;
    this.pulseCooldown -= dt * odMult * holdBoost;
    if (this.cursor.active && this.pulseCooldown <= 0) {
      const r = this.stats.pulseRadius;
      let hitAny = false;
      const snapshot = this.shapes.slice();
      for (const s of snapshot) {
        if (s.hp <= 0) continue;
        const dx = s.x - this.cursor.x;
        const dy = s.y - this.cursor.y;
        const lim = r + s.radius;
        if (dx * dx + dy * dy <= lim * lim) {
          hitAny = true;
          this._damageShape(s, this.stats.pulseDamage, {
            canCrit: true,
            source: 'pulse',
          });
        }
      }
      if (hitAny) {
        this.pulseCooldown = 1 / this.stats.pulseTickRate;
        this.events.onPulseTick?.(this.overdriveTimer > 0);
        this.pulseRings.push({
          x: this.cursor.x,
          y: this.cursor.y,
          r: r * 0.35,
          maxR: r * 1.12,
          life: 0.22,
          maxLife: 0.22,
          overdrive: this.overdriveTimer > 0,
        });
      } else {
        this.pulseCooldown = 0.04;
      }
    }

    // 4. Auto Orbs physics & collisions (active as soon as run starts or timer starts)
    if (this.timerStarted || this.orbs.length > 0) {
      const orbStepMult = this.timerStarted ? odMult : 0.35;
      for (const orb of this.orbs) {
        // Decay per-shape hit grace so piercing orbs don't hit the exact same shape 60x/sec
        for (const [sid, t] of orb.hitGrace.entries()) {
          if (t - dt <= 0) orb.hitGrace.delete(sid);
          else orb.hitGrace.set(sid, t - dt);
        }

        const speedScale = (this.stats.orbSpeed * orbStepMult) / Math.hypot(orb.vx || 1, orb.vy || 1);
        orb.vx *= speedScale;
        orb.vy *= speedScale;

        orb.x += orb.vx * dt;
        orb.y += orb.vy * dt;

        // Trail
        orb.trail.push({ x: orb.x, y: orb.y });
        while (orb.trail.length > this.stats.orbTrailLen) orb.trail.shift();

        // Wall bounces
        const minY = 76 + orb.radius;
        const pad = 10 + orb.radius;
        if (orb.x < pad) {
          orb.x = pad;
          orb.vx = Math.abs(orb.vx);
        } else if (orb.x > this.width - pad) {
          orb.x = this.width - pad;
          orb.vx = -Math.abs(orb.vx);
        }
        if (orb.y < minY) {
          orb.y = minY;
          orb.vy = Math.abs(orb.vy);
        } else if (orb.y > this.height - pad) {
          orb.y = this.height - pad;
          orb.vy = -Math.abs(orb.vy);
        }

        // Only deal orb damage once player has touched the arena (timerStarted) so Run 2+ still respects 0s pause until move
        if (!this.timerStarted) continue;

        const snapshot = this.shapes.slice();
        for (const s of snapshot) {
          if (s.hp <= 0 || orb.hitGrace.has(s.id)) continue;
          const dx = orb.x - s.x;
          const dy = orb.y - s.y;
          const lim = orb.radius + s.radius;
          if (dx * dx + dy * dy <= lim * lim) {
            const willPierce = this.stats.pierceLevel > 0 && s.hp <= this.stats.orbDamage * 1.15;
            orb.hitGrace.set(s.id, 0.14);

            this._damageShape(s, this.stats.orbDamage, {
              canCrit: true,
              source: 'orb',
            });

            // Shockwave AOE if Piercing Orbs (B3) unlocked
            if (this.stats.pierceLevel > 0) {
              const swR = this.stats.shockwaveRadius;
              this.shockwaves.push({
                x: orb.x,
                y: orb.y,
                r: 10,
                maxR: swR,
                life: 0.24,
                maxLife: 0.24,
                color: '#FF9F1C',
              });
              const splashDmg = this.stats.orbDamage * (0.45 + this.stats.pierceLevel * 0.15);
              for (const other of this.shapes.slice()) {
                if (other.id === s.id || other.hp <= 0) continue;
                const ox = other.x - orb.x;
                const oy = other.y - orb.y;
                if (ox * ox + oy * oy <= (swR + other.radius) ** 2) {
                  this._damageShape(other, splashDmg, {
                    canCrit: false,
                    quietText: true,
                    source: 'orb_aoe',
                  });
                }
              }
            }

            if (!willPierce) {
              // Elastic reflection away from shape center
              const dist = Math.hypot(dx, dy) || 1;
              const nx = dx / dist;
              const ny = dy / dist;
              const dot = orb.vx * nx + orb.vy * ny;
              if (dot < 0) {
                orb.vx -= 2 * dot * nx;
                orb.vy -= 2 * dot * ny;
              }
              orb.x = s.x + nx * (lim + 2);
              orb.y = s.y + ny * (lim + 2);
              break;
            }
          }
        }
      }
    }

    // 5. Laser Turrets (B4) — lock onto highest HP targets
    for (const turret of this.lasers) {
      if (!this.timerStarted || this.shapes.length === 0) {
        turret.beamTo = null;
        turret.angle += dt * 0.8;
        continue;
      }
      // Pick highest HP target (prioritizing prism > hex > highest hp)
      let best = null;
      let bestScore = -1;
      for (const s of this.shapes) {
        if (s.hp <= 0) continue;
        const prio = s.type === 'prism' ? 400 : s.type === 'hex' ? 120 : 0;
        const dist = Math.hypot(s.x - turret.x, s.y - turret.y);
        const score = prio + s.hp - dist * 0.08;
        if (score > bestScore) {
          bestScore = score;
          best = s;
        }
      }
      if (!best) {
        turret.beamTo = null;
        continue;
      }
      turret.angle = Math.atan2(best.y - turret.y, best.x - turret.x);
      turret.beamTo = { x: best.x, y: best.y, color: best.color };
      turret.tickAcc += dt * odMult;
      const laserTick = 0.14;
      if (turret.tickAcc >= laserTick) {
        const dmg = this.stats.laserDps * turret.tickAcc;
        turret.tickAcc = 0;
        this._damageShape(best, dmg, {
          canCrit: true,
          source: 'laser',
        });
        this._emitParticle(
          best.x,
          best.y,
          (this.rng() - 0.5) * 140,
          (this.rng() - 0.5) * 140,
          '#FF9F1C',
          3,
          0.18
        );
      }
    }

    // 6. Magnetizing Shard Pickups
    const magnetPull = this.cursor.down ? 1150 : 760;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.age += dt;
      const dx = this.cursor.x - pk.x;
      const dy = this.cursor.y - pk.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (pk.age > 0.14) {
        const accel = magnetPull + pk.age * 900;
        pk.vx += (dx / dist) * accel * dt;
        pk.vy += (dy / dist) * accel * dt;
        // Speed cap
        const spd = Math.hypot(pk.vx, pk.vy);
        if (spd > 920) {
          pk.vx = (pk.vx / spd) * 920;
          pk.vy = (pk.vy / spd) * 920;
        }
      } else {
        pk.vx *= Math.pow(0.18, dt);
        pk.vy *= Math.pow(0.18, dt);
      }
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;

      if (dist < 26 || pk.age > 2.4) {
        this._creditShard(pk.value, pk.x, pk.y, false);
        this.pickups.splice(i, 1);
      }
    }

    // 7. Update pooled particles, floating texts, arcs, shockwaves, pulse rings
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.15, dt);
      p.vy *= Math.pow(0.15, dt);
      p.rot += p.vrot * dt;
    }

    for (let i = 0; i < MAX_TEXTS; i++) {
      const t = this.texts[i];
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= Math.pow(0.35, dt);
    }

    for (let i = this.arcs.length - 1; i >= 0; i--) {
      this.arcs[i].life -= dt;
      if (this.arcs[i].life <= 0) this.arcs.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      sw.r = sw.maxR * (1 - Math.max(0, sw.life / sw.maxLife));
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }

    for (let i = this.pulseRings.length - 1; i >= 0; i--) {
      const pr = this.pulseRings[i];
      pr.life -= dt;
      pr.r = pr.maxR * (0.35 + 0.65 * (1 - Math.max(0, pr.life / pr.maxLife)));
      if (pr.life <= 0) this.pulseRings.splice(i, 1);
    }

    // Remove dead shapes that may have been killed mid-frame
    for (let i = this.shapes.length - 1; i >= 0; i--) {
      if (this.shapes[i].hp <= 0) this.shapes.splice(i, 1);
    }
  }
}
