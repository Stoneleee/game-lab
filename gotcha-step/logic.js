export const STAGE_W = 640;
export const STAGE_H = 360;
export const PLAYER_W = 26;
export const PLAYER_H = 32;
export const MOVE_SPEED = 235;
export const GRAVITY = 1480;
export const JUMP_VEL = -530;
export const GOTCHA_DELAY = 0.62;

export const LEVELS = [
  {
    id: 1,
    name: 'Totally Normal Hallway',
    hint: 'Just walk to the green flag. Easy.',
    spawn: { x: 48, y: 248 },
    flag: { x: 565, y: 232, w: 28, h: 48 },
    platforms: [
      { id: 'f1', x: 0, y: 280, w: 250, h: 80 },
      { id: 'drop1', x: 250, y: 280, w: 96, h: 80, trap: 'drop-on-x', triggerX: 236, quip: 'Floor had other plans!' },
      { id: 'f2', x: 346, y: 280, w: 294, h: 80 }
    ],
    hazards: [],
    buttons: [],
    fakeFlags: []
  },
  {
    id: 2,
    name: 'Shy Flag',
    hint: 'One tiny jump. Totally fair.',
    spawn: { x: 44, y: 248 },
    flag: { x: 470, y: 232, w: 28, h: 48, shy: { triggerX: 395, targetX: 575, targetY: 232 } },
    platforms: [
      { id: 'f1', x: 0, y: 280, w: 220, h: 80 },
      { id: 'f2', x: 300, y: 280, w: 340, h: 80 }
    ],
    hazards: [
      { id: 's1', kind: 'popup-spike', x: 452, y: 262, w: 46, h: 18, triggerX: 395, delay: 0.06, quip: "Flag's got legs!" }
    ],
    buttons: [],
    fakeFlags: []
  },
  {
    id: 3,
    name: 'Free Win Button',
    hint: 'Oh look, a helpful button!',
    spawn: { x: 44, y: 248 },
    flag: { x: 570, y: 232, w: 28, h: 48 },
    platforms: [
      { id: 'f1', x: 0, y: 280, w: 640, h: 80 }
    ],
    hazards: [
      { id: 'c1', kind: 'crusher', x: 215, y: 40, w: 110, h: 52, targetY: 228, speed: 920, triggerButton: 'b1', quip: 'Never trust a free WIN!' }
    ],
    buttons: [
      { id: 'b1', x: 248, y: 270, w: 44, h: 10, label: 'WIN?' }
    ],
    fakeFlags: []
  },
  {
    id: 4,
    name: 'Keep Moving',
    hint: 'Nice sturdy stepping stones.',
    spawn: { x: 36, y: 248 },
    flag: { x: 572, y: 232, w: 28, h: 48 },
    platforms: [
      { id: 'f0', x: 0, y: 280, w: 120, h: 80 },
      { id: 'p1', x: 175, y: 280, w: 96, h: 80 },
      { id: 'p2', x: 325, y: 280, w: 96, h: 80 },
      { id: 'f3', x: 475, y: 280, w: 165, h: 80 }
    ],
    hazards: [
      { id: 'd1', kind: 'popup-spike', x: 185, y: 262, w: 76, h: 18, triggerX: 180, delay: 0.42, quip: 'Floor is lava on a timer!' },
      { id: 'd2', kind: 'popup-spike', x: 335, y: 262, w: 76, h: 18, triggerX: 330, delay: 0.36, quip: "Don't stop to admire the view!" }
    ],
    buttons: [],
    fakeFlags: []
  },
  {
    id: 5,
    name: 'Moving Gap',
    hint: 'Measure twice, jump once.',
    spawn: { x: 42, y: 248 },
    flag: { x: 572, y: 232, w: 28, h: 48 },
    platforms: [
      { id: 'f1', x: 0, y: 280, w: 255, h: 80 },
      { id: 'slide1', x: 340, y: 280, w: 100, h: 80, trap: 'slide-x', triggerX: 215, targetX: 255, speed: 680, quip: 'Gap relocated!' },
      { id: 'f2', x: 440, y: 280, w: 200, h: 80 }
    ],
    hazards: [],
    buttons: [],
    fakeFlags: []
  },
  {
    id: 6,
    name: 'Low Ceiling',
    hint: 'Watch your headroom.',
    spawn: { x: 42, y: 248 },
    flag: { x: 572, y: 232, w: 28, h: 48 },
    platforms: [
      { id: 'f1', x: 0, y: 280, w: 640, h: 80 },
      { id: 'ceil1', x: 290, y: 118, w: 92, h: 48, trap: 'drop-solid', triggerX: 252, targetY: 232, speed: 820, quip: 'Ceiling says hi!' }
    ],
    hazards: [],
    buttons: [],
    fakeFlags: []
  },
  {
    id: 7,
    name: "Fool's Gold",
    hint: 'Shiny means better, right?',
    spawn: { x: 42, y: 248 },
    flag: { x: 576, y: 232, w: 28, h: 48 },
    platforms: [
      { id: 'f1', x: 0, y: 280, w: 640, h: 80 }
    ],
    hazards: [
      { id: 's2', kind: 'popup-spike', x: 465, y: 262, w: 36, h: 18, triggerX: 430, delay: 0.02, quip: 'Bonus ambush!' }
    ],
    buttons: [],
    fakeFlags: [
      { id: 'ff1', x: 310, y: 232, w: 28, h: 48, quip: "Fool's gold! Try the humble one." }
    ]
  },
  {
    id: 8,
    name: 'Crumble Stairs',
    hint: 'Take the stairs to the penthouse.',
    spawn: { x: 38, y: 248 },
    flag: { x: 572, y: 122, w: 28, h: 48 },
    platforms: [
      { id: 'f0', x: 0, y: 280, w: 165, h: 80 },
      { id: 'st1', x: 195, y: 245, w: 80, h: 24 },
      { id: 'st2', x: 305, y: 208, w: 84, h: 24, trap: 'drop-delayed', triggerX: 300, delay: 0.32, quip: 'Stair warranty expired!' },
      { id: 'top', x: 425, y: 170, w: 215, h: 190 }
    ],
    hazards: [
      { id: 'sp1', kind: 'static-spike', x: 468, y: 152, w: 32, h: 18, quip: 'Mind the welcome mat!' }
    ],
    buttons: [],
    fakeFlags: []
  },
  {
    id: 9,
    name: 'Behind You!',
    hint: 'Do not look back. Just sprint.',
    spawn: { x: 86, y: 248 },
    flag: { x: 582, y: 232, w: 28, h: 48 },
    platforms: [
      { id: 'f1', x: 0, y: 280, w: 640, h: 80 }
    ],
    hazards: [
      { id: 'ch1', kind: 'chaser', x: -56, y: 190, w: 56, h: 90, triggerX: 135, speed: 185, quip: 'Too slow! It caught up!' },
      { id: 'sp1', kind: 'static-spike', x: 268, y: 262, w: 32, h: 18, quip: 'Tripped mid-sprint!' },
      { id: 'sp2', kind: 'static-spike', x: 432, y: 262, w: 32, h: 18, quip: 'So close!' }
    ],
    buttons: [],
    fakeFlags: []
  },
  {
    id: 10,
    name: 'Final Trust Test',
    hint: 'Hit the unlock switch, dodge the fine print.',
    spawn: { x: 36, y: 248 },
    flag: { x: 574, y: 232, w: 28, h: 48, shy: { triggerX: 495, targetX: 574, targetY: 162 } },
    platforms: [
      { id: 'f1', x: 0, y: 280, w: 270, h: 80 },
      { id: 'drop1', x: 270, y: 280, w: 92, h: 80, trap: 'drop-on-button', triggerButton: 'b_open', quip: 'Fine print: floor voids on click!' },
      { id: 'f2', x: 362, y: 280, w: 278, h: 80 },
      { id: 'gate', x: 498, y: 180, w: 20, h: 100, trap: 'open-on-button', triggerButton: 'b_open' },
      { id: 'perch', x: 548, y: 210, w: 92, h: 18 }
    ],
    hazards: [
      { id: 'sp_end', kind: 'popup-spike', x: 418, y: 262, w: 38, h: 18, triggerButton: 'b_open', delay: 0.1, quip: 'Bonus clause triggered!' }
    ],
    buttons: [
      { id: 'b_open', x: 180, y: 270, w: 46, h: 10, label: 'OPEN' }
    ],
    fakeFlags: []
  }
];

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function createLevelState(levelIndex = 0, deaths = 0) {
  const idx = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
  const lvl = LEVELS[idx];
  return {
    levelIndex: idx,
    level: lvl,
    deaths,
    status: 'playing', // 'playing' | 'gotcha' | 'won'
    gotchaTimer: 0,
    gotchaQuip: '',
    player: {
      x: lvl.spawn.x,
      y: lvl.spawn.y,
      w: PLAYER_W,
      h: PLAYER_H,
      vx: 0,
      vy: 0,
      onGround: false,
      coyote: 0,
      jumpBuf: 0,
      facing: 1
    },
    flag: {
      ...lvl.flag,
      moved: false
    },
    platforms: lvl.platforms.map((p) => ({
      ...p,
      origX: p.x,
      origY: p.y,
      triggered: false,
      timer: 0,
      fallen: false,
      open: false,
      solid: true
    })),
    hazards: lvl.hazards.map((h) => ({
      ...h,
      active: h.kind === 'static-spike',
      triggered: false,
      timer: 0
    })),
    buttons: lvl.buttons.map((b) => ({
      ...b,
      pressed: false
    })),
    fakeFlags: lvl.fakeFlags.map((f) => ({ ...f, popped: false }))
  };
}

