// v2 Pure simulation engine for SHARD PULSE
// - Full object pooling (particles, floating texts, shard pickups, chain arcs, shockwaves, pulse rings)
// - Hard active shape cap (54) & per-frame Chain Arc budget (10) for locked 60fps
// - Forced shard magnet failsafe (direct lerp lock-on at 1.05s, guaranteed credit at 1.45s)
// - Strict viewport boundary clamping & NaN/stall velocity guards
// - 0-5s onboarding state machine + Chill Mode + Schema v2 safe save/migration

import {
  FREE_CLAIM_LIMITS,
  convertCost2X,
  convertCostOvertime,
  countLevelsBought,
  countNodesUnlocked,
} from './rewards.js';
import {
  SKILL_MAP,
  computeStats,
  createInitialLevels,
  getAffordableNodes,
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
    speed: 56,
    ttl: 10.0,
    timeBonus: 3.0,
  },
};

/** Lifetime-shard audit mark from the v2 sim. Not a clear gate. Clear is 63/63 only. */
export const DEMO_SHARD_GOAL = 10000;
export const MAX_SHAPES_HARD = 54;
export const MAX_ARCS_PER_FRAME = 10;
export const MAX_PARTICLES = 280;
export const MAX_TEXTS = 72;
export const MAX_PICKUPS = 140;
export const MAX_ARCS = 36;
export const MAX_SHOCKWAVES = 28;
export const MAX_PULSE_RINGS = 20;

const SAFE_TOP = 80;
const SAFE_SIDE = 18;
const SAFE_BOTTOM = 20;

export class ShardPulseSim {
  constructor(opts = {}) {
    this.width = Math.max(320, opts.width || 960);
    this.height = Math.max(320, opts.height || 640);
    this.rng = opts.rng || Math.random;
    this.events = opts.events || {};

    // Persistent meta progression
    this.shards = 0;
    this.lifetimeShards = 0;
    this.levels = createInitialLevels();
    this.runCount = 0;
    this.bestRunShards = 0;
    this.recentRuns = [];
    this.clearShown = false;
    this.endlessMode = false;
    this.trialClaimed = false;
    this.freeClaims = { double: 0, overtime: 0, laser: 0 };
    this.preRunBank = 0;
    this.laserSkippedFor = 0;

    // Persistent comfort & performance settings
    this.settings = {
      hideNumbers: false,
      reducedFx: false,
      chillMode: false,
      muted: false,
    };

    // Optional demo trial unit for next run
    this.trialLaserRuns = 0;

    // Active run state
    this.phase = 'arena'; // 'arena' | 'tree' | 'overtime_prompt'
    this._pauseReasons = new Set();
    this.paused = false;
    this.inRunTreeOpen = false;
    this.onboarding = 'wait_move'; // 'wait_move' | 'first_hit' | 'done'
    this.guideShapeId = null;
    this.timerStarted = false;
    this.timerFlash = 0;
    this.timeLeft = 30;
    this.maxTime = 30;
    this.runShards = 0;
    this.runKills = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.overdriveCharge = 0;
    this.overdriveTimer = 0;
    this.overtimeUsedThisRun = false;
    this.settlementSeq = 0;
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

    // Pre-allocated GC-free object pools
    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({ active: false }));
    this.particleCursor = 0;
    this.texts = Array.from({ length: MAX_TEXTS }, () => ({ active: false }));
    this.textCursor = 0;
    this.pickups = Array.from({ length: MAX_PICKUPS }, () => ({ active: false }));
    this.arcs = Array.from({ length: MAX_ARCS }, () => ({ active: false }));
    this.arcCursor = 0;
    this.shockwaves = Array.from({ length: MAX_SHOCKWAVES }, () => ({ active: false }));
    this.shockwaveCursor = 0;
    this.pulseRings = Array.from({ length: MAX_PULSE_RINGS }, () => ({ active: false }));
    this.pulseRingCursor = 0;

    // Frame budget & timers
    this.arcsThisFrame = 0;
    this.pulseCooldown = 0;
    this.spawnCooldown = 0;
    this.goldenCooldown = 14;
    this.shake = 0;
    this.elapsed = 0;

