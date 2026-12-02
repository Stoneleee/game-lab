export const VIEW_W = 640;
export const VIEW_H = 360;
export const GRAVITY = 880;
export const WHEEL_BASE = 48;
export const WHEEL_RADIUS = 13;

export const TRACKS = [
  {
    id: 1,
    name: 'Warmup Hills',
    desc: 'Feel the suspension and land flat off the kicker.',
    finishX: 1850,
    points: [
      [0, 275], [260, 275], [460, 240], [640, 275], [860, 275],
      [1020, 222], [1160, 285], [1420, 250], [1620, 275], [2050, 275]
    ],
    gaps: [],
    boulders: [],
    crates: [
      { x: 760 }, { x: 1320 }
    ]
  },
  {
    id: 2,
    name: 'Bridge Gap',
    desc: 'Hit full gas on the ramp to clear the canyon chasm.',
    finishX: 2050,
    points: [
      [0, 275], [320, 275], [560, 215], [640, 200],
      [810, 255], [1140, 265], [1340, 210], [1420, 198],
      [1580, 255], [2250, 255]
    ],
    gaps: [[645, 795], [1425, 1565]],
    boulders: [],
    crates: [{ x: 1050 }]
  },
  {
    id: 3,
    name: 'Crate Smash',
    desc: 'Plow through barrel stacks or launch clean over them.',
    finishX: 2100,
    points: [
      [0, 275], [320, 275], [520, 232], [720, 275], [980, 275],
      [1180, 225], [1360, 275], [1620, 240], [1820, 275], [2300, 275]
    ],
    gaps: [],
    boulders: [],
    crates: [
      { x: 420 }, { x: 446 }, { x: 860 }, { x: 886 },
      { x: 1460 }, { x: 1486 }, { x: 1750 }
    ]
  },
  {
    id: 4,
    name: 'Boulder Pass',
    desc: 'Time your jumps as boulders tumble down the ridge!',
    finishX: 2150,
    points: [
      [0, 275], [300, 275], [580, 230], [720, 255], [1080, 200],
      [1300, 265], [1620, 215], [1840, 270], [2350, 270]
    ],
    gaps: [],
    boulders: [
      { x: 1020, triggerX: 360, r: 20, vx: -175 },
      { x: 1620, triggerX: 980, r: 22, vx: -195 }
    ],
    crates: [{ x: 1380 }]
  },
  {
    id: 5,
    name: 'Double Chasm',
    desc: 'Balance your pitch in mid-air for two fast landings.',
    finishX: 2250,
    points: [
      [0, 275], [280, 275], [520, 205], [600, 192],
      [785, 252], [1050, 258], [1260, 198], [1340, 185],
      [1545, 248], [1820, 225], [2020, 265], [2450, 265]
    ],
    gaps: [[605, 775], [1345, 1530]],
    boulders: [{ x: 1960, triggerX: 1460, r: 19, vx: -165 }],
    crates: [{ x: 960 }]
  },
  {
    id: 6,
    name: 'Chaos Canyon',
    desc: 'Ramps, gaps, barrels, and boulders — full send to the finish!',
    finishX: 2450,
    points: [
      [0, 275], [280, 275], [500, 212], [580, 198],
      [755, 255], [1040, 225], [1240, 270], [1540, 200],
      [1620, 188], [1815, 252], [2120, 232], [2320, 268], [2650, 268]
    ],
    gaps: [[585, 745], [1625, 1800]],
    boulders: [
      { x: 1180, triggerX: 650, r: 20, vx: -175 },
      { x: 2250, triggerX: 1680, r: 22, vx: -200 }
    ],
    crates: [
      { x: 890 }, { x: 916 }, { x: 1360 }, { x: 1960 }
    ]
  }
];

export function normalizeAngle(rad) {
  const twoPi = Math.PI * 2;
  let a = ((rad % twoPi) + twoPi) % twoPi;
  if (a > Math.PI) a -= twoPi;
  return a;
}

export const CANYON_FLOOR_Y = VIEW_H + 600;

