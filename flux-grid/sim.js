// Pure grid simulation engine for FLUX GRID (fixed tick logic + 60fps interpolation state)
import { DIRS, MILESTONES, MODULE_LIST, MODULE_MAP, getModuleCost } from './modules.js';

export const BASE_TICK_SEC = 0.6;
export const PULSE_TTL = 12;
export const MAX_AMP_HITS = 2;
export const MAX_SPLIT_DEPTH = 2;
const MAX_ACTIVE_PULSES = 220;

export class FluxGridSim {
  constructor(opts = {}) {
    this.events = opts.events || {};
    this.resetAll();
  }

  resetAll() {
    this.gridSize = 6;
    this.cash = 0;
    this.totalEarned = 0;
    this.tier = 0; // completed milestone count (0..6)
    this.demoCompleteShown = false;
    this.tutorialDone = false;
    this.tutorialCell = { x: 2, y: 2 };

    // Global 2X Overclock boost timer (seconds)
    this.globalOverclockTimer = 0;
    this.expandFlash = 0;

    // Track player-bought counts per module type for exact 100% refund
    this.boughtCounts = {};
    for (const m of MODULE_LIST) this.boughtCounts[m.id] = 0;

    // Grid tiles: Map key "x,y" -> tile object
    this.tiles = new Map();
    // Special floor tiles: Map key "x,y" -> { kind: 'turbo' | 'locked_gold', mult: 1.5 }
    this.floorBuffs = new Map();

    // Active pulses moving between ticks
    this.nextPulseId = 1;
    this.pulses = [];
    this.popups = [];
    this.sparks = [];
    this.pulseEvents = [];

    // Tick timing
    this.tickTimer = 0;
    this.tickCount = 0;
    this.elapsed = 0;

    // Rolling $/sec tracking (bucketed per 0.5s over last 5s)
    this.incomeEvents = []; // { t, amount }
    this.incomeRate = 0;
    this.peakRate = 0;
    this.rateHistory = Array(40).fill(0);
    this.rateSampleAcc = 0;
    this.recentLeaks = 0;
    this.leakDecayAcc = 0;

    // 0-second first screen setup: Core at (3,2), pre-placed Generator at (1,2) facing right
    this.tiles.set('3,2', { type: 'core', dir: 0, fixed: true, pulseFlash: 0 });
    this.tiles.set('1,2', {
      type: 'generator',
      dir: 0,
      fixed: false,
      isFree: true,
      charge: 0.5,
      pulseFlash: 0,
    });
  }

  key(x, y) {
    return `${x},${y}`;
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.gridSize && y < this.gridSize;
  }

  getTile(x, y) {
    return this.tiles.get(this.key(x, y)) || null;
  }

  getFloorBuff(x, y) {
    return this.floorBuffs.get(this.key(x, y)) || null;
  }

  isModuleUnlocked(type) {
    const spec = MODULE_MAP[type];
    if (!spec) return false;
    return this.tier >= spec.unlockTier;
  }

  getNextCost(type) {
    if (!this.tutorialDone && type === 'belt') return 0;
    return getModuleCost(type, this.boughtCounts[type] || 0);
  }

  getTickInterval() {
    let interval = BASE_TICK_SEC;
    if (this.tier >= 4) interval /= 1.2; // Tier 4: +20% global tick speed
    if (this.globalOverclockTimer > 0) interval *= 0.5; // 2X OVERCLOCK
    return interval;
  }

  getTickProgress() {
    return Math.min(1, this.tickTimer / this.getTickInterval());
  }

