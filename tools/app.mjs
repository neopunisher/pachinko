// Plays the real page the way a visitor would and checks what the app itself promises: node tools/app.mjs [case …]
// Each case gets its own browser with an empty profile, so cases can run side by side. Exits 1 if one fails.
import { readFileSync } from 'node:fs'; import { openGame } from './browser.mjs'; import { zip, packFiles } from './zip.mjs'; import { ROOT } from './load.mjs';
const need = (ok, msg) => { if (!ok) throw new Error(msg); };
const state = `({ mode: __p.mode, tray: __p.player.tray, q: __p.player.pourQ, shots: __p.player.shots, n: __p.game?.sim.n ?? 0, power: __p.game?.power ?? 0, auto: __p.game?.auto ?? 0, saved: JSON.parse(localStorage.getItem('pachinko.save.v1') || 'null') })`;
const reload = async g => { await g.send('Page.reload'); await g.sleep(700); for (let i = 0; i < 200 && !(await g.js('!!window.__p').catch(() => false)); i++) await g.sleep(100); };
const models = g => g.js('__p.ORDER.slice()');
// a machine's pack with a changed manifest, dropped on the page like a file from the desktop
const pack = (id, change) => zip(packFiles(id).map(n => { const b = readFileSync(new URL(id + '/' + n, ROOT)); return [n, n === 'machine.json' ? Buffer.from(JSON.stringify(Object.assign(JSON.parse(b), change))) : b]; }));
const drop = (g, bytes) => g.js(`(async () => { const b = Uint8Array.from(atob('${bytes.toString('base64')}'), c => c.charCodeAt(0)), d = new DataTransfer(); d.items.add(new File([b], 'machine.pachi.zip')); dispatchEvent(new DragEvent('drop', { dataTransfer: d, cancelable: true })); })()`);

