import {
  GRID_SIZE,
  EXIT_ROW,
  LEVELS,
  createState,
  getMoveBounds,
  applyMove,
  undoMove,
  solveLevel
} from './logic.js';

const PALETTE = {
  hero:   { body: '#ff4d5a', roof: '#ff8a93', stroke: '#9f1d28' },
  cobalt: { body: '#3b82f6', roof: '#7ab0ff', stroke: '#1d4ed8' },
  amber:  { body: '#f59e0b', roof: '#fcd34d', stroke: '#b45309' },
  teal:   { body: '#14b8a6', roof: '#5eead4', stroke: '#0f766e' },
  violet: { body: '#8b5cf6', roof: '#c4b5fd', stroke: '#5b21b6' },
  lime:   { body: '#84cc16', roof: '#bef264', stroke: '#4d7c0f' },
  pink:   { body: '#ec4899', roof: '#f9a8d4', stroke: '#9d174d' },
  slate:  { body: '#64748b', roof: '#94a3b8', stroke: '#334155' }
};

const PARS = LEVELS.map((l) => solveLevel(l).minMoves);
const STORAGE_KEY = 'web-genre-lab:park-jam:cleared';

let clearedLevels = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  if (Array.isArray(saved)) clearedLevels = new Set(saved);
} catch {
  clearedLevels = new Set();
}

let state = createState(0);
let selectedCarId = 'H';
let muted = false;
let audioCtx = null;

// Drag & smooth visual animation state
let drag = null; // { carId, startPx, startPy, origPos, bounds, livePos, bumpDir }
let bumpAnim = { carId: null, dx: 0, dy: 0, t: 0 };
let escapeAnim = { active: false, progress: 0 };
let lastTime = performance.now();

const canvas = document.getElementById('board-canvas');
const ctx = canvas.getContext('2d');
const hudLevel = document.getElementById('hud-level');
const hudLeft = document.getElementById('hud-left');
const hudUsed = document.getElementById('hud-used');
const statMoves = document.getElementById('stat-moves');
const levelSubtitle = document.getElementById('level-subtitle');
const btnUndo = document.getElementById('btn-undo');
const btnRestart = document.getElementById('btn-restart');
const btnLevels = document.getElementById('btn-levels');
const btnNext = document.getElementById('btn-next');
const btnMute = document.getElementById('btn-mute');
const overlay = document.getElementById('result-overlay');
const resultTitle = document.getElementById('result-title');
const resultDesc = document.getElementById('result-desc');
const btnOverlayPrimary = document.getElementById('btn-overlay-primary');
const btnOverlaySecondary = document.getElementById('btn-overlay-secondary');
const levelsModal = document.getElementById('levels-modal');
const levelGrid = document.getElementById('level-grid');
const btnCloseLevels = document.getElementById('btn-close-levels');

function beep(freq, dur = 0.07, type = 'triangle', gainVal = 0.08) {
  if (muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch {
    // AudioContext blocked or unavailable
  }
}

function saveCleared() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...clearedLevels]));
  } catch {
    // ignore storage errors
  }
}

function getLayout() {
  const pad = 28;
  const inner = canvas.width - pad * 2;
  const cell = inner / GRID_SIZE;
  return { pad, inner, cell };
}

function loadLevel(idx) {
  state = createState(idx);
  selectedCarId = 'H';
  drag = null;
  escapeAnim = { active: false, progress: 0 };
  overlay.hidden = true;
  syncHud();
}

function syncHud() {
  const par = PARS[state.levelIndex];
  const left = Math.max(0, state.level.moveLimit - state.moves);
  hudLevel.textContent = `${state.levelIndex + 1} / ${LEVELS.length}`;
  hudLeft.textContent = String(left);
  hudUsed.textContent = `${state.moves} / ${par}`;
  levelSubtitle.textContent = `Level ${state.level.id} · ${state.level.name}`;
  statMoves.classList.toggle('warn', left <= 2 && state.status === 'playing');
  btnUndo.disabled = state.history.length === 0 || escapeAnim.active;
  btnNext.disabled = state.levelIndex >= LEVELS.length - 1;
}

