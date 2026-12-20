/**
 * Procedural Web Audio API Cosmic Soundscape
 * Serene harmonic drone + resonant supernova + soft warp + Source pulse.
 * Zero external audio files — purely synthesized mathematically in real time.
 */

export class CosmicAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.droneGain = null;
    this.filter = null;
    this.oscList = [];
    this.enabled = false;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.0;

    // Warm low-pass shaping
    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.frequency.value = 520;
    this.filter.Q.value = 1.2;

    // Simple silky algorithmic delay/reverb shimmer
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

    this.master.connect(this.ctx.destination);

    // Harmonic Source drone: fundamental + fifth + octave + ninth (warm open D2/A2/D3/E3/A3/F#4)
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.24;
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

      // Gentle slow detune LFO for living cosmic breathing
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

    this.initialized = true;
  }

  toggle() {
    if (!this.initialized) this.init();
    if (!this.ctx) return false;
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    this.enabled = !this.enabled;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.enabled ? 0.55 : 0.0, now, 0.45);
    return this.enabled;
  }

  update(energy, warpStrength, cosmicEra) {
    if (!this.initialized || !this.enabled) return;
    const now = this.ctx.currentTime;
    const targetCutoff =
      360 + energy * 1400 + warpStrength * 750 + (cosmicEra === "source" ? 180 : 0);
    this.filter.frequency.setTargetAtTime(
      Math.min(3600, targetCutoff),
      now,
      0.18
    );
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

    // Deep sub-bass implosion -> booming shockwave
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

    // Filtered white noise burst for relativistic ejecta rush
    const len = Math.floor(this.ctx.sampleRate * 2.8);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.9));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const nf = this.ctx.createBiquadFilter();
    nf.type = "bandpass";
    nf.frequency.setValueAtTime(220, now);
    nf.frequency.exponentialRampToValueAtTime(1800, now + 0.28);
    nf.frequency.exponentialRampToValueAtTime(140, now + 2.6);
    nf.Q.value = 0.8;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.exponentialRampToValueAtTime(0.26, now + 0.14);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
    noise.connect(nf);
    nf.connect(ng);
    ng.connect(this.filter);
    noise.start(now);

    // Shimmering birth chime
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
