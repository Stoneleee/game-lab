import {
  MAP_HEIGHT,
  MAP_WIDTH,
  NOOKS,
  SEEKER_CONE_HALF_ANGLE,
  SEEKER_CONE_RANGE,
  WALLS,
  createHideNookState,
  findNearestNook,
  stepHideNook,
  triggerPlayerAction,
} from './logic.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const btnModeHide = document.getElementById('btn-mode-hide');
const btnModeSeek = document.getElementById('btn-mode-seek');
const hudRole = document.getElementById('hud-role');
const hudGoalLabel = document.getElementById('hud-goal-label');
const hudGoal = document.getElementById('hud-goal');
const hudTime = document.getElementById('hud-time');
const statusBanner = document.getElementById('status-banner');

const endOverlay = document.getElementById('end-overlay');
const endTitle = document.getElementById('end-title');
const endDesc = document.getElementById('end-desc');
const btnRematch = document.getElementById('btn-rematch');
const btnSwapRole = document.getElementById('btn-swap-role');
const btnAction = document.getElementById('btn-action');
const btnRestart = document.getElementById('btn-restart');
const btnMute = document.getElementById('btn-mute');
const stickPad = document.getElementById('stick-pad');
const stickKnob = document.getElementById('stick-knob');

let currentMode = 'hide';
let state = createHideNookState(currentMode);
let prevPhase = state.phase;
let muted = false;
let audioCtx = null;

const keys = new Set();
const stick = { active: false, pointerId: null, x: 0, y: 0 };

