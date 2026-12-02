import {
  ABSORB_RATIO,
  createArenaState,
  getLeaderboard,
  massToRadius,
  stepArena,
} from './logic.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const hudRank = document.getElementById('hud-rank');
const hudMass = document.getElementById('hud-mass');
const hudKos = document.getElementById('hud-kos');
const hudTime = document.getElementById('hud-time');
const endOverlay = document.getElementById('end-overlay');
const endTitle = document.getElementById('end-title');
const endDesc = document.getElementById('end-desc');
const endStandings = document.getElementById('end-standings');

const btnPlayAgain = document.getElementById('btn-play-again');
const btnFire = document.getElementById('btn-fire');
const btnMouse = document.getElementById('btn-mouse');
const btnRestart = document.getElementById('btn-restart');
const btnMute = document.getElementById('btn-mute');
const stickPad = document.getElementById('stick-pad');
const stickKnob = document.getElementById('stick-knob');

let state = createArenaState();
let muted = false;
let mouseSteer = false;
let audioCtx = null;

const keys = new Set();
const stick = { active: false, pointerId: null, x: 0, y: 0 };
const pointer = { inside: false, canvasX: canvas.width / 2, canvasY: canvas.height / 2, down: false };
let fireQueued = false;
let prevScore = 0;
let prevKos = 0;
let prevStatus = 'playing';

function beep(freq, dur = 0.08, type = 'sine', gainVal = 0.05) {
  if (muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch {
    // Ignore blocked audio contexts before gesture
  }
}

function restart() {
  state = createArenaState();
  prevScore = 0;
  prevKos = 0;
  prevStatus = 'playing';
  fireQueued = false;
  endOverlay.hidden = true;
  updateHud();
}

function updateHud() {
  const player = state.entities[0];
  const board = getLeaderboard(state);
  const aliveCount = state.entities.filter((e) => e.alive).length;
  const myEntry = board.find((b) => b.isPlayer);

  hudRank.textContent = `#${myEntry ? myEntry.rank : 8} / ${Math.max(1, aliveCount)}`;
  hudMass.textContent = `${Math.round(player.mass)}`;
  hudKos.textContent = `${player.kos}`;
  hudTime.textContent = `${Math.ceil(state.timeLeft)}s`;

  if (state.status !== 'playing' && prevStatus === 'playing') {
    if (state.status === 'won') {
      endTitle.textContent = 'Arena Champion!';
      endDesc.textContent = `Top mass ${Math.round(player.mass)} · ${player.kos} KOs · Score ${Math.round(player.score)}`;
      beep(660, 0.24, 'triangle', 0.07);
    } else if (state.status === 'eliminated') {
      endTitle.textContent = `Absorbed by ${state.eliminatedBy}!`;
      endDesc.textContent = `Survived ${Math.round(state.elapsed)}s · ${player.kos} KOs · Score ${Math.round(player.score)}`;
      beep(170, 0.24, 'sawtooth', 0.07);
    } else {
      endTitle.textContent = `${state.winnerName} Wins!`;
      endDesc.textContent = `You finished #${myEntry?.rank ?? 8} · Mass ${Math.round(player.mass)} · ${player.kos} KOs`;
      beep(320, 0.2, 'sine', 0.06);
    }

    endStandings.innerHTML = '';
    for (const row of board.slice(0, 5)) {
      const li = document.createElement('li');
      if (row.isPlayer) li.className = 'me';
      const statusMark = row.alive ? '' : ' (KO)';
      li.innerHTML = `<span>#${row.rank} ${row.name}${statusMark}</span><span>Mass ${row.mass} · ${row.kos} KO</span>`;
      endStandings.appendChild(li);
    }
    endOverlay.hidden = false;
  }
  prevStatus = state.status;
}

function getCamera() {
  const player = state.entities[0];
  const camX = Math.max(0, Math.min(state.width - canvas.width, player.x - canvas.width / 2));
  const camY = Math.max(0, Math.min(state.height - canvas.height, player.y - canvas.height / 2));
  return { camX, camY };
}

function readInput() {
  let moveX = 0;
  let moveY = 0;

  if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) moveY -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) moveY += 1;

  if (stick.active) {
    moveX = stick.x;
    moveY = stick.y;
  } else if (mouseSteer && pointer.inside && moveX === 0 && moveY === 0) {
    const { camX, camY } = getCamera();
    const player = state.entities[0];
    const dx = camX + pointer.canvasX - player.x;
    const dy = camY + pointer.canvasY - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 14) {
      moveX = dx / d;
      moveY = dy / d;
    }
  }

  let aimX;
  let aimY;
  if (pointer.inside) {
    const { camX, camY } = getCamera();
    const player = state.entities[0];
    aimX = camX + pointer.canvasX - player.x;
    aimY = camY + pointer.canvasY - player.y;
  }

  const fire = fireQueued || pointer.down || keys.has('Space');
  fireQueued = false;
  return { moveX, moveY, aimX, aimY, fire };
}

