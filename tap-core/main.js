import {
  GENERATORS,
  UPGRADES,
  PRESTIGE_THRESHOLD,
  createInitialState,
  getPrestigeMultiplier,
  getGeneratorCost,
  getUpgradeCost,
  getEnergyPerSecond,
  getTapPower,
  applyTap,
  tickState,
  buyGenerator,
  buyUpgrade,
  getPendingShards,
  applyPrestige,
  getNextMilestone,
  formatNum,
} from './logic.js';

const STORAGE_KEY = 'tap-core-save-v1';

const hudEnergy = document.getElementById('hud-energy');
const hudEps = document.getElementById('hud-eps');
const hudShards = document.getElementById('hud-shards');
const milestoneLabel = document.getElementById('milestone-label');
const milestonePct = document.getElementById('milestone-pct');
const milestoneFill = document.getElementById('milestone-fill');
const corePanel = document.getElementById('core-panel');
const btnCore = document.getElementById('btn-core');
const coreTapVal = document.getElementById('core-tap-val');
const heatFill = document.getElementById('heat-fill');
const heatMult = document.getElementById('heat-mult');
const genSummary = document.getElementById('gen-summary');
const generatorsGrid = document.getElementById('generators-grid');
const upgradesGrid = document.getElementById('upgrades-grid');
const btnPrestige = document.getElementById('btn-prestige');
const btnReset = document.getElementById('btn-reset');
const btnMute = document.getElementById('btn-mute');
const confirmOverlay = document.getElementById('confirm-overlay');
const confirmTitle = document.getElementById('confirm-title');
const confirmDesc = document.getElementById('confirm-desc');
const btnCancel = document.getElementById('btn-cancel');
const btnConfirm = document.getElementById('btn-confirm');

let audioCtx = null;
let muted = false;
let pendingConfirm = null;

function playTone(freq, dur, type = 'sine', vol = 0.1) {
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
    // Ignore audio context errors
  }
}

function loadState() {
  const base = createInitialState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    return {
      ...base,
      ...parsed,
      owned: { ...base.owned, ...(parsed.owned || {}) },
      upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
    };
  } catch {
    return base;
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

let state = loadState();

const genButtons = new Map();
const upgButtons = new Map();

function buildShopDom() {
  generatorsGrid.innerHTML = '';
  for (const g of GENERATORS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'shop-card';
    btn.innerHTML = `
      <div class="shop-top">
        <span class="shop-name">${g.name}</span>
        <span class="shop-owned" data-role="owned">0</span>
      </div>
      <div class="shop-desc">${g.desc}</div>
      <div class="shop-foot">
        <span class="shop-cost" data-role="cost">⚡ ${g.baseCost}</span>
        <span class="shop-rate" data-role="rate">+${g.baseRate}/s</span>
      </div>
    `;
    btn.addEventListener('click', () => {
      const res = buyGenerator(state, g.id);
      if (res.ok) {
        state = res.state;
        playTone(440, 0.08, 'triangle', 0.12);
        saveState();
        render();
      }
    });
    generatorsGrid.appendChild(btn);
    genButtons.set(g.id, btn);
  }

  upgradesGrid.innerHTML = '';
  for (const u of UPGRADES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'shop-card';
    btn.innerHTML = `
      <div class="shop-top">
        <span class="shop-name">${u.name}</span>
        <span class="shop-owned" data-role="owned">Lv 0/${u.maxLevel}</span>
      </div>
      <div class="shop-desc">${u.desc}</div>
      <div class="shop-foot">
        <span class="shop-cost" data-role="cost">⚡ ${u.baseCost}</span>
        <span class="shop-rate" data-role="status">Upgrade</span>
      </div>
    `;
    btn.addEventListener('click', () => {
      const res = buyUpgrade(state, u.id);
      if (res.ok) {
        state = res.state;
        playTone(587, 0.11, 'triangle', 0.14);
        saveState();
        render();
      }
    });
    upgradesGrid.appendChild(btn);
    upgButtons.set(u.id, btn);
  }
}

function spawnFloat(text, clientX, clientY) {
  const rect = corePanel.getBoundingClientRect();
  const el = document.createElement('span');
  el.className = 'float-pop';
  el.textContent = `+${text}`;
  const x = clientX ? clientX - rect.left : rect.width / 2 + (Math.random() * 44 - 22);
  const y = clientY ? clientY - rect.top : rect.height / 2 - 12;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  corePanel.appendChild(el);
  setTimeout(() => el.remove(), 660);
}

function handleTap(clientX, clientY) {
  const res = applyTap(state);
  state = res.state;
  btnCore.classList.add('pulse');
  setTimeout(() => btnCore.classList.remove('pulse'), 70);
  spawnFloat(formatNum(res.gain), clientX, clientY);
  playTone(300 + state.comboHeat * 220, 0.05, 'sine', 0.09);
  render();
}

function openConfirm(title, desc, action) {
  confirmTitle.textContent = title;
  confirmDesc.textContent = desc;
  pendingConfirm = action;
  confirmOverlay.hidden = false;
}

function closeConfirm() {
  confirmOverlay.hidden = true;
  pendingConfirm = null;
}

btnCore.addEventListener('click', (e) => {
  handleTap(e.clientX || 0, e.clientY || 0);
});

window.addEventListener('keydown', (e) => {
  if (!confirmOverlay.hidden) {
    if (e.key === 'Escape') closeConfirm();
    return;
  }
  if (e.key === ' ' || e.key === 'Enter') {
    if (document.activeElement && document.activeElement.tagName === 'BUTTON' && document.activeElement !== btnCore) {
      return;
    }
    e.preventDefault();
    handleTap(0, 0);
  }
});

btnPrestige.addEventListener('click', () => {
  const gain = getPendingShards(state.runEarned);
  if (gain <= 0) return;
  openConfirm(
    'Overcharge Core?',
    `Reset current energy and generators to claim +${gain} Core Shard${gain > 1 ? 's' : ''} (permanent +${gain * 50}% boost to all taps and generators).`,
    () => {
      const res = applyPrestige(state);
      if (res.ok) {
        state = res.state;
        playTone(660, 0.14, 'triangle', 0.16);
        saveState();
        render();
      }
    }
  );
});

btnReset.addEventListener('click', () => {
  openConfirm(
    'Hard Reset Save?',
    'This clears all energy, generators, upgrades, and Core Shards back to zero.',
    () => {
      state = createInitialState(0);
      saveState();
      render();
    }
  );
});

btnCancel.addEventListener('click', closeConfirm);
btnConfirm.addEventListener('click', () => {
  const fn = pendingConfirm;
  closeConfirm();
  if (fn) fn();
});

btnMute.addEventListener('click', () => {
  muted = !muted;
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(muted));
});

