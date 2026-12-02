import {
  PLAYER,
  AI,
  NODE_COORDS,
  EDGES,
  countPieces,
  getPlayerPhase,
  getLegalDestinations,
  getCapturableNodes,
  createInitialState,
  applyAction,
  chooseAiAction,
} from './logic.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const svg = document.getElementById('board-svg');
const hudP1 = document.getElementById('hud-p1');
const hudP2 = document.getElementById('hud-p2');
const hudPhase = document.getElementById('hud-phase');
const statusBar = document.getElementById('status-bar');
const endOverlay = document.getElementById('end-overlay');
const endTitle = document.getElementById('end-title');
const endDesc = document.getElementById('end-desc');
const btnUndo = document.getElementById('btn-undo');
const btnRestart = document.getElementById('btn-restart');
const btnPlayAgain = document.getElementById('btn-play-again');
const btnMute = document.getElementById('btn-mute');

let audioCtx = null;
let muted = false;

function playTone(freq, dur, type = 'triangle', vol = 0.12) {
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

function nodePos(idx) {
  const c = NODE_COORDS[idx];
  return { x: 42 + c.x * 56, y: 42 + c.y * 56 };
}

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

let state = createInitialState();
let selectedNode = null;
let aiTimer = null;
let undoStack = [];

function cloneState(st) {
  return {
    ...st,
    board: [...st.board],
    toPlace: { ...st.toPlace },
    positionCounts: { ...st.positionCounts },
  };
}

function resetGame() {
  if (aiTimer) clearTimeout(aiTimer);
  aiTimer = null;
  state = createInitialState();
  selectedNode = null;
  undoStack = [];
  endOverlay.hidden = true;
  render();
}

function scheduleAiTurn() {
  if (state.winner || state.turn !== AI) return;
  if (aiTimer) clearTimeout(aiTimer);
  aiTimer = setTimeout(() => {
    aiTimer = null;
    if (state.winner || state.turn !== AI) return;
    const action = chooseAiAction(state);
    if (!action) return;
    state = applyAction(state, action);
    playTone(action.type === 'capture' ? 220 : 320, 0.09, 'triangle', 0.12);
    render();
    if (!state.winner && state.turn === AI) {
      scheduleAiTurn();
    }
  }, 340);
}

function handleNodeClick(idx) {
  if (state.winner || state.turn !== PLAYER) return;

  if (state.pendingCapture) {
    const capturable = getCapturableNodes(state.board, AI);
    if (!capturable.includes(idx)) return;
    state = applyAction(state, { type: 'capture', target: idx });
    selectedNode = null;
    playTone(580, 0.12, 'triangle', 0.14);
    render();
    scheduleAiTurn();
    return;
  }

  const phase = getPlayerPhase(state, PLAYER);
  if (phase === 'placing') {
    if (state.board[idx] !== 0) return;
    undoStack.push(cloneState(state));
    state = applyAction(state, { type: 'place', to: idx });
    playTone(state.pendingCapture ? 520 : 400, 0.09, 'sine', 0.12);
    render();
    if (!state.pendingCapture) scheduleAiTurn();
    return;
  }

  // Moving or flying
  if (state.board[idx] === PLAYER) {
    const dests = getLegalDestinations(state, idx);
    if (dests.length > 0) {
      selectedNode = selectedNode === idx ? null : idx;
      playTone(350, 0.05, 'sine', 0.08);
      render();
    }
    return;
  }

  if (selectedNode !== null && state.board[idx] === 0) {
    const dests = getLegalDestinations(state, selectedNode);
    if (!dests.includes(idx)) return;
    undoStack.push(cloneState(state));
    state = applyAction(state, { type: 'move', from: selectedNode, to: idx });
    selectedNode = null;
    playTone(state.pendingCapture ? 520 : 420, 0.09, 'sine', 0.12);
    render();
    if (!state.pendingCapture) scheduleAiTurn();
  }
}

function render() {
  const p1On = countPieces(state.board, PLAYER);
  const p2On = countPieces(state.board, AI);
  const p1Phase = getPlayerPhase(state, PLAYER);

  hudP1.textContent = `${state.toPlace[PLAYER]} left · ${p1On} on`;
  hudP2.textContent = `${state.toPlace[AI]} left · ${p2On} on`;
  hudPhase.textContent =
    p1Phase === 'placing' ? 'Place' : p1Phase === 'flying' ? 'Fly (3!)' : 'Move';
  btnUndo.disabled = undoStack.length === 0 || state.turn !== PLAYER;

  statusBar.className = 'status-bar';
  if (state.winner) {
    if (state.winner === PLAYER) {
      statusBar.textContent = `You Win! ${state.winReason}`;
      endTitle.textContent = 'You Win!';
    } else if (state.winner === AI) {
      statusBar.textContent = `AI Wins! ${state.winReason}`;
      endTitle.textContent = 'AI Wins';
    } else {
      statusBar.textContent = `Draw! ${state.winReason}`;
      endTitle.textContent = 'Match Draw';
    }
    endDesc.textContent = state.winReason;
    endOverlay.hidden = false;
  } else if (state.turn === AI) {
    statusBar.textContent = state.pendingCapture
      ? 'AI formed a mill and is capturing…'
      : 'AI is thinking…';
  } else if (state.pendingCapture) {
    statusBar.classList.add('capture');
    statusBar.textContent = 'Mill formed! Tap a glowing red AI piece to capture it.';
  } else if (p1Phase === 'placing') {
    statusBar.textContent = 'Your turn — tap any glowing intersection to place a gold piece.';
  } else if (selectedNode !== null) {
    statusBar.textContent =
      p1Phase === 'flying'
        ? 'Flying active — tap any glowing empty spot to jump there.'
        : 'Tap a glowing adjacent spot to move your piece.';
  } else {
    statusBar.textContent =
      p1Phase === 'flying'
        ? 'Your turn (Flying) — select any gold piece to fly.'
        : 'Your turn — select a gold piece to slide.';
  }

  // Compute highlights for player's legal actions
  const legalTargets = new Set();
  const capturable = new Set();
  const movableOwn = new Set();

  if (!state.winner && state.turn === PLAYER) {
    if (state.pendingCapture) {
      for (const n of getCapturableNodes(state.board, AI)) capturable.add(n);
    } else if (p1Phase === 'placing') {
      for (let i = 0; i < 24; i++) if (state.board[i] === 0) legalTargets.add(i);
    } else {
      for (let i = 0; i < 24; i++) {
        if (state.board[i] === PLAYER && getLegalDestinations(state, i).length > 0) {
          movableOwn.add(i);
        }
      }
      if (selectedNode !== null) {
        for (const d of getLegalDestinations(state, selectedNode)) legalTargets.add(d);
      }
    }
  }

  // Rebuild SVG cleanly
  svg.innerHTML = '';

  // Board lines
  for (const [a, b] of EDGES) {
    const pa = nodePos(a);
    const pb = nodePos(b);
    svg.appendChild(
      svgEl('line', {
        x1: pa.x,
        y1: pa.y,
        x2: pb.x,
        y2: pb.y,
        stroke: '#7c6853',
        'stroke-width': 4,
        'stroke-linecap': 'round',
      })
    );
  }

  // Nodes and pieces
  for (let i = 0; i < 24; i++) {
    const pos = nodePos(i);
    const occ = state.board[i];
    const isTarget = legalTargets.has(i);
    const isCap = capturable.has(i);
    const isSelected = selectedNode === i;
    const isLast =
      state.lastAction &&
      (state.lastAction.to === i || state.lastAction.target === i);

    // Base intersection dot
    svg.appendChild(
      svgEl('circle', {
        cx: pos.x,
        cy: pos.y,
        r: 7,
        fill: '#5c4b3b',
      })
    );

    // Legal destination highlight ring
    if (isTarget) {
      svg.appendChild(
        svgEl('circle', {
          cx: pos.x,
          cy: pos.y,
          r: 13,
          fill: 'rgba(52, 211, 153, 0.25)',
          stroke: '#34d399',
          'stroke-width': 2.5,
        })
      );
    }

    // Last action subtle ring
    if (isLast) {
      svg.appendChild(
        svgEl('circle', {
          cx: pos.x,
          cy: pos.y,
          r: 20,
          fill: 'none',
          stroke: 'rgba(255,255,255,0.28)',
          'stroke-width': 2,
          'stroke-dasharray': '4 3',
        })
      );
    }

    // Piece disc
    if (occ !== 0) {
      const fill = occ === PLAYER ? '#f5b942' : '#4f9ef8';
      const stroke = isSelected
        ? '#ffffff'
        : isCap
        ? '#f87171'
        : movableOwn.has(i) && selectedNode === null
        ? '#fef08a'
        : '#1a140e';
      const strokeW = isSelected || isCap ? 4 : 2.5;

      svg.appendChild(
        svgEl('circle', {
          cx: pos.x,
          cy: pos.y,
          r: 15.5,
          fill,
          stroke,
          'stroke-width': strokeW,
        })
      );
      svg.appendChild(
        svgEl('circle', {
          cx: pos.x - 4,
          cy: pos.y - 4,
          r: 4,
          fill: 'rgba(255,255,255,0.35)',
        })
      );
    }

    // Generous invisible touch hit circle
    const hit = svgEl('circle', {
      cx: pos.x,
      cy: pos.y,
      r: 22,
      fill: 'transparent',
      class: 'node-hit',
    });
    hit.addEventListener('click', () => handleNodeClick(i));
    svg.appendChild(hit);
  }
}

btnUndo.addEventListener('click', () => {
  if (undoStack.length === 0 || state.turn !== PLAYER) return;
  state = undoStack.pop();
  selectedNode = null;
  endOverlay.hidden = true;
  render();
});

btnRestart.addEventListener('click', resetGame);
btnPlayAgain.addEventListener('click', resetGame);
btnMute.addEventListener('click', () => {
  muted = !muted;
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(muted));
});

resetGame();
