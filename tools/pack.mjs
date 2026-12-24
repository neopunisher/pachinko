// node tools/pack.mjs [id ...]   → packs/<id>.pachi.zip for every machine under machines/, plus packs/index.json
// A pack is a plain zip: machine.json at the top, art/ beside it. Each manifest is checked before it is zipped; a machine that
// fails keeps the last pack that passed. A pack goes only when its machine folder is gone.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, rmSync, existsSync } from 'node:fs';
import { checkManifest } from '../src/models.js';
import { readPack } from '../src/pack.js';
import { machineIds, hallOrder, ROOT } from './load.mjs'; import { packFiles, packBytes } from './zip.mjs';

const OUT = new URL('../packs/', import.meta.url); mkdirSync(OUT, { recursive: true });
const want = process.argv.slice(2), all = machineIds(), index = [], last = new URL('index.json', OUT), before = existsSync(last) ? JSON.parse(readFileSync(last, 'utf8')).machines : []; let failed = 0;
for (const id of want) if (!all.includes(id)) { console.error(`no machine "${id}"\nmachines: ${all.join(' ')}`); process.exit(1); }
for (const id of hallOrder()) {
  const dir = new URL(id + '/', ROOT), names = packFiles(id);
  let m, bad; try { m = JSON.parse(readFileSync(new URL('machine.json', dir), 'utf8')); bad = checkManifest(m, names); if (m.id !== id) bad.push(`id "${m.id}" does not match its folder "${id}"`); } catch (e) { bad = ['machine.json: ' + e.message]; }
  if (bad.length) { const old = before.find(q => q.id === id && existsSync(new URL(q.file, OUT))); if (old) index.push(old); failed++; console.log(`✗ ${id}${old ? ' (its last good pack stays)' : ''}\n   ` + bad.join('\n   ')); continue; }
  const file = `${id}.pachi.zip`;
  if (!want.length || want.includes(id) || !existsSync(new URL(file, OUT))) {
    const buf = packBytes(id, names); writeFileSync(new URL(file, OUT), buf);
    const back = await readPack(buf); if (back.files.size !== names.length) throw new Error('round trip lost files in ' + id); // read it back the way the game will
    console.log(`✓ ${file}  ${(buf.length / 1024).toFixed(0)} kB  ${names.length} files`);
  }
  index.push({ id, file, name: m.name, author: m.author?.name, bytes: statSync(new URL(file, OUT)).size });
}
for (const f of readdirSync(OUT)) if (f.endsWith('.pachi.zip') && !all.includes(f.slice(0, -10))) rmSync(new URL(f, OUT)); // machines that were removed
writeFileSync(new URL('index.json', OUT), JSON.stringify({ format: 'pachinko-pack/1', machines: index }, null, 1) + '\n');
console.log(`packs/index.json: ${index.length} machines` + (failed ? `, ${failed} FAILED` : ''));
if (failed) process.exit(1);
