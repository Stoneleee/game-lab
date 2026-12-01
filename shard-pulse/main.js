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
const hudTimerLabel = document.getElementById('hud-timer-label');
const hudTimer = document.getElementById('hud-timer');
const timerBox = document.getElementById('timer-box');
const hudRunShards = document.getElementById('hud-run-shards');
const hudTotalShards = document.getElementById('hud-total-shards');
const overdriveBox = document.getElementById('overdrive-box');
const odFill = document.getElementById('od-fill');
const modePill = document.getElementById('mode-pill');
const btnCashout = document.getElementById('btn-cashout');
const hudUpgradeBadge = document.getElementById('hud-upgrade-badge');
const btnPause = document.getElementById('btn-pause');
const btnSettings = document.getElementById('btn-settings');
const settingsPopover = document.getElementById('settings-popover');
const btnCloseSettings = document.getElementById('btn-close-settings');
const setPauseNote = document.getElementById('set-pause-note');
const optChill = document.getElementById('opt-chill');
const optHideNumbers = document.getElementById('opt-hide-numbers');
const optReducedFx = document.getElementById('opt-reduced-fx');
const btnMute = document.getElementById('btn-mute');

const pauseOverlay = document.getElementById('pause-overlay');
const pauseTitle = document.getElementById('pause-title');
const pauseDesc = document.getElementById('pause-desc');
const btnResume = document.getElementById('btn-resume');

const overtimeBanner = document.getElementById('overtime-banner');
const btnOvertime = document.getElementById('btn-overtime');

const treeOverlay = document.getElementById('tree-overlay');
const summaryRunLabel = document.getElementById('summary-run-label');
const summaryPb = document.getElementById('summary-pb');
const summaryRunShards = document.getElementById('summary-run-shards');
const treeTotalShards = document.getElementById('tree-total-shards');
const treeGoalPct = document.getElementById('tree-goal-pct');
const btnSettleRun = document.getElementById('btn-settle-run');
const btnDoubleRun = document.getElementById('btn-double-run');
const btnTrialLaser = document.getElementById('btn-trial-laser');
const btnTreeChill = document.getElementById('btn-tree-chill');
const btnResetSave = document.getElementById('btn-reset-save');
const treeEdges = document.getElementById('tree-edges');
const treeNodes = document.getElementById('tree-nodes');

const inspName = document.getElementById('insp-name');
const inspLevel = document.getElementById('insp-level');
const inspStatus = document.getElementById('insp-status');
const inspDesc = document.getElementById('insp-desc');
const inspNext = document.getElementById('insp-next');
const btnBuyNode = document.getElementById('btn-buy-node');
const btnPlayAgain = document.getElementById('btn-play-again');
const playAgainText = document.getElementById('play-again-text');
const playAgainKey = document.getElementById('play-again-key');

const completeModal = document.getElementById('complete-modal');
const completeBody = document.getElementById('complete-body');
const btnEndless = document.getElementById('btn-endless');
const btnCompleteReset = document.getElementById('btn-complete-reset');

const sound = new SoundEngine();
const renderer = new ArenaRenderer(canvas);

let selectedNodeId = 'C0';
let overtimeDismissTimer = null;
let doubleClaimPending = false;

