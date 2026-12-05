import { SoundEngine } from './audio.js';
import { resolvePack } from './pack.js';
import { ArenaRenderer } from './renderer.js';
import {
  FREE_CLAIM_LIMITS,
  OT_PROMPT_MS,
  REWARD_COPY,
  buildRewardOffer,
  countLevelsBought,
  countNodesUnlocked,
  hudDisplay,
  overtimeRemainingMs,
  shouldDeferOvertimeAutoSkip,
} from './rewards.js';
import { PlatformSDK } from './sdk.js';
import { ShardPulseSim } from './sim.js';
import {
  BRANCH_META,
  SKILL_MAP,
  SKILL_NODES,
  getSkillCost,
  isSkillUnlocked,
} from './skills.js';

const SAVE_KEY = 'gl.shard-pulse.v1';
const pack = resolvePack();

const canvas = document.getElementById('arena-canvas');
const hudTimerLabel = document.getElementById('hud-timer-label');
const hudTimer = document.getElementById('hud-timer');
const timerBox = document.getElementById('timer-box');
const hudRunShards = document.getElementById('hud-run-shards');
const hudTotalShards = document.getElementById('hud-total-shards');
const overdriveBox = document.getElementById('overdrive-box');
const odFill = document.getElementById('od-fill');
const modePill = document.getElementById('mode-pill');
const endlessPill = document.getElementById('endless-pill');
const backLobby = document.getElementById('back-lobby');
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
const btnPrivacy = document.getElementById('btn-privacy');
const btnCredits = document.getElementById('btn-credits');

const pauseOverlay = document.getElementById('pause-overlay');
const pauseTitle = document.getElementById('pause-title');
const pauseDesc = document.getElementById('pause-desc');
const btnResume = document.getElementById('btn-resume');
const btnEndRun = document.getElementById('btn-end-run');

const overtimeBanner = document.getElementById('overtime-banner');
const otTitle = document.getElementById('ot-title');
const otSub = document.getElementById('ot-sub');
const btnOtPrimary = document.getElementById('btn-ot-primary');
const btnOtConvert = document.getElementById('btn-ot-convert');
const btnOtSkip = document.getElementById('btn-ot-skip');
const otError = document.getElementById('ot-error');

const treeOverlay = document.getElementById('tree-overlay');
const summaryRunLabel = document.getElementById('summary-run-label');
const summaryPb = document.getElementById('summary-pb');
const summaryRunShards = document.getElementById('summary-run-shards');
const treeTotalShards = document.getElementById('tree-total-shards');
const treeGoalPct = document.getElementById('tree-goal-pct');
const treeSystems = document.getElementById('tree-systems');
const coreBarFill = document.getElementById('core-bar-fill');
const summaryCareer = document.getElementById('summary-career');
const rewardRow = document.getElementById('reward-row');
const btnRewardPrimary = document.getElementById('btn-reward-primary');
const btnRewardConvert = document.getElementById('btn-reward-convert');
const btnRewardSkip = document.getElementById('btn-reward-skip');
const btnTrialLaser = document.getElementById('btn-trial-laser');
const btnTrialSkip = document.getElementById('btn-trial-skip');
const rewardError = document.getElementById('reward-error');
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

const legalModal = document.getElementById('legal-modal');
const legalTitle = document.getElementById('legal-title');
const legalBody = document.getElementById('legal-body');
const btnLegalClose = document.getElementById('btn-legal-close');

const sound = new SoundEngine();
const renderer = new ArenaRenderer(canvas);

let selectedNodeId = 'C0';
let overtimeDismissTimer = null;
let overtimeShownAt = 0;
let rewardBusy = false;

if (!pack.showLabLink && backLobby) backLobby.remove();

function formatNum(n) {
  if (n >= 1000000) return `${(n / 1000000).toFixed(2)}M`;
  if (n >= 10000) return `${(n / 1000).toFixed(1)}K`;
  return Math.floor(n).toLocaleString('en-US');
}

function claimsLeft(kind) {
  return Math.max(0, FREE_CLAIM_LIMITS[kind] - (sim.freeClaims?.[kind] || 0));
}

