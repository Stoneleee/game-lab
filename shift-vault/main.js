import {
  LEVELS,
  createVaultState,
  slideKey,
  undoVault,
  solveVault
} from './logic.js';

const PARS = LEVELS.map((l) => solveVault(l).minMoves);
const STORAGE_KEY = 'web-genre-lab:shift-vault:cleared';
let cleared = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  if (Array.isArray(saved)) cleared = new Set(saved);
} catch {
  cleared = new Set();
}

let state = createVaultState(0);
let visualKey = { x: state.key.x, y: state.key.y };
let trail = [];
let muted = false;
let audioCtx = null;
let swipeStart = null;
let lastNow = performance.now();

const canvas = document.getElementById('vault-canvas');
const ctx = canvas.getContext('2d');
const hudLevel = document.getElementById('hud-level');
const hudMoves = document.getElementById('hud-moves');
const hudPar = document.getElementById('hud-par');
const tipBar = document.getElementById('tip-bar');
const levelSubtitle = document.getElementById('level-subtitle');
const winOverlay = document.getElementById('win-overlay');
const winTitle = document.getElementById('win-title');
const winDesc = document.getElementById('win-desc');
const btnUndo = document.getElementById('btn-undo');
const btnRestart = document.getElementById('btn-restart');
const btnLevels = document.getElementById('btn-levels');
const btnNext = document.getElementById('btn-next');
const btnReplay = document.getElementById('btn-replay');
const btnNextModal = document.getElementById('btn-next-modal');
const btnMute = document.getElementById('btn-mute');
const levelsModal = document.getElementById('levels-modal');
const levelGrid = document.getElementById('level-grid');
const btnCloseLevels = document.getElementById('btn-close-levels');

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

function loadLevel(idx) {
  state = createVaultState(idx);
  visualKey = { x: state.key.x, y: state.key.y };
  trail = [];
  winOverlay.hidden = true;
  syncHud();
}

function syncHud() {
  hudLevel.textContent = `${state.levelIndex + 1} / ${LEVELS.length}`;
  hudMoves.textContent = String(state.moves);
  hudPar.textContent = String(PARS[state.levelIndex]);
  tipBar.textContent = state.level.tip;
  levelSubtitle.textContent = `Vault ${state.level.id} · ${state.level.name}`;
  btnUndo.disabled = state.history.length === 0;
  btnNext.disabled = state.levelIndex >= LEVELS.length - 1;
}

function doSlide(dirName) {
  if (state.status !== 'playing') return;
  const wasUnlocked = state.unlocked;
  const res = slideKey(state, dirName);
  if (!res.moved) {
    beep(130, 0.04, 'square', 0.04);
    return;
  }
  state = res.state;
  trail = res.path.map((p) => ({ ...p, life: 1 }));
  beep(res.boltNudged ? 260 : 380, 0.07, 'triangle', 0.07);
  if (!wasUnlocked && state.unlocked) {
    setTimeout(() => beep(620, 0.1, 'sine', 0.08), 55);
  }
  syncHud();

  if (state.status === 'won') {
    cleared.add(state.level.id);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...cleared])); } catch { /* ignore */ }
    beep(523, 0.11, 'sine', 0.09);
    setTimeout(() => beep(784, 0.16, 'sine', 0.09), 90);
    const par = PARS[state.levelIndex];
    const isLast = state.levelIndex === LEVELS.length - 1;
    winTitle.textContent = isLast ? 'All 12 Vaults Cracked!' : 'Vault Unlocked!';
    winDesc.textContent =
      state.moves <= par
        ? `Masterful! Solved in ${state.moves} moves (Par ${par}).`
        : `Solved in ${state.moves} moves (Par ${par}).`;
    btnNextModal.textContent = isLast ? 'Play Again' : 'Next Vault';
    winOverlay.hidden = false;
  }
}

// Swipe on canvas
canvas.addEventListener('pointerdown', (e) => {
  swipeStart = { x: e.clientX, y: e.clientY, id: e.pointerId };
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener('pointerup', (e) => {
  if (!swipeStart || e.pointerId !== swipeStart.id) return;
  const dx = e.clientX - swipeStart.x;
  const dy = e.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.hypot(dx, dy) < 18) return;
  if (Math.abs(dx) > Math.abs(dy)) doSlide(dx > 0 ? 'right' : 'left');
  else doSlide(dy > 0 ? 'down' : 'up');
});

canvas.addEventListener('pointercancel', () => { swipeStart = null; });

// Directional buttons
document.querySelectorAll('.dir-btn').forEach((btn) => {
  btn.addEventListener('click', () => doSlide(btn.dataset.dir));
});

// Keyboard
window.addEventListener('keydown', (e) => {
  if (!levelsModal.hidden) {
    if (e.key === 'Escape') levelsModal.hidden = true;
    return;
  }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') doSlide('up');
  else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') doSlide('down');
  else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') doSlide('left');
  else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') doSlide('right');
  else if (e.key === 'z' || e.key === 'Z') {
    state = undoVault(state);
    visualKey = { ...state.key };
    winOverlay.hidden = true;
    syncHud();
  } else if (e.key === 'r' || e.key === 'R') {
    loadLevel(state.levelIndex);
  }
});

btnUndo.onclick = () => {
  state = undoVault(state);
  visualKey = { ...state.key };
  winOverlay.hidden = true;
  syncHud();
};
btnRestart.onclick = () => loadLevel(state.levelIndex);
btnReplay.onclick = () => loadLevel(state.levelIndex);
btnNext.onclick = () => { if (state.levelIndex < LEVELS.length - 1) loadLevel(state.levelIndex + 1); };
btnNextModal.onclick = () => {
  loadLevel(state.levelIndex < LEVELS.length - 1 ? state.levelIndex + 1 : 0);
};
btnMute.onclick = () => {
  muted = !muted;
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(muted));
};
btnLevels.onclick = () => {
  levelGrid.innerHTML = LEVELS.map((lvl, idx) => {
    const ok = cleared.has(lvl.id);
    return `<button class="level-item ${idx === state.levelIndex ? 'active' : ''} ${ok ? 'cleared' : ''}" data-idx="${idx}" type="button">
      <span>#${lvl.id} ${lvl.name}</span>
      <span>${ok ? '✓' : `Par ${PARS[idx]}`}</span>
    </button>`;
  }).join('');
  levelsModal.hidden = false;
};
btnCloseLevels.onclick = () => { levelsModal.hidden = true; };
levelGrid.onclick = (e) => {
  const b = e.target.closest('button[data-idx]');
  if (!b) return;
  loadLevel(Number(b.dataset.idx));
  levelsModal.hidden = true;
};

