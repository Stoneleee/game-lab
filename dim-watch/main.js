import {
  EXTRACT_POS,
  GUARD_CONE_HALF_ANGLE,
  GUARD_CONE_RANGE,
  MAP_HEIGHT,
  MAP_WIDTH,
  OBSTACLES,
  SWITCH_POS,
  createStealthState,
  stepStealth,
  tossLure,
} from './logic.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const hudObj = document.getElementById('hud-obj');
const hudAlert = document.getElementById('hud-alert');
const hudLures = document.getElementById('hud-lures');
const hudTime = document.getElementById('hud-time');
const alertFill = document.getElementById('alert-fill');
const statusBanner = document.getElementById('status-banner');

const endOverlay = document.getElementById('end-overlay');
const endTitle = document.getElementById('end-title');
const endDesc = document.getElementById('end-desc');
const btnPlayAgain = document.getElementById('btn-play-again');
const btnLure = document.getElementById('btn-lure');
const btnSprint = document.getElementById('btn-sprint');
const btnRestart = document.getElementById('btn-restart');
const btnMute = document.getElementById('btn-mute');
const stickPad = document.getElementById('stick-pad');
const stickKnob = document.getElementById('stick-knob');

let state = createStealthState();
let prevStatus = state.status;
let sprintToggle = false;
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
    // Ignore blocked audio context
  }
}

function restart() {
  state = createStealthState();
  prevStatus = state.status;
  endOverlay.hidden = true;
  updateHud();
}

function updateHud() {
  hudObj.textContent = state.switchUnlocked ? 'Reach Extract' : 'Flip Switch';
  hudAlert.textContent = `${Math.round(state.alert)}%`;
  hudLures.textContent = `${state.luresLeft}`;
  hudTime.textContent = `${Math.ceil(state.timeLeft)}s`;
  alertFill.style.width = `${Math.round(state.alert)}%`;
  statusBanner.textContent = state.message;
  btnLure.textContent = `LURE CHIME (${state.luresLeft})`;

  if (state.status !== 'playing' && prevStatus === 'playing') {
    if (state.status === 'extracted') {
      endTitle.textContent = 'Clean Extraction!';
      playTone(680, 0.22, 'triangle', 0.07);
    } else if (state.status === 'caught') {
      endTitle.textContent = 'Full Alarm — Caught!';
      playTone(150, 0.3, 'sawtooth', 0.08);
    } else {
      endTitle.textContent = 'Lockdown Sealed!';
      playTone(190, 0.26, 'square', 0.06);
    }
    endDesc.textContent = state.message;
    endOverlay.hidden = false;
  }
  prevStatus = state.status;
}

function drawGuardCone(g) {
  const rays = 30;
  ctx.beginPath();
  ctx.moveTo(g.x, g.y);
  for (let i = 0; i <= rays; i++) {
    const a = g.facing - GUARD_CONE_HALF_ANGLE + (GUARD_CONE_HALF_ANGLE * 2 * i) / rays;
    let dist = 0;
    const step = 5;
    while (dist < GUARD_CONE_RANGE) {
      dist += step;
      const rx = g.x + Math.cos(a) * dist;
      const ry = g.y + Math.sin(a) * dist;
      let hit = false;
      for (const ob of OBSTACLES) {
        if (rx >= ob.x && rx <= ob.x + ob.w && ry >= ob.y && ry <= ob.y + ob.h) {
          hit = true;
          break;
        }
      }
      if (hit) break;
    }
    ctx.lineTo(g.x + Math.cos(a) * dist, g.y + Math.sin(a) * dist);
  }
  ctx.closePath();

  if (g.mode === 'alert') {
    ctx.fillStyle = 'rgba(244, 63, 94, 0.34)';
  } else if (g.mode === 'investigate') {
    ctx.fillStyle = 'rgba(251, 146, 60, 0.3)';
  } else {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
  }
  ctx.fill();
}