function triggerDeath(state, quip) {
  state.status = 'gotcha';
  state.gotchaTimer = GOTCHA_DELAY;
  state.gotchaQuip = quip || 'Gotcha!';
  state.deaths += 1;
}

export function stepGame(state, input, dt) {
  const stepDt = Math.min(0.05, Math.max(0, dt));

  if (state.status === 'gotcha') {
    state.gotchaTimer -= stepDt;
    if (state.gotchaTimer <= 0 || input.skipGotcha) {
      return createLevelState(state.levelIndex, state.deaths);
    }
    return state;
  }

  if (state.status === 'won') {
    return state;
  }

  const p = state.player;
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  p.vx = moveDir * MOVE_SPEED;
  if (moveDir !== 0) p.facing = moveDir;

  if (input.jumpPressed) p.jumpBuf = 0.11;
  else p.jumpBuf = Math.max(0, p.jumpBuf - stepDt);

  if (p.onGround) p.coyote = 0.09;
  else p.coyote = Math.max(0, p.coyote - stepDt);

  if (p.jumpBuf > 0 && p.coyote > 0) {
    p.vy = JUMP_VEL;
    p.onGround = false;
    p.coyote = 0;
    p.jumpBuf = 0;
  }

  // Apply gravity
  p.vy = Math.min(920, p.vy + GRAVITY * stepDt);

  // Trigger checks based on player position & pressed buttons
  const pressedButtons = new Set(state.buttons.filter((b) => b.pressed).map((b) => b.id));
  const playerCenterX = p.x + p.w / 2;

  for (const plat of state.platforms) {
    if (plat.trap === 'drop-on-x' && !plat.triggered && playerCenterX >= plat.triggerX) {
      plat.triggered = true;
      plat.fallen = true;
      plat.solid = false;
    } else if (plat.trap === 'drop-delayed') {
      if (!plat.triggered && playerCenterX >= plat.triggerX && p.onGround) {
        plat.triggered = true;
      }
      if (plat.triggered && !plat.fallen) {
        plat.timer += stepDt;
        if (plat.timer >= plat.delay) {
          plat.fallen = true;
          plat.solid = false;
        }
      }
    } else if (plat.trap === 'drop-on-button' && pressedButtons.has(plat.triggerButton)) {
      plat.triggered = true;
      plat.fallen = true;
      plat.solid = false;
    } else if (plat.trap === 'open-on-button' && pressedButtons.has(plat.triggerButton)) {
      plat.triggered = true;
      plat.open = true;
      plat.solid = false;
    } else if (plat.trap === 'slide-x') {
      if (!plat.triggered && playerCenterX >= plat.triggerX) plat.triggered = true;
      if (plat.triggered && plat.x !== plat.targetX) {
        const dir = Math.sign(plat.targetX - plat.x);
        plat.x += dir * plat.speed * stepDt;
        if ((dir < 0 && plat.x <= plat.targetX) || (dir > 0 && plat.x >= plat.targetX)) {
          plat.x = plat.targetX;
        }
      }
    } else if (plat.trap === 'drop-solid') {
      if (!plat.triggered && playerCenterX >= plat.triggerX) plat.triggered = true;
      if (plat.triggered && plat.y < plat.targetY) {
        const prevBottom = plat.y + plat.h;
        plat.y = Math.min(plat.targetY, plat.y + plat.speed * stepDt);
        // Check crushing player while falling
        if (rectsOverlap(p, plat) && prevBottom <= p.y + 16) {
          triggerDeath(state, plat.quip);
          return state;
        }
      }
    }
    if (plat.fallen) {
      plat.y += 680 * stepDt;
    }
  }

  // Horizontal movement & solid collision
  p.x += p.vx * stepDt;
  p.x = Math.max(0, Math.min(STAGE_W - p.w, p.x));
  for (const plat of state.platforms) {
    if (!plat.solid) continue;
    if (rectsOverlap(p, plat)) {
      if (p.vx > 0) p.x = plat.x - p.w;
      else if (p.vx < 0) p.x = plat.x + plat.w;
    }
  }

  // Vertical movement & solid collision
  p.y += p.vy * stepDt;
  p.onGround = false;
  for (const plat of state.platforms) {
    if (!plat.solid) continue;
    if (rectsOverlap(p, plat)) {
      if (p.vy >= 0) {
        p.y = plat.y - p.h;
        p.vy = 0;
        p.onGround = true;
      } else {
        p.y = plat.y + plat.h;
        p.vy = 0;
      }
    }
  }

  // Pit fall death
  if (p.y > STAGE_H + 24) {
    const trapPlat = state.platforms.find((pl) => pl.triggered && pl.quip);
    triggerDeath(state, trapPlat ? trapPlat.quip : 'Watch that first step!');
    return state;
  }

  // Buttons
  for (const btn of state.buttons) {
    if (!btn.pressed && rectsOverlap(p, { x: btn.x, y: btn.y - 4, w: btn.w, h: btn.h + 4 })) {
      btn.pressed = true;
      pressedButtons.add(btn.id);
    }
  }

  // Shy flag
  if (state.flag.shy && !state.flag.moved && playerCenterX >= state.flag.shy.triggerX) {
    state.flag.moved = true;
  }
  if (state.flag.shy && state.flag.moved) {
    const tx = state.flag.shy.targetX;
    const ty = state.flag.shy.targetY;
    state.flag.x += (tx - state.flag.x) * Math.min(1, stepDt * 18);
    state.flag.y += (ty - state.flag.y) * Math.min(1, stepDt * 18);
    if (Math.abs(tx - state.flag.x) < 1) state.flag.x = tx;
    if (Math.abs(ty - state.flag.y) < 1) state.flag.y = ty;
  }

  // Fake flags
  for (const ff of state.fakeFlags) {
    if (rectsOverlap(p, ff)) {
      ff.popped = true;
      triggerDeath(state, ff.quip);
      return state;
    }
  }

  // Hazards
  for (const h of state.hazards) {
    if (h.kind === 'popup-spike') {
      const hitX = h.triggerX !== undefined && playerCenterX >= h.triggerX;
      const hitBtn = h.triggerButton !== undefined && pressedButtons.has(h.triggerButton);
      if (!h.triggered && (hitX || hitBtn)) h.triggered = true;
      if (h.triggered && !h.active) {
        h.timer += stepDt;
        if (h.timer >= (h.delay || 0)) h.active = true;
      }
    } else if (h.kind === 'crusher') {
      if (!h.triggered && pressedButtons.has(h.triggerButton)) {
        h.triggered = true;
        h.active = true;
      }
      if (h.triggered && h.y < h.targetY) {
        h.y = Math.min(h.targetY, h.y + h.speed * stepDt);
      }
    } else if (h.kind === 'chaser') {
      if (!h.triggered && playerCenterX >= h.triggerX) {
        h.triggered = true;
        h.active = true;
      }
      if (h.triggered) {
        h.x += h.speed * stepDt;
      }
    }

    if (h.active) {
      // Slightly forgiving hitbox (3px inset)
      const box = { x: h.x + 3, y: h.y + 3, w: Math.max(4, h.w - 6), h: Math.max(4, h.h - 3) };
      if (rectsOverlap(p, box)) {
        triggerDeath(state, h.quip);
        return state;
      }
    }
  }

  // Real Flag win check
  if (rectsOverlap(p, state.flag)) {
    state.status = 'won';
  }

  return state;
}
