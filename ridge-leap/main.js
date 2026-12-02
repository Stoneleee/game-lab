import { LEVELS, createLevelState, stepLevel } from './logic.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const levelSubtitle = document.getElementById('level-subtitle');
const hudStage = document.getElementById('hud-stage');
const hudGems = document.getElementById('hud-gems');
const hudCleared = document.getElementById('hud-cleared');
const winOverlay = document.getElementById('win-overlay');
const winTitle = document.getElementById('win-title');
const winDesc = document.getElementById('win-desc');
const levelsOverlay = document.getElementById('levels-overlay');
const levelGrid = document.getElementById('level-grid');

const btnLevels = document.getElementById('btn-levels');
const btnCloseLevels = document.getElementById('btn-close-levels');
const btnMute = document.getElementById('btn-mute');
const btnPrev = document.getElementById('btn-prev');
const btnRestart = document.getElementById('btn-restart');
const btnNext = document.getElementById('btn-next');
const btnReplay = document.getElementById('btn-replay');
const btnNextWin = document.getElementById('btn-next-win');

const touchLeft = document.getElementById('touch-left');
const touchRight = document.getElementById('touch-right');
const touchJump = document.getElementById('touch-jump');

const W = canvas.width;
const H = canvas.height;

let audioCtx = null;
let muted = false;

function playTone(freq, dur, type = 'triangle', vol = 0.12) {
  if (muted) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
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
    // ignore audio errors
  }
}

const clearedSet = new Set();
try {
  const saved = JSON.parse(localStorage.getItem('ridge-leap-cleared') || '[]');
  if (Array.isArray(saved)) saved.forEach((n) => clearedSet.add(Number(n)));
} catch {
  // ignore storage errors
}

function saveCleared() {
  try {
    localStorage.setItem('ridge-leap-cleared', JSON.stringify([...clearedSet]));
  } catch {
    // ignore
  }
}

let state = createLevelState(0);
let deathTimer = 0;

const keys = { left: false, right: false, jumpHeld: false };
const touchState = { left: false, right: false, jumpHeld: false };
let jumpJustPressed = false;

function loadStage(idx) {
  const wrapped = ((idx % LEVELS.length) + LEVELS.length) % LEVELS.length;
  state = createLevelState(wrapped);
  deathTimer = 0;
  winOverlay.hidden = true;
  levelsOverlay.hidden = true;
  updateHud();
}

function updateHud() {
  levelSubtitle.textContent = `Stage ${state.levelIndex + 1} · ${state.def.name}`;
  hudStage.textContent = `${state.levelIndex + 1} / ${LEVELS.length}`;
  hudGems.textContent = `${state.gemsCount} / ${state.def.gems.length}`;
  hudCleared.textContent = `${clearedSet.size} / ${LEVELS.length}`;
}

function renderLevelGrid() {
  levelGrid.innerHTML = '';
  LEVELS.forEach((lvl, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lvl-btn';
    if (clearedSet.has(i)) btn.classList.add('cleared');
    if (i === state.levelIndex) btn.classList.add('current');
    btn.innerHTML = `<span>${i + 1}${clearedSet.has(i) ? ' ✓' : ''}</span><span style="font-size:10px;opacity:0.8">${lvl.name.split(' ')[0]}</span>`;
    btn.addEventListener('click', () => loadStage(i));
    levelGrid.appendChild(btn);
  });
}

// Keyboard listeners
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) {
    e.preventDefault();
  }
  if (k === 'arrowleft' || k === 'a') keys.left = true;
  if (k === 'arrowright' || k === 'd') keys.right = true;
  if (k === ' ' || k === 'w' || k === 'arrowup') {
    if (!keys.jumpHeld) jumpJustPressed = true;
    keys.jumpHeld = true;
  }
  if (k === 'r') loadStage(state.levelIndex);
  if (k === 'enter' && !winOverlay.hidden) {
    loadStage(state.levelIndex + 1);
  }
});

window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'arrowleft' || k === 'a') keys.left = false;
  if (k === 'arrowright' || k === 'd') keys.right = false;
  if (k === ' ' || k === 'w' || k === 'arrowup') keys.jumpHeld = false;
});

function bindTouchBtn(el, prop, isJump = false) {
  const down = (e) => {
    e.preventDefault();
    if (isJump && !touchState.jumpHeld) jumpJustPressed = true;
    touchState[prop] = true;
    el.classList.add('active');
  };
  const up = (e) => {
    e.preventDefault();
    touchState[prop] = false;
    el.classList.remove('active');
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', up);
}

bindTouchBtn(touchLeft, 'left');
bindTouchBtn(touchRight, 'right');
bindTouchBtn(touchJump, 'jumpHeld', true);

btnPrev.addEventListener('click', () => loadStage(state.levelIndex - 1));
btnNext.addEventListener('click', () => loadStage(state.levelIndex + 1));
btnRestart.addEventListener('click', () => loadStage(state.levelIndex));
btnReplay.addEventListener('click', () => loadStage(state.levelIndex));
btnNextWin.addEventListener('click', () => loadStage(state.levelIndex + 1));

btnLevels.addEventListener('click', () => {
  renderLevelGrid();
  levelsOverlay.hidden = false;
});
btnCloseLevels.addEventListener('click', () => {
  levelsOverlay.hidden = true;
});

btnMute.addEventListener('click', () => {
  muted = !muted;
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(muted));
});