function draw() {
  const { camX, camY } = getCamera();
  const player = state.entities[0];

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#070b15';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(-camX, -camY);

  // Arena grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1;
  const step = 60;
  const startX = Math.floor(camX / step) * step;
  const startY = Math.floor(camY / step) * step;
  ctx.beginPath();
  for (let x = startX; x <= camX + canvas.width; x += step) {
    ctx.moveTo(x, Math.max(0, camY));
    ctx.lineTo(x, Math.min(state.height, camY + canvas.height));
  }
  for (let y = startY; y <= camY + canvas.height; y += step) {
    ctx.moveTo(Math.max(0, camX), y);
    ctx.lineTo(Math.min(state.width, camX + canvas.width), y);
  }
  ctx.stroke();

  // Arena boundary
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, state.width - 4, state.height - 4);

  // Pips
  for (const pip of state.pips) {
    if (pip.x < camX - 20 || pip.x > camX + canvas.width + 20 || pip.y < camY - 20 || pip.y > camY + canvas.height + 20) {
      continue;
    }
    ctx.fillStyle = pip.color;
    ctx.beginPath();
    ctx.arc(pip.x, pip.y, pip.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bursts
  for (const burst of state.bursts) {
    const progress = 1 - burst.life / burst.maxLife;
    ctx.strokeStyle = burst.color;
    ctx.globalAlpha = Math.max(0, 1 - progress);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(burst.x, burst.y, burst.radius * (0.4 + progress * 0.9), 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Bolts
  for (const bolt of state.bolts) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bolt.x, bolt.y, bolt.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = bolt.color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // Contenders (draw smaller first so bigger overlaps cleanly)
  const ordered = state.entities.filter((e) => e.alive).sort((a, b) => a.mass - b.mass);
  for (const ent of ordered) {
    const r = massToRadius(ent.mass);

    // Threat / prey ring cue relative to player
    if (!ent.isPlayer && player.alive) {
      if (ent.mass >= player.mass * ABSORB_RATIO) {
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.7)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(ent.x, ent.y, r + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (player.mass >= ent.mass * ABSORB_RATIO) {
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ent.x, ent.y, r + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Main orb
    ctx.fillStyle = ent.hitFlash > 0 ? '#ffffff' : ent.color;
    ctx.beginPath();
    ctx.arc(ent.x, ent.y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = ent.isPlayer ? '#e0f2fe' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = ent.isPlayer ? 3 : 2;
    ctx.stroke();

    // Aim pip indicator
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ent.x + ent.aimX * (r * 0.65), ent.y + ent.aimY * (r * 0.65), 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Name + mass label
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ent.name, ent.x, ent.y - 2);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillText(`${Math.round(ent.mass)}`, ent.x, ent.y + 10);
  }

  ctx.restore();

  // Compact top-right live leaderboard
  const board = getLeaderboard(state).slice(0, 4);
  ctx.fillStyle = 'rgba(10, 15, 30, 0.76)';
  ctx.fillRect(canvas.width - 142, 10, 132, 16 + board.length * 16);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(canvas.width - 142, 10, 132, 16 + board.length * 16);

  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#93a3c8';
  ctx.fillText('TOP MASS', canvas.width - 134, 22);
  board.forEach((row, idx) => {
    const y = 36 + idx * 16;
    ctx.fillStyle = row.isPlayer ? '#38bdf8' : '#e2e8f0';
    ctx.fillText(`#${row.rank} ${row.name}`, canvas.width - 134, y);
    ctx.textAlign = 'right';
    ctx.fillText(`${row.mass}`, canvas.width - 18, y);
    ctx.textAlign = 'left';
  });

  // Mini-map (bottom-left)
  const mw = 96;
  const mh = 68;
  const mx = 10;
  const my = canvas.height - mh - 10;
  ctx.fillStyle = 'rgba(10, 15, 30, 0.76)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.strokeRect(mx, my, mw, mh);

  for (const ent of state.entities) {
    if (!ent.alive) continue;
    const rx = mx + (ent.x / state.width) * mw;
    const ry = my + (ent.y / state.height) * mh;
    ctx.fillStyle = ent.isPlayer ? '#ffffff' : ent.color;
    ctx.beginPath();
    ctx.arc(rx, ry, ent.isPlayer ? 3.2 : 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Feed (top-left)
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  state.feed.forEach((item, idx) => {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
    ctx.fillText(item.text, 12, 22 + idx * 16);
  });
}

// Keyboard listeners
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  keys.add(e.code);
  if (e.code === 'KeyR') restart();
  if (e.code === 'Space' && state.status !== 'playing') restart();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

// Canvas pointer listeners
function updateCanvasPointer(e) {
  const rect = canvas.getBoundingClientRect();
  pointer.canvasX = ((e.clientX - rect.left) / rect.width) * canvas.width;
  pointer.canvasY = ((e.clientY - rect.top) / rect.height) * canvas.height;
  pointer.inside = true;
}

canvas.addEventListener('pointermove', updateCanvasPointer);
canvas.addEventListener('pointerdown', (e) => {
  updateCanvasPointer(e);
  pointer.down = true;
  fireQueued = true;
});
window.addEventListener('pointerup', () => {
  pointer.down = false;
});
canvas.addEventListener('pointerleave', () => {
  pointer.inside = false;
  pointer.down = false;
});

// Virtual joystick
function updateStick(clientX, clientY) {
  const rect = stickPad.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.36;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  stick.x = dx / maxR;
  stick.y = dy / maxR;
  stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
}

stickPad.addEventListener('pointerdown', (e) => {
  stick.active = true;
  stick.pointerId = e.pointerId;
  stickPad.setPointerCapture(e.pointerId);
  updateStick(e.clientX, e.clientY);
});
stickPad.addEventListener('pointermove', (e) => {
  if (!stick.active || e.pointerId !== stick.pointerId) return;
  updateStick(e.clientX, e.clientY);
});
function resetStick(e) {
  if (stick.pointerId !== null && e.pointerId !== stick.pointerId) return;
  stick.active = false;
  stick.pointerId = null;
  stick.x = 0;
  stick.y = 0;
  stickKnob.style.transform = 'translate(0px, 0px)';
}
stickPad.addEventListener('pointerup', resetStick);
stickPad.addEventListener('pointercancel', resetStick);

btnFire.addEventListener('click', () => {
  fireQueued = true;
  beep(520, 0.06, 'square', 0.04);
});
btnMouse.addEventListener('click', () => {
  mouseSteer = !mouseSteer;
  btnMouse.textContent = `Mouse Steer: ${mouseSteer ? 'ON' : 'OFF'}`;
  btnMouse.classList.toggle('toggle-on', mouseSteer);
});
btnRestart.addEventListener('click', restart);
btnPlayAgain.addEventListener('click', restart);
btnMute.addEventListener('click', () => {
  muted = !muted;
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(muted));
});

let lastTs = performance.now();
function loop(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;

  const input = readInput();
  const prevBolts = state.bolts.length;
  stepArena(state, dt, input);

  const player = state.entities[0];
  if (state.bolts.length > prevBolts && input.fire) {
    beep(540, 0.05, 'square', 0.03);
  }
  if (player.kos > prevKos) {
    beep(740, 0.14, 'triangle', 0.06);
    prevKos = player.kos;
  } else if (player.score > prevScore) {
    beep(420, 0.04, 'sine', 0.025);
    prevScore = player.score;
  }

  updateHud();
  draw();
  requestAnimationFrame(loop);
}

updateHud();
draw();
requestAnimationFrame(loop);
