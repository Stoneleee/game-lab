import {
  GRAVITY,
  GROUND_Y,
  LAUNCHER_X,
  LAUNCHER_Y,
  MATERIALS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  createYardState,
  fireProjectile,
  launchVector,
  splitClusterProjectile,
  stepYard,
} from './logic.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const hudPct = document.getElementById('hud-pct');
const hudShots = document.getElementById('hud-shots');
const hudBroken = document.getElementById('hud-broken');
const hudScore = document.getElementById('hud-score');

const endOverlay = document.getElementById('end-overlay');
const endTitle = document.getElementById('end-title');
const endDesc = document.getElementById('end-desc');
const btnReplay = document.getElementById('btn-replay');
const btnNextYard = document.getElementById('btn-next-yard');

const yardButtons = Array.from(document.querySelectorAll('.yard-btn'));
const btnAmmoIron = document.getElementById('btn-ammo-iron');
const btnAmmoCluster = document.getElementById('btn-ammo-cluster');
const btnLaunch = document.getElementById('btn-launch');
const btnSplit = document.getElementById('btn-split');
const btnReset = document.getElementById('btn-reset');
const btnMute = document.getElementById('btn-mute');

let yardIdx = 0;
let state = createYardState(yardIdx);
let muted = false;
let audioCtx = null;
let prevStatus = 'ready';

const drag = { active: false, pointerId: null, startX: LAUNCHER_X, startY: LAUNCHER_Y, curX: LAUNCHER_X, curY: LAUNCHER_Y };

function playTone(freq, dur, type = 'triangle', vol = 0.06) {
  if (muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.45), audioCtx.currentTime + dur);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch {
    // Ignore audio errors prior to user interaction
  }
}

function loadYard(idx) {
  yardIdx = ((idx % 3) + 3) % 3;
  const keepAmmo = state.ammoType;
  state = createYardState(yardIdx);
  state.ammoType = keepAmmo;
  prevStatus = state.status;
  endOverlay.hidden = true;
  yardButtons.forEach((btn, i) => btn.classList.toggle('active', i === yardIdx));
  updateHud();
}

function setAmmo(type) {
  state.ammoType = type;
  btnAmmoIron.classList.toggle('active', type === 'iron');
  btnAmmoCluster.classList.toggle('active', type === 'cluster');
}

function updateHud() {
  hudPct.textContent = `${state.destructionPct}%`;
  hudShots.textContent = `${state.shotsLeft}`;
  hudBroken.textContent = `${state.brokenCount} / ${state.totalBlocks}`;
  hudScore.textContent = `${state.score}`;

  if (state.status === 'summary' && prevStatus !== 'summary') {
    const stars = state.destructionPct >= 85 ? '★★★' : state.destructionPct >= 55 ? '★★☆' : '★☆☆';
    endTitle.textContent = state.destructionPct >= 85 ? `Yard Demolished! ${stars}` : `Run Complete ${stars}`;
    endDesc.textContent = `${state.presetName} · ${state.destructionPct}% Wrecked · ${state.brokenCount} shattered, ${state.collapsedCount} toppled · Score ${state.score}`;
    endOverlay.hidden = false;
  }
  prevStatus = state.status;
}

function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * WORLD_WIDTH,
    y: ((e.clientY - rect.top) / rect.height) * WORLD_HEIGHT,
  };
}

function computeDragAim() {
  const dx = LAUNCHER_X - drag.curX;
  const dy = LAUNCHER_Y - drag.curY;
  const pull = Math.min(115, Math.hypot(dx, dy));
  const rawAngle = (Math.atan2(-dy, dx) * 180) / Math.PI;
  const angleDeg = Math.max(8, Math.min(76, rawAngle));
  const power = Math.max(0.25, Math.min(1, pull / 110));
  return { angleDeg, power, pull };
}

canvas.addEventListener('pointerdown', (e) => {
  const pt = canvasPoint(e);
  // If cluster shot is flying and player taps right side, split it!
  if (state.projectiles.some((p) => p.type === 'cluster' && !p.splitDone) && pt.x > 210) {
    if (splitClusterProjectile(state)) {
      playTone(620, 0.12, 'square', 0.05);
      return;
    }
  }
  if (state.shotsLeft <= 0 || state.status === 'summary') return;
  drag.active = true;
  drag.pointerId = e.pointerId;
  drag.curX = pt.x;
  drag.curY = pt.y;
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  if (!drag.active || e.pointerId !== drag.pointerId) return;
  const pt = canvasPoint(e);
  drag.curX = pt.x;
  drag.curY = pt.y;
  const aim = computeDragAim();
  state.angleDeg = aim.angleDeg;
  state.power = aim.power;
});

