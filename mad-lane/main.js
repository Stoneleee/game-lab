import {
  VIEW_W,
  VIEW_H,
  WHEEL_BASE,
  WHEEL_RADIUS,
  TRACKS,
  sampleTerrain,
  createTrackState,
  stepTrack
} from './logic.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const hudTrack = document.getElementById('hud-track');
const hudProgress = document.getElementById('hud-progress');
const hudTime = document.getElementById('hud-time');
const trackSubtitle = document.getElementById('track-subtitle');
const overlay = document.getElementById('result-overlay');
const resTitle = document.getElementById('res-title');
const resDesc = document.getElementById('res-desc');
const btnRetry = document.getElementById('btn-retry');
const btnNext = document.getElementById('btn-next');
const btnPrev = document.getElementById('btn-prev');
const btnRestart = document.getElementById('btn-restart');
const btnSkip = document.getElementById('btn-skip');
const btnMute = document.getElementById('btn-mute');

const keys = { gas: false, brake: false };
const touch = { gas: false, brake: false };

let state = createTrackState(0);
let prevStatus = state.status;
let muted = false;
let audioCtx = null;
let lastNow = performance.now();

function beep(freq, dur = 0.1, type = 'sawtooth', vol = 0.06) {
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

function loadTrack(idx) {
  state = createTrackState(idx);
  prevStatus = 'playing';
  overlay.hidden = true;
  syncHud();
}

function syncHud() {
  hudTrack.textContent = `${state.trackIndex + 1} / ${TRACKS.length}`;
  trackSubtitle.textContent = `Track ${state.track.id} · ${state.track.name}`;
  const pct = Math.max(0, Math.min(100, Math.round((state.car.x / state.track.finishX) * 100)));
  hudProgress.textContent = `${pct}%`;
  hudTime.textContent = `${state.elapsed.toFixed(1)}s`;
  btnPrev.disabled = state.trackIndex === 0;
  btnSkip.disabled = state.trackIndex === TRACKS.length - 1;
}

window.addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key)) e.preventDefault();
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.gas = true;
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.brake = true;
  if (e.key === 'r' || e.key === 'R') loadTrack(state.trackIndex);
  if ((e.key === ' ' || e.key === 'Enter') && state.status !== 'playing') {
    if (state.status === 'finished') {
      loadTrack(state.trackIndex < TRACKS.length - 1 ? state.trackIndex + 1 : 0);
    } else {
      loadTrack(state.trackIndex);
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.gas = false;
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.brake = false;
});

function bindPedal(id, field) {
  const el = document.getElementById(id);
  const down = (e) => { e.preventDefault(); touch[field] = true; el.classList.add('pressed'); };
  const up = (e) => { e.preventDefault(); touch[field] = false; el.classList.remove('pressed'); };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', up);
}

bindPedal('pedal-gas', 'gas');
bindPedal('pedal-brake', 'brake');

btnRetry.onclick = () => loadTrack(state.trackIndex);
btnRestart.onclick = () => loadTrack(state.trackIndex);
btnPrev.onclick = () => { if (state.trackIndex > 0) loadTrack(state.trackIndex - 1); };
btnSkip.onclick = () => { if (state.trackIndex < TRACKS.length - 1) loadTrack(state.trackIndex + 1); };
btnNext.onclick = () => {
  const nextIdx = state.trackIndex < TRACKS.length - 1 ? state.trackIndex + 1 : 0;
  loadTrack(nextIdx);
};
btnMute.onclick = () => {
  muted = !muted;
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(muted));
};

function drawTerrain(camX) {
  const step = 12;
  const startX = Math.floor(camX / step) * step;
  const endX = startX + VIEW_W + step * 2;

  ctx.fillStyle = '#3c3123';
  ctx.strokeStyle = '#d9913b';
  ctx.lineWidth = 4;

  let drawing = false;
  for (let wx = startX; wx <= endX; wx += step) {
    const sample = sampleTerrain(state.track, wx);
    const sx = wx - camX;
    if (sample.inGap) {
      if (drawing) {
        ctx.lineTo(sx - step, VIEW_H + 40);
        ctx.closePath();
        ctx.fill();
        drawing = false;
      }
      continue;
    }
    if (!drawing) {
      ctx.beginPath();
      ctx.moveTo(sx, VIEW_H + 40);
      ctx.lineTo(sx, sample.y);
      drawing = true;
    } else {
      ctx.lineTo(sx, sample.y);
    }
  }
  if (drawing) {
    ctx.lineTo(endX - camX, VIEW_H + 40);
    ctx.closePath();
    ctx.fill();
  }

  // Top orange crust line
  let strokeOpen = false;
  ctx.beginPath();
  for (let wx = startX; wx <= endX; wx += step) {
    const sample = sampleTerrain(state.track, wx);
    const sx = wx - camX;
    if (sample.inGap) {
      strokeOpen = false;
      continue;
    }
    if (!strokeOpen) {
      ctx.moveTo(sx, sample.y);
      strokeOpen = true;
    } else {
      ctx.lineTo(sx, sample.y);
    }
  }
  ctx.stroke();

  // Danger gap markers
  for (const [g0, g1] of state.track.gaps) {
    const mid = (g0 + g1) / 2 - camX;
    if (mid > -60 && mid < VIEW_W + 60) {
      ctx.fillStyle = 'rgba(255, 92, 92, 0.7)';
      ctx.font = '800 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('▼ GAP ▼', mid, VIEW_H - 18);
    }
  }
}

