export const TOTAL_KICKS = 5;

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/**
 * Clamp player aim coordinates inside the goal mouth.
 * x: -0.92 (left post) .. +0.92 (right post)
 * y:  0.10 (low) .. 0.90 (under crossbar)
 */
export function clampTarget(x, y) {
  return {
    x: clamp(x, -0.92, 0.92),
    y: clamp(y, 0.1, 0.9),
  };
}

/**
 * Advance oscillating timing bar phase in [0, 1].
 * Uses a triangle wave tracked by `rawPhase` in [0, 2).
 */
export function advanceTiming(rawPhase, dt, kickIndex = 0) {
  const speed = 1.25 + Math.min(kickIndex, 8) * 0.11;
  const nextRaw = (rawPhase + dt * speed) % 2;
  const needle = nextRaw <= 1 ? nextRaw : 2 - nextRaw;
  return { rawPhase: nextRaw, needle };
}

/**
 * Grade timing needle position (0..1, center 0.5 is sweet spot).
 */
export function evaluateTiming(needle, kickIndex = 0) {
  const dist = Math.abs(needle - 0.5);
  const perfectHalf = Math.max(0.068, 0.098 - kickIndex * 0.005);
  const goodHalf = Math.max(0.19, 0.24 - kickIndex * 0.008);

  if (dist <= perfectHalf) {
    return { grade: 'perfect', spread: 0.02, speedBonus: 0.16, points: 150 };
  }
  if (dist <= goodHalf) {
    return { grade: 'good', spread: 0.11, speedBonus: 0.0, points: 100 };
  }
  return { grade: 'wild', spread: 0.34, speedBonus: -0.1, points: 60 };
}

/**
 * Compute keeper dive coordinates and effective glove reach.
 * Keeper gets slightly sharper across kicks, but perfect corner strikes remain beatable.
 */
export function computeKeeperDive(targetX, targetY, kickIndex = 0, rng = Math.random) {
  const readChance = Math.min(0.58, 0.28 + kickIndex * 0.065);
  const readsSide = rng() < readChance;

  let diveX;
  if (readsSide) {
    const sign = targetX === 0 ? (rng() < 0.5 ? -1 : 1) : Math.sign(targetX);
    diveX = clamp(sign * (0.38 + rng() * 0.44), -0.85, 0.85);
  } else {
    diveX = (rng() * 2 - 1) * 0.78;
  }

  const diveY = clamp(0.24 + rng() * 0.52, 0.18, 0.8);
  const baseReach = Math.min(0.36, 0.27 + kickIndex * 0.016);

  return { diveX, diveY, reach: baseReach };
}

/**
 * Resolve a single penalty strike.
 */
export function resolveShot({
  targetX,
  targetY,
  needle,
  kickIndex = 0,
  rng = Math.random,
}) {
  const aimed = clampTarget(targetX, targetY);
  const timing = evaluateTiming(needle, kickIndex);
  const keeper = computeKeeperDive(aimed.x, aimed.y, kickIndex, rng);

  // Scatter offset based on timing grade
  const offsetX = (rng() * 2 - 1) * timing.spread;
  const offsetY = (rng() * 2 - 1) * timing.spread + (timing.grade === 'wild' ? 0.12 : 0);

  const landX = aimed.x + offsetX;
  const landY = clamp(aimed.y + offsetY, 0.04, 1.24);

  // Check woodwork / miss
  const hitSidePost = Math.abs(landX) >= 0.94 && Math.abs(landX) <= 1.05 && landY <= 1.04;
  const hitCrossbar = landY >= 0.95 && landY <= 1.06 && Math.abs(landX) <= 1.02;
  const outWide = Math.abs(landX) > 1.05 || landY > 1.06;

  if (outWide) {
    return {
      outcome: 'miss',
      label: landY > 1.06 ? 'Over the Bar!' : 'Wide of the Post!',
      timing,
      keeper,
      landX: clamp(landX, -1.25, 1.25),
      landY: clamp(landY, 0.05, 1.22),
      points: 0,
      topBins: false,
    };
  }

  if (hitSidePost || hitCrossbar) {
    return {
      outcome: 'post',
      label: hitCrossbar ? 'Off the Crossbar!' : 'Clangs the Post!',
      timing,
      keeper,
      landX: clamp(landX, -1.0, 1.0),
      landY: clamp(landY, 0.06, 1.0),
      points: 0,
      topBins: false,
    };
  }

  // Check keeper save
  const dx = landX - keeper.diveX;
  const dy = (landY - keeper.diveY) * 1.15;
  const dist = Math.hypot(dx, dy);
  // Faster perfect shots shrink keeper's effective reach window
  const effectiveReach = Math.max(0.16, keeper.reach - timing.speedBonus * 0.55);

  if (dist <= effectiveReach) {
    return {
      outcome: 'saved',
      label: 'Keeper Save!',
      timing,
      keeper,
      landX,
      landY,
      points: 0,
      topBins: false,
    };
  }

  // Goal!
  const topBins = Math.abs(landX) >= 0.55 && landY >= 0.58;
  const bonus = topBins ? 75 : 0;
  return {
    outcome: 'goal',
    label: topBins ? 'TOP BINS! 🎯' : timing.grade === 'perfect' ? 'ROCKET GOAL!' : 'GOAL!',
    timing,
    keeper,
    landX,
    landY,
    points: timing.points + bonus,
    topBins,
  };
}

export function createMatchState(mode = 'round', totalKicks = TOTAL_KICKS, bestStreak = 0) {
  return {
    mode, // 'round' (5 kicks) | 'streak' (sudden death)
    totalKicks,
    kickIndex: 0,
    goals: 0,
    score: 0,
    streak: 0,
    bestStreak,
    history: [],
    finished: false,
    won: false,
  };
}

export function recordShotResult(state, shot) {
  const isGoal = shot.outcome === 'goal';
  const nextStreak = isGoal ? state.streak + 1 : 0;
  const streakBonus = isGoal && nextStreak >= 2 ? (nextStreak - 1) * 35 : 0;
  const nextGoals = state.goals + (isGoal ? 1 : 0);
  const nextScore = state.score + (isGoal ? shot.points + streakBonus : 0);
  const nextBestStreak = Math.max(state.bestStreak, nextStreak);
  const nextKickIndex = state.kickIndex + 1;
  const nextHistory = [...state.history, shot.outcome];

  let finished = false;
  let won = false;
  if (state.mode === 'round') {
    if (nextKickIndex >= state.totalKicks) {
      finished = true;
      won = nextGoals >= Math.ceil(state.totalKicks * 0.6); // 3+ out of 5 wins
    }
  } else {
    // Streak mode: ends on first miss/save/post
    if (!isGoal) {
      finished = true;
      won = nextGoals >= 3;
    }
  }

  return {
    ...state,
    kickIndex: nextKickIndex,
    goals: nextGoals,
    score: nextScore,
    streak: nextStreak,
    bestStreak: nextBestStreak,
    history: nextHistory,
    finished,
    won,
    lastStreakBonus: streakBonus,
  };
}