function render(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;

  visualKey.x += (state.key.x - visualKey.x) * Math.min(1, dt * 22);
  visualKey.y += (state.key.y - visualKey.y) * Math.min(1, dt * 22);
  for (const t of trail) t.life -= dt * 2.8;
  trail = trail.filter((t) => t.life > 0);

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const pad = 20;
  const maxDim = Math.max(state.cols, state.rows);
  const cell = Math.floor((canvas.width - pad * 2) / maxDim);
  const ox = Math.floor((canvas.width - cell * state.cols) / 2);
  const oy = Math.floor((canvas.height - cell * state.rows) / 2);

  // Floor tiles
  for (let y = 0; y < state.rows; y++) {
    for (let x = 0; x < state.cols; x++) {
      const px = ox + x * cell;
      const py = oy + y * cell;
      ctx.fillStyle = (x + y) % 2 === 0 ? '#182633' : '#15212d';
      ctx.fillRect(px, py, cell, cell);
    }
  }

  // Slide trail
  for (const t of trail) {
    ctx.fillStyle = `rgba(234, 179, 8, ${t.life * 0.28})`;
    ctx.fillRect(ox + t.x * cell + 6, oy + t.y * cell + 6, cell - 12, cell - 12);
  }

  // Walls
  for (const w of state.walls) {
    const px = ox + w.x * cell;
    const py = oy + w.y * cell;
    ctx.fillStyle = '#2d4154';
    ctx.beginPath();
    ctx.roundRect(px + 2, py + 2, cell - 4, cell - 4, 6);
    ctx.fill();
    ctx.strokeStyle = '#47627d';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Switches
  for (const sw of state.switches) {
    const cx = ox + (sw.x + 0.5) * cell;
    const cy = oy + (sw.y + 0.5) * cell;
    ctx.fillStyle = state.unlocked ? 'rgba(34, 197, 94, 0.22)' : 'rgba(234, 179, 8, 0.25)';
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = state.unlocked ? '#22c55e' : '#eab308';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('S', cx, cy);
  }

  // Vault Gates
  for (const g of state.gates) {
    const px = ox + g.x * cell;
    const py = oy + g.y * cell;
    if (state.unlocked) {
      ctx.strokeStyle = 'rgba(34, 197, 94, 0.4)';
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(px + 6, py + 6, cell - 12, cell - 12);
      ctx.setLineDash([]);
    } else {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.roundRect(px + 4, py + 4, cell - 8, cell - 8, 6);
      ctx.fill();
      ctx.fillStyle = '#fecaca';
      ctx.fillRect(px + cell * 0.25, py + 6, 4, cell - 12);
      ctx.fillRect(px + cell * 0.65, py + 6, 4, cell - 12);
    }
  }

  // Goal Gem Socket
  {
    const gx = ox + (state.goal.x + 0.5) * cell;
    const gy = oy + (state.goal.y + 0.5) * cell;
    const pulse = 1 + Math.sin(now * 0.005) * 0.08;
    const r = cell * 0.3 * pulse;
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(gx, gy - r);
    ctx.lineTo(gx + r, gy);
    ctx.lineTo(gx, gy + r);
    ctx.lineTo(gx - r, gy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#bbf7d0';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Heavy Bolts
  for (const b of state.bolts) {
    const px = ox + b.x * cell;
    const py = oy + b.y * cell;
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.roundRect(px + 5, py + 5, cell - 10, cell - 10, 8);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Rivet X
    ctx.strokeStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(px + 14, py + 14);
    ctx.lineTo(px + cell - 14, py + cell - 14);
    ctx.moveTo(px + cell - 14, py + 14);
    ctx.lineTo(px + 14, py + cell - 14);
    ctx.stroke();
  }

  // Key Core
  {
    const kx = ox + (visualKey.x + 0.5) * cell;
    const ky = oy + (visualKey.y + 0.5) * cell;
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(kx, ky, cell * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(kx, ky, cell * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  requestAnimationFrame(render);
}

loadLevel(0);
requestAnimationFrame(render);