function draw() {
  // Deep shadow tactical floor
  ctx.fillStyle = '#09101d';
  ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

  // Subtle floor grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 32; x < MAP_WIDTH; x += 32) {
    ctx.moveTo(x, 16);
    ctx.lineTo(x, MAP_HEIGHT - 16);
  }
  for (let y = 32; y < MAP_HEIGHT; y += 32) {
    ctx.moveTo(16, y);
    ctx.lineTo(MAP_WIDTH - 16, y);
  }
  ctx.stroke();

  // Wing labels
  ctx.fillStyle = 'rgba(148, 163, 184, 0.24)';
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SOUTH ENTRY WING', 28, 392);
  ctx.fillText('NORTH SECURITY BAY', 28, 36);

  // Security Switch pad (bottom-right)
  const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 4.5);
  ctx.save();
  ctx.translate(SWITCH_POS.x, SWITCH_POS.y);
  ctx.fillStyle = state.switchUnlocked ? 'rgba(52, 211, 153, 0.22)' : `rgba(56, 189, 248, ${0.18 + pulse * 0.16})`;
  ctx.strokeStyle = state.switchUnlocked ? '#34d399' : '#38bdf8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, SWITCH_POS.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e0f2fe';
  ctx.font = '800 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.switchUnlocked ? 'OPEN' : 'SWITCH', 0, 3);
  ctx.restore();

  // Extraction Hatch pad (top-right)
  ctx.save();
  ctx.translate(EXTRACT_POS.x, EXTRACT_POS.y);
  ctx.fillStyle = state.switchUnlocked ? `rgba(52, 211, 153, ${0.24 + pulse * 0.2})` : 'rgba(100, 116, 139, 0.2)';
  ctx.strokeStyle = state.switchUnlocked ? '#34d399' : '#64748b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-EXTRACT_POS.r, -EXTRACT_POS.r, EXTRACT_POS.r * 2, EXTRACT_POS.r * 2, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = state.switchUnlocked ? '#a7f3d0' : '#94a3b8';
  ctx.font = '800 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.switchUnlocked ? 'EXTRACT' : 'LOCKED', 0, 3);
  ctx.restore();

  // Guard vision cones
  for (const g of state.guards) {
    drawGuardCone(g);
  }

  // Obstacles (walls and shadow cover crates)
  for (const ob of OBSTACLES) {
    if (ob.kind === 'wall') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
    } else {
      ctx.fillStyle = '#17253d';
      ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
      ctx.strokeStyle = '#38bdf8';
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(ob.x + 1, ob.y + 1, ob.w - 2, ob.h - 2);
      ctx.beginPath();
      ctx.moveTo(ob.x + 4, ob.y + 4);
      ctx.lineTo(ob.x + ob.w - 4, ob.y + ob.h - 4);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // Acoustic ripples (lure chimes & noisy sprint footsteps)
  for (const r of state.ripples) {
    const p = 1 - r.life / r.maxLife;
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = Math.max(0, 1 - p);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(r.x, r.y, 8 + r.radius * p, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Guards
  for (const g of state.guards) {
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.fillStyle = g.mode === 'alert' ? '#f43f5e' : g.mode === 'investigate' ? '#fb923c' : '#fbbf24';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Flashlight tip
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(Math.cos(g.facing) * 8, Math.sin(g.facing) * 8, 3, 0, Math.PI * 2);
    ctx.fill();

    if (g.mode === 'alert' || g.mode === 'investigate') {
      ctx.fillStyle = g.mode === 'alert' ? '#fda4af' : '#fed7aa';
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(g.mode === 'alert' ? '!' : '?', 0, -15);
    }
    ctx.restore();
  }

  // Player stealth operative
  ctx.save();
  ctx.translate(state.player.x, state.player.y);
  ctx.fillStyle = state.seenNow ? '#fda4af' : '#38bdf8';
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#082f49';
  ctx.beginPath();
  ctx.arc(Math.cos(state.player.facing) * 5, Math.sin(state.player.facing) * 5, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Subtle red screen vignette when seen
  if (state.alert > 5) {
    ctx.strokeStyle = `rgba(244, 63, 94, ${Math.min(0.85, state.alert / 100)})`;
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, MAP_WIDTH - 8, MAP_HEIGHT - 8);
  }
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  keys.add(e.code);
  if (e.code === 'KeyQ' || e.code === 'Space') {
    if (state.status !== 'playing') restart();
    else if (tossLure(state)) playTone(820, 0.12, 'sine', 0.05);
  }
  if (e.code === 'KeyR') restart();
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

btnLure.addEventListener('click', () => {
  if (tossLure(state)) playTone(820, 0.12, 'sine', 0.05);
});
btnSprint.addEventListener('click', () => {
  sprintToggle = !sprintToggle;
  btnSprint.textContent = `Sprint: ${sprintToggle ? 'ON' : 'OFF'}`;
  btnSprint.classList.toggle('toggle-on', sprintToggle);
});
btnRestart.addEventListener('click', restart);
btnPlayAgain.addEventListener('click', restart);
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

  const sprint = sprintToggle || keys.has('ShiftLeft') || keys.has('ShiftRight');
  stepStealth(state, dt, { moveX, moveY, sprint });

  if (state.lastEvent === 'switch') playTone(560, 0.16, 'triangle', 0.06);

  updateHud();
  draw();
  requestAnimationFrame(loop);
}

updateHud();
draw();
requestAnimationFrame(loop);
