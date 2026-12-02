import {
  WORLD_W,
  WORLD_H,
  WATER_Y,
  BODY_W,
  BODY_H,
  FAIL_RETRY_LOCK,
  createRunState,
  launchFlip,
  stepRun
} from './logic.js';

const STORAGE_KEY = 'web-genre-lab:tap-flop:best';
let savedBest = 0;
try {
  savedBest = Number(localStorage.getItem(STORAGE_KEY) || 0) || 0;
} catch {
  savedBest = 0;
}

let state = createRunState(Date.now(), savedBest);
let prevPhase = state.phase;
let muted = false;
let audioCtx = null;
let lastNow = performance.now();

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const hudScore = document.getElementById('hud-score');
const hudPads = document.getElementById('hud-pads');
const hudBest = document.getElementById('hud-best');
const btnAction = document.getElementById('btn-action');
const btnMute = document.getElementById('btn-mute');

function beep(freq, dur = 0.09, type = 'triangle', vol = 0.08) {
  if (muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch {
    // audio unavailable
  }
}

function syncHud() {
  hudScore.textContent = String(state.score);
  hudPads.textContent = String(state.padIndex);
  hudBest.textContent = String(state.best);
  if (state.best > savedBest) {
    savedBest = state.best;
    try { localStorage.setItem(STORAGE_KEY, String(savedBest)); } catch { /* ignore */ }
  }
  if (state.phase === 'flopped') {
    btnAction.textContent = 'TRY AGAIN (TAP / SPACE)';
    btnAction.classList.add('retry');
  } else {
    btnAction.textContent = 'TAP TO FLIP (SPACE)';
    btnAction.classList.remove('retry');
  }
}

function handlePrimaryTap() {
  if (state.phase === 'aiming') {
    if (launchFlip(state)) {
      beep(360, 0.08, 'sine', 0.08);
    }
  } else if (state.phase === 'flopped' && state.flopTimer >= FAIL_RETRY_LOCK) {
    state = createRunState(Date.now(), state.best);
    prevPhase = state.phase;
    beep(480, 0.06, 'triangle', 0.06);
    syncHud();
  }
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  handlePrimaryTap();
});

btnAction.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  handlePrimaryTap();
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.key === ' ' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (!e.repeat) handlePrimaryTap();
  }
});

btnMute.onclick = () => {
  muted = !muted;
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(muted));
};

