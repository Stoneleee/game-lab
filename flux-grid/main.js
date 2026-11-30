import { FluxAudio } from './audio.js';
import { DIRS, MILESTONES, MODULE_LIST, MODULE_MAP, formatMoney } from './modules.js';
import { GridRenderer } from './renderer.js';
import { FluxGridSim } from './sim.js';

const SAVE_KEY = 'gl.flux-grid.v1';

const canvas = document.getElementById('grid-canvas');
const stageEl = document.getElementById('stage');
const sparkCanvas = document.getElementById('sparkline');
const sparkCtx = sparkCanvas.getContext('2d');

const hudCash = document.getElementById('hud-cash');
const hudRate = document.getElementById('hud-rate');
const btnOverclock = document.getElementById('btn-overclock');
const btnInstantCash = document.getElementById('btn-instant-cash');
const btnBlueprint = document.getElementById('btn-blueprint');
const btnClearBoard = document.getElementById('btn-clear-board');
const btnMute = document.getElementById('btn-mute');

const msTier = document.getElementById('ms-tier');
const msGoal = document.getElementById('ms-goal');
const msReward = document.getElementById('ms-reward');
const msFill = document.getElementById('ms-fill');
const leakBadge = document.getElementById('leak-badge');

const tileMenu = document.getElementById('tile-menu');
const tmRotate = document.getElementById('tm-rotate');
const tmDismantle = document.getElementById('tm-dismantle');
const toastEl = document.getElementById('toast');

const toolHint = document.getElementById('tool-hint');
const btnRotateTool = document.getElementById('btn-rotate-tool');
const dirLabel = document.getElementById('dir-label');
const btnDismantleTool = document.getElementById('btn-dismantle-tool');
const btnResetSave = document.getElementById('btn-reset-save');
const moduleBar = document.getElementById('module-bar');

const victoryModal = document.getElementById('victory-modal');
const victoryBody = document.getElementById('victory-body');
const btnCopyBp = document.getElementById('btn-copy-bp');
const btnContinueEndless = document.getElementById('btn-continue-endless');

const audio = new FluxAudio();
const renderer = new GridRenderer(canvas);

const ui = {
  tool: 'belt', // module id or 'dismantle'
  placeDir: 0,
  hoverCell: null,
  selectedCell: null,
  isDraggingPaint: false,
};

let toastTimer = null;
function showToast(msg, duration = 2600) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, duration);
}

const sim = new FluxGridSim({
  events: {
    onTick(rate, oc) {
      audio.playTick(rate, oc);
    },
    onHarvest(val) {
      audio.playHarvest(val);
    },
    onLeak() {
      audio.playLeak();
    },
    onPlace() {
      audio.playPlace();
      saveGame();
      renderModuleBar();
    },
    onRotate() {
      audio.playRotate();
      saveGame();
    },
    onDismantle(x, y, refund) {
      audio.playDismantle();
      if (refund > 0) showToast(`已拆除 · 100% 返还 ${formatMoney(refund)}`, 1400);
      saveGame();
      renderModuleBar();
    },
    onMilestone(ms) {
      audio.playMilestone();
      showToast(`🎉 里程碑达成！${ms.rewardText}`, 3600);
      saveGame();
      renderModuleBar();
    },
    onDemoComplete(info) {
      saveGame();
      victoryBody.textContent = `你的自动化产线已突破 $250,000/s 峰值（当前峰值 ${formatMoney(info.peakRate)}/s，累计收益 ${formatMoney(info.totalEarned)}）！现在可以复制蓝图分享，或继续挑战 $1,000,000/s！`;
      victoryModal.hidden = false;
    },
  },
});

function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(sim.exportSave()));
  } catch {}
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      sim.importSave(JSON.parse(raw));
    }
  } catch {}
}

function handleResize() {
  const rect = stageEl.getBoundingClientRect();
  const maxPx = Math.min(rect.width - 8, rect.height - 8, 600);
  renderer.resize(Math.max(280, maxPx));
  hideTileMenu();
}

