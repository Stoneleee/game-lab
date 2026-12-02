import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QUESTIONS,
  ROUND_LENGTH,
  drawDeck,
  createQuizState,
  submitAnswer,
  nextQuestion,
  tickBlitz,
  getRankBadge,
} from './logic.js';

test('question bank has >= 20 unique original items with 4 choices and valid answers', () => {
  assert.ok(QUESTIONS.length >= 20, `expected >= 20 questions, got ${QUESTIONS.length}`);
  const ids = new Set();
  for (const q of QUESTIONS) {
    assert.ok(!ids.has(q.id), `duplicate question id ${q.id}`);
    ids.add(q.id);
    assert.ok(q.prompt.length > 10);
    assert.equal(q.choices.length, 4);
    assert.ok(q.answerIndex >= 0 && q.answerIndex < 4);
    assert.ok(q.note.length > 10);
  }
});

test('drawDeck prioritizes unseen questions before repeating seen ones', () => {
  const seen = new Set(QUESTIONS.slice(0, 16).map((q) => q.id));
  const deck = drawDeck(ROUND_LENGTH, seen, () => 0.4);
  assert.equal(deck.length, ROUND_LENGTH);
  for (const q of deck) {
    assert.equal(seen.has(q.id), false);
  }
});

test('submitAnswer awards base + streak bonus and resets streak on wrong answer', () => {
  let st = createQuizState('round', new Set(), () => 0.2);
  const q0 = st.deck[0];
  st = submitAnswer(st, q0.answerIndex);
  assert.equal(st.score, 100);
  assert.equal(st.streak, 1);

  st = nextQuestion(st);
  const q1 = st.deck[1];
  st = submitAnswer(st, q1.answerIndex);
  assert.equal(st.score, 225); // 100 + 125
  assert.equal(st.streak, 2);

  st = nextQuestion(st);
  const q2 = st.deck[2];
  const wrongIdx = (q2.answerIndex + 1) % 4;
  st = submitAnswer(st, wrongIdx);
  assert.equal(st.score, 225);
  assert.equal(st.streak, 0);
  assert.equal(st.bestStreak, 2);
});

test('8-question round finishes after 8th question and 60s blitz finishes on timeout', () => {
  let roundSt = createQuizState('round', new Set(), () => 0.1);
  for (let i = 0; i < ROUND_LENGTH; i++) {
    roundSt = submitAnswer(roundSt, roundSt.deck[roundSt.index].answerIndex);
    roundSt = nextQuestion(roundSt);
  }
  assert.equal(roundSt.finished, true);
  assert.equal(roundSt.correct, ROUND_LENGTH);
  assert.equal(getRankBadge(roundSt), 'Grand Cartographer');

  let blitzSt = createQuizState('blitz', new Set(), () => 0.1);
  blitzSt = tickBlitz(blitzSt, 59);
  assert.equal(blitzSt.finished, false);
  blitzSt = tickBlitz(blitzSt, 2);
  assert.equal(blitzSt.finished, true);
  assert.equal(blitzSt.timeLeft, 0);
});