function scheduleOvertimeDismiss() {
  clearTimeout(overtimeDismissTimer);
  overtimeDismissTimer = setTimeout(() => {
    if (sim.phase === 'overtime_prompt' && settingsPopover.hidden) {
      overtimeBanner.hidden = true;
      sim.endRun(false);
    }
  }, 2200);
}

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
    onShard(_val, combo) {
      sound.playShardCollect(combo);
    },
    onOverdrive() {
      sound.playOverdrive();
    },
    onUpgrade(id, lv) {
      sound.playUpgrade(lv);
      saveGame();
      renderSkillTree(id);
    },
    onSettingsChange(settings) {
      syncSettingsUI(settings);
      saveGame();
      updateHud();
      if (!treeOverlay.hidden) renderSkillTree();
    },
    onOvertimeOffer() {
      overtimeBanner.hidden = false;
      if (settingsPopover.hidden) {
        scheduleOvertimeDismiss();
      }
    },
    onRoundEnd() {
      overtimeBanner.hidden = true;
      pauseOverlay.hidden = true;
      settingsPopover.hidden = true;
      btnSettings.setAttribute('aria-expanded', 'false');
      setPauseNote.hidden = true;
      doubleClaimPending = false;
      clearTimeout(overtimeDismissTimer);
      PlatformSDK.gameplayStop();
      sound.playRoundEnd();
      saveGame();
      openSkillTree();
      updateHud();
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
      const parsed = JSON.parse(raw);
      sim.importSave(parsed);
    }
  } catch {
    // Corrupted localStorage fallback: start clean without throwing
  }
  syncSettingsUI(sim.settings);
}

function syncSettingsUI(s) {
  optChill.checked = Boolean(s.chillMode);
  optHideNumbers.checked = Boolean(s.hideNumbers);
  optReducedFx.checked = Boolean(s.reducedFx);
  sound.setMuted(Boolean(s.muted));
  btnMute.textContent = s.muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(Boolean(s.muted)));
  modePill.hidden = !s.chillMode;
  btnTreeChill.textContent = s.chillMode ? '模式：轻松 Chill ✓' : '模式：标准';
  btnTreeChill.classList.toggle('chill-on', Boolean(s.chillMode));
}

function handleResize() {
  const w = Math.max(320, window.innerWidth);
  const h = Math.max(320, window.innerHeight);
  renderer.resize(w, h);
  sim.resize(w, h);
  renderer.render(sim);
}

function pauseGame(reason = 'manual') {
  if (sim.phase !== 'arena') return;
  if (reason === 'visibility' && (!sim.timerStarted || sim.inRunTreeOpen)) return;

  const wasPaused = sim.paused;
  sim.setPauseReason(reason, true);

  if (!settingsPopover.hidden) {
    settingsPopover.hidden = true;
    btnSettings.setAttribute('aria-expanded', 'false');
    setPauseNote.hidden = true;
    sim.setPauseReason('settings', false);
  }

  if (!wasPaused && sim.timerStarted) {
    PlatformSDK.gameplayStop();
  }

  if (reason === 'visibility') {
    pauseTitle.textContent = '已自动暂停';
    pauseDesc.textContent = '切回标签页后不会消耗倒计时 · 点击继续或按 Esc 恢复本局';
  } else {
    pauseTitle.textContent = '已暂停';
    pauseDesc.textContent = '倒计时已冻结，不会在后台消耗时间 · 点击继续或按 Esc 恢复本局';
  }

  pauseOverlay.hidden = false;
  updateHud();
}

function pauseForVisibility() {
  saveGame();
  if (sim.phase === 'arena' && sim.timerStarted && !sim.inRunTreeOpen && !sim.isPausedBy('manual')) {
    pauseGame('visibility');
  }
}

function resumeFromPause() {
  const hadOverlayPause = sim.isPausedBy('manual') || sim.isPausedBy('visibility');
  sim.setPauseReason('manual', false);
  sim.setPauseReason('visibility', false);
  pauseOverlay.hidden = true;
  if (hadOverlayPause && !sim.paused && sim.phase === 'arena' && sim.timerStarted) {
    PlatformSDK.gameplayStart();
  }
  updateHud();
}

