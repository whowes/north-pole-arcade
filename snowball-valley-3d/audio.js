/**
 * Web Audio synthesizer for Snowball Valley 3D:
 * Crisp snow crunches, throw whooshes, juicy snowball splats,
 * cheerful elf hit chimes, gentle winter wind, and wave-clear bells.
 */
class SnowballAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.enabled = true;
    this.windStarted = false;
    this.windGain = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.78;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(1.4);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (!this.windStarted && this.noiseBuffer) {
      this.startWind();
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

  startWind() {
    if (!this.ctx || !this.noiseBuffer || this.windStarted) return;
    this.windStarted = true;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 420;
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.value = this.enabled ? 0.045 : 0;
    this.windGain = gain;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(this.enabled ? 0.045 : 0, this.ctx.currentTime, 0.1);
    }
    return this.enabled;
  }

  playThrow(power = 0.5) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(520 + power * 360, t);
    bp.frequency.exponentialRampToValueAtTime(1600 + power * 700, t + 0.09);
    bp.Q.value = 1.4;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.24 + power * 0.12, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + 0.15);
  }

  playSnowSplat(vol = 0.25) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(1400, t);
    lp.frequency.exponentialRampToValueAtTime(260, t + 0.13);

    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);

    src.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + 0.15);
  }

  playElfHit(ko = false) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.playSnowSplat(0.32);

    const t = ctx.currentTime;
    // Cheerful little bell-chime hit confirm
    const freqs = ko ? [659.25, 880, 1174.66] : [587.33, 880];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t + i * 0.045);
      g.gain.setValueAtTime(0.0001, t + i * 0.045);
      g.gain.linearRampToValueAtTime(0.16, t + i * 0.045 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.045 + 0.22);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t + i * 0.045);
      osc.stop(t + i * 0.045 + 0.24);
    });

    // Cute surprised elf "eek/oof!"
    const eek = ctx.createOscillator();
    const eg = ctx.createGain();
    eek.type = "sine";
    eek.frequency.setValueAtTime(ko ? 720 : 560, t);
    eek.frequency.exponentialRampToValueAtTime(ko ? 320 : 410, t + 0.12);
    eg.gain.setValueAtTime(0.12, t);
    eg.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    eek.connect(eg);
    eg.connect(this.master);
    eek.start(t);
    eek.stop(t + 0.14);
  }

  playPlayerHit() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.playSnowSplat(0.42);
    const t = ctx.currentTime;
    const thud = ctx.createOscillator();
    const g = ctx.createGain();
    thud.type = "sine";
    thud.frequency.setValueAtTime(140, t);
    thud.frequency.exponentialRampToValueAtTime(52, t + 0.2);
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    thud.connect(g);
    g.connect(this.master);
    thud.start(t);
    thud.stop(t + 0.24);
  }

  playFootstep() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(950 + Math.random() * 350, t);
    bp.Q.value = 2.0;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.08, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + 0.085);
  }

  playWaveClear() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t + i * 0.1);
      g.gain.setValueAtTime(0.0001, t + i * 0.1);
      g.gain.linearRampToValueAtTime(0.2, t + i * 0.1 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.1 + 0.4);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t + i * 0.1);
      osc.stop(t + i * 0.1 + 0.42);
    });
  }
}
