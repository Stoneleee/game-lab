// v2 15-node radial skill tree definition & multiplicative stat calculator for SHARD PULSE
// All branches form compounding multiplicative buckets so mid/late-game scaling never feels linear.

export const BRANCH_META = {
  root: { label: 'CORE', color: '#E2F8FF' },
  manual: { label: 'MANUAL', color: '#22E5FF' },
  auto: { label: 'AUTO', color: '#FF9F1C' },
  eco: { label: 'ECO', color: '#FF2E93' },
  sustain: { label: 'BURST', color: '#FFD700' },
};

// Base pulse damage curve (multiplicative-feel progression, zero linear tickling)
const CORE_DMG_TABLE = [6, 11, 18, 28, 42, 62];
const CRIT_MULT_TABLE = [2.0, 2.3, 2.6, 3.0, 3.5, 4.0];
const CHAIN_COUNT_TABLE = [0, 2, 3, 5];
const CHAIN_RATIO_TABLE = [0, 1.1, 1.45, 1.9];
const SHOCKWAVE_RADIUS_TABLE = [0, 58, 82, 108];
const SHOCKWAVE_RATIO_TABLE = [0, 0.65, 0.9, 1.2];
const PIERCE_FACTOR_TABLE = [0, 1.3, 1.8, 2.5];
const SPLITTER_PROB_TABLE = [0, 0.16, 0.26, 0.36];
const MINI_DROP_TABLE = [1, 1, 2, 3];
const GOLDEN_CADENCE_TABLE = [999, 14.0, 10.5, 8.0];
const GOLDEN_MULT_TABLE = [1.0, 1.0, 1.5, 2.2];
const GOLDEN_TIME_BONUS_TABLE = [3, 3, 4, 5];
const OD_KILLS_TABLE = [25, 25, 22, 18];
const OD_DURATION_TABLE = [0, 4.5, 6.0, 8.0];