function setTool(tool) {
  ui.tool = tool;
  hideTileMenu();
  btnDismantleTool.classList.toggle('active', tool === 'dismantle');
  if (tool === 'dismantle') {
    toolHint.textContent = '拆除模式：点击任意已放置模块即可 100% 原价退款拆除';
  } else {
    const spec = MODULE_MAP[tool];
    toolHint.textContent = spec ? `${spec.zhName}：${spec.desc}` : '';
  }
  renderModuleBar();
}

function rotatePlaceDir() {
  ui.placeDir = (ui.placeDir + 1) % 4;
  dirLabel.textContent = DIRS[ui.placeDir].label;
  audio.playRotate();
}

function showTileMenu(gx, gy) {
  const tile = sim.getTile(gx, gy);
  if (!tile || tile.fixed) {
    hideTileMenu();
    return;
  }
  ui.selectedCell = { x: gx, y: gy };
  const { cx, cy } = renderer.cellCenter(gx, gy, sim.gridSize);
  tileMenu.style.left = `${cx}px`;
  tileMenu.style.top = `${Math.max(42, cy - renderer.cellSize * 0.35)}px`;
  tmRotate.hidden = !MODULE_MAP[tile.type]?.rotatable;
  tileMenu.hidden = false;
}

function hideTileMenu() {
  ui.selectedCell = null;
  tileMenu.hidden = true;
}

function renderModuleBar() {
  moduleBar.innerHTML = '';
  for (const mod of MODULE_LIST) {
    const unlocked = sim.isModuleUnlocked(mod.id);
    const cost = sim.getNextCost(mod.id);
    const affordable = unlocked && sim.cash >= cost;
    const isGuide = !sim.tutorialDone && mod.id === 'belt';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mod-btn';
    btn.dataset.mod = mod.id;
    btn.style.setProperty('--mod-color', mod.color);
    if (ui.tool === mod.id) btn.classList.add('selected');
    if (!unlocked) btn.classList.add('locked');
    if (unlocked && !affordable) btn.classList.add('cant-afford');
    if (isGuide) btn.classList.add('guide-pulse');

    btn.innerHTML = `
      <span class="mod-key">${mod.key}</span>
      <span class="mod-dot"></span>
      <span class="mod-name">${mod.short}</span>
      <span class="mod-cost">${unlocked ? (cost === 0 ? 'FREE' : formatMoney(cost)) : `T${mod.unlockTier}`}</span>
    `;

    btn.addEventListener('click', () => {
      audio.unlock();
      if (!unlocked) {
        showToast(`达成 Tier ${mod.unlockTier} 里程碑后解锁 ${mod.zhName}`, 1800);
        return;
      }
      setTool(mod.id);
    });

    moduleBar.appendChild(btn);
  }
}

function handleCellClick(cell, isDrag = false) {
  if (!cell) return;
  const { x, y } = cell;
  const existing = sim.getTile(x, y);
  const floor = sim.getFloorBuff(x, y);

  // Click on locked golden tile to activate it
  if (!existing && floor?.kind === 'locked_gold' && !isDrag) {
    sim.unlockGoldenTile(x, y);
    return;
  }

  if (ui.tool === 'dismantle') {
    if (existing && !existing.fixed) {
      sim.dismantleModule(x, y);
    }
    hideTileMenu();
    return;
  }

  if (existing) {
    if (isDrag) return;
    if (existing.fixed) {
      showToast('收割核心（Core）：四面接收能量脉冲并即时变现', 1600);
      hideTileMenu();
      return;
    }
    // Clicking an existing module opens the floating radial mini-menu (Rotate / 100% Refund)
    if (ui.selectedCell && ui.selectedCell.x === x && ui.selectedCell.y === y) {
      hideTileMenu();
    } else {
      showTileMenu(x, y);
    }
    return;
  }

  hideTileMenu();
  const res = sim.placeModule(x, y, ui.tool, ui.placeDir);
  if (!res.ok && !isDrag) {
    if (res.reason === 'funds') {
      showToast(`金币不足！需要 ${formatMoney(sim.getNextCost(ui.tool))}`, 1300);
    } else if (res.reason === 'locked') {
      showToast('该模块尚未解锁', 1300);
    }
  }
}

