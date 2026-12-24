// node tools/check.mjs [id ...]   the check a machine has to pass to be merged (CI runs it on every pull request)
//   manifest   valid, its art is all there, and it names its author
//   rest       no spot a ball can reach where it could come to rest
//   play       1,500 balls under the full rules: the game finishes, and pays back between 40% and 600%
// Jackpots are rare on long-odds machines, so none in a run is reported, not failed.
import { readdirSync } from 'node:fs';
import { checkManifest } from '../src/models.js';
import { restSpots } from '../src/rest.js';
import { machineIds, readManifest, MODELS, ROOT } from './load.mjs';
import { reachable, swept } from './rest.mjs';
import { play } from './play.mjs';
const BALLS = 1500, POWER = [0.45, 0.75], LOW = 40, HIGH = 600;
const walk = (dir, pre = '') => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(new URL(e.name + '/', dir), pre + e.name + '/') : [pre + e.name]);
const want = process.argv.slice(2), have = machineIds(); let failed = 0;
for (const id of want) if (!have.includes(id)) { console.log(`✗ ${id}: no machines/${id}/machine.json`); failed++; }
for (const id of have.filter(i => !want.length || want.includes(i))) {
  const m = readManifest(id), bad = checkManifest(m, walk(new URL(id + '/', ROOT)));
  if (m.id !== id) bad.push(`id "${m.id}" does not match its folder`);
  if (!m.author?.name) bad.push('author.name is missing: say who made the machine');
  let note = '';
  if (!bad.length) {
    const L = MODELS[id].layout(), can = reachable(L), rest = restSpots(L).filter(s => can(s.x, s.y) && !swept(L, s));
    for (const s of rest) bad.push(`a ball can come to rest at (${s.x.toFixed(2)}, ${s.y.toFixed(2)})`);
    const r = play(MODELS[id], BALLS, POWER), back = Math.round(r.won / r.shots * 100);
    if (r.timeout) bad.push(`the game never finished: ${r.stuck} balls left on the board`);
    if (back < LOW || back > HIGH) bad.push(`pays back ${back}%, outside ${LOW}-${HIGH}%`);
    note = `payback ${back}%, ${r.hits} jackpots in ${BALLS} balls`;
  }
  if (bad.length) failed++;
  console.log(`${bad.length ? '✗' : '✓'} ${id}  ${note}` + bad.map(b => '\n    ' + b).join(''));
}
if (failed) { console.log(`${failed} failed`); process.exit(1); }