export const SKILL_NODES = [
  {
    id: 'C0',
    name: 'Core Pulse',
    branch: 'root',
    prereqs: [],
    maxLevel: 5,
    baseCost: 5,
    rate: 2.35,
    pos: { x: 0, y: 0 },
    icon: '◎',
    desc: (lv) => `Pulse base damage jumps (now ${CORE_DMG_TABLE[lv]}; also feeds orbs and lasers)`,
    currentText: (lv) => `Damage ${CORE_DMG_TABLE[lv]}`,
    nextEffect: (lv) => `Damage ${CORE_DMG_TABLE[lv]} → ${CORE_DMG_TABLE[lv + 1]}`,
  },
  // Manual branch (Top-Left / Left)
  {
    id: 'A1',
    name: 'Wide Field',
    branch: 'manual',
    prereqs: ['C0'],
    maxLevel: 5,
    baseCost: 12,
    rate: 2.2,
    pos: { x: -0.45, y: -0.17 },
    icon: '◯',
    desc: (lv) => `Aura radius +18%/level and pulse damage ×${(1 + lv * 0.1).toFixed(1)}`,
    currentText: (lv) => `Radius +${lv * 18}% · Power ×${(1 + lv * 0.1).toFixed(1)}`,
    nextEffect: (lv) => `Radius +${(lv + 1) * 18}% · Power ×${(1 + (lv + 1) * 0.1).toFixed(1)}`,
  },
  {
    id: 'A2',
    name: 'Rapid Tick',
    branch: 'manual',
    prereqs: ['C0'],
    maxLevel: 5,
    baseCost: 14,
    rate: 2.25,
    pos: { x: -0.15, y: -0.49 },
    icon: '⚡',
    desc: (lv) => `Pulse rate ×1.25/level (now ${(2.4 * Math.pow(1.25, lv)).toFixed(1)}/s)`,
    currentText: (lv) => `${(2.4 * Math.pow(1.25, lv)).toFixed(1)}/s`,
    nextEffect: (lv) =>
      `${(2.4 * Math.pow(1.25, lv)).toFixed(1)} → ${(2.4 * Math.pow(1.25, lv + 1)).toFixed(1)} / sec`,
  },
  {
    id: 'A3',
    name: 'Crit Shatter',
    branch: 'manual',
    prereqs: ['A1'],
    maxLevel: 5,
    baseCost: 35,
    rate: 2.3,
    pos: { x: -0.74, y: -0.06 },
    icon: '✦',
    desc: (lv) => `Crit chance +14%/level, crit damage up to 4.0×`,
    currentText: (lv) => `${lv * 14}% crit · ${CRIT_MULT_TABLE[lv].toFixed(1)}×`,
    nextEffect: (lv) => `${(lv + 1) * 14}% crit · ${CRIT_MULT_TABLE[lv + 1].toFixed(1)}×`,
  },
  {
    id: 'A4',
    name: 'Chain Arc',
    branch: 'manual',
    prereqs: ['A2'],
    maxLevel: 3,
    baseCost: 90,
    rate: 2.8,
    pos: { x: -0.37, y: -0.81 },
    icon: '↯',
    desc: () => `Kills arc to nearby targets; arcs can chain once (per-frame cap)`,
    currentText: (lv) =>
      lv === 0 ? 'Locked' : `Jumps ${CHAIN_COUNT_TABLE[lv]} · ${Math.round(CHAIN_RATIO_TABLE[lv] * 100)}% damage`,
    nextEffect: (lv) =>
      `Jumps ${CHAIN_COUNT_TABLE[lv + 1]} · ${Math.round(CHAIN_RATIO_TABLE[lv + 1] * 100)}% damage`,
  },
  // Automation branch (Top-Right / Right)
  {
    id: 'B1',
    name: 'Auto Orb',
    branch: 'auto',
    prereqs: ['C0'],
    maxLevel: 5,
    baseCost: 15,
    rate: 2.4,
    pos: { x: 0.37, y: -0.22 },
    icon: '●',
    desc: () => `Summons high-speed bouncing orbs that inherit Core Pulse damage`,
    currentText: (lv) => `${lv} orbs`,
    nextEffect: (lv) => `Orbs ${lv} → ${lv + 1}`,
  },
  {
    id: 'B2',
    name: 'Orb Velocity',
    branch: 'auto',
    prereqs: ['B1'],
    maxLevel: 5,
    baseCost: 40,
    rate: 2.25,
    pos: { x: 0.67, y: -0.45 },
    icon: '☄',
    desc: () => `Orb damage ×1.28/level, speed +18%/level; also boosts lasers`,
    currentText: (lv) => `Damage ×${Math.pow(1.28, lv).toFixed(2)} · Speed +${lv * 18}%`,
    nextEffect: (lv) => `Damage ×${Math.pow(1.28, lv + 1).toFixed(2)} · Speed +${(lv + 1) * 18}%`,
  },
  {
    id: 'B3',
    name: 'Piercing Orbs',
    branch: 'auto',
    prereqs: ['B1'],
    maxLevel: 3,
    baseCost: 130,
    rate: 2.9,
    pos: { x: 0.75, y: 0.04 },
    icon: '◈',
    desc: () => `Orbs trigger a shockwave and pierce low-HP targets`,
    currentText: (lv) =>
      lv === 0 ? 'Locked' : `Shockwave ${SHOCKWAVE_RADIUS_TABLE[lv]}px · ${Math.round(SHOCKWAVE_RATIO_TABLE[lv] * 100)}% splash`,
    nextEffect: (lv) =>
      `Shockwave ${SHOCKWAVE_RADIUS_TABLE[lv + 1]}px · ${Math.round(SHOCKWAVE_RATIO_TABLE[lv + 1] * 100)}% splash`,
  },
  {
    id: 'B4',
    name: 'Laser Turret',
    branch: 'auto',
    prereqs: ['B2'],
    maxLevel: 3,
    baseCost: 220,
    rate: 3.0,
    pos: { x: 0.37, y: -0.81 },
    icon: '⌖',
    desc: () => `Deploys auto-locking turrets; focus ramp up to 2.2× damage`,
    currentText: (lv) => `${lv} turrets`,
    nextEffect: (lv) => `Turrets ${lv} → ${lv + 1}`,
  },
  // Economy & Ecosystem branch (Bottom-Right)
  {
    id: 'E1',
    name: 'Shard Greed',
    branch: 'eco',
    prereqs: ['C0'],
    maxLevel: 5,
    baseCost: 20,
    rate: 2.25,
    pos: { x: 0.3, y: 0.34 },
    icon: '◆',
    desc: () => `Shard value ×1.35/level`,
    currentText: (lv) => `Value ×${Math.pow(1.35, lv).toFixed(2)}`,
    nextEffect: (lv) => `Value ×${Math.pow(1.35, lv).toFixed(2)} → ×${Math.pow(1.35, lv + 1).toFixed(2)}`,
  },
  {
    id: 'E2',
    name: 'Dense Swarm',
    branch: 'eco',
    prereqs: ['E1'],
    maxLevel: 5,
    baseCost: 28,
    rate: 2.2,
    pos: { x: 0.59, y: 0.52 },
    icon: '❖',
    desc: () => `Spawn rate ×1.25/level and higher elite hex chance (on-screen cap kept)`,
    currentText: (lv) => `Spawn ×${Math.pow(1.25, lv).toFixed(2)} · Elite +${lv * 6}%`,
    nextEffect: (lv) => `Spawn ×${Math.pow(1.25, lv + 1).toFixed(2)} · Elite +${(lv + 1) * 6}%`,
  },
  {
    id: 'E3',
    name: 'Splitter Spawn',
    branch: 'eco',
    prereqs: ['E2'],
    maxLevel: 3,
    baseCost: 70,
    rate: 2.6,
    pos: { x: 0.25, y: 0.79 },
    icon: '△',
    desc: () => `Unlocks splitting triangles that burst into fragile minis`,
    currentText: (lv) =>
      lv === 0 ? 'Locked' : `Appear ${Math.round(SPLITTER_PROB_TABLE[lv] * 100)}% · Minis drop ${MINI_DROP_TABLE[lv]}`,
    nextEffect: (lv) =>
      `Appear ${Math.round(SPLITTER_PROB_TABLE[lv + 1] * 100)}% · Minis drop ${MINI_DROP_TABLE[lv + 1]}`,
  },
  {
    id: 'E4',
    name: 'Golden Hunt',
    branch: 'eco',
    prereqs: ['E3'],
    maxLevel: 3,
    baseCost: 180,
    rate: 2.8,
    pos: { x: -0.17, y: 0.84 },
    icon: '◇',
    desc: () => `Timed golden prisms; breaking one pays out and adds time`,
    currentText: (lv) =>
      lv === 0
        ? 'Locked'
        : `Every ${GOLDEN_CADENCE_TABLE[lv]}s · ×${GOLDEN_MULT_TABLE[lv]} · +${GOLDEN_TIME_BONUS_TABLE[lv]}s`,
    nextEffect: (lv) =>
      `Every ${GOLDEN_CADENCE_TABLE[lv + 1]}s · ×${GOLDEN_MULT_TABLE[lv + 1]} · +${GOLDEN_TIME_BONUS_TABLE[lv + 1]}s`,
  },
  // Sustain & Burst branch (Bottom-Left)
  {
    id: 'T1',
    name: 'Time Stretch',
    branch: 'sustain',
    prereqs: ['C0'],
    maxLevel: 5,
    baseCost: 22,
    rate: 2.25,
    pos: { x: -0.3, y: 0.34 },
    icon: '◷',
    desc: () => `+5s base duration/level and a longer combo window`,
    currentText: (lv) => `Base time ${30 + lv * 5}s`,
    nextEffect: (lv) => `Base time ${30 + lv * 5}s → ${30 + (lv + 1) * 5}s`,
  },
  {
    id: 'T2',
    name: 'Overdrive',
    branch: 'sustain',
    prereqs: ['T1', 'A3'],
    maxLevel: 3,
    baseCost: 260,
    rate: 3.0,
    pos: { x: -0.66, y: 0.46 },
    icon: '✹',
    desc: () => `Charge kills to trigger ×2 attack speed and ×1.5 shard drops`,
    currentText: (lv) =>
      lv === 0 ? 'Locked' : `Every ${OD_KILLS_TABLE[lv]} kills → ${OD_DURATION_TABLE[lv]}s`,
    nextEffect: (lv) => `Every ${OD_KILLS_TABLE[lv + 1]} kills → ${OD_DURATION_TABLE[lv + 1]}s`,
  },
];

