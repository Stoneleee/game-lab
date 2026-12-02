export const SHIFT_DURATION = 150; // 2.5 minutes
export const BASE_PATIENCE = 17;

export const MENU = [
  { id: 'coffee', name: 'Coffee', emoji: '☕', basePrice: 8 },
  { id: 'donut',  name: 'Donut',  emoji: '🍩', basePrice: 10 },
  { id: 'matcha', name: 'Matcha', emoji: '🍵', basePrice: 12 }
];

export const UPGRADES = {
  speed: {
    id: 'speed',
    name: 'Turbo Brewer',
    desc: 'Faster prep speed',
    costs: [25, 55, 105],
    prepTimes: [1.25, 0.85, 0.55, 0.35]
  },
  tip: {
    id: 'tip',
    name: 'Tip Jar',
    desc: '+35% coins & tips',
    costs: [30, 65, 120],
    multipliers: [1.0, 1.35, 1.75, 2.25]
  },
  slots: {
    id: 'slots',
    name: 'Extra Seat',
    desc: '+1 counter slot',
    costs: [35, 85],
    slotCounts: [2, 3, 4]
  }
};

const CUSTOMER_EMOJIS = ['🧑', '👩', '🧔', '👩‍🦱', '🧑‍💻', '👩‍🎨', '🧓', '🧑‍🍳'];

export function createRng(seed = 8080) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function getPrepDuration(state) {
  return UPGRADES.speed.prepTimes[state.upgrades.speed];
}

export function getTipMultiplier(state) {
  return UPGRADES.tip.multipliers[state.upgrades.tip];
}

export function getMaxSlots(state) {
  return UPGRADES.slots.slotCounts[state.upgrades.slots];
}

export function getUpgradeCost(state, key) {
  const spec = UPGRADES[key];
  const lvl = state.upgrades[key];
  if (!spec || lvl >= spec.costs.length) return null;
  return spec.costs[lvl];
}

export function createShiftState(seed = Date.now(), endless = false) {
  const s = {
    rng: createRng(seed),
    status: 'playing', // 'playing' | 'ended'
    endless,
    timeLeft: SHIFT_DURATION,
    elapsed: 0,
    coins: 0,
    totalEarned: 0,
    served: 0,
    missed: 0,
    streak: 0,
    nextCustId: 1,
    spawnTimer: 0.4,
    upgrades: { speed: 0, tip: 0, slots: 0 },
    slots: [null, null], // length = getMaxSlots(state)
    prep: null, // { itemId, progress, duration, targetSlot }
    events: [] // transient feedback events for UI/audio
  };
  // Spawn 1 eager customer immediately so action starts at t=0
  spawnCustomer(s);
  return s;
}

export function spawnCustomer(state) {
  const openIdx = state.slots.findIndex((c) => c === null);
  if (openIdx < 0) return null;

  const r = state.rng;
  // Early orders are 1 item; after 25s some customers ask for 2 items
  const wantTwo = state.elapsed > 25 && r() < Math.min(0.45, (state.elapsed - 25) / 140);
  const count = wantTwo ? 2 : 1;
  const order = [];
  for (let i = 0; i < count; i++) {
    order.push(MENU[Math.floor(r() * MENU.length)].id);
  }
  const patience = BASE_PATIENCE + (count === 2 ? 4 : 0);
  const cust = {
    id: state.nextCustId++,
    avatar: CUSTOMER_EMOJIS[Math.floor(r() * CUSTOMER_EMOJIS.length)],
    order, // array of remaining itemIds
    originalCount: count,
    patience,
    maxPatience: patience
  };
  state.slots[openIdx] = cust;
  return cust;
}

export function startPrep(state, itemId, preferredSlot = -1) {
  if (state.status !== 'playing') return false;
  if (state.prep !== null) return false;
  if (!MENU.some((m) => m.id === itemId)) return false;

  // Find a customer wanting this item (preferred slot first, else lowest patience)
  let targetSlot = -1;
  if (
    preferredSlot >= 0 &&
    preferredSlot < state.slots.length &&
    state.slots[preferredSlot] &&
    state.slots[preferredSlot].order.includes(itemId)
  ) {
    targetSlot = preferredSlot;
  } else {
    let minPat = Infinity;
    for (let i = 0; i < state.slots.length; i++) {
      const c = state.slots[i];
      if (c && c.order.includes(itemId) && c.patience < minPat) {
        minPat = c.patience;
        targetSlot = i;
      }
    }
  }

  if (targetSlot < 0) {
    state.events.push({ type: 'mismatch', text: 'Nobody ordered that!' });
    return false;
  }

  state.prep = {
    itemId,
    progress: 0,
    duration: getPrepDuration(state),
    targetSlot
  };
  return true;
}

