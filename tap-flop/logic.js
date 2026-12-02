export const WORLD_W = 520;
export const WORLD_H = 440;
export const GRAVITY = 1280;
export const WATER_Y = 392;
export const BODY_W = 24;
export const BODY_H = 54;
export const FAIL_RETRY_LOCK = 0.28;

export function createRng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function normalizeAngle(rad) {
  const twoPi = Math.PI * 2;
  let a = ((rad % twoPi) + twoPi) % twoPi;
  if (a > Math.PI) a -= twoPi;
  return a;
}

export function classifyLanding(angleRad, dxFromPadCenter, padWidth) {
  const half = padWidth / 2;
  if (Math.abs(dxFromPadCenter) > half + 8) {
    return { ok: false, rating: 'SPLASH!', points: 0, quip: 'Missed the pad completely!' };
  }
  const absAngle = Math.abs(normalizeAngle(angleRad));
  if (absAngle <= 0.34) {
    return { ok: true, rating: 'CLEAN STICK!', points: 2, quip: 'Nailed the flip!' };
  }
  if (absAngle <= 0.68) {
    return { ok: true, rating: 'WOBBLY SAVE!', points: 1, quip: 'Barely kept upright!' };
  }
  if (absAngle >= 2.3) {
    return { ok: false, rating: 'HEADSTAND!', points: 0, quip: 'Landed straight on the noggin!' };
  }
  return {
    ok: false,
    rating: dxFromPadCenter < 0 ? 'FACEPLANT!' : 'BELLY FLOP!',
    points: 0,
    quip: 'Maximum flop, zero grace!'
  };
}

function makePad(index, prevPad, rng) {
  if (index === 0) {
    return { id: 0, x: 96, y: 295, w: 96, h: 16, bounce: 0 };
  }
  const gap = 125 + Math.min(75, index * 7) + (rng() - 0.5) * 32;
  const width = Math.max(66, 94 - index * 2.2);
  const y = Math.max(220, Math.min(315, prevPad.y + (rng() - 0.5) * 58));
  return { id: index, x: prevPad.x + gap, y, w: width, h: 16, bounce: 0 };
}

export function createRunState(seed = Date.now(), best = 0) {
  const rng = createRng(seed);
  const pads = [];
  for (let i = 0; i < 6; i++) {
    pads.push(makePad(i, pads[i - 1], rng));
  }
  const startPad = pads[0];
  return {
    seed,
    rng,
    phase: 'aiming', // 'aiming' | 'flying' | 'flopped'
    score: 0,
    streak: 0,
    best,
    padIndex: 0,
    pads,
    cameraX: 0,
    meterPhase: 0,
    meterValue: 0.5, // 0..1 oscillating; 0.5 is ideal center
    meterSpeed: 2.35,
    callout: '',
    calloutTimer: 0,
    flopTimer: 0,
    body: {
      x: startPad.x,
      y: startPad.y - BODY_H / 2,
      vx: 0,
      vy: 0,
      angle: 0,
      angVel: 0,
      squash: 1
    },
    particles: []
  };
}

export function launchFlip(state) {
  if (state.phase !== 'aiming') return false;
  const curPad = state.pads[state.padIndex];
  const nextPad = state.pads[state.padIndex + 1];
  const dx = nextPad.x - curPad.x;
  const dy = nextPad.y - curPad.y;

  // Sweet spot meterValue = 0.5 lands dead center with exactly 1 full flip (2*PI)
  const flightTime = 0.72;
  const idealVx = dx / flightTime;
  const idealVy = (dy - 0.5 * GRAVITY * flightTime * flightTime) / flightTime;

  const powerErr = (state.meterValue - 0.5) * 1.15; // -0.575 .. +0.575
  const scale = 1 + powerErr * 0.62;

  state.body.vx = idealVx * scale;
  state.body.vy = idealVy * (1 + powerErr * 0.25);
  // Angular velocity: at meterValue=0.5 -> exactly 2*PI / flightTime (clean full flip)
  state.body.angVel = ((Math.PI * 2) / flightTime) * (1 + powerErr * 1.15);
  state.body.squash = 1.25;
  curPad.bounce = 1;
  state.phase = 'flying';
  return true;
}