function drawBackground(camX) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0f2140');
  sky.addColorStop(0.6, '#1e3a5f');
  sky.addColorStop(1, '#26496e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Parallax distant ridges
  ctx.fillStyle = '#162b4a';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = -40; x <= W + 80; x += 90) {
    const worldX = x + camX * 0.2;
    const peakY = 175 + Math.sin(worldX * 0.008) * 42 + Math.cos(worldX * 0.019) * 18;
    ctx.lineTo(x, peakY);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#10213a';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = -40; x <= W + 80; x += 70) {
    const worldX = x + camX * 0.4;
    const peakY = 235 + Math.sin(worldX * 0.011 + 1.4) * 32;
    ctx.lineTo(x, peakY);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
}

function drawWorld() {
  const camX = Math.round(state.cameraX);
  drawBackground(camX);

  ctx.save();
  ctx.translate(-camX, 0);

  // Static platforms
  for (const plat of state.def.platforms) {
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(plat.x, plat.y, plat.w, plat.h, 5);
    ctx.fill();

    // Grass / snow cap
    ctx.fillStyle = '#34d399';
    ctx.fillRect(plat.x, plat.y, plat.w, 7);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(plat.x, plat.y + 7, plat.w, 3);
  }

  // Moving platforms
  for (const m of state.movers) {
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(m.cx, m.cy, m.w, m.h, 5);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(m.cx + 4, m.cy + 3, m.w - 8, 4);
  }

  // Spikes
  for (const sk of state.def.spikes) {
    const count = Math.max(2, Math.round(sk.w / 14));
    const step = sk.w / count;
    ctx.fillStyle = '#f43f5e';
    for (let i = 0; i < count; i++) {
      ctx.beginPath();
      ctx.moveTo(sk.x + i * step, sk.y + sk.h);
      ctx.lineTo(sk.x + i * step + step / 2, sk.y);
      ctx.lineTo(sk.x + (i + 1) * step, sk.y + sk.h);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Bounce springs
  for (const sp of state.def.springs) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(sp.x + 4, sp.y + 6, sp.w - 8, sp.h - 6);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(sp.x, sp.y, sp.w, 7, 3);
    ctx.fill();
  }

  // Gems
  state.def.gems.forEach((g, idx) => {
    if (state.collectedGems[idx]) return;
    const bob = Math.sin(state.time * 5 + idx) * 4;
    ctx.save();
    ctx.translate(g.x, g.y + bob);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-7, -7, 14, 14);
    ctx.strokeStyle = '#fef9c3';
    ctx.lineWidth = 2;
    ctx.strokeRect(-7, -7, 14, 14);
    ctx.restore();
  });

  // Goal Flag
  const goal = state.def.goal;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(goal.x, goal.y - 24, 5, 64);
  const wave = Math.sin(state.time * 7) * 3;
  ctx.fillStyle = '#34d399';
  ctx.beginPath();
  ctx.moveTo(goal.x + 5, goal.y - 24);
  ctx.lineTo(goal.x + 34, goal.y - 14 + wave);
  ctx.lineTo(goal.x + 5, goal.y - 2);
  ctx.closePath();
  ctx.fill();

  // Player character
  const p = state.player;
  if (state.status !== 'dead' || Math.floor(deathTimer * 20) % 2 === 0) {
    ctx.fillStyle = state.status === 'dead' ? '#f43f5e' : '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.w, p.h, 6);
    ctx.fill();

    // Scarf & eyes
    ctx.fillStyle = '#f8fafc';
    const eyeX = p.facing > 0 ? p.x + 14 : p.x + 4;
    ctx.fillRect(eyeX, p.y + 8, 6, 6);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(eyeX + (p.facing > 0 ? 3 : 1), p.y + 10, 2, 3);
  }

  ctx.restore();
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (levelsOverlay.hidden && winOverlay.hidden) {
    if (state.status === 'playing') {
      const res = stepLevel(
        state,
        {
          left: keys.left || touchState.left,
          right: keys.right || touchState.right,
          jumpPressed: jumpJustPressed,
          jumpHeld: keys.jumpHeld || touchState.jumpHeld,
        },
        dt
      );
      jumpJustPressed = false;
      state = res.state;

      for (const ev of res.events) {
        if (ev === 'jump') playTone(360, 0.08, 'triangle', 0.11);
        else if (ev === 'spring') playTone(560, 0.14, 'sine', 0.14);
        else if (ev === 'gem') {
          playTone(740, 0.09, 'sine', 0.12);
          updateHud();
        } else if (ev === 'dead') {
          playTone(150, 0.2, 'sawtooth', 0.12);
          deathTimer = 0.42;
        } else if (ev === 'win') {
          clearedSet.add(state.levelIndex);
          saveCleared();
          updateHud();
          playTone(523, 0.1, 'triangle', 0.14);
          setTimeout(() => playTone(784, 0.18, 'triangle', 0.14), 90);
          const isFinal = state.levelIndex === LEVELS.length - 1;
          winTitle.textContent = isFinal ? 'Summit Reached! 🏔️' : `Stage ${state.levelIndex + 1} Cleared!`;
          winDesc.textContent = isFinal
            ? `You cleared all ${LEVELS.length} stages! Gems this stage: ${state.gemsCount}/${state.def.gems.length}.`
            : `Gems collected: ${state.gemsCount} / ${state.def.gems.length}. Ready for Stage ${state.levelIndex + 2}?`;
          btnNextWin.textContent = isFinal ? 'Play Stage 1' : 'Next Stage';
          winOverlay.hidden = false;
        }
      }
    } else if (state.status === 'dead') {
      jumpJustPressed = false;
      deathTimer -= dt;
      if (deathTimer <= 0) {
        loadStage(state.levelIndex);
      }
    }
  } else {
    jumpJustPressed = false;
  }

  drawWorld();
  requestAnimationFrame(loop);
}

loadStage(0);
requestAnimationFrame(loop);
