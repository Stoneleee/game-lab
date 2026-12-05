// Pure reward, convert, and clear-progress rules for SHARD PULSE v1.
// No DOM. Official packs never treat a missing ad callback as a grant.

import { SKILL_NODES } from './skills.js';

export const CORE_LEVEL_CAP = 63;
export const NODE_COUNT = 15;
export const OT_PROMPT_MS = 6000;

export const FREE_CLAIM_LIMITS = {
  double: 3,
  overtime: 5,
  laser: 1,
};

export const REWARD_COPY = {
  watch2x: 'WATCH AD · 2X RUN SHARDS',
  claim2x: 'CLAIM 2X RUN SHARDS',
  skip: 'SKIP',
  watchOt: 'WATCH AD · +15s OVERDRIVE',
  claimOt: 'CLAIM +15s',
  otSub: 'Skip to settle this run',
  watchLaser: 'WATCH AD · TRY 2 LASER TURRETS',
  claimLaser: 'TRY 2 LASER TURRETS',
  adFailed: 'Reward unavailable. Your run was not charged.',
  adSkipped: 'Ad skipped. No reward given.',
  convertPoor: 'Not enough banked shards.',
};

export function convertCost2X(runShards) {
  const n = Math.max(0, Math.floor(Number(runShards) || 0));
  return Math.max(5, Math.floor(n * 0.25));
}

export function convertCostOvertime(runShards) {
  const n = Math.max(0, Math.floor(Number(runShards) || 0));
  return Math.max(8, Math.floor(n * 0.15));
}

export function convertLabel(kind, cost) {
  if (kind === 'double') return `CONVERT · 2X (${cost} ◆)`;
  return `CONVERT · +15s (${cost} ◆)`;
}

export function countLevelsBought(levels) {
  if (!levels) return 0;
  let total = 0;
  for (const node of SKILL_NODES) {
    const lv = Math.floor(Number(levels[node.id]) || 0);
    if (lv > 0) total += Math.min(node.maxLevel, lv);
  }
  return total;
}

export function countNodesUnlocked(levels) {
  if (!levels) return 0;
  let total = 0;
  for (const node of SKILL_NODES) {
    if ((Number(levels[node.id]) || 0) >= 1) total += 1;
  }
  return total;
}

export function isCoreClear(levels) {
  return countLevelsBought(levels) >= CORE_LEVEL_CAP && countNodesUnlocked(levels) >= NODE_COUNT;
}

export function progressRatio(levels) {
  return countLevelsBought(levels) / CORE_LEVEL_CAP;
}

export function claimsRemaining(used, kind) {
  const limit = FREE_CLAIM_LIMITS[kind] || 0;
  const spent = Math.max(0, Math.floor(Number(used?.[kind]) || 0));
  return Math.max(0, limit - spent);
}

function watchLabel(kind) {
  if (kind === 'overtime') return REWARD_COPY.watchOt;
  if (kind === 'laser') return REWARD_COPY.watchLaser;
  return REWARD_COPY.watch2x;
}

function claimLabel(kind) {
  if (kind === 'overtime') return REWARD_COPY.claimOt;
  if (kind === 'laser') return REWARD_COPY.claimLaser;
  return REWARD_COPY.claim2x;
}

/**
 * Which reward buttons exist for one incentive.
 * Watch Ad is shown only when the pack has ads enabled (Y8, or a reserved CG Full switch).
 * Non-ad packs: Claim while free quota remains, else Convert when the pre-run bank can pay.
 * Laser never converts. An empty offer is hidden — no dead buttons.
 */
export function buildRewardOffer({ kind, pack, claimsLeft, preRunBank, runShards }) {
  const bank = Math.max(0, Math.floor(Number(preRunBank) || 0));
  const shards = Math.max(0, Math.floor(Number(runShards) || 0));
  const left = Math.max(0, Math.floor(Number(claimsLeft) || 0));
  const showWatch = Boolean(pack?.adsEnabled) && (pack.platform === 'y8' || pack.platform === 'crazygames');
  const cost = kind === 'laser' ? null : kind === 'overtime' ? convertCostOvertime(shards) : convertCost2X(shards);
  const canConvert = kind !== 'laser' && cost != null && bank >= cost;
  const actions = [];

  if (showWatch) {
    actions.push({ type: 'watch', label: watchLabel(kind) });
    if (canConvert) actions.push({ type: 'convert', label: convertLabel(kind, cost), cost });
    actions.push({ type: 'skip', label: REWARD_COPY.skip });
  } else if (left > 0) {
    actions.push({ type: 'claim', label: claimLabel(kind) });
    actions.push({ type: 'skip', label: REWARD_COPY.skip });
  } else if (canConvert) {
    actions.push({ type: 'convert', label: convertLabel(kind, cost), cost });
    actions.push({ type: 'skip', label: REWARD_COPY.skip });
  }

  return {
    visible: actions.length > 0,
    blocksPurchases: kind === 'double' && actions.length > 0,
    actions,
  };
}

/** Absolute timestamp when the +15s prompt may auto-Skip (shownAt + promptMs). */
export function overtimeAutoSkipAt(shownAt, now, promptMs = OT_PROMPT_MS) {
  const start = Number(shownAt);
  const ms = Math.max(0, Number(promptMs) || 0);
  if (!Number.isFinite(start)) return Number(now) || 0;
  return start + ms;
}

/** Milliseconds still required before auto-Skip, never negative. */
export function overtimeRemainingMs(shownAt, now, promptMs = OT_PROMPT_MS) {
  return Math.max(0, overtimeAutoSkipAt(shownAt, now, promptMs) - (Number(now) || 0));
}

/** True when auto-Skip must wait (ad in flight, or settings/legal covering the prompt). */
export function shouldDeferOvertimeAutoSkip({ rewardBusy = false, settingsOpen = false, legalOpen = false } = {}) {
  return Boolean(rewardBusy || settingsOpen || legalOpen);
}

/**
 * Values the top HUD should show for RUN and SHARDS (bank).
 * During post-run settle (phase tree, not in-run preview), RUN follows lastRunSummary
 * so a 2X Claim/Convert updates the bar immediately. Mid-run still uses runShards.
 */
export function hudDisplay(sim) {
  const settle = sim && sim.phase === 'tree' && !sim.inRunTreeOpen;
  const run =
    settle && sim.lastRunSummary
      ? Math.max(0, Math.floor(Number(sim.lastRunSummary.shards) || 0))
      : Math.max(0, Math.floor(Number(sim?.runShards) || 0));
  const bank = Math.max(0, Math.floor(Number(sim?.shards) || 0));
  return { run, bank };
}