export function triggerFlop(state, rating, quip, bounceX = 0) {
  state.phase = 'flopped';
  state.flopTimer = 0;
  state.callout = rating;
  state.calloutTimer = 1.2;
  state.streak = 0;
  state.body.vx = bounceX || state.body.vx * 0.45 + 65;
  state.body.vy = -210;
  state.body.angVel = (state.body.angVel >= 0 ? 1 : -1) * 11.5;
  state.flopQuip = quip;
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * 2 * i) / 12;
    state.particles.push({
      x: state.body.x,
      y: state.body.y + 12,
      vx: Math.cos(a) * (80 + (i % 3) * 45),
      vy: Math.sin(a) * (80 + (i % 3) * 45) - 90,
      life: 0.65,
      color: i % 2 === 0 ? '#ff6b6b' : '#ffc857'
    });
  }
}

export function stepRun(state, dt) {
  const stepDt = Math.min(0.04, Math.max(0, dt));
  const b = state.body;

  // Update particles & pad bounce
  for (const pad of state.pads) {
    if (pad.bounce > 0) pad.bounce = Math.max(0, pad.bounce - stepDt * 5);
  }
  for (const pt of state.particles) {
    pt.x += pt.vx * stepDt;
    pt.y += pt.vy * stepDt;
    pt.vy += 420 * stepDt;
    pt.life -= stepDt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  if (state.calloutTimer > 0) state.calloutTimer = Math.max(0, state.calloutTimer - stepDt);
  b.squash += (1 - b.squash) * Math.min(1, stepDt * 12);

  if (state.phase === 'aiming') {
    state.meterPhase += stepDt * state.meterSpeed;
    state.meterValue = 0.5 + 0.5 * Math.sin(state.meterPhase);
    const targetCam = Math.max(0, state.pads[state.padIndex].x - 108);
    state.cameraX += (targetCam - state.cameraX) * Math.min(1, stepDt * 7);
    return state;
  }

  if (state.phase === 'flying') {
    const prevBottom = b.y + BODY_H / 2;
    b.vy += GRAVITY * stepDt;
    b.x += b.vx * stepDt;
    b.y += b.vy * stepDt;
    b.angle += b.angVel * stepDt;

    const targetCam = Math.max(state.cameraX, b.x - 180);
    state.cameraX += (targetCam - state.cameraX) * Math.min(1, stepDt * 6);

    const newBottom = b.y + BODY_H / 2;
    const nextPad = state.pads[state.padIndex + 1];

    // Check landing on next pad when descending
    if (b.vy > 0 && prevBottom <= nextPad.y + 12 && newBottom >= nextPad.y) {
      const dx = b.x - nextPad.x;
      if (Math.abs(dx) <= nextPad.w / 2 + 12) {
        const res = classifyLanding(b.angle, dx, nextPad.w);
        if (res.ok) {
          b.y = nextPad.y - BODY_H / 2;
          b.vx = 0;
          b.vy = 0;
          b.angle = 0;
          b.angVel = 0;
          b.squash = 0.72;
          nextPad.bounce = 1;
          state.padIndex += 1;
          state.streak += 1;
          state.score += res.points;
          if (state.score > state.best) state.best = state.score;
          state.callout = res.rating;
          state.calloutTimer = 0.9;
          state.phase = 'aiming';
          state.meterSpeed = Math.min(4.2, 2.35 + state.padIndex * 0.14);
          state.meterPhase = -Math.PI / 2; // starts gently from left side

          // Ensure enough upcoming pads
          while (state.pads.length <= state.padIndex + 4) {
            state.pads.push(makePad(state.pads.length, state.pads[state.pads.length - 1], state.rng));
          }

          for (let i = 0; i < 10; i++) {
            state.particles.push({
              x: b.x + (i - 5) * 4,
              y: nextPad.y,
              vx: (i - 5) * 28,
              vy: -130 - (i % 3) * 35,
              life: 0.55,
              color: res.points === 2 ? '#38e29d' : '#60a5fa'
            });
          }
          return state;
        }
        // Hilarious pad bonk flop!
        b.y = nextPad.y - BODY_H / 2;
        triggerFlop(state, res.rating, res.quip, dx < 0 ? -95 : 115);
        return state;
      }
    }

    // Water splash
    if (b.y > WATER_Y) {
      b.y = WATER_Y;
      triggerFlop(state, 'SPLASH!', 'Straight into the drink!', b.vx * 0.25);
    }
    return state;
  }

  // Flopped ragdoll tumble
  state.flopTimer += stepDt;
  b.vy += GRAVITY * 0.85 * stepDt;
  b.x += b.vx * stepDt;
  b.y += b.vy * stepDt;
  b.angle += b.angVel * stepDt;
  if (b.y > WATER_Y + 26) {
    b.y = WATER_Y + 26;
    b.vy *= -0.35;
    b.vx *= 0.72;
    b.angVel *= 0.65;
  }
  return state;
}