export function sampleTerrain(track, x) {
  const pts = track.points;
  const safeX = Number.isFinite(x) ? x : pts[0][0];

  let y = pts[pts.length - 1][1];
  let slope = 0;

  if (safeX <= pts[0][0]) {
    y = pts[0][1];
    slope = 0;
  } else {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      if (safeX >= x0 && safeX <= x1) {
        const t = (safeX - x0) / Math.max(1, x1 - x0);
        y = y0 + (y1 - y0) * t;
        slope = Math.atan2(y1 - y0, x1 - x0);
        break;
      }
    }
  }

  for (const [gStart, gEnd] of track.gaps) {
    if (safeX > gStart && safeX < gEnd) {
      return { y: Math.max(y, CANYON_FLOOR_Y), slope: 0, inGap: true };
    }
  }

  return { y, slope, inGap: false };
}

export function createTrackState(trackIndex = 0) {
  const idx = Math.max(0, Math.min(TRACKS.length - 1, trackIndex));
  const track = TRACKS[idx];
  const ground = sampleTerrain(track, 90);
  return {
    trackIndex: idx,
    track,
    status: 'playing', // 'playing' | 'crashed' | 'finished'
    crashReason: '',
    elapsed: 0,
    cameraX: 0,
    car: {
      x: 90,
      y: ground.y - 25,
      vx: 0,
      vy: 0,
      angle: 0,
      angVel: 0,
      wheelSpin: 0,
      grounded: true,
      frontGround: true,
      rearGround: true
    },
    boulders: track.boulders.map((b) => {
      const g = sampleTerrain(track, b.x);
      return { ...b, y: g.y - b.r, active: false, rot: 0 };
    }),
    crates: track.crates.map((c) => {
      const g = sampleTerrain(track, c.x);
      return { x: c.x, y: g.y - 14, w: 24, h: 24, vx: 0, vy: 0, angle: 0, hit: false };
    }),
    particles: []
  };
}

function spawnSparks(state, x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * (70 + (i % 3) * 45),
      vy: Math.sin(a) * (70 + (i % 3) * 45) - 60,
      life: 0.55,
      color
    });
  }
}