const CASES = {
  // the tray, the balls still on the board and the machine's record survive a reload
  async save(g) {
    const [id] = await models(g); await g.sit(id); await g.key('b'); await g.advance(2.5);
    for (let i = 0; i < 6; i++) { await g.js('__p.game.startCharge()'); await g.advance(0.35, false); await g.js('__p.game.release()'); await g.advance(0.25, false); }
    const was = await g.js(state); need(was.shots === 6, `shot 6, counted ${was.shots}`); const own = was.tray + was.q + was.n + await g.js('__p.game.sim.pending.length'); await reload(g);
    const now = await g.js(state), rec = now.saved?.machines[id]; need(now.tray === own, `had ${own} balls, came back to ${now.tray}`); need(rec?.shots === 6, `record says ${rec?.shots} shots`);
    await g.sit(id); const toast = await g.js(`document.getElementById('toast').textContent`); need(/Welcome back/.test(toast), `greeting was "${toast}"`); return `${own} balls and 6 recorded shots came back`;
  },
  // A shoots by itself, A again stops it, and leaving the machine stops it
  async auto(g) {
    const [id] = await models(g); await g.sit(id); await g.key('b'); await g.advance(2.5); await g.key('a'); await g.advance(6, false); const a = await g.js(state); need(a.auto > 0 && a.shots >= 8 && a.shots <= 11, `${a.shots} shots in 6 s`);
    await g.key('a'); await g.advance(3, false); const b = await g.js(state); need(!b.auto && b.shots <= a.shots + 1, `still shooting after A: ${b.shots}`);
    await g.key('a'); await g.js('__p.overview()'); await g.advance(3); const c = await g.js(`[...__p.full.values()].map(o => o.game.auto).join()`); need(c === '0', `auto is ${c} after leaving`); return `${a.shots} shots in 6 s, stops on A and on leaving`;
  },
  // holding Space charges; losing the window lets go without shooting; a normal release shoots one ball
  async charge(g) {
    const [id] = await models(g); await g.sit(id); await g.key('b'); await g.advance(2.5); await g.keyDown(' '); await g.sleep(500); const a = await g.js(state); need(a.power > 0.05, `not charging: ${a.power}`);
    await g.js(`dispatchEvent(new Event('blur'))`); await g.keyUp(' '); await g.sleep(150); const b = await g.js(state); need(b.shots === 0, `a ball went off when the window lost focus`); need(b.power < 0.02 || b.power < a.power, `power stayed at ${b.power}`);
    await g.keyDown(' '); await g.sleep(400); await g.keyUp(' '); await g.sleep(150); const c = await g.js(state); need(c.shots === 1, `${c.shots} shots after one hold`); return 'cancelled on blur, one ball per hold';
  },
  // every seat of the hall can be played, each keeps its own game, and going round the whole hall uses no more memory than the first machine
  async machines(g) {
    const n = await g.js('__p.parlor.machines.length'), mem = () => g.js('({ g: __p.renderer.info.memory.geometries, t: __p.renderer.info.memory.textures })'), sit = i => g.js(`__p.enterPlay(__p.parlor.machines[${i}]), 0`);
    await sit(0); await g.key('b'); await g.advance(2.5, false); await g.js('__p.game.hits = 7'); await g.advance(0.1); let was;
    for (let k = 1; k < 2 * n; k++) { const i = k % n; if (k === n) { was = await mem(); continue; } // the first round builds the rooms of the future machines, the second must add nothing
      await sit(i); await g.advance(0.05); const v = await g.js(`(() => { const r = __p.parlor.machines[${i}]; return { mode: __p.mode, right: __p.api === __p.kinds.get(r.modelId).api && __p.game.model.id === r.modelId, hits: __p.game.hits }; })()`); need(v.mode === 'play' && v.right && v.hits === 0, `seat ${i}: ${JSON.stringify(v)}`); }
    const now = await mem(); need(now.g <= was.g + 4 && now.t <= was.t + 4, `memory grew: ${was.g} → ${now.g} shapes, ${was.t} → ${now.t} textures`);
    await sit(0); need(await g.js('__p.game.hits') === 7, 'the first machine forgot its game'); const s0 = (await g.js(state)).shots; await g.js('__p.game.startCharge()'); await g.advance(0.4); await g.js('__p.game.release()'); await g.advance(1); need((await g.js(state)).shots === s0 + 1, 'it no longer shoots');
    return `${n} seats of ${await g.js('__p.ORDER.length')} kinds played, ${now.g} shapes and ${now.t} textures all the time`;
  },
  // a pack dropped on the page joins the hall, or replaces the machine with its id. The other machines keep their games, a broken pack changes nothing
  async install(g) {
    const ids = await models(g), [id, other] = ids, mem = () => g.js('({ g: __p.renderer.info.memory.geometries, t: __p.renderer.info.memory.textures })'), toast = () => g.js(`document.getElementById('toast').textContent`);
    const until = async (what, js) => { for (let i = 0; i < 300; i++) { if (await g.js(js)) return; await g.sleep(100); } throw new Error(`${what}: did not happen in 30 s, the page says "${await toast()}"`); }, here = m => `__p.mode === 'play' && __p.game.model.id === '${m}'`;
    await g.sit(other); await g.key('b'); await g.advance(2.5, false); await g.js('__p.game.hits = 7'); const tray = (await g.js(state)).tray;
    await drop(g, pack(id, { id: 'guest', name: 'GUEST' })); await until('a new machine', here('guest')); need((await models(g)).length === ids.length + 1, 'the hall did not grow'); need(await g.js(`__p.parlor.machines.some(m => m.modelId === 'guest')`), 'the guest has no seat'); await g.advance(0.2); const was = await mem();
    need((await g.js(state)).tray === tray, 'balls got lost'); await g.js('__p.game.startCharge()'); await g.advance(0.4); await g.js('__p.game.release()'); await g.advance(1); need((await g.js(state)).shots === 1, 'the new machine does not shoot');
    for (const name of ['SECOND', 'THIRD', 'FOURTH']) { await drop(g, pack(id, { id: 'guest', name })); await until(name, here('guest') + ` && __p.game.model.name === '${name}'`); await g.advance(0.2); } const now = await mem(); need(now.g <= was.g + 4 && now.t <= was.t + 4, `memory grew with every install: ${was.g} → ${now.g} shapes, ${was.t} → ${now.t} textures`);
    need((await models(g)).length === ids.length + 1, 'the same machine twice'); need(await g.js(`[...__p.full].find(([r]) => r.modelId === '${other}')?.[1].game.hits`) === 7, `${other} forgot its game`);
    const bad = pack(id, { id: 'broken' }); need(!g.errors.length, 'console: ' + g.errors.join(' | ')); await drop(g, bad.subarray(0, bad.length >> 1)); await until('a refusal', `/refused/.test(document.getElementById('toast').textContent)`); need(!(await models(g)).includes('broken') && await g.js(here('guest')), 'a broken pack changed the hall'); need(g.errors.splice(0).length === 1, 'the refusal is not in the console');
    await g.sit(other); await g.advance(0.2); need(await g.js('__p.game.hits') === 7, `${other} lost its game`); return `new machine, three newer versions of it, ${other} kept its game, broken pack refused, ${now.g} shapes and ${now.t} textures`;
  },
  // the way from one machine to the next: no jumps, any key on the way counts, no ball gets lost
  async walk(g) {
    const at = () => g.js(`(() => { const p = __p.parlor.root.worldToLocal(__p.camera.position.clone()); return [p.x, p.y, p.z]; })()`), seat = () => g.js(`__p.parlor.machines.findIndex(r => __p.full.get(r)?.game === __p.game)`); let last, far = 0, jump = 0, was = 0;
    const go = async sec => { for (let t = 0; t < sec; t += 1 / 60) { await g.advance(1 / 60, false); const p = await at(), d = Math.hypot(...p.map((v, i) => v - last[i])); far = Math.max(far, d); jump = Math.max(jump, Math.abs(d - was)); was = d; last = p; } };
    await g.js('requestAnimationFrame = () => 0, __p.enterPlay(__p.parlor.machines[6]), 0'); await g.key('b'); await g.advance(2.5); last = await at();
    const own = () => g.js(`__p.player.tray + __p.player.pourQ + [...__p.full.values()].reduce((n, o) => n + o.game.sim.n + o.game.sim.pending.length, 0)`), balls = await own(); await g.js('__p.game.startCharge()'); await g.advance(0.5, false); await g.js('__p.game.release()'); await g.advance(0.3, false);
    await g.key('ArrowRight'); await go(1.4); need(await seat() === 7 && await g.js('__p.mode') === 'play', `→ from seat 6 led to ${await seat()}`); await g.key('ArrowRight'); await go(2.6); need(await seat() === 8, `→ round the end led to ${await seat()}`);
    await g.key('ArrowRight'); await go(0.25); await g.key('ArrowRight'); await go(0.25); await g.key('ArrowLeft'); await go(1.6); need(await seat() === 9, `→ → ← in a hurry led to ${await seat()}`);
    await g.key('ArrowLeft'); await go(0.2); await g.key('Escape'); await go(2.2); need(await g.js('__p.mode') === 'overview', 'Esc on the way did not lead to the hall'); await g.key('Enter'); await go(1.8); need(await g.js('__p.mode') === 'play', 'Enter in the hall did not lead to a machine');
    // standing in the hall the arrows go from row to row and nobody sits down
    const row = () => g.js(`(() => { const v = __p.rowInView(); return __p.parlor.rows.findIndex(r => r.z === v.z && r.ry === v.ry); })()`), hall = async (key, sec, to) => { for (const k of [key].flat()) { await g.key(k); await go(0.2); } await go(sec); need(await g.js('__p.mode') === 'overview' && await row() === to, `${[key].flat().join(' ')} in the hall led to ${await g.js('__p.mode')}, row ${await row() + 1} and not ${to + 1}`); };
    await g.key('Escape'); await go(2.6); const r0 = await row(); await hall('ArrowRight', 3, (r0 + 1) % 4); await hall('ArrowRight', 3, (r0 + 2) % 4); await hall('ArrowLeft', 3, (r0 + 1) % 4); await hall(['ArrowRight', 'ArrowRight', 'ArrowRight'], 5, r0); await hall('ArrowDown', 5, (r0 + 3) % 4); await hall('ArrowUp', 5, r0);
    await g.key('Enter'); await go(2.2); need(await g.js('__p.mode') === 'play' && Math.floor(await seat() / 8) === r0, `Enter led to seat ${await seat()}, not one in row ${r0 + 1}`);
    need(jump < 2, `the camera jumped: ${jump.toFixed(1)} cm from one step to the next`); await g.advance(4, false); const left = await own(); need(left >= balls - 1 && left <= balls, `${balls} balls before the walk, ${left} after it`); return `fastest ${far.toFixed(1)} cm a frame, steps change by ${jump.toFixed(1)} cm at most, ${left} of ${balls} balls still there (one was shot)`;
  },
  // Z looks at the board alone and stays that way on the next machine; L opens the log in the hall too; Esc leaves
  async view(g) {
    const [id] = await models(g), d = () => g.js('__p.camera.position.distanceTo(__p.controls.target)'); await g.sit(id); await g.advance(0.3); const far = await d(); await g.key('z'); await g.advance(1); const near = await d(); need(near < far * 0.75, `Z moved from ${far.toFixed(0)} to ${near.toFixed(0)}`);
    await g.key('ArrowRight'); await g.advance(3.5); const nxt = await g.js(state), d2 = await d(); need(nxt.mode === 'play' && Math.abs(d2 - near) < 2, `next machine: ${nxt.mode}, distance ${d2.toFixed(0)}`); await g.key('z'); await g.advance(1); need(Math.abs(await d() - far) < 2, 'Z did not go back');
    await g.key('Escape'); await g.advance(3); need(await g.js('__p.mode') === 'overview', 'Esc did not leave'); const hid = () => g.js(`document.getElementById('logp').hidden`); need(await hid(), 'the log was already open'); await g.key('l'); await g.sleep(200); need(!(await hid()), 'L does not open the log in the hall'); return `${far.toFixed(0)} cm seated, ${near.toFixed(0)} cm close, kept on the next machine`;
  },
};
const want = process.argv.slice(2), names = want.length ? want : Object.keys(CASES); let bad = 0;
for (const n of names) {
  if (!CASES[n]) { console.log(`no case "${n}". There are: ${Object.keys(CASES).join(', ')}`); process.exit(1); }
  const g = await openGame({ width: 1000, height: 700 }); try { const msg = await CASES[n](g); need(!g.errors.length, 'console: ' + g.errors.join(' | ')); console.log(`✓ ${n.padEnd(9)} ${msg}`); } catch (e) { bad++; console.log(`✗ ${n.padEnd(9)} ${e.message}`); } finally { await g.close(); }
}
process.exit(bad ? 1 : 0);