function drawBuggy(car, camX) {
  ctx.save();
  ctx.translate(car.x - camX, car.y);
  ctx.rotate(car.angle);

  // Chassis body
  ctx.fillStyle = state.status === 'crashed' ? '#ff5c5c' : '#f59e0b';
  ctx.beginPath();
  ctx.roundRect(-30, -10, 60, 20, 6);
  ctx.fill();

  // Roll cage & driver helmet
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-16, -10);
  ctx.lineTo(-6, -24);
  ctx.lineTo(14, -22);
  ctx.lineTo(22, -10);
  ctx.stroke();

  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(2, -16, 6, 0, Math.PI * 2);
  ctx.fill();

  // Headlight
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(26, -6, 5, 6);

  // Wheels
  for (const wx of [-WHEEL_BASE / 2, WHEEL_BASE / 2]) {
    ctx.save();
    ctx.translate(wx, 12);
    ctx.rotate(car.wheelSpin);
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(0, 0, WHEEL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a1a1aa';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, WHEEL_RADIUS - 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-7, 0); ctx.lineTo(7, 0);
    ctx.moveTo(0, -7); ctx.lineTo(0, 7);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function render(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;

  stepTrack(state, { gas: keys.gas || touch.gas, brake: keys.brake || touch.brake }, dt);

  if (state.status !== prevStatus) {
    if (state.status === 'crashed') {
      beep(140, 0.22, 'sawtooth', 0.08);
      resTitle.textContent = 'Wrecked!';
      resDesc.textContent = state.crashReason;
      btnNext.hidden = true;
      overlay.hidden = false;
    } else if (state.status === 'finished') {
      beep(523, 0.12, 'triangle', 0.08);
      setTimeout(() => beep(784, 0.18, 'triangle', 0.09), 95);
      const isLast = state.trackIndex === TRACKS.length - 1;
      resTitle.textContent = isLast ? 'All 6 Tracks Cleared!' : 'Track Cleared!';
      resDesc.textContent = `Finished ${state.track.name} in ${state.elapsed.toFixed(1)}s.`;
      btnNext.hidden = false;
      btnNext.textContent = isLast ? 'Play Again' : 'Next Track';
      overlay.hidden = false;
    }
    prevStatus = state.status;
  }

  syncHud();

  // Sky
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#1e1b24');
  grad.addColorStop(0.65, '#3b2920');
  grad.addColorStop(1, '#241b16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Distant mesas parallax
  ctx.fillStyle = 'rgba(255, 196, 130, 0.07)';
  for (let i = 0; i < 6; i++) {
    const mx = ((i * 210 - state.cameraX * 0.2) % (VIEW_W + 220) + VIEW_W + 220) % (VIEW_W + 220) - 110;
    ctx.beginPath();
    ctx.moveTo(mx, VIEW_H);
    ctx.lineTo(mx + 35, 160 + (i % 3) * 28);
    ctx.lineTo(mx + 130, 160 + (i % 3) * 28);
    ctx.lineTo(mx + 170, VIEW_H);
    ctx.fill();
  }

  drawTerrain(state.cameraX);

  // Finish arch
  const finX = state.track.finishX - state.cameraX;
  if (finX > -40 && finX < VIEW_W + 40) {
    const fg = sampleTerrain(state.track, state.track.finishX);
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(finX - 3, fg.y - 96, 6, 96);
    ctx.fillStyle = '#38e29d';
    ctx.fillRect(finX + 3, fg.y - 94, 48, 24);
    ctx.fillStyle = '#0d1a14';
    ctx.font = '900 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FINISH', finX + 27, fg.y - 78);
  }

  // Crates
  for (const c of state.crates) {
    const cx = c.x - state.cameraX;
    if (cx < -40 || cx > VIEW_W + 40) continue;
    ctx.save();
    ctx.translate(cx, c.y);
    ctx.rotate(c.angle);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.strokeStyle = '#fcd34d';
    ctx.lineWidth = 2;
    ctx.strokeRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }

  // Boulders
  for (const b of state.boulders) {
    const bx = b.x - state.cameraX;
    if (bx < -50 || bx > VIEW_W + 50) continue;
    ctx.save();
    ctx.translate(bx, b.y);
    ctx.rotate(b.rot);
    ctx.fillStyle = '#78716c';
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d6d3d1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-b.r * 0.5, -b.r * 0.2);
    ctx.lineTo(b.r * 0.4, b.r * 0.35);
    ctx.stroke();
    ctx.restore();
  }

  // Buggy
  drawBuggy(state.car, state.cameraX);

  // Particles
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life * 1.6);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x - state.cameraX, pt.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  requestAnimationFrame(render);
}

loadTrack(0);
requestAnimationFrame(render);
