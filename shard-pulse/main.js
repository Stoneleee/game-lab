import { SoundEngine } from './audio.js';
import { ArenaRenderer } from './renderer.js';
import { PlatformSDK } from './sdk.js';
import { DEMO_SHARD_GOAL, ShardPulseSim } from './sim.js';
import {
  BRANCH_META,
  SKILL_MAP,
  SKILL_NODES,
  getSkillCost,
  isSkillUnlocked,
} from './skills.js';

const SAVE_KEY = 'gl.shard-pulse.v1';

const canvas = document.getElementById('arena-canvas');
const hudTimer = document.getElementById('hud-timer');
const timerBox = document.getElementById('timer-box');
const hudRunShards = document.getElementById('hud-run-shards');
const hudTotalShards = document.getElementById('hud-total-shards');
const overdriveBox = document.getElementById('overdrive-box');
const odFill = document.getElementById('od-fill');
const btnCashout = document.getElementById('btn-cashout');
const btnMute = document.getElementById('btn-mute');

const overtimeBanner = document.getElementById('overtime-banner');
const btnOvertime = document.getElementById('btn-overtime');

const treeOverlay = document.getElementById('tree-overlay');
const summaryRunLabel = document.getElementById('summary-run-label');
const summaryPb = document.getElementById('summary-pb');
const summaryRunShards = document.getElementById('summary-run-shards');
const treeTotalShards = document.getElementById('tree-total-shards');
const treeGoalPct = document.getElementById('tree-goal-pct');
const btnDoubleRun = document.getElementById('btn-double-run');
const btnTrialLaser = document.getElementById('btn-trial-laser');
const btnResetSave = document.getElementById('btn-reset-save');
const treeEdges = document.getElementById('tree-edges');
const treeNodes = document.getElementById('tree-nodes');

const inspName = document.getElementById('insp-name');
const inspLevel = document.getElementById('insp-level');
const inspDesc = document.getElementById('insp-desc');
const inspNext = document.getElementById('insp-next');
const btnBuyNode = document.getElementById('btn-buy-node');
const btnPlayAgain = document.getElementById('btn-play-again');

const completeModal = document.getElementById('complete-modal');
const completeBody = document.getElementById('complete-body');
const btnEndless = document.getElementById('btn-endless');
const btnCompleteReset = document.getElementById('btn-complete-reset');

const sound = new SoundEngine();
const renderer = new ArenaRenderer(canvas);

let selectedNodeId = 'C0';
let overtimeDismissTimer = null;

function formatNum(n) {
  if (n >= 1000000) return `${(n / 1000000).toFixed(2)}M`;
  if (n >= 10000) return `${(n / 1000).toFixed(1)}K`;
  return Math.floor(n).toLocaleString('en-US');
}

