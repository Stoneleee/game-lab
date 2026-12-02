import {
  TOTAL_KICKS,
  clampTarget,
  advanceTiming,
  resolveShot,
  createMatchState,
  recordShotResult,
} from './logic.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const hudGoals = document.getElementById('hud-goals');
const hudScore = document.getElementById('hud-score');
const hudStreak = document.getElementById('hud-streak');
const hudBest = document.getElementById('hud-best');
const kickPips = document.getElementById('kick-pips');
const banner = document.getElementById('banner');
const endOverlay = document.getElementById('end-overlay');
const endTitle = document.getElementById('end-title');
const endDesc = document.getElementById('end-desc');
const btnShoot = document.getElementById('btn-shoot');
const btnRestart = document.getElementById('btn-restart');
const btnPlayAgain = document.getElementById('btn-play-again');
const btnMute = document.getElementById('btn-mute');
const modeRoundBtn = document.getElementById('mode-round');
const modeStreakBtn = document.getElementById('mode-streak');

const W = canvas.width;
const H = canvas.height;

// Goal rectangle in canvas coordinates
const GOAL = {
  left: 112,
  right: 528,
  top: 72,
  bottom: 242,
};
const GOAL_W = GOAL.right - GOAL.left;
const GOAL_H = GOAL.bottom - GOAL.top;
const BALL_START = { x: W / 2, y: 334 };

let audioCtx = null;
let muted = false;

function playTone(freq, dur, type = 'triangle', gainVal = 0.14) {
  if (muted) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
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
    // Ignore audio context restrictions
  }
}

function goalToCanvas(gx, gy) {
  const cx = GOAL.left + ((gx + 1) / 2) * GOAL_W;
  const cy = GOAL.bottom - gy * GOAL_H;
  return { x: cx, y: cy };
}

function canvasToGoal(cx, cy) {
  const gx = ((cx - GOAL.left) / GOAL_W) * 2 - 1;
  const gy = (GOAL.bottom - cy) / GOAL_H;
  return clampTarget(gx, gy);
}

let bestStreak = 0;
try {
  bestStreak = Number(localStorage.getItem('clutch-kick-best') || 0) || 0;
} catch {
  bestStreak = 0;
}

let match = createMatchState('round', TOTAL_KICKS, bestStreak);
let phase = 'aim'; // 'aim' | 'flight' | 'result'
let aim = { x: 0.55, y: 0.65 };
let rawTiming = 0.15;
let needle = 0.15;
let animT = 0;
let activeShot = null;
let netRipple = 0;
let bannerTimer = 0;
const keys = new Set();

function showBanner(text, kind) {
  banner.textContent = text;
  banner.className = `banner show ${kind || ''}`;
  bannerTimer = 1.25;
}

function updateHud() {
  hudGoals.textContent =
    match.mode === 'round' ? `${match.goals} / ${match.totalKicks}` : `${match.goals}`;
  hudScore.textContent = String(match.score);
  hudStreak.textContent = String(match.streak);
  hudBest.textContent = String(match.bestStreak);

  kickPips.innerHTML = '';
  if (match.mode === 'round') {
    for (let i = 0; i < match.totalKicks; i++) {
      const pip = document.createElement('span');
      const res = match.history[i];
      pip.className = 'pip';
      if (res === 'goal') {
        pip.classList.add('goal');
        pip.textContent = '✓';
      } else if (res) {
        pip.classList.add('miss');
        pip.textContent = '✕';
      } else if (i === match.kickIndex && !match.finished) {
        pip.classList.add('current');
        pip.textContent = String(i + 1);
      } else {
        pip.textContent = String(i + 1);
      }
      kickPips.appendChild(pip);
    }
  } else {
    const label = document.createElement('span');
    label.style.fontSize = '13px';
    label.style.color = '#93b8a8';
    label.textContent = `Sudden Death · ${match.streak} in a row`;
    kickPips.appendChild(label);
  }
}

function resetMatch(mode = match.mode) {
  match = createMatchState(mode, TOTAL_KICKS, bestStreak);
  phase = 'aim';
  activeShot = null;
  animT = 0;
  netRipple = 0;
  endOverlay.hidden = true;
  modeRoundBtn.classList.toggle('active', mode === 'round');
  modeStreakBtn.classList.toggle('active', mode === 'streak');
  banner.className = 'banner';
  updateHud();
}

