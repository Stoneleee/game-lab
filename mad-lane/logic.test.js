import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, sampleTerrain, createTrackState, stepTrack } from './logic.js';

test('has at least 5 handcrafted obstacle-lane tracks', () => {
  assert.ok(TRACKS.length >= 5);
  for (const t of TRACKS) {
    assert.ok(t.finishX > 1000);
    assert.ok(t.points.length >= 6);
  }
});

test('sampleTerrain detects gaps and interpolates hills', () => {
  const gapTrack = TRACKS[1];
  const inGap = sampleTerrain(gapTrack, 720);
  assert.equal(inGap.inGap, true);
  assert.equal(inGap.y, Infinity);

  const flat = sampleTerrain(TRACKS[0], 100);
  assert.equal(flat.inGap, false);
  assert.equal(flat.y, 275);
});

test('driving forward with gas advances car and finishes Warmup Hills cleanly', () => {
  const s = createTrackState(0);
  for (let i = 0; i < 600; i++) {
    stepTrack(s, { gas: true, brake: false }, 1 / 60);
    if (s.status !== 'playing') break;
  }
  assert.equal(s.status, 'finished');
  assert.ok(s.car.x >= TRACKS[0].finishX);
});

test('flipping the buggy triggers a crash state', () => {
  const s = createTrackState(0);
  s.car.angle = Math.PI; // upside down
  for (let i = 0; i < 20; i++) {
    stepTrack(s, { gas: false, brake: false }, 1 / 60);
    if (s.status === 'crashed') break;
  }
  assert.equal(s.status, 'crashed');
  assert.match(s.crashReason, /Flipped/i);
});
