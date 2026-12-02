export const PHYSICS = {
  gravity: 1480,
  runSpeed: 260,
  groundAccel: 2200,
  airAccel: 1550,
  groundFriction: 2100,
  airFriction: 320,
  jumpVy: -560,
  springVy: -760,
  jumpCutMult: 0.52,
  coyoteTime: 0.115,
  jumpBuffer: 0.125,
  maxFall: 820,
  playerW: 24,
  playerH: 30,
};

/**
 * 12 complete, fair, escalating classic platformer stages.
 * Coordinates: world Y=360 is canvas bottom (pit death at Y > 410).
 * Max normal jump height ~106px, comfortable flat gap <= 145px.
 */
export const LEVELS = [
  {
    name: 'Morning Meadow',
    width: 1120,
    spawn: { x: 48, y: 260 },
    goal: { x: 1030, y: 240 },
    platforms: [
      { x: 0, y: 300, w: 300, h: 60 },
      { x: 375, y: 280, w: 190, h: 80 },
      { x: 645, y: 255, w: 170, h: 105 },
      { x: 895, y: 280, w: 225, h: 80 },
    ],
    spikes: [],
    springs: [],
    movers: [],
    gems: [
      { x: 455, y: 240 },
      { x: 725, y: 215 },
    ],
  },
  {
    name: 'Stepping Stones',
    width: 1240,
    spawn: { x: 44, y: 260 },
    goal: { x: 1150, y: 210 },
    platforms: [
      { x: 0, y: 300, w: 210, h: 60 },
      { x: 295, y: 270, w: 110, h: 24 },
      { x: 490, y: 235, w: 110, h: 24 },
      { x: 690, y: 270, w: 120, h: 24 },
      { x: 895, y: 240, w: 110, h: 24 },
      { x: 1080, y: 250, w: 160, h: 110 },
    ],
    spikes: [],
    springs: [],
    movers: [],
    gems: [
      { x: 350, y: 232 },
      { x: 545, y: 196 },
      { x: 950, y: 202 },
    ],
  },
  {
    name: 'Spike Crossing',
    width: 1280,
    spawn: { x: 44, y: 260 },
    goal: { x: 1190, y: 260 },
    platforms: [
      { x: 0, y: 300, w: 460, h: 60 },
      { x: 545, y: 280, w: 310, h: 80 },
      { x: 940, y: 300, w: 340, h: 60 },
    ],
    spikes: [
      { x: 240, y: 284, w: 42, h: 16 },
      { x: 670, y: 264, w: 48, h: 16 },
      { x: 1030, y: 284, w: 48, h: 16 },
    ],
    springs: [],
    movers: [],
    gems: [
      { x: 261, y: 238 },
      { x: 694, y: 218 },
      { x: 1054, y: 238 },
    ],
  },
  {
    name: 'High Ridge',
    width: 1220,
    spawn: { x: 44, y: 260 },
    goal: { x: 1130, y: 120 },
    platforms: [
      { x: 0, y: 300, w: 260, h: 60 },
      { x: 290, y: 245, w: 140, h: 22 },
      { x: 485, y: 195, w: 150, h: 22 },
      { x: 700, y: 235, w: 160, h: 22 },
      { x: 900, y: 160, w: 320, h: 200 },
    ],
    spikes: [{ x: 545, y: 179, w: 32, h: 16 }],
    springs: [{ x: 805, y: 221, w: 32, h: 14 }],
    movers: [],
    gems: [
      { x: 360, y: 205 },
      { x: 820, y: 135 },
    ],
  },
  {
    name: 'Moving Bridges',
    width: 1320,
    spawn: { x: 44, y: 260 },
    goal: { x: 1230, y: 240 },
    platforms: [
      { x: 0, y: 300, w: 230, h: 60 },
      { x: 610, y: 270, w: 150, h: 90 },
      { x: 1130, y: 280, w: 190, h: 80 },
    ],
    spikes: [{ x: 670, y: 254, w: 34, h: 16 }],
    springs: [],
    movers: [
      { x: 290, y: 285, w: 104, h: 18, axis: 'x', range: 170, speed: 1.5, phase: 0 },
      { x: 820, y: 265, w: 104, h: 18, axis: 'x', range: 175, speed: 1.75, phase: 1.6 },
    ],
    gems: [
      { x: 425, y: 240 },
      { x: 955, y: 220 },
    ],
  },
  {
    name: 'Canyon Leap',
    width: 1400,
    spawn: { x: 44, y: 240 },
    goal: { x: 1310, y: 240 },
    platforms: [
      { x: 0, y: 280, w: 220, h: 80 },
      { x: 335, y: 280, w: 130, h: 80 },
      { x: 585, y: 250, w: 120, h: 110 },
      { x: 825, y: 280, w: 150, h: 80 },
      { x: 1090, y: 255, w: 95, h: 22 },
      { x: 1245, y: 280, w: 155, h: 80 },
    ],
    spikes: [{ x: 882, y: 264, w: 36, h: 16 }],
    springs: [],
    movers: [],
    gems: [
      { x: 278, y: 230 },
      { x: 525, y: 210 },
      { x: 1135, y: 215 },
    ],
  },
  {
    name: 'Twin Spires',
    width: 1360,
    spawn: { x: 44, y: 260 },
    goal: { x: 1270, y: 240 },
    platforms: [
      { x: 0, y: 300, w: 200, h: 60 },
      { x: 240, y: 235, w: 100, h: 20 },
      { x: 380, y: 170, w: 120, h: 190 },
      { x: 590, y: 270, w: 160, h: 90 },
      { x: 810, y: 205, w: 100, h: 20 },
      { x: 950, y: 145, w: 120, h: 215 },
      { x: 1165, y: 280, w: 195, h: 80 },
    ],
    spikes: [
      { x: 645, y: 254, w: 42, h: 16 },
      { x: 992, y: 129, w: 34, h: 16 },
    ],
    springs: [],
    movers: [],
    gems: [
      { x: 440, y: 130 },
      { x: 1009, y: 92 },
    ],
  },
  {
    name: 'Spring Valley',
    width: 1440,
    spawn: { x: 44, y: 260 },
    goal: { x: 1345, y: 145 },
    platforms: [
      { x: 0, y: 300, w: 230, h: 60 },
      { x: 320, y: 300, w: 140, h: 60 },
      { x: 560, y: 185, w: 150, h: 22 },
      { x: 785, y: 295, w: 165, h: 65 },
      { x: 1045, y: 185, w: 130, h: 22 },
      { x: 1255, y: 185, w: 185, h: 175 },
    ],
    spikes: [
      { x: 330, y: 284, w: 42, h: 16 },
      { x: 800, y: 279, w: 48, h: 16 },
    ],
    springs: [
      { x: 412, y: 286, w: 32, h: 14 },
      { x: 895, y: 281, w: 32, h: 14 },
    ],
    movers: [],
    gems: [
      { x: 470, y: 155 },
      { x: 965, y: 145 },
      { x: 1110, y: 145 },
    ],
  },
  {
    name: 'Clockwork Ledges',
    width: 1480,
    spawn: { x: 44, y: 260 },
    goal: { x: 1385, y: 200 },
    platforms: [
      { x: 0, y: 300, w: 200, h: 60 },
      { x: 590, y: 245, w: 120, h: 22 },
      { x: 1085, y: 240, w: 110, h: 22 },
      { x: 1300, y: 240, w: 180, h: 120 },
    ],
    spikes: [{ x: 635, y: 229, w: 32, h: 16 }],
    springs: [],
    movers: [
      { x: 255, y: 280, w: 96, h: 18, axis: 'x', range: 170, speed: 1.85, phase: 0 },
      { x: 780, y: 245, w: 96, h: 18, axis: 'y', range: 65, speed: 2.1, phase: 0.7 },
      { x: 925, y: 240, w: 92, h: 18, axis: 'y', range: 65, speed: 2.1, phase: 3.1 },
    ],
    gems: [
      { x: 390, y: 235 },
      { x: 828, y: 168 },
      { x: 970, y: 168 },
    ],
  },
  {
    name: 'Skyway Run',
    width: 1560,
    spawn: { x: 44, y: 240 },
    goal: { x: 1465, y: 190 },
    platforms: [
      { x: 0, y: 280, w: 200, h: 80 },
      { x: 295, y: 255, w: 95, h: 20 },
      { x: 485, y: 230, w: 95, h: 20 },
      { x: 675, y: 255, w: 140, h: 20 },
      { x: 910, y: 215, w: 95, h: 20 },
      { x: 1100, y: 240, w: 140, h: 20 },
      { x: 1345, y: 230, w: 215, h: 130 },
    ],
    spikes: [
      { x: 728, y: 239, w: 34, h: 16 },
      { x: 1152, y: 224, w: 34, h: 16 },
    ],
    springs: [],
    movers: [],
    gems: [
      { x: 342, y: 215 },
      { x: 532, y: 190 },
      { x: 958, y: 175 },
    ],
  },
  {
    name: 'Obsidian Pass',
    width: 1560,
    spawn: { x: 44, y: 260 },
    goal: { x: 1465, y: 170 },
    platforms: [
      { x: 0, y: 300, w: 190, h: 60 },
      { x: 285, y: 275, w: 155, h: 85 },
      { x: 535, y: 235, w: 135, h: 22 },
      { x: 765, y: 290, w: 160, h: 70 },
      { x: 1035, y: 185, w: 120, h: 22 },
      { x: 1245, y: 210, w: 315, h: 150 },
    ],
    spikes: [
      { x: 342, y: 259, w: 42, h: 16 },
      { x: 585, y: 219, w: 34, h: 16 },
      { x: 785, y: 274, w: 48, h: 16 },
      { x: 1315, y: 194, w: 42, h: 16 },
    ],
    springs: [{ x: 878, y: 276, w: 32, h: 14 }],
    movers: [],
    gems: [
      { x: 363, y: 214 },
      { x: 960, y: 150 },
      { x: 1336, y: 148 },
    ],
  },
  {
    name: 'Summit Crown',
    width: 1680,
    spawn: { x: 44, y: 260 },
    goal: { x: 1580, y: 130 },
    platforms: [
      { x: 0, y: 300, w: 190, h: 60 },
      { x: 285, y: 260, w: 115, h: 22 },
      { x: 670, y: 255, w: 145, h: 105 },
      { x: 910, y: 285, w: 140, h: 75 },
      { x: 1150, y: 170, w: 120, h: 22 },
      { x: 1490, y: 170, w: 190, h: 190 },
    ],
    spikes: [
      { x: 722, y: 239, w: 38, h: 16 },
      { x: 925, y: 269, w: 40, h: 16 },
    ],
    springs: [{ x: 1004, y: 271, w: 32, h: 14 }],
    movers: [
      { x: 445, y: 255, w: 94, h: 18, axis: 'x', range: 100, speed: 1.9, phase: 0 },
      { x: 1300, y: 180, w: 92, h: 18, axis: 'x', range: 85, speed: 2.0, phase: 1.2 },
    ],
    gems: [
      { x: 342, y: 220 },
      { x: 742, y: 192 },
      { x: 1210, y: 130 },
    ],
  },
];