function fireShot() {
  if (phase !== 'aim' || match.finished) return;
  activeShot = resolveShot({
    targetX: aim.x,
    targetY: aim.y,
    needle,
    kickIndex: match.kickIndex,
  });
  phase = 'flight';
  animT = 0;
  playTone(170, 0.12, 'sine', 0.2);
}

function finishFlight() {
  phase = 'result';
  animT = 0;
  match = recordShotResult(match, activeShot);
  if (match.bestStreak > bestStreak) {
    bestStreak = match.bestStreak;
    try {
      localStorage.setItem('clutch-kick-best', String(bestStreak));
    } catch {
      // ignore storage errors
    }
  }
  updateHud();

  if (activeShot.outcome === 'goal') {
    netRipple = 1;
    showBanner(activeShot.label, 'goal');
    playTone(523, 0.1, 'triangle', 0.16);
    setTimeout(() => playTone(659, 0.16, 'triangle', 0.16), 80);
  } else {
    showBanner(activeShot.label, 'miss');
    playTone(activeShot.outcome === 'post' ? 320 : 150, 0.18, 'sawtooth', 0.12);
  }
}

function showEndModal() {
  if (match.mode === 'round') {
    endTitle.textContent = match.won ? 'Clutch Victory!' : 'Shootout Over';
    endDesc.textContent = `Scored ${match.goals} of ${match.totalKicks} kicks · ${match.score} pts · Best streak ${match.bestStreak}.`;
  } else {
    endTitle.textContent = match.goals >= 5 ? 'Unstoppable Run!' : 'Streak Ended';
    endDesc.textContent = `You buried ${match.goals} in a row · ${match.score} pts · Best streak ${match.bestStreak}.`;
  }
  endOverlay.hidden = false;
}

function getCanvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * W,
    y: ((e.clientY - rect.top) / rect.height) * H,
  };
}

let pointerDownOnCanvas = false;
canvas.addEventListener('pointerdown', (e) => {
  if (match.finished) return;
  const pt = getCanvasPoint(e);
  aim = canvasToGoal(pt.x, pt.y);
  pointerDownOnCanvas = true;
  if (phase === 'aim') {
    fireShot();
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (phase !== 'aim' || match.finished) return;
  if (e.pointerType === 'mouse' || pointerDownOnCanvas) {
    const pt = getCanvasPoint(e);
    if (pt.y < GOAL.bottom + 45) {
      aim = canvasToGoal(pt.x, pt.y);
    }
  }
});

window.addEventListener('pointerup', () => {
  pointerDownOnCanvas = false;
});

window.addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', ' '].includes(e.key)) {
    e.preventDefault();
  }
  keys.add(e.key.toLowerCase());
  if (e.key === ' ' || e.key === 'Enter') {
    if (match.finished) {
      resetMatch();
    } else if (phase === 'aim') {
      fireShot();
    }
  } else if (e.key.toLowerCase() === 'r') {
    resetMatch();
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.key.toLowerCase());
});

btnShoot.addEventListener('click', () => {
  if (match.finished) resetMatch();
  else fireShot();
});
btnRestart.addEventListener('click', () => resetMatch());
btnPlayAgain.addEventListener('click', () => resetMatch());
modeRoundBtn.addEventListener('click', () => resetMatch('round'));
modeStreakBtn.addEventListener('click', () => resetMatch('streak'));

btnMute.addEventListener('click', () => {
  muted = !muted;
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(muted));
});

