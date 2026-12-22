// Effects are procedural WebAudio. Music is generated offline (tools/audio/gen.py: ACE-Step on the local
// ComfyUI) and lives in audio/music/<cue>.mp3. Nothing is created or fetched until the player switches sound on.
const MUSIC_DIR = 'audio/music/';
const MUSIC_VOL = 0.2;                       // music bus level; effects go through `master` (0.55) and a compressor
const CUE_LEVEL = { parlor: 0.7, reach: 1.15, fever: 1.2, fever_classic: 1.2 }; // per cue, machine themes are 1
const RESTART = new Set(['reach', 'fever', 'fever_classic']);                   // these start from the top every time
const FALLBACK = 'parlor';
const LOOP_OVERLAP = 0.6;                    // each MP3 ends in a 0.6 s fade; the next pass starts under it

export const audio = {
  on: false, ctx: null, master: null, budget: 0, ambient: null,
  mus: { on: true, want: null, name: null, voice: null, bufs: {}, loading: {}, pos: {}, warm: [] },
  enable() {
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.55;
      const comp = this.ctx.createDynamicsCompressor(); this.master.connect(comp); comp.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.5, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = MUSIC_VOL; this.musicBus.connect(this.ctx.destination);
    }
    this.ctx.resume(); this.on = true; this.startAmbient();
    this._musT = setInterval(() => this._musTick(), 300); this.warm(...this.mus.warm); this._cue();
  },
  disable() { this.on = false; this.stopAmbient(); clearInterval(this._musT); this._cue(); if (this.ctx) setTimeout(() => { if (!this.on) this.ctx.suspend(); }, 500); },
  toggle() { this.on ? this.disable() : this.enable(); return this.on; },
  // ---- music -------------------------------------------------------------------------------------------
  // cue(name) says which track should be playing (null for none); calling it every frame is fine.
  cue(name) { if (name === this.mus.want) return; this.mus.want = name; if (this.on) this._cue(); },
  // fetch and decode ahead of time so a reach or a jackpot starts on the beat
  warm(...names) { this.mus.warm = names; if (this.on && this.mus.on) names.forEach(n => this._load(n)); },
  toggleMusic() { this.mus.on = !this.mus.on; if (this.on) this._cue(); return this.mus.on; },
  _load(name) {
    const m = this.mus; if (name in m.bufs) return Promise.resolve(m.bufs[name]);
    return m.loading[name] ||= fetch(MUSIC_DIR + name + '.mp3')
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then(b => this.ctx.decodeAudioData(b))
      .catch(e => { console.warn('music: no track for', name, e.message); return null; }) // a machine without a theme just plays none
      .then(buf => { delete m.loading[name]; return (m.bufs[name] = buf); });
  },
  _cue() {
    const m = this.mus, want = this.on && m.on ? m.want : null; if (want === m.name) return;
    this._fadeOut(); m.name = want; if (!want) return;
    // a machine with no theme of its own (a newly installed pack, say) gets the hall track
    this._load(want).then(buf => buf || want === FALLBACK ? buf : this._load(FALLBACK)).then(buf => { if (buf && m.name === want && !m.voice) this._start(want, buf); });
  },
  _start(name, buf) {
    const m = this.mus, c = this.ctx, g = c.createGain(), t = c.currentTime, off = RESTART.has(name) ? 0 : (m.pos[name] || 0) % Math.max(1, buf.duration - 2);
    g.gain.setValueAtTime(0.0001, t); g.gain.setTargetAtTime(CUE_LEVEL[name] ?? 1, t, 0.18); g.connect(this.musicBus);
    m.voice = { name, buf, g, srcs: [], t0: t - off, end: t }; this._segment(m.voice, t, off);
    for (const k in m.bufs) if (m.bufs[k] && k !== name && k !== FALLBACK && !m.warm.includes(k)) delete m.bufs[k]; // decoded audio is ~28 MB a track: keep only what this seat needs
  },
  _segment(v, at, off) { // one pass through the track; the next is queued by _musTick to begin under this one's fade-out
    const s = this.ctx.createBufferSource(); s.buffer = v.buf; s.connect(v.g); s.start(at, off); v.srcs.push(s); if (v.srcs.length > 2) v.srcs.shift();
    v.t0 = at - off; v.end = at + v.buf.duration - off;
  },
  _musTick() {
    const v = this.mus.voice; if (!v || !this.on) return; const t = this.ctx.currentTime;
    if (t > v.end - LOOP_OVERLAP - 1) this._segment(v, Math.max(t, v.end - LOOP_OVERLAP), 0);
  },
  _fadeOut() {
    const m = this.mus, v = m.voice; if (!v) return; const t = this.ctx.currentTime;
    m.pos[v.name] = Math.max(0, t - v.t0); m.voice = null;
    v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, 0.12);
    for (const s of v.srcs) { try { s.stop(t + 0.7); } catch (e) {} } setTimeout(() => v.g.disconnect(), 900);
  },
  frame() { this.budget = 14; },
  _osc(type, f, t0, dur, gain, f2, dest) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest || this.master); o.start(t0); o.stop(t0 + dur + 0.05);
  },
  _noise(t0, dur, gain, freq, q = 1, type = 'bandpass') {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t0, Math.random()); s.stop(t0 + dur + 0.02);
  },
  hit(kind, speed) {
    if (!this.on || this.budget-- <= 0) return;
    const t = this.ctx.currentTime, v = Math.min(1, speed / 300);
    if (kind === 'pin') this._osc('triangle', 2400 + Math.random() * 1600, t, 0.05, 0.05 * v + 0.01, 1800);
    else if (kind === 'bumper') this._osc('square', 900 + Math.random() * 200, t, 0.06, 0.05 * v + 0.01, 500);
    else if (kind === 'wind') this._osc('triangle', 3200, t, 0.03, 0.03 * v);
    else if (kind === 'ball') this._osc('sine', 3600 + Math.random() * 800, t, 0.04, 0.04 * v);
    else this._noise(t, 0.04, 0.05 * v, 1800, 2);
  },
  launch() { if (!this.on) return; const t = this.ctx.currentTime; this._osc('square', 220, t, 0.06, 0.08, 90); this._noise(t, 0.05, 0.08, 1200, 1); },
  pocket(n = 1) {
    if (!this.on) return; const t = this.ctx.currentTime;
    this._osc('sine', 1320, t, 0.18, 0.12); this._osc('sine', 1760, t + 0.07, 0.25, 0.1);
    for (let i = 0; i < Math.min(n, 8); i++) this._osc('triangle', 2600 + Math.random() * 1500, t + 0.15 + i * 0.045, 0.05, 0.05);
  },
  rattle(n = 20, dur = 1.2) {
    if (!this.on) return; const t = this.ctx.currentTime;
    for (let i = 0; i < n; i++) { const tt = t + Math.random() * dur; this._noise(tt, 0.05, 0.06, 2500 + Math.random() * 3000, 3); this._osc('sine', 3000 + Math.random() * 2500, tt, 0.04, 0.025); }
  },
  spinTick() { if (!this.on) return; this._osc('square', 700, this.ctx.currentTime, 0.02, 0.025); },
  stop() { if (!this.on) return; const t = this.ctx.currentTime; this._osc('square', 330, t, 0.1, 0.07, 160); },
  reach() { if (!this.on) return; const t = this.ctx.currentTime; for (let i = 0; i < 6; i++) this._osc('sawtooth', 220 * Math.pow(1.19, i), t + i * 0.09, 0.2, 0.05); },
  door(open) { if (!this.on) return; const t = this.ctx.currentTime; this._osc('square', open ? 180 : 260, t, 0.15, 0.06, open ? 360 : 120); this._noise(t, 0.12, 0.06, 900, 1); },
  fanfare() {
    if (!this.on) return; const t = this.ctx.currentTime, n = [523, 659, 784, 1047, 784, 1047, 1319];
    n.forEach((f, i) => { this._osc('square', f, t + i * 0.11, 0.22, 0.07); this._osc('triangle', f / 2, t + i * 0.11, 0.22, 0.09); });
    this._noise(t, 0.6, 0.05, 6000, 0.5, 'highpass');
  },
  miss() { if (!this.on) return; const t = this.ctx.currentTime; this._osc('sine', 330, t, 0.25, 0.08, 220); },
  coin() { if (!this.on) return; const t = this.ctx.currentTime; this._osc('square', 988, t, 0.06, 0.05); this._osc('square', 1319, t + 0.06, 0.18, 0.05); },
  startAmbient() {
    if (this.ambient) return; const c = this.ctx;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), f2 = c.createBiquadFilter();
    s.buffer = this.noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.4; f2.type = 'lowpass'; f2.frequency.value = 3500;
    g.gain.value = 0.045; s.connect(f); f.connect(f2); f2.connect(g); g.connect(this.master); s.start();
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.15; lg.gain.value = 300; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    this.ambient = { s, lfo };
    this._amb = setInterval(() => { if (this.on) this._noise(this.ctx.currentTime, 0.05, 0.02, 2000 + Math.random() * 4000, 3); }, 90);
  },
  stopAmbient() { if (this.ambient) { try { this.ambient.s.stop(); this.ambient.lfo.stop(); } catch (e) {} this.ambient = null; clearInterval(this._amb); } },
};
