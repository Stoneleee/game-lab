// Procedural Web Audio API synthesizer for SHARD PULSE
// Pentatonic scale ascending combo audio with crisp neon synth textures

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

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastTickTime = 0;
    this.lastHitTime = 0;
    this.lastShardTime = 0;
    this.lastArcTime = 0;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = !!muted;
  }

  _ready() {
    return !this.muted && this.ctx && this.ctx.state === 'running';
  }

  playPulseTick(overdrive = false) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastTickTime < 0.06) return;
    this.lastTickTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const base = overdrive ? 240 : 185;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.55, now + 0.055);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.06);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  playHit(isCrit = false) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    if (!isCrit && now - this.lastHitTime < 0.035) return;
    this.lastHitTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isCrit ? 'triangle' : 'sine';
    const f = isCrit ? 420 : 280 + Math.random() * 60;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(isCrit ? 190 : 140, now + (isCrit ? 0.11 : 0.05));
    gain.gain.setValueAtTime(isCrit ? 0.11 : 0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isCrit ? 0.12 : 0.055));
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + (isCrit ? 0.13 : 0.06));
  }

  playBreak(combo = 0, type = 'cube') {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const idx = Math.min(PENTATONIC_HZ.length - 1, combo % PENTATONIC_HZ.length);
    const freq = PENTATONIC_HZ[idx] * (type === 'mini' ? 1.25 : type === 'hex' ? 0.75 : 1.0);

    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + 0.09);
    osc2.frequency.setValueAtTime(freq * 1.5, now);
    osc2.frequency.exponentialRampToValueAtTime(freq * 2.0, now + 0.1);

    gain.gain.setValueAtTime(type === 'prism' ? 0.16 : 0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (type === 'prism' ? 0.35 : 0.13));

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + (type === 'prism' ? 0.36 : 0.14));
    osc2.stop(now + (type === 'prism' ? 0.36 : 0.14));

    if (type === 'prism') {
      // Golden arpeggio sparkle
      [1, 1.25, 1.5, 2].forEach((mult, i) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        const t = now + i * 0.05;
        o.frequency.setValueAtTime(783.99 * mult, t);
        g.gain.setValueAtTime(0.09, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        o.connect(g);
        g.connect(this.ctx.destination);
        o.start(t);
        o.stop(t + 0.26);
      });
    }
  }

  playArc() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastArcTime < 0.07) return;
    this.lastArcTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1250, now);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.09);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playShardCollect() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastShardTime < 0.045) return;
    this.lastShardTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const base = 1100 + Math.random() * 260;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.32, now + 0.045);
    gain.gain.setValueAtTime(0.032, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  playOverdrive() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.035;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.29);
    });
  }

  playUpgrade(level = 1) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const root = 440 * Math.pow(1.06, Math.min(level, 8));
    [1, 1.25, 1.5].forEach((m, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.04;
      osc.frequency.setValueAtTime(root * m, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  playRoundEnd() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.06;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }
}
