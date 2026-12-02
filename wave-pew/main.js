import { ARENA, WAVES, createGameState, stepGame } from './logic.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const hudHp = document.getElementById('hud-hp');
const hudWave = document.getElementById('hud-wave');
const hudLeft = document.getElementById('hud-left');
const hudScore = document.getElementById('hud-score');
const endOverlay = document.getElementById('end-overlay');
const endTitle = document.getElementById('end-title');
const endDesc = document.getElementById('end-desc');
const btnPlayAgain = document.getElementById('btn-play-again');
const btnDash = document.getElementById('btn-dash');
const btnAutofire = document.getElementById('btn-autofire');
const btnRestart = document.getElementById('btn-restart');
const btnMute = document.getElementById('btn-mute');
const stickPad = document.getElementById('stick-pad');
const stickKnob = document.getElementById('stick-knob');
const weaponBtns = [...document.querySelectorAll('.weap-btn')];

let audioCtx = null;
let muted = false;

function playTone(freq, dur, type = 'square', vol = 0.07) {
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

let state = createGameState();
let autoFire = true;
let pointerAim = { active: false, x: ARENA.w / 2 + 60, y: ARENA.h / 2, down: false };
let stickVec = { x: 0, y: 0, pointerId: null };
let dashQueued = false;
let selectedWeapon = 'pulse';
const keys = new Set();

function resetGame() {
  state = createGameState();
  state.player.weaponId = selectedWeapon;
  endOverlay.hidden = true;
  dashQueued = false;
  updateHud();
}

function setWeapon(id) {
  selectedWeapon = id;
  state.player.weaponId = id;
  weaponBtns.forEach((b) => b.classList.toggle('active', b.dataset.weapon === id));
}

function updateHud() {
  const hp = state.player.hp;
  hudHp.textContent = '♥'.repeat(hp) + '♡'.repeat(Math.max(0, state.player.maxHp - hp));
  hudWave.textContent = `${state.waveIndex + 1} / ${WAVES.length}`;
  hudLeft.textContent = String(state.enemies.length + state.spawnQueue.length);
  hudScore.textContent = String(state.score);
}

// Keyboard controls
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k);
  if (k === ' ' || k === 'shift') dashQueued = true;
  if (k === '1') setWeapon('pulse');
  if (k === '2') setWeapon('scatter');
  if (k === '3') setWeapon('rail');
  if (k === 'r') resetGame();
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.key.toLowerCase());
});

// Canvas pointer aiming
function updateCanvasAim(e) {
  const rect = canvas.getBoundingClientRect();
  pointerAim.x = ((e.clientX - rect.left) / rect.width) * ARENA.w;
  pointerAim.y = ((e.clientY - rect.top) / rect.height) * ARENA.h;
  pointerAim.active = true;
}

canvas.addEventListener('pointerdown', (e) => {
  updateCanvasAim(e);
  pointerAim.down = true;
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' || pointerAim.down) updateCanvasAim(e);
});
window.addEventListener('pointerup', () => {
  pointerAim.down = false;
});

// Virtual joystick for mobile
function updateStick(e) {
  const rect = stickPad.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.36;
  let dx = e.clientX - cx;
  let dy = e.clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  stickVec.x = dx / maxR;
  stickVec.y = dy / maxR;
  stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
}

stickPad.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  stickVec.pointerId = e.pointerId;
  stickPad.setPointerCapture(e.pointerId);
  updateStick(e);
});
stickPad.addEventListener('pointermove', (e) => {
  if (e.pointerId !== stickVec.pointerId) return;
  updateStick(e);
});
const releaseStick = (e) => {
  if (e.pointerId !== stickVec.pointerId) return;
  stickVec.pointerId = null;
  stickVec.x = 0;
  stickVec.y = 0;
  stickKnob.style.transform = 'translate(0px, 0px)';
};
stickPad.addEventListener('pointerup', releaseStick);
stickPad.addEventListener('pointercancel', releaseStick);

weaponBtns.forEach((btn) => {
  btn.addEventListener('click', () => setWeapon(btn.dataset.weapon));
});

btnDash.addEventListener('click', () => {
  dashQueued = true;
});

btnAutofire.addEventListener('click', () => {
  autoFire = !autoFire;
  btnAutofire.textContent = `Auto-Fire: ${autoFire ? 'ON' : 'OFF'}`;
  btnAutofire.classList.toggle('toggle-on', autoFire);
});

btnRestart.addEventListener('click', resetGame);
btnPlayAgain.addEventListener('click', resetGame);
btnMute.addEventListener('click', () => {
  muted = !muted;
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(muted));
});

