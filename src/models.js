// Machine registry. Machines are not written in code any more: each one is a pack (machines/<id>/ in source,
// packs/<id>.pachi.zip when built) holding machine.json (identity, story, rules, physics, board layout) and art/.
// This file turns a pack manifest into the model object the game, the renderer and the headless tools use.
import { buildLayout, ELEMENT_TYPES, NAIL_TYPES, FRAME_TYPES } from './layout.js';
import { Sim } from './physics.js';

export const FORMAT = 'pachinko-pack/1';
export const MODELS = {}, ORDER = [];
// what starts a jackpot: a draw on the screen, drums, digits or clock (lcd, drum, mech, clock), a full set of cards (collect), the V hole of
// a bowl (bowl), a V under flapping wings (hane), a pocket that is hard to reach (vslot), lines of filled holes (lineup), a race (derby),
// or, on machines that could not be built: enough balls circling a black hole at once (orbit)
const KINDS = ['lcd', 'drum', 'mech', 'clock', 'collect', 'bowl', 'hane', 'vslot', 'lineup', 'derby', 'orbit', 'tune', 'forge', 'sizes', 'rewind', 'collide', 'bounty', 'aura', 'grow', 'liberty'];
const RULE_DEFAULTS = { odds: 99, support: 0, st: 0, kakuhenShare: 0, rounds: 3, perRound: 10, payRound: 15, roundTime: 30, wingOpen: 3, flapOpen: 0.45, flapGap: 0.35, flapRound: 18, payCatch: 0 };

const isNum = v => typeof v === 'number' && Number.isFinite(v), within = (v, lo, hi) => isNum(v) && v >= lo && v <= hi;
const SCREEN = { lcd: ['lcd', 'screen'], drum: ['lcd', 'frame for the drums'], mech: ['digits', 'digit window'], clock: ['clock', 'clock'] }; // the element that shows each kind's draw
const ROLES = { sensor: ['prize', 'bin', 'crest'], pocket: ['start', 'prize', 'side', 'jackpot', 'anvil', 'bin', 'crest'], tulip: ['tulip', 'denchu'], gate: ['gate', 'charge', 'bellows', 'wind', 'chill', 'conscience'], popper: ['charge'], ship: ['bounty'] };
const COUNT = { notches: [3, 12], blades: [1, 12], rows: [1, 9], cols: [1, 9], holes: [1, 9], scale: [0.3, 1.5] }; // element settings that are counts or factors
const NEEDS = { hex: ['x0', 'x1', 'y0', 'y1', 'dx', 'dy'], column: ['x', 'y0', 'y1', 'step'], sweep: ['cx', 'cy', 'r', 'a0', 'a1', 'step'], arc: ['cx', 'cy', 'r', 'a0', 'a1'], line: ['x0', 'y0', 'x1', 'y1'], pins: [], block: ['x', 'y', 'dx', 'dy', 'rows', 'cols'] };
const RANGE = { odds: [1, 1e5], oddsHigh: [1, 1e5], support: [0, 1e4], st: [0, 1e4], kakuhenShare: [0, 1], rounds: [1, 50], perRound: [1, 99], payRound: [0, 999], roundTime: [0.5, 300], wingOpen: [0.1, 120], gateChance: [0, 1], payCatch: [0, 999], flapRound: [1, 99], flapOpen: [0.05, 9], flapGap: [0.05, 9], hours: [2, 60], miniChance: [0, 1], prize: [1, 5000], misses: [1, 999], jackpotLines: [1, 20], laps: [1, 99], need: [1, 50], reach: [1, 18], wind: [1, 99], back: [0.5, 8], loop: [0.5, 8], split: [1, 4], echo: [1, 10], rate: [0.5, 6], paySmash: [0, 999], hold: [0.5, 60], boost: [0.1, 10], wakeBig: [1, 99], drop: [1, 12], sprout: [0, 9], fall: [0.2, 9], copies: [0, 6], assemble: [2, 6], petition: [5, 2000], redress: [0, 99], payAssemble: [0, 99], payToll: [0, 9] };
// how many nails a run would place: checked before any is, as a spacing of nothing never ends
function nailCount(n) {
  const deg = Math.PI / 180, long = (d, step) => d / step + 1;
  if (n.type === 'hex') return long(Math.max(0, n.x1 - n.x0), n.dx) * long(Math.max(0, n.y0 - n.y1), n.dy); if (n.type === 'column') return long(Math.max(0, n.y0 - n.y1), n.step); if (n.type === 'sweep') return long(Math.max(0, n.a0 - n.a1), n.step);
  if (n.type === 'arc') return long(Math.abs(n.a1 - n.a0) * deg * n.r, n.gap ?? 0.8); if (n.type === 'line') return n.n ?? long(Math.hypot(n.x1 - n.x0, n.y1 - n.y0), n.gap ?? 0.8); return n.type === 'block' ? n.rows * n.cols : n.at.length;
}