function setSettingsOpen(open) {
  const isOpen = Boolean(open);
  settingsPopover.hidden = !isOpen;
  btnSettings.setAttribute('aria-expanded', String(isOpen));
  setPauseNote.hidden = !(isOpen && sim.phase === 'arena');

  if (sim.phase === 'arena') {
    const wasPaused = sim.paused;
    sim.setPauseReason('settings', isOpen);
    if (isOpen && !wasPaused && sim.timerStarted) {
      PlatformSDK.gameplayStop();
    } else if (!isOpen && wasPaused && !sim.paused && sim.timerStarted) {
      PlatformSDK.gameplayStart();
    }
  } else if (sim.phase === 'overtime_prompt') {
    if (isOpen) {
      clearTimeout(overtimeDismissTimer);
    } else {
      scheduleOvertimeDismiss();
    }
  }
  updateHud();
}

function openInRunSkillTree() {
  if (sim.phase !== 'arena') return;
  const wasPaused = sim.paused;
  sim.openInRunSkillTree();

  if (!settingsPopover.hidden) {
    settingsPopover.hidden = true;
    btnSettings.setAttribute('aria-expanded', 'false');
    setPauseNote.hidden = true;
    sim.setPauseReason('settings', false);
  }
  if (!pauseOverlay.hidden) {
    pauseOverlay.hidden = true;
    sim.setPauseReason('manual', false);
    sim.setPauseReason('visibility', false);
  }

  if (!wasPaused && sim.timerStarted) {
    PlatformSDK.gameplayStop();
  }
  openSkillTree();
  updateHud();
}

function closeInRunSkillTree() {
  if (!sim.inRunTreeOpen) return;
  sim.closeInRunSkillTree();
  treeOverlay.hidden = true;
  if (!sim.paused && sim.phase === 'arena' && sim.timerStarted) {
    PlatformSDK.gameplayStart();
  }
  updateHud();
}

// Visibility / Blur auto-pause + silent persistence on pagehide/beforeunload
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pauseForVisibility();
  }
});
window.addEventListener('blur', () => {
  pauseForVisibility();
});
window.addEventListener('pagehide', saveGame);
window.addEventListener('beforeunload', saveGame);

// Fullscreen / Orientation DPR rebuild (prevents Safari/Chrome white screen or stretched canvas)
window.addEventListener('resize', handleResize);
document.addEventListener('fullscreenchange', () => setTimeout(handleResize, 40));
document.addEventListener('webkitfullscreenchange', () => setTimeout(handleResize, 40));
window.addEventListener('orientationchange', () => setTimeout(handleResize, 80));

// Dual-platform pointer handling (Hover-to-Act on PC, +40px upward offset on Touch)
function updatePointer(e) {
  if (sim.paused) return;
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
  if (!settingsPopover.hidden) {
    setSettingsOpen(false);
    return;
  }
  if (sim.paused) return;
  canvas.setPointerCapture?.(e.pointerId);
  sim.setCursorDown(true);
  updatePointer(e);
});

canvas.addEventListener('pointerup', () => sim.setCursorDown(false));
canvas.addEventListener('pointercancel', () => sim.setCursorDown(false));
canvas.addEventListener('pointerleave', (e) => {
  if (e.pointerType === 'mouse') sim.setCursorDown(false);
});

// HUD Controls
btnCashout.addEventListener('click', (e) => {
  e.stopPropagation();
  sound.unlock();
  if (sim.phase === 'arena') {
    openInRunSkillTree();
  }
});

btnPause.addEventListener('click', (e) => {
  e.stopPropagation();
  sound.unlock();
  if (sim.phase !== 'arena') return;
  if (sim.isPausedBy('manual') || sim.isPausedBy('visibility')) {
    resumeFromPause();
  } else {
    pauseGame('manual');
  }
});

btnSettings.addEventListener('click', (e) => {
  e.stopPropagation();
  sound.unlock();
  setSettingsOpen(settingsPopover.hidden);
});

btnCloseSettings.addEventListener('click', (e) => {
  e.stopPropagation();
  sound.unlock();
  setSettingsOpen(false);
});

document.addEventListener('click', (e) => {
  if (
    !settingsPopover.hidden &&
    !settingsPopover.contains(e.target) &&
    !btnSettings.contains(e.target)
  ) {
    setSettingsOpen(false);
  }
});