    this.stats = computeStats(this.levels, { chillMode: this.settings.chillMode });
    this.startRun(true);
  }

  setSetting(key, value) {
    if (!(key in this.settings)) return;
    this.settings[key] = Boolean(value);
    if (key === 'chillMode') {
      const prevMax = this.stats.runDuration;
      this.stats = computeStats(this.levels, {
        trialLaserCount: this.lasers.length > (this.levels.B4 || 0) ? 2 : 0,
        chillMode: this.settings.chillMode,
      });
      if (!this.timerStarted && this.phase === 'arena') {
        this.timeLeft = this.stats.runDuration;
        this.maxTime = this.stats.runDuration;
      } else if (this.phase === 'arena' && this.stats.runDuration > prevMax) {
        this.timeLeft += this.stats.runDuration - prevMax;
        this.maxTime = Math.max(this.maxTime, this.stats.runDuration);
      }
    }
    this.events.onSettingsChange?.({ ...this.settings });
  }

  setPauseReason(reason, active) {
    if (this.phase !== 'arena') {
      this._pauseReasons.clear();
      this.paused = false;
      return false;
    }
    if (active) {
      this._pauseReasons.add(reason);
    } else {
      this._pauseReasons.delete(reason);
    }
    this.paused = this._pauseReasons.size > 0;
    return this.paused;
  }

  isPausedBy(reason) {
    return this._pauseReasons.has(reason);
  }

  setPaused(paused, reason = 'manual') {
    this.setPauseReason(reason, Boolean(paused));
  }

  openInRunSkillTree() {
    if (this.phase !== 'arena') return false;
    this.inRunTreeOpen = true;
    this.setPauseReason('tree', true);
    return true;
  }

  closeInRunSkillTree() {
    if (!this.inRunTreeOpen) return false;
    this.inRunTreeOpen = false;
    this.setPauseReason('tree', false);
    return true;
  }

  hasRealPlay() {
    if (this.timerStarted || this.runShards > 0 || this.runKills > 0) return true;
    for (let i = 0; i < MAX_PICKUPS; i++) {
      if (this.pickups[i].active) return true;
    }
    return false;
  }

  getAffordableCount() {
    return getAffordableNodes(this.levels, this.shards).length;
  }

  resize(width, height) {
    this.width = Math.max(320, Math.floor(width));
    this.height = Math.max(320, Math.floor(height));
    if (!this.cursor.active) {
      this.cursor.x = this.width * 0.5;
      this.cursor.y = this.height * 0.5;
    } else {
      this.cursor.x = this._clamp(this.cursor.x, 0, this.width);
      this.cursor.y = this._clamp(this.cursor.y, 0, this.height);
    }
    this._clampAllEntities();
    this._layoutLasers();
  }

  _clamp(v, min, max) {
    if (!Number.isFinite(v)) return min;
    return Math.max(min, Math.min(max, v));
  }

  _clampAllEntities() {
    for (const s of this.shapes) {
      s.x = this._clamp(s.x, SAFE_SIDE + s.radius, this.width - SAFE_SIDE - s.radius);
      s.y = this._clamp(s.y, SAFE_TOP + s.radius, this.height - SAFE_BOTTOM - s.radius);
    }
    for (const orb of this.orbs) {
      orb.x = this._clamp(orb.x, SAFE_SIDE + orb.radius, this.width - SAFE_SIDE - orb.radius);
      orb.y = this._clamp(orb.y, SAFE_TOP + orb.radius, this.height - SAFE_BOTTOM - orb.radius);
    }
    for (const pk of this.pickups) {
      if (!pk.active) continue;
      pk.x = this._clamp(pk.x, SAFE_SIDE, this.width - SAFE_SIDE);
      pk.y = this._clamp(pk.y, SAFE_TOP, this.height - SAFE_BOTTOM);
    }
  }

  exportSave() {
    return {
      v: 2,
      shards: Math.floor(this.shards),
      lifetimeShards: Math.floor(this.lifetimeShards),
      levels: { ...this.levels },
      runCount: this.runCount,
      bestRunShards: this.bestRunShards,
      recentRuns: this.recentRuns.slice(-8),
      demoCompleteShown: this.clearShown,
      clearShown: this.clearShown,
      endlessMode: this.endlessMode,
      trialClaimed: this.trialClaimed,
      trialLaserRuns: this.trialLaserRuns,
      freeClaims: { ...this.freeClaims },
      settings: { ...this.settings },
    };
  }

  importSave(data) {
    if (!data || typeof data !== 'object') return false;
    const safeInt = (val, fallback = 0) => {
      const n = Number(val);
      return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
    };

    this.shards = safeInt(data.shards, 0);
    this.lifetimeShards = Math.max(this.shards, safeInt(data.lifetimeShards, this.shards));
    const fresh = createInitialLevels();
    if (data.levels && typeof data.levels === 'object') {
      for (const k of Object.keys(fresh)) {
        const cap = SKILL_MAP[k]?.maxLevel || 5;
        fresh[k] = Math.min(cap, safeInt(data.levels[k], 0));
      }
    }
    this.levels = fresh;
    this.runCount = safeInt(data.runCount, 0);
    this.bestRunShards = safeInt(data.bestRunShards, 0);
    this.recentRuns = Array.isArray(data.recentRuns)
      ? data.recentRuns.map((x) => safeInt(x, 0)).slice(-8)
      : [];
    const treeFull = isAllMaxed(fresh);
    if (typeof data.clearShown === 'boolean') {
      this.clearShown = data.clearShown;
    } else {
      this.clearShown = Boolean(data.demoCompleteShown) && treeFull;
    }
    this.endlessMode = Boolean(data.endlessMode) || this.clearShown;
    this.trialClaimed = Boolean(data.trialClaimed);
    this.trialLaserRuns = safeInt(data.trialLaserRuns, 0);
    if (this.trialLaserRuns > 0) this.trialClaimed = true;
    const claims = data.freeClaims && typeof data.freeClaims === 'object' ? data.freeClaims : {};
    this.freeClaims = {
      double: safeInt(claims.double, 0),
      overtime: safeInt(claims.overtime, 0),
      laser: safeInt(claims.laser, 0),
    };

    // Schema v2 settings with safe v1 fallback
    if (data.settings && typeof data.settings === 'object') {
      this.settings.hideNumbers = Boolean(data.settings.hideNumbers);
      this.settings.reducedFx = Boolean(data.settings.reducedFx);
      this.settings.chillMode = Boolean(data.settings.chillMode);
      this.settings.muted = Boolean(data.settings.muted);
    }

    this.lastRunDoubled = false;
    this.lastRunSummary = null;
    this.laserSkippedFor = 0;
    this.stats = computeStats(this.levels, { chillMode: this.settings.chillMode });
    this.startRun(this.runCount === 0);
    if (treeFull) this.endlessMode = true;
    this.checkCoreClear();
    return true;
  }

  resetSave() {
    this.shards = 0;
    this.lifetimeShards = 0;
    this.levels = createInitialLevels();
    this.runCount = 0;
    this.bestRunShards = 0;
    this.recentRuns = [];
    this.clearShown = false;
    this.endlessMode = false;
    this.trialClaimed = false;
    this.trialLaserRuns = 0;
    this.freeClaims = { double: 0, overtime: 0, laser: 0 };
    this.preRunBank = 0;
    this.laserSkippedFor = 0;
    this.settlementSeq = 0;
    this.lastRunDoubled = false;
    this.lastRunSummary = null;
    this.stats = computeStats(this.levels, { chillMode: this.settings.chillMode });
    this.startRun(true);
  }

  buySkill(id) {
    if (this.inRunTreeOpen) return false;
    if (this.purchasesBlocked()) return false;
    const lv = this.levels[id] || 0;
    if (!isSkillUnlocked(id, this.levels)) return false;
    const cost = getSkillCost(id, lv);
    if (!Number.isFinite(cost) || this.shards < cost) return false;
    this.shards -= cost;
    this._notePacketSpend(cost);
    this.levels[id] = lv + 1;
    this.stats = computeStats(this.levels, {
      trialLaserCount: this.trialLaserRuns > 0 ? 2 : 0,
      chillMode: this.settings.chillMode,
    });
    this.events.onUpgrade?.(id, lv + 1);
    this.checkCoreClear();
    return true;
  }

  purchasesBlocked() {
    return this.canOfferDoubleRun();
  }

  _notePacketSpend(cost) {
    const summary = this.lastRunSummary;
    if (!summary || summary.doubleClaimed || summary.doubleResolved) return;
    const room = summary.packetRemaining ?? summary.baseShards ?? 0;
    const take = Math.min(Math.floor(cost), room);
    summary.packetRemaining = room - take;
  }

  _debitPreRun(cost) {
    const c = Math.floor(cost);
    if (!Number.isFinite(c) || c <= 0) return false;
    if (this.preRunBank < c || this.shards < c) return false;
    this.preRunBank -= c;
    this.shards -= c;
    return true;
  }

  _refundPreRun(cost) {
    const c = Math.floor(cost);
    if (!Number.isFinite(c) || c <= 0) return;
    this.preRunBank += c;
    this.shards += c;
  }

  _doubleScoreEligible(summary) {
    const snapshot = summary.baseShards;
    if (!Number.isFinite(snapshot) || snapshot <= 0) return false;
    const avg =
      this.recentRuns.length > 1
        ? this.recentRuns.slice(0, -1).reduce((a, b) => a + b, 0) / (this.recentRuns.length - 1)
        : 0;
    return summary.isNewBest || (avg > 0 && snapshot >= avg * 1.5);
  }

  canOfferDoubleRun() {
    if (this.phase !== 'tree' || this.inRunTreeOpen) return false;
    const summary = this.lastRunSummary;
    if (!summary || summary.doubleClaimed || summary.doubleResolved || this.lastRunDoubled) return false;
    if ((summary.packetRemaining ?? summary.baseShards ?? 0) <= 0) return false;
    return this._doubleScoreEligible(summary);
  }

  getDoubleRunPayout() {
    if (!this.canOfferDoubleRun()) return 0;
    return this.lastRunSummary.packetRemaining ?? this.lastRunSummary.baseShards;
  }

  applyDoubleRun() {
    if (this.phase !== 'tree' || this.inRunTreeOpen) return 0;
    const summary = this.lastRunSummary;
    if (!summary || summary.doubleClaimed || summary.doubleResolved || this.lastRunDoubled) return 0;
    const bonus = summary.packetRemaining ?? summary.baseShards;
    if (!Number.isFinite(bonus) || bonus <= 0) return 0;
    this.shards += bonus;
    this.lifetimeShards += bonus;
    summary.shards = (summary.baseShards - bonus) + bonus * 2;
    summary.packetRemaining = 0;
    summary.doubleClaimed = true;
    summary.doubleResolved = true;
    this.lastRunDoubled = true;
    this.checkCoreClear();
    return bonus;
  }

  skipDoubleRun() {
    if (this.phase !== 'tree' || this.inRunTreeOpen) return false;
    const summary = this.lastRunSummary;
    if (!summary || summary.doubleResolved || summary.doubleClaimed) return false;
    summary.doubleResolved = true;
    return true;
  }

  claimDoubleRun() {
    if (!this.canOfferDoubleRun()) return 0;
    if (this.freeClaims.double >= FREE_CLAIM_LIMITS.double) return 0;
    const bonus = this.applyDoubleRun();
    if (bonus > 0) this.freeClaims.double += 1;
    return bonus;
  }

  convertDoubleRun() {
    if (!this.canOfferDoubleRun()) return 0;
    const cost = convertCost2X(this.lastRunSummary.baseShards);
    if (!this._debitPreRun(cost)) return 0;
    const bonus = this.applyDoubleRun();
    if (!bonus) this._refundPreRun(cost);
    return bonus;
  }

  canOfferLaser() {
    if (this.phase !== 'tree' || this.inRunTreeOpen) return false;
    if (this.trialClaimed || this.trialLaserRuns > 0) return false;
    if ((this.levels.B4 || 0) > 0) return false;
    if (!this.lastRunSummary) return false;
    if (this.laserSkippedFor === this.lastRunSummary.settlementId) return false;
    return true;
  }

  claimLaser() {
    if (!this.canOfferLaser()) return false;
    if (this.freeClaims.laser >= FREE_CLAIM_LIMITS.laser) return false;
    this.freeClaims.laser += 1;
    this.trialClaimed = true;
    this.trialLaserRuns = 1;
    return true;
  }

  grantLaserFromAd() {
    if (!this.canOfferLaser()) return false;
    this.trialClaimed = true;
    this.trialLaserRuns = 1;
    return true;
  }

  skipLaser() {
    if (!this.canOfferLaser()) return false;
    this.laserSkippedFor = this.lastRunSummary.settlementId;
    return true;
  }

  claimOvertime() {
    if (this.phase !== 'overtime_prompt') return false;
    if (this.freeClaims.overtime >= FREE_CLAIM_LIMITS.overtime) return false;
    if (!this.grantOvertime(15)) return false;
    this.freeClaims.overtime += 1;
    return true;
  }

  convertOvertime() {
    if (this.phase !== 'overtime_prompt') return false;
    const cost = convertCostOvertime(this.runShards);
    if (!this._debitPreRun(cost)) return false;
    if (!this.grantOvertime(15)) {
      this._refundPreRun(cost);
      return false;
    }
    return true;
  }

  skipOvertime() {
    if (this.phase !== 'overtime_prompt') return false;
    return this.endRun(false);
  }

  grantOvertime(seconds = 15) {
    if (this.phase !== 'overtime_prompt') return false;
    this.phase = 'arena';
    this._pauseReasons.clear();
    this.paused = false;
    this.inRunTreeOpen = false;
    this.overtimeUsedThisRun = true;
    this.timeLeft = seconds;
    this.maxTime = Math.max(this.maxTime, seconds);
    if (this.stats.overdriveLevel > 0) {
      const fx = Math.min(8, this.stats.overdriveDuration || 8);
      this.overdriveTimer = Math.max(this.overdriveTimer, fx);
      this.events.onOverdrive?.();
    }
    return true;
  }

  startRun(isInitialZeroTutorial = false) {
    const trialLasers = this.trialLaserRuns > 0 ? 2 : 0;
    if (this.trialLaserRuns > 0) this.trialLaserRuns--;

    this.stats = computeStats(this.levels, {
      trialLaserCount: trialLasers,
      chillMode: this.settings.chillMode,
    });
    this.preRunBank = Math.floor(this.shards);
    this.phase = 'arena';
    this._pauseReasons.clear();
    this.paused = false;
    this.inRunTreeOpen = false;
    this.timerStarted = false;
    this.timerFlash = 0;
    this.onboarding = isInitialZeroTutorial || this.runCount === 0 ? 'wait_move' : 'done';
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
    this.spawnCooldown = 0.2;
    this.goldenCooldown = this.stats.goldenLevel > 0 ? this.stats.goldenCadence * 0.7 : 999;

    this.shapes = [];
    for (const p of this.particles) p.active = false;
    for (const t of this.texts) t.active = false;
    for (const pk of this.pickups) pk.active = false;
    for (const a of this.arcs) a.active = false;
    for (const sw of this.shockwaves) sw.active = false;
    for (const pr of this.pulseRings) pr.active = false;

    // Spawn initial wave: 12 Cyan Basic Cubes arranged cleanly around the center
    const initialCount = isInitialZeroTutorial ? 12 : Math.min(this.stats.maxShapes, 12 + (this.levels.E2 || 0) * 3);
    const cx = this.width * 0.5;
    const cy = this.height * 0.5;
    const ringR = Math.min(this.width, this.height) * 0.28;
    let closestId = null;
    let closestDist = Infinity;

    for (let i = 0; i < initialCount; i++) {
      const ang = (Math.PI * 2 * i) / initialCount + (this.rng() - 0.5) * 0.22;
      const dist = ringR * (0.62 + this.rng() * 0.45);
      const sx = this._clamp(cx + Math.cos(ang) * dist, 52, this.width - 52);
      const sy = this._clamp(cy + Math.sin(ang) * dist, 96, this.height - 52);
      const type = isInitialZeroTutorial ? 'cube' : this._pickSpawnType(true);
      const sh = this._spawnShape(type, sx, sy);
      if (sh) {
        const d = Math.hypot(sh.x - cx, sh.y - cy);
        if (d < closestDist) {
          closestDist = d;
          closestId = sh.id;
        }
      }
    }
    this.guideShapeId = closestId;

    // Spawn Auto Orbs
    this.orbs = [];
    for (let i = 0; i < this.stats.orbCount; i++) {
      const ang = (Math.PI * 2 * i) / Math.max(1, this.stats.orbCount) + 0.55;
      this.orbs.push({
        x: this._clamp(cx + Math.cos(ang) * 44, SAFE_SIDE + 12, this.width - SAFE_SIDE - 12),
        y: this._clamp(cy + Math.sin(ang) * 44, SAFE_TOP + 12, this.height - SAFE_BOTTOM - 12),
        vx: Math.cos(ang) * this.stats.orbSpeed,
        vy: Math.sin(ang) * this.stats.orbSpeed,
        radius: 9,
        trail: [],
        hitGrace: new Map(),
      });
    }

    // Spawn Laser Turrets with focus-ramp tracking
    this.lasers = [];
    for (let i = 0; i < this.stats.laserCount; i++) {
      this.lasers.push({
        x: cx,
        y: cy,
        angle: -Math.PI / 2,
        targetId: null,
        lockTime: 0,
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
    this.cursor.x = this._clamp(x, 0, this.width);
    this.cursor.y = this._clamp(y, 0, this.height);
    this.cursor.active = active;
  }

  setCursorDown(down) {
    this.cursor.down = !!down;
  }

  endRun(early = false) {
    if (this.phase !== 'arena' && this.phase !== 'overtime_prompt') return false;

    // Never record or settle a run that has no real play (e.g., intro/tutorial abort)
    if (!this.hasRealPlay()) {
      this.inRunTreeOpen = false;
      this._pauseReasons.delete('tree');
      this.paused = this._pauseReasons.size > 0;
      return false;
    }

    this._pauseReasons.clear();
    this.paused = false;
    this.inRunTreeOpen = false;

    // Auto-collect every active shard pickup so zero shards are ever lost
    for (let i = 0; i < MAX_PICKUPS; i++) {
      const pk = this.pickups[i];
      if (!pk.active) continue;
      this._creditShard(pk.value, pk.x, pk.y, true);
      pk.active = false;
    }

    this.runCount++;
    const settledShards = Math.floor(this.runShards);
    const isNewBest = settledShards > this.bestRunShards && settledShards > 0;
    if (isNewBest) this.bestRunShards = settledShards;
    this.recentRuns.push(settledShards);
    if (this.recentRuns.length > 8) this.recentRuns.shift();

    this.settlementSeq++;
    this.lastRunDoubled = false;
    this.lastRunSummary = {
      settlementId: this.settlementSeq,
      baseShards: settledShards,
      shards: settledShards,
      packetRemaining: settledShards,
      doubleClaimed: false,
      doubleResolved: false,
      kills: this.runKills,
      isNewBest,
      early,
    };

    this.phase = 'tree';
    this.events.onRoundEnd?.(this.lastRunSummary);
    this.checkCoreClear();
    return true;
  }

  checkCoreClear() {
    if (this.clearShown) return false;
    if (!isAllMaxed(this.levels)) return false;
    this.clearShown = true;
    this.endlessMode = true;
    this.events.onCoreClear?.({
      runCount: this.runCount,
      levelsBought: countLevelsBought(this.levels),
      nodesUnlocked: countNodesUnlocked(this.levels),
    });
    return true;
  }

  _pickSpawnType(initialWave = false) {
    const r = this.rng();
    const hasMeta = (this.levels.C0 || 0) >= 1;
    const splitterProb = this.stats.splitterProb;
    const hexProb = (hasMeta ? 0.22 : initialWave ? 0 : 0.08) + this.stats.eliteHexBonus;

    if (r < splitterProb) return 'splitter';
    if (r < splitterProb + hexProb) return 'hex';
    return 'cube';
  }

  _spawnShape(type, x, y, vxOverride, vyOverride) {
    if (this.shapes.length >= MAX_SHAPES_HARD) return null;
    const spec = SHAPE_SPECS[type];
    const padX = SAFE_SIDE + spec.radius;
    const padTop = SAFE_TOP + spec.radius;
    const padBot = SAFE_BOTTOM + spec.radius;

    const sx =
      x !== undefined
        ? this._clamp(x, padX, this.width - padX)
        : padX + this.rng() * Math.max(40, this.width - padX * 2);
    const sy =
      y !== undefined
        ? this._clamp(y, padTop, this.height - padBot)
        : padTop + this.rng() * Math.max(40, this.height - padTop - padBot);

    const ang = this.rng() * Math.PI * 2;
    const spd = spec.speed * (0.78 + this.rng() * 0.44);
    const maxHp = Math.max(1, Math.round(spec.hp * this.stats.enemyHpMult));
    const ttl = type === 'prism' ? this.stats.prismTtl : Infinity;
    const drop = type === 'mini' ? this.stats.miniDrop : spec.drop;

    const shape = {
      id: this.nextId++,
      type,
      x: sx,
      y: sy,
      vx: vxOverride !== undefined ? vxOverride : Math.cos(ang) * spd,
      vy: vyOverride !== undefined ? vyOverride : Math.sin(ang) * spd,
      radius: spec.radius,
      hp: maxHp,
      maxHp,
      drop,
      color: spec.color,
      glow: spec.glow,
      rot: this.rng() * Math.PI * 2,
      rotSpeed: (this.rng() - 0.5) * (type === 'prism' ? 3.2 : 1.3),
      hitFlash: 0,
      scalePop: 0.25,
      ttl,
      maxTtl: ttl,
    };
    this.shapes.push(shape);
    return shape;
  }

  _emitParticle(x, y, vx, vy, color, size, life, shape = 'square') {
    const cap = this.settings.reducedFx ? 70 : MAX_PARTICLES;
    const p = this.particles[this.particleCursor % cap];
    this.particleCursor = (this.particleCursor + 1) % cap;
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
    p.vrot = (this.rng() - 0.5) * 10;
    p.shape = shape;
  }

  _emitBurst(x, y, color, count = 10, speed = 170) {
    const n = this.settings.reducedFx ? Math.max(2, Math.ceil(count * 0.28)) : count;
    for (let i = 0; i < n; i++) {
      const ang = this.rng() * Math.PI * 2;
      const spd = speed * (0.35 + this.rng() * 0.85);
      this._emitParticle(
        x,
        y,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        color,
        3 + this.rng() * 4.2,
        0.24 + this.rng() * 0.26,
        i % 3 === 0 ? 'tri' : 'square'
      );
    }
  }

  _emitText(x, y, text, color, scale = 1, vy = -54, isDamage = false) {
    if (isDamage && this.settings.hideNumbers) return;
    const t = this.texts[this.textCursor];
    this.textCursor = (this.textCursor + 1) % MAX_TEXTS;
    t.active = true;
    t.x = this._clamp(x + (this.rng() - 0.5) * 12, 24, this.width - 24);
    t.y = this._clamp(y, SAFE_TOP, this.height - 20);
    t.vy = vy;
    t.text = text;
    t.color = color;
    t.scale = scale;
    t.life = 0.62;
    t.maxLife = 0.62;
  }

  _emitArc(x1, y1, x2, y2) {
    const a = this.arcs[this.arcCursor];
    this.arcCursor = (this.arcCursor + 1) % MAX_ARCS;
    a.active = true;
    a.x1 = x1;
    a.y1 = y1;
    a.x2 = x2;
    a.y2 = y2;
    a.life = 0.2;
    a.maxLife = 0.2;
  }

  _emitShockwave(x, y, maxR, color = '#FF9F1C') {
    const sw = this.shockwaves[this.shockwaveCursor];
    this.shockwaveCursor = (this.shockwaveCursor + 1) % MAX_SHOCKWAVES;
    sw.active = true;
    sw.x = x;
    sw.y = y;
    sw.r = 10;
    sw.maxR = maxR;
    sw.life = 0.22;
    sw.maxLife = 0.22;
    sw.color = color;
  }

  _emitPulseRing(x, y, maxR, overdrive) {
    const pr = this.pulseRings[this.pulseRingCursor];
    this.pulseRingCursor = (this.pulseRingCursor + 1) % MAX_PULSE_RINGS;
    pr.active = true;
    pr.x = x;
    pr.y = y;
    pr.r = maxR * 0.35;
    pr.maxR = maxR;
    pr.life = 0.2;
    pr.maxLife = 0.2;
    pr.overdrive = overdrive;
  }

  _spawnShardPickup(x, y, value, color = '#22E5FF') {
    // Find free slot in pickup pool
    let slot = null;
    for (let i = 0; i < MAX_PICKUPS; i++) {
      if (!this.pickups[i].active) {
        slot = this.pickups[i];
        break;
      }
    }
    if (!slot) {
      // Pool saturated during late-game explosion: credit immediately so zero shards lost & 60fps stays locked!
      this._creditShard(value, x, y, true);
      return;
    }

    const ang = this.rng() * Math.PI * 2;
    const spd = 72 + this.rng() * 82;
    slot.active = true;
    slot.x = this._clamp(x, SAFE_SIDE, this.width - SAFE_SIDE);
    slot.y = this._clamp(y, SAFE_TOP, this.height - SAFE_BOTTOM);
    slot.vx = Math.cos(ang) * spd;
    slot.vy = Math.sin(ang) * spd;
    slot.value = value;
    slot.color = color;
    slot.age = 0;
    slot.radius = value >= 10 ? 7 : 5;
  }

  _creditShard(amount, x, y, silent = false) {
    const val = Math.max(1, Math.round(amount));
    this.shards += val;
    this.lifetimeShards += val;
    this.runShards += val;
    if (this.onboarding === 'first_hit') {
      this.onboarding = 'done';
    }
    if (!silent) {
      this.events.onShard?.(val, this.combo);
      this._emitText(x, y - 8, `+${val}`, '#7CF8FF', 0.9, -42, false);
    }
  }

  _addShake(amount) {
    if (this.settings.reducedFx) return;
    this.shake = Math.min(11, this.shake + amount);
  }

  _damageShape(shape, rawAmount, opts = {}) {
    if (!shape || shape.hp <= 0) return false;

    if (!this.timerStarted) {
      this.timerStarted = true;
      this.timerFlash = 1.0;
      if (this.onboarding === 'wait_move') this.onboarding = 'first_hit';
      this.events.onFirstDamage?.();
    }

    let dmg = rawAmount;
    let isCrit = false;
    if (opts.canCrit && this.stats.critChance > 0 && this.rng() < this.stats.critChance) {
      dmg *= this.stats.critMult;
      isCrit = true;
    }

    shape.hp -= dmg;
    shape.hitFlash = 0.11;
    this.events.onHit?.(isCrit);

    if (isCrit) {
      this._addShake(4.0);
      this._emitText(shape.x, shape.y - shape.radius, `${Math.round(dmg)}!`, '#FFE44D', 1.36, -74, true);
      this._emitBurst(shape.x, shape.y, '#FFE44D', 6, 180);
    } else if (!opts.quietText) {
      this._emitText(shape.x, shape.y - shape.radius * 0.7, `${Math.round(dmg)}`, '#E8F6FF', 0.86, -44, true);
    }

    if (shape.hp <= 0) {
      this._killShape(shape, opts.source || 'pulse', opts.chainDepth || 0);
      return true;
    }
    return false;
  }

  _killShape(shape, source, chainDepth = 0) {
    this.runKills++;
    this.combo++;
    this.comboTimer = this.stats.comboWindow;

    // Overdrive charge
    if (this.stats.overdriveLevel > 0 && this.overdriveTimer <= 0) {
      this.overdriveCharge++;
      if (this.overdriveCharge >= this.stats.overdriveKills) {
        this.overdriveCharge = 0;
        this.overdriveTimer = this.stats.overdriveDuration;
        this._addShake(7);
        this._emitText(this.width * 0.5, this.height * 0.3, 'OVERDRIVE ×2!', '#FFD700', 1.55, -32, false);
        this.events.onOverdrive?.();
      }
    }

    this.events.onBreak?.(this.combo, shape.type);
    this._emitBurst(
      shape.x,
      shape.y,
      shape.color,
      shape.type === 'prism' ? 24 : shape.type === 'hex' ? 16 : 10,
      shape.type === 'prism' ? 260 : 175
    );
    this._addShake(shape.type === 'prism' ? 7 : shape.type === 'hex' ? 3 : 1.3);

    // Multiplicative shard drop calculation (+50% during Overdrive!)
    let totalDrop = shape.drop * this.stats.shardValueMult;
    if (this.overdriveTimer > 0) totalDrop *= 1.5;
    if (shape.type === 'prism') totalDrop *= this.stats.goldenDropMult;

    const roundedDrop = Math.max(1, Math.round(totalDrop));
    const chunks = shape.type === 'prism' ? 6 : shape.type === 'hex' ? 3 : 1;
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
        const spawned = this._spawnShape(
          'mini',
          shape.x + Math.cos(ang) * 16,
          shape.y + Math.sin(ang) * 16,
          Math.cos(ang) * 95,
          Math.sin(ang) * 95
        );
        if (!spawned) {
          // Shape cap reached: convert overflow mini-tri directly into bonus shards so player never loses value!
          const overflowVal = Math.max(1, Math.round(this.stats.miniDrop * this.stats.shardValueMult));
          this._spawnShardPickup(shape.x, shape.y, overflowVal, '#FF6CB8');
        }
      }
    } else if (shape.type === 'prism') {
      const bonus = this.stats.goldenTimeBonus;
      this.timeLeft = Math.min(this.maxTime + 18, this.timeLeft + bonus);
      this.timerFlash = 1.0;
      this._emitText(shape.x, shape.y - 26, `+${bonus}s TIME!`, '#FFD700', 1.38, -62, false);
    }

    // Chain Arc (A4) with per-frame budget & depth <= 2 (allows thrilling secondary bounce without frame spikes!)
    if (
      this.stats.chainTargets > 0 &&
      chainDepth < 2 &&
      this.arcsThisFrame < MAX_ARCS_PER_FRAME
    ) {
      this._triggerChainArc(shape, chainDepth);
    }
  }

  _triggerChainArc(originShape, chainDepth) {
    const maxJumps = chainDepth === 0 ? this.stats.chainTargets : Math.min(2, this.stats.chainTargets);
    const remainingBudget = MAX_ARCS_PER_FRAME - this.arcsThisFrame;
    const count = Math.min(maxJumps, remainingBudget);
    if (count <= 0) return;

    const candidates = this.shapes
      .filter((s) => s.id !== originShape.id && s.hp > 0)
      .map((s) => ({
        shape: s,
        distSq: (s.x - originShape.x) ** 2 + (s.y - originShape.y) ** 2,
      }))
      .filter((c) => c.distSq <= 270 * 270)
      .sort((a, b) => a.distSq - b.distSq)
      .slice(0, count);

    if (candidates.length > 0) {
      this.events.onArc?.();
      const dmg = this.stats.chainDamage * (chainDepth === 0 ? 1.0 : 0.72);
      for (const c of candidates) {
        this.arcsThisFrame++;
        this._emitArc(originShape.x, originShape.y, c.shape.x, c.shape.y);
        this._damageShape(c.shape, dmg, {
          canCrit: true,
          source: 'arc',
          chainDepth: chainDepth + 1,
        });
      }
    }
  }

  step(rawDt) {
    const dt = Math.min(0.05, Math.max(0, rawDt));
    this.arcsThisFrame = 0;

    if (this.phase !== 'arena' || this.paused) return;

    this.elapsed += dt;
    if (this.timerFlash > 0) this.timerFlash = Math.max(0, this.timerFlash - dt * 2.2);

    const odMult = this.overdriveTimer > 0 ? 2.0 : 1.0;
    if (this.overdriveTimer > 0) {
      this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    this.shake = Math.max(0, this.shake - dt * 28);

    // Countdown (only starts after first hit!)
    if (this.timerStarted) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        if (
          !this.overtimeUsedThisRun &&
          this.runCount >= 2 &&
          this.runCount % 3 === 2
        ) {
          this.phase = 'overtime_prompt';
          this.events.onOvertimeOffer?.();
          return;
        }
        this.endRun(false);
        return;
      }
    }

    // 1. Spawn shapes within hard performance cap
    if (this.timerStarted) {
      this.spawnCooldown -= dt;
      const nonMiniCount = this.shapes.filter((s) => s.type !== 'mini').length;
      if (
        this.spawnCooldown <= 0 &&
        nonMiniCount < this.stats.maxShapes &&
        this.shapes.length < MAX_SHAPES_HARD
      ) {
        this._spawnShape(this._pickSpawnType(false));
        this.spawnCooldown = this.stats.spawnInterval;
      }

      if (this.stats.goldenLevel > 0) {
        this.goldenCooldown -= dt;
        const hasPrism = this.shapes.some((s) => s.type === 'prism');
        if (this.goldenCooldown <= 0 && !hasPrism && this.shapes.length < MAX_SHAPES_HARD) {
          this._spawnShape('prism');
          this.goldenCooldown = this.stats.goldenCadence;
          this._emitText(this.width * 0.5, 112, '✦ GOLDEN PRISM! ✦', '#FFD700', 1.25, -18, false);
        }
      }
    }

    // 2. Update shapes & strict viewport boundary clamping
    for (let i = this.shapes.length - 1; i >= 0; i--) {
      const s = this.shapes[i];
      if (s.hp <= 0) {
        this.shapes.splice(i, 1);
        continue;
      }
      if (!Number.isFinite(s.vx) || !Number.isFinite(s.vy)) {
        s.vx = 20;
        s.vy = 20;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.rotSpeed * dt;
      s.hitFlash = Math.max(0, s.hitFlash - dt);
      if (s.scalePop < 1) s.scalePop = Math.min(1, s.scalePop + dt * 5.2);

      const minX = SAFE_SIDE + s.radius;
      const maxX = this.width - SAFE_SIDE - s.radius;
      const minY = SAFE_TOP + s.radius;
      const maxY = this.height - SAFE_BOTTOM - s.radius;

      if (s.x < minX) {
        s.x = minX;
        s.vx = Math.abs(s.vx);
      } else if (s.x > maxX) {
        s.x = maxX;
        s.vx = -Math.abs(s.vx);
      }
      if (s.y < minY) {
        s.y = minY;
        s.vy = Math.abs(s.vy);
      } else if (s.y > maxY) {
        s.y = maxY;
        s.vy = -Math.abs(s.vy);
      }

      if (Number.isFinite(s.ttl)) {
        s.ttl -= dt;
        if (s.ttl <= 0) {
          this._emitBurst(s.x, s.y, '#FFD700', 8, 90);
          this.shapes.splice(i, 1);
        }
      }
    }

    // 3. Hover-to-Act Cursor Pulse Ring
    const holdBoost = this.cursor.down ? 1.1 : 1.0;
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
        this._emitPulseRing(this.cursor.x, this.cursor.y, r * 1.1, this.overdriveTimer > 0);
      } else {
        this.pulseCooldown = 0.04;
      }
    }

    // 4. Auto Orbs with strict boundary & velocity invariants
    if (this.orbs.length > 0) {
      const orbStepMult = this.timerStarted ? odMult : 0.32;
      const targetSpd = this.stats.orbSpeed * orbStepMult;
      for (const orb of this.orbs) {
        for (const [sid, t] of orb.hitGrace.entries()) {
          if (t - dt <= 0) orb.hitGrace.delete(sid);
          else orb.hitGrace.set(sid, t - dt);
        }

        let curSpd = Math.hypot(orb.vx, orb.vy);
        if (!Number.isFinite(curSpd) || curSpd < 1) {
          orb.vx = targetSpd * 0.7;
          orb.vy = targetSpd * 0.7;
          curSpd = targetSpd;
        }
        orb.vx = (orb.vx / curSpd) * targetSpd;
        orb.vy = (orb.vy / curSpd) * targetSpd;

        orb.x += orb.vx * dt;
        orb.y += orb.vy * dt;

        // Keep velocity never nearly axis-aligned so orb never gets trapped bouncing horizontally
        if (Math.abs(orb.vx) < targetSpd * 0.14) orb.vx = Math.sign(orb.vx || 1) * targetSpd * 0.25;
        if (Math.abs(orb.vy) < targetSpd * 0.14) orb.vy = Math.sign(orb.vy || 1) * targetSpd * 0.25;

        const minX = SAFE_SIDE + orb.radius;
        const maxX = this.width - SAFE_SIDE - orb.radius;
        const minY = SAFE_TOP + orb.radius;
        const maxY = this.height - SAFE_BOTTOM - orb.radius;

        if (orb.x < minX) {
          orb.x = minX;
          orb.vx = Math.abs(orb.vx);
        } else if (orb.x > maxX) {
          orb.x = maxX;
          orb.vx = -Math.abs(orb.vx);
        }
        if (orb.y < minY) {
          orb.y = minY;
          orb.vy = Math.abs(orb.vy);
        } else if (orb.y > maxY) {
          orb.y = maxY;
          orb.vy = -Math.abs(orb.vy);
        }

        const maxTrail = this.settings.reducedFx ? 4 : this.stats.orbTrailLen;
        orb.trail.push({ x: orb.x, y: orb.y });
        while (orb.trail.length > maxTrail) orb.trail.shift();

        if (!this.timerStarted) continue;

        const snapshot = this.shapes.slice();
        for (const s of snapshot) {
          if (s.hp <= 0 || orb.hitGrace.has(s.id)) continue;
          const dx = orb.x - s.x;
          const dy = orb.y - s.y;
          const lim = orb.radius + s.radius;
          if (dx * dx + dy * dy <= lim * lim) {
            const willPierce =
              this.stats.pierceLevel > 0 && s.hp <= this.stats.orbDamage * this.stats.pierceFactor;
            orb.hitGrace.set(s.id, 0.14);

            this._damageShape(s, this.stats.orbDamage, {
              canCrit: true,
              source: 'orb',
            });

            if (this.stats.pierceLevel > 0) {
              const swR = this.stats.shockwaveRadius;
              this._emitShockwave(orb.x, orb.y, swR, '#FF9F1C');
              const splashDmg = this.stats.orbDamage * this.stats.shockwaveRatio;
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
              const dist = Math.hypot(dx, dy) || 1;
              const nx = dx / dist;
              const ny = dy / dist;
              const dot = orb.vx * nx + orb.vy * ny;
              if (dot < 0) {
                orb.vx -= 2 * dot * nx;
                orb.vy -= 2 * dot * ny;
              }
              orb.x = this._clamp(s.x + nx * (lim + 2), minX, maxX);
              orb.y = this._clamp(s.y + ny * (lim + 2), minY, maxY);
              break;
            }
          }
        }
      }
    }

    // 5. Focus-Ramp Laser Turrets (B4)
    for (const turret of this.lasers) {
      if (!this.timerStarted || this.shapes.length === 0) {
        turret.beamTo = null;
        turret.targetId = null;
        turret.lockTime = 0;
        turret.angle += dt * 0.8;
        continue;
      }

      // Stick to existing live high-priority target or pick highest-HP target
      let best = this.shapes.find((s) => s.id === turret.targetId && s.hp > 0) || null;
      if (!best) {
        let bestScore = -1;
        for (const s of this.shapes) {
          if (s.hp <= 0) continue;
          const prio = s.type === 'prism' ? 450 : s.type === 'hex' ? 140 : 0;
          const dist = Math.hypot(s.x - turret.x, s.y - turret.y);
          const score = prio + s.hp - dist * 0.08;
          if (score > bestScore) {
            bestScore = score;
            best = s;
          }
        }
        turret.targetId = best ? best.id : null;
        turret.lockTime = 0;
      }

      if (!best) {
        turret.beamTo = null;
        continue;
      }

      turret.lockTime = Math.min(1.2, turret.lockTime + dt);
      const rampMult = 1.0 + (turret.lockTime / 1.2) * 1.2; // 1.0x -> 2.2x focus ramp
      turret.angle = Math.atan2(best.y - turret.y, best.x - turret.x);
      turret.beamTo = {
        x: best.x,
        y: best.y,
        radius: best.radius,
        ramp: turret.lockTime / 1.2,
      };
      turret.tickAcc += dt * odMult;
      if (turret.tickAcc >= 0.14) {
        const dmg = this.stats.laserDps * rampMult * turret.tickAcc;
        turret.tickAcc = 0;
        this._damageShape(best, dmg, {
          canCrit: true,
          source: 'laser',
        });
        this._emitParticle(
          best.x,
          best.y,
          (this.rng() - 0.5) * 130,
          (this.rng() - 0.5) * 130,
          '#FFD166',
          2.8,
          0.16
        );
      }
    }

    // 6. Pooled Shard Pickups with Forced-Magnet Failsafe (impossible to orbit forever or escape!)
    const magnetPull = this.cursor.down ? 1350 : 940;
    for (let i = 0; i < MAX_PICKUPS; i++) {
      const pk = this.pickups[i];
      if (!pk.active) continue;
      pk.age += dt;

      const tx = this.cursor.x;
      const ty = this.cursor.y;
      const dx = tx - pk.x;
      const dy = ty - pk.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (pk.age >= 1.45 || dist < 28) {
        // Hard timeout failsafe or direct pickup
        this._creditShard(pk.value, pk.x, pk.y, false);
        pk.active = false;
        continue;
      }

      if (pk.age >= 1.05) {
        // Forced direct lerp lock-on: eliminates circular orbiting completely
        const lerpT = Math.min(1, dt * 11.5);
        pk.x += dx * lerpT;
        pk.y += dy * lerpT;
      } else if (pk.age > 0.12) {
        const accel = magnetPull + pk.age * 1150;
        pk.vx += (dx / dist) * accel * dt;
        pk.vy += (dy / dist) * accel * dt;
        // Damp tangential drift so shards curve cleanly into cursor
        pk.vx *= Math.pow(0.45, dt);
        pk.vy *= Math.pow(0.45, dt);
        const spd = Math.hypot(pk.vx, pk.vy);
        if (spd > 1050) {
          pk.vx = (pk.vx / spd) * 1050;
          pk.vy = (pk.vy / spd) * 1050;
        }
        pk.x += pk.vx * dt;
        pk.y += pk.vy * dt;
      } else {
        pk.vx *= Math.pow(0.18, dt);
        pk.vy *= Math.pow(0.18, dt);
        pk.x += pk.vx * dt;
        pk.y += pk.vy * dt;
      }

      pk.x = this._clamp(pk.x, SAFE_SIDE, this.width - SAFE_SIDE);
      pk.y = this._clamp(pk.y, SAFE_TOP, this.height - SAFE_BOTTOM);
    }

    // 7. Update pooled visual effects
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

    for (let i = 0; i < MAX_ARCS; i++) {
      const a = this.arcs[i];
      if (!a.active) continue;
      a.life -= dt;
      if (a.life <= 0) a.active = false;
    }

    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const sw = this.shockwaves[i];
      if (!sw.active) continue;
      sw.life -= dt;
      sw.r = sw.maxR * (1 - Math.max(0, sw.life / sw.maxLife));
      if (sw.life <= 0) sw.active = false;
    }

    for (let i = 0; i < MAX_PULSE_RINGS; i++) {
      const pr = this.pulseRings[i];
      if (!pr.active) continue;
      pr.life -= dt;
      pr.r = pr.maxR * (0.35 + 0.65 * (1 - Math.max(0, pr.life / pr.maxLife)));
      if (pr.life <= 0) pr.active = false;
    }

    for (let i = this.shapes.length - 1; i >= 0; i--) {
      if (this.shapes[i].hp <= 0) this.shapes.splice(i, 1);
    }
  }
}
