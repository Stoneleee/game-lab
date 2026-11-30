// 15-node radial skill tree definition & stat calculator for SHARD PULSE
// Cost formula: floor(base * r^lv)

export const BRANCH_META = {
  root: { label: '核心 Core', color: '#E2F8FF' },
  manual: { label: '手动增强 Manual', color: '#22E5FF' },
  auto: { label: '物理自动化 Auto', color: '#FF9F1C' },
  eco: { label: '经济生态 Eco', color: '#FF2E93' },
  sustain: { label: '续航爆发 Burst', color: '#FFD700' },
};

export const SKILL_NODES = [
  {
    id: 'C0',
    name: 'Core Pulse',
    zhName: '核心脉冲',
    branch: 'root',
    prereqs: [],
    maxLevel: 5,
    baseCost: 5,
    rate: 1.8,
    pos: { x: 0, y: 0 },
    icon: '◎',
    desc: (lv) => `基础光环伤害 +5/级（当前 ${5 + lv * 5}）`,
    nextEffect: (lv) => `伤害 ${5 + lv * 5} → ${5 + (lv + 1) * 5}`,
  },
  // Manual branch (Top-Left / Left)
  {
    id: 'A1',
    name: 'Wide Field',
    zhName: '广域力场',
    branch: 'manual',
    prereqs: ['C0'],
    maxLevel: 5,
    baseCost: 10,
    rate: 1.9,
    pos: { x: -0.44, y: -0.17 },
    icon: '◯',
    desc: (lv) => `光环半径 +18%/级（当前 +${lv * 18}%）`,
    nextEffect: (lv) => `半径 +${lv * 18}% → +${(lv + 1) * 18}%`,
  },
  {
    id: 'A2',
    name: 'Rapid Tick',
    zhName: '高频脉冲',
    branch: 'manual',
    prereqs: ['C0'],
    maxLevel: 5,
    baseCost: 12,
    rate: 2.0,
    pos: { x: -0.15, y: -0.48 },
    icon: '⚡',
    desc: (lv) => `光环攻速 +25%/级（当前 +${lv * 25}%）`,
    nextEffect: (lv) => `攻速 +${lv * 25}% → +${(lv + 1) * 25}%`,
  },
  {
    id: 'A3',
    name: 'Crit Shatter',
    zhName: '暴击碎裂',
    branch: 'manual',
    prereqs: ['A1'],
    maxLevel: 5,
    baseCost: 25,
    rate: 2.1,
    pos: { x: -0.68, y: -0.08 },
    icon: '✦',
    desc: (lv) => `+12% 暴击率/级，暴击 2.5× 伤害（当前 ${lv * 12}%）`,
    nextEffect: (lv) => `暴击率 ${lv * 12}% → ${(lv + 1) * 12}%`,
  },
  {
    id: 'A4',
    name: 'Chain Arc',
    zhName: '连锁电弧',
    branch: 'manual',
    prereqs: ['A2'],
    maxLevel: 3,
    baseCost: 60,
    rate: 2.6,
    pos: { x: -0.34, y: -0.78 },
    icon: '↯',
    desc: (lv) => `击杀时释放电弧弹射 ${lv || 1} 个附近目标`,
    nextEffect: (lv) => `电弧弹射 ${lv} → ${lv + 1} 目标`,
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
    rate: 2.2,
    pos: { x: 0.34, y: -0.22 },
    icon: '●',
    desc: (lv) => `召唤 ${lv} 颗全屏高速反弹球自动撞碎方块`,
    nextEffect: (lv) => `自动弹球 ${lv} → ${lv + 1} 颗`,
  },
  {
    id: 'B2',
    name: 'Orb Velocity',
    zhName: '超速弹道',
    branch: 'auto',
    prereqs: ['B1'],
    maxLevel: 5,
    baseCost: 30,
    rate: 1.9,
    pos: { x: 0.64, y: -0.44 },
    icon: '☄',
    desc: (lv) => `弹球移速与伤害 +25%/级，拖尾拉长（+${lv * 25}%）`,
    nextEffect: (lv) => `弹球威力 +${lv * 25}% → +${(lv + 1) * 25}%`,
  },
  {
    id: 'B3',
    name: 'Piercing Orbs',
    zhName: '穿透冲击',
    branch: 'auto',
    prereqs: ['B1'],
    maxLevel: 3,
    baseCost: 80,
    rate: 2.8,
    pos: { x: 0.72, y: 0.04 },
    icon: '◈',
    desc: (lv) => `弹球撞击爆发范围冲击波，并可穿透低血目标（Lv.${lv}）`,
    nextEffect: (lv) => `冲击波半径 ${lv === 0 ? '解锁' : `+${lv * 24}% → +${(lv + 1) * 24}%`}`,
  },
  {
    id: 'B4',
    name: 'Laser Turret',
    zhName: '激光炮塔',
    branch: 'auto',
    prereqs: ['B2'],
    maxLevel: 3,
    baseCost: 120,
    rate: 3.0,
    pos: { x: 0.36, y: -0.78 },
    icon: '⌖',
    desc: (lv) => `场中部署 ${lv} 座自动激光塔，持续扫射高血目标`,
    nextEffect: (lv) => `激光塔 ${lv} → ${lv + 1} 座`,
  },
  // Economy & Ecosystem branch (Bottom-Right)
  {
    id: 'E1',
    name: 'Shard Greed',
    zhName: '碎片增幅',
    branch: 'eco',
    prereqs: ['C0'],
    maxLevel: 5,
    baseCost: 18,
    rate: 2.0,
    pos: { x: 0.28, y: 0.34 },
    icon: '◆',
    desc: (lv) => `碎片掉落价值 +30%/级（当前 ×${(1 + lv * 0.3).toFixed(1)}）`,
    nextEffect: (lv) => `掉落倍率 ×${(1 + lv * 0.3).toFixed(1)} → ×${(1 + (lv + 1) * 0.3).toFixed(1)}`,
  },
  {
    id: 'E2',
    name: 'Dense Swarm',
    zhName: '高密集群',
    branch: 'eco',
    prereqs: ['E1'],
    maxLevel: 5,
    baseCost: 22,
    rate: 1.9,
    pos: { x: 0.56, y: 0.52 },
    icon: '❖',
    desc: (lv) => `场上方块上限与刷新速度 +25%/级（+${lv * 25}%）`,
    nextEffect: (lv) => `方块密度 +${lv * 25}% → +${(lv + 1) * 25}%`,
  },
  {
    id: 'E3',
    name: 'Splitter Spawn',
    zhName: '分裂三角',
    branch: 'eco',
    prereqs: ['E2'],
    maxLevel: 3,
    baseCost: 45,
    rate: 2.4,
    pos: { x: 0.24, y: 0.78 },
    icon: '△',
    desc: (lv) => `解锁并提升品红分裂三角出现率（Lv.${lv}）`,
    nextEffect: (lv) => (lv === 0 ? '解锁品红分裂三角' : `出现概率提升至 Lv.${lv + 1}`),
  },
  {
    id: 'E4',
    name: 'Golden Hunt',
    zhName: '黄金棱镜',
    branch: 'eco',
    prereqs: ['E3'],
    maxLevel: 3,
    baseCost: 100,
    rate: 2.6,
    pos: { x: -0.16, y: 0.84 },
    icon: '◇',
    desc: (lv) => `解锁限时金色菱形（击碎爆金 +3 秒时长，Lv.${lv}）`,
    nextEffect: (lv) => (lv === 0 ? '解锁金色旋转菱形' : `刷新更快 + 额外掉落 +${lv * 30}%`),
  },
  // Sustain & Burst branch (Bottom-Left)
  {
    id: 'T1',
    name: 'Time Stretch',
    zhName: '时间延展',
    branch: 'sustain',
    prereqs: ['C0'],
    maxLevel: 5,
    baseCost: 20,
    rate: 2.1,
    pos: { x: -0.28, y: 0.34 },
    icon: '◷',
    desc: (lv) => `单局初始时长 +5 秒/级（当前 ${30 + lv * 5}s）`,
    nextEffect: (lv) => `单局时长 ${30 + lv * 5}s → ${30 + (lv + 1) * 5}s`,
  },
  {
    id: 'T2',
    name: 'Overdrive',
    zhName: '狂暴过载',
    branch: 'sustain',
    prereqs: ['T1', 'A3'],
    maxLevel: 3,
    baseCost: 150,
    rate: 3.0,
    pos: { x: -0.64, y: 0.46 },
    icon: '✹',
    desc: (lv) => `每击杀 25 个目标触发 ${4 + Math.max(0, lv - 1) * 1.5} 秒全员攻速 ×2 狂暴`,
    nextEffect: (lv) =>
      lv === 0 ? '解锁 4 秒全员攻速 ×2 狂暴' : `狂暴持续 ${4 + (lv - 1) * 1.5}s → ${4 + lv * 1.5}s`,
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

export function isSkillVisible(id, levels) {
  const node = SKILL_MAP[id];
  if (!node) return false;
  if (node.prereqs.length === 0) return true;
  if (isSkillUnlocked(id, levels)) return true;
  // Show locked silhouette if any prerequisite is itself unlocked so players see the constellation
  return node.prereqs.some((pre) => isSkillUnlocked(pre, levels));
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

export function computeStats(levels, trialLaserCount = 0) {
  const lv = (id) => levels[id] || 0;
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

  const pulseDamage = 5 + c0 * 5;
  const pulseRadius = 66 * (1 + a1 * 0.18);
  const pulseTickRate = 3.0 * (1 + a2 * 0.25); // ticks per second
  const critChance = a3 * 0.12;
  const critMult = 2.5;
  const chainTargets = a4; // 0, 1, 2, 3
  const chainDamage = pulseDamage * (0.85 + a4 * 0.25);

  const orbCount = b1;
  const orbSpeed = 350 * (1 + b2 * 0.25);
  const orbDamage = (8 + c0 * 2.5) * (1 + b2 * 0.25);
  const orbTrailLen = 8 + b2 * 4;
  const pierceLevel = b3;
  const shockwaveRadius = b3 > 0 ? 52 + (b3 - 1) * 18 : 0;

  const laserCount = Math.max(b4, trialLaserCount);
  const laserDps = (26 + c0 * 6 + b2 * 8) * (1 + Math.max(0, b4 - 1) * 0.35);

  const shardValueMult = 1 + e1 * 0.3;
  const maxShapes = Math.round(14 * (1 + e2 * 0.25));
  const spawnInterval = 0.72 / (1 + e2 * 0.25);
  const splitterLevel = e3;
  const goldenLevel = e4;

  const runDuration = 30 + t1 * 5;
  const overdriveLevel = t2;
  const overdriveKills = 25;
  const overdriveDuration = t2 > 0 ? 4 + (t2 - 1) * 1.5 : 0;

  return {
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
    laserCount,
    laserDps,
    shardValueMult,
    maxShapes,
    spawnInterval,
    splitterLevel,
    goldenLevel,
    runDuration,
    overdriveLevel,
    overdriveKills,
    overdriveDuration,
  };
}
