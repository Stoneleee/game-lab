// Core module specs, cost scaling, and 6-tier milestones for FLUX GRID

export const DIRS = [
  { dx: 1, dy: 0, angle: 0, label: '→' },
  { dx: 0, dy: 1, angle: Math.PI / 2, label: '↓' },
  { dx: -1, dy: 0, angle: Math.PI, label: '←' },
  { dx: 0, dy: -1, angle: -Math.PI / 2, label: '↑' },
];

export const COST_GROWTH = 1.35;

export const MODULE_LIST = [
  {
    id: 'generator',
    name: 'Generator',
    zhName: '发电器',
    short: '发电',
    baseCost: 10,
    color: '#2EE59D',
    unlockTier: 0,
    rotatable: true,
    passive: false,
    key: '1',
    desc: '每 2 拍向箭头发射 1 颗基础值 2 的能量脉冲',
  },
  {
    id: 'belt',
    name: 'Belt',
    zhName: '传导器',
    short: '传导',
    baseCost: 2,
    color: '#CBD5E1',
    unlockTier: 0,
    rotatable: true,
    passive: false,
    key: '2',
    desc: '将经过的脉冲按箭头方向转发（拐弯布线必备）',
  },
  {
    id: 'booster',
    name: 'Booster',
    zhName: '+5 加法器',
    short: '+5 加法',
    baseCost: 35,
    color: '#22E5FF',
    unlockTier: 1,
    rotatable: true,
    passive: false,
    key: '3',
    desc: '经过的脉冲数值 +5（先加后乘收益最高）',
  },
  {
    id: 'amplifier',
    name: 'Amplifier',
    zhName: '×2 倍率器',
    short: '×2 倍率',
    baseCost: 150,
    color: '#FF9F1C',
    unlockTier: 2,
    rotatable: true,
    passive: false,
    key: '4',
    desc: '经过的脉冲数值 ×2（每颗脉冲最多生效 2 次）',
  },
  {
    id: 'resonator',
    name: 'Resonator',
    zhName: '共振器',
    short: '共振',
    baseCost: 220,
    color: '#A78BFA',
    unlockTier: 2,
    rotatable: false,
    passive: true,
    key: '5',
    desc: '不通电，使上下左右 4 格发电器产速 +50%',
  },
  {
    id: 'merger',
    name: 'Merger',
    zhName: '合流器',
    short: '合流',
    baseCost: 800,
    color: '#38BDF8',
    unlockTier: 3,
    rotatable: true,
    passive: false,
    key: '6',
    desc: '将 2 颗脉冲压缩合流：(A + B) × 1.5，并重置倍率上限',
  },
  {
    id: 'splitter',
    name: 'Splitter',
    zhName: '分流器',
    short: '分流',
    baseCost: 2500,
    color: '#FF3B9A',
    unlockTier: 4,
    rotatable: true,
    passive: false,
    key: '7',
    desc: '向两侧复制输出（各 70% 值），新脉冲可再次吃倍率',
  },
  {
    id: 'overclocker',
    name: 'Overclocker',
    zhName: '超频核心',
    short: '超频',
    baseCost: 12000,
    color: '#FFD700',
    unlockTier: 5,
    rotatable: false,
    passive: true,
    key: '8',
    desc: '周围 3×3 范围所有模块速度 ×2 且脉冲强化 ×2',
  },
];

export const MODULE_MAP = Object.fromEntries(MODULE_LIST.map((m) => [m.id, m]));

export const MILESTONES = [
  {
    tier: 1,
    metric: 'totalEarned',
    target: 100,
    label: '累计赚取 $100',
    rewardText: '解锁 +5 加法器 + Core 旁加速格 (×1.5)',
  },
  {
    tier: 2,
    metric: 'rate',
    target: 25,
    label: '产速达到 $25/s',
    rewardText: '解锁 ×2 倍率器 + 相邻共振器',
  },
  {
    tier: 3,
    metric: 'rate',
    target: 250,
    label: '产速达到 $250/s',
    rewardText: '解锁 合流压缩器 + 棋盘扩张至 7×7',
  },
  {
    tier: 4,
    metric: 'rate',
    target: 2500,
    label: '产速达到 $2,500/s',
    rewardText: '解锁 分流复制器 + 全局 Tick 提速 20%',
  },
  {
    tier: 5,
    metric: 'rate',
    target: 25000,
    label: '产速达到 $25,000/s',
    rewardText: '解锁 超频核心 + 棋盘 8×8 + 第 2 个 Core',
  },
  {
    tier: 6,
    metric: 'rate',
    target: 250000,
    label: '产速达到 $250,000/s',
    rewardText: 'Demo 通关徽章 + 解锁蓝图分享 / 无尽模式',
  },
];

export function getModuleCost(type, boughtCount) {
  const spec = MODULE_MAP[type];
  if (!spec) return Infinity;
  return Math.floor(spec.baseCost * Math.pow(COST_GROWTH, Math.max(0, boughtCount)));
}

export function formatMoney(n) {
  const val = Number(n) || 0;
  if (val >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
  if (val >= 1e6) return `$${(val / 1e6).toFixed(2)}M`;
  if (val >= 1e4) return `$${(val / 1e3).toFixed(1)}K`;
  if (val >= 1000) return `$${Math.round(val).toLocaleString('en-US')}`;
  if (val >= 10 || Number.isInteger(val)) return `$${Math.round(val)}`;
  return `$${val.toFixed(1)}`;
}