// Canvas Pointer & Context Menu Events
canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (e.button === 2) return; // handled by contextmenu
  const cell = renderer.getCellAt(e.clientX, e.clientY, sim.gridSize);
  if (!cell) {
    hideTileMenu();
    return;
  }
  if (e.shiftKey || e.button === 1) {
    const existing = sim.getTile(cell.x, cell.y);
    if (existing && !existing.fixed) sim.dismantleModule(cell.x, cell.y);
    return;
  }
  handleCellClick(cell, false);
  if (ui.tool === 'belt' || ui.tool === 'dismantle') {
    ui.isDraggingPaint = true;
  }
});

canvas.addEventListener('pointermove', (e) => {
  const cell = renderer.getCellAt(e.clientX, e.clientY, sim.gridSize);
  ui.hoverCell = cell;
  if (ui.isDraggingPaint && cell) {
    handleCellClick(cell, true);
  }
});

window.addEventListener('pointerup', () => {
  ui.isDraggingPaint = false;
});

canvas.addEventListener('pointerleave', () => {
  ui.hoverCell = null;
});

// PC Right-click quick rotate
canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  audio.unlock();
  const cell = renderer.getCellAt(e.clientX, e.clientY, sim.gridSize);
  if (!cell) return;
  const tile = sim.getTile(cell.x, cell.y);
  if (tile && !tile.fixed) {
    sim.rotateModule(cell.x, cell.y, 1);
  } else {
    rotatePlaceDir();
  }
});

// Floating Tile Menu buttons
tmRotate.addEventListener('click', () => {
  audio.unlock();
  if (ui.selectedCell) {
    sim.rotateModule(ui.selectedCell.x, ui.selectedCell.y, 1);
  }
});

tmDismantle.addEventListener('click', () => {
  audio.unlock();
  if (ui.selectedCell) {
    sim.dismantleModule(ui.selectedCell.x, ui.selectedCell.y);
    hideTileMenu();
  }
});

// Toolbar & Top Actions
btnRotateTool.addEventListener('click', () => {
  audio.unlock();
  rotatePlaceDir();
});

btnDismantleTool.addEventListener('click', () => {
  audio.unlock();
  setTool(ui.tool === 'dismantle' ? 'belt' : 'dismantle');
});

btnOverclock.addEventListener('click', () => {
  audio.unlock();
  sim.activateGlobalOverclock(120);
});

btnInstantCash.addEventListener('click', () => {
  audio.unlock();
  const bonus = sim.grantInstantCash(180);
  showToast(`⚡ 瞬间爆发！获得 ${formatMoney(bonus)}`, 2200);
  saveGame();
});

btnBlueprint.addEventListener('click', async () => {
  const code = sim.exportBlueprint();
  try {
    await navigator.clipboard.writeText(code);
    showToast('当前产线蓝图码已复制到剪贴板！', 2200);
  } catch {
    window.prompt('复制当前产线蓝图码：', code);
  }
});

btnCopyBp.addEventListener('click', async () => {
  const code = sim.exportBlueprint();
  try {
    await navigator.clipboard.writeText(code);
    showToast('产线蓝图码已复制！', 2200);
  } catch {
    window.prompt('复制产线蓝图码：', code);
  }
});

btnContinueEndless.addEventListener('click', () => {
  victoryModal.hidden = true;
});

btnClearBoard.addEventListener('click', () => {
  audio.unlock();
  const refunded = sim.clearBoardRefundAll();
  hideTileMenu();
  showToast(`棋盘已清空 · 100% 返还 ${formatMoney(refunded)}`, 2200);
  saveGame();
  renderModuleBar();
});

btnResetSave.addEventListener('click', () => {
  if (window.confirm('确定清空 FLUX GRID 存档并从头开始吗？')) {
    sim.resetAll();
    saveGame();
    hideTileMenu();
    victoryModal.hidden = true;
    setTool('belt');
    updateHud();
  }
});

