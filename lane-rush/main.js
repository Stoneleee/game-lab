import {
  BASE_SPEED,
  JUMP_DURATION,
  SLIDE_DURATION,
  SPAWN_Z,
  createRunnerState,
  switchLane,
  triggerJump,
  triggerSlide,
  stepRunner
} from './logic.js';

const W = 440;
const H = 480;
const HORIZON_Y = 128;
const PLAYER_Y = 418;
const STORAGE_KEY = 'web-genre-lab:lane-rush:best';

let savedBest = 0;
try { savedBest = Number(localStorage.getItem(STORAGE_KEY) || 0) || 0; } catch { savedBest = 0; }

let state = createRunnerState(Date.now(), savedBest);
let prevStatus = 'playing';
let muted = false;
let audioCtx = null;
let swipeStart = null;
let lastNow = performance.now();

const canvas = document.getElementById('runner-canvas');
const ctx = canvas.getContext('2d');
const hudScore = document.getElementById('hud-score');
const hudSpeed = document.getElementById('hud-speed');
const hudBest = document.getElementById('hud-best');
const crashOverlay = document.getElementById('crash-overlay');
const crashDesc = document.getElementById('crash-desc');
const btnRetry = document.getElementById('btn-retry');
const btnMute = document.getElementById('btn-mute');

function beep(freq, dur = 0.07, type = 'triangle', vol = 0.07) {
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

function restart() {
  state = createRunnerState(Date.now(), Math.max(savedBest, state.best));
  prevStatus = 'playing';
  crashOverlay.hidden = true;
  beep(480, 0.06, 'triangle', 0.06);
  syncHud();
}

function syncHud() {
  hudScore.textContent = String(state.score);
  hudSpeed.textContent = `${(state.speed / BASE_SPEED).toFixed(1)}x`;
  hudBest.textContent = String(state.best);
  if (state.best > savedBest) {
    savedBest = state.best;
    try { localStorage.setItem(STORAGE_KEY, String(savedBest)); } catch { /* ignore */ }
  }
}

function actLeft() { if (switchLane(state, -1)) beep(300, 0.04, 'triangle', 0.05); }
function actRight() { if (switchLane(state, 1)) beep(330, 0.04, 'triangle', 0.05); }
function actJump() { if (triggerJump(state)) beep(460, 0.08, 'sine', 0.07); }
function actSlide() { if (triggerSlide(state)) beep(210, 0.08, 'triangle', 0.06); }

window.addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
  if (state.status !== 'playing') {
    if (e.key === ' ' || e.key === 'r' || e.key === 'R' || e.key === 'Enter') restart();
    return;
  }
  if (e.repeat) return;
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') actLeft();
  else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') actRight();
  else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') actJump();
  else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') actSlide();
});

// Swipe gestures on canvas
canvas.addEventListener('pointerdown', (e) => {
  if (state.status !== 'playing') {
    restart();
    return;
  }
  swipeStart = { x: e.clientX, y: e.clientY, id: e.pointerId };
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener('pointerup', (e) => {
  if (!swipeStart || e.pointerId !== swipeStart.id) return;
  const dx = e.clientX - swipeStart.x;
  const dy = e.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.hypot(dx, dy) < 18) return;
  if (Math.abs(dx) > Math.abs(dy)) {
    if (dx < 0) actLeft();
    else actRight();
  } else {
    if (dy < 0) actJump();
    else actSlide();
  }
});
canvas.addEventListener('pointercancel', () => { swipeStart = null; });

document.getElementById('btn-left').addEventListener('pointerdown', (e) => { e.preventDefault(); actLeft(); });
document.getElementById('btn-right').addEventListener('pointerdown', (e) => { e.preventDefault(); actRight(); });
document.getElementById('btn-jump').addEventListener('pointerdown', (e) => { e.preventDefault(); actJump(); });
document.getElementById('btn-slide').addEventListener('pointerdown', (e) => { e.preventDefault(); actSlide(); });
btnRetry.onclick = restart;
btnMute.onclick = () => {
  muted = !muted;
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(muted));
};

// Perspective projection: z=1.6 is player, z=SPAWN_Z is horizon
function project(laneFloat, z) {
  const clampedZ = Math.max(0.5, z);
  const depth = 1.6 / clampedZ; // 1.0 at player, ~0.047 at horizon
  const y = HORIZON_Y + (PLAYER_Y - HORIZON_Y) * Math.pow(depth, 0.85);
  const roadHalf = 22 + 168 * Math.pow(depth, 0.85);
  const laneWidth = (roadHalf * 2) / 3;
  const x = W / 2 + (laneFloat - 1) * laneWidth;
  return { x, y, scale: Math.pow(depth, 0.85), laneWidth };
}