export function buyUpgrade(state, key) {
  const cost = getUpgradeCost(state, key);
  if (cost === null || state.coins < cost) return false;
  state.coins -= cost;
  state.upgrades[key] += 1;

  if (key === 'slots') {
    const newMax = getMaxSlots(state);
    while (state.slots.length < newMax) {
      state.slots.push(null);
    }
  }
  state.events.push({ type: 'upgrade', key, text: `${UPGRADES[key].name} Lv.${state.upgrades[key]}!` });
  return true;
}

function deliverPreparedItem(state, itemId, preferredSlot) {
  // Re-verify target customer is still there; fallback to most impatient matching customer
  let idx = preferredSlot;
  if (
    idx < 0 ||
    idx >= state.slots.length ||
    !state.slots[idx] ||
    !state.slots[idx].order.includes(itemId)
  ) {
    idx = -1;
    let minPat = Infinity;
    for (let i = 0; i < state.slots.length; i++) {
      const c = state.slots[i];
      if (c && c.order.includes(itemId) && c.patience < minPat) {
        minPat = c.patience;
        idx = i;
      }
    }
  }
  if (idx < 0) return;

  const cust = state.slots[idx];
  const orderIdx = cust.order.indexOf(itemId);
  cust.order.splice(orderIdx, 1);

  const spec = MENU.find((m) => m.id === itemId);
  const mult = getTipMultiplier(state);
  const fastRatio = cust.patience / cust.maxPatience;
  const speedTip = fastRatio >= 0.55 ? 0.35 : 0;
  const streakBonus = Math.min(0.4, state.streak * 0.04);
  const payout = Math.round(spec.basePrice * mult * (1 + speedTip + streakBonus));

  state.coins += payout;
  state.totalEarned += payout;

  if (cust.order.length === 0) {
    state.slots[idx] = null;
    state.served += 1;
    state.streak += 1;
    state.events.push({
      type: 'served',
      slot: idx,
      payout,
      fast: speedTip > 0,
      text: speedTip > 0 ? `+$${payout} FAST TIP!` : `+$${payout}`
    });
  } else {
    // Partial serve refreshes a little patience
    cust.patience = Math.min(cust.maxPatience, cust.patience + 3.5);
    state.events.push({
      type: 'item',
      slot: idx,
      payout,
      text: `+$${payout}`
    });
  }
}

export function stepShift(state, dt) {
  const stepDt = Math.min(0.05, Math.max(0, dt));
  state.events = [];

  if (state.status !== 'playing') return state;

  state.elapsed += stepDt;
  if (!state.endless) {
    state.timeLeft = Math.max(0, state.timeLeft - stepDt);
    if (state.timeLeft <= 0) {
      state.status = 'ended';
      state.prep = null;
      return state;
    }
  }

  // Advance prep bar
  if (state.prep) {
    state.prep.progress += stepDt;
    if (state.prep.progress >= state.prep.duration) {
      const done = state.prep;
      state.prep = null;
      deliverPreparedItem(state, done.itemId, done.targetSlot);
    }
  }

  // Decay patience for seated customers
  for (let i = 0; i < state.slots.length; i++) {
    const c = state.slots[i];
    if (!c) continue;
    c.patience -= stepDt;
    if (c.patience <= 0) {
      state.slots[i] = null;
      state.missed += 1;
      state.streak = 0;
      state.events.push({ type: 'missed', slot: i, text: 'Customer left!' });
    }
  }

  // Spawn customers dynamically to keep counter brisk
  const openCount = state.slots.filter((c) => c === null).length;
  if (openCount > 0) {
    state.spawnTimer -= stepDt;
    if (state.spawnTimer <= 0) {
      spawnCustomer(state);
      const baseInterval = Math.max(1.3, 3.1 - state.upgrades.slots * 0.45 - state.elapsed * 0.008);
      state.spawnTimer = baseInterval;
    }
  }

  return state;
}
