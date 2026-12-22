// node tools/pack.mjs [id ...]   → packs/<id>.pachi.zip for every machine under machines/, plus packs/index.json
// A pack is a plain zip: machine.json at the top, art/ beside it. Each manifest is checked before it is zipped.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, rmSync, existsSync } from 'node:fs';
import { deflateRawSync, crc32 } from 'node:zlib';
import { checkManifest } from '../src/models.js';
import { readPack } from '../src/pack.js';
import { machineIds, hallOrder, ROOT } from './load.mjs';

function walk(dir, pre = '') { let out = []; for (const e of readdirSync(dir, { withFileTypes: true })) { if (e.name.startsWith('.')) continue; const p = pre + e.name; if (e.isDirectory()) out = out.concat(walk(new URL(e.name + '/', dir), p + '/')); else out.push(p); } return out; }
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
const OUT = new URL('../packs/', import.meta.url); mkdirSync(OUT, { recursive: true });
const want = process.argv.slice(2), all = machineIds(), index = []; let failed = 0;
for (const id of hallOrder()) {
  const dir = new URL(id + '/', ROOT), names = walk(dir).sort((a, b) => (a === 'machine.json' ? -1 : b === 'machine.json' ? 1 : a.localeCompare(b)));
  const m = JSON.parse(readFileSync(new URL('machine.json', dir), 'utf8')), bad = checkManifest(m, names);
  if (m.id !== id) bad.push(`id "${m.id}" does not match its folder "${id}"`);
  if (bad.length) { failed++; console.log(`✗ ${id}\n   ` + bad.join('\n   ')); continue; }
  const file = `${id}.pachi.zip`;
  if (!want.length || want.includes(id) || !existsSync(new URL(file, OUT))) {
    const buf = zip(names.map(n => [n, readFileSync(new URL(n, dir))])); writeFileSync(new URL(file, OUT), buf);
    const back = await readPack(buf); if (back.files.size !== names.length) throw new Error('round trip lost files in ' + id); // read it back the way the game will
    console.log(`✓ ${file}  ${(buf.length / 1024).toFixed(0)} kB  ${names.length} files`);
  }
  index.push({ id, file, name: m.name, author: m.author?.name, bytes: statSync(new URL(file, OUT)).size });
}
for (const f of readdirSync(OUT)) if (f.endsWith('.pachi.zip') && !index.some(i => i.file === f)) rmSync(new URL(f, OUT)); // machines that were removed
writeFileSync(new URL('index.json', OUT), JSON.stringify({ format: 'pachinko-pack/1', machines: index }, null, 1) + '\n');
console.log(`packs/index.json: ${index.length} machines` + (failed ? `, ${failed} FAILED` : ''));
if (failed) process.exit(1);