function computeAimAngle() {
  const p = state.player;
  if (pointerAim.active) {
    return Math.atan2(pointerAim.y - p.y, pointerAim.x - p.x);
  }
  // Auto-aim nearest enemy if user hasn't touched canvas yet (great for mobile stick)
  if (state.enemies.length > 0) {
    let nearest = state.enemies[0];
    let bestD = Infinity;
    for (const e of state.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bestD) {
        bestD = d;
        nearest = e;
      }
    }
    return Math.atan2(nearest.y - p.y, nearest.x - p.x);
  }
  return p.aimAngle;
}

function drawArena() {
  // Floor grid
  ctx.fillStyle = '#090c17';
  ctx.fillRect(0, 0, ARENA.w, ARENA.h);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= ARENA.w; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, ARENA.h);
    ctx.stroke();
  }
  for (let y = 0; y <= ARENA.h; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(ARENA.w, y);
    ctx.stroke();
  }

  // Player bullets
  for (const b of state.bullets) {
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Enemy plasma orbs
  for (const orb of state.enemyOrbs) {
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe4e6';
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, orb.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  // Enemies
  for (const e of state.enemies) {
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = e.isBoss ? 3 : 1.5;
    ctx.stroke();

    // HP bar if damaged or boss
    if (e.hp < e.maxHp || e.isBoss) {
      const bw = e.radius * 2.1;
      const bx = e.x - bw / 2;
      const by = e.y - e.radius - 10;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(bx, by, bw, 5);
      ctx.fillStyle = '#34d399';
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 5);
    }
  }

  // Player ship
  const p = state.player;
  const blink = p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0;
  if (!blink) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.aimAngle);

    // Dash trail aura
    if (p.dashTimer > 0) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.beginPath();
      ctx.arc(-6, 0, p.radius + 7, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(p.radius + 4, 0);
    ctx.lineTo(-p.radius, -p.radius * 0.85);
    ctx.lineTo(-p.radius * 0.55, 0);
    ctx.lineTo(-p.radius, p.radius * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Aim reticle when pointer active
  if (pointerAim.active && state.status === 'playing') {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(pointerAim.x, pointerAim.y, 10, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Wave banner
  if (state.waveBannerTimer > 0 && state.status === 'playing') {
    const waveDef = WAVES[state.waveIndex];
    ctx.fillStyle = 'rgba(10, 14, 28, 0.82)';
    ctx.beginPath();
    ctx.roundRect(ARENA.w / 2 - 140, 16, 280, 38, 12);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Wave ${state.waveIndex + 1}: ${waveDef.name}`, ARENA.w / 2, 41);
  }
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (state.status === 'playing') {
    let mx = stickVec.x;
    let my = stickVec.y;
    if (keys.has('arrowleft') || keys.has('a')) mx -= 1;
    if (keys.has('arrowright') || keys.has('d')) mx += 1;
    if (keys.has('arrowup') || keys.has('w')) my -= 1;
    if (keys.has('arrowdown') || keys.has('s')) my += 1;

    const aimAngle = computeAimAngle();
    const shouldFire = pointerAim.down || (autoFire && state.enemies.length > 0);
    const res = stepGame(state, {
      moveX: mx,
      moveY: my,
      aimAngle,
      firing: shouldFire,
      dashPressed: dashQueued,
      weaponId: selectedWeapon,
    }, dt);
    dashQueued = false;

    for (const ev of res.events) {
      if (ev === 'fire:pulse') playTone(560, 0.04, 'square', 0.05);
      else if (ev === 'fire:scatter') playTone(220, 0.08, 'sawtooth', 0.07);
      else if (ev === 'fire:rail') playTone(820, 0.1, 'triangle', 0.08);
      else if (ev === 'dash') playTone(420, 0.09, 'sine', 0.09);
      else if (ev === 'kill') playTone(320, 0.07, 'triangle', 0.08);
      else if (ev === 'hurt') playTone(120, 0.16, 'sawtooth', 0.12);
      else if (ev === 'wave-clear') playTone(640, 0.16, 'triangle', 0.12);
      else if (ev === 'won' || ev === 'lost') {
        endTitle.textContent = ev === 'won' ? 'All 6 Waves Cleared!' : 'Overrun!';
        endDesc.textContent = `Final Score: ${state.score} · Eliminations: ${state.kills} · Reached Wave ${state.waveIndex + 1}/${WAVES.length}.`;
        endOverlay.hidden = false;
      }
    }

    updateHud();
  }

  drawArena();
  requestAnimationFrame(loop);
}

resetGame();
requestAnimationFrame(loop);