export const SKILL_MAP = Object.fromEntries(SKILL_NODES.map((n) => [n.id, n]));

export function getSkillCost(id, currentLevel) {
  const node = SKILL_MAP[id];
  if (!node || currentLevel >= node.maxLevel) return Infinity;
  return Math.floor(node.baseCost * Math.pow(node.rate, currentLevel));
}

export function isSkillUnlocked(id, levels) {
  const node = SKILL_MAP[id];
  if (!node) return false;
  return node.prereqs.every((pre) => (levels[pre] || 0) >= 1);
}

export function createInitialLevels() {
  const levels = {};
  for (const node of SKILL_NODES) levels[node.id] = 0;
  return levels;
}

export function countMaxedNodes(levels) {
  let count = 0;
  for (const node of SKILL_NODES) {
    if ((levels[node.id] || 0) >= node.maxLevel) count++;
  }
  return count;
}

export function isAllMaxed(levels) {
  return countMaxedNodes(levels) === SKILL_NODES.length;
}

export function getAffordableNodes(levels, shards) {
  const list = [];
  for (const node of SKILL_NODES) {
    const lv = levels[node.id] || 0;
    if (lv >= node.maxLevel) continue;
    if (!isSkillUnlocked(node.id, levels)) continue;
    const cost = getSkillCost(node.id, lv);
    if (shards >= cost) list.push(node.id);
  }
  return list;
}