const SCENES = ['void', 'harp', 'forge', 'scale', 'meadow', 'athanor', 'lounge', 'summit', 'glacier', 'square']; // what can happen in the room round a machine (src/show/)
// Every problem found in a manifest, as plain sentences. `files` (optional) = names of the files in the pack.
export function checkManifest(m, files) {
  if (!m || typeof m !== 'object') return ['machine.json is not an object'];
  const bad = [], need = (ok, msg) => { if (!ok) bad.push(msg); return ok; };
  try { inspect(m, files, bad, need); } catch (e) { bad.push('machine.json is not laid out as a machine: ' + e.message); }
  return bad;
}
function inspect(m, files, bad, need) {
  need(m.format === FORMAT, `format must be "${FORMAT}"`);
  need(typeof m.id === 'string' && /^[a-z][a-z0-9-]{1,31}$/.test(m.id), 'id must be lower-case letters, digits or dashes (2–32 characters)');
  for (const k of ['name', 'maker', 'tagline']) need(typeof m[k] === 'string' && m[k].length > 0 && m[k].length < 80, `${k} is required (text under 80 characters)`);
  if (m.author !== undefined) { need(typeof m.author?.name === 'string' && m.author.name.length > 0 && m.author.name.length < 80, 'author.name must be text under 80 characters'); need(m.author?.url === undefined || /^https:\/\//.test(m.author.url), 'author.url must be an https address'); }
  need(m.era === 'modern' || m.era === 'antique', 'era must be "modern" or "antique"');
  const p = m.palette || {}; for (const k of ['a', 'b', 'c', 'bg1', 'bg2']) need(/^#[0-9a-f]{6}$/i.test(p[k] || ''), `palette.${k} must be a #rrggbb colour`);
  need(Array.isArray(p.led) && p.led.length >= 2, 'palette.led must list at least two colours');
  const lines = m.story?.lines || {}; for (const k in lines) need(Array.isArray(lines[k]) && lines[k].every(t => typeof t === 'string'), `story.lines.${k} must be a list of texts`);
  const R = m.rules || {}; need(KINDS.includes(R.kind), `rules.kind must be one of ${KINDS.join(', ')}`);
  for (const k in RANGE) if (R[k] !== undefined) need(within(R[k], ...RANGE[k]), `rules.${k} must be a number from ${RANGE[k][0]} to ${RANGE[k][1]}`);
  if (R.charge) { need(within(R.charge.need, 1, 200), 'rules.charge.need must be a number from 1 to 200'); need(R.charge.each === undefined || within(R.charge.each, 1, 200), 'rules.charge.each must be a number from 1 to 200'); }
  const b = m.board || {}, E = b.elements || [], N = b.nails || []; need(FRAME_TYPES.includes(b.frame?.type), `board.frame.type must be one of ${FRAME_TYPES.join(', ')}`);
  // every number on the board: a real one, and somewhere near it
  (function walk(o, where) { for (const k in o) { const v = o[k]; if (typeof v === 'number') need(within(v, -2000, 2000), `${where}.${k} is out of range`); else if (v && typeof v === 'object') walk(v, `${where}.${k}`); } })(b, 'board');
  const ids = new Set(), art = new Set(), wings = new Set(E.filter(e => e.type === 'tulip').map(e => e.id));
  for (const e of E) {
    const what = `element "${e.id ?? e.type}"`; if (!need(ELEMENT_TYPES.includes(e.type), `unknown board element type "${e.type}"`)) continue;
    if (e.id !== undefined) { need(typeof e.id === 'string' && !ids.has(e.id), `two board elements share the id "${e.id}"`); ids.add(e.id); }
    if (e.type === 'pocket' || e.type === 'tulip' || e.type === 'sensor') need(typeof e.id === 'string' && e.id, `a ${e.type} at (${e.x}, ${e.y}) has no id`);
    if (e.type === 'attacker') need((e.id ?? 'attacker') === 'attacker', `the jackpot door must have the id "attacker", not "${e.id}"`);
    if (e.type === 'string' || e.type === 'score' || e.type === 'grate') need([e.x0, e.y0, e.x1, e.y1].every(isNum), `${what} needs x0, y0, x1 and y1`);
    else if (e.type !== 'wall' && e.type !== 'lcd') need(isNum(e.x) && isNum(e.y), `${what} needs x and y`);
    if (ROLES[e.type] && e.role !== undefined) need(ROLES[e.type].includes(e.role), `${what}: a ${e.type} cannot have the role "${e.role}" (${ROLES[e.type].join(', ')})`);
    for (const k of ['pay', 'payV', 'payMiss']) if (e[k] !== undefined) need(within(e[k], 0, 5000), `${what}: ${k} must be a number of balls`);
    for (const pz of [...e.prizes || [], ...e.runners || []]) for (const k of ['pay', 'prize']) if (pz[k] !== undefined) need(within(pz[k], 0, 5000), `${what}: every ${k} must be a number of balls`);
    for (const k in COUNT) if (e[k] !== undefined) need(within(e[k], ...COUNT[k]), `${what}: ${k} must be from ${COUNT[k][0]} to ${COUNT[k][1]}`);
    if (e.arc) need((e.arc.step ?? 6) >= 0.5, `${what}: arc.step must be at least 0.5`);
    for (const o of e.opens || []) need(wings.has(o), `${what} opens "${o}", which is not a tulip on the board`);
    for (const k of ['art', 'face', 'label', 'hand', 'wing']) if (typeof e[k] === 'string') art.add(e[k]);
    for (const k of ['label', 'wheelArt', 'hubArt']) if (typeof e.style?.[k] === 'string') art.add(e.style[k]);
    for (const it of [...e.items || [], ...e.runners || []]) if (it.art) art.add(it.art);
  }
  for (const k of ['miniOpens', 'missOpens']) for (const o of R[k] || []) need(wings.has(o), `rules.${k} names "${o}", which is not a tulip on the board`);
  let nails = 0; for (const n of N) {
    if (!need(NAIL_TYPES.includes(n.type), `unknown nail run type "${n.type}"`)) continue;
    const miss = (NEEDS[n.type] || []).filter(k => !isNum(n[k])); if (!need(!miss.length, `a "${n.type}" nail run needs ${miss.join(', ')}`)) continue;
    const gaps = n.type === 'hex' ? ['dx', 'dy'] : ['step', 'gap'], thin = gaps.filter(k => n[k] !== undefined && !(n[k] >= 0.2)); if (!need(!thin.length, `a "${n.type}" nail run: ${thin.join(' and ')} must be at least 0.2`)) continue;
    if (n.type === 'pins' && !need(Array.isArray(n.at) && n.at.every(q => isNum(q[0]) && isNum(q[1])), 'a "pins" nail run needs at: [[x, y], …]')) continue;
    nails += nailCount(n);
  }
  need(nails <= 3000, `the board has room for 3000 nails, not ${Math.round(nails)}`);
  if (b.art) art.add(b.art); for (const k in m.art || {}) art.add(m.art[k]);
  if (m.show) need(SCENES.includes(m.show.scene), `show: there is no scene "${m.show.scene}" (there is: ${SCENES.join(', ')})`);
  for (const k in m.relief || {}) { need(within(m.relief[k], 0, 2), `relief: the depth of "${k}" must be 0 to 2 cm`); need(art.has(k), `relief: "${k}" is not a picture this machine uses`); }
  if (files) for (const a of art) need(files.includes(a), `art file "${a}" is named in machine.json but is not in the pack`);
  if (bad.length) return;
  let L; try { L = buildLayout(b, m.physics); new Sim(L); } catch (e) { bad.push('board does not build: ' + e.message); return; }
  const roles = L.sensors.map(s => L.meta[s.id]?.role), part = t => E.find(e => e.type === t), num = v => isNum(v) && v > 0;
  if (SCREEN[R.kind]) { need(part(SCREEN[R.kind][0]), `rules.kind "${R.kind}" needs a ${SCREEN[R.kind][0]} element (the ${SCREEN[R.kind][1]})`); need(roles.includes('start'), `rules.kind "${R.kind}" needs a pocket with role "start"`); }
  if (R.roll) need(num(R.roll.need) && num(R.roll.balls) && part('well'), 'rules.roll needs a well element and the numbers need and balls');
  if (R.kind === 'orbit') need(part('well') && num(R.need) && num(R.reach), 'rules.kind "orbit" needs a well element (the black hole), need (balls in orbit for the jackpot) and reach (cm, how far it pulls during one)');
  else if (R.kind === 'forge') need(part('burner') && part('ice') && roles.includes('attacker') && num(R.crack) && num(R.blow), 'rules.kind "forge" needs a burner, an ice element over an attacker, and the numbers crack (what a blow of the hammer takes off the ice) and blow (shots for which the bellows fan the fire)');
  else if (R.kind === 'sizes') {
    const three = v => Array.isArray(v) && v.length === 3 && v.every(num), kinds = Object.keys(b.matter || {}); need(Array.isArray(b.sizes) && b.sizes.length === 3 && b.sizes.every(k => kinds.includes(k)), 'rules.kind "sizes" needs board.sizes: the names of three kinds of board.matter, smallest first');
    need(three(R.fill) && three(R.worth) && num(R.swap) && roles.includes('bin'), 'rules.kind "sizes" needs pockets with the role bin, fill and worth (three numbers each: balls that fill the tube of each size, and what one pays) and swap (seconds until the rings change places)');
    need(Array.isArray(R.acts) && R.acts.length === R.rounds && R.acts.every(a => kinds.includes(a.to) && num(a.perRound)) && E.some(e => e.type === 'changer' && e.id === 'nozzle'), 'rules.acts must say for each round what every shot turns into (to, split) and how many balls fill it (perRound); the board needs a changer with the id "nozzle"');
  }
  else if (R.kind === 'tune') { const n = E.filter(e => e.type === 'string').map(e => e.n); need(n.length > 2 && num(R.perRound) && num(R.payRound) && num(R.linePay) && num(R.rest) && num(R.bpm), 'rules.kind "tune" needs string elements numbered n and the numbers perRound and payRound (notes in a jackpot and what each pays), linePay, bpm and rest (part of the time from shot to shot before the next note)'); need(Array.isArray(R.tune) && R.tune.length > 0 && R.tune.every(l => Array.isArray(l) && l.length > 0 && l.every(k => n.includes(k))), 'rules.tune must be lines of string numbers: [[0, 2, 4], [3, 1]]'); }
  else if (R.kind === 'rewind') need(roles.includes('wind') && roles.includes('attacker') && num(R.wind) && num(R.back) && num(R.need) && b.matter?.echo, 'rules.kind "rewind" needs gates with the role wind, an attacker, a kind of board.matter called "echo" and the numbers wind (passes that wind the spring), back (seconds that time runs back) and need (echoes in pockets for the jackpot)');
  else if (R.kind === 'collide') { const ring = part('ring'); need(ring && roles.includes('attacker') && num(R.need) && num(R.hold) && Array.isArray(ring.to) && ring.to.length > 0 && ring.to.every(k => b.matter?.[k]), 'rules.kind "collide" needs a ring element whose `to` names kinds of board.matter, an attacker and the numbers need (smashes for the jackpot) and hold (seconds a ball waits in the ring)'); }
  else if (R.kind === 'bounty') need(roles.includes('bounty') && roles.includes('attacker') && num(R.need) && Array.isArray(R.bounties) && R.bounties.length > 0 && R.bounties.every(num), 'rules.kind "bounty" needs a ship element, an attacker, need (catches for the jackpot) and bounties (what the 1st, 2nd … catch pays)');
  else if (R.kind === 'aura') need(part('beacon') && roles.includes('crest') && roles.includes('attacker') && num(R.need), 'rules.kind "aura" needs a beacon element (it has its own shaft and crest), an attacker and need (woken balls for the jackpot)');
  else if (R.kind === 'grow') need(part('seed') && roles.includes('attacker'), 'rules.kind "grow" needs a seed element (the crystal) and an attacker');
  else if (R.kind === 'liberty') need(part('greatbell') && part('commons') && part('press') && roles.includes('conscience') && roles.includes('attacker') && R.petition > 0, 'rules.kind "liberty" needs a greatbell, a commons, a press, a gate with role "conscience", an attacker and rules.petition (how many sign)');
  else if (R.kind === 'hane') need(part('hane'), 'rules.kind "hane" needs a hane element (the wings) on the board');
  else if (R.kind === 'lineup') { need(part('holes'), 'rules.kind "lineup" needs a holes element'); need(Array.isArray(R.linePays) && R.linePays.length > 0 && R.linePays.every(num) && num(R.misses) && num(R.jackpotLines) && num(R.prize), 'rules.kind "lineup" needs linePays (balls for the 1st, 2nd … line), misses, jackpotLines and prize'); }
  else if (R.kind === 'derby') { const run = part('track')?.runners || []; need(run.length > 1 && run.every(r => num(r.prize)), 'rules.kind "derby" needs a track element with at least two runners, each with a prize'); need(num(R.laps), 'rules.laps (steps to win) is required'); run.forEach((r, i) => need(Object.values(L.meta).some(m => m.runner === i), `no pocket moves runner ${i}`)); }
  else {
    if (R.kind === 'vslot') need(roles.includes('jackpot'), 'rules.kind "vslot" needs a pocket with role "jackpot"'); if (R.kind === 'bowl') need(part('bowl'), 'rules.kind "bowl" needs a bowl element');
    if (R.kind === 'collect') need(Object.values(L.meta).some(q => q.card), 'rules.kind "collect" needs pockets with a card'); if (!R.prize && R.kind !== 'sizes') need(roles.includes('attacker'), 'the board has no attacker (the jackpot door)');
  }
}

// manifest (+ decoded art, in the browser) → model
export function modelFromManifest(m, art = {}) {
  const bad = checkManifest(m); if (bad.length) throw new Error(`machine "${m?.id ?? '?'}": ` + bad.join('; '));
  const R = { ...RULE_DEFAULTS, ...m.rules }; R.p = 1 / R.odds; R.pHigh = 1 / (R.oddsHigh ?? R.odds);
  const display = { kind: R.kind, ...m.display };
  return { id: m.id, era: m.era, name: m.name, maker: m.maker, author: m.author?.name || '', tagline: m.tagline, pal: m.palette, style: m.style || {}, display, idol: display.scene === 'idol', story: m.story || {}, rules: R, manifest: m, art, artMap: m.art || {}, layout: () => buildLayout(m.board, m.physics) };
}
export function register(model) { MODELS[model.id] = model; if (!ORDER.includes(model.id)) ORDER.push(model.id); return model; }
export function unregister(id) { delete MODELS[id]; const i = ORDER.indexOf(id); if (i >= 0) ORDER.splice(i, 1); }
