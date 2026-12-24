// node tools/parts.mjs [part ...] [--draw folder]
// Does every moving part do its job? Each one is put on an empty board, real balls are dropped on it, and what they did is
// checked against what the part is for. Run it after touching src/physics.js or src/layout.js. --draw saves a plan of each.
// Every part runs in its own process, side by side.
import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { availableParallelism, setPriority } from 'node:os';
import { Sim } from '../src/physics.js'; import { buildLayout } from '../src/layout.js'; import { planSvg, dot, draw } from './view.mjs';
const args = process.argv.slice(2), di = args.indexOf('--draw'), OUT = di >= 0 ? args.splice(di, 2)[1] : null;
// drop n balls at (x ± spread, y), `gap` seconds apart, and tally where they end
function run(el, { n = 200, x = 0, y = 12, spread = 0, gap = 0.6, vx = 0, vy = 0, gravity = 400, extra = [], each, tail = 25 } = {}) {
  const L = buildLayout({ frame: { type: 'arch' }, elements: [el, ...extra], nails: [] }, { gravity }), sim = new Sim(L), got = {}, log = []; let k = 0, t = 0, pts = '', dots = 0, maxV = 0;
  while (t < n * gap + tail) {
    if (process.cpuUsage().user > 40e6) throw new Error(`used 40 s of processor time with ${sim.n} balls on the board at t = ${t.toFixed(0)} s: something is piling up`);
    if (k < n && t >= k * gap) { sim.spawn(x + (Math.random() - 0.5) * 2 * spread, y, vx, vy); k++; }
    each?.(sim, t); sim.step(1 / 720); t += 1 / 720;
    for (const e of sim.events) { const key = e.t === 'sensor' ? e.id : e.t; got[key] = (got[key] || 0) + 1; log.push({ ...e, at: t }); }
    sim.events.length = 0; sim.hits.length = 0;
    if (OUT && dots < 30000 && Math.round(t * 720) % 10 === 0) for (let i = 0; i < sim.n; i++) { pts += dot(sim.x[i], sim.y[i]); dots++; }
    for (let i = 0; i < sim.n; i++) { const v = Math.hypot(sim.vx[i], sim.vy[i]); if (v > maxV) maxV = v; if (!Number.isFinite(sim.x[i] + sim.y[i])) throw new Error('a ball position is not a number'); }
    if (k >= n && sim.loose === 0) break;
  }
  if (OUT) draw(planSvg(L, sim, pts), `${OUT}/${el.type}.png`);
  return { got, log, sim, n, left: sim.loose, held: sim.n - sim.loose, maxV, sum: re => Object.entries(got).filter(([k]) => re.test(k)).reduce((a, [, v]) => a + v, 0) };
}
const near = (v, want, tol) => Math.abs(v - want) <= tol, pc = (a, b) => Math.round(a / b * 100) + '%';
const PARTS = {
  hane() { // shut wings keep every ball out; open ones scoop most in; the gold notch takes about its share
    const el = { type: 'hane', id: 'h', x: 0, y: 0, notches: 5 }, wings = on => s => { s.mover('hL').on = s.mover('hR').on = on; };
    const shut = run(el, { n: 120, x: 7.4, y: 10, spread: 2, gap: 0.3, each: wings(false) }), open = run(el, { n: 400, x: 7.4, y: 10, spread: 1.6, gap: 0.5, each: wings(true) }), v = open.got.hV || 0, all = v + open.sum(/^hLose/);
    return [[shut.sum(/^hV|^hLose/) === 0, `shut wings let ${shut.sum(/^hV|^hLose/)} of 120 in`], [all > 260, `open wings caught ${pc(all, 400)}`], [near(v / all, 0.2, 0.07), `gold notch took ${pc(v, all)} (a fifth expected)`], [shut.left + open.left === 0, `${shut.left + open.left} balls left hanging`]];
  },
  rotor() {
    const r = run({ type: 'rotor', id: 'r', x: 0, y: 0, prizes: [{ role: 'vzone' }, {}, {}, {}, {}, {}] }, { n: 400, x: 0, spread: 1.6, y: 9, gap: 0.7 }), all = r.sum(/^r\d/);
    return [[all > 360, `${pc(all, 400)} ended in a notch`], [near((r.got.r0 || 0) / all, 1 / 6, 0.06), `notch 0 took ${pc(r.got.r0 || 0, all)}`], [r.left === 0, `${r.left} left hanging`]];
  },
  lift() { // balls dropped in the trough come out high on the other side
    const r = run({ type: 'lift', id: 'l', x: 0, y: 0 }, { n: 60, x: -4.7, y: 3, spread: 0.8, gap: 1.1, tail: 40 }), up = r.got.lUp || 0, right = r.log.filter(e => e.t === 'out' && e.x > 0).length;
    return [[up >= 50, `${pc(up, 60)} were carried to the top`], [right >= up - 1, `${right} of those ${up} thrown off to the right`], [r.left === 0, `${r.left} left on the wheel`], [r.maxV < 330, `fastest ball ${r.maxV.toFixed(0)} cm/s`]];
  },
  tipper() { // tips when the right number is in, every time, and empties itself
    const out = []; for (const count of [3, 4, 5, 6]) {
      const r = run({ type: 'tipper', id: 't', x: 0, y: 0, count }, { n: count * 6, x: { 3: 2, 4: 2.7, 5: 3.35, 6: 4 }[count], y: 5, gap: 3.4, tail: 6 }), dumps = r.log.filter(e => e.t === 'out').length, tips = r.log.filter(e => e.t === 'knock' && e.side === 'hi' && e.speed > 1.3).length;
      out.push([tips >= 5 && dumps === tips * count, `takes ${count}: tipped ${tips} times in ${count * 6} balls, poured out ${dumps}`]);
    } return out;
  },
  seesaw() { const r = run({ type: 'seesaw', id: 's', x: 0, y: 0 }, { n: 300, spread: 2.6, y: 8, gap: 0.35 }), L = r.log.filter(e => e.t === 'out' && e.x < 0).length; return [[r.left === 0, `${r.left} left on the beam`], [near(L / 300, 0.5, 0.15), `${pc(L, 300)} went left`]]; },
  cannon() { const r = run({ type: 'cannon', id: 'c', x: -8, y: -6 }, { n: 80, x: -10.4, y: 1, spread: 0.5, gap: 1.5 }), up = r.log.filter(e => e.t === 'out' && e.peak > 8).length; return [[(r.got.fire || 0) >= 76, `fired ${r.got.fire || 0} of 80`], [up >= 70, `${up} of them flew above y 8`], [r.left === 0, `${r.left} left`]]; },
  trapeze() { const r = run({ type: 'trapeze', id: 'z', x: 0, y: 8 }, { n: 300, spread: 3.5, y: 12, gap: 0.4 }); return [[near((r.got.z || 0) / 300, 0.3, 0.2), `caught ${pc(r.got.z || 0, 300)}`], [r.left === 0, `${r.left} left`]]; },
  shuttle() { const r = run({ type: 'shuttle', id: 'k', x: 0, y: 0, run: 5 }, { n: 400, spread: 6, y: 8, gap: 0.3 }); return [[near((r.got.k || 0) / 400, 0.25, 0.12), `caught ${pc(r.got.k || 0, 400)}`], [r.left === 0, `${r.left} left`]]; },
  popper() { const r = run({ type: 'popper', id: 'p', x: 0, y: 0, kick: 140 }, { n: 100, spread: 1, y: 6, gap: 0.5 }), hop = r.log.filter(e => e.t === 'out' && e.life > 0.45).length; return [[hop > 80, `${hop} of 100 were thrown`], [r.maxV < 330, `fastest ball ${r.maxV.toFixed(0)} cm/s`], [r.left === 0, `${r.left} left`]]; },
  bell() { let sw = 0; const r = run({ type: 'bell', id: 'b', x: 0, y: 0 }, { n: 60, spread: 0.6, y: 6, gap: 0.5, each: s => { sw = Math.max(sw, Math.abs(s.circs.find(c => c.id === 'b').w)); } }); return [[sw > 1 && sw < 20, `swung at ${sw.toFixed(1)} rad/s`], [r.left === 0, `${r.left} left`]]; },
  holes() { // slow balls drop in, a full hole takes no second ball
    const r = run({ type: 'holes', id: 'o', x: 0, y: 4, cols: 1, rows: 1 }, { n: 60, spread: 0.3, y: 4.9, gap: 0.5, gravity: 150 }), f = run({ type: 'holes', id: 'o', x: 0, y: 4, cols: 1, rows: 1 }, { n: 60, spread: 0.3, y: 18, gap: 0.5, gravity: 150 });
    return [[r.sum(/^o0_0/) === 1, `one hole took ${r.sum(/^o0_0/)} of 60 slow balls`], [f.log.findIndex(e => e.id === 'o0_0') !== 0, 'a fast ball rolls over']];
  },
  switch() { // strictly alternates when balls come one at a time
    const r = run({ type: 'switch', id: 'w', x: 0, y: 0, funnel: 1.2 }, { n: 200, spread: 1, y: 8, gap: 0.8 }), seq = r.log.filter(e => /^w[LR]$/.test(e.id)).map(e => e.id[1]), alt = seq.filter((c, i) => i && c !== seq[i - 1]).length;
    return [[seq.length >= 196, `${seq.length} of 200 passed`], [alt >= seq.length - 3, `${alt} of ${seq.length - 1} changed side`], [seq[0] === 'L', `first ball went ${seq[0]}`], [r.left === 0, `${r.left} left`]];
  },
  stage() { const r = run({ type: 'stage', x: 0, y: 0 }, { n: 200, x: -5, y: 4, spread: 0.3, gap: 0.6 }), mid = r.log.filter(e => e.t === 'out').length; return [[r.left === 0, `${r.left} left rolling`], [mid === 200, `${mid} came off`]]; },
  magnet() { const r = run({ type: 'magnet', id: 'g', x: 0, y: 0 }, { n: 60, x: 1.2, y: 6, spread: 0.6, gap: 2 }); return [[(r.got.g || 0) > 5, `grabbed ${r.got.g || 0} of 60`], [r.left === 0, `${r.left} left`]]; },
  track() { const r = run({ type: 'track', x: 0, y: 8, runners: [{}, {}, {}, {}] }, { n: 100, spread: 8, y: 20, gap: 0.3 }); return [[r.left === 0, `${r.left} left on the roof`]]; },
};
if (args.length === 1) { // one part: test it here
  setPriority(5);
  const p = args[0]; let r; if (!PARTS[p]) { console.log(`no test for "${p}" · have: ${Object.keys(PARTS).join(' ')}`); process.exit(1); }
  try { r = PARTS[p](); } catch (e) { r = [[false, e.stack.split('\n').slice(0, 3).join(' ')]]; }
  const ok = r.every(c => c[0]); console.log(`${ok ? '✓' : '✗'} ${p.padEnd(8)} ${r.map(([o, t]) => (o ? '' : '✗ ') + t).join(' · ')}`); process.exit(ok ? 0 : 1);
}
const todo = args.length ? args : Object.keys(PARTS); let bad = 0;
await Promise.all(Array.from({ length: Math.min(5, availableParallelism()) }, async () => {
  while (todo.length) { const p = todo.shift(), c = spawn(process.execPath, [fileURLToPath(import.meta.url), p, ...(OUT ? ['--draw', OUT] : [])], { stdio: 'inherit' }); if (await new Promise(r => c.on('exit', r))) bad++; }
}));
process.exit(bad ? 1 : 0);
