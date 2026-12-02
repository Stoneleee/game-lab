import {
  MENU,
  UPGRADES,
  createShiftState,
  startPrep,
  buyUpgrade,
  stepShift,
  getPrepDuration,
  getUpgradeCost
} from './logic.js';

let state = createShiftState(Date.now(), false);
let muted = false;
let audioCtx = null;
let toastText = 'Tap a menu button (or customer) to start serving!';
let toastTimer = 2.5;
let lastNow = performance.now();

const hudCoins = document.getElementById('hud-coins');
const hudServed = document.getElementById('hud-served');
const hudStreak = document.getElementById('hud-streak');
const hudTime = document.getElementById('hud-time');
const toastEl = document.getElementById('toast');
const slotsGrid = document.getElementById('slots-grid');
const prepLabel = document.getElementById('prep-label');
const prepFill = document.getElementById('prep-fill');
const stationsEl = document.getElementById('stations');
const upgradesEl = document.getElementById('upgrades');
const endOverlay = document.getElementById('end-overlay');
const endDesc = document.getElementById('end-desc');
const btnRestart = document.getElementById('btn-restart');
const btnEndless = document.getElementById('btn-endless');
const btnMute = document.getElementById('btn-mute');

const MENU_BY_ID = Object.fromEntries(MENU.map((m) => [m.id, m]));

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

function showToast(msg) {
  toastText = msg;
  toastTimer = 1.6;
  toastEl.textContent = msg;
}

function formatClock(sec) {
  if (state.endless) return '∞';
  const s = Math.ceil(sec);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function buildStations() {
  stationsEl.innerHTML = MENU.map((item, idx) => `
    <button class="station-btn" data-item="${item.id}" type="button">
      <span class="emoji">${item.emoji}</span>
      <span class="name">${item.name}</span>
      <span class="key">Key ${idx + 1} · $${item.basePrice}</span>
    </button>
  `).join('');
}

let lastSlotsSig = '';
let lastUpgradesSig = '';

function renderSlots() {
  const sig = state.slots
    .map((c, idx) => (c ? `${idx}:${c.id}:${c.order.join(',')}:${state.prep?.targetSlot === idx ? 1 : 0}` : `${idx}:empty`))
    .join('|');

  if (sig !== lastSlotsSig) {
    lastSlotsSig = sig;
    slotsGrid.innerHTML = state.slots.map((cust, idx) => {
      if (!cust) {
        return `<div class="slot empty">Seat #${idx + 1}<br/>Waiting…</div>`;
      }
      const isTarget = state.prep && state.prep.targetSlot === idx;
      const bubble = cust.order.map((id) => MENU_BY_ID[id].emoji).join(' ');
      return `
        <button class="slot ${isTarget ? 'active-target' : ''}" data-slot="${idx}" type="button">
          <div class="bubble">${bubble}</div>
          <div class="avatar">${cust.avatar}</div>
          <div class="patience-track">
            <div class="patience-fill" data-pbar="${idx}" style="width:100%;background:#34d399"></div>
          </div>
        </button>
      `;
    }).join('');
  }

  // Update patience bar widths in-place without recreating DOM nodes
  for (let idx = 0; idx < state.slots.length; idx++) {
    const cust = state.slots[idx];
    if (!cust) continue;
    const bar = slotsGrid.querySelector(`[data-pbar="${idx}"]`);
    if (!bar) continue;
    const pct = Math.max(0, Math.min(100, (cust.patience / cust.maxPatience) * 100));
    bar.style.width = `${pct.toFixed(1)}%`;
    bar.style.background = pct > 55 ? '#34d399' : pct > 28 ? '#fbbf24' : '#fb7185';
  }
}

function renderUpgrades() {
  const sig = Object.values(UPGRADES)
    .map((up) => {
      const lvl = state.upgrades[up.id];
      const cost = getUpgradeCost(state, up.id);
      const can = cost !== null && state.coins >= cost ? 1 : 0;
      return `${up.id}:${lvl}:${can}`;
    })
    .join('|');

  if (sig === lastUpgradesSig) return;
  lastUpgradesSig = sig;

  upgradesEl.innerHTML = Object.values(UPGRADES).map((up) => {
    const lvl = state.upgrades[up.id];
    const cost = getUpgradeCost(state, up.id);
    const maxed = cost === null;
    const canAfford = !maxed && state.coins >= cost;
    return `
      <button class="up-btn ${canAfford ? 'affordable' : ''}" data-up="${up.id}" type="button" ${!canAfford ? 'disabled' : ''}>
        <strong>${up.name}</strong>
        <small>${up.desc} (Lv.${lvl})</small>
        <span class="cost">${maxed ? 'MAXED' : `$${cost}`}</span>
      </button>
    `;
  }).join('');
}

function syncUI() {
  hudCoins.textContent = `$${state.coins}`;
  hudServed.textContent = String(state.served);
  hudStreak.textContent = String(state.streak);
  hudTime.textContent = formatClock(state.timeLeft);

  if (state.prep) {
    const item = MENU_BY_ID[state.prep.itemId];
    prepLabel.textContent = `Making ${item.emoji} ${item.name}…`;
    const pct = Math.min(100, (state.prep.progress / state.prep.duration) * 100);
    prepFill.style.width = `${pct.toFixed(1)}%`;
  } else {
    prepLabel.textContent = `Idle (${getPrepDuration(state).toFixed(2)}s prep)`;
    prepFill.style.width = '0%';
  }

  stationsEl.querySelectorAll('.station-btn').forEach((btn) => {
    btn.disabled = state.status !== 'playing' || state.prep !== null;
  });

  renderSlots();
  renderUpgrades();
}

function handlePrep(itemId, preferredSlot = -1) {
  if (startPrep(state, itemId, preferredSlot)) {
    beep(340, 0.05, 'triangle', 0.06);
    syncUI();
  } else if (state.events.length > 0) {
    beep(150, 0.06, 'square', 0.05);
    showToast(state.events[0].text);
  }
}

stationsEl.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-item]');
  if (!btn) return;
  handlePrep(btn.dataset.item);
});

