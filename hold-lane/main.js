import {
  MAP,
  PATH,
  PADS,
  TOWERS,
  WAVES,
  createInitialState,
  getTowerStats,
  placeTower,
  upgradeTower,
  sellTower,
  startNextWave,
  stepDefense,
} from './logic.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const hudGold = document.getElementById('hud-gold');
const hudLives = document.getElementById('hud-lives');
const hudWave = document.getElementById('hud-wave');
const inspectorInfo = document.getElementById('inspector-info');
const btnUpgrade = document.getElementById('btn-upgrade');
const btnSell = document.getElementById('btn-sell');
const btnWave = document.getElementById('btn-wave');
const btnSpeed = document.getElementById('btn-speed');
const btnRestart = document.getElementById('btn-restart');
const btnPlayAgain = document.getElementById('btn-play-again');
const btnMute = document.getElementById('btn-mute');
const endOverlay = document.getElementById('end-overlay');
const endTitle = document.getElementById('end-title');
const endDesc = document.getElementById('end-desc');
const towerBtns = [...document.querySelectorAll('.tower-btn')];

let audioCtx = null;
let muted = false;

function playTone(freq, dur, type = 'triangle', vol = 0.08) {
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
    // ignore
  }
}

let state = createInitialState();
let buildType = 'dart';
let selectedTowerId = null;
let speedMult = 1;

function resetGame() {
  state = createInitialState();
  selectedTowerId = null;
  speedMult = 1;
  btnSpeed.textContent = '1x';
  endOverlay.hidden = true;
  updateUi();
}

function setBuildType(type) {
  buildType = type;
  selectedTowerId = null;
  towerBtns.forEach((b) => b.classList.toggle('selected', b.dataset.tower === type));
  updateUi();
}

function updateUi() {
  hudGold.textContent = `$${state.gold}`;
  hudLives.textContent = String(state.lives);
  hudWave.textContent = `${Math.max(0, state.waveIndex + 1)} / ${WAVES.length}`;

  if (state.waveActive) {
    btnWave.disabled = true;
    btnWave.textContent = `Wave ${state.waveIndex + 1}: ${WAVES[state.waveIndex].name}…`;
  } else if (state.waveIndex + 1 < WAVES.length && state.status === 'playing') {
    btnWave.disabled = false;
    btnWave.textContent = `Send Wave ${state.waveIndex + 2} (${WAVES[state.waveIndex + 1].name})`;
  } else {
    btnWave.disabled = true;
    btnWave.textContent = state.status === 'won' ? 'All Waves Cleared!' : 'Match Ended';
  }

  const sel = state.towers.find((t) => t.id === selectedTowerId) || null;
  if (sel) {
    const spec = TOWERS[sel.type];
    const refund = Math.floor(sel.invested * 0.7);
    if (sel.level === 0) {
      inspectorInfo.innerHTML = `<strong>${spec.name} Lv1</strong> · ${spec.role}`;
      btnUpgrade.disabled = state.gold < spec.upgradeCost || state.status !== 'playing';
      btnUpgrade.textContent = `Upgrade Lv2 ($${spec.upgradeCost})`;
    } else {
      inspectorInfo.innerHTML = `<strong>${spec.name} Lv2 (MAX)</strong> · Overdriven`;
      btnUpgrade.disabled = true;
      btnUpgrade.textContent = 'MAX Lv2';
    }
    btnSell.disabled = state.status !== 'playing';
    btnSell.textContent = `Sell (+$${refund})`;
  } else {
    const spec = TOWERS[buildType];
    inspectorInfo.innerHTML = `Build mode: <strong>${spec.name} ($${spec.cost})</strong> — tap any dashed pad.`;
    btnUpgrade.disabled = true;
    btnUpgrade.textContent = 'Upgrade Lv2';
    btnSell.disabled = true;
    btnSell.textContent = 'Sell';
  }
}

canvas.addEventListener('click', (e) => {
  if (state.status !== 'playing') return;
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * MAP.w;
  const y = ((e.clientY - rect.top) / rect.height) * MAP.h;

  // Check placed towers first
  for (const t of state.towers) {
    if (Math.hypot(x - t.x, y - t.y) <= 28) {
      selectedTowerId = selectedTowerId === t.id ? null : t.id;
      playTone(360, 0.05, 'sine', 0.07);
      updateUi();
      return;
    }
  }

  // Check build pads
  for (const pad of PADS) {
    if (Math.hypot(x - pad.x, y - pad.y) <= 30) {
      const res = placeTower(state, pad.id, buildType);
      if (res.ok) {
        selectedTowerId = res.tower.id;
        playTone(480, 0.08, 'triangle', 0.11);
      } else {
        playTone(160, 0.09, 'sawtooth', 0.08);
      }
      updateUi();
      return;
    }
  }

  selectedTowerId = null;
  updateUi();
});

towerBtns.forEach((btn) => {
  btn.addEventListener('click', () => setBuildType(btn.dataset.tower));
});

btnUpgrade.addEventListener('click', () => {
  if (!selectedTowerId) return;
  const res = upgradeTower(state, selectedTowerId);
  if (res.ok) {
    playTone(640, 0.11, 'triangle', 0.12);
    updateUi();
  }
});