const sim = new ShardPulseSim({
  width: window.innerWidth,
  height: window.innerHeight,
  events: {
    onFirstDamage() {
      PlatformSDK.gameplayStart();
    },
    onPulseTick(isOverdrive) {
      sound.playPulseTick(isOverdrive);
    },
    onHit(isCrit) {
      sound.playHit(isCrit);
    },
    onBreak(combo, type) {
      sound.playBreak(combo, type);
    },
    onArc() {
      sound.playArc();
    },
    onShard() {
      sound.playShardCollect();
    },
    onOverdrive() {
      sound.playOverdrive();
    },
    onUpgrade(id, lv) {
      sound.playUpgrade(lv);
      saveGame();
      renderSkillTree(id);
    },
    onOvertimeOffer() {
      overtimeBanner.hidden = false;
      clearTimeout(overtimeDismissTimer);
      overtimeDismissTimer = setTimeout(() => {
        if (sim.phase === 'overtime_prompt') {
          overtimeBanner.hidden = true;
          sim.endRun(false);
        }
      }, 2200);
    },
    onRoundEnd() {
      overtimeBanner.hidden = true;
      clearTimeout(overtimeDismissTimer);
      PlatformSDK.gameplayStop();
      sound.playRoundEnd();
      saveGame();
      openSkillTree();
    },
    onDemoComplete(info) {
      PlatformSDK.happytime();
      saveGame();
      completeBody.textContent = `你已在 ${info.runCount} 局内累计收割 ${formatNum(info.lifetimeShards)} 枚碎片${info.allMaxed ? '并点满全部 15 个核心节点' : ''}，完成了 SHARD PULSE Demo 的全部核心成长循环！`;
      completeModal.hidden = false;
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
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.resize(w, h);
  sim.resize(w, h);
}

// Dual-platform pointer handling (PC direct cursor, mobile finger +40px upward offset)
function updatePointer(e) {
  const rect = canvas.getBoundingClientRect();
  const isTouch = e.pointerType === 'touch';
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top - (isTouch ? 40 : 0);
  sim.setCursor(x, y, true);
}

canvas.addEventListener('pointermove', (e) => {
  sound.unlock();
  updatePointer(e);
});

canvas.addEventListener('pointerdown', (e) => {
  sound.unlock();
  canvas.setPointerCapture?.(e.pointerId);
  sim.setCursorDown(true);
  updatePointer(e);
});

canvas.addEventListener('pointerup', () => {
  sim.setCursorDown(false);
});

canvas.addEventListener('pointercancel', () => {
  sim.setCursorDown(false);
});

canvas.addEventListener('pointerleave', (e) => {
  if (e.pointerType === 'mouse') {
    sim.setCursorDown(false);
  }
});

// HUD Actions
btnCashout.addEventListener('click', () => {
  sound.unlock();
  if (sim.phase === 'arena') {
    sim.endRun(true);
  }
});

btnMute.addEventListener('click', () => {
  const nextMuted = !sound.muted;
  sound.setMuted(nextMuted);
  if (!nextMuted) sound.unlock();
  btnMute.textContent = nextMuted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(nextMuted));
});

btnOvertime.addEventListener('click', async () => {
  clearTimeout(overtimeDismissTimer);
  overtimeBanner.hidden = true;
  const ok = await PlatformSDK.requestRewarded('overtime');
  if (ok) {
    sim.grantOvertime(15);
  } else {
    sim.endRun(false);
  }
});

// Skill Tree UI
function openSkillTree() {
  // Auto-select first affordable node if current selected is maxed or locked
  const firstAffordable = SKILL_NODES.find((n) => {
    const lv = sim.levels[n.id] || 0;
    return isSkillUnlocked(n.id, sim.levels) && lv < n.maxLevel && sim.shards >= getSkillCost(n.id, lv);
  });
  if (firstAffordable) selectedNodeId = firstAffordable.id;
  treeOverlay.hidden = false;
  renderSkillTree();
}

function closeSkillTreeAndPlay() {
  treeOverlay.hidden = true;
  sim.startRun(false);
  updateHud();
}

function nodeToPct(pos) {
  // Map [-1, 1] radial coordinates cleanly inside [11%, 89%]
  return {
    left: 50 + pos.x * 41,
    top: 50 + pos.y * 41,
  };
}

function renderSkillTree(justBoughtId = null) {
  const summary = sim.lastRunSummary || { shards: 0, kills: 0, isNewBest: false };
  summaryRunLabel.textContent = `第 ${Math.max(1, sim.runCount)} 局结算`;
  summaryPb.hidden = !summary.isNewBest;
  summaryRunShards.textContent = `+${formatNum(summary.shards)}`;
  treeTotalShards.textContent = formatNum(sim.shards);
  const pct = Math.min(100, Math.floor((sim.lifetimeShards / DEMO_SHARD_GOAL) * 100));
  treeGoalPct.textContent = `${pct}%`;

  btnDoubleRun.hidden = !sim.canOfferDoubleRun();
  btnTrialLaser.hidden = (sim.levels.B4 || 0) > 0 || sim.trialLaserRuns > 0 || sim.runCount < 2;

  // Draw SVG connecting edges
  const svgLines = [];
  for (const node of SKILL_NODES) {
    const to = nodeToPct(node.pos);
    const x2 = (to.left - 50) * 2;
    const y2 = (to.top - 50) * 2;
    const nodeUnlocked = isSkillUnlocked(node.id, sim.levels);
    const nodeOwned = (sim.levels[node.id] || 0) > 0;
    const branchColor = BRANCH_META[node.branch].color;

    for (const preId of node.prereqs) {
      const pre = SKILL_MAP[preId];
      const from = nodeToPct(pre.pos);
      const x1 = (from.left - 50) * 2;
      const y1 = (from.top - 50) * 2;
      const cls = nodeOwned ? 'edge-line active' : nodeUnlocked ? 'edge-line unlocked' : 'edge-line';
      const strokeAttr = nodeOwned ? ` style="stroke:${branchColor}"` : '';
      svgLines.push(`<line class="${cls}"${strokeAttr} x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" />`);
    }
  }
  treeEdges.innerHTML = svgLines.join('');

  // Render radial skill nodes
  treeNodes.innerHTML = '';
  for (const node of SKILL_NODES) {
    const lv = sim.levels[node.id] || 0;
    const unlocked = isSkillUnlocked(node.id, sim.levels);
    const cost = getSkillCost(node.id, lv);
    const maxed = lv >= node.maxLevel;
    const affordable = unlocked && !maxed && sim.shards >= cost;
    const pos = nodeToPct(node.pos);
    const color = BRANCH_META[node.branch].color;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'skill-node';
    btn.dataset.skill = node.id;
    btn.style.left = `${pos.left}%`;
    btn.style.top = `${pos.top}%`;
    btn.style.setProperty('--node-color', color);

    if (!unlocked) btn.classList.add('locked');
    if (lv > 0) btn.classList.add('owned');
    if (maxed) btn.classList.add('maxed');
    if (affordable) btn.classList.add('affordable');
    if (node.id === selectedNodeId) btn.classList.add('selected');
    if (node.id === justBoughtId) btn.classList.add('just-bought');

    btn.innerHTML = `
      <span class="node-icon">${node.icon}</span>
      <span class="node-lv">${lv}/${node.maxLevel}</span>
      <span class="node-cost">${maxed ? 'MAX' : unlocked ? formatNum(cost) : '🔒'}</span>
      <span class="node-tag">${node.zhName}</span>
    `;

    btn.addEventListener('click', () => {
      sound.unlock();
      if (selectedNodeId === node.id && affordable) {
        sim.buySkill(node.id);
      } else {
        selectedNodeId = node.id;
        // Desktop quick-buy: if affordable and already hovered/clicked, buy directly when user clicks an affordable node!
        if (affordable) {
          sim.buySkill(node.id);
        } else {
          renderSkillTree();
        }
      }
    });

    btn.addEventListener('mouseenter', () => {
      if (selectedNodeId !== node.id) {
        selectedNodeId = node.id;
        updateInspector();
        for (const el of treeNodes.children) {
          el.classList.toggle('selected', el.dataset.skill === selectedNodeId);
        }
      }
    });

    treeNodes.appendChild(btn);
  }

  updateInspector();
}

function updateInspector() {
  const node = SKILL_MAP[selectedNodeId] || SKILL_NODES[0];
  const lv = sim.levels[node.id] || 0;
  const unlocked = isSkillUnlocked(node.id, sim.levels);
  const maxed = lv >= node.maxLevel;
  const cost = getSkillCost(node.id, lv);

  inspName.textContent = `${node.name} · ${node.zhName}`;
  inspLevel.textContent = `Lv.${lv} / ${node.maxLevel}`;
  inspDesc.textContent = node.desc(lv);

  if (maxed) {
    inspNext.textContent = '已满级 MAX';
    btnBuyNode.textContent = '已满级';
    btnBuyNode.disabled = true;
  } else if (!unlocked) {
    const reqNames = node.prereqs.map((id) => SKILL_MAP[id].zhName).join(' + ');
    inspNext.textContent = `前置需求：先点亮 ${reqNames}`;
    btnBuyNode.textContent = '未解锁';
    btnBuyNode.disabled = true;
  } else {
    inspNext.textContent = `下级：${node.nextEffect(lv)}`;
    btnBuyNode.textContent = `升级 ◆ ${formatNum(cost)}`;
    btnBuyNode.disabled = sim.shards < cost;
  }
}

btnBuyNode.addEventListener('click', () => {
  sound.unlock();
  sim.buySkill(selectedNodeId);
});

btnPlayAgain.addEventListener('click', () => {
  sound.unlock();
  closeSkillTreeAndPlay();
});

btnDoubleRun.addEventListener('click', async () => {
  sound.unlock();
  const ok = await PlatformSDK.requestRewarded('double_run');
  if (ok) {
    sim.applyDoubleRun();
    sound.playUpgrade(4);
    saveGame();
    renderSkillTree();
  }
});

btnTrialLaser.addEventListener('click', async () => {
  sound.unlock();
  const ok = await PlatformSDK.requestRewarded('trial_laser');
  if (ok) {
    sim.activateTrialLasers();
    sound.playUpgrade(3);
    renderSkillTree();
  }
});

btnResetSave.addEventListener('click', () => {
  if (window.confirm('确定清空 SHARD PULSE 本地存档并重新开始吗？')) {
    sim.resetSave();
    saveGame();
    treeOverlay.hidden = true;
    completeModal.hidden = true;
    updateHud();
  }
});

btnEndless.addEventListener('click', () => {
  sim.endlessMode = true;
  completeModal.hidden = true;
  saveGame();
});

btnCompleteReset.addEventListener('click', () => {
  sim.resetSave();
  saveGame();
  completeModal.hidden = true;
  treeOverlay.hidden = true;
  updateHud();
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !treeOverlay.hidden && completeModal.hidden) {
    e.preventDefault();
    sound.unlock();
    closeSkillTreeAndPlay();
  }
});

function updateHud() {
  hudTimer.textContent = `${sim.timeLeft.toFixed(1)}s`;
  timerBox.classList.toggle('urgent', sim.timerStarted && sim.timeLeft <= 5);
  hudRunShards.textContent = `+${formatNum(sim.runShards)}`;
  hudTotalShards.textContent = formatNum(sim.shards);

  const hasOd = sim.stats.overdriveLevel > 0;
  overdriveBox.hidden = !hasOd;
  if (hasOd) {
    const pct =
      sim.overdriveTimer > 0
        ? (sim.overdriveTimer / Math.max(1, sim.stats.overdriveDuration)) * 100
        : (sim.overdriveCharge / sim.stats.overdriveKills) * 100;
    odFill.style.width = `${Math.min(100, Math.max(0, pct))}%`;
  }
}

// Expose safe debug/test hook for automated smoke tests
window.__SHARD_PULSE__ = { sim, openSkillTree, closeSkillTreeAndPlay };

// Boot
loadGame();
handleResize();
window.addEventListener('resize', handleResize);
updateHud();

let lastTs = performance.now();
function loop(ts) {
  const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
  lastTs = ts;
  sim.step(dt);
  renderer.render(sim);
  if (sim.phase === 'arena') {
    updateHud();
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
