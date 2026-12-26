/**
 * Web Audio synthesizer for crisp sleigh / jingle bell sounds
 * and an optional soft "Jingle Bells" background chime loop.
 */
class JingleAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.sfxEnabled = true;
    this.musicEnabled = false;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.72;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(0.18);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  createNoiseBuffer(durationSec) {
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /**
   * Synthesizes a single metallic sleigh bell shake using
   * inharmonic partials plus a crisp high-passed noise rattle.
   */
  playSleighBell({ time = null, pitch = 1.0, volume = 0.22, duration = 0.28 } = {}) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const start = time !== null ? time : ctx.currentTime;
    const baseFreq = 1650 * pitch;
    const partials = [
      { ratio: 1.0, amp: 0.42 },
      { ratio: 1.49, amp: 0.31 },
      { ratio: 2.08, amp: 0.24 },
      { ratio: 2.74, amp: 0.16 },
      { ratio: 3.61, amp: 0.1 }
    ];

    const envGain = ctx.createGain();
    envGain.gain.setValueAtTime(0.0001, start);
    envGain.gain.linearRampToValueAtTime(volume, start + 0.008);
    envGain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    envGain.connect(this.masterGain);

    for (const p of partials) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(baseFreq * p.ratio, start);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * p.ratio * 0.992, start + duration);

      const pGain = ctx.createGain();
      pGain.gain.value = p.amp;
      osc.connect(pGain);
      pGain.connect(envGain);

      osc.start(start);
      osc.stop(start + duration + 0.02);
    }

    // Crisp metallic jingle rattle (filtered white noise burst)
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(6800 * pitch, start);
      filter.Q.setValueAtTime(2.6, start);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, start);
      nGain.gain.linearRampToValueAtTime(volume * 0.9, start + 0.01);
      nGain.gain.exponentialRampToValueAtTime(0.0001, start + Math.min(duration, 0.14));

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.masterGain);

      noise.start(start);
      noise.stop(start + Math.min(duration, 0.16));
    }
  }

  /**
   * Bright chime note for the melody and bonus bells.
   */
  playChime(freq, { time = null, volume = 0.13, duration = 0.34, bypassSfx = false } = {}) {
    if (!bypassSfx && !this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const start = time !== null ? time : ctx.currentTime;
    const osc = ctx.createOscillator();
    const over = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, start);

    over.type = "sine";
    over.frequency.setValueAtTime(freq * 2, start);

    const overGain = ctx.createGain();
    overGain.gain.value = 0.32;

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    over.connect(overGain);
    overGain.connect(gain);
    gain.connect(this.masterGain);

    osc.start(start);
    over.start(start);
    osc.stop(start + duration + 0.02);
    over.stop(start + duration + 0.02);
  }

  /**
   * Played when collecting a normal gift / candy cane / gingerbread.
   */
  playEat(comboIndex = 0) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const pitchLift = 1 + Math.min(comboIndex % 8, 7) * 0.055;
    this.playSleighBell({ time: t, pitch: pitchLift, volume: 0.22, duration: 0.24 });
    this.playSleighBell({ time: t + 0.065, pitch: pitchLift * 1.12, volume: 0.16, duration: 0.28 });
    this.playChime(587.33 * pitchLift, { time: t + 0.01, volume: 0.09, duration: 0.22 });
  }

  /**
   * Played when grabbing a shimmering Golden Bell bonus pickup.
   */
  playBonus() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const notes = [659.25, 783.99, 987.77, 1318.51]; // E5 G5 B5 E6 sparkle
    notes.forEach((freq, i) => {
      this.playChime(freq, { time: t + i * 0.055, volume: 0.13, duration: 0.42 });
    });
    this.playSleighBell({ time: t, pitch: 1.05, volume: 0.24, duration: 0.34 });
    this.playSleighBell({ time: t + 0.09, pitch: 1.25, volume: 0.22, duration: 0.36 });
    this.playSleighBell({ time: t + 0.18, pitch: 1.4, volume: 0.18, duration: 0.38 });
  }

  /**
   * Quick festive "Jingle Bells" opening flourish when a run starts.
   */
  playStart() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const e5 = 659.25;
    this.playSleighBell({ time: t, pitch: 1.0, volume: 0.18, duration: 0.22 });
    this.playChime(e5, { time: t, volume: 0.1, duration: 0.18 });
    this.playSleighBell({ time: t + 0.14, pitch: 1.05, volume: 0.18, duration: 0.22 });
    this.playChime(e5, { time: t + 0.14, volume: 0.1, duration: 0.18 });
    this.playSleighBell({ time: t + 0.28, pitch: 1.18, volume: 0.24, duration: 0.38 });
    this.playChime(e5 * 1.189, { time: t + 0.28, volume: 0.12, duration: 0.34 });
  }

  /**
   * Gentle descending sleigh bell chime on game over.
   */
  playGameOver() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const notes = [523.25, 440, 392, 329.63]; // C5 A4 G4 E4
    notes.forEach((freq, i) => {
      this.playChime(freq, { time: t + i * 0.11, volume: 0.12, duration: 0.42 });
    });
    this.playSleighBell({ time: t + 0.22, pitch: 0.85, volume: 0.14, duration: 0.4 });
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    if (this.sfxEnabled) {
      this.playSleighBell({ pitch: 1.15, volume: 0.18, duration: 0.24 });
    }
    return this.sfxEnabled;
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    if (this.musicEnabled) {
      this.ensureContext();
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
    }
    return this.musicEnabled;
  }

  startMusicLoop() {
    if (this.musicTimer) return;
    // "Jingle Bells" chorus in C major (freq in Hz, 0 = rest)
    const melody = [
      659.25, 659.25, 659.25, 0,
      659.25, 659.25, 659.25, 0,
      659.25, 783.99, 523.25, 587.33,
      659.25, 0, 0, 0,
      698.46, 698.46, 698.46, 698.46,
      698.46, 659.25, 659.25, 659.25,
      659.25, 587.33, 587.33, 659.25,
      587.33, 0, 783.99, 0
    ];

    this.musicTimer = setInterval(() => {
      if (!this.musicEnabled) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== "running") return;

      const idx = this.musicStep % melody.length;
      const freq = melody[idx];
      if (freq > 0) {
        this.playChime(freq, { volume: 0.055, duration: 0.28, bypassSfx: true });
      }
      // Soft sleigh bell beat on quarter-note accents
      if (idx % 4 === 0 && this.sfxEnabled) {
        this.playSleighBell({ pitch: 1.32, volume: 0.04, duration: 0.14 });
      }
      this.musicStep += 1;
    }, 240);
  }

  stopMusicLoop() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