function render() {
  const eps = getEnergyPerSecond(state);
  const tapVal = getTapPower(state);
  const mult = getPrestigeMultiplier(state.shards);

  hudEnergy.textContent = formatNum(state.energy);
  hudEps.textContent = `${formatNum(eps)} /s`;
  hudShards.textContent = `${state.shards} (${mult.toFixed(1)}x)`;
  coreTapVal.textContent = `+${formatNum(tapVal)}`;

  const heatPct = Math.round(state.comboHeat * 100);
  heatFill.style.width = `${heatPct}%`;
  heatMult.textContent = `${(1 + state.comboHeat).toFixed(1)}x`;

  const nextMs = getNextMilestone(state.runEarned);
  const msRatio = Math.min(1, state.runEarned / nextMs);
  milestoneLabel.textContent = `Run Milestone: ${formatNum(state.runEarned)} / ${formatNum(nextMs)}`;
  milestonePct.textContent = `${Math.floor(msRatio * 100)}%`;
  milestoneFill.style.width = `${msRatio * 100}%`;

  let totalBuilt = 0;
  const overclockMult = Math.pow(2, state.upgrades.overclock || 0);
  for (const g of GENERATORS) {
    const count = state.owned[g.id] || 0;
    totalBuilt += count;
    const cost = getGeneratorCost(g.id, count);
    const eachRate = g.baseRate * overclockMult * mult;
    const btn = genButtons.get(g.id);
    const affordable = state.energy >= cost;
    btn.disabled = !affordable;
    btn.classList.toggle('affordable', affordable);
    btn.querySelector('[data-role="owned"]').textContent = `${count} owned`;
    btn.querySelector('[data-role="cost"]').textContent = `⚡ ${formatNum(cost)}`;
    btn.querySelector('[data-role="rate"]').textContent = `+${formatNum(eachRate)}/s`;
  }
  genSummary.textContent = `${totalBuilt} built`;

  for (const u of UPGRADES) {
    const lvl = state.upgrades[u.id] || 0;
    const maxed = lvl >= u.maxLevel;
    const cost = maxed ? 0 : getUpgradeCost(u.id, lvl);
    const btn = upgButtons.get(u.id);
    const affordable = !maxed && state.energy >= cost;
    btn.disabled = !affordable;
    btn.classList.toggle('affordable', affordable);
    btn.querySelector('[data-role="owned"]').textContent = `Lv ${lvl}/${u.maxLevel}`;
    btn.querySelector('[data-role="cost"]').textContent = maxed ? 'MAXED' : `⚡ ${formatNum(cost)}`;
    btn.querySelector('[data-role="status"]').textContent = maxed ? 'Complete' : 'Buy';
  }

  const pending = getPendingShards(state.runEarned);
  if (pending > 0) {
    btnPrestige.disabled = false;
    btnPrestige.textContent = `Overcharge (+${pending} Shard${pending > 1 ? 's' : ''})`;
  } else {
    btnPrestige.disabled = true;
    btnPrestige.textContent = `Overcharge (${formatNum(PRESTIGE_THRESHOLD)} run energy)`;
  }
}

buildShopDom();
render();

let last = performance.now();
let saveAccum = 0;
function loop(now) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  state = tickState(state, dt);
  saveAccum += dt;
  if (saveAccum >= 3) {
    saveAccum = 0;
    saveState();
  }
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
