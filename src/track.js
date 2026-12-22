// Play-test log: one record per ball (shot power, what it touched, where it ended, what it paid) plus session
// notes (buys, cash-outs, spins, payouts). Kept in memory, mirrored to localStorage, exportable as JSON or CSV.
const KEY = 'pachinko.playlog.v1', KEEP = 4000, MAX = 60000;
const r1 = n => Math.round(n * 10) / 10, r2 = n => Math.round(n * 100) / 100;

class Track {
  constructor() {
    this.balls = []; this.notes = []; this.open = new Map(); this.seq = 1; this.t0 = Date.now(); this.dirty = false; this.ctx = { machine: '' };
    this.web = typeof document !== 'undefined'; // tune.mjs and other Node scripts import the game without a browser
    if (!this.web) return;
    try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) { this.balls = s.balls || []; this.notes = s.notes || []; this.seq = s.seq || this.balls.length + 1; } } catch { /* a corrupt log is dropped */ }
    { addEventListener('pagehide', () => this.save()); setInterval(() => { if (this.dirty) this.save(); }, 15000); }
  }
  now() { return r2((Date.now() - this.t0) / 1000); }
  key(game, ball) { return game.uid + ':' + ball; }
  // a new ball left the tray
  shot(game, ball, power, v) {
    const b = { n: this.seq++, at: new Date().toISOString(), model: game.model.id, machine: this.ctx.machine, power: r2(power), v: r1(v), mode: String(game.mode ?? ''), ev: [], stuck: [], rehits: 0 };
    this.open.set(this.key(game, ball), b); this.balls.push(b); if (this.balls.length > MAX) this.balls.splice(0, this.balls.length - MAX); this.dirty = true;
  }
  // every sim event that names a ball
  event(game, e, pay = 0) {
    const b = this.open.get(this.key(game, e.ball)); if (!b) return;
    const dt = r2(e.life ?? 0); // seconds of ball time since it was shot
    if (e.t === 'rehit') { b.rehits++; b.ev.push([dt, 'rehit']); }
    else if (e.t === 'bump') { b.bumps = (b.bumps || 0) + 1; b.ev.push([dt, 'bump', r1(e.x), r1(e.y)]); }
    else if (e.t === 'stuck') { b.stuck.push([r1(e.x), r1(e.y)]); b.ev.push([dt, 'stuck', r1(e.x), r1(e.y)]); }
    else if (e.t === 'out' || e.end) {
      b.end = e.t === 'out' ? 'out' : e.id; b.x = r1(e.x); b.y = r1(e.y); b.pay = pay; b.pins = e.pins; b.peak = e.peak; b.slowMax = e.slowMax; b.life = e.life;
      this.open.delete(this.key(game, e.ball));
    } else b.ev.push(e.accept === undefined ? [dt, e.id] : [dt, e.id, e.accept ? 'accepted' : 'rejected']);
    this.dirty = true;
  }
  note(type, data = {}) { this.notes.push({ at: new Date().toISOString(), type, machine: this.ctx.machine, ...data }); if (this.notes.length > MAX) this.notes.shift(); this.dirty = true; }
  clear() { this.balls = []; this.notes = []; this.open.clear(); this.seq = 1; this.save(); }
  data() { return { exported: new Date().toISOString(), balls: this.balls, notes: this.notes }; }
  save() { if (!this.web) return; try { const d = this.data(); localStorage.setItem(KEY, JSON.stringify({ seq: this.seq, balls: d.balls.filter(b => b.end).slice(-KEEP), notes: d.notes.slice(-KEEP) })); this.dirty = false; } catch { /* storage full or unavailable: keep the in-memory log */ } }
  csv() {
    const cols = ['n', 'at', 'model', 'machine', 'mode', 'power', 'v', 'end', 'pay', 'life', 'pins', 'peak', 'slowMax', 'rehits', 'bumps', 'x', 'y', 'events', 'stuck'];
    const q = v => { v = v === undefined ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return [cols.join(',')].concat(this.balls.map(b => cols.map(c => q(c === 'events' ? b.ev.map(e => e.slice(1).join(':') + '@' + e[0]).join(' ') : c === 'stuck' ? b.stuck.map(s => s.join(':')).join(' ') : b[c])).join(','))).join('\n');
  }
  // rolled-up numbers for the review panel
  summary() {
    const out = {};
    for (const b of this.balls) {
      if (!b.end) continue;
      const m = out[b.model] || (out[b.model] = { shots: 0, pay: 0, life: 0, pins: 0, ends: {}, power: {}, stuck: {}, stuckBalls: 0, touched: {} });
      if (b.end === 'return') { m.fellBack = (m.fellBack || 0) + 1; const kb = Math.min(9, Math.floor(b.power * 10)), q = m.power[kb] || (m.power[kb] = { n: 0, pay: 0, ret: 0, start: 0 }); q.ret++; continue; } // refunded, so not a played ball
      m.shots++; m.pay += b.pay || 0; m.life += b.life || 0; m.pins += b.pins || 0; m.ends[b.end] = (m.ends[b.end] || 0) + 1;
      const k = Math.min(9, Math.floor(b.power * 10)), pb = m.power[k] || (m.power[k] = { n: 0, pay: 0, ret: 0, start: 0 }); pb.n++; pb.pay += b.pay || 0; if (b.end === 'start') pb.start++;
      if (b.stuck.length) m.stuckBalls++; for (const s of b.stuck) { const sk = Math.round(s[0]) + ', ' + Math.round(s[1]); m.stuck[sk] = (m.stuck[sk] || 0) + 1; }
      for (const e of new Set(b.ev.map(e => e[1]))) m.touched[e] = (m.touched[e] || 0) + 1;
    }
    return out;
  }
}
export const track = new Track();