function showOverlay() {
  if (state.status === 'won') {
    clearedLevels.add(state.level.id);
    saveCleared();
    const par = PARS[state.levelIndex];
    const isLast = state.levelIndex === LEVELS.length - 1;
    resultTitle.textContent = isLast ? 'All Lots Cleared!' : 'Lot Cleared!';
    resultDesc.textContent =
      state.moves <= par
        ? `Clean escape in ${state.moves} moves (Par ${par})!`
        : `Escaped in ${state.moves} moves (Par ${par}).`;
    btnOverlaySecondary.textContent = 'Replay';
    btnOverlayPrimary.textContent = isLast ? 'Play Again' : 'Next Level';
    overlay.hidden = false;
  } else if (state.status === 'failed') {
    resultTitle.textContent = 'Lot Jammed!';
    resultDesc.textContent = `Out of moves (${state.level.moveLimit}). Undo your last slide or retry the lot.`;
    btnOverlaySecondary.textContent = 'Undo Move';
    btnOverlayPrimary.textContent = 'Retry Lot';
    overlay.hidden = false;
  } else {
    overlay.hidden = true;
  }
}

function commitMove(carId, targetPos) {
  const res = applyMove(state, carId, targetPos);
  if (!res.moved) return false;
  state = res.state;
  beep(320 + Math.min(220, state.moves * 18), 0.06, 'triangle', 0.07);
  syncHud();
  if (state.status === 'won') {
    escapeAnim = { active: true, progress: 0 };
    beep(523, 0.12, 'sine', 0.09);
    setTimeout(() => beep(659, 0.14, 'sine', 0.09), 90);
    setTimeout(() => beep(784, 0.2, 'sine', 0.1), 180);
  } else if (state.status === 'failed') {
    beep(170, 0.22, 'sawtooth', 0.07);
    showOverlay();
  }
  return true;
}

function pointerToCanvas(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * canvas.width,
    y: ((e.clientY - rect.top) / rect.height) * canvas.height
  };
}

function hitTestCar(px, py) {
  const { pad, cell } = getLayout();
  const gx = (px - pad) / cell;
  const gy = (py - pad) / cell;
  for (const car of state.cars) {
    const w = car.dir === 'h' ? car.len : 1;
    const h = car.dir === 'v' ? car.len : 1;
    if (gx >= car.x && gx <= car.x + w && gy >= car.y && gy <= car.y + h) {
      return car;
    }
  }
  return null;
}

canvas.addEventListener('pointerdown', (e) => {
  if (state.status !== 'playing' || escapeAnim.active) return;
  const pt = pointerToCanvas(e);
  const car = hitTestCar(pt.x, pt.y);
  if (!car) return;
  canvas.setPointerCapture(e.pointerId);
  selectedCarId = car.id;
  const origPos = car.dir === 'h' ? car.x : car.y;
  drag = {
    pointerId: e.pointerId,
    carId: car.id,
    dir: car.dir,
    startPx: pt.x,
    startPy: pt.y,
    origPos,
    livePos: origPos,
    bounds: getMoveBounds(state.cars, car.id),
    bumped: false
  };
});

canvas.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.pointerId) return;
  const pt = pointerToCanvas(e);
  const { cell } = getLayout();
  const deltaCells =
    drag.dir === 'h' ? (pt.x - drag.startPx) / cell : (pt.y - drag.startPy) / cell;
  const raw = drag.origPos + deltaCells;
  const clamped = Math.max(drag.bounds.min, Math.min(drag.bounds.max, raw));
  if ((raw < drag.bounds.min - 0.15 || raw > drag.bounds.max + 0.15) && !drag.bumped) {
    drag.bumped = true;
    const sign = raw < drag.bounds.min ? -1 : 1;
    bumpAnim = {
      carId: drag.carId,
      dx: drag.dir === 'h' ? sign * 5 : 0,
      dy: drag.dir === 'v' ? sign * 5 : 0,
      t: 1
    };
    beep(130, 0.045, 'square', 0.05);
  } else if (raw >= drag.bounds.min && raw <= drag.bounds.max) {
    drag.bumped = false;
  }
  drag.livePos = clamped;
});

function finishDrag(e) {
  if (!drag || e.pointerId !== drag.pointerId) return;
  const target = Math.round(drag.livePos);
  const carId = drag.carId;
  drag = null;
  commitMove(carId, target);
}

canvas.addEventListener('pointerup', finishDrag);
canvas.addEventListener('pointercancel', finishDrag);

