import {
  QUESTIONS,
  ROUND_LENGTH,
  createQuizState,
  submitAnswer,
  nextQuestion,
  tickBlitz,
  getRankBadge,
} from './logic.js';

const modeRoundBtn = document.getElementById('mode-round');
const modeBlitzBtn = document.getElementById('mode-blitz');
const hudProgressLabel = document.getElementById('hud-progress-label');
const hudProgress = document.getElementById('hud-progress');
const hudScore = document.getElementById('hud-score');
const hudStreak = document.getElementById('hud-streak');
const clueTag = document.getElementById('clue-tag');
const progressDots = document.getElementById('progress-dots');
const promptText = document.getElementById('prompt-text');
const choicesGrid = document.getElementById('choices-grid');
const feedbackBox = document.getElementById('feedback-box');
const feedbackHead = document.getElementById('feedback-head');
const feedbackNote = document.getElementById('feedback-note');
const btnNext = document.getElementById('btn-next');
const questionView = document.getElementById('question-view');
const summaryView = document.getElementById('summary-view');
const rankBadge = document.getElementById('rank-badge');
const summaryTitle = document.getElementById('summary-title');
const summaryDesc = document.getElementById('summary-desc');
const btnPlayAgain = document.getElementById('btn-play-again');
const btnMute = document.getElementById('btn-mute');

let audioCtx = null;
let muted = false;

function playTone(freq, dur, type = 'triangle', vol = 0.11) {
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

const seenIds = new Set();
let roundOutcomes = [];
let state = createQuizState('round', seenIds);
let blitzInterval = null;

function startRound(mode = state.mode) {
  if (blitzInterval) {
    clearInterval(blitzInterval);
    blitzInterval = null;
  }
  if (seenIds.size >= QUESTIONS.length - 4) {
    seenIds.clear();
  }
  state = createQuizState(mode, seenIds);
  roundOutcomes = [];
  modeRoundBtn.classList.toggle('active', mode === 'round');
  modeBlitzBtn.classList.toggle('active', mode === 'blitz');

  if (mode === 'blitz') {
    let lastTick = performance.now();
    blitzInterval = setInterval(() => {
      const now = performance.now();
      const dt = (now - lastTick) / 1000;
      lastTick = now;
      state = tickBlitz(state, dt);
      updateHud();
      if (state.finished) {
        clearInterval(blitzInterval);
        blitzInterval = null;
        render();
      }
    }, 100);
  }

  render();
}

function updateHud() {
  if (state.mode === 'round') {
    hudProgressLabel.textContent = 'Question';
    hudProgress.textContent = `${Math.min(state.index + 1, ROUND_LENGTH)} / ${ROUND_LENGTH}`;
  } else {
    hudProgressLabel.textContent = 'Time Left';
    hudProgress.textContent = `${Math.ceil(state.timeLeft)}s`;
  }
  hudScore.textContent = String(state.score);
  hudStreak.textContent = `${state.streak} 🔥`;
}

function handleChoice(idx) {
  if (state.finished || state.lastSelection !== null) return;
  const q = state.deck[state.index];
  seenIds.add(q.id);
  state = submitAnswer(state, idx);
  roundOutcomes.push(state.lastSelection.isCorrect);

  if (state.lastSelection.isCorrect) {
    playTone(540, 0.09, 'triangle', 0.13);
    setTimeout(() => playTone(720, 0.11, 'triangle', 0.11), 65);
  } else {
    playTone(170, 0.16, 'sawtooth', 0.1);
  }
  render();
}

function handleNext() {
  if (state.finished || state.lastSelection === null) return;
  state = nextQuestion(state);
  render();
}

function render() {
  updateHud();

  if (state.finished) {
    questionView.hidden = true;
    summaryView.hidden = false;
    rankBadge.textContent = getRankBadge(state);
    summaryTitle.textContent = state.mode === 'blitz' ? 'Time’s Up!' : 'Round Complete!';
    const acc = state.answered > 0 ? Math.round((state.correct / state.answered) * 100) : 0;
    summaryDesc.textContent = `Score: ${state.score} · Correct: ${state.correct}/${state.answered} (${acc}%) · Best streak: ${state.bestStreak}.`;
    return;
  }

  questionView.hidden = false;
  summaryView.hidden = true;

  const q = state.deck[state.index];
  clueTag.textContent = q.tag;
  promptText.textContent = q.prompt;

  // Progress dots in round mode
  progressDots.innerHTML = '';
  if (state.mode === 'round') {
    for (let i = 0; i < ROUND_LENGTH; i++) {
      const dot = document.createElement('span');
      dot.className = 'dot';
      if (i < roundOutcomes.length) {
        dot.classList.add(roundOutcomes[i] ? 'ok' : 'bad');
      } else if (i === state.index) {
        dot.classList.add('current');
      }
      progressDots.appendChild(dot);
    }
  }

  // Choice buttons
  choicesGrid.innerHTML = '';
  const answered = state.lastSelection !== null;
  q.choices.forEach((label, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'choice-btn';
    btn.disabled = answered;
    if (answered) {
      if (idx === q.answerIndex) btn.classList.add('correct');
      else if (idx === state.lastSelection.choiceIndex) btn.classList.add('wrong');
    }
    btn.innerHTML = `<span class="choice-num">${idx + 1}</span><span>${label}</span>`;
    btn.addEventListener('click', () => handleChoice(idx));
    choicesGrid.appendChild(btn);
  });

  if (answered) {
    feedbackBox.hidden = false;
    if (state.lastSelection.isCorrect) {
      feedbackHead.className = 'feedback-head ok';
      feedbackHead.textContent = `Spot On! +${state.lastSelection.earned} pts`;
    } else {
      feedbackHead.className = 'feedback-head bad';
      feedbackHead.textContent = `Not quite — Answer: ${q.choices[q.answerIndex]}`;
    }
    feedbackNote.textContent = q.note;
    const isLastRoundQ = state.mode === 'round' && state.index + 1 >= ROUND_LENGTH;
    btnNext.textContent = isLastRoundQ ? 'See Results (Enter)' : 'Next Clue (Enter)';
  } else {
    feedbackBox.hidden = true;
  }
}

modeRoundBtn.addEventListener('click', () => startRound('round'));
modeBlitzBtn.addEventListener('click', () => startRound('blitz'));
btnNext.addEventListener('click', handleNext);
btnPlayAgain.addEventListener('click', () => startRound(state.mode));
btnMute.addEventListener('click', () => {
  muted = !muted;
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(muted));
});

window.addEventListener('keydown', (e) => {
  if (state.finished) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      startRound(state.mode);
    }
    return;
  }
  if (state.lastSelection === null) {
    if (['1', '2', '3', '4'].includes(e.key)) {
      handleChoice(Number(e.key) - 1);
    }
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    handleNext();
  }
});

startRound('round');
