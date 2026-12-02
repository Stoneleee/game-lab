import {
  STAGE_W,
  STAGE_H,
  LEVELS,
  createLevelState,
  stepGame
} from './logic.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const hudLevel = document.getElementById('hud-level');
const hudDeaths = document.getElementById('hud-deaths');
const hudHint = document.getElementById('hud-hint');
const levelSubtitle = document.getElementById('level-subtitle');
const winOverlay = document.getElementById('win-overlay');
const winTitle = document.getElementById('win-title');
const winDesc = document.getElementById('win-desc');
const btnReplay = document.getElementById('btn-replay');
const btnNext = document.getElementById('btn-next');
const btnPrev = document.getElementById('btn-prev');
const btnRestart = document.getElementById('btn-restart');
const btnSkip = document.getElementById('btn-skip');
const btnMute = document.getElementById('btn-mute');

const keys = { left: false, right: false, jumpHeld: false, jumpQueued: false };
const touch = { left: false, right: false };

let state = createLevelState(0, 0);
let prevStatus = 'playing';
let muted = false;
let audioCtx = null;
let shakeTime = 0;
let lastNow = performance.now();

function beep(freq, dur = 0.08, type = 'square', vol = 0.06) {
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

function loadLevel(idx, keepDeaths = true) {
  state = createLevelState(idx, keepDeaths ? state.deaths : 0);
  prevStatus = 'playing';
  winOverlay.hidden = true;
  syncHud();
}

function syncHud() {
  hudLevel.textContent = `${state.levelIndex + 1} / ${LEVELS.length}`;
  hudDeaths.textContent = String(state.deaths);
  hudHint.textContent = state.level.hint;
  levelSubtitle.textContent = `Room ${state.level.id} · ${state.level.name}`;
  btnPrev.disabled = state.levelIndex === 0;
  btnSkip.disabled = state.levelIndex === LEVELS.length - 1;
}

window.addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space', ' '].includes(e.key)) {
    e.preventDefault();
  }
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') {
    if (!keys.jumpHeld) keys.jumpQueued = true;
    keys.jumpHeld = true;
    if (state.status === 'won') {
      const nextIdx = state.levelIndex < LEVELS.length - 1 ? state.levelIndex + 1 : 0;
      loadLevel(nextIdx, nextIdx !== 0);
    }
  }
  if (e.key === 'r' || e.key === 'R') loadLevel(state.levelIndex, true);
});

window.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') keys.jumpHeld = false;
});

function bindTouchButton(id, onDown, onUp) {
  const el = document.getElementById(id);
  const down = (e) => {
    e.preventDefault();
    el.classList.add('pressed');
    onDown();
  };
  const up = (e) => {
    e.preventDefault();
    el.classList.remove('pressed');
    onUp();
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', up);
}

bindTouchButton('touch-left', () => { touch.left = true; }, () => { touch.left = false; });
bindTouchButton('touch-right', () => { touch.right = true; }, () => { touch.right = false; });
bindTouchButton('touch-jump', () => { keys.jumpQueued = true; }, () => {});

btnReplay.onclick = () => loadLevel(state.levelIndex, true);
btnRestart.onclick = () => loadLevel(state.levelIndex, true);
btnPrev.onclick = () => { if (state.levelIndex > 0) loadLevel(state.levelIndex - 1, true); };
btnSkip.onclick = () => { if (state.levelIndex < LEVELS.length - 1) loadLevel(state.levelIndex + 1, true); };
btnNext.onclick = () => {
  const isLast = state.levelIndex === LEVELS.length - 1;
  loadLevel(isLast ? 0 : state.levelIndex + 1, !isLast);
};
btnMute.onclick = () => {
  muted = !muted;
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(muted));
};

function drawFlag(x, y, w, h, color, label) {
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(x + 4, y, 4, h);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 2);
  ctx.lineTo(x + w + 8, y + 12);
  ctx.lineTo(x + 8, y + 24);
  ctx.closePath();
  ctx.fill();
  if (label) {
    ctx.fillStyle = '#fff';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + 16, y - 5);
  }
}

function drawSpikes(x, y, w, h, color = '#ff5c77') {
  const count = Math.max(2, Math.round(w / 14));
  const sw = w / count;
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * sw, y + h);
    ctx.lineTo(x + (i + 0.5) * sw, y);
    ctx.lineTo(x + (i + 1) * sw, y + h);
    ctx.closePath();
    ctx.fill();
  }
}

