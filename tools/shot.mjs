// node tools/shot.mjs <machine id | hall> "<steps>" [--size 1280x860] [--dpr 1] [--seed n] [--root folder]
// Plays the real game in a private headless Chrome and takes pictures. Prints one JSON line: files, state, errors.
// A machine is packed fresh from machines/<id> each time (no pack step needed); the game code is dist/, so build after changing src/.
// Steps are separated by ";" and run in order:
//   buy [n]                 press BUY n times and let the balls pour in
//   shoot <pull | a-b> [n] [gap]   fire n balls, `gap` seconds apart (default 0.6)
//   wait <s>                run the game for s seconds        skip <s>   the same without drawing (fast)
//   jackpot                 start a jackpot now
//   look <x> <y> <dist>     camera close-up of a board point (cm)      seat   back to the seated view
//   key <name> [ms]         press a key (Space, Escape, b, …)          click <x> <y>
//   js <code>               run code in the page and print the result
//   shot <file> [x,y,w,h]   save a PNG or JPG
// Example: node tools/shot.mjs koi "buy; shoot 0.3-0.9 12; shot reports/koi.png; look 0 0 60; shot reports/koi-near.png"
import { openGame, chromePath, ROOT } from './browser.mjs'; import { machineIds } from './load.mjs'; import { existsSync, statSync, readdirSync } from 'node:fs'; import { join } from 'node:path';
const args = process.argv.slice(2), opt = {}, rest = [];
for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[++i]; else rest.push(args[i]);
const [id, steps = ''] = rest;
if (!id || id === 'help') { console.log('usage: node tools/shot.mjs <machine id | hall | doctor> "<steps>" [--size WxH] [--dpr n] [--seed n]\n(see the top of tools/shot.mjs for the steps)'); process.exit(id ? 0 : 1); }
if (id === 'doctor') { // is everything in place to run, and is the build newer than the sources?
  const newest = d => Math.max(...readdirSync(d, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => statSync(join(e.parentPath, e.name)).mtimeMs));
  const built = f => existsSync(join(ROOT, f)) ? statSync(join(ROOT, f)).mtimeMs : 0, bad = [];
  if (!chromePath()) bad.push('no Chrome: install it or set CHROME'); if (!built('dist/main.js')) bad.push('dist/main.js is missing: build it'); else if (built('dist/main.js') < newest(join(ROOT, 'src'))) bad.push('dist/main.js is older than src/: rebuild');
  if (!built('packs/index.json')) bad.push('packs/index.json is missing: node tools/pack.mjs'); else if (built('packs/index.json') < newest(join(ROOT, 'machines'))) bad.push('packs/ is older than machines/: node tools/pack.mjs');
  console.log(JSON.stringify({ ok: !bad.length, problems: bad })); process.exit(bad.length ? 1 : 0);
}
if (!opt.root && id !== 'hall' && !machineIds().includes(id)) { console.error(`no machine "${id}" · have: ${machineIds().join(' ')} (or hall, doctor)`); process.exit(1); }
const [width, height] = (opt.size || '1280x860').split('x').map(Number), files = [], out = [];
const g = await openGame({ width, height, dpr: +(opt.dpr || 1), seed: opt.seed ? +opt.seed : 0, root: opt.root, only: opt.root || id === 'hall' ? undefined : id }); let code = 0;
try {
  if (id !== 'hall') await g.sit(id); else await g.advance(0.3);
  for (const raw of steps.split(';').map(s => s.trim()).filter(Boolean)) {
    const [cmd, ...a] = raw.split(/\s+/);
    if (cmd === 'buy') { for (let i = 0; i < +(a[0] || 1); i++) await g.js('__p.buy()'); await g.advance(2 * (+(a[0] || 1)), false); }
    else if (cmd === 'shoot') { const [lo, hi = lo] = a[0].split('-').map(Number), n = +(a[1] || 1), gap = +(a[2] || 0.6); await g.js(`(() => { const G = __p.game; for (let i = 0; i < ${n}; i++) { G.power = ${lo} + (${hi} - ${lo}) * ${n > 1 ? `i / ${n - 1}` : 0.5}; G.shoot(); __p.advance(${gap}, false); } })()`); await g.advance(0.05); }
    else if (cmd === 'wait') await g.advance(+a[0]); else if (cmd === 'skip') { await g.advance(+a[0], false); await g.advance(0.05); }
    else if (cmd === 'jackpot') { await g.js(`__p.game.lottery ? __p.game.beginBig('normal') : __p.game.force()`); await g.advance(0.05); }
    else if (cmd === 'look') { await g.js(`(() => { const c = __p.controls, k = __p.camera; c.minDistance = 5; c.target.set(${a[0]}, ${a[1]}, 1); k.position.set(${a[0]}, ${+a[1]} + ${+a[2]} * 0.08, ${a[2]}); c.update(); })()`); await g.advance(0.05); }
    else if (cmd === 'seat') { await g.js('dispatchEvent(new Event("resize"))'); await g.advance(0.05); }
    else if (cmd === 'key') await g.key(a[0] === 'Space' ? ' ' : a[0], +(a[1] || 40)); else if (cmd === 'click') await g.click(+a[0], +a[1]);
    else if (cmd === 'js') out.push(await g.js(raw.slice(3)));
    else if (cmd === 'shot') files.push(await g.shot(a[0], a[1]?.split(',').map(Number)));
    else throw new Error(`unknown step "${cmd}" (see the top of tools/shot.mjs)`);
  }
  const state = await g.js(`(() => { const G = __p.game; return G ? { mode: __p.mode, model: G.model.id, tray: __p.player.tray, shots: __p.player.shots, won: __p.player.won, balls: G.sim.n, waiting: G.sim.pending.length, spins: G.spins, hits: G.hits, big: G.big && { round: G.big.round, count: G.big.count } } : { mode: __p.mode, machines: __p.parlor.machines.length }; })()`);
  console.log(JSON.stringify({ files, out, state, errors: g.errors })); if (g.errors.length) code = 2;
} catch (e) { console.log(JSON.stringify({ files, out, errors: [...g.errors, String(e.message || e)] })); code = 1; } finally { await g.close(); }
process.exit(code);
