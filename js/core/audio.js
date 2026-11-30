'use strict';
/* HOGWALL — all audio is synthesized at runtime with the Web Audio API.
   No audio files. A compressor/limiter keeps busy waves from clipping. */

const Audio = {
  ac: null,
  ready: false,
  unlocked: false,
  failed: false,
  comp: null,
  master: null,
  musicBus: null,
  sfxBus: null,
  vol: { master: 0.75, music: 0.30, sfx: 0.72 },
  voices: Object.create(null),
  voiceTime: Object.create(null),
  music: {
    on: false, mode: 'none', tempo: 96, step: 0, nextTime: 0,
    intensity: 0, targetIntensity: 0, patternSeed: 0, melody: null, bar: 0
  },

  init() {
    if (this.ac || this.failed) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { this.failed = true; return; }
    try {
      const ac = new AC();
      this.ac = ac;
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 26;
      comp.ratio.value = 5;
      comp.attack.value = 0.004;
      comp.release.value = 0.25;
      const master = ac.createGain();
      master.gain.value = this.vol.master;
      const music = ac.createGain();
      music.gain.value = this.vol.music;
      const sfx = ac.createGain();
      sfx.gain.value = this.vol.sfx;
      music.connect(master);
      sfx.connect(master);
      master.connect(comp);
      comp.connect(ac.destination);
      this.comp = comp; this.master = master; this.musicBus = music; this.sfxBus = sfx;
      this.ready = true;
    } catch (e) {
      this.failed = true;
    }
  },

  unlock() {
    this.init();
    if (!this.ac) return;
    if (this.ac.state === 'suspended') {
      this.ac.resume().then(() => { this.unlocked = true; }).catch(() => {});
    } else {
      this.unlocked = true;
    }
    if (!this.unlocked && this.ac.state === 'running') this.unlocked = true;
    if (this.unlocked && this.pendingMusic) {
      this.startMusic(this.pendingMusic.mode, { intensity: this.pendingMusic.intensity });
    }
  },

  suspend() {
    if (!this.ac) return;
    if (this.ac.state === 'running') {
      try { this.ac.suspend(); } catch (e) { /* ignore */ }
    }
  },

  resume() {
    if (!this.ac) return;
    if (this.ac.state === 'suspended') {
      this.ac.resume().catch(() => {});
    }
  },

  setVolumes(v) {
    if (v.master != null) this.vol.master = Util.clamp01(v.master);
    if (v.music != null) this.vol.music = Util.clamp01(v.music);
    if (v.sfx != null) this.vol.sfx = Util.clamp01(v.sfx);
    if (!this.ready) return;
    const now = this.ac.currentTime;
    this.master.gain.setTargetAtTime(this.vol.master * 0.9, now, 0.05);
    this.musicBus.gain.setTargetAtTime(this.vol.music, now, 0.08);
    this.sfxBus.gain.setTargetAtTime(this.vol.sfx, now, 0.05);
  },

  /* ---------------- low level voices ---------------- */
  _tone(o) {
    if (!this.ready) return;
    try { this._toneUnsafe(o); }
    catch (e) { this.ready = false; this.failed = true; }
  },

  _toneUnsafe(o) {
    if (!this.ready) return;
    const ac = this.ac;
    const t0 = ac.currentTime + (o.delay || 0);
    const dur = o.dur || 0.2;
    const osc = ac.createOscillator();
    osc.type = o.type || 'sine';
    if (o.freq) osc.frequency.setValueAtTime(Math.max(20, o.freq), t0);
    if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.freqEnd), t0 + dur);
    if (o.detune) osc.detune.value = o.detune;
    const g = ac.createGain();
    const peak = Math.max(0.0001, (o.gain == null ? 0.2 : o.gain));
    const atk = o.attack == null ? 0.006 : o.attack;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + atk);
    if (o.sustain != null) {
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, o.sustain), t0 + Math.max(atk + 0.01, dur * 0.5));
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = osc;
    if (o.filter) {
      const f = ac.createBiquadFilter();
      f.type = o.filter;
      f.frequency.setValueAtTime(o.cutoff || 1200, t0);
      if (o.cutoffEnd) f.frequency.exponentialRampToValueAtTime(Math.max(80, o.cutoffEnd), t0 + dur);
      f.Q.value = o.q || 0.8;
      node.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(o.bus || this.sfxBus);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  },

  _noise(o) {
    if (!this.ready) return;
    try { this._noiseUnsafe(o); }
    catch (e) { this.ready = false; this.failed = true; }
  },

  _noiseUnsafe(o) {
    if (!this.ready) return;
    const ac = this.ac;
    const t0 = ac.currentTime + (o.delay || 0);
    const dur = o.dur || 0.15;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const f = ac.createBiquadFilter();
    f.type = o.filter || 'lowpass';
    f.frequency.setValueAtTime(o.cutoff || 1200, t0);
    if (o.cutoffEnd) f.frequency.exponentialRampToValueAtTime(Math.max(60, o.cutoffEnd), t0 + dur);
    f.Q.value = o.q || 0.7;
    const g = ac.createGain();
    const peak = o.gain == null ? 0.14 : o.gain;
    g.gain.setValueAtTime(peak, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(o.bus || this.sfxBus);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  },

  /** Cheap voice limiting: a minimum gap per sound plus a global cap. */
  _allow(name, gap, cap) {
    if (!this.ready) return false;
    const now = this.ac.currentTime;
    if (now - (this.voiceTime[name] || -1) < gap) return false;
    if ((this.voices[name] || 0) >= (cap || 5)) return false;
    this.voiceTime[name] = now;
    this.voices[name] = (this.voices[name] || 0) + 1;
    const self = this;
    window.setTimeout(() => { self.voices[name] = Math.max(0, (self.voices[name] || 1) - 1); }, 700);
    return true;
  },

  /* ---------------- SFX library ---------------- */
  play(name, opt) {
    if (!this.ready || !this.unlocked) return;
    opt = opt || {};
    const r = FXRng;
    const jitter = () => 1 + (r() - 0.5) * 0.12;
    const vol = opt.volume == null ? 1 : opt.volume;
    switch (name) {
      case 'hover':
        if (!this._allow(name, 0.05, 2)) return;
        this._tone({ type: 'sine', freq: 720 * jitter(), freqEnd: 780, dur: 0.06, gain: 0.045 * vol });
        break;
      case 'click':
        if (!this._allow(name, 0.03, 3)) return;
        this._tone({ type: 'triangle', freq: 420 * jitter(), freqEnd: 560, dur: 0.09, gain: 0.12 * vol });
        this._noise({ filter: 'highpass', cutoff: 2400, dur: 0.05, gain: 0.05 * vol });
        break;
      case 'back':
        if (!this._allow(name, 0.04, 3)) return;
        this._tone({ type: 'triangle', freq: 400, freqEnd: 260, dur: 0.11, gain: 0.1 * vol });
        break;
      case 'error':
        if (!this._allow(name, 0.12, 2)) return;
        this._tone({ type: 'square', freq: 150, freqEnd: 118, dur: 0.12, gain: 0.07 * vol, filter: 'lowpass', cutoff: 900 });
        break;
      case 'place':
        if (!this._allow(name, 0.05, 4)) return;
        this._tone({ type: 'sine', freq: 170 * jitter(), freqEnd: 74, dur: 0.2, gain: 0.3 * vol });
        this._noise({ filter: 'lowpass', cutoff: 900, cutoffEnd: 300, dur: 0.16, gain: 0.14 * vol });
        this._tone({ type: 'triangle', freq: 520, freqEnd: 620, dur: 0.1, gain: 0.06 * vol, delay: 0.03 });
        break;
      case 'sell':
        this._tone({ type: 'sine', freq: 980, dur: 0.08, gain: 0.1 * vol });
        this._tone({ type: 'sine', freq: 1320, dur: 0.12, gain: 0.08 * vol, delay: 0.06 });
        break;
      case 'coin':
        if (!this._allow(name, 0.035, 4)) return;
        this._tone({ type: 'sine', freq: 1180 * jitter(), dur: 0.09, gain: 0.085 * vol });
        this._tone({ type: 'sine', freq: 1760 * jitter(), dur: 0.12, gain: 0.055 * vol, delay: 0.045 });
        break;
      case 'upgrade':
        if (!this._allow(name, 0.08, 2)) return;
        const notes = [523, 659, 784, 1046];
        for (let i = 0; i < notes.length; i++) {
          this._tone({ type: 'triangle', freq: notes[i], dur: 0.22, gain: 0.09 * vol, delay: i * 0.055 });
        }
        this._noise({ filter: 'highpass', cutoff: 3000, dur: 0.3, gain: 0.04 * vol, delay: 0.1 });
        break;
      case 'sling':
        if (!this._allow(name, 0.045, 6)) return;
        this._noise({ filter: 'bandpass', cutoff: 2100 * jitter(), cutoffEnd: 900, dur: 0.09, gain: 0.075 * vol, q: 1.4 });
        this._tone({ type: 'triangle', freq: 760 * jitter(), freqEnd: 340, dur: 0.1, gain: 0.075 * vol });
        break;
      case 'mortar':
        if (!this._allow(name, 0.09, 4)) return;
        this._noise({ filter: 'lowpass', cutoff: 700, cutoffEnd: 190, dur: 0.22, gain: 0.17 * vol });
        this._tone({ type: 'sine', freq: 150 * jitter(), freqEnd: 52, dur: 0.24, gain: 0.2 * vol });
        break;
      case 'bolt':
        if (!this._allow(name, 0.09, 4)) return;
        this._tone({ type: 'sawtooth', freq: 300 * jitter(), freqEnd: 120, dur: 0.14, gain: 0.075 * vol, filter: 'lowpass', cutoff: 1600 });
        this._noise({ filter: 'highpass', cutoff: 1800, dur: 0.06, gain: 0.05 * vol });
        break;
      case 'frost':
        if (!this._allow(name, 0.08, 4)) return;
        this._tone({ type: 'sine', freq: 1500 * jitter(), freqEnd: 2100, dur: 0.18, gain: 0.055 * vol });
        this._noise({ filter: 'highpass', cutoff: 4200, dur: 0.2, gain: 0.035 * vol });
        break;
      case 'flame':
        if (!this._allow(name, 0.11, 3)) return;
        this._noise({ filter: 'bandpass', cutoff: 1100 * jitter(), cutoffEnd: 500, dur: 0.2, gain: 0.055 * vol, q: 0.6 });
        break;
      case 'bell':
        if (!this._allow(name, 0.35, 2)) return;
        this._tone({ type: 'sine', freq: 880, dur: 1.1, gain: 0.09 * vol });
        this._tone({ type: 'sine', freq: 1320, dur: 0.9, gain: 0.05 * vol, delay: 0.02 });
        this._tone({ type: 'sine', freq: 660, dur: 1.3, gain: 0.06 * vol, delay: 0.005 });
        break;
      case 'hit':
        if (!this._allow(name, 0.02, 8)) return;
        this._noise({ filter: 'bandpass', cutoff: 900 * jitter(), dur: 0.05, gain: 0.06 * vol, q: 1 });
        break;
      case 'crit':
        if (!this._allow(name, 0.05, 3)) return;
        this._tone({ type: 'square', freq: 1400, freqEnd: 700, dur: 0.08, gain: 0.05 * vol });
        break;
      case 'pop':
        if (!this._allow(name, 0.04, 6)) return;
        this._tone({ type: 'square', freq: 480 * jitter(), freqEnd: 180, dur: 0.09, gain: 0.06 * vol, filter: 'lowpass', cutoff: 1300 });
        this._noise({ filter: 'lowpass', cutoff: 1200, cutoffEnd: 300, dur: 0.1, gain: 0.06 * vol });
        break;
      case 'death':
        if (!this._allow(name, 0.05, 5)) return;
        this._tone({ type: 'triangle', freq: 260 * jitter(), freqEnd: 90, dur: 0.22, gain: 0.11 * vol });
        this._noise({ filter: 'lowpass', cutoff: 800, cutoffEnd: 200, dur: 0.2, gain: 0.09 * vol });
        break;
      case 'leak':
        if (!this._allow(name, 0.18, 2)) return;
        this._tone({ type: 'square', freq: 300, freqEnd: 190, dur: 0.22, gain: 0.09 * vol, filter: 'lowpass', cutoff: 1200 });
        this._tone({ type: 'square', freq: 240, freqEnd: 150, dur: 0.28, gain: 0.08 * vol, delay: 0.16, filter: 'lowpass', cutoff: 1000 });
        break;
      case 'waveStart':
        if (!this._allow(name, 0.4, 1)) return;
        this._tone({ type: 'sawtooth', freq: 196, dur: 0.6, gain: 0.08 * vol, filter: 'lowpass', cutoff: 900, attack: 0.05 });
        this._tone({ type: 'sawtooth', freq: 294, dur: 0.55, gain: 0.06 * vol, filter: 'lowpass', cutoff: 1100, attack: 0.06, delay: 0.12 });
        this._tone({ type: 'sine', freq: 98, dur: 0.7, gain: 0.09 * vol });
        break;
      case 'waveClear':
        if (!this._allow(name, 0.4, 1)) return;
        const clear = [523, 659, 784];
        for (let i = 0; i < clear.length; i++) {
          this._tone({ type: 'triangle', freq: clear[i], dur: 0.35, gain: 0.07 * vol, delay: i * 0.07 });
        }
        break;
      case 'victory':
        if (!this._allow(name, 1, 1)) return;
        const vic = [523, 659, 784, 1046, 784, 1046];
        for (let i = 0; i < vic.length; i++) {
          this._tone({ type: 'triangle', freq: vic[i], dur: 0.45, gain: 0.1 * vol, delay: i * 0.14 });
        }
        this._tone({ type: 'sine', freq: 130, dur: 1.8, gain: 0.12 * vol });
        break;
      case 'defeat':
        if (!this._allow(name, 1, 1)) return;
        const def = [392, 330, 262, 196];
        for (let i = 0; i < def.length; i++) {
          this._tone({ type: 'triangle', freq: def[i], dur: 0.5, gain: 0.09 * vol, delay: i * 0.2 });
        }
        this._tone({ type: 'sine', freq: 70, dur: 2.0, gain: 0.1 * vol });
        break;
      case 'ability':
        if (!this._allow(name, 0.2, 2)) return;
        this._noise({ filter: 'bandpass', cutoff: 400, cutoffEnd: 2600, dur: 0.3, gain: 0.1 * vol, q: 1.2 });
        this._tone({ type: 'sine', freq: 300, freqEnd: 900, dur: 0.3, gain: 0.07 * vol });
        break;
      case 'squeal':
        if (!this._allow(name, 0.25, 2)) return;
        this._tone({ type: 'sawtooth', freq: 520, freqEnd: 880, dur: 0.16, gain: 0.06 * vol, filter: 'lowpass', cutoff: 2200 });
        this._tone({ type: 'sawtooth', freq: 880, freqEnd: 460, dur: 0.22, gain: 0.05 * vol, filter: 'lowpass', cutoff: 1800, delay: 0.14 });
        break;
      case 'boss':
        if (!this._allow(name, 1, 1)) return;
        this._tone({ type: 'sawtooth', freq: 55, freqEnd: 42, dur: 1.6, gain: 0.16 * vol, filter: 'lowpass', cutoff: 300, attack: 0.2 });
        this._noise({ filter: 'lowpass', cutoff: 400, cutoffEnd: 120, dur: 1.4, gain: 0.1 * vol });
        break;
      case 'star':
        this._tone({ type: 'sine', freq: 880, dur: 0.2, gain: 0.08 * vol });
        this._tone({ type: 'sine', freq: 1320, dur: 0.35, gain: 0.07 * vol, delay: 0.08 });
        break;
      case 'unlock':
        this._tone({ type: 'triangle', freq: 440, dur: 0.3, gain: 0.08 * vol });
        this._tone({ type: 'triangle', freq: 660, dur: 0.4, gain: 0.08 * vol, delay: 0.1 });
        this._tone({ type: 'triangle', freq: 880, dur: 0.6, gain: 0.07 * vol, delay: 0.2 });
        break;
      default:
        break;
    }
  },

  /* ---------------- procedural music ---------------- */
  startMusic(mode, opts) {
    opts = opts || {};
    if (!this.ready) {
      this.pendingMusic = { mode: mode, intensity: opts.intensity || 0 };
      return;
    }
    if (this.music.on && this.music.mode === mode) {
      this.music.targetIntensity = opts.intensity == null ? this.music.targetIntensity : opts.intensity;
      return;
    }
    this.music.on = true;
    this.music.mode = mode;
    this.music.step = 0;
    this.music.bar = 0;
    this.music.nextTime = this.ac.currentTime + 0.15;
    this.music.tempo = mode === 'battle' ? 104 : (mode === 'title' ? 84 : 90);
    this.music.targetIntensity = opts.intensity || 0;
    this.music.intensity = opts.intensity || 0;
    this.music.patternSeed = Util.hashString(mode);
    this.pendingMusic = null;
  },

  stopMusic() { this.music.on = false; this.music.mode = 'none'; },

  setIntensity(v) { this.music.targetIntensity = Util.clamp01(v); },

  update(dt) {
    if (!this.ready || !this.music.on || !this.unlocked) return;
    const ac = this.ac;
    const m = this.music;
    if (ac.state !== 'running') return;
    m.intensity = Util.damp(m.intensity, m.targetIntensity, 1.6, dt);
    const spb = 60 / m.tempo / 4; // 16th note
    if (m.nextTime < ac.currentTime - 0.5) m.nextTime = ac.currentTime + 0.05;
    let guard = 0;
    while (m.nextTime < ac.currentTime + 0.3 && guard++ < 32) {
      this._scheduleStep(m.step, m.nextTime);
      m.step = (m.step + 1) % 64;
      m.nextTime += spb;
    }
  },

  _scheduleStep(step, time) {
    const bus = this.musicBus;
    const delay = Math.max(0, time - this.ac.currentTime);
    const bar = Math.floor(step / 16);
    const inBar = step % 16;
    const roots = [73.42, 58.27, 87.31, 65.41]; // Dm, Bb, F, C
    const chords = [[293.66, 349.23, 440], [233.08, 293.66, 349.23], [349.23, 440, 523.25], [261.63, 329.63, 392]];
    const root = roots[bar];
    const ch = chords[bar];
    const intensity = this.music.intensity;
    const battle = this.music.mode === 'battle' || this.music.mode === 'endless';
    const r = Util.mulberry32(this.music.patternSeed + Math.floor(step / 64) * 7919);

    // Bass pluck: gentle on beats, driving in battle.
    if (inBar === 0 || inBar === 6 || inBar === 8 || (battle && inBar === 14)) {
      this._tone({
        type: 'triangle', freq: root, dur: 0.5, gain: 0.10, delay: delay,
        filter: 'lowpass', cutoff: 420, bus: bus, attack: 0.012
      });
    }
    // Chord pad at the start of every other bar.
    if (inBar === 0 && bar % 2 === 0) {
      for (let i = 0; i < ch.length; i++) {
        this._tone({
          type: 'sine', freq: ch[i], dur: 1.4, gain: 0.018 + 0.012 * intensity, delay: delay,
          bus: bus, attack: 0.25, sustain: 0.6
        });
      }
    }
    // Lead melody: pentatonic, sparse in menus, busier in battle.
    const melodySteps = battle
      ? [0, 2, 4, 6, 8, 10, 12, 14]
      : [0, 4, 8, 12];
    if (melodySteps.indexOf(inBar) >= 0) {
      const notes = [587.33, 523.25, 440, 392, 349.23, 440, 523.25, 587.33];
      const density = battle ? 0.78 : 0.5;
      if (r() < density) {
        const note = notes[Math.floor(r() * notes.length)];
        const vel = 0.032 + 0.02 * intensity;
        this._tone({
          type: 'triangle', freq: note, dur: 0.34, gain: vel, delay: delay,
          bus: bus, filter: 'lowpass', cutoff: 2600, sustain: 0.4
        });
        if (r() < 0.3) {
          this._tone({
            type: 'sine', freq: note * 2, dur: 0.22, gain: vel * 0.5, delay: delay + 0.06, bus: bus
          });
        }
      }
    }
    // Percussion: shaker on 8ths, soft drum on 1 and 3, more when intense.
    if (battle) {
      if (inBar % 2 === 0) {
        this._noise({ filter: 'highpass', cutoff: 5000, dur: 0.05, gain: 0.012 + 0.01 * intensity, delay: delay, bus: bus });
      }
      if (inBar === 0 || inBar === 8) {
        this._tone({ type: 'sine', freq: 92, freqEnd: 48, dur: 0.2, gain: 0.11, delay: delay, bus: bus });
      }
      if (intensity > 0.45 && (inBar === 4 || inBar === 12)) {
        this._noise({ filter: 'bandpass', cutoff: 1800, dur: 0.09, gain: 0.03, delay: delay, bus: bus, q: 0.8 });
      }
      if (intensity > 0.75 && inBar % 2 === 1) {
        this._tone({ type: 'square', freq: ch[1] * 2, dur: 0.12, gain: 0.012, delay: delay, bus: bus, filter: 'lowpass', cutoff: 3000 });
      }
    }
  }
};
