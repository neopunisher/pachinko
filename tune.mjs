import { Sim } from './src/physics.js';
import { MODELS } from './tools/load.mjs';
import { launchSpin, launchSpeed } from './src/game.js';
// node tune.mjs <model> [shots]  → where balls end up per shot power, and the payback rate (balls paid / balls shot)
const id = process.argv[2] || 'neon', N = +(process.argv[3] || 300);
const M = MODELS[id], L = M.layout(), R = M.rules;
// what each sensor pays outside a jackpot (attacker and wing pockets are shut in this test, as at rest)
const pay = { return: 1 }; for (const id in L.meta) if (L.meta[id].pay) pay[id] = L.meta[id].pay;
const STUCK = {};
console.log(id, 'pins', L.circs.length, 'segs', L.segs.length);
for (let k = 0; k <= 10; k++) {
  const pw = k / 10, sim = new Sim(L), lc = L.launch, v0 = launchSpeed(L, pw), st = {}; let t = 0, shots = 0, paid = 0; const dt = 1 / 720;
  while (shots < N || sim.n > 0 || sim.pending.length) {
    if (shots < N && t > shots * 0.3) { const v = v0 * (1 + (Math.random() - 0.5) * 0.012); sim.spawn(lc.x, lc.y, lc.dirx * v, lc.diry * v, launchSpin(L, v)); shots++; }
    sim.step(dt); t += dt;
    for (const e of sim.events) { if (e.t === 'stuck') { const k = Math.round(e.x) + ',' + Math.round(e.y); STUCK[k] = (STUCK[k] || 0) + 1; continue; } if (e.t === 'rehit' || e.t === 'bump') continue; const key = e.t === 'out' ? 'out' : e.id; st[key] = (st[key] || 0) + 1; paid += pay[key] || 0; }
    sim.events.length = 0; sim.hits.length = 0;
    if (t > N * 0.3 + 60) { st.STUCK = sim.n; break; }
  }
  const pct = Object.entries(st).sort().map(([a, b]) => a + ' ' + Math.round(b / N * 100) + '%').join('  ');
  console.log('power', pw.toFixed(1), 'payback', (paid / N * 100).toFixed(0) + '%', '|', pct);
}
console.log('stuck >1s at (x,y):', Object.entries(STUCK).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, n]) => `(${k}) x${n}`).join('  ') || 'none');
