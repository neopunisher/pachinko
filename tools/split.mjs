// node tools/split.mjs <id,…|all> [balls=40000] [aim] [--pull 0.2-0.45] [--right 0.8] [--set rules.prize=60] [--set "#sideL.pay=2"]
// Payback under full rules at random aim, split into pocket wins and jackpots, per pocket, with how far off the numbers may be (two
// standard errors). `aim` also sweeps fixed pull strengths. --set tries another number without touching machine.json; # finds a part by its id.
// --pull: aim at random between these two instead of 0.25-0.95 (people mostly pull 0.2-0.45).
// --right: during jackpots and fever shoot at this pull, as a player does who follows the SHOOT RIGHT sign.
// The balls are shared out over several threads: 40,000 take about 5 seconds on a quiet Mac.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { availableParallelism } from 'node:os'; import { fileURLToPath } from 'node:url';
import { play } from './play.mjs'; import { machine, readManifest, ORDER } from './load.mjs'; import { modelFromManifest } from '../src/models.js';
const CHUNK = 2000;
function variant(id, sets) { // the machine, with other numbers in it
  const m = readManifest(id); for (const s of sets) { const [, path, v] = /^(.+?)=(.*)$/.exec(s), keys = path.split('.'); let o = m; if (keys[0][0] === '#') { o = m.board.elements.find(e => e.id === keys[0].slice(1)); keys.shift(); if (!o) throw new Error(`no part "${path}" in ${id}`); } while (keys.length > 1) o = o[keys.shift()]; o[keys[0]] = JSON.parse(v); }
  return modelFromManifest(m);
}
if (isMainThread) {
  const sets = [], args = []; let right = 0, range = [0.25, 0.95]; for (let i = 2; i < process.argv.length; i++) process.argv[i] === '--set' ? sets.push(process.argv[++i]) : process.argv[i] === '--right' ? right = +process.argv[++i] : process.argv[i] === '--pull' ? range = process.argv[++i].split('-').map(Number) : args.push(process.argv[i]);
  const [what, n = 40000, aim] = args, ids = what === 'all' ? ORDER : (what || '').split(','); for (const id of ids) machine(id, 'node tools/split.mjs <id,…|all> [balls=40000] [aim] [--set rules.prize=60]');
  const jobs = [], res = {}, add = (id, key, balls, pull) => { res[id + key] = []; for (let k = Math.max(1, Math.round(balls / CHUNK)); k--;) jobs.push({ id, key, pull, right }); };
  for (const id of ids) { add(id, '', +n, range); if (aim) for (let p = 0.25; p < 0.96; p += 0.1) add(id, p.toFixed(2), +n / 4, [p - 0.02, p + 0.02]); }
  const left = {}; for (const j of jobs) left[j.id] = (left[j.id] || 0) + 1;
  const sum = (R, f) => R.reduce((a, r) => a + f(r), 0), err = (R, f) => { const v = R.map(r => f(r) / r.shots * 100), m = sum(R, f) / sum(R, r => r.shots) * 100; return R.length > 1 ? 2 * Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / (R.length - 1) / R.length) : NaN; };
  const report = id => {
    const R = res[id], N = sum(R, r => r.shots), hits = sum(R, r => r.hits), jp = r => r.paid.jackpot || 0, pc = x => (x / N * 100).toFixed(0), by = {}; for (const r of R) for (const k in r.paid) if (k !== 'jackpot') by[k] = (by[k] || 0) + r.paid[k];
    console.log(`${id.padEnd(9)} total ${pc(sum(R, r => r.won))} ±${err(R, r => r.won).toFixed(0)}% = pockets ${pc(sum(R, r => r.won - jp(r)))} + jackpots ${pc(sum(R, jp))} · 1 per ${(N / hits).toFixed(0)} balls, ${(sum(R, jp) / hits).toFixed(0)} balls each · ${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / N * 100).toFixed(1)}`).join(' ')}${sum(R, r => r.timeout ? 1 : 0) ? ' · TIMED OUT' : ''}`);
    if (aim) console.log('          by pull ' + Object.keys(res).filter(k => k.startsWith(id + '0')).map(k => `${k.slice(id.length)}: ${(sum(res[k], r => r.won) / sum(res[k], r => r.shots) * 100).toFixed(0)}±${err(res[k], r => r.won).toFixed(0)}`).join('  '));
  };
  for (let w = Math.min(jobs.length, Math.max(2, Math.floor(availableParallelism() / 2) - 2)); w--;) {
    const W = new Worker(fileURLToPath(import.meta.url), { workerData: sets }), next = () => { const j = jobs.shift(); j ? W.postMessage(j) : W.terminate(); };
    W.on('message', ({ j, r }) => { res[j.id + j.key].push(r); if (!--left[j.id]) report(j.id); next(); }); W.on('error', e => { console.error(e.message); process.exit(1); }); next();
  }
} else {
  const M = {}; parentPort.on('message', j => { M[j.id] ||= variant(j.id, workerData); const { shots, won, hits, paid, timeout } = play(M[j.id], CHUNK, j.pull, { right: j.right }); parentPort.postMessage({ j, r: { shots, won, hits, paid, timeout } }); });
}
