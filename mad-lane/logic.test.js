import test from 'node:test';
import assert from 'node:assert/strict';
import { VIEW_H, TRACKS, sampleTerrain, createTrackState, stepTrack } from './logic.js';

function assertFiniteState(state) {
  const { car, track } = state;
  assert.ok(Number.isFinite(car.x), `car.x must be finite, got ${car.x}`);
  assert.ok(Number.isFinite(car.y), `car.y must be finite, got ${car.y}`);
  assert.ok(Number.isFinite(car.angle), `car.angle must be finite, got ${car.angle}`);
  assert.ok(Number.isFinite(car.vx), `car.vx must be finite, got ${car.vx}`);
  assert.ok(Number.isFinite(car.vy), `car.vy must be finite, got ${car.vy}`);
  assert.ok(Number.isFinite(state.cameraX), `cameraX must be finite, got ${state.cameraX}`);
  assert.ok(Number.isFinite(car.x / track.finishX), 'progress ratio must be finite');
}

test('has at least 5 handcrafted obstacle-lane tracks', () => {
  assert.ok(TRACKS.length >= 5);
  for (const t of TRACKS) {
    assert.ok(t.finishX > 1000);
    assert.ok(t.points.length >= 6);
  }
});

test('sampleTerrain detects gaps with finite canyon floor and interpolates hills', () => {
  const gapTrack = TRACKS[1];
  const inGap = sampleTerrain(gapTrack, 720);
  assert.equal(inGap.inGap, true);
  assert.ok(Number.isFinite(inGap.y), `expected finite y inside gap, got ${inGap.y}`);
  assert.ok(Number.isFinite(inGap.slope), `expected finite slope inside gap, got ${inGap.slope}`);
  assert.ok(inGap.y > VIEW_H, 'gap floor should lie below the viewport');

  const flat = sampleTerrain(TRACKS[0], 100);
  assert.equal(flat.inGap, false);
  assert.equal(flat.y, 275);

  const ramp = sampleTerrain(gapTrack, 440);
  assert.equal(ramp.inGap, false);
  assert.equal(ramp.y, 245);
  assert.ok(Number.isFinite(ramp.slope));
});

test('driving forward with gas advances car and finishes Warmup Hills cleanly', () => {
  const s = createTrackState(0);
  for (let i = 0; i < 600; i++) {
    stepTrack(s, { gas: true, brake: false }, 1 / 60);
    assertFiniteState(s);
    if (s.status !== 'playing') break;
  }
  assert.equal(s.status, 'finished');
  assert.ok(s.car.x >= TRACKS[0].finishX);
});

test('Bridge Gap stays numerically finite, launches airborne over the gap, and can be cleared with gas', () => {
  const s = createTrackState(1);
  const [gapStart, gapEnd] = s.track.gaps[0];
  let sawAirborneOverGap = false;
  let clearedFirstGap = false;

  for (let i = 0; i < 400; i++) {
    stepTrack(s, { gas: true, brake: false }, 1 / 60);
    assertFiniteState(s);
    const sample = sampleTerrain(s.track, s.car.x);
    assert.ok(Number.isFinite(sample.y));
    assert.ok(Number.isFinite(sample.slope));

    if (s.car.x > gapStart && s.car.x < gapEnd && !s.car.grounded) {
      sawAirborneOverGap = true;
    }
    if (s.car.x > gapEnd && s.status === 'playing') {
      clearedFirstGap = true;
    }
    if (s.status !== 'playing') break;
  }

  assert.ok(sawAirborneOverGap, 'car should be airborne (not grounded) while crossing the gap');
  assert.ok(clearedFirstGap, 'a full-gas ramp launch should clear the first gap and continue');
  assert.ok(['playing', 'finished', 'crashed'].includes(s.status));
  assert.equal(s.status, 'finished');
});

test('falling short into Bridge Gap crashes cleanly in the canyon and resets to a playable state', () => {
  const s = createTrackState(1);
  const [gapStart] = s.track.gaps[0];

  for (let i = 0; i < 600; i++) {
    // Creep off the ramp at low speed so the buggy falls into the canyon
    const wantGas = s.car.x < gapStart + 5 && s.car.vx < 110;
    stepTrack(s, { gas: wantGas, brake: false }, 1 / 60);
    assertFiniteState(s);
    if (s.status !== 'playing') break;
  }

  assert.equal(s.status, 'crashed');
  assert.match(s.crashReason, /canyon/i);

  // Retry after canyon crash produces a finite, playable start
  const retry = createTrackState(1);
  assert.equal(retry.status, 'playing');
  assertFiniteState(retry);
});

test('Double Chasm and Chaos Canyon stay finite across their first gaps with gas held', () => {
  for (const trackIndex of [4, 5]) {
    const s = createTrackState(trackIndex);
    const [gapStart, gapEnd] = s.track.gaps[0];
    let enteredGap = false;
    let maxX = s.car.x;

    for (let i = 0; i < 360; i++) {
      stepTrack(s, { gas: true, brake: false }, 1 / 60);
      assertFiniteState(s);
      const sample = sampleTerrain(s.track, s.car.x);
      assert.ok(Number.isFinite(sample.y), `sample y finite on track ${trackIndex}`);
      assert.ok(Number.isFinite(sample.slope), `sample slope finite on track ${trackIndex}`);

      if (s.car.x > gapStart && s.car.x < gapEnd) {
        enteredGap = true;
      }
      maxX = Math.max(maxX, s.car.x);
      if (s.status !== 'playing') break;
    }

    assert.ok(enteredGap, `expected car to reach first gap on track ${trackIndex}`);
    assert.ok(maxX > gapEnd, `expected car with gas held to clear first gap on track ${trackIndex}`);
    assert.ok(['playing', 'finished', 'crashed'].includes(s.status));
  }
});

test('flipping the buggy triggers a crash state', () => {
  const s = createTrackState(0);
  s.car.angle = Math.PI; // upside down
  for (let i = 0; i < 20; i++) {
    stepTrack(s, { gas: false, brake: false }, 1 / 60);
    assertFiniteState(s);
    if (s.status === 'crashed') break;
  }
  assert.equal(s.status, 'crashed');
  assert.match(s.crashReason, /Flipped/i);
});