function render(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;

  const jumpPressed = keys.jumpQueued;
  keys.jumpQueued = false;

  const skipGotcha = state.status === 'gotcha' && state.gotchaTimer < 0.35 && jumpPressed;
  const wasOnGround = state.player.onGround;

  state = stepGame(
    state,
    {
      left: keys.left || touch.left,
      right: keys.right || touch.right,
      jumpPressed,
      skipGotcha
    },
    dt
  );

  if (jumpPressed && wasOnGround && state.status === 'playing') {
    beep(420, 0.07, 'triangle', 0.06);
  }

  if (state.status !== prevStatus) {
    if (state.status === 'gotcha') {
      shakeTime = 0.24;
      beep(180, 0.12, 'sawtooth', 0.08);
      setTimeout(() => beep(125, 0.16, 'sawtooth', 0.07), 80);
    } else if (state.status === 'won') {
      beep(523, 0.1, 'triangle', 0.08);
      setTimeout(() => beep(784, 0.16, 'triangle', 0.09), 90);
      const isLast = state.levelIndex === LEVELS.length - 1;
      winTitle.textContent = isLast ? 'All 10 Pranks Survived!' : 'Outsmarted It!';
      winDesc.textContent = isLast
        ? `Total pranks fallen for: ${state.deaths}. Trust issues officially mastered.`
        : `Room ${state.level.id} cleared. Total pranked: ${state.deaths}.`;
      btnNext.textContent = isLast ? 'Play Again' : 'Next Room';
      winOverlay.hidden = false;
    }
    prevStatus = state.status;
    syncHud();
  }

  if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

  ctx.save();
  if (shakeTime > 0) {
    const mag = shakeTime * 28;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  // Background
  ctx.fillStyle = '#1b1729';
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  // Subtle wallpaper grid
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= STAGE_W; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, STAGE_H); ctx.stroke();
  }
  for (let y = 0; y <= STAGE_H; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(STAGE_W, y); ctx.stroke();
  }

  // Platforms
  for (const pl of state.platforms) {
    if (pl.open) continue;
    if (pl.trap === 'open-on-button') {
      ctx.fillStyle = '#ff5c77';
      ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
      ctx.fillStyle = '#fff';
      ctx.font = '700 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('LOCK', pl.x + pl.w / 2, pl.y + pl.h / 2);
      continue;
    }
    ctx.fillStyle = pl.trap === 'drop-solid' ? '#4a3d6e' : '#352d4f';
    ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
    ctx.fillStyle = pl.triggered && pl.trap === 'drop-delayed' ? '#ffc857' : '#584b82';
    ctx.fillRect(pl.x, pl.y, pl.w, 6);
  }

  // Buttons
  for (const btn of state.buttons) {
    const h = btn.pressed ? 4 : btn.h;
    const y = btn.y + (btn.h - h);
    ctx.fillStyle = btn.pressed ? '#22c55e' : '#38e29d';
    ctx.fillRect(btn.x, y, btn.w, h);
    ctx.fillStyle = '#e5ffef';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y - 6);
  }

  // Fake flags
  for (const ff of state.fakeFlags) {
    if (ff.popped) {
      drawSpikes(ff.x - 8, ff.y + ff.h - 20, 44, 20, '#ffc857');
    } else {
      drawFlag(ff.x, ff.y, ff.w, ff.h, '#ffc857', 'GOLD!');
    }
  }

  // Real exit flag
  drawFlag(state.flag.x, state.flag.y, state.flag.w, state.flag.h, '#38e29d', '');

  // Hazards
  for (const h of state.hazards) {
    if (h.kind === 'popup-spike' || h.kind === 'static-spike') {
      if (h.active) {
        drawSpikes(h.x, h.y, h.w, h.h);
      } else if (h.triggered) {
        // Tiny rattle preview right before popping
        ctx.fillStyle = 'rgba(255, 92, 119, 0.5)';
        ctx.fillRect(h.x, h.y + h.h - 4, h.w, 4);
      }
    } else if (h.kind === 'crusher') {
      ctx.fillStyle = '#ff5c77';
      ctx.fillRect(h.x, h.y, h.w, h.h);
      drawSpikes(h.x, h.y + h.h, h.w, 10, '#ff8aa0');
    } else if (h.kind === 'chaser') {
      ctx.fillStyle = '#ff4d6d';
      ctx.fillRect(h.x, h.y, h.w, h.h);
      // Cheeky eyes on the chaser
      ctx.fillStyle = '#fff';
      ctx.fillRect(h.x + h.w - 22, h.y + 18, 12, 12);
      ctx.fillStyle = '#161320';
      ctx.fillRect(h.x + h.w - 15, h.y + 22, 5, 5);
    }
  }

  // Player character
  const p = state.player;
  ctx.fillStyle = state.status === 'gotcha' ? '#ff5c77' : '#60a5fa';
  ctx.beginPath();
  ctx.roundRect(p.x, p.y, p.w, p.h, 6);
  ctx.fill();

  // Expressive eyes
  const eyeX = p.facing > 0 ? p.x + 14 : p.x + 4;
  ctx.fillStyle = '#fff';
  ctx.fillRect(eyeX, p.y + 8, 8, 8);
  ctx.fillStyle = '#111';
  if (state.status === 'gotcha') {
    ctx.font = '700 10px sans-serif';
    ctx.fillText('x', eyeX + 1, p.y + 15);
  } else {
    ctx.fillRect(eyeX + (p.facing > 0 ? 4 : 1), p.y + 10, 3, 4);
  }

  // GOTCHA! comic beat banner
  if (state.status === 'gotcha') {
    ctx.fillStyle = 'rgba(22, 19, 32, 0.62)';
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    ctx.fillStyle = '#ff5c77';
    ctx.font = '900 46px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GOTCHA!', STAGE_W / 2, STAGE_H / 2 - 12);
    ctx.fillStyle = '#ffc857';
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText(state.gotchaQuip, STAGE_W / 2, STAGE_H / 2 + 24);
  }

  ctx.restore();
  requestAnimationFrame(render);
}

loadLevel(0, false);
requestAnimationFrame(render);
