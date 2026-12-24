// Machine packs: one zip per machine.
//   machine.json   identity, story, rules, physics and the board layout (see PACKS.md)
//   art/*          board print, ornament plates, spinner faces, reel symbols (svg, png, jpg, webp)
// This file reads a zip (stored or deflated entries), checks it, and decodes its art. Works in Node 18+ and browsers.
import { checkManifest, modelFromManifest } from './models.js';

const MAX_FILES = 200, MAX_BYTES = 48 * 1024 * 1024, MAX_PIXELS = 4096 * 4096, TOO_BIG = 'the pack is too large when unpacked';
const IMG = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };

// unpack one entry, giving up as soon as it grows past `room` bytes: the size a zip states about itself proves nothing
async function inflateRaw(u8, room) {
  const r = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; if ((n += value.length) > room) { r.cancel().catch(() => {}); throw new Error(TOO_BIG); } parts.push(value); }
  const out = new Uint8Array(n); n = 0; for (const p of parts) { out.set(p, n); n += p.length; } return out;
}
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
function crc32(u8) { let c = -1; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return ~c >>> 0; }

// zip bytes → Map(name → Uint8Array). Absolute paths and ".." are refused, the hidden files macOS adds are left out.
export async function unzip(buf) { try { return await read(buf); } catch (e) { throw e instanceof RangeError ? new Error('the zip is damaged or cut short') : e; } }
async function read(buf) {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf), dv = new DataView(u.buffer, u.byteOffset, u.byteLength), out = new Map();
  let e = u.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('not a zip file');
  if (dv.getUint16(e + 10, true) === 0xffff || dv.getUint32(e + 16, true) === 0xffffffff) throw new Error('zip64 archives are not supported: make a plain zip');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true), total = 0;
  if (n > MAX_FILES) throw new Error('too many files in the pack');
  const td = new TextDecoder();
  for (let i = 0; i < n; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('damaged zip directory');
    const flags = dv.getUint16(p + 8, true), crc = dv.getUint32(p + 16, true), method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = td.decode(u.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    if (name.endsWith('/') || name.split('/').some(q => q === '__MACOSX' || q.startsWith('.') && q !== '..')) continue;
    if (name.startsWith('/') || name.split('/').includes('..') || name.includes('\\')) throw new Error('unsafe path in the pack: ' + name);
    if (out.has(name)) throw new Error('the pack holds two files called ' + name);
    if (flags & 1) throw new Error('the zip is locked with a password');
    const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), data = u.subarray(start, start + csize);
    if (method !== 0 && method !== 8) throw new Error('unsupported zip compression in ' + name);
    let file; try { file = method ? await inflateRaw(data, MAX_BYTES - total) : data; } catch (x) { throw x.message === TOO_BIG ? x : new Error(name + ' is damaged in the zip'); }
    if ((total += file.length) > MAX_BYTES) throw new Error(TOO_BIG);
    if (file.length !== usize || crc32(file) !== crc) throw new Error(name + ' is damaged in the zip');
    out.set(name, file);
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
    try { await img.decode(); } catch { throw new Error('could not decode ' + name); } finally { URL.revokeObjectURL(url); } // decoded: the picture no longer needs its address
    if (img.naturalWidth * img.naturalHeight > MAX_PIXELS) throw new Error(`${name} is too large (${img.naturalWidth} × ${img.naturalHeight}); 4096 × 4096 is the limit`);
    art[name] = img;
  }));
  return art;
}
export async function loadPack(buf) { const { manifest, files } = await readPack(buf); return modelFromManifest(manifest, await decodeArt(files)); }
