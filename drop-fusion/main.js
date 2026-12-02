import {
  WELL_W,
  WELL_H,
  WALL_PAD,
  OVERFLOW_Y,
  DROP_Y,
  OVERFLOW_GRACE,
  TIERS,
  createBoardState,
  clampAimX,
  dropOrb,
  stepBoard
} from './logic.js';

const STORAGE_KEY = 'web-genre-lab:drop-fusion:best';
let savedBest = 0;
try { savedBest = Number(localStorage.getItem(STORAGE_KEY) || 0) || 0; } catch { savedBest = 0; }

let state = createBoardState(Date.now(), savedBest);
let prevStatus = 'playing';
let muted = false;
let audioCtx = null;
let pointerDown = false;
let lastNow = performance.now();

const canvas = document.getElementById('fusion-canvas');
const ctx = canvas.getContext('2d');
const hudScore = document.getElementById('hud-score');
const hudNext = document.getElementById('hud-next');
const hudBest = document.getElementById('hud-best');
const tierStrip = document.getElementById('tier-strip');
const overOverlay = document.getElementById('over-overlay');
const overDesc = document.getElementById('over-desc');
const btnAgain = document.getElementById('btn-again');
const btnRestart = document.getElementById('btn-restart');
const btnDrop = document.getElementById('btn-drop');
const btnMute = document.getElementById('btn-mute');

tierStrip.innerHTML = TIERS.map(
  (t) => `<span class="tier-dot" style="background:${t.color}" title="Tier ${t.tier + 1}: ${t.name}">${t.tier + 1}</span>`
).join('');

function beep(freq, dur = 0.08, type = 'sine', vol = 0.08) {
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
  state = createBoardState(Date.now(), Math.max(savedBest, state.best));
  prevStatus = 'playing';
  overOverlay.hidden = true;
  syncHud();
}

function syncHud() {
  hudScore.textContent = String(state.score);
  const nxt = TIERS[state.nextTier];
  hudNext.textContent = `${nxt.tier + 1} · ${nxt.name}`;
  hudNext.style.color = nxt.color;
  hudBest.textContent = String(state.best);
  if (state.best > savedBest) {
    savedBest = state.best;
    try { localStorage.setItem(STORAGE_KEY, String(savedBest)); } catch { /* ignore */ }
  }
}

function updateAimFromClient(clientX) {
  const rect = canvas.getBoundingClientRect();
  const x = ((clientX - rect.left) / rect.width) * WELL_W;
  state.aimX = clampAimX(state.currentTier, x);
}

canvas.addEventListener('pointerdown', (e) => {
  if (state.status !== 'playing') return;
  pointerDown = true;
  canvas.setPointerCapture(e.pointerId);
  updateAimFromClient(e.clientX);
});

canvas.addEventListener('pointermove', (e) => {
  if (state.status !== 'playing') return;
  if (e.pointerType === 'mouse' || pointerDown) {
    updateAimFromClient(e.clientX);
  }
});

canvas.addEventListener('pointerup', (e) => {
  if (!pointerDown) return;
  pointerDown = false;
  updateAimFromClient(e.clientX);
  if (dropOrb(state, state.aimX)) {
    beep(280, 0.05, 'triangle', 0.06);
    syncHud();
  }
});

canvas.addEventListener('pointercancel', () => { pointerDown = false; });

btnDrop.onclick = () => {
  if (dropOrb(state, state.aimX)) {
    beep(280, 0.05, 'triangle', 0.06);
    syncHud();
  }
};
btnRestart.onclick = restart;
btnAgain.onclick = restart;
btnMute.onclick = () => {
  muted = !muted;
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(muted));
};

window.addEventListener('keydown', (e) => {
  if (state.status !== 'playing') {
    if (e.key === ' ' || e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      restart();
    }
    return;
  }
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
    state.aimX = clampAimX(state.currentTier, state.aimX - 22);
  } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
    state.aimX = clampAimX(state.currentTier, state.aimX + 22);
  } else if (e.key === ' ' || e.key === 'ArrowDown') {
    e.preventDefault();
    if (dropOrb(state, state.aimX)) {
      beep(280, 0.05, 'triangle', 0.06);
      syncHud();
    }
  }
});

