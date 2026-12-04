// audio.js — procedural WebAudio: no sound files. Engine hum follows the
// throttle, scan pings sweep, each discovery has its own little chime, and
// a low storm rumble grows as the Flare Front nears. Everything is guarded:
// in a headless or muted browser the game plays silently, never crashing.

export function createAudio() {
  const audio = {
    ctx: null, master: null, engine: null, engineGain: null, stormGain: null,
    enabled: false, stormLevelValue: 0,

    // Called on the first user gesture; creating the context earlier would
    // be blocked by autoplay policy.
    unlock() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return;
      }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
        // Engine: a low sawtooth plus a sub sine, gain follows throttle.
        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.value = 0;
        this.engineGain.connect(this.master);
        const saw = this.ctx.createOscillator();
        saw.type = 'sawtooth';
        saw.frequency.value = 52;
        const sawFilter = this.ctx.createBiquadFilter();
        sawFilter.type = 'lowpass';
        sawFilter.frequency.value = 320;
        saw.connect(sawFilter);
        sawFilter.connect(this.engineGain);
        saw.start();
        const sub = this.ctx.createOscillator();
        sub.type = 'sine';
        sub.frequency.value = 31;
        sub.connect(this.engineGain);
        sub.start();
        this.engine = saw;
        // Storm rumble: looped noise through a lowpass.
        const len = this.ctx.sampleRate * 2;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const noise = this.ctx.createBufferSource();
        noise.buffer = buf;
        noise.loop = true;
        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = 'lowpass';
        noiseFilter.frequency.value = 140;
        this.stormGain = this.ctx.createGain();
        this.stormGain.gain.value = 0;
        noise.connect(noiseFilter);
        noiseFilter.connect(this.stormGain);
        this.stormGain.connect(this.master);
        noise.start();
        this.enabled = true;
      } catch (e) {
        this.ctx = null;
      }
    },

    setThrottle(t) {
      if (!this.ctx || !this.engineGain) return;
      const now = this.ctx.currentTime;
      this.engineGain.gain.setTargetAtTime(0.02 + t * 0.11, now, 0.08);
      if (this.engine) this.engine.frequency.setTargetAtTime(52 + t * 46, now, 0.1);
    },

    stormLevel(v) {
      if (!Number.isFinite(v)) v = 0; // never feed the AudioParam a NaN
      this.stormLevelValue = v;
      if (!this.ctx || !this.stormGain) return;
      this.stormGain.gain.setTargetAtTime(v * 0.22, this.ctx.currentTime, 0.4);
    },

    // A short blip: sine with a pitch slide, used for pings and chimes.
    blip(freq0, freq1, dur, type, vol, delay) {
      if (!this.ctx) return;
      try {
        const t0 = this.ctx.currentTime + (delay || 0);
        const o = this.ctx.createOscillator();
        o.type = type || 'sine';
        o.frequency.setValueAtTime(freq0, t0);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, freq1), t0 + dur);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(vol || 0.16, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(g);
        g.connect(this.master);
        o.start(t0);
        o.stop(t0 + dur + 0.05);
      } catch (e) { /* silent */ }
    },

    ping() { this.blip(880, 1320, 0.18, 'sine', 0.14); },
    scanTick(frac) { this.blip(520 + frac * 420, 700 + frac * 420, 0.09, 'sine', 0.07); },
    choice() { this.blip(392, 392, 0.12, 'triangle', 0.14); this.blip(523, 523, 0.16, 'triangle', 0.14, 0.1); },
    explosion() {
      this.blip(160, 38, 0.5, 'sawtooth', 0.22);
      this.blip(90, 30, 0.4, 'square', 0.12, 0.05);
    },

    discovery(kind) {
      // Each kind lands differently: ice is bright, wrecks are warm,
      // the artifact is a cold minor fall.
      const seqs = {
        ice: [660, 880, 990],
        dataCore: [523, 659, 784, 1046],
        derelict: [440, 554, 659],
        ionLace: [587, 740, 880, 1174],
        longEye: [494, 659, 988],
        stormChart: [415, 554, 622],
        pod: [523, 659, 784],
        'pod-left': [392, 330],
        artifact: [622, 466, 311],
        'artifact-sealed': [523, 392],
        mine: [330, 494, 659],
      };
      const seq = seqs[kind] || [523, 784];
      seq.forEach((f, i) => this.blip(f, f, 0.22, 'triangle', 0.13, i * 0.09));
    },

    win() {
      [523, 659, 784, 1046, 1318].forEach((f, i) => this.blip(f, f, 0.4, 'triangle', 0.14, i * 0.13));
    },
    lose() {
      [392, 330, 262, 196].forEach((f, i) => this.blip(f, f * 0.94, 0.5, 'sine', 0.13, i * 0.22));
    },
  };
  return audio;
}