export function stepTrack(state, input, dt) {
  const stepDt = Math.min(0.035, Math.max(0, dt));

  // Update particles even after crash/finish
  for (const pt of state.particles) {
    pt.x += pt.vx * stepDt;
    pt.y += pt.vy * stepDt;
    pt.vy += 400 * stepDt;
    pt.life -= stepDt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);

  if (state.status !== 'playing') return state;
  state.elapsed += stepDt;

  const car = state.car;
  const gas = input.gas ? 1 : 0;
  const brake = input.brake ? 1 : 0;

  // Gravity
  car.vy += GRAVITY * stepDt;

  // Compute wheel world positions
  const cos = Math.cos(car.angle);
  const sin = Math.sin(car.angle);
  const halfBase = WHEEL_BASE / 2;
  const wheelOffsetY = 12;

  const rearX = car.x - cos * halfBase - sin * wheelOffsetY;
  const rearY = car.y - sin * halfBase + cos * wheelOffsetY;
  const frontX = car.x + cos * halfBase - sin * wheelOffsetY;
  const frontY = car.y + sin * halfBase + cos * wheelOffsetY;

  const rearG = sampleTerrain(state.track, rearX);
  const frontG = sampleTerrain(state.track, frontX);

  const MAX_GROUND_PEN = 40;
  const rearPen = (rearY + WHEEL_RADIUS) - rearG.y;
  const frontPen = (frontY + WHEEL_RADIUS) - frontG.y;

  car.rearGround = !rearG.inGap && rearPen >= -2 && rearPen <= MAX_GROUND_PEN;
  car.frontGround = !frontG.inGap && frontPen >= -2 && frontPen <= MAX_GROUND_PEN;
  car.grounded = car.rearGround || car.frontGround;

  if (!car.grounded && ((!frontG.inGap && frontPen > MAX_GROUND_PEN) || (!rearG.inGap && rearPen > MAX_GROUND_PEN))) {
    car.vx = 0;
  }

  if (car.grounded) {
    // Average slope & suspension lift (only from grounded wheels)
    const pen = Math.max(
      0,
      car.rearGround ? rearPen : 0,
      car.frontGround ? frontPen : 0
    );
    car.y -= pen * 0.85;
    if (car.vy > 0) car.vy *= 0.25;

    let targetSlope = car.angle;
    if (car.rearGround && car.frontGround) {
      targetSlope = Math.atan2(frontG.y - rearG.y, Math.max(10, frontX - rearX));
    } else if (car.rearGround) {
      targetSlope = rearG.slope;
    } else {
      targetSlope = frontG.slope;
    }

    const angleDiff = normalizeAngle(targetSlope - car.angle);
    car.angVel += angleDiff * 24 * stepDt;
    car.angVel *= Math.pow(0.08, stepDt);

    // Engine thrust along ground slope
    const thrust = (gas * 540 - brake * 360);
    car.vx += Math.cos(targetSlope) * thrust * stepDt;
    // Rolling drag & max speed cap
    car.vx *= Math.pow(0.55, stepDt);
    car.vx = Math.max(-200, Math.min(520, car.vx));

    // Align vertical velocity smoothly along slope when driving uphill/downhill
    const clampedSlope = Math.max(-1.2, Math.min(1.2, targetSlope));
    const slopeVy = Math.tan(clampedSlope) * car.vx;
    if (car.vy > slopeVy) {
      car.vy = slopeVy;
    }
  } else {
    // Mid-air pitch control (gas leans back, brake leans nose down)
    const tilt = (brake - gas) * 4.4;
    car.angVel += tilt * stepDt;
    car.angVel = Math.max(-4.5, Math.min(4.5, car.angVel));
    car.angVel *= Math.pow(0.6, stepDt);
  }

  car.x += car.vx * stepDt;
  car.y += car.vy * stepDt;
  car.angle = normalizeAngle(car.angle + car.angVel * stepDt);
  car.wheelSpin += (car.vx / WHEEL_RADIUS) * stepDt;

  if (car.x < 35) {
    car.x = 35;
    if (car.vx < 0) car.vx = 0;
  }

  // Roof crash check
  const roofX = car.x + Math.sin(car.angle) * 20;
  const roofY = car.y - Math.cos(car.angle) * 20;
  const roofG = sampleTerrain(state.track, roofX);
  if ((!roofG.inGap && roofY >= roofG.y - 2) || (car.grounded && Math.abs(car.angle) > 2.15)) {
    state.status = 'crashed';
    state.crashReason = 'Flipped the buggy!';
    spawnSparks(state, car.x, car.y, '#ff5c77', 16);
    return state;
  }

  // Chasm fall check
  if (car.y > VIEW_H + 140) {
    state.status = 'crashed';
    state.crashReason = 'Dropped into the canyon!';
    return state;
  }

  // Crates collision & physics
  for (const c of state.crates) {
    if (c.hit) {
      c.vy += GRAVITY * stepDt;
      c.x += c.vx * stepDt;
      c.y += c.vy * stepDt;
      c.angle += 7 * stepDt;
    } else if (Math.abs(car.x - c.x) < 34 && Math.abs(car.y - c.y) < 28) {
      c.hit = true;
      c.vx = Math.max(180, car.vx * 1.15);
      c.vy = -210;
      car.vx *= 0.86;
      spawnSparks(state, c.x, c.y, '#f59e0b', 8);
    }
  }

  // Rolling boulders
  for (const b of state.boulders) {
    if (!b.active && car.x >= b.triggerX) b.active = true;
    if (b.active) {
      b.x += b.vx * stepDt;
      const g = sampleTerrain(state.track, b.x);
      if (!g.inGap) {
        b.y = g.y - b.r;
      } else {
        b.y += 380 * stepDt;
      }
      b.rot += (b.vx / b.r) * stepDt;

      const dx = car.x - b.x;
      const dy = car.y - b.y;
      if (dx * dx + dy * dy < (b.r + 18) * (b.r + 18)) {
        state.status = 'crashed';
        state.crashReason = 'Flattened by a boulder!';
        spawnSparks(state, car.x, car.y, '#ffc857', 16);
        return state;
      }
    }
  }

  // Camera follow
  const targetCam = Math.max(0, car.x - 190);
  state.cameraX += (targetCam - state.cameraX) * Math.min(1, stepDt * 7);

  // Finish check
  if (car.x >= state.track.finishX) {
    state.status = 'finished';
    spawnSparks(state, car.x, car.y - 20, '#38e29d', 18);
  }

  return state;
}
