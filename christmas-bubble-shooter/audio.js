/**
 * Web Audio synthesizer for crisp, satisfying bubble pops
 * plus festive power-up effects (Bomb, Ice Row, Rainbow Star).
 */
class BubbleAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.enabled = true;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.8;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(0.18);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  createNoiseBuffer(durationSec) {
    const length = Math.floor(this.ctx.sampleRate * durationSec);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.playPop(2, 0.25);
    }
    return this.enabled;
  }

  /**
   * Satisfying bubble pop: quick upward liquid-snap oscillator
   * layered with a tiny resonant air-burst click.
   */
  playPop(comboIndex = 0, volume = 0.34, delaySec = 0) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const start = ctx.currentTime + delaySec;
    // Major pentatonic lift for joyful cascading pops
    const ratios = [1.0, 1.122, 1.26, 1.498, 1.682, 2.0, 2.245, 2.52];
    const pitch = ratios[Math.min(comboIndex, ratios.length - 1)];

    // Core bubble snap (fast upward chirp then tiny hollow fade)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    const startFreq = 260 * pitch;
    const peakFreq = 920 * pitch;
    osc.frequency.setValueAtTime(startFreq, start);
    osc.frequency.exponentialRampToValueAtTime(peakFreq, start + 0.036);
    osc.frequency.exponentialRampToValueAtTime(420 * pitch, start + 0.095);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(start);
    osc.stop(start + 0.12);

    // Crisp micro-burst of air for the realistic "puh-POP!" edge
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1900 * pitch, start);
      filter.Q.setValueAtTime(1.8, start);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, start);
      nGain.gain.linearRampToValueAtTime(volume * 0.42, start + 0.004);
      nGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.045);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.master);

      noise.start(start);
      noise.stop(start + 0.055);
    }
  }

  /**
   * Soft pneumatic whoosh when launching an ornament.
   */
  playShoot() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(490, t + 0.08);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  /**
   * Light glass clink when bouncing off a wall.
   */
  playBounce() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1180, t);
    osc.frequency.exponentialRampToValueAtTime(840, t + 0.045);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.08, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  /**
   * Subtle ornament tap when sticking without matching.
   */
  playStick() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(210, t + 0.055);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.12, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  /**
   * Power-up: Gift Bomb blast + staggered pops.
   */
  playBomb() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    // Deep festive thump
    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(150, t);
    sub.frequency.exponentialRampToValueAtTime(42, t + 0.28);
    sGain.gain.setValueAtTime(0.0001, t);
    sGain.gain.linearRampToValueAtTime(0.38, t + 0.015);
    sGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    sub.connect(sGain);
    sGain.connect(this.master);
    sub.start(t);
    sub.stop(t + 0.36);

    // Crackle burst
    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(2400, t);
      lp.frequency.exponentialRampToValueAtTime(360, t + 0.18);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.28, t);
      nGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      n.connect(lp);
      lp.connect(nGain);
      nGain.connect(this.master);
      n.start(t);
      n.stop(t + 0.19);
    }

    for (let i = 0; i < 4; i++) {
      this.playPop(i + 1, 0.22, 0.04 + i * 0.045);
    }
  }

  /**
   * Power-up: Frost Row shimmering crystalline sweep.
   */
  playIce() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const notes = [1046.5, 1318.5, 1567.98, 2093.0, 2637.0];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t + i * 0.035);
      g.gain.setValueAtTime(0.0001, t + i * 0.035);
      g.gain.linearRampToValueAtTime(0.11, t + i * 0.035 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.035 + 0.24);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t + i * 0.035);
      osc.stop(t + i * 0.035 + 0.26);
    });

    for (let i = 0; i < 5; i++) {
      this.playPop(i, 0.18, i * 0.04);
    }
  }

  /**
   * Power-up: Rainbow Starlight sparkling cascade.
   */
  playRainbow() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t + i * 0.045);
      g.gain.setValueAtTime(0.0001, t + i * 0.045);
      g.gain.linearRampToValueAtTime(0.12, t + i * 0.045 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.045 + 0.34);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t + i * 0.045);
      osc.stop(t + i * 0.045 + 0.36);
    });

    for (let i = 0; i < 6; i++) {
      this.playPop(i, 0.2, 0.05 + i * 0.045);
    }
  }

  /**
   * Festive victory fanfare when clearing a level.
   */
  playLevelClear() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t + i * 0.11);
      g.gain.setValueAtTime(0.0001, t + i * 0.11);
      g.gain.linearRampToValueAtTime(0.15, t + i * 0.11 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.11 + 0.45);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t + i * 0.11);
      osc.stop(t + i * 0.11 + 0.47);
    });
  }

  playGameOver() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const notes = [440, 392, 329.63, 261.63];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t + i * 0.12);
      g.gain.setValueAtTime(0.0001, t + i * 0.12);
      g.gain.linearRampToValueAtTime(0.12, t + i * 0.12 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.12 + 0.4);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t + i * 0.12);
      osc.stop(t + i * 0.12 + 0.42);
    });
  }
}
