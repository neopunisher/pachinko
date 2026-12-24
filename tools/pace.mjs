// The pace control (src/pace.js) on simulated computers: node tools/pace.mjs. Exits 1 if one of them gets a worse picture than it could have
import { makePace } from '../src/pace.js';
let seed = 5, bad = 0; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
// work: what a frame costs in ms, by time, sharpness and place. Graphics time grows faster than the number of pixels (measured on an M4 Max)
const px = (a, t = () => 1) => (now, q, place) => 3 + a * t(now) * (place === 'hall' ? 1 : 0.6) * q ** 2.6;
function run(name, secs, work, want, { hz = 60, where = () => ['hall', false] } = {}) {
  let scale = 1, t = 0, changes = 0, late = 0, debt = 0, n = 0, slow = 0, sharp = 0, was = ''; const step = 1000 / hz, pace = makePace(q => { scale = q; changes++; debt = 45; });
  while (t < secs) {
    const [place, moving] = where(t), cost = work(t, scale, place) * (0.85 + R() * 0.3) + debt; debt = 0; const ms = Math.max(step, Math.ceil(cost / step - 0.35 + (R() - 0.5) * 0.5) * step); t += ms / 1000;
    if (t > secs * 0.3) { n++; sharp += scale; if (ms > step * 1.5 && ms > 17) slow++; } const c = changes; pace.frame(ms, place, moving); if (changes > c && moving && was === place + moving) late++; was = place + moving;
  }
  const q = { sharp: sharp / n, slow: slow / n, changes, late }, ok = want(q) && !late; if (!ok) bad++; console.log(`${ok ? '✓' : '✗'} ${name.padEnd(44)} sharpness ${q.sharp.toFixed(2)}, ${(q.slow * 100).toFixed(0)}% slow frames, ${changes} changes${late ? `, ${late} OF THEM ON THE WAY` : ''}`);
}
const tour = t => t < 5 ? ['hall', false] : (t - 5) % 6 < 1.5 ? ['hall', true] : ['seat', false];
run('a quiet computer', 120, px(8), q => !q.changes); run('a quiet one with a 120 Hz screen', 120, px(8), q => !q.changes, { hz: 120 });
run('a little too much', 120, px(18), q => q.sharp > 0.8 && q.slow < 0.05); run('busy', 120, px(38), q => q.sharp >= 0.6 && q.slow < 0.08); run('busy for a minute, then quiet', 240, px(8, t => t < 60 ? 5 : 1), q => q.sharp > 0.9 && q.slow < 0.05);
run('a slow processor: pixels do not matter', 240, () => 40, q => q.sharp > 0.95); run('a screen that shows 30 pictures a second', 240, () => 5, q => q.sharp > 0.95, { hz: 30 });
run('quiet, a new machine every 6 s', 120, px(9), q => !q.changes, { where: tour }); run('busy, a new machine every 6 s', 180, px(38), q => q.sharp > 0.65 && q.slow < 0.08, { where: tour });
process.exit(bad ? 1 : 0);
