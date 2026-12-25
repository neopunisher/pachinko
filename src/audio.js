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
      this.comp = this.ctx.createDynamicsCompressor(); this.comp.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.5, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = MUSIC_VOL; this.musicBus.connect(this.ctx.destination);
    }
    this.master = this.ctx.createGain(); this.master.gain.value = 0.55; this.master.connect(this.comp);
    this.ctx.resume(); this.on = true; this.startAmbient();
    this._musT = setInterval(() => this._musTick(), 300); this.warm(...this.mus.warm); this._cue();
  },
  // off: what is sounding or already queued is cut with its output, so nothing of it is left to play when sound comes back on
  disable() {
    this.on = false; this.stopAmbient(); clearInterval(this._musT); this._cue(); if (!this.ctx) return;
    const out = this.master; out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.015); setTimeout(() => out.disconnect(), 120); setTimeout(() => { if (!this.on) this.ctx.suspend(); }, 500);
  },
  // the page is out of sight: hold everything where it is
  hold(away) { if (this.on) away ? this.ctx.suspend() : this.ctx.resume(); },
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
      .then(r => { if (r.status === 404) return null; if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer().then(b => this.ctx.decodeAudioData(b)); })
      .then(buf => (m.bufs[name] = buf), e => { console.warn('music:', name, 'did not load:', e.message); return undefined; }) // null: there is no such track. undefined: ask again later
      .finally(() => { delete m.loading[name]; });
  },
  _cue() {
    const m = this.mus, want = this.on && m.on ? m.want : null; if (want === m.name) return;
    m.name = want; if (!want) return this._fadeOut();
    // a machine with no theme of its own (a newly installed pack, say) gets the hall track; if that is playing it just goes on
    this._load(want).then(async buf => {
      let track = want; if (!buf) { track = FALLBACK; const q = await this._load(FALLBACK); if (buf === undefined || !q) setTimeout(() => { if (m.name === want) { m.name = null; this._cue(); } }, 8000); buf = q; }
      if (!buf || m.name !== want || m.voice?.name === track) return; this._fadeOut(); this._start(track, buf);
    });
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
  // size: of the ball, 1 is a normal one. Small ones tinkle, big ones clonk
  hit(kind, speed, x = 0, size = 1) {
    if (!this.on || this.budget-- <= 0) return;
    const t = this.ctx.currentTime, v = Math.min(1, speed / 300), p = 1 / size, l = Math.sqrt(size);
    if (kind === 'pin') { this._osc('triangle', (2400 + Math.random() * 1600) * p, t, 0.05 * l, (0.05 * v + 0.01) * l, 1800 * p); if (size > 1.2) this._osc('sine', 300 + Math.random() * 60, t, 0.09, 0.07 * v, 150); }
    else if (kind === 'bumper') this._osc('square', 900 + Math.random() * 200, t, 0.06, 0.05 * v + 0.01, 500);
    else if (kind === 'wind') this._osc('triangle', 3200, t, 0.03, 0.03 * v);
    else if (kind === 'ball') this._osc('sine', (3600 + Math.random() * 800) * p, t, 0.04 * l, 0.04 * v);
    else if (kind === 'pop') { this._osc('square', 170, t, 0.09, 0.05, 520); this._osc('sine', 880, t, 0.12, 0.06, 1320); } // spring bumper
    else if (kind === 'bell') [[1, 0.9, 0.05], [2.76, 0.45, 0.025], [5.4, 0.2, 0.014]].forEach(([k, d, g]) => this._osc('sine', 1976 * k * (1 + Math.abs(x % 1) * 0.02), t, d, g * (0.5 + v)));
    else if (kind === 'wood') this._wood(t, 0.03 + 0.05 * v);
    else this._noise(t, 0.04, 0.05 * v, 1800, 2);
  },
  _wood(t, g) { this._osc('triangle', 640 + Math.random() * 60, t, 0.07, g, 520); this._osc('sine', 1010, t, 0.04, g * 0.6); this._noise(t, 0.025, g, 1300, 2); },
  knock(speed) { if (!this.on) return; this._wood(this.ctx.currentTime, Math.min(0.22, 0.05 * speed)); }, // bamboo against stone
  cannon() { if (!this.on) return; const t = this.ctx.currentTime; this._osc('sine', 150, t, 0.4, 0.3, 42); this._noise(t, 0.28, 0.22, 420, 0.6, 'lowpass'); this._noise(t, 0.06, 0.12, 2400, 0.8); },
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
  land(n) { // won or bought balls dropping into the tray
    if (!this.on) return; const t = this.ctx.currentTime;
    for (let i = 0; i < Math.min(n, 3) && this.budget-- > 0; i++) { const tt = t + Math.random() * 0.03; this._noise(tt, 0.04, 0.035, 2600 + Math.random() * 3200, 3); this._osc('sine', 3100 + Math.random() * 2300, tt, 0.035, 0.018); }
  },
  spinTick() { if (!this.on) return; this._osc('square', 700, this.ctx.currentTime, 0.02, 0.025); },
  stop() { if (!this.on) return; const t = this.ctx.currentTime; this._osc('square', 330, t, 0.1, 0.07, 160); },
  reach() { if (!this.on) return; const t = this.ctx.currentTime; for (let i = 0; i < 6; i++) this._osc('sawtooth', 220 * Math.pow(1.19, i), t + i * 0.09, 0.2, 0.05); },
  thunder() { if (!this.on) return; const t = this.ctx.currentTime; this._noise(t, 0.07, 0.22, 2600, 0.5); this._noise(t + 0.05, 0.3, 0.14, 700, 0.6); this._noise(t + 0.06, 1.5, 0.5, 110, 0.5, 'lowpass'); this._osc('sawtooth', 74, t, 0.8, 0.06, 32); },
  door(open) { if (!this.on) return; const t = this.ctx.currentTime; this._osc('square', open ? 180 : 260, t, 0.15, 0.06, open ? 360 : 120); this._noise(t, 0.12, 0.06, 900, 1); },
  fanfare() {
    if (!this.on) return; const t = this.ctx.currentTime, n = [523, 659, 784, 1047, 784, 1047, 1319];
    n.forEach((f, i) => { this._osc('square', f, t + i * 0.11, 0.22, 0.07); this._osc('triangle', f / 2, t + i * 0.11, 0.22, 0.09); });
    this._noise(t, 0.6, 0.05, 6000, 0.5, 'highpass');
  },
  // ---- what no pachinko hall sounds like
  orbit(n) { if (!this.on) return; const t = this.ctx.currentTime, f = 196 * Math.pow(2, [0, 3, 7, 10, 14, 17][Math.min(5, n - 1)] / 12); this._osc('sine', f, t, 0.9, 0.1, f * 1.01); this._osc('triangle', f * 2, t, 0.5, 0.04); this._osc('sine', f * 3.01, t + 0.04, 0.3, 0.02); },
  // the laser harp: string k (0 the lowest). kind 1: a note of the tune, 0: only touched in passing, 0.5: in a jackpot
  note(k, kind = 1, bright = kind === 0.5) {
    if (!this.on) return; const t = this.ctx.currentTime, f = 261.6 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][k % 10] / 12); if (!kind) { this._osc('triangle', f, t, 0.07, 0.09, f * 0.97); this._noise(t, 0.03, 0.05, f * 3, 3); return; }
    const c = this.ctx, q = c.createBiquadFilter(), g = c.createGain(), dur = bright ? 0.7 : 1.5; q.type = 'lowpass'; q.Q.value = 5; q.frequency.setValueAtTime(Math.min(9000, f * (bright ? 14 : 9)), t); q.frequency.exponentialRampToValueAtTime(f * 1.4, t + dur * 0.6); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(bright ? 0.1 : 0.12, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); q.connect(g).connect(this.master);
    for (const d of [-5, 4]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(q); o.start(t); o.stop(t + dur + 0.05); } this._osc('sine', f * 2, t, dur * 0.5, 0.03);
  },
  // the drop, bar by bar: kick, clap, hats, a bass that follows the chords, and the tune the balls have played. Each bar starts where the last one ended
  bar(n, line, bpm, open = true) {
    if (!this.on) return; const c = this.ctx, len = 240 / bpm, now = c.currentTime + 0.03; if (!this.band || n === 0) { this.hush(); this.band = c.createGain(); this.band.gain.value = 0.8; this.band.connect(this.master); this.barT = now; } if (Math.abs(this.barT - now) > 0.12) this.barT = now;
    const t = this.barT, e = len / 8, keep = this.master; this.barT += len; this.master = this.band; const root = [65.4, 55, 87.3, 98][n % 4], tone = k => 261.6 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][k % 10] / 12);
    for (let i = 0; i < 4; i++) { this._osc('sine', 150, t + i * 2 * e, 0.3, 0.4, 42); this._noise(t + i * 2 * e, 0.02, 0.12, 3000, 0.7); this._noise(t + (i * 2 + 1) * e, 0.05, 0.09, 9000, 0.8, 'highpass'); if (i % 2) this._noise(t + i * 2 * e, 0.16, 0.22, 1700, 0.9); }
    for (let i = 0; i < 8; i++) if (i % 2 || i === 0) this._osc('sawtooth', root * (i === 7 ? 1.5 : 1), t + i * e, e * 0.8, 0.13); for (const f of [2, 3, 4]) this._osc('triangle', root * f * (f === 3 ? 1 : 1), t, len * 0.95, 0.035);
    (line || []).forEach((k, i) => { if (i < 8) this._osc('square', tone(k), t + i * e, e * 0.7, 0.045); }); this.master = keep;
  },
  hush() { const b = this.band; if (!b) return; this.band = null; b.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12); setTimeout(() => b.disconnect(), 900); },
  // the forge: ice under a hot ball, the hammer, the bellows, and the vault freezing over
  hiss(q = 0.5) { if (!this.on) return; const t = this.ctx.currentTime; this._noise(t, 0.25 + q * 0.5, 0.05 + q * 0.1, 6200, 0.6, 'highpass'); this._noise(t, 0.12, 0.05, 2400, 1.5); },
  hammer() { if (!this.on) return; const t = this.ctx.currentTime; this._osc('sine', 72, t, 0.9, 0.6, 30); this._noise(t, 0.05, 0.4, 2600, 0.6); this._noise(t, 0.5, 0.16, 180, 0.5, 'lowpass'); [1180, 1873, 2911, 4205].forEach((f, i) => this._osc('sine', f, t, 1.5 - i * 0.28, 0.07 - i * 0.012, f * 0.998)); },
  whoosh() { if (!this.on) return; const t = this.ctx.currentTime; this._noise(t, 0.9, 0.2, 420, 0.7); this._noise(t + 0.1, 1.2, 0.12, 160, 0.6, 'lowpass'); },
  freeze() { if (!this.on) return; const t = this.ctx.currentTime; for (let i = 0; i < 9; i++) this._osc('sine', 2100 + Math.random() * 2600, t + i * 0.05, 0.18, 0.03); this._noise(t, 0.6, 0.05, 7000, 1, 'highpass'); },
  // a ball of a giant's machine against a nail like a column. k: how hard, 0 to 1
  clonk(k) { if (!this.on) return; const t = this.ctx.currentTime, f = 82 + Math.random() * 26; this._osc('sine', f, t, 0.5, 0.05 + 0.13 * k, f * 0.6); this._osc('triangle', f * 5.4, t, 0.22, 0.012 + 0.03 * k, f * 5.1); this._osc('sine', f * 9.7, t, 0.12, 0.008 + 0.016 * k); this._noise(t, 0.05, 0.03 * k, 500, 1); },
  // small, normal, giant: a slide whistle up or down, bubbles, three notes of the sorter
  resize(up) { if (!this.on) return; const t = this.ctx.currentTime; this._osc('triangle', up ? 1100 : 420, t, 0.26, 0.11, up ? 190 : 2300); this._osc('sine', up ? 550 : 840, t + 0.03, 0.24, 0.08, up ? 80 : 4600); },
  burst(up) { if (!this.on) return; const t = this.ctx.currentTime; if (up) { this._osc('sine', 260, t, 0.3, 0.2, 60); this._noise(t, 0.18, 0.1, 300, 0.8, 'lowpass'); } else for (let i = 0; i < 4; i++) this._osc('sine', 2300 + i * 500 + Math.random() * 300, t + i * 0.022, 0.07, 0.05, 3600); },
  blub() { if (!this.on) return; const t = this.ctx.currentTime; for (let i = 0; i < 3; i++) this._osc('sine', 260 + i * 90, t + i * 0.06, 0.1, 0.09, 620 + i * 160); },
  pop() { if (!this.on) return; const t = this.ctx.currentTime; this._osc('sine', 900, t, 0.06, 0.12, 2600); this._noise(t, 0.03, 0.08, 3200, 1); },
  bin(k, full) { if (!this.on) return; const t = this.ctx.currentTime, f = [1568, 1046.5, 523.25][k]; for (const [q, d, g] of [[1, 0.5, 0.13], [2.76, 0.2, 0.05], [5.4, 0.1, 0.025]]) this._osc('sine', f * q, t, d * (1 + k * 0.4), g); if (full) this._osc('sine', f * 1.5, t + 0.09, 0.4, 0.09); },
  swap(k) { if (!this.on) return; const t = this.ctx.currentTime; this._osc('square', 180, t, 0.05, 0.05, 120); this._osc('sine', k > 0 ? 440 : 660, t + 0.05, 0.2, 0.06, k > 0 ? 660 : 440); this._noise(t, 0.3, 0.05, 900, 2); },
  portal() { if (!this.on) return; const t = this.ctx.currentTime; this._osc('sine', 300, t, 0.16, 0.12, 1500); this._osc('sine', 1500, t + 0.1, 0.22, 0.1, 420); this._noise(t, 0.2, 0.05, 2600, 1.2); },
  swallow() { if (!this.on) return; const t = this.ctx.currentTime; this._osc('sine', 420, t, 0.55, 0.22, 38); this._noise(t, 0.35, 0.08, 300, 0.8, 'lowpass'); },
  nova() { if (!this.on) return; const t = this.ctx.currentTime; this._osc('sine', 90, t, 1.8, 0.45, 26); this._noise(t, 1.6, 0.3, 240, 0.4, 'lowpass'); this._noise(t, 0.5, 0.16, 5200, 0.5, 'highpass'); [523, 784, 1175, 1568].forEach((f, i) => this._osc('sine', f, t + 0.12 + i * 0.05, 1.6, 0.05)); },
  // ---- the second series of machines that no hall has
  // a key turns one notch (k: how far the spring is wound, 0 to 1)
  tick(k = 0) { if (!this.on) return; const t = this.ctx.currentTime; this._osc('square', 1500 + 1100 * k, t, 0.025, 0.03, 800); this._osc('sine', 330 * Math.pow(2, k), t + 0.01, 0.16, 0.05); },
  // time runs back for T seconds: a tape pulled the wrong way, a scale climbing, and a bell where it stops
  rewind(T = 2) { if (!this.on) return; const t = this.ctx.currentTime; this._osc('sawtooth', 60, t, T, 0.06, 480); this._osc('sine', 120, t, T, 0.1, 960); this._noise(t, T, 0.05, 2600, 0.8); for (let i = 0; i < 10; i++) this._osc('triangle', 330 * Math.pow(2, [0, 2, 4, 7, 9][i % 5] / 12 + Math.floor(i / 5)), t + T * i / 11, 0.16, 0.035); [784, 1175, 1568].forEach((f, i) => this._osc('sine', f, t + T + i * 0.05, 1.3, 0.05)); },
  memory(n = 1) { if (!this.on) return; const t = this.ctx.currentTime, f = 523 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][(n - 1) % 8] / 12); this._osc('sine', f, t, 1.1, 0.09); this._osc('sine', f * 2.01, t + 0.02, 0.7, 0.035); this._osc('triangle', f * 1.5, t + 0.09, 0.5, 0.03); },
  // a ball is drawn into the pipe of the ring
  pipe(dir = 1) { if (!this.on) return; const t = this.ctx.currentTime; this._osc('sine', dir > 0 ? 220 : 277, t, 0.5, 0.11, dir > 0 ? 660 : 831); this._noise(t, 0.35, 0.07, 1800, 1.2); },
  // two met head-on: a crack, a deep thud and gold dust ringing
  smash(auto) { if (!this.on) return; const t = this.ctx.currentTime, g = auto ? 0.6 : 1; this._noise(t, 0.05, 0.4 * g, 5200, 0.6, 'highpass'); this._osc('sine', 150, t, 0.7, 0.4 * g, 32); this._noise(t, 0.5, 0.2 * g, 420, 0.5, 'lowpass'); for (let i = 0; i < 7; i++) this._osc('sine', 1568 * Math.pow(2, [0, 4, 7, 11, 14, 16, 19][i] / 12), t + 0.05 + i * 0.035, 0.9, 0.028 * g); },
  // a bounty brought in: three chords on a muted horn, swung, each catch a step further round the changes
  caught(n = 0) {
    if (!this.on) return; const t = this.ctx.currentTime, root = [146.8, 196, 130.8, 220][n % 4], chords = [[0, 3, 7, 10, 14], [0, 4, 10, 14, 21], [0, 4, 7, 11, 14], [0, 3, 7, 10, 17]][n % 4], at = [0, 0.16, 0.24, 0.4, 0.48];
    chords.forEach((s, i) => { const f = root * 2 * Math.pow(2, s / 12); this._osc('sawtooth', f, t + at[i], 0.2, 0.045, f * 0.995); this._osc('sine', f, t + at[i], 0.26, 0.06); }); this._osc('sine', root / 2, t, 0.55, 0.16); this._osc('sine', root / 2 * 1.5, t + 0.4, 0.4, 0.12); this._noise(t, 0.09, 0.06, 6000, 0.7, 'highpass'); this._noise(t + 0.24, 0.07, 0.05, 6000, 0.7, 'highpass'); this._noise(t + 0.4, 0.09, 0.06, 6000, 0.7, 'highpass');
  },
  // a ball wakes: breath in, then it is off
  wake() { if (!this.on) return; const t = this.ctx.currentTime; this._noise(t, 0.5, 0.1, 700, 0.9); this._osc('sawtooth', 110, t, 0.5, 0.06, 440); this._osc('sine', 220, t, 0.6, 0.12, 880); this._osc('sine', 1320, t + 0.3, 0.6, 0.04, 1760); },
  crest(n = 0) { if (!this.on) return; const t = this.ctx.currentTime, f = 196 * Math.pow(2, Math.min(n, 12) / 12); this._osc('sine', f, t, 1.4, 0.2); this._osc('sine', f * 1.5, t, 1.1, 0.1); this._osc('sine', f * 2.76, t, 0.5, 0.05); this._noise(t, 0.12, 0.12, 900, 0.8); },
  // a ball freezes to the crystal: glass, higher the further out it is
  frost(depth = 1) { if (!this.on) return; const t = this.ctx.currentTime, f = 880 * Math.pow(2, [0, 2, 5, 7, 9, 12, 14, 17, 19][Math.min(8, Math.floor(depth / 2.5))] / 12); this._osc('sine', f, t, 0.5, 0.06); this._osc('sine', f * 2.4, t, 0.18, 0.03); this._noise(t, 0.03, 0.08, 7000, 1.5, 'highpass'); },
  shatter() { if (!this.on) return; const t = this.ctx.currentTime; this._osc('sine', 80, t, 1.2, 0.4, 28); this._noise(t, 0.12, 0.45, 4200, 0.5, 'highpass'); for (let i = 0; i < 26; i++) { const u = t + 0.03 + Math.random() * 1.7; this._osc('sine', 1800 + Math.random() * 5200, u, 0.25 + Math.random() * 0.4, 0.03); if (i % 3 === 0) this._noise(u, 0.05, 0.14, 5000 + Math.random() * 3000, 1.2, 'highpass'); } },
  // a great bell: a strike, and the partials of cast bronze ringing down (e: how hard it swung)
  toll(e = 1) { if (!this.on) return; const t = this.ctx.currentTime, g = Math.min(1, 0.55 + e * 0.25), f = 196; this._noise(t, 0.03, 0.3 * g, 2600, 0.7, 'bandpass'); [[0.5, 0.2, 3.2], [1, 0.26, 2.8], [1.19, 0.16, 2.2], [1.5, 0.1, 1.8], [2, 0.12, 1.5], [2.51, 0.06, 1.1], [3.01, 0.045, 0.8], [4.17, 0.03, 0.5]].forEach(([r, a, d]) => this._osc('sine', f * r, t, d, a * g)); },
  press() { if (!this.on) return; const t = this.ctx.currentTime; this._osc('sine', 110, t, 0.16, 0.35, 55); this._noise(t, 0.05, 0.3, 700, 0.8, 'lowpass'); this._noise(t + 0.08, 0.22, 0.12, 5200, 0.6, 'highpass'); },
  assemble() { if (!this.on) return; const t = this.ctx.currentTime; [392, 494, 587, 784].forEach((f, i) => this._osc('triangle', f, t + i * 0.07, 0.4, 0.09)); this._noise(t, 0.3, 0.1, 1800, 0.5, 'bandpass'); },
  freedom(n = 1) { if (!this.on) return; const t = this.ctx.currentTime, f = 392 * Math.pow(2, [0, 4, 7, 12, 16][Math.max(0, Math.min(4, n - 1))] / 12); this._osc('triangle', f, t, 0.7, 0.14); this._osc('sine', f * 2, t + 0.06, 0.6, 0.07); this._osc('sine', f * 1.5, t + 0.12, 0.5, 0.05); },
  redress() { if (!this.on) return; const t = this.ctx.currentTime; this._osc('sine', 140, t, 0.12, 0.4, 70); this._noise(t, 0.04, 0.35, 1200, 0.8, 'lowpass'); [523, 659, 784].forEach((f, i) => this._osc('triangle', f, t + 0.12 + i * 0.09, 0.5, 0.09)); },
  roll(time) { if (!this.on) return; const t = this.ctx.currentTime; this._osc('sawtooth', 44, t, time * 0.45, 0.09, 88); this._osc('sawtooth', 88, t + time * 0.55, time * 0.45, 0.09, 44); this._noise(t, time * 0.5, 0.07, 160, 0.7, 'lowpass'); this._noise(t + time * 0.5, time * 0.5, 0.07, 160, 0.7, 'lowpass'); },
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
