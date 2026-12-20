/**
 * Interactive Web Audio API Music Visualizer + Procedural Cosmic Soundscape
 * - Plays embedded soundtrack (./soundtrack.mp3) or user-loaded audio file through AnalyserNode
 * - Extracts real-time sub-bass, bass, mid, high, overall energy, beat/onset, and 32-band spectrum
 * - Supports external deterministic band injection (for offline 1:1 FFT video rendering)
 * - Falls back gracefully to procedural cosmic synth when desired
 */

export class CosmicAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.droneGain = null;
    this.filter = null;
    this.analyser = null;
    this.freqData = null;

    // Soundtrack player
    this.audioEl = null;
    this.mediaSource = null;
    this.musicGain = null;
    this.musicPlaying = false;
    this.trackUrl = "./soundtrack.mp3";

    // Procedural synth state
    this.oscList = [];
    this.enabled = false;
    this.initialized = false;

    // Smoothed visualizer bands
    this.bands = {
      sub: 0,
      bass: 0,
      mid: 0,
      high: 0,
      energy: 0,
      beat: 0,
      spectrum: new Float32Array(32),
    };
    this._prevBass = 0;
    this._externalBands = null;
  }

  init() {
    if (this.initialized) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.0;

    // Shared FFT AnalyserNode for live audio-reactive visuals
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 512;
    this.analyser.smoothingTimeConstant = 0.78;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    // Warm low-pass shaping for procedural synth
    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.frequency.value = 520;
    this.filter.Q.value = 1.2;

    const delayL = this.ctx.createDelay(2.0);
    const delayR = this.ctx.createDelay(2.0);
    delayL.delayTime.value = 0.43;
    delayR.delayTime.value = 0.61;
    const fbL = this.ctx.createGain();
    const fbR = this.ctx.createGain();
    fbL.gain.value = 0.42;
    fbR.gain.value = 0.38;
    const wet = this.ctx.createGain();
    wet.gain.value = 0.36;

    this.filter.connect(this.master);
    this.filter.connect(delayL);
    this.filter.connect(delayR);
    delayL.connect(fbL);
    delayR.connect(fbR);
    fbL.connect(delayR);
    fbR.connect(delayL);
    delayL.connect(wet);
    delayR.connect(wet);
    wet.connect(this.master);

    this.master.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);

    // Harmonic Source drone
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.22;
    this.droneGain.connect(this.filter);

    const freqs = [55.0, 82.41, 110.0, 164.81, 220.0, 277.18];
    const gains = [0.34, 0.20, 0.16, 0.08, 0.05, 0.025];
    const types = ["sine", "sine", "triangle", "sine", "sine", "sine"];
    freqs.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = types[i];
      osc.frequency.value = f;
      g.gain.value = gains[i];

      const lfo = this.ctx.createOscillator();
      const lfoG = this.ctx.createGain();
      lfo.type = "sine";
      lfo.frequency.value = 0.07 + i * 0.023;
      lfoG.gain.value = f * 0.0024;
      lfo.connect(lfoG);
      lfoG.connect(osc.frequency);
      lfo.start();

      osc.connect(g);
      g.connect(this.droneGain);
      osc.start();
      this.oscList.push({ osc, g, baseFreq: f });
    });

    // Music track HTMLAudioElement routed into AnalyserNode
    this.audioEl = new Audio(this.trackUrl);
    this.audioEl.crossOrigin = "anonymous";
    this.audioEl.loop = true;
    this.audioEl.preload = "auto";
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.88;
    this.mediaSource = this.ctx.createMediaElementSource(this.audioEl);
    this.mediaSource.connect(this.musicGain);
    this.musicGain.connect(this.analyser);

    this.initialized = true;
  }

  /** Toggle the embedded soundtrack + live FFT visualizer */
  async toggleMusic() {
    if (!this.initialized) this.init();
    if (!this.ctx || !this.audioEl) return false;
    if (this.ctx.state === "suspended") await this.ctx.resume();

    if (this.musicPlaying) {
      this.audioEl.pause();
      this.musicPlaying = false;
    } else {
      // Mute procedural drone so the soundtrack plays cleanly
      if (this.enabled) this.toggle();
      try {
        await this.audioEl.play();
        this.musicPlaying = true;
      } catch (err) {
        console.warn("Audio playback blocked:", err);
        this.musicPlaying = false;
      }
    }
    return this.musicPlaying;
  }

  /** Load a user-selected custom audio file into the visualizer */
  async loadCustomFile(file) {
    if (!this.initialized) this.init();
    if (!this.audioEl) return false;
    const url = URL.createObjectURL(file);
    this.audioEl.src = url;
    this.audioEl.currentTime = 0;
    if (this.ctx.state === "suspended") await this.ctx.resume();
    if (this.enabled) this.toggle();
    await this.audioEl.play();
    this.musicPlaying = true;
    return true;
  }

  /** Toggle procedural cosmic drone synth */
  toggle() {
    if (!this.initialized) this.init();
    if (!this.ctx) return false;
    if (this.ctx.state === "suspended") this.ctx.resume();
    this.enabled = !this.enabled;
    if (this.enabled && this.musicPlaying && this.audioEl) {
      this.audioEl.pause();
      this.musicPlaying = false;
    }
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.enabled ? 0.50 : 0.0, now, 0.45);
    return this.enabled;
  }

  /** Inject deterministic FFT bands during offline video rendering */
  setExternalBands(ext) {
    this._externalBands = ext;
  }

  /** Sample current FFT bands (live AnalyserNode or external override) */
  sampleBands() {
    if (this._externalBands) {
      const e = this._externalBands;
      this.bands.sub = e.sub || 0;
      this.bands.bass = e.bass || 0;
      this.bands.mid = e.mid || 0;
      this.bands.high = e.high || 0;
      this.bands.energy = e.energy || 0;
      this.bands.beat = e.beat || 0;
      if (e.spectrum && e.spectrum.length === 32) {
        for (let i = 0; i < 32; i++) this.bands.spectrum[i] = e.spectrum[i];
      }
      return this.bands;
    }

    if (!this.analyser || (!this.musicPlaying && !this.enabled)) {
      // Gentle decay to rest when silent
      this.bands.sub *= 0.90;
      this.bands.bass *= 0.90;
      this.bands.mid *= 0.90;
      this.bands.high *= 0.90;
      this.bands.energy *= 0.90;
      this.bands.beat *= 0.84;
      for (let i = 0; i < 32; i++) this.bands.spectrum[i] *= 0.88;
      return this.bands;
    }

    this.analyser.getByteFrequencyData(this.freqData);
    const avg = (a, b) => {
      let s = 0;
      for (let i = a; i < b; i++) s += this.freqData[i];
      return s / Math.max(1, (b - a) * 255);
    };

    const sub = avg(0, 4);
    const bass = avg(2, 12);
    const mid = avg(12, 56);
    const high = avg(56, 140);
    const energy = sub * 0.25 + bass * 0.35 + mid * 0.28 + high * 0.12;
    const onset = Math.max(0, bass - this._prevBass * 1.12 - 0.04);
    this._prevBass = this._prevBass * 0.82 + bass * 0.18;

    this.bands.sub = this.bands.sub * 0.65 + sub * 0.35;
    this.bands.bass = this.bands.bass * 0.60 + bass * 0.40;
    this.bands.mid = this.bands.mid * 0.65 + mid * 0.35;
    this.bands.high = this.bands.high * 0.65 + high * 0.35;
    this.bands.energy = this.bands.energy * 0.65 + energy * 0.35;
    this.bands.beat = Math.min(1, Math.max(this.bands.beat * 0.82, onset * 3.8));

    // Downsample 128 bins -> 32 logarithmic visualizer bars
    for (let i = 0; i < 32; i++) {
      const start = Math.floor(Math.pow(1.17, i)) - 1;
      const end = Math.max(start + 1, Math.floor(Math.pow(1.17, i + 1)) - 1);
      const val = avg(Math.min(200, start), Math.min(220, end));
      this.bands.spectrum[i] = this.bands.spectrum[i] * 0.55 + val * 0.45;
    }

    return this.bands;
  }

  update(energy, warpStrength, cosmicEra) {
    if (!this.initialized || !this.enabled) return;
    const now = this.ctx.currentTime;
    const targetCutoff =
      360 + energy * 1400 + warpStrength * 750 + (cosmicEra === "source" ? 180 : 0);
    this.filter.frequency.setTargetAtTime(Math.min(3600, targetCutoff), now, 0.18);
  }

  playSourcePulse() {
    if (!this.initialized || !this.enabled) return;
    const now = this.ctx.currentTime;
    const notes = [220, 329.63, 440, 554.37, 659.25];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.004, now + 3.2);
      g.gain.setValueAtTime(0.0001, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.055 / (i * 0.35 + 1), now + i * 0.055 + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 3.6 + i * 0.18);
      osc.connect(g);
      g.connect(this.filter);
      osc.start(now + i * 0.055);
      osc.stop(now + 4.0 + i * 0.2);
    });
  }

  playSupernova() {
    if (!this.initialized || !this.enabled) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(118, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 2.4);
    subG.gain.setValueAtTime(0.001, now);
    subG.gain.exponentialRampToValueAtTime(0.45, now + 0.12);
    subG.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);
    sub.connect(subG);
    subG.connect(this.master);
    sub.start(now);
    sub.stop(now + 3.6);
    this.playSourcePulse();
  }

  playWarp() {
    if (!this.initialized || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.65);
    osc.frequency.exponentialRampToValueAtTime(110, now + 1.5);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.09, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
    osc.connect(g);
    g.connect(this.filter);
    osc.start(now);
    osc.stop(now + 1.7);
  }
}
