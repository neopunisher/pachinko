// Machine packs: one zip per machine.
//   machine.json   identity, story, rules, physics and the board layout (see PACKS.md)
//   art/*          board print, ornament plates, spinner faces, reel symbols (svg, png, jpg, webp)
// This file reads a zip (stored or deflated entries), checks it, and decodes its art. Works in Node 18+ and browsers.
import { checkManifest, modelFromManifest } from './models.js';

const MAX_FILES = 200, MAX_BYTES = 48 * 1024 * 1024;
const IMG = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };

async function inflateRaw(u8) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }

// zip bytes → Map(name → Uint8Array). Folders, absolute paths and ".." are refused.
export async function unzip(buf) {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf), dv = new DataView(u.buffer, u.byteOffset, u.byteLength), out = new Map();
  let e = u.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('not a zip file');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true), total = 0;
  if (n > MAX_FILES) throw new Error('too many files in the pack');
  const td = new TextDecoder();
  for (let i = 0; i < n; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('damaged zip directory');
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = td.decode(u.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    if (name.endsWith('/')) continue;
    if (name.startsWith('/') || name.split('/').includes('..') || name.includes('\\')) throw new Error('unsafe path in the pack: ' + name);
    if ((total += usize) > MAX_BYTES) throw new Error('the pack is too large when unpacked');
    const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), data = u.subarray(start, start + csize);
    if (method === 0) out.set(name, data); else if (method === 8) out.set(name, await inflateRaw(data)); else throw new Error('unsupported zip compression in ' + name);
  }
  // a pack zipped as a single folder: drop the folder
  if (!out.has('machine.json')) { const k = [...out.keys()].find(k => /^[^/]+\/machine\.json$/.test(k)); if (k) { const pre = k.slice(0, k.indexOf('/') + 1), o2 = new Map(); for (const [name, d] of out) if (name.startsWith(pre)) o2.set(name.slice(pre.length), d); return o2; } }
  return out;
}

// zip bytes → { manifest, files }. Throws with every problem listed if the pack is not valid.
export async function readPack(buf) {
  const files = await unzip(buf); if (!files.has('machine.json')) throw new Error('the pack has no machine.json');
  let manifest; try { manifest = JSON.parse(new TextDecoder().decode(files.get('machine.json'))); } catch (e) { throw new Error('machine.json is not valid JSON: ' + e.message); }
  const bad = checkManifest(manifest, [...files.keys()]); if (bad.length) throw new Error(`pack "${manifest?.id ?? '?'}": ` + bad.join('; '));
  return { manifest, files };
}

// browser: decode every image under art/ (svg is rasterised by the browser as an image, so scripts in it never run)
export async function decodeArt(files) {
  const art = {};
  await Promise.all([...files].map(async ([name, data]) => {
    const type = IMG[name.split('.').pop().toLowerCase()]; if (!name.startsWith('art/') || !type) return;
    const url = URL.createObjectURL(new Blob([data], { type })), img = new Image(); img.decoding = 'async'; img.src = url;
    try { await img.decode(); art[name] = img; } catch { throw new Error('could not decode ' + name); }
  }));
  return art;
}
export async function loadPack(buf) { const { manifest, files } = await readPack(buf); return modelFromManifest(manifest, await decodeArt(files)); }