function offerFor(kind, runShards) {
  return buildRewardOffer({
    kind,
    pack,
    claimsLeft: claimsLeft(kind),
    preRunBank: sim.preRunBank,
    runShards,
  });
}

function paintActions(offer, primaryBtn, convertBtn) {
  const primary = offer.actions.find((action) => action.type === 'watch' || action.type === 'claim');
  const convert = offer.actions.find((action) => action.type === 'convert');
  primaryBtn.hidden = !primary;
  if (primary) {
    primaryBtn.hidden = false;
    primaryBtn.textContent = primary.label;
    primaryBtn.dataset.reward = primary.type;
  } else {
    primaryBtn.dataset.reward = '';
  }
  convertBtn.hidden = !convert;
  if (convert) {
    convertBtn.hidden = false;
    convertBtn.textContent = convert.label;
  }
  return offer.visible;
}

function showError(el, message) {
  if (!message) {
    el.hidden = true;
    el.textContent = '';
    return;
  }
  el.hidden = false;
  el.textContent = message;
}

function adResultMessage(result) {
  if (result?.reason === 'skipped') return REWARD_COPY.adSkipped;
  return REWARD_COPY.adFailed;
}

async function watchAd(placement) {
  rewardBusy = true;
  const restoreMute = sim.settings.muted;
  if (!restoreMute) sound.setMuted(true);
  try {
    const result = await PlatformSDK.requestRewarded(placement);
    const granted = Boolean(result?.ok && result.event === pack.adSuccessEvent);
    return { granted, result };
  } finally {
    if (!restoreMute) sound.setMuted(false);
    rewardBusy = false;
  }
}

function clearOvertimeDismiss() {
  clearTimeout(overtimeDismissTimer);
  overtimeDismissTimer = null;
}

function armOvertimeDismiss(delayMs) {
  clearOvertimeDismiss();
  overtimeDismissTimer = setTimeout(onOvertimeDismissTick, Math.max(0, delayMs));
}

function onOvertimeDismissTick() {
  overtimeDismissTimer = null;
  if (sim.phase !== 'overtime_prompt' || overtimeBanner.hidden) return;
  const now = performance.now();
  if (
    shouldDeferOvertimeAutoSkip({
      rewardBusy,
      settingsOpen: !settingsPopover.hidden,
      legalOpen: !legalModal.hidden,
    })
  ) {
    const wait = Math.max(50, overtimeRemainingMs(overtimeShownAt, now, OT_PROMPT_MS));
    armOvertimeDismiss(wait);
    return;
  }
  const remaining = overtimeRemainingMs(overtimeShownAt, now, OT_PROMPT_MS);
  if (remaining > 0) {
    armOvertimeDismiss(remaining);
    return;
  }
  overtimeBanner.hidden = true;
  overtimeShownAt = 0;
  sim.skipOvertime();
}

function scheduleOvertimeDismiss() {
  if (sim.phase !== 'overtime_prompt' || overtimeBanner.hidden) return;
  if (!overtimeShownAt) overtimeShownAt = performance.now();
  const now = performance.now();
  armOvertimeDismiss(overtimeRemainingMs(overtimeShownAt, now, OT_PROMPT_MS));
}