btnSell.addEventListener('click', () => {
  if (!selectedTowerId) return;
  const res = sellTower(state, selectedTowerId);
  if (res.ok) {
    selectedTowerId = null;
    playTone(300, 0.08, 'sine', 0.09);
    updateUi();
  }
});

btnWave.addEventListener('click', () => {
  const res = startNextWave(state);
  if (res.ok) {
    playTone(420, 0.12, 'triangle', 0.12);
    updateUi();
  }
});

btnSpeed.addEventListener('click', () => {
  speedMult = speedMult === 1 ? 2 : 1;
  btnSpeed.textContent = `${speedMult}x`;
});

btnRestart.addEventListener('click', resetGame);
btnPlayAgain.addEventListener('click', resetGame);
btnMute.addEventListener('click', () => {
  muted = !muted;
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(muted));
});

function drawMap() {
  // Meadow ground
  ctx.fillStyle = '#14261d';
  ctx.fillRect(0, 0, MAP.w, MAP.h);

  // Subtle grid
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= MAP.w; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, MAP.h);
    ctx.stroke();
  }
  for (let y = 0; y <= MAP.h; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(MAP.w, y);
    ctx.stroke();
  }

  // Winding road border & fill
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#2d4437';
  ctx.lineWidth = 46;
  ctx.beginPath();
  PATH.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.stroke();

  ctx.strokeStyle = '#3f3529';
  ctx.lineWidth = 36;
  ctx.stroke();

  // Center dashes
  ctx.strokeStyle = 'rgba(255,244,214,0.22)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 10]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Spawn & Exit markers
  ctx.fillStyle = '#fb7185';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('IN ▶', 8, 60);

  ctx.fillStyle = '#34d399';
  ctx.textAlign = 'right';
  ctx.fillText('GATE 🛡', MAP.w - 8, 90);

  // Build pads
  for (const pad of PADS) {
    const occupied = state.towers.some((t) => t.padId === pad.id);
    if (!occupied) {
      ctx.fillStyle = 'rgba(52, 211, 153, 0.1)';
      ctx.strokeStyle = 'rgba(148, 184, 168, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(pad.x, pad.y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(243, 250, 247, 0.55)';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('+', pad.x, pad.y + 6);
    }
  }

  // Selected tower range circle
  const sel = state.towers.find((t) => t.id === selectedTowerId);
  if (sel) {
    const st = getTowerStats(sel);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.11)';
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(sel.x, sel.y, st.range, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Towers
  for (const t of state.towers) {
    const spec = TOWERS[t.type];
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(t.x, t.y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = t.id === selectedTowerId ? '#fbbf24' : spec.color;
    ctx.lineWidth = t.level === 1 ? 3.5 : 2.2;
    ctx.stroke();

    // Turret body
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.angle);
    ctx.fillStyle = spec.color;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(0, -3.5, 16, 7);
    ctx.restore();

    // Level star badge
    if (t.level === 1) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', t.x, t.y - 22);
    }
  }

  // Shot trails & splash bursts
  for (const s of state.shots) {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.splash > 0 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.tx, s.ty);
    ctx.stroke();

    if (s.splash > 0) {
      ctx.fillStyle = `${s.color}33`;
      ctx.beginPath();
      ctx.arc(s.tx, s.ty, s.splash * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Enemies
  for (const e of state.enemies) {
    ctx.fillStyle = e.slowTimer > 0 ? '#5eead4' : e.color;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // HP bar
    const bw = e.radius * 2.2;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(e.x - bw / 2, e.y - e.radius - 9, bw, 4);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(e.x - bw / 2, e.y - e.radius - 9, bw * Math.max(0, e.hp / e.maxHp), 4);
  }
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (state.status === 'playing') {
    const steps = speedMult === 2 ? 2 : 1;
    let changed = false;
    for (let s = 0; s < steps; s++) {
      const res = stepDefense(state, dt);
      for (const ev of res.events) {
        changed = true;
        if (ev === 'fire:dart') playTone(620, 0.03, 'square', 0.03);
        else if (ev === 'fire:frost') playTone(460, 0.06, 'sine', 0.05);
        else if (ev === 'fire:mortar') playTone(160, 0.1, 'triangle', 0.08);
        else if (ev === 'leak') playTone(120, 0.16, 'sawtooth', 0.1);
        else if (ev === 'wave-clear') playTone(560, 0.14, 'triangle', 0.11);
        else if (ev === 'won' || ev === 'lost') {
          endTitle.textContent = ev === 'won' ? 'Victory — Lane Held!' : 'Gate Breached!';
          endDesc.textContent =
            ev === 'won'
              ? `You stopped all ${WAVES.length} waves with ${state.lives} lives left and $${state.gold} unspent.`
              : `Your gate fell on Wave ${state.waveIndex + 1}. Try adding a Frost tower near the center bend!`;
          endOverlay.hidden = false;
        }
      }
      if (state.status !== 'playing') break;
    }
    if (changed) updateUi();
  }

  drawMap();
  requestAnimationFrame(loop);
}

resetGame();
requestAnimationFrame(loop);