function render(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;

  stepRunner(state, dt);

  if (state.lastEvent === 'chip') {
    beep(740, 0.08, 'sine', 0.08);
  } else if (state.status === 'crashed' && prevStatus === 'playing') {
    prevStatus = 'crashed';
    beep(140, 0.24, 'sawtooth', 0.08);
    crashDesc.textContent = `${state.crashReason} Score: ${state.score}`;
    crashOverlay.hidden = false;
  }
  syncHud();

  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
  sky.addColorStop(0, '#0a0f24');
  sky.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, HORIZON_Y);

  // Horizon glow
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, HORIZON_Y, W, H - HORIZON_Y);

  // Perspective highway trapezoid
  const topHalf = 26;
  const botHalf = 204;
  ctx.fillStyle = '#18223d';
  ctx.beginPath();
  ctx.moveTo(W / 2 - topHalf, HORIZON_Y);
  ctx.lineTo(W / 2 + topHalf, HORIZON_Y);
  ctx.lineTo(W / 2 + botHalf, H);
  ctx.lineTo(W / 2 - botHalf, H);
  ctx.closePath();
  ctx.fill();

  // Lane borders & dividers
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
  ctx.lineWidth = 2;
  for (const frac of [-1, -1 / 3, 1 / 3, 1]) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + topHalf * frac, HORIZON_Y);
    ctx.lineTo(W / 2 + botHalf * frac, H);
    ctx.stroke();
  }

  // Scrolling speed stripes
  const stripeOffset = state.distance % 3;
  ctx.strokeStyle = 'rgba(147, 164, 209, 0.16)';
  ctx.lineWidth = 2;
  for (let z = 3; z < SPAWN_Z; z += 3) {
    const p = project(1, Math.max(0.8, z - stripeOffset));
    const hw = p.laneWidth * 1.5;
    ctx.beginPath();
    ctx.moveTo(W / 2 - hw, p.y);
    ctx.lineTo(W / 2 + hw, p.y);
    ctx.stroke();
  }

  // Draw obstacles & chips back-to-front
  const sorted = [...state.items].sort((a, b) => b.z - a.z);
  for (const item of sorted) {
    if (item.z > SPAWN_Z || item.z < 0.7) continue;
    const p = project(item.lane, item.z);
    const w = p.laneWidth * 0.74;

    if (item.kind === 'chip') {
      const r = Math.max(4, p.laneWidth * 0.22);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(p.x, p.y - r * 1.4, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (item.kind === 'wall') {
      const h = p.laneWidth * 0.92;
      ctx.fillStyle = '#ff4d6d';
      ctx.beginPath();
      ctx.roundRect(p.x - w / 2, p.y - h, w, h, Math.max(3, 8 * p.scale));
      ctx.fill();
      ctx.strokeStyle = '#fecdd3';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (item.kind === 'hurdle') {
      const h = p.laneWidth * 0.34;
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(p.x - w / 2, p.y - h, w, h, Math.max(2, 6 * p.scale));
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(p.x - w * 0.36, p.y - h + 3 * p.scale, w * 0.72, Math.max(2, 4 * p.scale));
    } else if (item.kind === 'beam') {
      const pillarW = Math.max(3, w * 0.12);
      const topH = p.laneWidth * 0.95;
      const barH = p.laneWidth * 0.36;
      ctx.fillStyle = '#0e7490';
      ctx.fillRect(p.x - w / 2, p.y - topH, pillarW, topH);
      ctx.fillRect(p.x + w / 2 - pillarW, p.y - topH, pillarW, topH);
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.roundRect(p.x - w / 2, p.y - topH, w, barH, Math.max(2, 6 * p.scale));
      ctx.fill();
    }
  }

  // Player runner avatar
  const pl = project(state.visualLane, 1.6);
  const jumpNorm = state.jumpTimer > 0 ? Math.sin((state.jumpTimer / JUMP_DURATION) * Math.PI) : 0;
  const jumpLift = jumpNorm * 72;
  const sliding = state.slideTimer > 0;
  const pw = 42;
  const ph = sliding ? 26 : 58;

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(pl.x, pl.y + 4, 24 * (1 - jumpNorm * 0.35), 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = state.status === 'crashed' ? '#ff4d6d' : sliding ? '#22d3ee' : '#38e29d';
  ctx.beginPath();
  ctx.roundRect(pl.x - pw / 2, pl.y - ph - jumpLift, pw, ph, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Visor stripe
  ctx.fillStyle = '#0c1020';
  ctx.fillRect(pl.x - 13, pl.y - ph - jumpLift + (sliding ? 7 : 12), 26, 8);

  requestAnimationFrame(render);
}

syncHud();
requestAnimationFrame(render);