btnMute.addEventListener('click', () => {
  const next = !audio.muted;
  audio.setMuted(next);
  if (!next) audio.unlock();
  btnMute.textContent = next ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(next));
});

// Keyboard Shortcuts (1-8 select module, R rotate, X dismantle, Esc cancel)
window.addEventListener('keydown', (e) => {
  if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === 'r') {
    rotatePlaceDir();
  } else if (k === 'x' || k === 'delete' || k === 'backspace') {
    setTool(ui.tool === 'dismantle' ? 'belt' : 'dismantle');
  } else if (k === 'escape') {
    hideTileMenu();
  } else {
    const mod = MODULE_LIST.find((m) => m.key === k);
    if (mod && sim.isModuleUnlocked(mod.id)) {
      setTool(mod.id);
    }
  }
});

function renderSparkline() {
  const ctx = sparkCtx;
  const w = sparkCanvas.width;
  const h = sparkCanvas.height;
  ctx.clearRect(0, 0, w, h);

  const hist = sim.rateHistory;
  const maxVal = Math.max(10, ...hist);
  ctx.strokeStyle = sim.globalOverclockTimer > 0 ? '#FFD700' : '#22E5FF';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let i = 0; i < hist.length; i++) {
    const px = (i / (hist.length - 1)) * w;
    const py = h - 3 - (hist[i] / maxVal) * (h - 6);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

let lastCostRefreshCash = -1;
function updateHud() {
  hudCash.textContent = formatMoney(sim.cash);
  hudRate.textContent = `${formatMoney(sim.incomeRate)}/s`;

  if (sim.globalOverclockTimer > 0) {
    btnOverclock.classList.add('active');
    btnOverclock.textContent = `⚡ 2X ${Math.ceil(sim.globalOverclockTimer)}s`;
  } else {
    btnOverclock.classList.remove('active');
    btnOverclock.textContent = '⚡ 2X 超频';
  }

  btnInstantCash.hidden = sim.incomeRate < 10;
  btnBlueprint.hidden = sim.tier < 6;
  leakBadge.hidden = sim.recentLeaks < 2;

  // Milestone bar
  if (sim.tier < MILESTONES.length) {
    const ms = MILESTONES[sim.tier];
    const current = ms.metric === 'totalEarned' ? sim.totalEarned : sim.incomeRate;
    const pct = Math.min(100, (current / ms.target) * 100);
    msTier.textContent = `TIER ${ms.tier} / ${MILESTONES.length}`;
    msGoal.textContent = `${ms.label}（当前 ${ms.metric === 'totalEarned' ? formatMoney(current) : `${formatMoney(current)}/s`}）`;
    msReward.textContent = `奖励：${ms.rewardText}`;
    msFill.style.width = `${pct.toFixed(1)}%`;
  } else {
    msTier.textContent = 'TIER 6 · MAX';
    msGoal.textContent = `无尽产线模式 · 峰值 ${formatMoney(sim.peakRate)}/s`;
    msReward.textContent = '目标：冲击 $1,000,000/s 超级引擎';
    msFill.style.width = '100%';
  }

  // Refresh affordability highlights when cash crosses thresholds
  if (Math.floor(sim.cash) !== lastCostRefreshCash) {
    lastCostRefreshCash = Math.floor(sim.cash);
    for (const btn of moduleBar.children) {
      const id = btn.dataset.mod;
      if (!sim.isModuleUnlocked(id)) continue;
      const cost = sim.getNextCost(id);
      btn.classList.toggle('cant-afford', sim.cash < cost);
    }
  }

  renderSparkline();
}

// Expose safe hook for automated smoke verification
window.__FLUX_GRID__ = { sim, ui, setTool };

// Boot
loadGame();
handleResize();
window.addEventListener('resize', handleResize);
setTool('belt');
updateHud();

// Periodic auto-save every 10s
setInterval(saveGame, 10000);

let lastTs = performance.now();
function loop(ts) {
  const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
  lastTs = ts;
  sim.step(dt);
  renderer.render(sim, ui);
  updateHud();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
