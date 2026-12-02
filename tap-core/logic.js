export const GENERATORS = [
  { id: 'spark-coil', name: 'Spark Coil', desc: 'Steady micro-pulses', baseCost: 10, scale: 1.18, baseRate: 1.2 },
  { id: 'flux-conduit', name: 'Flux Conduit', desc: 'Channels plasma streams', baseCost: 55, scale: 1.2, baseRate: 6.5 },
  { id: 'prism-turbine', name: 'Prism Turbine', desc: 'Spins high-yield coils', baseCost: 260, scale: 1.22, baseRate: 32 },
  { id: 'nova-reactor', name: 'Nova Reactor', desc: 'Fusion-grade generator', baseCost: 1200, scale: 1.24, baseRate: 150 },
];

export const UPGRADES = [
  { id: 'tap-amp', name: 'Tap Amplifier', desc: '+2 base energy per tap', baseCost: 20, scale: 1.9, maxLevel: 8 },
  { id: 'overclock', name: 'Core Overclock', desc: '2x all generator output', baseCost: 350, scale: 4.5, maxLevel: 4 },
];

export const PRESTIGE_THRESHOLD = 2500;
export const MILESTONES = [100, 1000, 5000, 25000, 100000, 500000];

export function createInitialState(shards = 0) {
  const owned = {};
  for (const g of GENERATORS) owned[g.id] = 0;
  const upgrades = {};
  for (const u of UPGRADES) upgrades[u.id] = 0;

  return {
    energy: 0,
    runEarned: 0,
    totalClicks: 0,
    comboHeat: 0, // 0..1 -> up to 2x tap multiplier
    owned,
    upgrades,
    shards,
    prestiges: 0,
  };
}

export function getPrestigeMultiplier(shards) {
  return 1 + Math.max(0, shards) * 0.5;
}

export function getGeneratorCost(genId, ownedCount) {
  const gen = GENERATORS.find((g) => g.id === genId);
  if (!gen) throw new Error(`Unknown generator: ${genId}`);
  return Math.floor(gen.baseCost * Math.pow(gen.scale, ownedCount));
}

export function getUpgradeCost(upgId, level) {
  const upg = UPGRADES.find((u) => u.id === upgId);
  if (!upg) throw new Error(`Unknown upgrade: ${upgId}`);
  return Math.floor(upg.baseCost * Math.pow(upg.scale, level));
}

export function getEnergyPerSecond(state) {
  let raw = 0;
  for (const g of GENERATORS) {
    raw += (state.owned[g.id] || 0) * g.baseRate;
  }
  const overclockLvl = state.upgrades.overclock || 0;
  const overclockMult = Math.pow(2, overclockLvl);
  return raw * overclockMult * getPrestigeMultiplier(state.shards);
}

export function getTapPower(state) {
  const ampLvl = state.upgrades['tap-amp'] || 0;
  const baseTap = 1 + ampLvl * 2;
  const heatMult = 1 + Math.min(1, Math.max(0, state.comboHeat));
  return baseTap * heatMult * getPrestigeMultiplier(state.shards);
}

export function applyTap(state) {
  const gain = getTapPower(state);
  const nextHeat = Math.min(1, state.comboHeat + 0.14);
  return {
    state: {
      ...state,
      energy: state.energy + gain,
      runEarned: state.runEarned + gain,
      totalClicks: state.totalClicks + 1,
      comboHeat: nextHeat,
    },
    gain,
  };
}

export function tickState(state, dt) {
  const clampedDt = Math.max(0, Math.min(dt, 1));
  const eps = getEnergyPerSecond(state);
  const gained = eps * clampedDt;
  const nextHeat = Math.max(0, state.comboHeat - clampedDt * 0.42);
  return {
    ...state,
    energy: state.energy + gained,
    runEarned: state.runEarned + gained,
    comboHeat: nextHeat,
  };
}

export function buyGenerator(state, genId) {
  const count = state.owned[genId] || 0;
  const cost = getGeneratorCost(genId, count);
  if (state.energy < cost) return { ok: false, state, cost };
  return {
    ok: true,
    cost,
    state: {
      ...state,
      energy: state.energy - cost,
      owned: { ...state.owned, [genId]: count + 1 },
    },
  };
}

export function buyUpgrade(state, upgId) {
  const upg = UPGRADES.find((u) => u.id === upgId);
  if (!upg) return { ok: false, state, cost: Infinity };
  const level = state.upgrades[upgId] || 0;
  if (level >= upg.maxLevel) return { ok: false, state, cost: Infinity };
  const cost = getUpgradeCost(upgId, level);
  if (state.energy < cost) return { ok: false, state, cost };
  return {
    ok: true,
    cost,
    state: {
      ...state,
      energy: state.energy - cost,
      upgrades: { ...state.upgrades, [upgId]: level + 1 },
    },
  };
}

export function getPendingShards(runEarned) {
  if (runEarned < PRESTIGE_THRESHOLD) return 0;
  return Math.max(1, Math.floor(Math.sqrt(runEarned / PRESTIGE_THRESHOLD)));
}

export function applyPrestige(state) {
  const pending = getPendingShards(state.runEarned);
  if (pending <= 0) return { ok: false, state, gainedShards: 0 };
  const fresh = createInitialState(state.shards + pending);
  fresh.prestiges = (state.prestiges || 0) + 1;
  return { ok: true, state: fresh, gainedShards: pending };
}

export function getNextMilestone(runEarned) {
  for (const m of MILESTONES) {
    if (runEarned < m) return m;
  }
  return MILESTONES[MILESTONES.length - 1];
}

export function formatNum(n) {
  if (!Number.isFinite(n)) return '0';
  if (n < 1000) return n >= 100 ? String(Math.floor(n)) : n.toFixed(n % 1 === 0 ? 0 : 1);
  if (n < 1e6) return `${(n / 1e3).toFixed(2)}K`;
  if (n < 1e9) return `${(n / 1e6).toFixed(2)}M`;
  return `${(n / 1e9).toFixed(2)}B`;
}