function drawPitch() {
  // Night stadium sky
  const sky = ctx.createLinearGradient(0, 0, 0, GOAL.bottom);
  sky.addColorStop(0, '#0a1622');
  sky.addColorStop(1, '#152b29');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, GOAL.bottom);

  // Floodlight glows
  for (const fx of [90, W - 90]) {
    const glow = ctx.createRadialGradient(fx, 22, 4, fx, 22, 110);
    glow.addColorStop(0, 'rgba(255,255,220,0.28)');
    glow.addColorStop(1, 'rgba(255,255,220,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, 160);
  }

  // Crowd silhouette strip
  ctx.fillStyle = '#0e1d1c';
  ctx.fillRect(0, GOAL.bottom - 34, W, 34);

  // Pitch turf stripes
  const turf = ctx.createLinearGradient(0, GOAL.bottom, 0, H);
  turf.addColorStop(0, '#166534');
  turf.addColorStop(1, '#14532d');
  ctx.fillStyle = turf;
  ctx.fillRect(0, GOAL.bottom, W, H - GOAL.bottom);

  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let i = 0; i < 6; i++) {
    if (i % 2 === 0) {
      ctx.fillRect(0, GOAL.bottom + i * 28, W, 28);
    }
  }

  // Penalty box lines
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, GOAL.bottom);
  ctx.lineTo(W, GOAL.bottom);
  ctx.moveTo(64, GOAL.bottom);
  ctx.lineTo(24, H);
  ctx.moveTo(W - 64, GOAL.bottom);
  ctx.lineTo(W - 24, H);
  ctx.stroke();

  // Penalty spot
  ctx.fillStyle = '#e2f5ea';
  ctx.beginPath();
  ctx.ellipse(BALL_START.x, BALL_START.y + 10, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawGoal() {
  // Net background
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(GOAL.left, GOAL.top, GOAL_W, GOAL_H);

  // Net mesh with ripple
  ctx.strokeStyle = 'rgba(235,255,245,0.22)';
  ctx.lineWidth = 1;
  const cols = 18;
  const rows = 8;
  const rippleAmp = netRipple * 7;

  for (let i = 1; i < cols; i++) {
    const x = GOAL.left + (GOAL_W * i) / cols;
    ctx.beginPath();
    ctx.moveTo(x, GOAL.top);
    ctx.quadraticCurveTo(x + Math.sin(i + netRipple * 10) * rippleAmp, GOAL.top + GOAL_H / 2, x, GOAL.bottom);
    ctx.stroke();
  }
  for (let j = 1; j < rows; j++) {
    const y = GOAL.top + (GOAL_H * j) / rows;
    ctx.beginPath();
    ctx.moveTo(GOAL.left, y);
    ctx.quadraticCurveTo(W / 2, y + Math.cos(j + netRipple * 9) * rippleAmp, GOAL.right, y);
    ctx.stroke();
  }

  // Corner bonus zone hints during aim
  if (phase === 'aim' && !match.finished) {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.10)';
    ctx.fillRect(GOAL.left + 4, GOAL.top + 4, 88, 66);
    ctx.fillRect(GOAL.right - 92, GOAL.top + 4, 88, 66);
  }

  // Posts & crossbar
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(GOAL.left, GOAL.bottom);
  ctx.lineTo(GOAL.left, GOAL.top);
  ctx.lineTo(GOAL.right, GOAL.top);
  ctx.lineTo(GOAL.right, GOAL.bottom);
  ctx.stroke();
}

function drawKeeper() {
  let kx = W / 2;
  let ky = GOAL.bottom - 52;
  let tilt = 0;

  if (activeShot && (phase === 'flight' || phase === 'result')) {
    const p = phase === 'flight' ? Math.min(1, animT / 0.48) : 1;
    const ease = 1 - Math.pow(1 - p, 3);
    const diveTarget = goalToCanvas(activeShot.keeper.diveX, activeShot.keeper.diveY);
    kx = W / 2 + (diveTarget.x - W / 2) * ease;
    ky = (GOAL.bottom - 52) + (diveTarget.y - (GOAL.bottom - 52)) * ease;
    tilt = Math.sign(activeShot.keeper.diveX) * 0.95 * ease;
  } else {
    // Ready bounce
    kx = W / 2 + Math.sin(performance.now() * 0.004) * 14;
    ky = GOAL.bottom - 52 + Math.abs(Math.sin(performance.now() * 0.008)) * 4;
  }

  ctx.save();
  ctx.translate(kx, ky);
  ctx.rotate(tilt);

  // Jersey torso
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.roundRect(-16, -20, 32, 42, 8);
  ctx.fill();

  // Head
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(0, -30, 11, 0, Math.PI * 2);
  ctx.fill();

  // Outstretched arms & gloves
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, -10);
  ctx.lineTo(-34, -22);
  ctx.moveTo(14, -10);
  ctx.lineTo(34, -22);
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(-36, -24, 7, 0, Math.PI * 2);
  ctx.arc(36, -24, 7, 0, Math.PI * 2);
  ctx.fill();

  // Shorts & legs
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-14, 20, 28, 14);
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-8, 34);
  ctx.lineTo(-10, 50);
  ctx.moveTo(8, 34);
  ctx.lineTo(10, 50);
  ctx.stroke();

  ctx.restore();
}

