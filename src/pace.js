// Keeps the picture moving while other programs need the graphics chip too: when frames come too slowly the game draws fewer pixels, and
// after a while without trouble it tries more again; a step up that proved too much is tried again later and later. The hall is more
// work than a single machine, so each place has its own step. A change costs one longer frame: it comes when a walk begins or has ended,
// never on the way
export const STEPS = [1, 0.85, 0.72, 0.6]; // width of the picture against full sharpness
const SLOW = 19.5, GOOD = 17.8, FRAMES = 24, LAST = STEPS.length - 1; // milliseconds from one frame to the next, and how many frames make up one opinion
export function makePace(apply) {
  const places = {}; let here = '', now = 0, times = [], skip = 30;
  const set = p => { if (p.at !== now) { now = p.at; skip = 3; times = []; apply(STEPS[now]); } };
  const judge = p => {
    const s = [...times].sort((a, b) => a - b), cut = s.length >> 3, mid = s.slice(cut, s.length - cut), mean = mid.reduce((a, b) => a + b, 0) / mid.length; times = [];
    if (mean > SLOW) {
      p.good = 0; if (!p.at) p.start = mean; if (p.tried) { p.wait = Math.min(240, p.wait * 2.5); p.tried = false; } // the last step up was too much
      if (p.at < LAST) p.at = Math.min(LAST, p.at + (mean > 32 ? 2 : 1)); else if (mean > p.start * 0.85) { p.pause = p.off; p.off = Math.min(600, p.off * 3); p.at = 0; } // it isn't the pixels
    } else if (mean < GOOD && p.at) { p.good += s.length * mean / 1000; if (p.tried && p.good > 5) { p.tried = false; p.wait = 6; } if (p.good > p.wait) { p.at--; p.good = 0; p.tried = true; } }
  };
  return {
    get scale() { return STEPS[now]; }, places,
    frame(ms, place, moving) {
      if (ms > 250) { times = []; skip = 3; return; } // the page was hidden, or something was being prepared
      const p = places[place] ||= { at: Math.max(0, now - 1), good: 0, wait: 6, tried: false, start: 1e9, pause: 0, off: 30 };
      if (place !== here) { if (times.length >= FRAMES) judge(places[here]); times = []; here = place; set(p); }
      if (skip > 0) { skip--; return; } if (p.pause > 0) { p.pause -= ms / 1000; return; }
      times.push(ms); if (times.length > FRAMES * 3) times.shift(); if (!moving && times.length >= FRAMES) { judge(p); set(p); }
    },
  };
}
