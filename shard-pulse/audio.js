// v2 Procedural Web Audio API synthesizer for SHARD PULSE
// - Zero continuous background hum/drone or harsh sawtooth screech
// - DynamicsCompressorNode master bus + strict MAX_VOICES concurrency cap
// - Gentle ascending pentatonic scale for break combos & shard pickups

const PENTATONIC_HZ = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66,// D6
  1318.51,// E6
  1567.98,// G6
  1760.0, // A6
];

const MAX_VOICES = 10;

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.activeVoices = 0;

    // Per-category rate limiting (ms-level cooldowns in AudioContext seconds)
    this.lastTimes = {
      tick: 0,
      hit: 0,
      break: 0,
      shard: 0,
      arc: 0,
    };
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-16, this.ctx.currentTime);
      comp.knee.setValueAtTime(18, this.ctx.currentTime);
      comp.ratio.setValueAtTime(6, this.ctx.currentTime);
      comp.attack.setValueAtTime(0.004, this.ctx.currentTime);
      comp.release.setValueAtTime(0.12, this.ctx.currentTime);

      const masterGain = this.ctx.createGain();
      masterGain.gain.setValueAtTime(0.68, this.ctx.currentTime);
      comp.connect(masterGain);
      masterGain.connect(this.ctx.destination);
      this.master = comp;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = !!muted;
  }

  _ready() {
    return !this.muted && this.ctx && this.master && this.ctx.state === 'running';
  }

  _throttle(key, minGapSec) {
    const now = this.ctx.currentTime;
    if (now - this.lastTimes[key] < minGapSec) return false;
    this.lastTimes[key] = now;
    return true;
  }

  _playTone({ type = 'sine', freqStart, freqEnd, gainPeak, duration, delay = 0 }) {
    if (!this._ready() || this.activeVoices >= MAX_VOICES) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration * 0.92);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(this.master);

    this.activeVoices++;
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {}
    };
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  playPulseTick(overdrive = false) {
    if (!this._ready() || !this._throttle('tick', 0.08)) return;
    const base = overdrive ? 235 : 185;
    this._playTone({
      type: 'sine',
      freqStart: base,
      freqEnd: base * 0.58,
      gainPeak: 0.035,
      duration: 0.055,
    });
  }

  playHit(isCrit = false) {
    if (!this._ready() || !this._throttle('hit', isCrit ? 0.045 : 0.06)) return;
    const base = isCrit ? 430 : 280 + Math.random() * 45;
    this._playTone({
      type: isCrit ? 'triangle' : 'sine',
      freqStart: base,
      freqEnd: isCrit ? 220 : 155,
      gainPeak: isCrit ? 0.1 : 0.036,
      duration: isCrit ? 0.1 : 0.05,
    });
  }

  playBreak(combo = 0, type = 'cube') {
    if (!this._ready()) return;
    if (type !== 'prism' && !this._throttle('break', 0.045)) return;

    const idx = Math.min(PENTATONIC_HZ.length - 1, combo % PENTATONIC_HZ.length);
    const mult = type === 'mini' ? 1.2 : type === 'hex' ? 0.78 : 1.0;
    const freq = PENTATONIC_HZ[idx] * mult;

    this._playTone({
      type: 'triangle',
      freqStart: freq,
      freqEnd: freq * 1.12,
      gainPeak: type === 'prism' ? 0.13 : 0.08,
      duration: type === 'prism' ? 0.28 : 0.12,
    });

    if (type === 'prism') {
      [1, 1.25, 1.5, 2].forEach((m, i) => {
        this._playTone({
          type: 'sine',
          freqStart: 783.99 * m,
          freqEnd: 783.99 * m * 1.04,
          gainPeak: 0.08,
          duration: 0.22,
          delay: i * 0.045,
        });
      });
    }
  }

  playArc() {
    // Soft bell-like high-harmonic ping (zero harsh sawtooth/static noise!)
    if (!this._ready() || !this._throttle('arc', 0.09)) return;
    this._playTone({
      type: 'triangle',
      freqStart: 980,
      freqEnd: 540,
      gainPeak: 0.048,
      duration: 0.08,
    });
  }

  playShardCollect(combo = 0) {
    if (!this._ready() || !this._throttle('shard', 0.065)) return;
    const idx = Math.min(PENTATONIC_HZ.length - 1, (combo + 3) % PENTATONIC_HZ.length);
    const freq = PENTATONIC_HZ[idx] * 1.25;
    this._playTone({
      type: 'sine',
      freqStart: freq,
      freqEnd: freq * 1.18,
      gainPeak: 0.032,
      duration: 0.055,
    });
  }

  playOverdrive() {
    if (!this._ready()) return;
    [392, 523.25, 659.25, 783.99].forEach((freq, i) => {
      this._playTone({
        type: 'triangle',
        freqStart: freq,
        freqEnd: freq * 1.03,
        gainPeak: 0.075,
        duration: 0.24,
        delay: i * 0.04,
      });
    });
  }

  playUpgrade(level = 1) {
    if (!this._ready()) return;
    const root = 440 * Math.pow(1.06, Math.min(level, 8));
    [1, 1.25, 1.5].forEach((m, i) => {
      this._playTone({
        type: 'triangle',
        freqStart: root * m,
        freqEnd: root * m * 1.02,
        gainPeak: 0.085,
        duration: 0.2,
        delay: i * 0.04,
      });
    });
  }

  playRoundEnd() {
    if (!this._ready()) return;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      this._playTone({
        type: 'sine',
        freqStart: freq,
        freqEnd: freq,
        gainPeak: 0.065,
        duration: 0.24,
        delay: i * 0.055,
      });
    });
  }
}