window.addEventListener('keydown', (e) => {
  if (!levelsModal.hidden) {
    if (e.key === 'Escape') levelsModal.hidden = true;
    return;
  }
  if (e.key === 'z' || e.key === 'Z') {
    state = undoMove(state);
    overlay.hidden = true;
    syncHud();
    return;
  }
  if (e.key === 'r' || e.key === 'R') {
    loadLevel(state.levelIndex);
    return;
  }
  if (state.status !== 'playing' || !selectedCarId) return;
  const car = state.cars.find((c) => c.id === selectedCarId);
  if (!car) return;
  const delta =
    car.dir === 'h'
      ? e.key === 'ArrowRight' || e.key === 'd' ? 1 : e.key === 'ArrowLeft' || e.key === 'a' ? -1 : 0
      : e.key === 'ArrowDown' || e.key === 's' ? 1 : e.key === 'ArrowUp' || e.key === 'w' ? -1 : 0;
  if (delta !== 0) {
    e.preventDefault();
    const cur = car.dir === 'h' ? car.x : car.y;
    if (!commitMove(car.id, cur + delta)) {
      bumpAnim = {
        carId: car.id,
        dx: car.dir === 'h' ? delta * 6 : 0,
        dy: car.dir === 'v' ? delta * 6 : 0,
        t: 1
      };
      beep(130, 0.045, 'square', 0.05);
    }
  }
});

btnUndo.onclick = () => {
  state = undoMove(state);
  overlay.hidden = true;
  syncHud();
};
btnRestart.onclick = () => loadLevel(state.levelIndex);
btnNext.onclick = () => {
  if (state.levelIndex < LEVELS.length - 1) loadLevel(state.levelIndex + 1);
};
btnMute.onclick = () => {
  muted = !muted;
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(muted));
};
btnOverlayPrimary.onclick = () => {
  if (state.status === 'won') {
    const nextIdx = state.levelIndex < LEVELS.length - 1 ? state.levelIndex + 1 : 0;
    loadLevel(nextIdx);
  } else {
    loadLevel(state.levelIndex);
  }
};
btnOverlaySecondary.onclick = () => {
  if (state.status === 'failed') {
    state = undoMove(state);
    overlay.hidden = true;
    syncHud();
  } else {
    loadLevel(state.levelIndex);
  }
};
btnLevels.onclick = () => {
  levelGrid.innerHTML = LEVELS.map((lvl, idx) => {
    const isCleared = clearedLevels.has(lvl.id);
    const isCurrent = idx === state.levelIndex;
    return `<button class="level-item ${isCurrent ? 'active' : ''} ${isCleared ? 'cleared' : ''}" data-idx="${idx}" type="button">
      <span>#${lvl.id} ${lvl.name}</span>
      <span>${isCleared ? '✓' : `Par ${PARS[idx]}`}</span>
    </button>`;
  }).join('');
  levelsModal.hidden = false;
};
btnCloseLevels.onclick = () => {
  levelsModal.hidden = true;
};
levelGrid.onclick = (e) => {
  const btn = e.target.closest('button[data-idx]');
  if (!btn) return;
  loadLevel(Number(btn.dataset.idx));
  levelsModal.hidden = true;
};

function drawRoundedRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawCar(car, pad, cell) {
  let x = car.x;
  let y = car.y;
  if (drag && drag.carId === car.id) {
    if (car.dir === 'h') x = drag.livePos;
    else y = drag.livePos;
  }
  if (escapeAnim.active && car.id === 'H') {
    x = car.x + escapeAnim.progress * 2.4;
  }
  let ox = 0;
  let oy = 0;
  if (bumpAnim.carId === car.id && bumpAnim.t > 0) {
    ox = bumpAnim.dx * Math.sin(bumpAnim.t * Math.PI);
    oy = bumpAnim.dy * Math.sin(bumpAnim.t * Math.PI);
  }

  const gap = 5;
  const px = pad + x * cell + gap + ox;
  const py = pad + y * cell + gap + oy;
  const pw = (car.dir === 'h' ? car.len : 1) * cell - gap * 2;
  const ph = (car.dir === 'v' ? car.len : 1) * cell - gap * 2;
  const pal = PALETTE[car.color] || PALETTE.slate;

  // Drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  drawRoundedRect(px + 2, py + 5, pw, ph, 12);
  ctx.fill();

  // Body
  ctx.fillStyle = pal.body;
  drawRoundedRect(px, py, pw, ph, 12);
  ctx.fill();
  ctx.lineWidth = car.id === selectedCarId ? 3 : 2;
  ctx.strokeStyle = car.id === selectedCarId ? '#ffc857' : pal.stroke;
  ctx.stroke();

  // Cabin / Windshield
  const inset = 9;
  ctx.fillStyle = pal.roof;
  if (car.dir === 'h') {
    drawRoundedRect(px + pw * 0.22, py + inset, pw * 0.54, ph - inset * 2, 7);
  } else {
    drawRoundedRect(px + inset, py + ph * 0.22, pw - inset * 2, ph * 0.54, 7);
  }
  ctx.fill();

  // Direction guide dots / headlights
  ctx.fillStyle = car.id === 'H' ? '#fff7d1' : 'rgba(255,255,255,0.45)';
  if (car.dir === 'h') {
    ctx.beginPath();
    ctx.arc(px + pw - 7, py + 11, 3.2, 0, Math.PI * 2);
    ctx.arc(px + pw - 7, py + ph - 11, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(px + 11, py + ph - 7, 3, 0, Math.PI * 2);
    ctx.arc(px + pw - 11, py + ph - 7, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hero exit arrow
  if (car.id === 'H') {
    ctx.fillStyle = '#fff';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EXIT →', px + pw / 2, py + ph / 2);
  }
}

function render(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (bumpAnim.t > 0) {
    bumpAnim.t = Math.max(0, bumpAnim.t - dt * 8);
  }
  if (escapeAnim.active) {
    escapeAnim.progress = Math.min(1, escapeAnim.progress + dt * 2.4);
    if (escapeAnim.progress >= 1 && overlay.hidden) {
      showOverlay();
    }
  }

  const { pad, inner, cell } = getLayout();
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Asphalt lot background
  ctx.fillStyle = '#1d2436';
  drawRoundedRect(pad - 12, pad - 12, inner + 24, inner + 24, 18);
  ctx.fill();

  // Outer concrete curb with open exit gate on EXIT_ROW right side
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#3c4a6b';
  ctx.strokeRect(pad - 3, pad - 3, inner + 6, inner + 6);

  // Clear the exit gate gap on right curb
  const gateY = pad + EXIT_ROW * cell;
  ctx.fillStyle = '#1d2436';
  ctx.fillRect(pad + inner - 2, gateY + 2, 16, cell - 4);

  // Exit lane chevrons
  ctx.fillStyle = 'rgba(255, 200, 87, 0.14)';
  ctx.fillRect(pad, gateY, inner + 14, cell);
  ctx.fillStyle = '#ffc857';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('OUT', pad + inner + 14, gateY + cell / 2);

  // Parking grid slots
  ctx.strokeStyle = 'rgba(154, 167, 199, 0.16)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < GRID_SIZE; i++) {
    ctx.beginPath();
    ctx.moveTo(pad + i * cell, pad);
    ctx.lineTo(pad + i * cell, pad + inner);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(pad, pad + i * cell);
    ctx.lineTo(pad + inner, pad + i * cell);
    ctx.stroke();
  }

  // Selected car valid slide lane highlight
  if (state.status === 'playing' && selectedCarId) {
    const sel = state.cars.find((c) => c.id === selectedCarId);
    if (sel) {
      const b = getMoveBounds(state.cars, sel.id);
      ctx.fillStyle = 'rgba(255, 200, 87, 0.08)';
      if (sel.dir === 'h') {
        ctx.fillRect(pad + b.min * cell + 3, pad + sel.y * cell + 3, (b.max - b.min + sel.len) * cell - 6, cell - 6);
      } else {
        ctx.fillRect(pad + sel.x * cell + 3, pad + b.min * cell + 3, cell - 6, (b.max - b.min + sel.len) * cell - 6);
      }
    }
  }

  // Draw cars (hero last so it rides smoothly out the gate)
  for (const car of state.cars) {
    if (car.id !== 'H') drawCar(car, pad, cell);
  }
  const hero = state.cars.find((c) => c.id === 'H');
  if (hero) drawCar(hero, pad, cell);

  requestAnimationFrame(render);
}

loadLevel(0);
requestAnimationFrame(render);