function drawCharacter(b, camX) {
  ctx.save();
  ctx.translate(b.x - camX, b.y);
  ctx.rotate(b.angle);
  ctx.scale(2 - b.squash, b.squash);

  // Floppy gymnast capsule body
  ctx.fillStyle = state.phase === 'flopped' ? '#ff6b6b' : '#ffc857';
  ctx.beginPath();
  ctx.roundRect(-BODY_W / 2, -BODY_H / 2 + 12, BODY_W, BODY_H - 12, 8);
  ctx.fill();

  // Head
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.arc(0, -BODY_H / 2 + 8, 12, 0, Math.PI * 2);
  ctx.fill();

  // Headband
  ctx.fillStyle = '#ff5c77';
  ctx.fillRect(-11, -BODY_H / 2 + 2, 22, 4);

  // Eyes (dizzy X on flop!)
  ctx.fillStyle = '#142030';
  if (state.phase === 'flopped') {
    ctx.font = '800 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('x x', 2, -BODY_H / 2 + 13);
  } else {
    ctx.beginPath();
    ctx.arc(4, -BODY_H / 2 + 9, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Little sneakers at bottom so player reads upright orientation clearly!
  ctx.fillStyle = '#38e29d';
  ctx.fillRect(-BODY_W / 2 - 2, BODY_H / 2 - 8, BODY_W + 6, 8);

  ctx.restore();
}

function drawMeter(camX) {
  if (state.phase !== 'aiming') return;
  const pad = state.pads[state.padIndex];
  const mx = Math.max(84, Math.min(WORLD_W - 84, pad.x - camX + 68));
  const my = Math.max(76, pad.y - 118);
  const w = 136;
  const h = 16;

  // Track
  ctx.fillStyle = 'rgba(15, 27, 43, 0.85)';
  ctx.beginPath();
  ctx.roundRect(mx - w / 2, my, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = '#3b5c85';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Sweet spot zone (center 28%)
  ctx.fillStyle = 'rgba(56, 226, 157, 0.45)';
  ctx.fillRect(mx - w * 0.16, my + 2, w * 0.32, h - 4);
  ctx.fillStyle = '#38e29d';
  ctx.fillRect(mx - w * 0.06, my + 2, w * 0.12, h - 4);

  // Moving needle
  const nx = mx - w / 2 + state.meterValue * w;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.roundRect(nx - 4, my - 4, 8, h + 8, 4);
  ctx.fill();

  ctx.fillStyle = '#93b0d4';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FLIP POWER', mx, my - 9);
}

function render(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;

  stepRun(state, dt);

  if (state.phase !== prevPhase) {
    if (state.phase === 'aiming' && prevPhase === 'flying') {
      beep(580 + Math.min(280, state.streak * 35), 0.11, 'sine', 0.09);
    } else if (state.phase === 'flopped') {
      beep(190, 0.16, 'sawtooth', 0.08);
      setTimeout(() => beep(115, 0.2, 'sawtooth', 0.07), 90);
    }
    prevPhase = state.phase;
    syncHud();
  }

  // Sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  grad.addColorStop(0, '#13263d');
  grad.addColorStop(0.75, '#1d3b5c');
  grad.addColorStop(1, '#102136');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Parallax clouds
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 150 - state.cameraX * 0.25) % (WORLD_W + 140) + WORLD_W + 140) % (WORLD_W + 140) - 70;
    const cy = 55 + (i % 3) * 34;
    ctx.beginPath();
    ctx.roundRect(cx, cy, 78, 18, 9);
    ctx.fill();
  }

  // Pads
  for (const pad of state.pads) {
    const px = pad.x - state.cameraX;
    if (px < -120 || px > WORLD_W + 120) continue;
    const py = pad.y + Math.sin(pad.bounce * Math.PI) * 9;

    // Support pillar
    ctx.fillStyle = '#112236';
    ctx.fillRect(px - 8, py + pad.h, 16, WATER_Y - py);

    // Pad deck
    const isNext = pad.id === state.padIndex + 1;
    ctx.fillStyle = isNext ? '#28527a' : '#24415e';
    ctx.beginPath();
    ctx.roundRect(px - pad.w / 2, py, pad.w, pad.h, 6);
    ctx.fill();

    // Target bullseye stripe
    ctx.fillStyle = isNext ? '#38e29d' : '#60a5fa';
    ctx.fillRect(px - 14, py, 28, 4);

    // Pad number
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`#${pad.id}`, px, py + 30);
  }

  // Water pool
  ctx.fillStyle = 'rgba(38, 146, 214, 0.55)';
  ctx.fillRect(0, WATER_Y, WORLD_W, WORLD_H - WATER_Y);
  ctx.fillStyle = 'rgba(125, 211, 252, 0.35)';
  ctx.fillRect(0, WATER_Y, WORLD_W, 4);

  // Character
  drawCharacter(state.body, state.cameraX);

  // Particles
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life * 1.5);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x - state.cameraX, pt.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Flip power gauge
  drawMeter(state.cameraX);

  // Callout banner
  if (state.calloutTimer > 0 && state.callout) {
    ctx.fillStyle = state.phase === 'flopped' ? '#ff6b6b' : '#38e29d';
    ctx.font = '900 32px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.callout, WORLD_W / 2, 110);
    if (state.phase === 'flopped' && state.flopQuip) {
      ctx.fillStyle = '#f1f7ff';
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.fillText(state.flopQuip, WORLD_W / 2, 138);
    }
  }

  requestAnimationFrame(render);
}

syncHud();
requestAnimationFrame(render);