function playTone(freq, dur = 0.1, type = 'sine', vol = 0.05) {
  if (muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch {
    // Ignore audio context block before user gesture
  }
}

function startRound(mode = currentMode) {
  currentMode = mode;
  state = createHideNookState(mode);
  prevPhase = state.phase;
  endOverlay.hidden = true;
  btnModeHide.classList.toggle('active', mode === 'hide');
  btnModeSeek.classList.toggle('active', mode === 'seek');
  updateHud();
}

function updateHud() {
  hudRole.textContent = state.mode === 'hide' ? 'HIDER' : 'SEEKER';
  if (state.mode === 'hide') {
    hudGoalLabel.textContent = 'Cover';
    if (state.phase === 'prep') {
      hudGoal.textContent = `Prep ${Math.ceil(state.prepLeft)}s`;
    } else {
      hudGoal.textContent = state.player.hiddenNookId ? 'Hidden' : 'Exposed';
    }
    btnAction.textContent = state.player.hiddenNookId ? 'STEP OUT (Space)' : 'HIDE IN NOOK (Space)';
  } else {
    hudGoalLabel.textContent = 'Found';
    hudGoal.textContent = `${state.foundCount} / ${state.hiders.length}`;
    btnAction.textContent = 'CHECK NOOK (Space)';
  }
  hudTime.textContent = `${Math.ceil(state.timeLeft)}s`;
  statusBanner.textContent = state.message;

  if ((state.phase === 'won' || state.phase === 'lost') && prevPhase !== state.phase) {
    endTitle.textContent = state.phase === 'won' ? 'You Won!' : (state.mode === 'hide' ? 'Busted!' : 'Time Up!');
    endDesc.textContent = state.message;
    btnSwapRole.textContent = state.mode === 'hide' ? 'Try Seeking' : 'Try Hiding';
    endOverlay.hidden = false;
    playTone(state.phase === 'won' ? 620 : 190, 0.25, 'triangle', 0.07);
  }
  prevPhase = state.phase;
}

function drawVisionCone(ox, oy, facing, range, halfAngle, fill) {
  const rays = 26;
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  for (let i = 0; i <= rays; i++) {
    const a = facing - halfAngle + (halfAngle * 2 * i) / rays;
    // Raymarch against walls for crisp clipped light cone
    let dist = 0;
    const stepSize = 6;
    while (dist < range) {
      dist += stepSize;
      const rx = ox + Math.cos(a) * dist;
      const ry = oy + Math.sin(a) * dist;
      let hit = false;
      for (const w of WALLS) {
        if (rx >= w.x && rx <= w.x + w.w && ry >= w.y && ry <= w.y + w.h) {
          hit = true;
          break;
        }
      }
      if (hit) break;
    }
    ctx.lineTo(ox + Math.cos(a) * dist, oy + Math.sin(a) * dist);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawCartoonActor(x, y, color, facing, label, opts = {}) {
  ctx.save();
  ctx.translate(x, y);
  if (opts.hidden) ctx.globalAlpha = 0.55;

  // Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 11, 13, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body circle
  ctx.fillStyle = color;
  ctx.strokeStyle = opts.ring || '#18181b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Expressive eyes shifted toward facing direction
  const ex = Math.cos(facing) * 3.5;
  const ey = Math.sin(facing) * 3.5;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ex - 3.5, ey - 1.5, 3, 0, Math.PI * 2);
  ctx.arc(ex + 3.5, ey - 1.5, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(ex - 3, ey - 1.5, 1.5, 0, Math.PI * 2);
  ctx.arc(ex + 4, ey - 1.5, 1.5, 0, Math.PI * 2);
  ctx.fill();

  if (label) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, -17);
  }
  ctx.restore();
}

function draw() {
  // Warm wooden loft floorboards
  ctx.fillStyle = '#e7d2b5';
  ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
  ctx.strokeStyle = 'rgba(139, 98, 57, 0.16)';
  ctx.lineWidth = 1;
  for (let y = 20; y < MAP_HEIGHT; y += 22) {
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(MAP_WIDTH - 16, y);
    ctx.stroke();
  }

  // Four distinct colorful room rugs
  const rugs = [
    { x: 46, y: 46, w: 230, h: 132, color: 'rgba(59, 130, 246, 0.16)' },
    { x: 356, y: 46, w: 238, h: 132, color: 'rgba(236, 72, 153, 0.14)' },
    { x: 46, y: 244, w: 230, h: 132, color: 'rgba(16, 185, 129, 0.16)' },
    { x: 356, y: 244, w: 238, h: 132, color: 'rgba(139, 92, 246, 0.15)' },
  ];
  for (const rug of rugs) {
    ctx.fillStyle = rug.color;
    ctx.fillRect(rug.x, rug.y, rug.w, rug.h);
  }

  // Room labels
  ctx.fillStyle = 'rgba(71, 51, 35, 0.35)';
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LIVING ROOM', 164, 114);
  ctx.fillText('DINING LOFT', 474, 114);
  ctx.fillText('PLAY CORNER', 164, 314);
  ctx.fillText('BEDROOM', 474, 314);

  // Flashlight cones
  if (state.mode === 'hide' && state.phase !== 'prep') {
    for (const s of state.seekers) {
      drawVisionCone(
        s.x,
        s.y,
        s.facing,
        SEEKER_CONE_RANGE,
        SEEKER_CONE_HALF_ANGLE,
        s.alertTarget ? 'rgba(244, 63, 94, 0.32)' : 'rgba(251, 191, 36, 0.28)'
      );
    }
  } else if (state.mode === 'seek') {
    drawVisionCone(
      state.player.x,
      state.player.y,
      state.player.facing,
      132,
      0.56,
      'rgba(56, 189, 248, 0.25)'
    );
  }

  // Interactive hiding nooks (furniture)
  const nearNook = findNearestNook(state.player.x, state.player.y, state.mode === 'hide' ? 44 : 54);
  for (const nook of NOOKS) {
    const isNear = nearNook && nearNook.id === nook.id;
    const isPlayerIn = state.player.hiddenNookId === nook.id;

    ctx.save();
    ctx.translate(nook.x, nook.y);

    // Highlight ring if nearby or occupied by player
    if (isNear || isPlayerIn) {
      ctx.strokeStyle = isPlayerIn ? '#34d399' : '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, nook.r + 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Cartoon prop footprint
    ctx.fillStyle = nook.color;
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-nook.r, -nook.r * 0.72, nook.r * 2, nook.r * 1.44, 10);
    ctx.fill();
    ctx.stroke();

    // Inner cushion/detail highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.roundRect(-nook.r + 5, -nook.r * 0.72 + 4, nook.r * 2 - 10, nook.r * 0.65, 6);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(nook.label, 0, nook.r * 0.72 + 12);
    ctx.restore();
  }

  // Walls
  for (const w of WALLS) {
    ctx.fillStyle = '#3b3346';
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.strokeStyle = '#231d2b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(w.x, w.y, w.w, w.h);
  }

  // Sound / check / giggle ripples
  for (const r of state.ripples) {
    const prog = 1 - r.life / r.maxLife;
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = Math.max(0, 1 - prog);
    ctx.lineWidth = r.giggle ? 3 : 2.5;
    ctx.beginPath();
    ctx.arc(r.x, r.y, 12 + r.radius * prog, 0, Math.PI * 2);
    ctx.stroke();
    if (r.giggle) {
      ctx.fillStyle = '#92400e';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('hehe!', r.x, r.y - 16 - prog * 14);
    }
    ctx.globalAlpha = 1;
  }

  // Found AI hiders in SEEK mode
  for (const h of state.hiders) {
    if (!h.found) continue;
    drawCartoonActor(h.x, h.y - 8, h.color, Math.PI / 2, `${h.name}!`, { ring: '#34d399' });
  }

  // AI Seekers in HIDE mode
  for (const s of state.seekers) {
    drawCartoonActor(s.x, s.y, s.color, s.facing, s.checkingNookId ? 'Peeking...' : s.name, { ring: '#fff7ed' });
  }

  // Player
  drawCartoonActor(
    state.player.x,
    state.player.y,
    '#38bdf8',
    state.player.facing,
    state.player.hiddenNookId ? 'Hidden' : 'You',
    { hidden: Boolean(state.player.hiddenNookId), ring: '#ffffff' }
  );

  // Prep countdown banner in HIDE mode
  if (state.mode === 'hide' && state.phase === 'prep') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(MAP_WIDTH / 2 - 120, 22, 240, 32);
    ctx.fillStyle = '#fde047';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`HIDE NOW! Seekers in ${Math.ceil(state.prepLeft)}s`, MAP_WIDTH / 2, 43);
  }
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  keys.add(e.code);
  if (e.code === 'Space' || e.code === 'KeyE') {
    if (state.phase === 'won' || state.phase === 'lost') startRound(currentMode);
    else triggerPlayerAction(state);
  }
  if (e.code === 'KeyR') startRound(currentMode);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