function releaseDrag(e) {
  if (!drag.active || (drag.pointerId !== null && e.pointerId !== drag.pointerId)) return;
  drag.active = false;
  drag.pointerId = null;
  const aim = computeDragAim();
  if (aim.pull > 14) {
    if (fireProjectile(state, aim.angleDeg, aim.power)) {
      playTone(230, 0.14, 'triangle', 0.07);
    }
  }
}

canvas.addEventListener('pointerup', releaseDrag);
canvas.addEventListener('pointercancel', () => {
  drag.active = false;
  drag.pointerId = null;
});

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  if (e.code === 'ArrowUp') state.angleDeg = Math.min(76, state.angleDeg + 3);
  if (e.code === 'ArrowDown') state.angleDeg = Math.max(8, state.angleDeg - 3);
  if (e.code === 'ArrowRight') state.power = Math.min(1, state.power + 0.05);
  if (e.code === 'ArrowLeft') state.power = Math.max(0.25, state.power - 0.05);
  if (e.code === 'Digit1') setAmmo('iron');
  if (e.code === 'Digit2') setAmmo('cluster');
  if (e.code === 'KeyR') loadYard(yardIdx);
  if (e.code === 'Space') {
    if (state.status === 'summary') {
      loadYard(yardIdx);
      return;
    }
    if (!splitClusterProjectile(state)) {
      if (fireProjectile(state)) playTone(230, 0.14, 'triangle', 0.07);
    } else {
      playTone(620, 0.12, 'square', 0.05);
    }
  }
});

yardButtons.forEach((btn) => {
  btn.addEventListener('click', () => loadYard(Number(btn.dataset.yard)));
});
btnAmmoIron.addEventListener('click', () => setAmmo('iron'));
btnAmmoCluster.addEventListener('click', () => setAmmo('cluster'));
btnLaunch.addEventListener('click', () => {
  if (fireProjectile(state)) playTone(230, 0.14, 'triangle', 0.07);
});
btnSplit.addEventListener('click', () => {
  if (splitClusterProjectile(state)) playTone(620, 0.12, 'square', 0.05);
});
btnReset.addEventListener('click', () => loadYard(yardIdx));
btnReplay.addEventListener('click', () => loadYard(yardIdx));
btnNextYard.addEventListener('click', () => loadYard(yardIdx + 1));
btnMute.addEventListener('click', () => {
  muted = !muted;
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(muted));
});