  isCellOverclocked(x, y) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const t = this.getTile(x + dx, y + dy);
        if (t && t.type === 'overclocker') return true;
      }
    }
    return false;
  }

  countAdjacentResonators(x, y) {
    let count = 0;
    for (const d of DIRS) {
      const t = this.getTile(x + d.dx, y + d.dy);
      if (t && t.type === 'resonator') count++;
    }
    return count;
  }

  getTileFloorMult(x, y) {
    const fb = this.getFloorBuff(x, y);
    return fb && fb.kind === 'turbo' ? fb.mult : 1;
  }

  placeModule(x, y, type, dir = 0) {
    if (!this.inBounds(x, y)) return { ok: false, reason: 'bounds' };
    if (!this.isModuleUnlocked(type)) return { ok: false, reason: 'locked' };
    if (this.getTile(x, y)) return { ok: false, reason: 'occupied' };

    const isTutorialPlacement =
      !this.tutorialDone &&
      type === 'belt' &&
      x === this.tutorialCell.x &&
      y === this.tutorialCell.y;

    const isFree = !this.tutorialDone && type === 'belt';
    const cost = isFree ? 0 : getModuleCost(type, this.boughtCounts[type] || 0);
    if (this.cash < cost) return { ok: false, reason: 'funds' };

    this.cash -= cost;
    if (!isFree) {
      this.boughtCounts[type] = (this.boughtCounts[type] || 0) + 1;
    }

    const tile = {
      type,
      dir: ((dir % 4) + 4) % 4,
      fixed: false,
      isFree,
      charge: type === 'generator' ? 0.5 : 0,
      buffer: null,
      pulseFlash: 0.45,
    };
    this.tiles.set(this.key(x, y), tile);

    if (isTutorialPlacement || (!this.tutorialDone && type === 'belt')) {
      this.tutorialDone = true;
      // Immediately fire starter pulse so player gets instant gratification within 0.5s!
      const gen = this.getTile(1, 2);
      if (gen && gen.type === 'generator') gen.charge = 1.0;
      this.tickTimer = this.getTickInterval() * 0.85;
    }

    this.events.onPlace?.(x, y, type);
    return { ok: true, cost };
  }

  rotateModule(x, y, delta = 1) {
    const tile = this.getTile(x, y);
    if (!tile || tile.fixed) return false;
    const spec = MODULE_MAP[tile.type];
    if (!spec || !spec.rotatable) return false;
    tile.dir = (((tile.dir + delta) % 4) + 4) % 4;
    tile.pulseFlash = 0.28;
    this.events.onRotate?.(x, y, tile.dir);
    return true;
  }

  dismantleModule(x, y) {
    const tile = this.getTile(x, y);
    if (!tile || tile.fixed) return { ok: false, refund: 0 };

    let refund = 0;
    if (!tile.isFree) {
      const prevCount = Math.max(0, (this.boughtCounts[tile.type] || 1) - 1);
      this.boughtCounts[tile.type] = prevCount;
      refund = getModuleCost(tile.type, prevCount);
      this.cash += refund;
    }

    this.tiles.delete(this.key(x, y));
    this.events.onDismantle?.(x, y, refund);
    return { ok: true, refund };
  }

  clearBoardRefundAll() {
    let totalRefund = 0;
    const keysToRemove = [];
    for (const [k, tile] of this.tiles.entries()) {
      if (!tile.fixed) keysToRemove.push(k);
    }
    for (const k of keysToRemove) {
      const [xs, ys] = k.split(',');
      const res = this.dismantleModule(Number(xs), Number(ys));
      totalRefund += res.refund;
    }
    // Keep starter free generator if player has < $10 cash so they can never soft-lock!
    if (this.cash < 10) {
      this.tiles.set('1,2', {
        type: 'generator',
        dir: 0,
        fixed: false,
        isFree: true,
        charge: 0.5,
        pulseFlash: 0,
      });
    }
    this.pulses = [];
    return totalRefund;
  }

  unlockGoldenTile(x, y) {
    const fb = this.getFloorBuff(x, y);
    if (!fb || fb.kind !== 'locked_gold') return false;
    fb.kind = 'turbo';
    fb.mult = 1.5;
    this.events.onMilestone?.({
      tier: this.tier,
      rewardText: '黄金特殊地块已激活（该格模块效率 ×1.5）！',
    });
    return true;
  }

  activateGlobalOverclock(seconds = 120) {
    this.globalOverclockTimer = Math.max(this.globalOverclockTimer, seconds);
    this.events.onMilestone?.({
      tier: this.tier,
      rewardText: `2X OVERCLOCK 已启动！全盘产速翻倍 ${seconds} 秒`,
    });
  }

  grantInstantCash(seconds = 180) {
    const amount = Math.max(50, Math.round(this.incomeRate * seconds));
    this.cash += amount;
    this.totalEarned += amount;
    this._checkMilestones();
    return amount;
  }

  step(rawDt) {
    const dt = Math.min(0.05, Math.max(0, rawDt));
    this.elapsed += dt;

    if (this.globalOverclockTimer > 0) {
      this.globalOverclockTimer = Math.max(0, this.globalOverclockTimer - dt);
    }
    if (this.expandFlash > 0) {
      this.expandFlash = Math.max(0, this.expandFlash - dt * 1.4);
    }

    // Decay tile pulse highlights
    for (const tile of this.tiles.values()) {
      if (tile.pulseFlash > 0) {
        tile.pulseFlash = Math.max(0, tile.pulseFlash - dt * 2.5);
      }
    }

    // Update popups & leak sparks
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life -= dt;
      p.yOffset -= dt * 34;
      if (p.life <= 0) this.popups.splice(i, 1);
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      s.ox += s.vx * dt;
      s.oy += s.vy * dt;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }

    // Decay leak counter
    this.leakDecayAcc += dt;
    if (this.leakDecayAcc >= 1.5) {
      this.leakDecayAcc = 0;
      this.recentLeaks = Math.max(0, this.recentLeaks - 1);
    }

    // Tick accumulation
    const interval = this.getTickInterval();
    this.tickTimer += dt;
    while (this.tickTimer >= interval) {
      this.tickTimer -= interval;
      this._runTick();
    }

    // Update rolling 5s income rate & sparkline history
    const windowSec = 5.0;
    const cutoff = this.elapsed - windowSec;
    while (this.incomeEvents.length > 0 && this.incomeEvents[0].t < cutoff) {
      this.incomeEvents.shift();
    }
    const sum = this.incomeEvents.reduce((acc, ev) => acc + ev.amount, 0);
    const effectiveSpan = Math.min(windowSec, Math.max(1.2, this.elapsed));
    this.incomeRate = sum / effectiveSpan;
    if (this.incomeRate > this.peakRate) this.peakRate = this.incomeRate;

    this.rateSampleAcc += dt;
    if (this.rateSampleAcc >= 0.45) {
      this.rateSampleAcc = 0;
      this.rateHistory.push(this.incomeRate);
      if (this.rateHistory.length > 40) this.rateHistory.shift();
    }

    this._checkMilestones();
  }

  _spawnSpark(gx, gy, color = '#FF5C77', count = 6) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 25 + Math.random() * 45;
      this.sparks.push({
        gx,
        gy,
        ox: 0,
        oy: 0,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        life: 0.35 + Math.random() * 0.15,
        maxLife: 0.5,
      });
    }
  }

  _emitPopup(gx, gy, text, color = '#2EE59D') {
    this.popups.push({
      gx,
      gy,
      yOffset: 0,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
    });
    if (this.popups.length > 40) this.popups.shift();
  }

  _runTick() {
    this.tickCount++;
    const nextPulses = [];
    let harvestedThisTick = false;
    let leakedThisTick = false;

    const pushPulse = (p) => {
      if (nextPulses.length < MAX_ACTIVE_PULSES) {
        nextPulses.push(p);
      }
    };

    // 1. Advance existing pulses one step along their current direction
    for (const p of this.pulses) {
      const d = DIRS[p.dir];
      const nx = p.x + d.dx;
      const ny = p.y + d.dy;
      const nextTtl = p.ttl - 1;

      if (!this.inBounds(nx, ny)) {
        // Leaked off edge
        leakedThisTick = true;
        this.recentLeaks = Math.min(20, this.recentLeaks + 1);
        this._spawnSpark(p.x + d.dx * 0.45, p.y + d.dy * 0.45);
        continue;
      }

      const tile = this.getTile(nx, ny);
      if (!tile) {
        // Dead end into empty cell
        leakedThisTick = true;
        this.recentLeaks = Math.min(20, this.recentLeaks + 1);
        this._spawnSpark(nx, ny);
        continue;
      }

      const oc = this.isCellOverclocked(nx, ny);
      const floorMult = this.getTileFloorMult(nx, ny);
      tile.pulseFlash = 1.0;

      if (tile.type === 'core') {
        const payout = p.value * floorMult;
        this.cash += payout;
        this.totalEarned += payout;
        this.incomeEvents.push({ t: this.elapsed, amount: payout });
        harvestedThisTick = true;
        this._emitPopup(
          nx,
          ny,
          `+${payout >= 100 ? Math.round(payout).toLocaleString('en-US') : Math.round(payout * 10) / 10}`,
          this.globalOverclockTimer > 0 ? '#FFD700' : '#2EE59D'
        );
        continue;
      }

      if (nextTtl <= 0 || MODULE_MAP[tile.type]?.passive || tile.type === 'generator') {
        leakedThisTick = true;
        this.recentLeaks = Math.min(20, this.recentLeaks + 1);
        this._spawnSpark(nx, ny);
        continue;
      }

      if (tile.type === 'belt') {
        pushPulse({
          ...p,
          prevX: p.x,
          prevY: p.y,
          x: nx,
          y: ny,
          dir: tile.dir,
          ttl: nextTtl,
          value: p.value * floorMult,
        });
      } else if (tile.type === 'booster') {
        const add = 5 * (oc ? 2 : 1) * floorMult;
        pushPulse({
          ...p,
          prevX: p.x,
          prevY: p.y,
          x: nx,
          y: ny,
          dir: tile.dir,
          ttl: nextTtl,
          value: p.value + add,
          overclocked: p.overclocked || oc,
        });
      } else if (tile.type === 'amplifier') {
        let val = p.value;
        let hits = p.ampHits;
        if (hits < MAX_AMP_HITS) {
          const mult = (oc ? 2.5 : 2.0) * floorMult;
          val *= mult;
          hits++;
        }
        pushPulse({
          ...p,
          prevX: p.x,
          prevY: p.y,
          x: nx,
          y: ny,
          dir: tile.dir,
          ttl: nextTtl,
          value: val,
          ampHits: hits,
          overclocked: p.overclocked || oc,
        });
      } else if (tile.type === 'merger') {
        if (tile.buffer === null) {
          tile.buffer = {
            value: p.value,
            ampHits: p.ampHits,
            splitDepth: p.splitDepth,
            overclocked: p.overclocked || oc,
          };
        } else {
          const mergedMult = (oc ? 2.25 : 1.5) * floorMult;
          const val = (tile.buffer.value + p.value) * mergedMult;
          const splitDepth = Math.min(tile.buffer.splitDepth, p.splitDepth);
          tile.buffer = null;
          pushPulse({
            id: this.nextPulseId++,
            prevX: p.x,
            prevY: p.y,
            x: nx,
            y: ny,
            dir: tile.dir,
            ttl: Math.min(PULSE_TTL, nextTtl + 4),
            value: val,
            ampHits: 0,
            splitDepth,
            overclocked: p.overclocked || oc,
          });
        }
      } else if (tile.type === 'splitter') {
        const leftDir = (tile.dir + 3) % 4;
        const rightDir = (tile.dir + 1) % 4;
        if (p.splitDepth < MAX_SPLIT_DEPTH) {
          const ratio = (oc ? 0.9 : 0.7) * floorMult;
          const childVal = Math.max(1, p.value * ratio);
          for (const outDir of [leftDir, rightDir]) {
            pushPulse({
              id: this.nextPulseId++,
              prevX: p.x,
              prevY: p.y,
              x: nx,
              y: ny,
              dir: outDir,
              ttl: Math.min(PULSE_TTL, nextTtl + 2),
              value: childVal,
              ampHits: 0,
              splitDepth: p.splitDepth + 1,
              overclocked: p.overclocked || oc,
            });
          }
        } else {
          // If already at max split depth, forward straight along facing dir without duplicating
          pushPulse({
            ...p,
            prevX: p.x,
            prevY: p.y,
            x: nx,
            y: ny,
            dir: tile.dir,
            ttl: nextTtl,
          });
        }
      }
    }

    // 2. Generators emit new pulses
    for (const [k, tile] of this.tiles.entries()) {
      if (tile.type !== 'generator') continue;
      const [xs, ys] = k.split(',');
      const x = Number(xs);
      const y = Number(ys);

      // Don't leak endlessly during 0-second tutorial before player places their first Belt
      if (!this.tutorialDone) continue;

      const adjRes = this.countAdjacentResonators(x, y);
      const oc = this.isCellOverclocked(x, y);
      const floorMult = this.getTileFloorMult(x, y);

      const speedMult = (1 + adjRes * 0.5) * (oc ? 2.0 : 1.0);
      tile.charge = (tile.charge || 0) + 0.5 * speedMult;

      if (tile.charge >= 1.0) {
        const pulsesToBake = Math.floor(tile.charge);
        tile.charge -= pulsesToBake;
        tile.pulseFlash = 1.0;
        // Compress multiple simultaneous emissions on one tick into a single boosted pulse so grid stays clean
        const emitVal = 2 * pulsesToBake * (oc ? 1.5 : 1.0) * floorMult;
        pushPulse({
          id: this.nextPulseId++,
          prevX: x,
          prevY: y,
          x,
          y,
          dir: tile.dir,
          ttl: PULSE_TTL,
          value: emitVal,
          ampHits: 0,
          splitDepth: 0,
          overclocked: oc,
        });
      }
    }

    this.pulses = nextPulses;
    this.events.onTick?.(this.incomeRate, this.globalOverclockTimer > 0);
    if (harvestedThisTick) this.events.onHarvest?.(this.incomeRate);
    if (leakedThisTick) this.events.onLeak?.();
  }

  _checkMilestones() {
    while (this.tier < MILESTONES.length) {
      const next = MILESTONES[this.tier];
      const val = next.metric === 'totalEarned' ? this.totalEarned : this.incomeRate;
      if (val < next.target) break;
      this.tier = next.tier;
      this._applyMilestoneReward(next);
    }
  }

  _applyMilestoneReward(ms) {
    if (ms.tier === 1) {
      // Free Turbo Tile (x1.5) adjacent to Core
      this.floorBuffs.set('3,1', { kind: 'turbo', mult: 1.5 });
    } else if (ms.tier === 3) {
      // Expand 6x6 -> 7x7 + place a clickable Golden Tile in corner
      this.gridSize = 7;
      this.expandFlash = 1.0;
      this.floorBuffs.set('6,0', { kind: 'locked_gold', mult: 1.5 });
    } else if (ms.tier === 5) {
      // Expand 7x7 -> 8x8 + place 2nd Core at (5,5)
      this.gridSize = 8;
      this.expandFlash = 1.0;
      if (this.tiles.has('5,5')) {
        this.dismantleModule(5, 5);
      }
      this.tiles.set('5,5', { type: 'core', dir: 0, fixed: true, pulseFlash: 1.0 });
      this.floorBuffs.set('5,4', { kind: 'turbo', mult: 1.5 });
    } else if (ms.tier === 6) {
      if (!this.demoCompleteShown) {
        this.demoCompleteShown = true;
        this.events.onDemoComplete?.({
          totalEarned: this.totalEarned,
          peakRate: this.peakRate,
        });
      }
    }
    this.events.onMilestone?.(ms);
  }

  exportBlueprint() {
    const tiles = [];
    for (const [k, t] of this.tiles.entries()) {
      if (t.fixed) continue;
      const [x, y] = k.split(',').map(Number);
      tiles.push([x, y, t.type, t.dir]);
    }
    const payload = { g: this.gridSize, t: tiles };
    return btoa(JSON.stringify(payload));
  }

  exportSave() {
    const tiles = [];
    for (const [k, t] of this.tiles.entries()) {
      const [x, y] = k.split(',').map(Number);
      tiles.push({ x, y, type: t.type, dir: t.dir, fixed: !!t.fixed, isFree: !!t.isFree });
    }
    const buffs = [];
    for (const [k, b] of this.floorBuffs.entries()) {
      const [x, y] = k.split(',').map(Number);
      buffs.push({ x, y, kind: b.kind, mult: b.mult });
    }
    return {
      v: 1,
      gridSize: this.gridSize,
      cash: this.cash,
      totalEarned: this.totalEarned,
      tier: this.tier,
      tutorialDone: this.tutorialDone,
      demoCompleteShown: this.demoCompleteShown,
      boughtCounts: { ...this.boughtCounts },
      tiles,
      buffs,
    };
  }

  importSave(data) {
    if (!data || typeof data !== 'object' || !Array.isArray(data.tiles)) return false;
    this.resetAll();
    this.gridSize = Math.max(6, Math.min(8, Number(data.gridSize) || 6));
    this.cash = Math.max(0, Number(data.cash) || 0);
    this.totalEarned = Math.max(this.cash, Number(data.totalEarned) || 0);
    this.tier = Math.max(0, Math.min(6, Number(data.tier) || 0));
    this.tutorialDone = Boolean(data.tutorialDone);
    this.demoCompleteShown = Boolean(data.demoCompleteShown);
    if (data.boughtCounts) {
      for (const m of MODULE_LIST) {
        this.boughtCounts[m.id] = Math.max(0, Math.floor(Number(data.boughtCounts[m.id]) || 0));
      }
    }
    this.tiles.clear();
    for (const t of data.tiles) {
      this.tiles.set(this.key(t.x, t.y), {
        type: t.type,
        dir: ((t.dir || 0) % 4 + 4) % 4,
        fixed: !!t.fixed,
        isFree: !!t.isFree,
        charge: t.type === 'generator' ? 0.5 : 0,
        buffer: null,
        pulseFlash: 0,
      });
    }
    this.floorBuffs.clear();
    if (Array.isArray(data.buffs)) {
      for (const b of data.buffs) {
        this.floorBuffs.set(this.key(b.x, b.y), { kind: b.kind, mult: b.mult || 1.5 });
      }
    }
    return true;
  }
}
