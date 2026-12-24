// A machine folder → the bytes of its pack (a plain zip: machine.json at the top, art/ beside it).
import { readFileSync, readdirSync } from 'node:fs'; import { deflateRawSync, crc32 } from 'node:zlib'; import { ROOT } from './load.mjs';

export function walk(dir, pre = '') { let out = []; for (const e of readdirSync(dir, { withFileTypes: true })) { if (e.name.startsWith('.')) continue; const p = pre + e.name; if (e.isDirectory()) out = out.concat(walk(new URL(e.name + '/', dir), p + '/')); else out.push(p); } return out; }
export function zip(files) { // files: [name, Buffer][]
  const parts = [], central = []; let off = 0;
  for (const [name, data] of files) {
    const nm = Buffer.from(name), def = deflateRawSync(data, { level: 9 }), store = def.length >= data.length, body = store ? data : def, crc = crc32(data);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(store ? 0 : 8, 8); h.writeUInt32LE(0x00210000, 10); h.writeUInt32LE(crc, 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nm.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(store ? 0 : 8, 10); c.writeUInt32LE(0x00210000, 12); c.writeUInt32LE(crc, 16); c.writeUInt32LE(body.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(off, 42);
    parts.push(h, nm, body); central.push(c, nm); off += 30 + nm.length + body.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, end]);
}
// file names of a machine, manifest first
export const packFiles = id => walk(new URL(id + '/', ROOT)).sort((a, b) => (a === 'machine.json' ? -1 : b === 'machine.json' ? 1 : a.localeCompare(b)));
export const packBytes = (id, names = packFiles(id)) => zip(names.map(n => [n, readFileSync(new URL(id + '/' + n, ROOT))]));