optChill.addEventListener('change', () => sim.setSetting('chillMode', optChill.checked));
optHideNumbers.addEventListener('change', () => sim.setSetting('hideNumbers', optHideNumbers.checked));
optReducedFx.addEventListener('change', () => sim.setSetting('reducedFx', optReducedFx.checked));

btnTreeChill.addEventListener('click', () => {
  sound.unlock();
  sim.setSetting('chillMode', !sim.settings.chillMode);
});

btnMute.addEventListener('click', () => {
  const nextMuted = !sim.settings.muted;
  sim.setSetting('muted', nextMuted);
  if (!nextMuted) sound.unlock();
});

btnResume.addEventListener('click', () => {
  sound.unlock();
  resumeFromPause();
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

// Skill Tree UI (4 High-Contrast Visual States)
function openSkillTree() {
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
  doubleClaimPending = false;
  sim.startRun(false);
  updateHud();
}

function nodeToPct(pos) {
  return {
    left: 50 + pos.x * 41,
    top: 50 + pos.y * 41,
  };
}

function renderSkillTree(justBoughtId = null) {
  const isMidRun = sim.inRunTreeOpen && sim.phase === 'arena';
  const hasRealPlay = sim.hasRealPlay();
  const summary = sim.lastRunSummary || { shards: 0, baseShards: 0, kills: 0, isNewBest: false, doubleClaimed: false };

  if (isMidRun) {
    summaryRunLabel.textContent = hasRealPlay
      ? `技能树预览 · 本局进行中（剩余 ${sim.timeLeft.toFixed(1)}s）`
      : '技能树预览 · 尚未开局';
    summaryPb.hidden = true;
    summaryRunShards.textContent = `+${formatNum(sim.runShards)}`;
    btnSettleRun.hidden = !hasRealPlay;
    btnDoubleRun.hidden = true;
    btnTrialLaser.hidden = true;
    playAgainText.textContent = hasRealPlay ? '继续本局 · RESUME' : '返回竞技场 · BACK';
    playAgainKey.textContent = 'ESC';
  } else {
    summaryRunLabel.textContent = `第 ${Math.max(1, sim.runCount)} 局结算`;
    summaryPb.hidden = !summary.isNewBest;
    summaryRunShards.textContent = summary.doubleClaimed
      ? `+${formatNum(summary.shards)} (2X)`
      : `+${formatNum(summary.shards)}`;
    btnSettleRun.hidden = true;

    const doublePayout = sim.getDoubleRunPayout();
    btnDoubleRun.hidden = doublePayout <= 0;
    if (doublePayout > 0) {
      btnDoubleRun.textContent = `✦ 2X 本局碎片 (+${formatNum(doublePayout)} ◆ · Demo)`;
    }
    btnDoubleRun.disabled = doubleClaimPending;

    btnTrialLaser.hidden = (sim.levels.B4 || 0) > 0 || sim.trialLaserRuns > 0 || sim.runCount < 2;
    playAgainText.textContent = 'PLAY AGAIN · 再来一局';
    playAgainKey.textContent = 'SPACE';
  }

  treeTotalShards.textContent = formatNum(sim.shards);
  const pct = Math.min(100, Math.floor((sim.lifetimeShards / DEMO_SHARD_GOAL) * 100));
  treeGoalPct.textContent = `${pct}%`;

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

    // Explicit 4-state visual classing
    if (!unlocked) btn.classList.add('state-locked');
    else if (maxed) btn.classList.add('state-maxed');
    else if (affordable) btn.classList.add('state-affordable');
    else btn.classList.add('state-unlocked');

    if (lv > 0 && !maxed) btn.classList.add('owned');
    if (node.id === selectedNodeId) btn.classList.add('selected');
    if (node.id === justBoughtId) btn.classList.add('just-bought');

    const costText = maxed ? '★MAX' : !unlocked ? '🔒' : affordable ? `↑${formatNum(cost)}` : formatNum(cost);

    btn.innerHTML = `
      <span class="node-icon">${node.icon}</span>
      <span class="node-lv">${lv}/${node.maxLevel}</span>
      <span class="node-cost">${costText}</span>
      <span class="node-tag">${node.zhName}</span>
    `;

    btn.addEventListener('click', () => {
      sound.unlock();
      selectedNodeId = node.id;
      if (!isMidRun && affordable) {
        sim.buySkill(node.id);
      } else {
        renderSkillTree();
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
  const isMidRun = sim.inRunTreeOpen && sim.phase === 'arena';
  const node = SKILL_MAP[selectedNodeId] || SKILL_NODES[0];
  const lv = sim.levels[node.id] || 0;
  const unlocked = isSkillUnlocked(node.id, sim.levels);
  const maxed = lv >= node.maxLevel;
  const cost = getSkillCost(node.id, lv);

  inspName.textContent = `${node.name} · ${node.zhName}`;
  inspLevel.textContent = `Lv.${lv} / ${node.maxLevel}`;
  inspDesc.textContent = node.desc(lv);
  inspStatus.className = 'insp-status';

  if (maxed) {
    inspStatus.textContent = '★ 已满级';
    inspStatus.classList.add('maxed');
    inspNext.textContent = `当前效果：${node.currentText(lv)}（已达上限）`;
    btnBuyNode.textContent = '★ 已满级';
    btnBuyNode.disabled = true;
  } else if (!unlocked) {
    const reqNames = node.prereqs.map((id) => SKILL_MAP[id].zhName).join(' + ');
    inspStatus.textContent = '🔒 未解锁';
    inspStatus.classList.add('locked');
    inspNext.textContent = `前置需求：先点亮 ${reqNames}`;
    btnBuyNode.textContent = '未解锁';
    btnBuyNode.disabled = true;
  } else {
    const shortfall = Math.max(0, cost - sim.shards);
    inspNext.textContent = `当前：${node.currentText(lv)}  →  下级：${node.nextEffect(lv)}`;
    if (shortfall === 0) {
      if (isMidRun) {
        inspStatus.textContent = '结算后可升级';
        btnBuyNode.textContent = `结算后可升 ◆ ${formatNum(cost)}`;
        btnBuyNode.disabled = true;
      } else {
        inspStatus.textContent = '可立即升级';
        btnBuyNode.textContent = `升级 ◆ ${formatNum(cost)}`;
        btnBuyNode.disabled = false;
      }
    } else {
      inspStatus.textContent = `还差 ${formatNum(shortfall)} ◆`;
      inspStatus.classList.add('short');
      btnBuyNode.textContent = `需要 ◆ ${formatNum(cost)}`;
      btnBuyNode.disabled = true;
    }
  }
}

btnBuyNode.addEventListener('click', () => {
  if (sim.inRunTreeOpen) return;
  sound.unlock();
  sim.buySkill(selectedNodeId);
});

btnSettleRun.addEventListener('click', () => {
  sound.unlock();
  if (sim.phase === 'arena' && sim.hasRealPlay()) {
    sim.endRun(true);
  }
});

btnPlayAgain.addEventListener('click', () => {
  sound.unlock();
  if (sim.inRunTreeOpen && sim.phase === 'arena') {
    closeInRunSkillTree();
  } else {
    closeSkillTreeAndPlay();
  }
});

btnDoubleRun.addEventListener('click', async () => {
  sound.unlock();
  if (doubleClaimPending || !sim.canOfferDoubleRun()) return;
  const targetSettlementId = sim.lastRunSummary?.settlementId;
  doubleClaimPending = true;
  btnDoubleRun.disabled = true;
  try {
    const ok = await PlatformSDK.requestRewarded('double_run');
    if (ok && sim.phase === 'tree' && sim.lastRunSummary?.settlementId === targetSettlementId) {
      const bonus = sim.applyDoubleRun();
      if (bonus > 0) {
        sound.playUpgrade(4);
        saveGame();
      }
    }
  } finally {
    doubleClaimPending = false;
    renderSkillTree();
  }
});

btnTrialLaser.addEventListener('click', async () => {
  sound.unlock();
  if (sim.phase !== 'tree') return;
  const ok = await PlatformSDK.requestRewarded('trial_laser');
  if (ok && sim.phase === 'tree') {
    sim.activateTrialLasers();
    sound.playUpgrade(3);
    renderSkillTree();
  }
});

btnResetSave.addEventListener('click', () => {
  if (window.confirm('确定清空 SHARD PULSE 本地存档并重新开始吗？')) {
    doubleClaimPending = false;
    sim.resetSave();
    saveGame();
    treeOverlay.hidden = true;
    pauseOverlay.hidden = true;
    settingsPopover.hidden = true;
    btnSettings.setAttribute('aria-expanded', 'false');
    setPauseNote.hidden = true;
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
  doubleClaimPending = false;
  sim.resetSave();
  saveGame();
  completeModal.hidden = true;
  treeOverlay.hidden = true;
  pauseOverlay.hidden = true;
  settingsPopover.hidden = true;
  btnSettings.setAttribute('aria-expanded', 'false');
  setPauseNote.hidden = true;
  updateHud();
});

window.addEventListener('keydown', (e) => {
  if (!completeModal.hidden) return;
  if (e.code === 'Space' && !treeOverlay.hidden && sim.phase === 'tree' && !sim.inRunTreeOpen) {
    e.preventDefault();
    sound.unlock();
    closeSkillTreeAndPlay();
  } else if (e.code === 'Escape') {
    if (!settingsPopover.hidden) {
      e.preventDefault();
      setSettingsOpen(false);
    } else if (sim.inRunTreeOpen) {
      e.preventDefault();
      closeInRunSkillTree();
    } else if (sim.phase === 'arena') {
      e.preventDefault();
      if (sim.isPausedBy('manual') || sim.isPausedBy('visibility')) {
        resumeFromPause();
      } else {
        pauseGame('manual');
      }
    }
  }
});

function updateHud() {
  hudTimerLabel.textContent = sim.paused ? 'PAUSED' : 'TIME';
  hudTimer.textContent = `${sim.timeLeft.toFixed(1)}s`;
  timerBox.classList.toggle('urgent', !sim.paused && sim.timerStarted && sim.timeLeft <= 5);
  timerBox.classList.toggle('flash', sim.timerFlash > 0.15);
  timerBox.classList.toggle('paused', sim.paused);
  hudRunShards.textContent = `+${formatNum(sim.runShards)}`;
  hudTotalShards.textContent = formatNum(sim.shards);

  const isOverlayPaused = sim.isPausedBy('manual') || sim.isPausedBy('visibility');
  btnPause.textContent = isOverlayPaused ? '▶' : '⏸';
  btnPause.setAttribute('aria-pressed', String(isOverlayPaused));
  btnPause.disabled = sim.phase !== 'arena';

  // Real-time in-run affordable upgrade indicator (bridges arena <-> skill tree!)
  const affordableCount = sim.getAffordableCount();
  hudUpgradeBadge.hidden = affordableCount <= 0;
  btnCashout.classList.toggle('has-upgrades', affordableCount > 0);
  if (affordableCount > 0) {
    hudUpgradeBadge.textContent = `可升 ${affordableCount}`;
  }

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

window.__SHARD_PULSE__ = {
  sim,
  openSkillTree,
  openInRunSkillTree,
  closeInRunSkillTree,
  closeSkillTreeAndPlay,
  pauseGame,
  pauseForVisibility,
  resumeFromPause,
  setSettingsOpen,
};

// Boot
PlatformSDK.loadingStart();
PlatformSDK.init().then(() => PlatformSDK.loadingStop());
loadGame();
handleResize();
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
