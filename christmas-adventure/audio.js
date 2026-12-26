/**
 * Web Audio engine for Gingerbread Dash:
 * - Background Christmas music playlist (Jingle Bells, Deck the Halls, We Wish You a Merry Christmas)
 * - Star Wars-style blaster pew for robot lightning bolts
 * - Deep growling Yeti roar
 * - Festive pickup chimes, jump, hurt, and gingerbread-house victory fanfare
 */
class AdventureAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.noiseBuffer = null;

    this.musicEnabled = true;
    this.sfxEnabled = true;
    this.musicTimer = null;
    this.songIndex = 0;
    this.step = 0;

    // Frequencies helper
    const N = {
      _: 0,
      C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
      C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, B5: 987.77,
      C6: 1046.5
    };

    this.songs = [
      {
        name: "Jingle Bells",
        tempoMs: 215,
        notes: [
          N.E5, N.E5, N.E5, N._, N.E5, N.E5, N.E5, N._,
          N.E5, N.G5, N.C5, N.D5, N.E5, N._, N._, N._,
          N.F5, N.F5, N.F5, N.F5, N.F5, N.E5, N.E5, N.E5,
          N.E5, N.D5, N.D5, N.E5, N.D5, N._, N.G5, N._,
          N.E5, N.E5, N.E5, N._, N.E5, N.E5, N.E5, N._,
          N.E5, N.G5, N.C5, N.D5, N.E5, N._, N._, N._,
          N.F5, N.F5, N.F5, N.F5, N.F5, N.E5, N.E5, N.E5,
          N.G5, N.G5, N.F5, N.D5, N.C5, N._, N._, N._
        ],
        bass: [
          N.C4, N._, N.G4, N._, N.C4, N._, N.G4, N._,
          N.C4, N._, N.G4, N._, N.C4, N._, N.G4, N._,
          N.F4, N._, N.C4, N._, N.C4, N._, N.G4, N._,
          N.D4, N._, N.G4, N._, N.G4, N._, N._, N._
        ]
      },
      {
        name: "Deck the Halls",
        tempoMs: 225,
        notes: [
          N.G5, N.F5, N.E5, N.D5, N.C5, N.D5, N.E5, N.C5,
          N.D5, N.E5, N.F5, N.D5, N.E5, N.D5, N.C5, N.B4, N.C5, N._,
          N.G5, N.F5, N.E5, N.D5, N.C5, N.D5, N.E5, N.C5,
          N.D5, N.E5, N.F5, N.D5, N.E5, N.D5, N.C5, N.B4, N.C5, N._,
          N.D5, N.E5, N.F5, N.D5, N.E5, N.F5, N.G5, N.D5,
          N.E5, N.F5, N.G5, N.A5, N.B5, N.C6, N.B5, N.A5, N.G5, N._
        ],
        bass: [
          N.C4, N._, N.G4, N._, N.C4, N._, N.G4, N._,
          N.F4, N._, N.G4, N._, N.C4, N._, N.G4, N._
        ]
      },
      {
        name: "We Wish You a Merry Christmas",
        tempoMs: 235,
        notes: [
          N.G4, N.C5, N.C5, N.D5, N.C5, N.B4, N.A4, N.A4,
          N.A4, N.D5, N.D5, N.E5, N.D5, N.C5, N.B4, N.G4,
          N.G4, N.E5, N.E5, N.F5, N.E5, N.D5, N.C5, N.A4,
          N.G4, N.G4, N.A4, N.D5, N.B4, N.C5, N._, N._
        ],
        bass: [
          N.C4, N._, N.F4, N._, N.D4, N._, N.G4, N._,
          N.E4, N._, N.A4, N._, N.F4, N._, N.G4, N.C4
        ]
      }
    ];
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.78;
      this.master.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.24;
      this.musicGain.connect(this.master);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.master);

      this.noiseBuffer = this.createNoiseBuffer(0.75);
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

  getCurrentSongName() {
    return this.songs[this.songIndex % this.songs.length].name;
  }

  setSong(index) {
    this.songIndex = index % this.songs.length;
    this.step = 0;
    if (this.musicTimer) {
      this.stopMusic();
      this.startMusic();
    }
    return this.getCurrentSongName();
  }

  startMusic() {
    if (!this.musicEnabled || this.musicTimer) return;
    this.ensureContext();
    const song = this.songs[this.songIndex % this.songs.length];

    this.musicTimer = setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== "running") return;
      const t = this.ctx.currentTime;
      const melFreq = song.notes[this.step % song.notes.length];
      const bassFreq = song.bass[this.step % song.bass.length];

      if (melFreq > 0) {
        this.playMusicBoxNote(melFreq, t, 0.26, 0.36);
      }
      if (bassFreq > 0) {
        this.playMusicBoxNote(bassFreq, t, 0.14, 0.42, "sine");
      }
      // Gentle sleigh bell pulse on beat
      if (this.step % 4 === 0) {
        this.playSoftBellTick(t);
      }
      this.step += 1;
    }, song.tempoMs);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    if (this.musicEnabled) {
      this.startMusic();
    } else {
      this.stopMusic();
    }
    return this.musicEnabled;
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    if (this.sfxEnabled) this.playPickup(1);
    return this.sfxEnabled;
  }

  playMusicBoxNote(freq, start, vol = 0.22, dur = 0.32, type = "triangle") {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(vol, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  playSoftBellTick(start) {
    if (!this.noiseBuffer) return;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(7600, start);
    bp.Q.setValueAtTime(3.2, start);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(0.09, start + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.08);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.musicGain);
    n.start(start);
    n.stop(start + 0.09);
  }

  /**
   * Classic Star Wars-style blaster "PEW!" for robot lightning shots.
   * Layered high-to-low pitch sweep + subtle metallic FM rasp + laser transient.
   */
  playBlaster() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;

    // Primary laser sweep (very fast drop from ~2600 Hz down to ~140 Hz)
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(2450, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.055);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.24);

    // Metallic ring modulator-style secondary oscillator
    const osc2 = ctx.createOscillator();
    osc2.type = "square";
    osc2.frequency.setValueAtTime(1680, t);
    osc2.frequency.exponentialRampToValueAtTime(95, t + 0.22);

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(2200, t);
    filter.frequency.exponentialRampToValueAtTime(520, t + 0.22);
    filter.Q.setValueAtTime(2.4, t);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);

    const g2 = ctx.createGain();
    g2.gain.value = 0.35;

    osc.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);

    osc.start(t);
    osc2.start(t);
    osc.stop(t + 0.26);
    osc2.stop(t + 0.26);

    // Crisp electric zap transient at the very start
    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(3200, t);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.18, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      n.connect(hp);
      hp.connect(ng);
      ng.connect(this.sfxGain);
      n.start(t);
      n.stop(t + 0.05);
    }
  }

  /**
   * Deep, dramatic Yeti roar!
   * Dual detuned low growling oscillators with vibrato + swept breathy formant noise.
   */
  playYetiRoar() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const dur = 0.68;

    // Growl oscillators
    const growl1 = ctx.createOscillator();
    const growl2 = ctx.createOscillator();
    growl1.type = "sawtooth";
    growl2.type = "sawtooth";

    growl1.frequency.setValueAtTime(118, t);
    growl1.frequency.linearRampToValueAtTime(165, t + 0.14);
    growl1.frequency.exponentialRampToValueAtTime(72, t + dur);

    growl2.frequency.setValueAtTime(89, t);
    growl2.frequency.linearRampToValueAtTime(124, t + 0.15);
    growl2.frequency.exponentialRampToValueAtTime(54, t + dur);

    // Roar LFO wobble for shaggy vocal texture
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(22, t);
    lfoGain.gain.setValueAtTime(12, t);
    lfo.connect(lfoGain);
    lfoGain.connect(growl1.frequency);
    lfoGain.connect(growl2.frequency);

    const vocalFilter = ctx.createBiquadFilter();
    vocalFilter.type = "lowpass";
    vocalFilter.frequency.setValueAtTime(520, t);
    vocalFilter.frequency.linearRampToValueAtTime(1150, t + 0.16);
    vocalFilter.frequency.exponentialRampToValueAtTime(280, t + dur);
    vocalFilter.Q.setValueAtTime(3.0, t);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.08);
    g.gain.setValueAtTime(0.28, t + 0.34);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    growl1.connect(vocalFilter);
    growl2.connect(vocalFilter);
    vocalFilter.connect(g);
    g.connect(this.sfxGain);

    growl1.start(t);
    growl2.start(t);
    lfo.start(t);
    growl1.stop(t + dur + 0.02);
    growl2.stop(t + dur + 0.02);
    lfo.stop(t + dur + 0.02);

    // Breathy roar noise rush
    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(640, t);
      bp.frequency.linearRampToValueAtTime(1200, t + 0.16);
      bp.frequency.exponentialRampToValueAtTime(340, t + dur);
      bp.Q.setValueAtTime(1.5, t);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(0.26, t + 0.1);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxGain);
      n.start(t);
      n.stop(t + dur + 0.02);
    }
  }

  playJump() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(540, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  playPickup(isPresent = false) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const notes = isPresent ? [659.25, 783.99, 1046.5] : [783.99, 1046.5];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t + i * 0.055);
      g.gain.setValueAtTime(0.0001, t + i * 0.055);
      g.gain.linearRampToValueAtTime(0.18, t + i * 0.055 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.055 + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.24);
    });
  }

  playHurt() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(85, t + 0.24);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  playLevelComplete() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
    const times = [0, 0.1, 0.2, 0.3, 0.44, 0.56];
    fanfare.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t + times[i]);
      g.gain.setValueAtTime(0.0001, t + times[i]);
      g.gain.linearRampToValueAtTime(0.2, t + times[i] + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + times[i] + 0.38);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + times[i]);
      osc.stop(t + times[i] + 0.4);
    });
  }
}