// Virtual joystick
function updateStick(clientX, clientY) {
  const rect = stickPad.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.36;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  stick.x = dx / maxR;
  stick.y = dy / maxR;
  stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
}

stickPad.addEventListener('pointerdown', (e) => {
  stick.active = true;
  stick.pointerId = e.pointerId;
  stickPad.setPointerCapture(e.pointerId);
  updateStick(e.clientX, e.clientY);
});
stickPad.addEventListener('pointermove', (e) => {
  if (!stick.active || e.pointerId !== stick.pointerId) return;
  updateStick(e.clientX, e.clientY);
});
function resetStick(e) {
  if (stick.pointerId !== null && e.pointerId !== stick.pointerId) return;
  stick.active = false;
  stick.pointerId = null;
  stick.x = 0;
  stick.y = 0;
  stickKnob.style.transform = 'translate(0px, 0px)';
}
stickPad.addEventListener('pointerup', resetStick);
stickPad.addEventListener('pointercancel', resetStick);

btnModeHide.addEventListener('click', () => startRound('hide'));
btnModeSeek.addEventListener('click', () => startRound('seek'));
btnAction.addEventListener('click', () => triggerPlayerAction(state));
btnRestart.addEventListener('click', () => startRound(currentMode));
btnRematch.addEventListener('click', () => startRound(currentMode));
btnSwapRole.addEventListener('click', () => startRound(currentMode === 'hide' ? 'seek' : 'hide'));
btnMute.addEventListener('click', () => {
  muted = !muted;
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(muted));
});

let lastTs = performance.now();
function loop(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;

  let moveX = 0;
  let moveY = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) moveY -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) moveY += 1;
  if (stick.active) {
    moveX = stick.x;
    moveY = stick.y;
  }

  stepHideNook(state, dt, { moveX, moveY });
  if (state.lastEvent === 'found') playTone(720, 0.14, 'triangle', 0.06);
  else if (state.lastEvent === 'hide') playTone(380, 0.08, 'sine', 0.04);
  else if (state.lastEvent === 'giggle') playTone(880, 0.08, 'sine', 0.03);
  else if (state.lastEvent === 'empty') playTone(220, 0.08, 'square', 0.03);

  updateHud();
  draw();
  requestAnimationFrame(loop);
}

updateHud();
draw();
requestAnimationFrame(loop);