function presentOvertime() {
  const offer = offerFor('overtime', sim.runShards);
  if (!offer.visible) {
    overtimeBanner.hidden = true;
    overtimeShownAt = 0;
    clearOvertimeDismiss();
    sim.skipOvertime();
    return;
  }
  otTitle.textContent = offer.actions.find((action) => action.type !== 'skip')?.label || REWARD_COPY.claimOt;
  otSub.textContent = REWARD_COPY.otSub;
  paintActions(offer, btnOtPrimary, btnOtConvert);
  btnOtSkip.hidden = !offer.actions.some((action) => action.type === 'skip');
  showError(otError, '');
  clearOvertimeDismiss();
  overtimeShownAt = 0;
  overtimeBanner.hidden = false;
  // Start the 6s clock only after the banner has painted.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (sim.phase !== 'overtime_prompt' || overtimeBanner.hidden) return;
      overtimeShownAt = performance.now();
      if (settingsPopover.hidden && legalModal.hidden) scheduleOvertimeDismiss();
    });
  });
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
    onUpgrade(id) {
      sound.playUpgrade(sim.levels[id] || 1);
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
      presentOvertime();
    },
    onRoundEnd() {
      overtimeBanner.hidden = true;
      pauseOverlay.hidden = true;
      settingsPopover.hidden = true;
      btnSettings.setAttribute('aria-expanded', 'false');
      setPauseNote.hidden = true;
      rewardBusy = false;
      overtimeShownAt = 0;
      clearOvertimeDismiss();
      PlatformSDK.gameplayStop();
      sound.playRoundEnd();
      saveGame();
      openSkillTree();
      updateHud();
    },
    onCoreClear(info) {
      PlatformSDK.happytime();
      saveGame();
      completeBody.textContent = `You fully upgraded the Pulse Core in ${info.runCount} runs. Endless Pulse is open — chase a new best.`;
      completeModal.hidden = false;
      updateHud();
    },
  },
});

function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(sim.exportSave()));
  } catch {
    /* private mode or a full disk — keep the session playable */
  }
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) sim.importSave(JSON.parse(raw));
  } catch {
    /* corrupted local save — start clean */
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
  modePill.textContent = 'CHILL';
  endlessPill.hidden = !(sim.clearShown || sim.endlessMode);
  btnTreeChill.textContent = s.chillMode ? 'Mode: Chill ✓' : 'Mode: Standard';
  btnTreeChill.classList.toggle('chill-on', Boolean(s.chillMode));
}

function handleResize() {
  const w = Math.max(320, window.innerWidth);
  const h = Math.max(320, window.innerHeight);
  renderer.resize(w, h);
  sim.resize(w, h);
  renderer.render(sim);
}

