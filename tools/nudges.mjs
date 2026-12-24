// node tools/nudges.mjs [balls=10000] [ids] [play balls] [--spots] [--why] [--off]
// Anti-stall nudges per ball, two ways:
//   study  pulls spread evenly over the playable range, balls do not collide, doors as at rest (same as paths.mjs)
//   play   the full rules through Game: balls collide, tulips and the attacker open and shut
// The detector in physics.js (almost still for 0.35 s) is the yardstick: fix boards, do not loosen it.
import { Sim } from '../src/physics.js';
import { MODELS, ORDER } from './load.mjs';
import { launchSpin, launchSpeed, PULL_MIN, Game, Player } from '../src/game.js';
import { play } from './play.mjs';
const args = process.argv.slice(2).filter(a => !a.startsWith('--')), SP = process.argv.includes('--spots');
const N = +args[0] || 10000, PN = +args[2] || Math.min(N, 5000), OFF = process.argv.includes('--off'), ids = args[1] ? args[1].split(',') : ORDER;
const add = (m, e) => { const k = (Math.round(e.x * 2) / 2) + ',' + (Math.round(e.y * 2) / 2); m.set(k, (m.get(k) || 0) + 1); };
// what a nudged ball was leaning on (--why)
const WHY = process.argv.includes('--why'), why = new Map();
function touching(sim, x, y, ball) {
  const o = [], i0 = sim.bid.indexOf(ball), R = i0 < 0 ? 0.55 : sim.br[i0], name = i0 < 0 || !sim.odd ? '' : sim.matter[sim.form[i0]].name ?? 'form ' + sim.form[i0]; // (a machine may have balls of several sizes)
  for (const s of sim.segs) { if (!s.enabled) continue; const ex = s.bx - s.ax, ey = s.by - s.ay; let t = ((x - s.ax) * ex + (y - s.ay) * ey) / (ex * ex + ey * ey); t = t < 0 ? 0 : t > 1 ? 1 : t; if (Math.hypot(s.ax + ex * t - x, s.ay + ey * t - y) < R + s.r + 0.03) o.push(`${s.group || 'rail'}[${s.ax.toFixed(1)},${s.ay.toFixed(1)}→${s.bx.toFixed(1)},${s.by.toFixed(1)}]`); }
  for (const c of sim.circs) if (Math.hypot(c.x - x, c.y - y) < R + c.r + 0.03) o.push(`${c.r > 0.3 ? 'bumper' : 'nail'}(${c.x.toFixed(2)},${c.y.toFixed(2)})`);
  for (const m of sim.wm) if (Math.hypot(m.x - x, m.y - y) < m.len + 0.8) o.push(`windmill(${m.x},${m.y})`);
  for (const m of sim.movers) { const dx = x - m.x, dy = y - m.y, u = dx * m.c + dy * m.s, v = dy * m.c - dx * m.s; if (m.segs.some(s => { const ex = s.bx - s.ax, ey = s.by - s.ay; let t = ((u - s.ax) * ex + (v - s.ay) * ey) / s.l2; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(s.ax + ex * t - u, s.ay + ey * t - v) < R + 0.03 + s.r; }) || m.circs.some(c => Math.hypot(c.x - u, c.y - v) < R + 0.03 + c.r)) o.push(`moving part ${m.id}`); }
  let k = 0; if (!sim.noBB) for (let i = 0; i < sim.n; i++) { const d = Math.hypot(sim.x[i] - x, sim.y[i] - y); if (d > 0.01 && d < R + sim.br[i] + 0.06) k++; } if (k) o.push('ball'.repeat(1) + '×' + k);
  return (name ? name + ': ' : '') + (o.join(' + ') || 'nothing');
}
const top = m => [...m].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `(${k})x${n}`).join(' ');
function study(M, nudge = true) {
  const L = M.layout(), sim = new Sim(L, { cap: N + 8, noBB: true, nudge }), lc = L.launch, spots = new Map(); let n = 0, t = 0, stuck = 0;
  for (let k = 0; k < N; k++) { const v = launchSpeed(L, PULL_MIN + 0.005 + (1 - PULL_MIN - 0.005) * k / (N - 1)); sim.spawn(lc.x, lc.y, lc.dirx * v, lc.diry * v, launchSpin(L, v)); }
  while (sim.loose && t < 90) { sim.step(1 / 720); t += 1 / 720; for (const e of sim.events) { if (e.t === 'bump') { n++; add(spots, e); if (WHY) { const w = 'study ' + touching(sim, e.x, e.y, e.ball); why.set(w, (why.get(w) || 0) + 1); } } else if (e.t === 'stuck') stuck++; } sim.events.length = 0; sim.hits.length = 0; }
  return { n, stuck, left: sim.loose, spots };
}
function full(M, nudge = true) {
  const spots = new Map(); let n = 0, stalls = 0; const step = Sim.prototype.step;
  Sim.prototype.step = function (dt) { const k = this.events.length; step.call(this, dt); for (let i = k; i < this.events.length; i++) if (this.events[i].t === 'stuck') { stalls++; if (WHY && !nudge) { const w = 'stall ' + touching(this, this.events[i].x, this.events[i].y, this.events[i].ball); why.set(w, (why.get(w) || 0) + 1); } } else if (this.events[i].t === 'bump') { n++; add(spots, this.events[i]); if (WHY) { const w = 'play  ' + touching(this, this.events[i].x, this.events[i].y, this.events[i].ball); why.set(w, (why.get(w) || 0) + 1); } } };
  let st; try { st = play(M, PN, [0.25, 0.95], { nudge }); } finally { Sim.prototype.step = step; }
  return { n, spots, st, stalls };
}
for (const id of ids) {
  if (OFF) { // nudge switched off: nothing rescues a ball, so whatever is left on the board at the end is truly trapped
    const a = study(MODELS[id], false), b = full(MODELS[id], false);
    console.log(`${id.padEnd(9)} nudge OFF   study: trapped ${a.left} of ${N}, sat still >1 s ${a.stuck}   play: trapped ${b.st.stuck} of ${b.st.shots}, sat still >1 s ${b.stalls}`); if (WHY) { for (const [w, k] of [...why].sort((a, b) => b[1] - a[1]).slice(0, 8)) console.log(`   ${String(k).padStart(4)}  ${w}`); why.clear(); } continue;
  }
  const a = study(MODELS[id]), b = full(MODELS[id]), pa = a.n / N * 100, pb = b.n / b.st.shots * 100;
  console.log(`${id.padEnd(9)} study ${pa.toFixed(2)}% (${a.n}/${N}, stalls ${a.stuck}, left ${a.left})   play ${pb.toFixed(2)}% (${b.n}/${b.st.shots}, left ${b.st.stuck}${b.st.timeout ? ' TIMEOUT' : ''}) payback ${Math.round(b.st.won / b.st.shots * 100)}% hits ${b.st.hits}`);
  if (SP) console.log('   study', top(a.spots), '\n   play ', top(b.spots));
  if (WHY) { for (const [w, k] of [...why].sort((a, b) => b[1] - a[1]).slice(0, 14)) console.log(`   ${String(k).padStart(4)}  ${w}`); why.clear(); }
}
