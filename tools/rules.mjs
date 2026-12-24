// node tools/rules.mjs: do the rules pay what they say? Each kind of machine is given a tiny board, events are fed to it by hand,
// and the balls paid and the state it ends in are checked. Run it after touching src/game.js or src/models.js.
import { execFile } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { modelFromManifest, checkManifest } from '../src/models.js'; import { Game, Player } from '../src/game.js'; import { MODELS } from './load.mjs'; import { play, Disp } from './play.mjs';
import { unzip } from '../src/pack.js'; import { zip } from './zip.mjs';
const base = { format: 'pachinko-pack/1', id: 'test', name: 'T', maker: 'T', tagline: 'T', era: 'antique', palette: { a: '#111111', b: '#222222', c: '#333333', bg1: '#444444', bg2: '#555555', led: ['#111111', '#222222'] } };
const make = (rules, elements) => { const m = { ...base, rules, board: { frame: { type: 'circle' }, elements } }, bad = checkManifest(m); if (bad.length) throw new Error(bad.join('; ')); return modelFromManifest(m); };
function table(model, display = new Disp()) { const sig = [], mach = { display, setWing() {}, setAttacker() {}, setLamp() {}, setMeter() {}, poke() {}, signal: (k, v) => sig.push([k, v]) }, p = new Player(); p.tray = 1000; const g = new Game(model, mach, p); return { g, p, sig, run: s => { for (let t = 0; t < s; t += 1 / 60) g.update(1 / 60); }, hit: (id, e = {}) => g.onSensor({ t: 'sensor', id, x: 0, y: 0, ...e }), total: () => p.tray + p.pourQ }; }
let bad = 0;
if (process.argv[2] === '--balance') { const out = []; for (const id of process.argv[3].split(',')) { const s = play(MODELS[id], 150, [0.3, 0.9]), want = 150 - s.shots + s.won; if (s.tray !== want || s.stuck || s.timeout) out.push(`${id}: tray ${s.tray}, expected ${want}, ${s.stuck} balls left${s.timeout ? ', timed out' : ''}`); } console.log(out.join('\n')); process.exit(0); }
const check = (name, list) => { const ok = list.every(c => c[0]); if (!ok) bad++; console.log(`${ok ? '✓' : '✗'} ${name.padEnd(9)} ${list.map(([o, t]) => (o ? '' : '✗ ') + t).join(' · ')}`); };
const attacker = { type: 'attacker', x: 0, y: -12 };
{ // wings: a flap pocket opens them, a V starts the rounds, a V in a round earns the next, no V ends it
  const M = make({ kind: 'hane', rounds: 3, perRound: 4, payRound: 10, payCatch: 2, flapRound: 5 }, [{ type: 'hane', id: 'h', x: 0, y: 4 }, { type: 'pocket', id: 'a', x: -8, y: -6, role: 'start', pay: 3, flaps: 2 }]);
  const t = table(M); let opens = 0; const f = t.g._flapTo.bind(t.g); t.g._flapTo = on => { if (on) opens++; f(on); };
  t.hit('a'); t.run(3); const two = opens; t.hit('hInL'); t.hit('hLose1'); t.run(1); const small = t.total() - 1000;
  t.hit('hInL'); t.hit('hV'); const started = !!t.g.big; t.run(3.2); const r1 = t.g.big?.round; for (let i = 0; i < 4; i++) t.hit('hInR'); const shut = !t.g.big.open; t.hit('hV'); for (let i = 0; i < 3; i++) t.hit('hLose1'); t.run(2); const r2 = t.g.big?.round; t.run(20);
  check('hane', [[two === 2, `${two} flaps for a two-flap pocket`], [small === 5, `paid ${small} for the pocket and a losing catch`], [started, 'V starts the jackpot'], [r1 === 1 && shut, 'round shuts after 4 balls'], [r2 === 2, 'V earns round 2'], [!t.g.big && t.g.hits === 1, 'no V in round 2 ends it'], [t.total() === 1000 + 5 + 2 + 40, `paid ${t.total() - 1000} in all (47 expected)`], [t.g.idle, 'idle after']]);
}
{ // a hard-to-reach pocket: rounds of the attacker, or a lump sum
  const rounds = table(make({ kind: 'vslot', rounds: 2, perRound: 3, payRound: 15 }, [{ type: 'pocket', id: 'v', x: 0, y: 5, role: 'jackpot', pay: 5 }, attacker])); rounds.hit('v'); rounds.hit('v'); rounds.run(3); for (let i = 0; i < 3; i++) rounds.hit('attacker'); rounds.run(1.6); for (let i = 0; i < 3; i++) rounds.hit('attacker'); rounds.run(6);
  const lump = table(make({ kind: 'vslot', prize: 120 }, [{ type: 'pocket', id: 'v', x: 0, y: 5, role: 'jackpot' }])); lump.hit('v'); lump.run(6);
  check('vslot', [[rounds.total() === 1000 + 10 + 90 && rounds.g.hits === 1, `two rounds of three pay ${rounds.total() - 1000} (100 expected)`], [!rounds.g.big, 'then it ends'], [lump.total() === 1120 && !lump.g.big, `lump sum pays ${lump.total() - 1000}`]]);
}
{ // lines on the card
  const M = make({ kind: 'lineup', linePays: [8, 20, 5], misses: 4, jackpotLines: 3, prize: 100 }, [{ type: 'holes', id: 'c', x: 0, y: 4, cols: 3, rows: 3 }]), t = table(M), out = () => { t.g.miss(); };
  for (const c of ['0_0', '0_1', '0_2']) t.hit('c' + c); t.run(1); const one = t.total() - 1000; for (const c of ['1_1', '2_2']) t.hit('c' + c); t.run(1); const diag = t.total() - 1000; for (const c of ['1_0']) t.hit('c' + c); t.hit('c2_0'); t.run(6); const jack = t.total() - 1000;
  const cleared = t.g.filled.size; t.hit('c1_1'); for (let i = 0; i < 4; i++) out(); t.run(2);
  check('lineup', [[one === 8, `first line pays ${one}`], [diag === 28, `then the diagonal, ${diag} so far`], [t.g.hits === 1 && jack === 28 + 5 + 100 + 5, `third line is the jackpot, ${jack} in all`], [cleared === 0, 'card is cleared after it'], [t.g.filled.size === 0 && t.g.misses === 0, 'four misses clear the card'], [t.g.sim.sensors.filter(s => s.kind === 'hole').every(s => s.active), 'holes open again']]);
}
{ // the race
  const run = [{ name: 'A', prize: 40 }, { name: 'B', prize: 90 }], t = table(make({ kind: 'derby', laps: 3 }, [{ type: 'track', x: 0, y: 8, w: 10, runners: run }, { type: 'pocket', id: 'a', x: -8, y: -6, pay: 2, runner: 0 }, { type: 'pocket', id: 'b', x: 8, y: -6, pay: 3, runner: 1, steps: 2 }]));
  t.hit('a'); t.hit('a'); t.hit('b'); t.hit('b'); const won = !!t.g.big; t.hit('a'); t.run(6);
  check('derby', [[won, 'B is first over the line'], [t.total() === 1000 + 6 + 6 + 90, `paid ${t.total() - 1000} (102 expected)`], [t.g.race.every(n => n === 0), 'field goes back to the gate']]);
}
{ // what a bad manifest is told
  const say = (rules, el) => checkManifest({ ...base, rules, board: { frame: { type: 'circle' }, elements: el } }).join('; ');
  const a = say({ kind: 'hane' }, []), b = say({ kind: 'vslot' }, [attacker]), c = say({ kind: 'derby', laps: 4 }, [{ type: 'track', x: 0, y: 8, runners: [{ prize: 5 }, { prize: 5 }] }]), d = say({ kind: 'lcd' }, []), e = say({ kind: 'lineup' }, [{ type: 'holes', x: 0, y: 0 }]);
  const lcd = { type: 'lcd', x: 0, y: 5, w: 10, h: 8 }, start = { type: 'pocket', id: 's', x: 0, y: -6, role: 'start' }, nails = n => checkManifest({ ...base, rules: { kind: 'lcd' }, board: { frame: { type: 'circle' }, elements: [lcd, start, attacker], nails: [n] } }).join('; '), slow = performance.now();
  const f = nails({ type: 'hex', x0: -10, x1: 10, y0: 10, y1: 0, dx: 0, dy: 1 }), g = nails({ type: 'column', x: 0, y0: 10, y1: 0, step: -1 }), h = say({ kind: 'lcd' }, [start, attacker]), i = say({ kind: 'lcd' }, [lcd, start, { ...attacker, id: 'door' }]), j = say({ kind: 'lcd', odds: 'many' }, [lcd, start, attacker]), k = say({ kind: 'lcd' }, [lcd, start, attacker, { type: 'pocket', x: 5, y: 0, pay: 2 }]), l = say({ kind: 'lcd' }, [lcd, { ...start, opens: ['t'] }, attacker]);
  check('refused', [[/dx must be/.test(f), 'nails with no spacing'], [/step must be/.test(g), 'nails running backwards'], [performance.now() - slow < 5000, 'without hanging'], [/lcd element/.test(h), 'no screen for a screen machine'], [/id "attacker"/.test(i), 'renamed door'], [/rules.odds/.test(j), 'odds that are not a number'], [/has no id/.test(k), 'pocket without a name'], [/not a tulip/.test(l), 'opening something that is not there'], [!nails({ type: 'hex', x0: -10, x1: 10, y0: 10, y1: 0, dx: 1, dy: 1 }), 'and a good one passes']]);
  check('manifest', [[/hane element/.test(a), 'wings missing'], [/role "jackpot"/.test(b), 'V missing'], [/runner 0/.test(c), 'runner without a pocket'], [/attacker/.test(d), 'attacker missing'], [/linePays/.test(e), 'line pays missing']]);
}
{ // gates, and what must not happen during a jackpot
  const lcd = { type: 'lcd', x: 0, y: 5, w: 10, h: 8 }, M = make({ kind: 'lcd', odds: 1, kakuhenShare: 1, st: 5, support: 9, rounds: 2, perRound: 2, payRound: 10, gateChance: 0 }, [lcd, { type: 'pocket', id: 's', x: 0, y: -6, role: 'start', pay: 3 }, { type: 'tulip', id: 'd', x: 8, y: -6, role: 'denchu', pay: 1 }, { type: 'gate', id: 'g', x: 12, y: 2, opens: ['d'], pay: 2 }, attacker]), t = table(M); let opens = 0; const o = t.g.openWings.bind(t.g); t.g.openWings = (...a) => { opens++; o(...a); };
  t.hit('g'); const paid = t.total() - 1000, quiet = opens; t.hit('s'); for (let k = 0; k < 60 * 60 && !t.g.big?.open; k++) t.g.update(1 / 60); const big = !!t.g.big?.open; /* a long reach and the intro can pass 20 s */ t.hit('attacker'); t.hit('attacker'); const late = t.total(); t.hit('attacker'); const overflow = t.total() - late; t.g.supportLeft = 5; t.hit('g'); const during = opens;
  t.run(1.6); t.hit('attacker'); t.hit('attacker'); t.run(3); const after = [t.g.mode, t.g.stLeft, t.g.supportLeft]; t.hit('g');
  const cut = table(M); cut.hit('s'); cut.run(1); cut.g.beginBig('normal'); cut.run(0.5); const hits = cut.g.hits; cut.g.spinDone(cut.g.lastPlan);
  check('gates', [[paid === 2, `a gate with a price pays ${paid}`], [quiet === 0, 'and opens nothing at chance 0'], [big, 'a sure draw wins'], [overflow === 10, `a ball caught as the door falls pays ${overflow}`], [during === 0, 'gates stay quiet in a jackpot'], [after.join() === 'kakuhen,5,0', `fever starts with ${after[1]} spins, no time saving left over`], [opens === 1, 'then every gate opens the denchu'], [hits === 1 && cut.g.hits === 1, 'a jackpot cancels the spin under way']]);
}
{ // the screens: they must show what was drawn. Reels glide to a stop, a reach is two alike with the middle one still turning
  const any = new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : k === 'width' ? 10 : any, apply: () => any, set: () => true }); globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => any }) };
  const { LCD } = await import('../src/art.js'), M = make({ kind: 'lcd', odds: 3 }, [{ type: 'lcd', x: 0, y: 5, w: 10, h: 8 }, { type: 'pocket', id: 's', x: 0, y: -6, role: 'start' }, attacker]), dt = 1 / 60, seen = { spins: 0, reach: 0, super: 0 }, wrong = new Set(), d = new LCD(M), t = table(M, d); let cuts = 0, told = false; t.g.beginBig = () => {};
  d.update = (up => (h, ev) => up.call(d, h, { ...ev, cut() { cuts++; }, reach() { told = true; if (!(d.reel[0] === d.reel[2] && d.state.stopped[0] && d.state.stopped[2] && !d.state.stopped[1])) wrong.add('a reach was called without two alike and one turning'); } }))(d.update);
  for (let n = 0; n < 120; n++) {
    for (let k = 0; k < 120 && t.g.pause > 0; k++) t.g.update(dt); // after a loss the result stands for a moment; a ball now would only be held
    cuts = 0; told = false; t.g.supportLeft = n % 3 ? 0 : 5; t.hit('s'); if (!t.g.spinning) wrong.add('a ball in the start pocket did not start a spin'); const pl = t.g.lastPlan; seen.spins++; // every third one a quick spin
    for (let k = 0; k < 30 / dt && t.g.spinning; k++) {
      const before = [...d.reel], was = [...d.state.stopped || []]; t.g.update(dt); d.draw(); if (d.state.phase !== 'spin') break;
      for (let i = 0; i < 3; i++) { const move = ((d.reel[i] - before[i]) % 8 + 8) % 8; if (was[i] ? move : move > 26 * dt * 1.25 && move < 8 - 1e-6) wrong.add(was[i] ? 'a stopped reel moved' : `a reel jumped ${move.toFixed(2)} symbols in a frame`); }
    }
    if (pl.reach) { seen.reach++; if (!told) wrong.add('a reach was not called'); } if (pl.reach === 2) { seen.super++; if (cuts !== 1) wrong.add(`${cuts} cut-ins in one super reach`); }
    if (![0, 1, 2].every(i => d.still(i) && d.reel[i] === pl.s[i])) wrong.add('the result was not left standing'); if (pl.hit !== (d.reel[0] === d.reel[1] && d.reel[1] === d.reel[2])) wrong.add('the reels do not agree with the draw');
  }
  check('screens', [...wrong].length ? [...wrong].map(w => [false, w]) : [[seen.reach > 20 && seen.super > 5, `${seen.spins} spins, ${seen.reach} reaches, ${seen.super} super: reels stop on what was drawn, without jumps, and stay up`]]);
}
{ // packs that are damaged, or built to do harm, are refused with a reason
  const B = Buffer, text = B.from('{"id":"x"}'), ok = zip([['machine.json', text], ['art/a.svg', B.alloc(5000, 65)]]), say = async b => { try { return [...(await unzip(b)).keys()].join(); } catch (e) { return e.message; } };
  const flip = B.from(ok); flip[45] ^= 1; const bomb = zip([['machine.json', B.alloc(60e6)]]); bomb.writeUInt32LE(10, bomb.indexOf(B.from([0x50, 0x4b, 1, 2])) + 24);
  const r = { good: await say(ok), cut: await say(ok.subarray(0, ok.length - 40)), flip: await say(flip), bomb: await say(bomb), twice: await say(zip([['machine.json', text], ['machine.json', text]])), up: await say(zip([['../x', text]])), mac: await say(zip([['x/machine.json', text], ['__MACOSX/x/._machine.json', text], ['x/.DS_Store', text], ['x/art/._a.svg', text]])) };
  check('packs', [[r.good === 'machine.json,art/a.svg', 'a good one opens'], [/not a zip|damaged/.test(r.cut), 'cut short: ' + r.cut], [/damaged/.test(r.flip), 'one bit wrong: ' + r.flip], [/too large/.test(r.bomb), 'lies about its size: ' + r.bomb], [/two files/.test(r.twice), 'same name twice'], [/unsafe/.test(r.up), 'path that climbs out'], [r.mac === 'machine.json', 'hidden macOS files are skipped']]);
}
// no ball is made or lost: on every machine, tray at the end = start − shots + everything paid (one process per few machines)
const ids = Object.keys(MODELS), K = 5, wrong = (await Promise.all([...Array(K).keys()].map(k => ids.filter((_, i) => i % K === k)).filter(l => l.length).map(l => new Promise(ok => execFile(process.execPath, [fileURLToPath(import.meta.url), '--balance', l.join()], (e, out) => ok(e ? 'run failed: ' + e.message.split('\n')[0] : out.trim())))))).filter(Boolean);
check('balance', wrong.length ? wrong.map(w => [false, w]) : [[true, `${ids.length} machines, 150 balls each: every ball accounted for`]]);
process.exit(bad ? 1 : 0);