function showPauseCard() {
  pauseTitle.textContent = 'PAUSED';
  pauseDesc.textContent = 'Your run is frozen. The timer is not counting down.';
  pauseOverlay.hidden = false;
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

  if (!wasPaused && sim.timerStarted) PlatformSDK.gameplayStop();
  showPauseCard();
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
  setPauseNote.hidden = !(isOpen && sim.phase === 'arena' && sim.timerStarted);

  if (sim.phase === 'arena') {
    const wasPaused = sim.paused;
    sim.setPauseReason('settings', isOpen);
    if (isOpen && !wasPaused && sim.timerStarted) {
      PlatformSDK.gameplayStop();
    }
    if (!isOpen && sim.timerStarted && !sim.inRunTreeOpen) {
      sim.setPauseReason('manual', true);
      showPauseCard();
    }
  } else if (sim.phase === 'overtime_prompt') {
    if (isOpen) clearOvertimeDismiss();
    else {
      // Generous restart: full visible window after settings close.
      overtimeShownAt = performance.now();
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

  if (!wasPaused && sim.timerStarted) PlatformSDK.gameplayStop();
  openSkillTree();
  updateHud();
}

function closeInRunSkillTree() {
  if (!sim.inRunTreeOpen) return;
  sim.closeInRunSkillTree();
  treeOverlay.hidden = true;
  if (!sim.paused && sim.phase === 'arena' && sim.timerStarted) PlatformSDK.gameplayStart();
  updateHud();
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseForVisibility();
});
window.addEventListener('blur', () => {
  pauseForVisibility();
});
window.addEventListener('pagehide', saveGame);
window.addEventListener('beforeunload', saveGame);
window.addEventListener('resize', handleResize);
document.addEventListener('fullscreenchange', () => setTimeout(handleResize, 40));
document.addEventListener('webkitfullscreenchange', () => setTimeout(handleResize, 40));
window.addEventListener('orientationchange', () => setTimeout(handleResize, 80));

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

btnCashout.addEventListener('click', (e) => {
  e.stopPropagation();
  sound.unlock();
  if (sim.phase === 'arena') openInRunSkillTree();
});

btnPause.addEventListener('click', (e) => {
  e.stopPropagation();
  sound.unlock();
  if (sim.phase !== 'arena' || sim.inRunTreeOpen) return;
  if (sim.isPausedBy('manual') || sim.isPausedBy('visibility')) resumeFromPause();
  else pauseGame('manual');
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
    !btnSettings.contains(e.target) &&
    legalModal.hidden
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

btnEndRun.addEventListener('click', () => {
  sound.unlock();
  if (sim.phase !== 'arena') return;
  sim.endRun(true);
});

async function resolveOvertime(source) {
  if (rewardBusy || sim.phase !== 'overtime_prompt') return;
  clearOvertimeDismiss();
  showError(otError, '');
  if (source === 'skip') {
    overtimeBanner.hidden = true;
    overtimeShownAt = 0;
    sim.skipOvertime();
    return;
  }
  if (source === 'watch') {
    const { granted, result } = await watchAd('overtime');
    if (sim.phase !== 'overtime_prompt') return;
    if (granted) {
      overtimeBanner.hidden = true;
      overtimeShownAt = 0;
      sim.grantOvertime(15);
      updateHud();
      return;
    }
    overtimeBanner.hidden = true;
    overtimeShownAt = 0;
    showError(otError, adResultMessage(result));
    sim.skipOvertime();
    return;
  }
  if (source === 'claim') {
    const ok = sim.claimOvertime();
    overtimeBanner.hidden = ok;
    if (ok) {
      overtimeShownAt = 0;
      updateHud();
    } else {
      showError(otError, REWARD_COPY.adFailed);
      if (sim.phase === 'overtime_prompt' && !overtimeBanner.hidden) scheduleOvertimeDismiss();
    }
    return;
  }
  if (source === 'convert') {
    const ok = sim.convertOvertime();
    if (ok) {
      overtimeBanner.hidden = true;
      overtimeShownAt = 0;
      updateHud();
      return;
    }
    showError(otError, REWARD_COPY.convertPoor);
    if (sim.phase === 'overtime_prompt' && !overtimeBanner.hidden) scheduleOvertimeDismiss();
  }
}

btnOtPrimary.addEventListener('click', () => {
  sound.unlock();
  resolveOvertime(btnOtPrimary.dataset.reward || 'claim');
});
btnOtConvert.addEventListener('click', () => {
  sound.unlock();
  resolveOvertime('convert');
});
btnOtSkip.addEventListener('click', () => {
  sound.unlock();
  resolveOvertime('skip');
});

function openSkillTree() {
  const firstAffordable = SKILL_NODES.find((node) => {
    const lv = sim.levels[node.id] || 0;
    return isSkillUnlocked(node.id, sim.levels) && lv < node.maxLevel && sim.shards >= getSkillCost(node.id, lv);
  });
  if (firstAffordable) selectedNodeId = firstAffordable.id;
  treeOverlay.hidden = false;
  renderSkillTree();
}

function closeSkillTreeAndPlay() {
  if (sim.canOfferDoubleRun()) sim.skipDoubleRun();
  treeOverlay.hidden = true;
  rewardBusy = false;
  sim.startRun(false);
  updateHud();
}

function nodeToPct(pos) {
  return {
    left: 50 + pos.x * 41,
    top: 50 + pos.y * 41,
  };
}

function renderProgress() {
  const levelsBought = countLevelsBought(sim.levels);
  const nodesOn = countNodesUnlocked(sim.levels);
  treeGoalPct.textContent = `CORE ${levelsBought} / 63`;
  treeSystems.textContent = `${nodesOn} / 15 SYSTEMS ONLINE`;
  coreBarFill.style.width = `${(levelsBought / 63) * 100}%`;
  summaryCareer.textContent = `BEST ${formatNum(sim.bestRunShards)} · LIFETIME ${formatNum(sim.lifetimeShards)} · RUNS ${sim.runCount}`;
}

function renderSkillTree(justBoughtId = null) {
  const isMidRun = sim.inRunTreeOpen && sim.phase === 'arena';
  const summary = sim.lastRunSummary || { shards: 0, baseShards: 0, kills: 0, isNewBest: false, doubleClaimed: false };
  const doubleLocked = !isMidRun && sim.canOfferDoubleRun();

  if (isMidRun) {
    summaryRunLabel.textContent = 'SKILL TREE';
    summaryPb.hidden = true;
    summaryRunShards.textContent = `+${formatNum(sim.runShards)}`;
    rewardRow.hidden = true;
    btnTrialLaser.hidden = true;
    btnTrialSkip.hidden = true;
    showError(rewardError, '');
    playAgainText.textContent = 'RESUME RUN';
    playAgainKey.textContent = 'ESC';
    btnPlayAgain.disabled = false;
  } else {
    summaryRunLabel.textContent = `RUN ${Math.max(1, sim.runCount)} RESULTS`;
    summaryPb.hidden = !summary.isNewBest;
    summaryRunShards.textContent = summary.doubleClaimed
      ? `+${formatNum(summary.shards)}`
      : `+${formatNum(summary.shards)}`;
    const offer = doubleLocked ? offerFor('double', summary.baseShards || 0) : { visible: false, actions: [] };
    rewardRow.hidden = !offer.visible;
    if (offer.visible) {
      paintActions(offer, btnRewardPrimary, btnRewardConvert);
      btnRewardPrimary.disabled = rewardBusy;
      btnRewardConvert.disabled = rewardBusy;
      btnRewardSkip.hidden = false;
    }
    const laserOffer = sim.canOfferLaser() ? offerFor('laser', summary.baseShards || 0) : { visible: false, actions: [] };
    const laserPrimary = laserOffer.actions.find((action) => action.type === 'watch' || action.type === 'claim');
    btnTrialLaser.hidden = !laserPrimary;
    btnTrialSkip.hidden = !laserPrimary;
    if (laserPrimary) {
      btnTrialLaser.textContent = laserPrimary.label;
      btnTrialLaser.dataset.reward = laserPrimary.type;
    }
    playAgainText.textContent = 'PLAY AGAIN';
    playAgainKey.textContent = 'SPACE';
    btnPlayAgain.disabled = doubleLocked;
  }

  treeTotalShards.textContent = formatNum(sim.shards);
  renderProgress();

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
    const affordable = unlocked && !maxed && sim.shards >= cost && !isMidRun && !doubleLocked;
    const pos = nodeToPct(node.pos);
    const color = BRANCH_META[node.branch].color;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'skill-node';
    btn.dataset.skill = node.id;
    btn.style.left = `${pos.left}%`;
    btn.style.top = `${pos.top}%`;
    btn.style.setProperty('--node-color', color);

    if (!unlocked) btn.classList.add('state-locked');
    else if (maxed) btn.classList.add('state-maxed');
    else if (unlocked && !maxed && sim.shards >= cost) btn.classList.add('state-affordable');
    else btn.classList.add('state-unlocked');

    if (lv > 0 && !maxed) btn.classList.add('owned');
    if (node.id === selectedNodeId) btn.classList.add('selected');
    if (node.id === justBoughtId) btn.classList.add('just-bought');

    const costText = maxed ? '★MAX' : !unlocked ? '🔒' : sim.shards >= cost ? `↑${formatNum(cost)}` : formatNum(cost);
    btn.innerHTML = `
      <span class="node-icon">${node.icon}</span>
      <span class="node-lv">${lv}/${node.maxLevel}</span>
      <span class="node-cost">${costText}</span>
      <span class="node-tag">${node.name}</span>
    `;

    btn.addEventListener('click', () => {
      sound.unlock();
      selectedNodeId = node.id;
      if (affordable) sim.buySkill(node.id);
      else renderSkillTree();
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
  const doubleLocked = !isMidRun && sim.canOfferDoubleRun();
  const node = SKILL_MAP[selectedNodeId] || SKILL_NODES[0];
  const lv = sim.levels[node.id] || 0;
  const unlocked = isSkillUnlocked(node.id, sim.levels);
  const maxed = lv >= node.maxLevel;
  const cost = getSkillCost(node.id, lv);

  inspName.textContent = node.name;
  inspLevel.textContent = `Lv.${lv} / ${node.maxLevel}`;
  inspDesc.textContent = node.desc(lv);
  inspStatus.className = 'insp-status';

  if (maxed) {
    inspStatus.textContent = '★ MAX';
    inspStatus.classList.add('maxed');
    inspNext.textContent = `Now: ${node.currentText(lv)}`;
    btnBuyNode.textContent = '★ MAX';
    btnBuyNode.disabled = true;
  } else if (!unlocked) {
    const reqNames = node.prereqs.map((id) => SKILL_MAP[id].name).join(', ');
    inspStatus.textContent = 'LOCKED';
    inspStatus.classList.add('locked');
    inspNext.textContent = `Requires ${reqNames}`;
    btnBuyNode.textContent = 'LOCKED';
    btnBuyNode.disabled = true;
  } else {
    const shortfall = Math.max(0, cost - sim.shards);
    inspNext.textContent = `Now: ${node.currentText(lv)}  →  Next: ${node.nextEffect(lv)}`;
    if (shortfall === 0) {
      inspStatus.textContent = 'READY';
      btnBuyNode.textContent = `UPGRADE ◆ ${formatNum(cost)}`;
      btnBuyNode.disabled = isMidRun || doubleLocked;
    } else {
      inspStatus.textContent = `NEED ${formatNum(shortfall)} ◆`;
      inspStatus.classList.add('short');
      btnBuyNode.textContent = `NEED ◆ ${formatNum(cost)}`;
      btnBuyNode.disabled = true;
    }
  }
}

btnBuyNode.addEventListener('click', () => {
  if (sim.inRunTreeOpen || sim.canOfferDoubleRun()) return;
  sound.unlock();
  sim.buySkill(selectedNodeId);
});

btnPlayAgain.addEventListener('click', () => {
  sound.unlock();
  if (sim.inRunTreeOpen && sim.phase === 'arena') closeInRunSkillTree();
  else if (!sim.canOfferDoubleRun()) closeSkillTreeAndPlay();
});

async function resolveDouble(source) {
  if (rewardBusy || !sim.canOfferDoubleRun()) return;
  const settlementId = sim.lastRunSummary?.settlementId;
  showError(rewardError, '');
  if (source === 'skip') {
    sim.skipDoubleRun();
    renderSkillTree();
    updateHud();
    return;
  }
  if (source === 'watch') {
    const { granted, result } = await watchAd('double_run');
    if (sim.phase !== 'tree' || sim.lastRunSummary?.settlementId !== settlementId) return;
    if (granted) {
      const bonus = sim.applyDoubleRun();
      if (bonus > 0) {
        sound.playUpgrade(4);
        saveGame();
      }
    } else {
      sim.skipDoubleRun();
      showError(rewardError, adResultMessage(result));
    }
    renderSkillTree();
    updateHud();
    return;
  }
  if (source === 'claim') {
    const bonus = sim.claimDoubleRun();
    if (bonus > 0) {
      sound.playUpgrade(4);
      saveGame();
    }
    renderSkillTree();
    updateHud();
    return;
  }
  if (source === 'convert') {
    const bonus = sim.convertDoubleRun();
    if (bonus > 0) {
      sound.playUpgrade(4);
      saveGame();
    } else {
      showError(rewardError, REWARD_COPY.convertPoor);
    }
    renderSkillTree();
    updateHud();
  }
}

btnRewardPrimary.addEventListener('click', () => {
  sound.unlock();
  resolveDouble(btnRewardPrimary.dataset.reward || 'claim');
});
btnRewardConvert.addEventListener('click', () => {
  sound.unlock();
  resolveDouble('convert');
});
btnRewardSkip.addEventListener('click', () => {
  sound.unlock();
  resolveDouble('skip');
});

async function resolveLaser(source) {
  if (rewardBusy || !sim.canOfferLaser()) return;
  showError(rewardError, '');
  if (source === 'skip') {
    sim.skipLaser();
    renderSkillTree();
    return;
  }
  if (source === 'watch') {
    const { granted, result } = await watchAd('trial_laser');
    if (!sim.canOfferLaser()) return;
    if (granted && sim.grantLaserFromAd()) {
      sound.playUpgrade(3);
      saveGame();
    } else {
      showError(rewardError, adResultMessage(result));
    }
    renderSkillTree();
    return;
  }
  if (source === 'claim' && sim.claimLaser()) {
    sound.playUpgrade(3);
    saveGame();
    renderSkillTree();
  }
}

btnTrialLaser.addEventListener('click', () => {
  sound.unlock();
  resolveLaser(btnTrialLaser.dataset.reward || 'claim');
});
btnTrialSkip.addEventListener('click', () => {
  sound.unlock();
  resolveLaser('skip');
});

function resetProgress() {
  if (!window.confirm('Clear local SHARD PULSE progress and start over?')) return;
  rewardBusy = false;
  sim.resetSave();
  saveGame();
  treeOverlay.hidden = true;
  pauseOverlay.hidden = true;
  settingsPopover.hidden = true;
  overtimeBanner.hidden = true;
  overtimeShownAt = 0;
  btnSettings.setAttribute('aria-expanded', 'false');
  setPauseNote.hidden = true;
  completeModal.hidden = true;
  legalModal.hidden = true;
  updateHud();
}

btnResetSave.addEventListener('click', () => {
  sound.unlock();
  resetProgress();
});

btnEndless.addEventListener('click', () => {
  sim.endlessMode = true;
  completeModal.hidden = true;
  saveGame();
  updateHud();
});

function fillLegal(title, paragraphs) {
  legalTitle.textContent = title;
  legalBody.replaceChildren();
  for (const text of paragraphs) {
    const p = document.createElement('p');
    p.textContent = text;
    legalBody.appendChild(p);
  }
  legalModal.hidden = false;
  if (sim.phase === 'overtime_prompt') clearOvertimeDismiss();
}

function privacyParagraphs() {
  const sdkLine = {
    lab: 'This lab build does not load a portal ad SDK.',
    y8: pack.adsEnabled
      ? 'This build requests Y8 rewarded ads only after you press Watch Ad. A reward is granted only after the official adViewed callback. Y8 may process data under its own policy. This game adds no other ad network.'
      : 'This build does not request rewarded ads and does not bundle a Y8 ad SDK. A later build can turn official Y8 rewarded ads on. Until then, optional bonuses use Claim or Convert.',
    crazygames:
      'This CrazyGames Basic build does not request ads and does not show Watch Ad. If the portal injects its game module, the game may report gameplay start and stop only.',
    itch: 'This itch.io build does not embed a portal ad SDK and does not request ads.',
  }[pack.platform];
  return [
    'SHARD PULSE is made by Stone\'s AI Lab. Progress and settings stay in this browser (localStorage). There is no account, no cloud save, and no leaderboard.',
    'We do not collect, sell, or transmit your shards, settings, or runs. You can erase them with Reset Save, or by clearing this site\'s data in your browser.',
    sdkLine,
    'We do not knowingly collect personal information from anyone, including children.',
    'Questions about this policy: stoneailab+game@mail.grokbot.com',
    'Last updated: 5 December 2026.',
  ];
}

function creditsParagraphs() {
  const sdkLine = {
    lab: 'SDKs in this pack: none.',
    y8: pack.adsEnabled
      ? 'SDKs in this pack: official Y8 rewarded ads, used only after Watch Ad and only on adViewed.'
      : 'SDKs in this pack: none bundled. Rewarded ads are off until the official Y8 SDK is enabled.',
    crazygames: 'SDKs in this pack: CrazyGames game module only if the portal provides it. No ad requests.',
    itch: 'SDKs in this pack: none.',
  }[pack.platform];
  return [
    'SHARD PULSE',
    'Stone\'s AI Lab. Gameplay, simulation, and interface.',
    'Audio is synthesized in the browser. No third-party music files.',
    sdkLine,
    'Contact: stoneailab+game@mail.grokbot.com',
  ];
}

btnPrivacy.addEventListener('click', (e) => {
  e.stopPropagation();
  sound.unlock();
  fillLegal('Privacy Policy', privacyParagraphs());
});
btnCredits.addEventListener('click', (e) => {
  e.stopPropagation();
  sound.unlock();
  fillLegal('Credits', creditsParagraphs());
});
btnLegalClose.addEventListener('click', () => {
  legalModal.hidden = true;
  if (sim.phase === 'overtime_prompt' && !overtimeBanner.hidden) {
    overtimeShownAt = performance.now();
    scheduleOvertimeDismiss();
  }
});

window.addEventListener('keydown', (e) => {
  if (!completeModal.hidden || !legalModal.hidden || rewardBusy) return;
  if (e.code === 'Space') {
    if (sim.inRunTreeOpen && sim.phase === 'arena') {
      e.preventDefault();
      sound.unlock();
      closeInRunSkillTree();
      return;
    }
    if (!treeOverlay.hidden && sim.phase === 'tree' && !sim.inRunTreeOpen && !sim.canOfferDoubleRun()) {
      e.preventDefault();
      sound.unlock();
      closeSkillTreeAndPlay();
    }
    return;
  }
  if (e.code !== 'Escape') return;
  e.preventDefault();
  if (!settingsPopover.hidden) {
    setSettingsOpen(false);
    return;
  }
  if (sim.phase === 'overtime_prompt') {
    resolveOvertime('skip');
    return;
  }
  if (sim.inRunTreeOpen) {
    closeInRunSkillTree();
    return;
  }
  if (sim.phase === 'arena') {
    if (sim.isPausedBy('manual') || sim.isPausedBy('visibility')) resumeFromPause();
    else pauseGame('manual');
  }
});

function updateHud() {
  hudTimerLabel.textContent = sim.paused ? 'PAUSED' : 'TIME';
  hudTimer.textContent = `${sim.timeLeft.toFixed(1)}s`;
  timerBox.classList.toggle('urgent', !sim.paused && sim.timerStarted && sim.timeLeft <= 5);
  timerBox.classList.toggle('flash', sim.timerFlash > 0.15);
  timerBox.classList.toggle('paused', sim.paused);
  const hud = hudDisplay(sim);
  hudRunShards.textContent = `+${formatNum(hud.run)}`;
  hudTotalShards.textContent = formatNum(hud.bank);

  const isOverlayPaused = sim.isPausedBy('manual') || sim.isPausedBy('visibility');
  btnPause.textContent = isOverlayPaused ? '▶' : '⏸';
  btnPause.setAttribute('aria-pressed', String(isOverlayPaused));
  btnPause.setAttribute('aria-label', isOverlayPaused ? 'RESUME' : 'PAUSE');
  btnPause.disabled = sim.phase !== 'arena' || sim.inRunTreeOpen;

  const affordableCount = sim.getAffordableCount();
  hudUpgradeBadge.hidden = affordableCount <= 0;
  btnCashout.classList.toggle('has-upgrades', affordableCount > 0);
  if (affordableCount > 0) hudUpgradeBadge.textContent = `UPGRADES ${affordableCount}`;

  endlessPill.hidden = !(sim.clearShown || sim.endlessMode);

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
  pack,
  openSkillTree,
  openInRunSkillTree,
  closeInRunSkillTree,
  closeSkillTreeAndPlay,
  pauseGame,
  pauseForVisibility,
  resumeFromPause,
  setSettingsOpen,
};

PlatformSDK.loadingStart();
PlatformSDK.init().then(() => PlatformSDK.loadingStop());
loadGame();
handleResize();
updateHud();

let lastTs = performance.now();
function loop(ts) {
  const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
  lastTs = ts;
  const phaseBefore = sim.phase;
  sim.step(dt);
  renderer.render(sim);
  if (sim.phase === 'arena' || phaseBefore !== sim.phase) updateHud();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
