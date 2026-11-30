// v2 15-node radial skill tree definition & multiplicative stat calculator for SHARD PULSE
// All branches form compounding multiplicative buckets so mid/late-game scaling never feels linear.

export const BRANCH_META = {
  root: { label: '核心 Core', color: '#E2F8FF' },
  manual: { label: '手动增强 Manual', color: '#22E5FF' },
  auto: { label: '物理自动化 Auto', color: '#FF9F1C' },
  eco: { label: '经济生态 Eco', color: '#FF2E93' },
  sustain: { label: '续航爆发 Burst', color: '#FFD700' },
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
    zhName: '核心脉冲',
    branch: 'root',
    prereqs: [],
    maxLevel: 5,
    baseCost: 5,
    rate: 2.35,
    pos: { x: 0, y: 0 },
    icon: '◎',
    desc: (lv) => `脉冲基础伤害跃升（当前 ${CORE_DMG_TABLE[lv]}，同步赋能弹球与激光塔）`,
    currentText: (lv) => `基础伤害 ${CORE_DMG_TABLE[lv]}`,
    nextEffect: (lv) => `伤害 ${CORE_DMG_TABLE[lv]} → ${CORE_DMG_TABLE[lv + 1]}`,
  },
  // Manual branch (Top-Left / Left)
  {
    id: 'A1',
    name: 'Wide Field',
    zhName: '广域力场',
    branch: 'manual',
    prereqs: ['C0'],
    maxLevel: 5,
    baseCost: 12,
    rate: 2.2,
    pos: { x: -0.45, y: -0.17 },
    icon: '◯',
    desc: (lv) => `光环半径 +18%/级 且力场冲击伤害 ×${(1 + lv * 0.1).toFixed(1)}`,
    currentText: (lv) => `半径 +${lv * 18}% · 威力 ×${(1 + lv * 0.1).toFixed(1)}`,
    nextEffect: (lv) => `半径 +${(lv + 1) * 18}% · 威力 ×${(1 + (lv + 1) * 0.1).toFixed(1)}`,
  },
  {
    id: 'A2',
    name: 'Rapid Tick',
    zhName: '高频脉冲',
    branch: 'manual',
    prereqs: ['C0'],
    maxLevel: 5,
    baseCost: 14,
    rate: 2.25,
    pos: { x: -0.15, y: -0.49 },
    icon: '⚡',
    desc: (lv) => `光环攻击频率指数提升 ×1.25/级（当前 ${(2.4 * Math.pow(1.25, lv)).toFixed(1)} 次/秒）`,
    currentText: (lv) => `${(2.4 * Math.pow(1.25, lv)).toFixed(1)} 次/秒`,
    nextEffect: (lv) =>
      `${(2.4 * Math.pow(1.25, lv)).toFixed(1)} → ${(2.4 * Math.pow(1.25, lv + 1)).toFixed(1)} 次/秒`,
  },
  {
    id: 'A3',
    name: 'Crit Shatter',
    zhName: '暴击碎裂',
    branch: 'manual',
    prereqs: ['A1'],
    maxLevel: 5,
    baseCost: 35,
    rate: 2.3,
    pos: { x: -0.74, y: -0.06 },
    icon: '✦',
    desc: (lv) => `暴击率 +14%/级 且暴击倍率成长至最高 4.0×`,
    currentText: (lv) => `${lv * 14}% 暴击 · ${CRIT_MULT_TABLE[lv].toFixed(1)}×`,
    nextEffect: (lv) => `${(lv + 1) * 14}% 暴击 · ${CRIT_MULT_TABLE[lv + 1].toFixed(1)}×`,
  },
  {
    id: 'A4',
    name: 'Chain Arc',
    zhName: '连锁电弧',
    branch: 'manual',
    prereqs: ['A2'],
    maxLevel: 3,
    baseCost: 90,
    rate: 2.8,
    pos: { x: -0.37, y: -0.81 },
    icon: '↯',
    desc: (lv) => `击杀时释放电弧弹射附近目标，击杀可二次跳电（单帧限流防卡顿）`,
    currentText: (lv) =>
      lv === 0 ? '未解锁' : `弹射 ${CHAIN_COUNT_TABLE[lv]} 目标 · ${Math.round(CHAIN_RATIO_TABLE[lv] * 100)}% 伤害`,
    nextEffect: (lv) =>
      `弹射 ${CHAIN_COUNT_TABLE[lv + 1]} 目标 · ${Math.round(CHAIN_RATIO_TABLE[lv + 1] * 100)}% 伤害`,
  },
  // Automation branch (Top-Right / Right)
  {
    id: 'B1',
    name: 'Auto Orb',
    zhName: '自动弹球',
    branch: 'auto',
    prereqs: ['C0'],
    maxLevel: 5,
    baseCost: 15,
    rate: 2.4,
    pos: { x: 0.37, y: -0.22 },
    icon: '●',
    desc: (lv) => `召唤全屏高速反弹球，自动撞碎方块并继承核心脉冲伤害`,
    currentText: (lv) => `${lv} 颗自动弹球`,
    nextEffect: (lv) => `弹球数量 ${lv} → ${lv + 1} 颗`,
  },
  {
    id: 'B2',
    name: 'Orb Velocity',
    zhName: '超速弹道',
    branch: 'auto',
    prereqs: ['B1'],
    maxLevel: 5,
    baseCost: 40,
    rate: 2.25,
    pos: { x: 0.67, y: -0.45 },
    icon: '☄',
    desc: (lv) => `弹球伤害指数 ×1.28/级、移速 +18%/级，并同步增强激光塔`,
    currentText: (lv) => `伤害 ×${Math.pow(1.28, lv).toFixed(2)} · 移速 +${lv * 18}%`,
    nextEffect: (lv) => `伤害 ×${Math.pow(1.28, lv + 1).toFixed(2)} · 移速 +${(lv + 1) * 18}%`,
  },
  {
    id: 'B3',
    name: 'Piercing Orbs',
    zhName: '穿透冲击',
    branch: 'auto',
    prereqs: ['B1'],
    maxLevel: 3,
    baseCost: 130,
    rate: 2.9,
    pos: { x: 0.75, y: 0.04 },
    icon: '◈',
    desc: (lv) => `弹球撞击引爆冲击波 AOE，并直接穿透低血目标不减速`,
    currentText: (lv) =>
      lv === 0 ? '未解锁' : `冲击波 ${SHOCKWAVE_RADIUS_TABLE[lv]}px · ${Math.round(SHOCKWAVE_RATIO_TABLE[lv] * 100)}% 溅射`,
    nextEffect: (lv) =>
      `冲击波 ${SHOCKWAVE_RADIUS_TABLE[lv + 1]}px · ${Math.round(SHOCKWAVE_RATIO_TABLE[lv + 1] * 100)}% 溅射`,
  },
  {
    id: 'B4',
    name: 'Laser Turret',
    zhName: '激光炮塔',
    branch: 'auto',
    prereqs: ['B2'],
    maxLevel: 3,
    baseCost: 220,
    rate: 3.0,
    pos: { x: 0.37, y: -0.81 },
    icon: '⌖',
    desc: (lv) => `场中部署自动锁定激光塔，持续灼烧高血目标伤害最高翻倍至 2.2×`,
    currentText: (lv) => `${lv} 座聚焦激光塔`,
    nextEffect: (lv) => `激光塔 ${lv} → ${lv + 1} 座（伤害乘区随核心成长）`,
  },
  // Economy & Ecosystem branch (Bottom-Right)
  {
    id: 'E1',
    name: 'Shard Greed',
    zhName: '碎片增幅',
    branch: 'eco',
    prereqs: ['C0'],
    maxLevel: 5,
    baseCost: 20,
    rate: 2.25,
    pos: { x: 0.3, y: 0.34 },
    icon: '◆',
    desc: (lv) => `碎片掉落价值按乘法乘区 ×1.35/级 递增（中后期经济核心）`,
    currentText: (lv) => `碎片价值 ×${Math.pow(1.35, lv).toFixed(2)}`,
    nextEffect: (lv) => `价值 ×${Math.pow(1.35, lv).toFixed(2)} → ×${Math.pow(1.35, lv + 1).toFixed(2)}`,
  },
  {
    id: 'E2',
    name: 'Dense Swarm',
    zhName: '高密集群',
    branch: 'eco',
    prereqs: ['E1'],
    maxLevel: 5,
    baseCost: 28,
    rate: 2.2,
    pos: { x: 0.59, y: 0.52 },
    icon: '❖',
    desc: (lv) => `刷怪速率 ×1.25/级 并提高高价值精英六边形刷新占比（严控同屏上限保 60fps）`,
    currentText: (lv) => `刷新 ×${Math.pow(1.25, lv).toFixed(2)} · 精英概率 +${lv * 6}%`,
    nextEffect: (lv) => `刷新 ×${Math.pow(1.25, lv + 1).toFixed(2)} · 精英概率 +${(lv + 1) * 6}%`,
  },
  {
    id: 'E3',
    name: 'Splitter Spawn',
    zhName: '分裂三角',
    branch: 'eco',
    prereqs: ['E2'],
    maxLevel: 3,
    baseCost: 70,
    rate: 2.6,
    pos: { x: 0.25, y: 0.79 },
    icon: '△',
    desc: (lv) => `解锁品红分裂三角（碎裂出 3 个极脆小三角，高等级提升小三角单颗收益）`,
    currentText: (lv) =>
      lv === 0 ? '未解锁' : `出现率 ${Math.round(SPLITTER_PROB_TABLE[lv] * 100)}% · 小三角掉 ${MINI_DROP_TABLE[lv]} 碎片`,
    nextEffect: (lv) =>
      `出现率 ${Math.round(SPLITTER_PROB_TABLE[lv + 1] * 100)}% · 小三角掉 ${MINI_DROP_TABLE[lv + 1]} 碎片`,
  },
  {
    id: 'E4',
    name: 'Golden Hunt',
    zhName: '黄金棱镜',
    branch: 'eco',
    prereqs: ['E3'],
    maxLevel: 3,
    baseCost: 180,
    rate: 2.8,
    pos: { x: -0.17, y: 0.84 },
    icon: '◇',
    desc: (lv) => `解锁限时金色旋转菱形，击碎爆金并延长单局时长`,
    currentText: (lv) =>
      lv === 0
        ? '未解锁'
        : `每 ${GOLDEN_CADENCE_TABLE[lv]}s 刷新 · ×${GOLDEN_MULT_TABLE[lv]} 爆金 · +${GOLDEN_TIME_BONUS_TABLE[lv]}s`,
    nextEffect: (lv) =>
      `每 ${GOLDEN_CADENCE_TABLE[lv + 1]}s 刷新 · ×${GOLDEN_MULT_TABLE[lv + 1]} 爆金 · +${GOLDEN_TIME_BONUS_TABLE[lv + 1]}s`,
  },
  // Sustain & Burst branch (Bottom-Left)
  {
    id: 'T1',
    name: 'Time Stretch',
    zhName: '时间延展',
    branch: 'sustain',
    prereqs: ['C0'],
    maxLevel: 5,
    baseCost: 22,
    rate: 2.25,
    pos: { x: -0.3, y: 0.34 },
    icon: '◷',
    desc: (lv) => `单局初始时长 +5s/级，并延长连击保持时间`,
    currentText: (lv) => `基础时长 ${30 + lv * 5}s`,
    nextEffect: (lv) => `基础时长 ${30 + lv * 5}s → ${30 + (lv + 1) * 5}s`,
  },
  {
    id: 'T2',
    name: 'Overdrive',
    zhName: '狂暴过载',
    branch: 'sustain',
    prereqs: ['T1', 'A3'],
    maxLevel: 3,
    baseCost: 260,
    rate: 3.0,
    pos: { x: -0.66, y: 0.46 },
    icon: '✹',
    desc: (lv) => `击杀充能触发全员攻速 ×2 且碎片掉落 ×1.5 的狂暴模式`,
    currentText: (lv) =>
      lv === 0 ? '未解锁' : `每 ${OD_KILLS_TABLE[lv]} 杀触发 ${OD_DURATION_TABLE[lv]}s 狂暴`,
    nextEffect: (lv) => `每 ${OD_KILLS_TABLE[lv + 1]} 杀触发 ${OD_DURATION_TABLE[lv + 1]}s 狂暴`,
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
