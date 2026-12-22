// Machine registry. Machines are not written in code any more: each one is a pack (machines/<id>/ in source,
// packs/<id>.pachi.zip when built) holding machine.json (identity, story, rules, physics, board layout) and art/.
// This file turns a pack manifest into the model object the game, the renderer and the headless tools use.
import { buildLayout, ELEMENT_TYPES, NAIL_TYPES, FRAME_TYPES } from './layout.js';

export const FORMAT = 'pachinko-pack/1';
export const MODELS = {}, ORDER = [];
const KINDS = ['lcd', 'drum', 'mech', 'clock', 'collect', 'bowl'];
const RULE_DEFAULTS = { odds: 99, support: 0, st: 0, kakuhenShare: 0, rounds: 3, perRound: 10, payRound: 15, roundTime: 30, wingOpen: 3 };

// Every problem found in a manifest, as plain sentences. `files` (optional) = names of the files in the pack.
export function checkManifest(m, files) {
  const bad = [], need = (ok, msg) => { if (!ok) bad.push(msg); };
  if (!m || typeof m !== 'object') return ['machine.json is not an object'];
  need(m.format === FORMAT, `format must be "${FORMAT}"`);
  need(typeof m.id === 'string' && /^[a-z][a-z0-9-]{1,31}$/.test(m.id), 'id must be lower-case letters, digits or dashes (2–32 characters)');
  for (const k of ['name', 'maker', 'tagline']) need(typeof m[k] === 'string' && m[k].length > 0 && m[k].length < 80, `${k} is required (text under 80 characters)`);
  if (m.author !== undefined) { need(typeof m.author?.name === 'string' && m.author.name.length > 0 && m.author.name.length < 80, 'author.name must be text under 80 characters'); need(m.author?.url === undefined || /^https:\/\//.test(m.author.url), 'author.url must be an https address'); }
  need(m.era === 'modern' || m.era === 'antique', 'era must be "modern" or "antique"');
  const p = m.palette || {}; for (const k of ['a', 'b', 'c', 'bg1', 'bg2']) need(/^#[0-9a-f]{6}$/i.test(p[k] || ''), `palette.${k} must be a #rrggbb colour`);
  need(Array.isArray(p.led) && p.led.length >= 2, 'palette.led must list at least two colours');
  const R = m.rules || {}; need(KINDS.includes(R.kind), `rules.kind must be one of ${KINDS.join(', ')}`);
  const b = m.board || {}; need(FRAME_TYPES.includes(b.frame?.type), `board.frame.type must be one of ${FRAME_TYPES.join(', ')}`);
  const ids = new Set(), art = new Set();
  for (const e of b.elements || []) {
    need(ELEMENT_TYPES.includes(e.type), `unknown board element type "${e.type}"`);
    if (e.id) { need(!ids.has(e.id), `two board elements share the id "${e.id}"`); ids.add(e.id); }
    for (const k of ['art', 'face', 'label', 'hand']) if (typeof e[k] === 'string') art.add(e[k]);
    if (e.style?.label) art.add(e.style.label);
    for (const it of e.items || []) if (it.art) art.add(it.art);
  }
  for (const e of b.elements || []) for (const o of e.opens || []) need(ids.has(o), `element "${e.id ?? e.type}" opens "${o}", which is not on the board`);
  for (const n of b.nails || []) need(NAIL_TYPES.includes(n.type), `unknown nail run type "${n.type}"`);
  if (b.art) art.add(b.art); for (const k in m.art || {}) art.add(m.art[k]);
  if (files) for (const a of art) need(files.includes(a), `art file "${a}" is named in machine.json but is not in the pack`);
  if (!bad.length) { try { const L = buildLayout(b, m.physics); need(L.sensors.some(s => L.meta[s.id]?.role === 'attacker'), 'the board has no attacker (the jackpot door)'); } catch (e) { bad.push('board does not build: ' + e.message); } }
  return bad;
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