function drawAimReticle() {
  if (phase !== 'aim' || match.finished) return;
  const pt = goalToCanvas(aim.x, aim.y);
  ctx.save();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, 16, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(pt.x - 22, pt.y);
  ctx.lineTo(pt.x - 8, pt.y);
  ctx.moveTo(pt.x + 8, pt.y);
  ctx.lineTo(pt.x + 22, pt.y);
  ctx.moveTo(pt.x, pt.y - 22);
  ctx.lineTo(pt.x, pt.y - 8);
  ctx.moveTo(pt.x, pt.y + 8);
  ctx.lineTo(pt.x, pt.y + 22);
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBall() {
  let bx = BALL_START.x;
  let by = BALL_START.y;
  let radius = 18;
  let shadowY = BALL_START.y + 12;

  if (activeShot && (phase === 'flight' || phase === 'result')) {
    const t = phase === 'flight' ? Math.min(1, animT / 0.45) : 1;
    const dest = goalToCanvas(activeShot.landX, activeShot.landY);
    const arc = Math.sin(t * Math.PI) * 44;

    if (phase === 'flight') {
      bx = BALL_START.x + (dest.x - BALL_START.x) * t;
      by = BALL_START.y + (dest.y - BALL_START.y) * t - arc;
      radius = 18 - 7 * t;
      shadowY = BALL_START.y + 12 + (GOAL.bottom - (BALL_START.y + 12)) * t;
    } else {
      // Short bounce settle after impact
      const rt = Math.min(1, animT / 0.65);
      const bounceX =
        activeShot.outcome === 'saved' || activeShot.outcome === 'post'
          ? Math.sign(dest.x - W / 2 || 1) * 55 * rt
          : 0;
      const bounceY =
        activeShot.outcome === 'goal'
          ? (GOAL.bottom - 12 - dest.y) * Math.min(1, rt * 1.4)
          : 50 * rt;
      bx = dest.x + bounceX;
      by = dest.y + bounceY;
      radius = 11;
      shadowY = Math.min(H - 12, by + 10);
    }
  }

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(bx, shadowY, radius * 0.9, radius * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ball sphere
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Pentagon pattern accent
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(bx, by, radius * 0.36, 0, Math.PI * 2);
  ctx.fill();
}

function drawTimingBar() {
  const barW = 300;
  const barH = 16;
  const bx = (W - barW) / 2;
  const by = H - 30;

  // Bar background
  ctx.fillStyle = 'rgba(10, 20, 16, 0.85)';
  ctx.beginPath();
  ctx.roundRect(bx - 4, by - 4, barW + 8, barH + 8, 12);
  ctx.fill();

  // Red base
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.roundRect(bx, by, barW, barH, 8);
  ctx.fill();

  // Good yellow zone
  const goodHalf = Math.max(0.19, 0.24 - match.kickIndex * 0.008);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(bx + (0.5 - goodHalf) * barW, by, goodHalf * 2 * barW, barH);

  // Sweet-spot green zone
  const perfectHalf = Math.max(0.068, 0.098 - match.kickIndex * 0.005);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(bx + (0.5 - perfectHalf) * barW, by, perfectHalf * 2 * barW, barH);

  // Needle
  const nx = bx + needle * barW;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(nx - 3, by - 4, 6, barH + 8, 3);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) banner.className = 'banner';
  }
  if (netRipple > 0) {
    netRipple = Math.max(0, netRipple - dt * 1.4);
  }

  if (phase === 'aim' && !match.finished) {
    const aimSpeed = 1.6;
    let ax = aim.x;
    let ay = aim.y;
    if (keys.has('arrowleft') || keys.has('a')) ax -= aimSpeed * dt;
    if (keys.has('arrowright') || keys.has('d')) ax += aimSpeed * dt;
    if (keys.has('arrowup') || keys.has('w')) ay += aimSpeed * dt;
    if (keys.has('arrowdown') || keys.has('s')) ay -= aimSpeed * dt;
    aim = clampTarget(ax, ay);

    const next = advanceTiming(rawTiming, dt, match.kickIndex);
    rawTiming = next.rawPhase;
    needle = next.needle;
  } else if (phase === 'flight') {
    animT += dt;
    if (animT >= 0.45) {
      finishFlight();
    }
  } else if (phase === 'result') {
    animT += dt;
    if (animT >= 0.9) {
      if (match.finished) {
        showEndModal();
      } else {
        phase = 'aim';
        activeShot = null;
      }
    }
  }

  drawPitch();
  drawGoal();
  drawKeeper();
  drawAimReticle();
  drawBall();
  drawTimingBar();

  requestAnimationFrame(loop);
}

resetMatch('round');
requestAnimationFrame(loop);
