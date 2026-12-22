// node tools/make-art.mjs [id ...]   → writes machines/<id>/art/* from tools/art/<id>.mjs
// Each generator gets the machine's manifest and its built layout, so labels and ornaments sit on the real pockets.
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { buildLayout } from '../src/layout.js';
import { machineIds, readManifest, ROOT } from './load.mjs';
const want = process.argv.slice(2), ids = machineIds().filter(i => !want.length || want.includes(i));
for (const id of ids) {
  const gen = new URL(`./art/${id}.mjs`, import.meta.url); if (!existsSync(gen)) { console.log(id, '— no generator (art is kept as it is)'); continue; }
  const m = readManifest(id), files = (await import(gen.href)).default(m, buildLayout(m.board, m.physics));
  for (const [name, body] of Object.entries(files)) {
    const f = new URL(`${id}/${name}`, ROOT); mkdirSync(new URL('.', f), { recursive: true }); writeFileSync(f, body);
    try { execFileSync('xmllint', ['--noout', f.pathname], { stdio: 'pipe' }); } catch (e) { console.log('  NOT WELL-FORMED', name, String(e.stderr).split('\n')[0]); }
  }
  console.log(id, Object.entries(files).map(([n, b]) => `${n} ${(b.length / 1024).toFixed(0)}k`).join('  '));
}