export function computeStats(levels, opts = {}) {
  const trialLaserCount = typeof opts === 'number' ? opts : opts.trialLaserCount || 0;
  const chillMode = typeof opts === 'object' ? Boolean(opts.chillMode) : false;

  const lv = (id) => Math.min(SKILL_MAP[id]?.maxLevel || 0, Math.max(0, levels[id] || 0));
  const c0 = lv('C0');
  const a1 = lv('A1');
  const a2 = lv('A2');
  const a3 = lv('A3');
  const a4 = lv('A4');
  const b1 = lv('B1');
  const b2 = lv('B2');
  const b3 = lv('B3');
  const b4 = lv('B4');
  const e1 = lv('E1');
  const e2 = lv('E2');
  const e3 = lv('E3');
  const e4 = lv('E4');
  const t1 = lv('T1');
  const t2 = lv('T2');

  const coreBaseDmg = CORE_DMG_TABLE[c0];
  const pulseDamage = coreBaseDmg * (1 + a1 * 0.1);
  const pulseRadius = 64 * (1 + a1 * 0.18);
  const pulseTickRate = 2.4 * Math.pow(1.25, a2);
  const critChance = a3 * 0.14;
  const critMult = CRIT_MULT_TABLE[a3];
  const chainTargets = CHAIN_COUNT_TABLE[a4];
  const chainDamage = pulseDamage * CHAIN_RATIO_TABLE[a4];

  const orbCount = b1;
  const orbSpeed = 350 * (1 + b2 * 0.18);
  const orbDamage = coreBaseDmg * 1.15 * Math.pow(1.28, b2);
  const orbTrailLen = 8 + b2 * 3;
  const pierceLevel = b3;
  const shockwaveRadius = SHOCKWAVE_RADIUS_TABLE[b3];
  const shockwaveRatio = SHOCKWAVE_RATIO_TABLE[b3];
  const pierceFactor = PIERCE_FACTOR_TABLE[b3];

  const laserCount = Math.max(b4, trialLaserCount);
  // Scales multiplicatively with Core & Orb Velocity + focus-ramp up to 2.2x
  const laserDps = (18 + coreBaseDmg * 3.2) * Math.pow(1.22, b2) * (1 + Math.max(0, b4 - 1) * 0.35);

  // True multiplicative economy scaling
  const shardValueMult = Math.pow(1.35, e1) * (chillMode ? 1.25 : 1.0);
  const maxShapes = Math.min(44, Math.round(13 * Math.pow(1.2, e2)));
  const spawnInterval = Math.max(0.18, 0.92 / Math.pow(1.25, e2));
  const eliteHexBonus = e2 * 0.06;
  const splitterLevel = e3;
  const splitterProb = SPLITTER_PROB_TABLE[e3];
  const miniDrop = MINI_DROP_TABLE[e3];
  const goldenLevel = e4;
  const goldenCadence = GOLDEN_CADENCE_TABLE[e4];
  const goldenDropMult = GOLDEN_MULT_TABLE[e4];
  const goldenTimeBonus = GOLDEN_TIME_BONUS_TABLE[e4];

  const runDuration = 30 + t1 * 5 + (chillMode ? 10 : 0);
  const comboWindow = 1.65 + t1 * 0.25;
  const overdriveLevel = t2;
  const overdriveKills = OD_KILLS_TABLE[t2];
  const overdriveDuration = OD_DURATION_TABLE[t2];
  const enemyHpMult = chillMode ? 0.8 : 1.0;
  const prismTtl = chillMode ? 14.0 : 10.0;

  return {
    coreBaseDmg,
    pulseDamage,
    pulseRadius,
    pulseTickRate,
    critChance,
    critMult,
    chainTargets,
    chainDamage,
    orbCount,
    orbSpeed,
    orbDamage,
    orbTrailLen,
    pierceLevel,
    shockwaveRadius,
    shockwaveRatio,
    pierceFactor,
    laserCount,
    laserDps,
    shardValueMult,
    maxShapes,
    spawnInterval,
    eliteHexBonus,
    splitterLevel,
    splitterProb,
    miniDrop,
    goldenLevel,
    goldenCadence,
    goldenDropMult,
    goldenTimeBonus,
    runDuration,
    comboWindow,
    overdriveLevel,
    overdriveKills,
    overdriveDuration,
    enemyHpMult,
    prismTtl,
    chillMode,
  };
}