slotsGrid.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-slot]');
  if (!btn) return;
  const idx = Number(btn.dataset.slot);
  const cust = state.slots[idx];
  if (cust && cust.order.length > 0) {
    handlePrep(cust.order[0], idx);
  }
});

upgradesEl.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-up]');
  if (!btn) return;
  if (buyUpgrade(state, btn.dataset.up)) {
    beep(580, 0.09, 'sine', 0.08);
    setTimeout(() => beep(780, 0.12, 'sine', 0.08), 70);
    showToast(state.events[state.events.length - 1]?.text || 'Upgraded!');
    syncUI();
  }
});

window.addEventListener('keydown', (e) => {
  if (state.status !== 'playing') return;
  if (e.key === '1') handlePrep('coffee');
  else if (e.key === '2') handlePrep('donut');
  else if (e.key === '3') handlePrep('matcha');
});

btnRestart.onclick = () => {
  state = createShiftState(Date.now(), false);
  endOverlay.hidden = true;
  showToast('Fresh shift started!');
  syncUI();
};

btnEndless.onclick = () => {
  state.endless = true;
  state.status = 'playing';
  endOverlay.hidden = true;
  showToast('Endless rush mode enabled!');
  syncUI();
};

btnMute.onclick = () => {
  muted = !muted;
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(muted));
};

function tick(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;

  const prevStatus = state.status;
  stepShift(state, dt);

  for (const ev of state.events) {
    if (ev.type === 'served') {
      beep(ev.fast ? 720 : 560, 0.09, 'sine', 0.08);
      showToast(ev.text);
    } else if (ev.type === 'item') {
      beep(480, 0.06, 'triangle', 0.06);
      showToast(ev.text);
    } else if (ev.type === 'missed') {
      beep(160, 0.16, 'sawtooth', 0.07);
      showToast(ev.text);
    }
  }

  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) {
      toastEl.textContent = '';
    }
  }

  if (prevStatus === 'playing' && state.status === 'ended') {
    beep(523, 0.12, 'sine', 0.09);
    setTimeout(() => beep(659, 0.12, 'sine', 0.09), 90);
    setTimeout(() => beep(784, 0.2, 'sine', 0.09), 180);
    endDesc.textContent = `Total Earned: $${state.totalEarned} · Served: ${state.served} · Missed: ${state.missed}`;
    endOverlay.hidden = false;
  }

  syncUI();
  requestAnimationFrame(tick);
}

buildStations();
syncUI();
requestAnimationFrame(tick);