function draw() {
  ctx.save();
  if (state.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }

  // Warm sunset scrapyard sky
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#2b2436');
  sky.addColorStop(0.55, '#69424d');
  sky.addColorStop(1, '#c97b54');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Background crane silhouette
  ctx.strokeStyle = 'rgba(28, 22, 34, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(570, GROUND_Y);
  ctx.lineTo(570, 56);
  ctx.lineTo(410, 56);
  ctx.moveTo(570, 86);
  ctx.lineTo(525, 56);
  ctx.stroke();

  // Ground concrete slab
  ctx.fillStyle = '#3c3742';
  ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, WORLD_HEIGHT - GROUND_Y);
  ctx.fillStyle = '#5a5363';
  ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, 6);

  // Slingshot tower / launcher
  ctx.fillStyle = '#25212b';
  ctx.fillRect(LAUNCHER_X - 8, LAUNCHER_Y + 6, 16, GROUND_Y - LAUNCHER_Y - 6);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(LAUNCHER_X - 12, LAUNCHER_Y - 12);
  ctx.lineTo(LAUNCHER_X, LAUNCHER_Y + 12);
  ctx.lineTo(LAUNCHER_X + 12, LAUNCHER_Y - 12);
  ctx.stroke();

  // Trajectory preview dots when shots remain
  if (state.shotsLeft > 0 && state.status !== 'summary') {
    const { vx, vy } = launchVector(state.angleDeg, state.power);
    ctx.fillStyle = 'rgba(255, 248, 230, 0.75)';
    for (let i = 1; i <= 10; i++) {
      const t = i * 0.08;
      const px = LAUNCHER_X + vx * t;
      const py = LAUNCHER_Y + vy * t + 0.5 * GRAVITY * t * t;
      if (py > GROUND_Y) break;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(2, 4.5 - i * 0.25), 0, Math.PI * 2);
      ctx.fill();
    }

    // Slingshot band while dragging
    if (drag.active) {
      const pullX = Math.max(12, Math.min(LAUNCHER_X + 10, drag.curX));
      const pullY = Math.max(LAUNCHER_Y - 80, Math.min(GROUND_Y - 12, drag.curY));
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(LAUNCHER_X - 10, LAUNCHER_Y - 8);
      ctx.lineTo(pullX, pullY);
      ctx.lineTo(LAUNCHER_X + 10, LAUNCHER_Y - 8);
      ctx.stroke();

      ctx.fillStyle = state.ammoType === 'cluster' ? '#38bdf8' : '#334155';
      ctx.beginPath();
      ctx.arc(pullX, pullY, state.ammoType === 'cluster' ? 9 : 12, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Loaded ball resting in cradle
      ctx.fillStyle = state.ammoType === 'cluster' ? '#38bdf8' : '#334155';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(LAUNCHER_X, LAUNCHER_Y, state.ammoType === 'cluster' ? 9 : 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Intact blocks
  for (const b of state.blocks) {
    if (b.broken) continue;
    const mat = MATERIALS[b.material];
    ctx.save();
    ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
    ctx.rotate(b.angle);

    ctx.fillStyle = mat.color;
    ctx.strokeStyle = mat.border;
    ctx.lineWidth = 2;
    ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
    ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);

    if (b.material === 'barrel') {
      // Hazard stripe + flame dot
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-b.w / 2 + 2, -5, b.w - 4, 10);
      ctx.fillStyle = '#9a3412';
      ctx.font = '800 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TNT', 0, 3);
    } else if (b.material === 'glass') {
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-b.w / 2 + 4, -b.h / 2 + 4);
      ctx.lineTo(b.w / 2 - 6, b.h / 2 - 8);
      ctx.stroke();
    } else if (b.material === 'wood') {
      ctx.strokeStyle = 'rgba(110,69,32,0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-b.w / 2 + 2, -b.h / 2 + 2);
      ctx.lineTo(b.w / 2 - 2, b.h / 2 - 2);
      ctx.stroke();
    }

    // Cracks if damaged
    if (b.hp < b.maxHp * 0.72) {
      ctx.strokeStyle = 'rgba(15, 10, 10, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-b.w * 0.25, -b.h * 0.2);
      ctx.lineTo(0, 0);
      ctx.lineTo(b.w * 0.22, b.h * 0.25);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Debris shards
  for (const d of state.debris) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.angle);
    ctx.globalAlpha = Math.min(1, d.life);
    ctx.fillStyle = d.color;
    ctx.fillRect(-d.size / 2, -d.size / 2, d.size, d.size * 0.7);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Blasts
  for (const bl of state.blasts) {
    const p = 1 - bl.life / bl.maxLife;
    ctx.strokeStyle = bl.color;
    ctx.fillStyle = bl.color;
    ctx.globalAlpha = (1 - p) * 0.32;
    ctx.beginPath();
    ctx.arc(bl.x, bl.y, bl.radius * (0.3 + p * 0.75), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1 - p;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Projectiles
  for (const p of state.projectiles) {
    ctx.fillStyle = p.type === 'iron' ? '#1e293b' : '#38bdf8';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Aim readout
  ctx.fillStyle = 'rgba(20, 18, 26, 0.72)';
  ctx.fillRect(10, 10, 152, 26);
  ctx.fillStyle = '#f8f5ef';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Angle ${Math.round(state.angleDeg)}° · Power ${Math.round(state.power * 100)}%`, 18, 27);

  ctx.restore();
}

let lastTs = performance.now();
function loop(ts) {
  const dt = Math.min(0.03, (ts - lastTs) / 1000);
  lastTs = ts;

  stepYard(state, dt);
  if (state.lastEvent === 'boom') playTone(95, 0.34, 'sawtooth', 0.09);
  else if (state.lastEvent === 'glass') playTone(920, 0.09, 'sine', 0.045);
  else if (state.lastEvent === 'crunch') playTone(165, 0.11, 'square', 0.045);

  updateHud();
  draw();
  requestAnimationFrame(loop);
}

updateHud();
draw();
requestAnimationFrame(loop);