export function aabbOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function getMoverRect(mover, time) {
  const offset = Math.sin(time * mover.speed + (mover.phase || 0)) * (mover.range / 2);
  if (mover.axis === 'y') {
    return { x: mover.x, y: mover.y + offset, w: mover.w, h: mover.h };
  }
  return { x: mover.x + offset, y: mover.y, w: mover.w, h: mover.h };
}

export function createLevelState(levelIndex) {
  const idx = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
  const def = LEVELS[idx];
  return {
    levelIndex: idx,
    def,
    time: 0,
    status: 'playing', // 'playing' | 'won' | 'dead'
    cameraX: 0,
    player: {
      x: def.spawn.x,
      y: def.spawn.y,
      w: PHYSICS.playerW,
      h: PHYSICS.playerH,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      jumpHeld: false,
    },
    movers: def.movers.map((m) => {
      const r = getMoverRect(m, 0);
      return { ...m, cx: r.x, cy: r.y, dx: 0, dy: 0 };
    }),
    collectedGems: def.gems.map(() => false),
    gemsCount: 0,
  };
}

/**
 * Advance simulation by dt seconds with player input.
 * input: { left: boolean, right: boolean, jumpPressed: boolean, jumpHeld: boolean }
 */
export function stepLevel(state, input, dt) {
  if (state.status !== 'playing') return { state, events: [] };
  const clampedDt = Math.min(0.035, Math.max(0.001, dt));
  const events = [];
  const p = { ...state.player };
  const time = state.time + clampedDt;

  // Update moving platforms and compute per-frame delta
  const movers = state.movers.map((m) => {
    const next = getMoverRect(m, time);
    return { ...m, dx: next.x - m.cx, dy: next.y - m.cy, cx: next.x, cy: next.y };
  });

  // Carry player if standing on a moving platform
  if (p.grounded) {
    const footProbe = { x: p.x + 2, y: p.y + p.h, w: p.w - 4, h: 4 };
    for (const m of movers) {
      const prevRect = { x: m.cx - m.dx, y: m.cy - m.dy, w: m.w, h: m.h };
      if (aabbOverlap(footProbe, prevRect)) {
        p.x += m.dx;
        p.y += m.dy;
        break;
      }
    }
  }

  // Horizontal movement
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0) {
    p.facing = moveDir;
    const accel = p.grounded ? PHYSICS.groundAccel : PHYSICS.airAccel;
    p.vx += moveDir * accel * clampedDt;
    if (Math.abs(p.vx) > PHYSICS.runSpeed) {
      p.vx = Math.sign(p.vx) * PHYSICS.runSpeed;
    }
  } else {
    const fric = p.grounded ? PHYSICS.groundFriction : PHYSICS.airFriction;
    if (Math.abs(p.vx) <= fric * clampedDt) p.vx = 0;
    else p.vx -= Math.sign(p.vx) * fric * clampedDt;
  }

  // Coyote time & jump buffer
  if (p.grounded) {
    p.coyoteTimer = PHYSICS.coyoteTime;
  } else {
    p.coyoteTimer = Math.max(0, p.coyoteTimer - clampedDt);
  }

  if (input.jumpPressed) {
    p.jumpBufferTimer = PHYSICS.jumpBuffer;
  } else {
    p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - clampedDt);
  }

  if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
    p.vy = PHYSICS.jumpVy;
    p.grounded = false;
    p.coyoteTimer = 0;
    p.jumpBufferTimer = 0;
    events.push('jump');
  }

  // Variable jump height cut when jump button is released ascending
  if (!input.jumpHeld && p.jumpHeld && p.vy < -160) {
    p.vy *= PHYSICS.jumpCutMult;
  }
  p.jumpHeld = Boolean(input.jumpHeld);

  // Gravity (slight apex float near peak)
  const gravScale = Math.abs(p.vy) < 90 && !p.grounded ? 0.82 : 1;
  p.vy = Math.min(PHYSICS.maxFall, p.vy + PHYSICS.gravity * gravScale * clampedDt);

  const solids = [
    ...state.def.platforms,
    ...movers.map((m) => ({ x: m.cx, y: m.cy, w: m.w, h: m.h })),
  ];

  // Move X and resolve
  p.x += p.vx * clampedDt;
  if (p.x < 0) {
    p.x = 0;
    p.vx = 0;
  }
  if (p.x + p.w > state.def.width) {
    p.x = state.def.width - p.w;
    p.vx = 0;
  }
  for (const s of solids) {
    if (aabbOverlap(p, s)) {
      if (p.vx > 0) p.x = s.x - p.w;
      else if (p.vx < 0) p.x = s.x + s.w;
      p.vx = 0;
    }
  }

  // Move Y and resolve
  p.y += p.vy * clampedDt;
  p.grounded = false;
  for (const s of solids) {
    if (aabbOverlap(p, s)) {
      if (p.vy > 0) {
        p.y = s.y - p.h;
        p.vy = 0;
        p.grounded = true;
      } else if (p.vy < 0) {
        p.y = s.y + s.h;
        p.vy = 0;
      }
    }
  }

  // Bounce springs
  for (const sp of state.def.springs) {
    if (aabbOverlap(p, sp) && p.vy >= -40) {
      p.vy = PHYSICS.springVy;
      p.grounded = false;
      p.coyoteTimer = 0;
      events.push('spring');
    }
  }

  // Gems collection
  const collectedGems = [...state.collectedGems];
  let gemsCount = state.gemsCount;
  state.def.gems.forEach((g, idx) => {
    if (!collectedGems[idx]) {
      const box = { x: g.x - 10, y: g.y - 10, w: 20, h: 20 };
      if (aabbOverlap(p, box)) {
        collectedGems[idx] = true;
        gemsCount += 1;
        events.push('gem');
      }
    }
  });

  // Hazards: pit or spikes (slightly forgiving spike hitbox)
  let status = 'playing';
  if (p.y > 410) {
    status = 'dead';
    events.push('dead');
  } else {
    for (const sk of state.def.spikes) {
      const hurt = { x: sk.x + 4, y: sk.y + 4, w: Math.max(4, sk.w - 8), h: sk.h - 4 };
      if (aabbOverlap(p, hurt)) {
        status = 'dead';
        events.push('dead');
        break;
      }
    }
  }

  // Goal flag check
  if (status === 'playing') {
    const flagBox = { x: state.def.goal.x - 8, y: state.def.goal.y - 26, w: 28, h: 66 };
    if (aabbOverlap(p, flagBox)) {
      status = 'won';
      events.push('win');
    }
  }

  // Smooth horizontal camera follow (viewport 640 wide)
  const targetCam = Math.max(0, Math.min(state.def.width - 640, p.x - 240));
  const cameraX = state.cameraX + (targetCam - state.cameraX) * Math.min(1, clampedDt * 9);

  return {
    state: {
      ...state,
      time,
      status,
      cameraX,
      player: p,
      movers,
      collectedGems,
      gemsCount,
    },
    events,
  };
}