function drawOrb(x, y, tier, alpha = 1) {
  const spec = TIERS[tier];
  ctx.save();
  ctx.globalAlpha = alpha;

  const grad = ctx.createRadialGradient(x - spec.r * 0.3, y - spec.r * 0.3, spec.r * 0.15, x, y, spec.r);
  grad.addColorStop(0, spec.rim);
  grad.addColorStop(0.55, spec.color);
  grad.addColorStop(1, '#1e1b4b');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, spec.r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = spec.rim;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Tier number badge for instant readability
  ctx.fillStyle = '#0f1024';
  ctx.font = `900 ${Math.max(12, Math.round(spec.r * 0.62))}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(tier + 1), x, y + 1);

  ctx.restore();
}

function render(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;

  stepBoard(state, dt);

  if (state.lastMergeTier >= 0) {
    beep(340 + state.lastMergeTier * 72 + state.chain * 35, 0.11, 'sine', 0.09);
    syncHud();
  }

  if (state.status !== prevStatus && state.status === 'gameover') {
    prevStatus = 'gameover';
    beep(150, 0.25, 'sawtooth', 0.08);
    const maxSpec = TIERS[state.highestTier];
    overDesc.textContent = `Score: ${state.score} · Top Orb: Tier ${maxSpec.tier + 1} (${maxSpec.name})`;
    overOverlay.hidden = false;
    syncHud();
  }

  ctx.clearRect(0, 0, WELL_W, WELL_H);

  // Glass beaker walls
  ctx.fillStyle = '#1b1736';
  ctx.fillRect(WALL_PAD, OVERFLOW_Y, WELL_W - WALL_PAD * 2, WELL_H - OVERFLOW_Y - WALL_PAD);
  ctx.strokeStyle = '#474082';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(WALL_PAD, OVERFLOW_Y - 12);
  ctx.lineTo(WALL_PAD, WELL_H - WALL_PAD);
  ctx.lineTo(WELL_W - WALL_PAD, WELL_H - WALL_PAD);
  ctx.lineTo(WELL_W - WALL_PAD, OVERFLOW_Y - 12);
  ctx.stroke();

  // Overflow warning line
  const dangerRatio = state.overflowTimer / OVERFLOW_GRACE;
  ctx.strokeStyle = dangerRatio > 0 ? '#fb7185' : 'rgba(251, 113, 133, 0.45)';
  ctx.lineWidth = dangerRatio > 0 ? 3 : 1.5;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(WALL_PAD + 2, OVERFLOW_Y);
  ctx.lineTo(WELL_W - WALL_PAD - 2, OVERFLOW_Y);
  ctx.stroke();
  ctx.setLineDash([]);

  if (dangerRatio > 0) {
    ctx.fillStyle = 'rgba(251, 113, 133, 0.85)';
    ctx.fillRect(WALL_PAD, OVERFLOW_Y - 6, (WELL_W - WALL_PAD * 2) * Math.min(1, dangerRatio), 4);
  }

  // Drop guide & preview orb
  if (state.status === 'playing' && state.cooldown <= 0.06) {
    const ax = clampAimX(state.currentTier, state.aimX);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(ax, DROP_Y);
    ctx.lineTo(ax, WELL_H - WALL_PAD);
    ctx.stroke();
    ctx.setLineDash([]);
    drawOrb(ax, DROP_Y, state.currentTier, 0.92);
  }

  // Settled / falling orbs
  for (const o of state.orbs) {
    drawOrb(o.x, o.y, o.tier);
  }

  // Merge shockwave rings
  for (const ring of state.rings) {
    ctx.strokeStyle = ring.color;
    ctx.globalAlpha = Math.max(0, ring.life * 2.2);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Floating score/chain popups
  for (const p of state.popups) {
    ctx.globalAlpha = Math.max(0, p.life * 1.4);
    ctx.fillStyle = p.color;
    ctx.font = '900 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;

  requestAnimationFrame(render);
}

syncHud();
requestAnimationFrame(render);
