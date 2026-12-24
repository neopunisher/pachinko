// Surface relief. One height map per surface, in centimetres, feeds everything that gives it depth:
//   normal map      detail that only has to catch the light: grain, brushing, ink, engraving, seams
//   occlusion map   grooves and pits get less light and are a little rougher
//   displaced mesh  what a finger could feel: bevels, mouldings, raised letters and figures (solid)
// A field is { w, h, px, z }: w × h samples, px cm apart, row 0 at the top, z = height in cm.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rng = seed => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), soft = u => u * u * (3 - 2 * u), round = u => Math.sqrt(Math.max(0, 1 - (1 - u) * (1 - u))), bevelled = u => Math.sin(clamp(u, 0, 1) * Math.PI / 2);

// ---------------------------------------------------------------- fields
export function field(w, h, px, f) { const z = new Float32Array(w * h); if (f) for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) z[i] = f(x, y, i); return { w, h, px, z }; }
export const map = (F, f) => ({ ...F, z: F.z.map(f) });
// smooth over about r samples (three box passes come close to a Gaussian). wrap: the field is a tile. Both passes run along the rows, the
// way the samples lie in memory: going down the columns one by one took four times as long
export function blur(F, r, wrap = false) {
  const { w, h } = F; r = Math.round(r); if (r < 1) return F; const k = 1 / (2 * r + 1), at = (i, n) => (wrap ? ((i % n) + n) % n : i < 0 ? 0 : i >= n ? n - 1 : i), sums = new Float64Array(w); let a = F.z, b = new Float32Array(w * h), c = new Float32Array(w * h);
  const across = (s, d) => { // four rows at a time: each sum has to wait for the one before it, so four of them take no longer than one
    for (let y = 0; y < h; y += 4) {
      const n = Math.min(4, h - y), a = y * w, b = n > 1 ? a + w : a, c = n > 2 ? b + w : a, e = n > 3 ? c + w : a; let A = 0, B = 0, C = 0, E = 0, x = 0;
      for (let i = -r; i <= r; i++) { const q = at(i, w); A += s[a + q]; B += s[b + q]; C += s[c + q]; E += s[e + q]; }
      const slow = to => { for (; x < to; x++) { d[e + x] = E * k; d[c + x] = C * k; d[b + x] = B * k; d[a + x] = A * k; const p = at(x + r + 1, w), q = at(x - r, w); A += s[a + p] - s[a + q]; B += s[b + p] - s[b + q]; C += s[c + p] - s[c + q]; E += s[e + p] - s[e + q]; } };
      slow(Math.min(r, w)); for (const to = w - r - 1; x < to; x++) { d[e + x] = E * k; d[c + x] = C * k; d[b + x] = B * k; d[a + x] = A * k; const p = x + r + 1, q = x - r; A += s[a + p] - s[a + q]; B += s[b + p] - s[b + q]; C += s[c + p] - s[c + q]; E += s[e + p] - s[e + q]; } slow(w);
    }
  };
  const down = (s, d) => { sums.fill(0); for (let i = -r; i <= r; i++) { const o = at(i, h) * w; for (let x = 0; x < w; x++) sums[x] += s[o + x]; } for (let y = 0, o = 0; y < h; y++, o += w) { const p = at(y + r + 1, h) * w, q = at(y - r, h) * w; for (let x = 0; x < w; x++) { d[o + x] = sums[x] * k; sums[x] += s[p + x] - s[q + x]; } } };
  for (let n = 0; n < 3; n++) { across(a, b); down(b, c); a = c; } return { ...F, z: c };
}
// the same for a picture with an outline: only what is inside counts, so heights do not sag toward the empty space around it. a: 0 outside … 1 inside
function blurInside(F, a, r) { if (!a.some(v => v < 1)) return blur(F, r); const n = blur({ ...F, z: F.z.map((v, i) => v * a[i]) }, r), d = blur({ ...F, z: a }, r); for (let i = 0; i < n.z.length; i++) n.z[i] = d.z[i] > 1e-3 ? n.z[i] / d.z[i] : 0; return n; }
// distance in samples from every sample to the nearest one where on(i) is true (exact): first up and down its own column, then along the row
export function distance(w, h, on) {
  const N = w * h, FAR = 1e6, d = new Float32Array(N), f = new Float64Array(w), v = new Int32Array(w), z = new Float64Array(w + 1);
  for (let i = 0; i < N; i++) d[i] = on(i) ? 0 : i < w ? FAR : d[i - w] + 1; for (let i = N - w - 1; i >= 0; i--) if (d[i] > d[i + w] + 1) d[i] = d[i + w] + 1;
  if (d[0] >= FAR && d.every(v => v >= FAR)) return d.fill(FAR); // it is true nowhere
  for (let y = 0, o = 0; y < h; y++, o += w) {
    let any = false; for (let q = 0; q < w; q++) { const a = d[o + q]; f[q] = a * a; if (a) any = true; } if (!any) continue; let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < w; q++) { let s; for (;;) { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p); if (s > z[k]) break; k--; } k++; v[k] = q; z[k] = s; z[k + 1] = Infinity; }
    k = 0; for (let q = 0; q < w; q++) { while (z[k + 1] < q) k++; const p = v[k]; d[o + q] = Math.sqrt((q - p) * (q - p) + f[p]); }
  }
  return d;
}
// How far inside the outline of a shape every sample lies, in cm (negative outside; the edge of the picture counts as outside).
// Smooth across the outline, so a coarse mesh still gets a clean edge. A: 1 inside, 0 outside
export function inside(A) {
  const { w, h, px } = A, a = distance(w, h, i => A.z[i] < 0.5), b = distance(w, h, i => A.z[i] >= 0.5);
  return field(w, h, px, (x, y, i) => (Math.min(a[i], x + 0.5, y + 0.5, w - x - 0.5, h - y - 0.5) - b[i]) * px);
}
export function sample(F, u, v) { // u, v from 0 to 1, v = 0 at the top
  const { w, h, z } = F, x = clamp(u * w - 0.5, 0, w - 1), y = clamp(v * h - 0.5, 0, h - 1), i = Math.min(w - 2, x | 0), j = Math.min(h - 2, y | 0), a = x - i, b = y - j, o = j * w + i;
  return (z[o] * (1 - a) + z[o + 1] * a) * (1 - b) + (z[o + w] * (1 - a) + z[o + w + 1] * a) * b;
}

// ---------------------------------------------------------------- maps
const dress = (t, wrap, cm) => { t.anisotropy = 8; if (wrap) { t.wrapS = t.wrapT = THREE.RepeatWrapping; if (cm) t.repeat.set(1 / cm, 1 / cm); } return t; };
export function normalTex(F, { wrap = false, gain = 1, cm = 0 } = {}) {
  const { w, h, px, z } = F, c = mkCanvas(w, h), g = c.getContext('2d'), id = g.createImageData(w, h), o = id.data, k = gain / (2 * px);
  for (let y = 0, i = 0; y < h; y++) {
    const up = (y ? y - 1 : wrap ? h - 1 : 0) * w, dn = (y < h - 1 ? y + 1 : wrap ? 0 : y) * w, r = y * w;
    for (let x = 0; x < w; x++, i += 4) { const gx = (z[r + (x < w - 1 ? x + 1 : wrap ? 0 : x)] - z[r + (x ? x - 1 : wrap ? w - 1 : 0)]) * k, gy = (z[up + x] - z[dn + x]) * k, q = 127.5 / Math.sqrt(gx * gx + gy * gy + 1); o[i] = 127.5 - gx * q; o[i + 1] = 127.5 - gy * q; o[i + 2] = 127.5 + q; o[i + 3] = 255; }
  }
  g.putImageData(id, 0, 0); return dress(new THREE.CanvasTexture(c), wrap, cm);
}
// red: how much light reaches a sample (less, the deeper it lies below its surroundings). green: roughness, higher in the pits
export function cavityTex(F, { wrap = false, cm = 0, r = 4, depth = 0.02, dark = 0.6, rough = [0.8, 0.2] } = {}) {
  const B = blur(F, r, wrap), c = mkCanvas(F.w, F.h), g = c.getContext('2d'), id = g.createImageData(F.w, F.h), o = id.data;
  for (let i = 0; i < F.z.length; i++) { const p = clamp((B.z[i] - F.z[i]) / depth, -1, 1); o[i * 4] = 255 * (1 - dark * Math.max(0, p)); o[i * 4 + 1] = 255 * clamp(rough[0] + rough[1] * p, 0, 1); o[i * 4 + 2] = 255; o[i * 4 + 3] = 255; }
  g.putImageData(id, 0, 0); return dress(new THREE.CanvasTexture(c), wrap, cm);
}

// ---------------------------------------------------------------- tiles: what a material is like up close
// noise that repeats at the edge of the tile: `fx` × `fy` lumps across it
function noise(w, h, fx, fy, seed) {
  const r = rng(seed * 7919 + 17), g = Float32Array.from({ length: fx * fy }, () => r() * 2 - 1);
  return field(w, h, 1, (x, y) => { const u = x / w * fx, v = y / h * fy, i = u | 0, j = v | 0, a = soft(u - i), b = soft(v - j), I = (i + 1) % fx, J = (j + 1) % fy; return (g[j * fx + i] * (1 - a) + g[j * fx + I] * a) * (1 - b) + (g[J * fx + i] * (1 - a) + g[J * fx + I] * a) * b; });
}
const mix = (w, h, px, parts) => { const z = new Float32Array(w * h); for (const [F, k] of parts) for (let i = 0; i < z.length; i++) z[i] += F.z[i] * k; return { w, h, px, z }; };
// cells around scattered points: distances to the nearest and second nearest (hammer marks, leather, stone)
function cells(w, h, n, seed, f) {
  const r = rng(seed * 104729 + 3), P = Array.from({ length: n * n }, (_, i) => [(i % n + 0.15 + r() * 0.7) / n, ((i / n | 0) + 0.15 + r() * 0.7) / n, r()]);
  return field(w, h, 1, (x, y) => { const u = x / w, v = y / h, ci = u * n | 0, cj = v * n | 0; let a = 9, b = 9, id = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = P[((cj + j + n) % n) * n + (ci + i + n) % n]; let dx = Math.abs(p[0] - u), dy = Math.abs(p[1] - v); if (dx > 0.5) dx = 1 - dx; if (dy > 0.5) dy = 1 - dy; const d = Math.sqrt(dx * dx + dy * dy) * n; if (d < a) { b = a; a = d; id = p[2]; } else if (d < b) b = d; } return f(a, b, id); });
}
const N = 256;
const TILES = {
  // cm = size of one tile; z in cm; arm = options for the cavity map (none: only the normal map is used)
  brushed: { cm: 5, z: () => mix(N, N, 0, [[noise(N, N, 5, 256, 1), 0.0022], [noise(N, N, 16, 128, 2), 0.0016], [noise(N, N, 3, 40, 3), 0.002]]), arm: { r: 2, depth: 0.004, dark: 0.15, rough: [0.8, 0.2] } },
  polish: { cm: 8, z: () => mix(N, N, 0, [[noise(N, N, 9, 9, 4), 0.004], [noise(N, N, 60, 60, 5), 0.0004]]) }, // chrome plate is never quite flat
  peel: { cm: 6, z: () => mix(N, N, 0, [[noise(N, N, 40, 40, 6), 0.0022], [noise(N, N, 18, 18, 7), 0.0028], [noise(N, N, 5, 5, 8), 0.004]]) }, // sprayed lacquer
  spark: { cm: 3, z: () => blur(mix(N, N, 0, [[noise(N, N, 128, 128, 9), 0.0035], [noise(N, N, 64, 64, 10), 0.003], [noise(N, N, 21, 21, 11), 0.0015]]), 1, true), arm: { r: 3, depth: 0.004, dark: 0.35, rough: [0.82, 0.18] } }, // eroded mould grain of cabinet plastic
  mould: { cm: 5, z: () => mix(N, N, 0, [[noise(N, N, 9, 9, 12), 0.004], [noise(N, N, 70, 70, 13), 0.0007]]) }, // glossy moulded plastic with slight sinks
  cast: { cm: 5, z: () => { const p = cells(N, N, 13, 14, (a, b, id) => (id > 0.72 ? -Math.max(0, 1 - a * 3.2) : 0)); return blur(mix(N, N, 0, [[noise(N, N, 60, 60, 15), 0.008], [noise(N, N, 24, 24, 16), 0.012], [noise(N, N, 8, 8, 17), 0.018], [p, 0.03]]), 1, true); }, arm: { r: 5, depth: 0.025, dark: 0.6, rough: [0.78, 0.22] } },
  hammer: { cm: 4, z: () => blur(cells(N, N, 9, 18, (a, b) => Math.min(0.55, a) ** 2 * 0.16), 2, true), arm: { r: 8, depth: 0.03, dark: 0.35, rough: [0.85, 0.15] } },
  enamel: { cm: 14, z: () => { const p = cells(N, N, 17, 19, (a, b, id) => (id > 0.9 ? -Math.max(0, 1 - a * 4) : 0)); return mix(N, N, 0, [[noise(N, N, 7, 7, 20), 0.014], [noise(N, N, 23, 23, 21), 0.006], [noise(N, N, 90, 90, 22), 0.0016], [p, 0.02]]); }, arm: { r: 3, depth: 0.012, dark: 0.45, rough: [0.8, 0.2] } }, // fired enamel: wavy, with pinholes
  bamboo: { cm: 5, z: () => mix(N, N, 0, [[noise(N, N, 3, 110, 23), 0.006], [noise(N, N, 5, 46, 24), 0.008], [noise(N, N, 2, 14, 25), 0.01]]), arm: { r: 2, depth: 0.012, dark: 0.5, rough: [0.82, 0.18] } },
  stone: { cm: 5, z: () => blur(mix(N, N, 0, [[cells(N, N, 6, 26, (a, b) => Math.min(1, (b - a) * 4)), 0.05], [noise(N, N, 80, 80, 27), 0.02], [noise(N, N, 22, 22, 28), 0.035], [noise(N, N, 7, 7, 29), 0.05]]), 1, true), arm: { r: 6, depth: 0.05, dark: 0.7, rough: [0.85, 0.15] } },
  leather: { cm: 7, z: () => blur(cells(N, N, 26, 30, (a, b) => soft(clamp((b - a) * 3, 0, 1)) * 0.035), 1, true), arm: { r: 3, depth: 0.02, dark: 0.55, rough: [0.8, 0.2] } },
  knurl: { cm: 2, z: () => field(N, N, 0, (x, y) => { const a = (x + y) / N * 8 % 1, b = ((x - y) / N * 8 % 1 + 1) % 1; return Math.min(Math.min(a, 1 - a), Math.min(b, 1 - b)) * 0.16; }), arm: { r: 5, depth: 0.03, dark: 0.7, rough: [0.8, 0.2] } },
  rubber: { cm: 3, z: () => mix(N, N, 0, [[noise(N, N, 100, 100, 31), 0.005], [noise(N, N, 30, 30, 32), 0.004]]), arm: { r: 3, depth: 0.006, dark: 0.4, rough: [0.85, 0.15] } },
  holes: { cm: 1.3, z: () => field(N, N, 0, (x, y) => { const u = x / N * 2, v = y / N * 2, d = Math.min(...[[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5], [2, 0], [0, 2], [2, 1], [1, 2], [2, 2], [1.5, 0.5], [0.5, 1.5], [1.5, 1.5]].map(p => Math.hypot(u - p[0], v - p[1]))); return -0.16 * soft(clamp((0.3 - d) * 9, 0, 1)); }), arm: { r: 14, depth: 0.05, dark: 1, rough: [0.7, 0.3] } }, // perforated speaker plate
};
const made = {};
export function tile(name) {
  return made[name] ||= (() => { const T = TILES[name], z = T.z(); z.px = T.cm / z.w; return { name, cm: T.cm, z, normal: normalTex(z, { wrap: true, cm: T.cm }), arm: T.arm ? cavityTex(z, { wrap: true, cm: T.cm, ...T.arm }) : null }; })();
}
export const TILE_NAMES = Object.keys(TILES);
export const tileTextures = () => Object.values(made).flatMap(t => [t.normal, t.arm]).filter(Boolean);
// give a material the grain of a tile. Its meshes get texture coordinates in cm (see layOut). coat: the clear coat follows the grain too
export function skin(mat, name, k = 1, { coat = 0 } = {}) {
  const t = tile(name); mat.normalMap = t.normal; mat.normalScale = new THREE.Vector2(k, k); mat.bumpMap = null; if (t.arm) { mat.roughnessMap = t.arm; mat.aoMap = t.arm; }
  if (coat) { mat.clearcoatNormalMap = t.normal; mat.clearcoatNormalScale = new THREE.Vector2(coat, coat); } mat.userData.cm = true; return mat;
}
// a colour picture that is itself a surface (wood): dark lines are pores and gaps, so they lie lower
export function fromPrint(canvas, cm, depth) {
  const { width: w, height: h } = canvas, d = canvas.getContext('2d').getImageData(0, 0, w, h).data, L = field(w, h, cm / w, (x, y, i) => (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255), B = blur(L, 6, true);
  const z = { ...L, z: L.z.map((v, i) => clamp((v - B.z[i]) * 5, -1, 0.35) * depth) }, o = { normal: normalTex(z, { wrap: true, cm }), arm: cavityTex(z, { wrap: true, cm, r: 3, depth: depth * 0.7, dark: 0.55, rough: [0.78, 0.22] }), z };
  o.normal.wrapS = o.normal.wrapT = o.arm.wrapS = o.arm.wrapT = THREE.MirroredRepeatWrapping; return o; // mirrored: no seam where the picture ends
}

// ---------------------------------------------------------------- texture coordinates in centimetres
// Seen straight on to each face (box projection), so grain has the same size on every part. Returns the geometry to use.
export function layOut(geo) {
  if (geo.userData.cm) return geo; const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position.array, n = p.length / 9, uv = new Float32Array(n * 6);
  for (let t = 0; t < n; t++) {
    const o = t * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2], X = Math.abs(ay * bz - az * by), Y = Math.abs(az * bx - ax * bz), Z = Math.abs(ax * by - ay * bx);
    for (let k = 0; k < 3; k++) { const q = o + k * 3, w = t * 6 + k * 2; if (Z >= X && Z >= Y) { uv[w] = p[q]; uv[w + 1] = p[q + 1]; } else if (X >= Y) { uv[w] = p[q + 2]; uv[w + 1] = p[q + 1]; } else { uv[w] = p[q]; uv[w + 1] = p[q + 2]; } }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.userData.cm = true; return g;
}
// the same for a turned part with its axis along z: u runs round it, v along the outline (so brushing and knurls run round, not across)
export function turned(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo, q = g.attributes.position, uv = new Float32Array(q.count * 2); let R = 0; for (let i = 0; i < q.count; i++) R = Math.max(R, Math.hypot(q.getX(i), q.getY(i)));
  for (let i = 0; i < q.count; i += 3) {
    const a = [0, 1, 2].map(k => Math.atan2(q.getY(i + k), q.getX(i + k))), m = a[0]; for (let k = 0; k < 3; k++) { let d = a[k]; while (d - m > Math.PI) d -= 2 * Math.PI; while (d - m < -Math.PI) d += 2 * Math.PI; const r = Math.hypot(q.getX(i + k), q.getY(i + k)); uv[(i + k) * 2] = (r < 1e-4 ? m : d) * R; uv[(i + k) * 2 + 1] = q.getZ(i + k) - r; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.userData.cm = true; return g;
}

// ---------------------------------------------------------------- shapes
// Pushes a picture out of its plane: solid where `alpha` is positive (see inside()), the front follows the heights, the walls go down to `back`.
//   alpha, z: (u, v) → value; W, H in cm. The normals of the front stay flat: the normal map of the same heights does the shading.
export function solid(W, H, alpha, z, { step = 0.1, back = 0, side = 0.5, cells: most = 200 } = {}) {
  const nx = clamp(Math.ceil(W / step), 6, most), ny = clamp(Math.ceil(H / step), 6, most), S = nx + 1, A = new Float32Array(S * (ny + 1)), pos = [], nor = [], uv = [], col = [], idx = [], seen = new Map();
  for (let j = 0, i = 0; j <= ny; j++) for (let k = 0; k <= nx; k++, i++) A[i] = !j || !k || j === ny || k === nx ? Math.min(-0.002, alpha(k / nx, j / ny)) : alpha(k / nx, j / ny);
  const put = (x, y, zz, n, u, v, c) => { pos.push(x, y, zz); nor.push(...n); uv.push(u, 1 - v); col.push(c, c, c); return pos.length / 3 - 1; };
  const vert = (key, u, v) => { let i = seen.get(key); if (i === undefined) seen.set(key, i = put((u - 0.5) * W, (0.5 - v) * H, z(u, v), [0, 0, 1], u, v, 1)); return i; };
  const e = 1, out = (u, v) => { const gx = alpha(u + e / nx, v) - alpha(u - e / nx, v), gy = alpha(u, v - e / ny) - alpha(u, v + e / ny), l = Math.hypot(gx, gy) || 1; return [-gx / l, -gy / l, 0]; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = [j * S + i, j * S + i + 1, (j + 1) * S + i + 1, (j + 1) * S + i], P = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], poly = [];
    for (let k = 0; k < 4; k++) {
      const a = A[c[k]], b = A[c[(k + 1) % 4]]; if (a > 0) poly.push([vert(c[k], P[k][0] / nx, P[k][1] / ny)]);
      if (a > 0 !== b > 0) { const t = a / (a - b), q = P[(k + 1) % 4], u = (P[k][0] + (q[0] - P[k][0]) * t) / nx, v = (P[k][1] + (q[1] - P[k][1]) * t) / ny, lo = Math.min(c[k], c[(k + 1) % 4]); poly.push([vert(S * (ny + 1) + lo * 2 + (k % 2), u, v), u, v]); }
    }
    for (let k = 2; k < poly.length; k++) idx.push(poly[0][0], poly[k][0], poly[k - 1][0]);
    for (let k = 0; k < poly.length; k++) { // two outline points in a row: a piece of the wall
      const a = poly[k], b = poly[(k + 1) % poly.length]; if (a.length < 3 || b.length < 3 || poly.length < 3) continue;
      const q = [a, b].flatMap(([, u, v]) => { const n = out(u, v), U = u - n[0] * 0.06 / W, V = v + n[1] * 0.06 / H, x = (u - 0.5) * W, y = (0.5 - v) * H; return [put(x, y, z(u, v), n, U, V, side), put(x, y, back, n, U, V, side * 0.7)]; });
      idx.push(q[0], q[2], q[1], q[1], q[2], q[3]);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.userData.cm = true; return g;
}
// A rail: the outline `prof` [[across, toward the player], …] drawn along the points `pts` [[x, y], …], mitred at the corners.
// Going along the points, positive `across` is to the left
export function sweep(pts, prof) {
  const pos = [], uv = [], idx = [], n = pts.length, m = prof.length, dir = i => { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }; let len = 0;
  const round_ = [0]; for (let k = 1; k < m; k++) round_.push(round_[k - 1] + Math.hypot(prof[k][0] - prof[k - 1][0], prof[k][1] - prof[k - 1][1]));
  const ring = (p, nx, ny, s) => { const o = pos.length / 3; for (let k = 0; k < m; k++) { pos.push(p[0] + nx * prof[k][0], p[1] + ny * prof[k][0], prof[k][1]); uv.push(s, round_[k]); } return o; };
  const shut = n > 3 && Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]) < 1e-6; // ends where it began: a frame
  let prev = -1; for (let i = 0; i < n; i++) {
    const a = i ? dir(i - 1) : dir(shut ? n - 2 : 0), b = i < n - 1 ? dir(i) : dir(shut ? 0 : n - 2), dot = a[0] * b[0] + a[1] * b[1]; if (i) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const k = Math.min(1.6, 1 / Math.max(0.3, Math.sqrt((1 + dot) / 2))), tx = a[0] + b[0], ty = a[1] + b[1], l = Math.hypot(tx, ty) || 1, mx = -ty / l * k, my = tx / l * k, sharp = i > 0 && i < n - 1 && dot < 0.82;
    const r = ring(pts[i], mx, my, len); if (prev >= 0) for (let q = 0; q < m - 1; q++) idx.push(prev + q, r + q, prev + q + 1, prev + q + 1, r + q, r + q + 1); prev = sharp ? ring(pts[i], mx, my, len) : r;
  }
  if (!shut) for (const [i, o] of [[0, 1], [n - 1, 0]]) { const d = i ? dir(n - 2) : dir(0), r = ring(pts[i], -d[1], d[0], 0); for (let q = 1; q < m - 1; q++) o ? idx.push(r, r + q, r + q + 1) : idx.push(r, r + q + 1, r + q); } // ends
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); g.userData.cm = true; return g;
}
export function join(list) { const g = mergeGeometries(list); g.userData.cm = list.every(q => q.userData.cm); return g; }
// corner points of a rounded rectangle, clockwise from the bottom left, closed
export function rrect(x, y, w, h, r, n = 5) { const o = []; for (const [cx, cy, a0] of [[x + r, y + h - r, 180], [x + w - r, y + h - r, 90], [x + w - r, y + r, 0], [x + r, y + r, -90]]) for (let i = 0; i <= n; i++) { const a = (a0 - 90 * i / n) * Math.PI / 180; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } o.push(o[0].slice()); return o; }
// a bar with a rounded top, w wide, from z0 up to z1
export const barProfile = (w, z0, z1, r = w / 2, n = 4) => { const h = w / 2, o = [[-h, z0]]; for (let i = 0; i <= n; i++) { const a = Math.PI * (1 - i / n / 2); o.push([-h + r + Math.cos(a) * r, z1 - r + Math.sin(a) * r]); } for (let i = 0; i <= n; i++) { const a = Math.PI / 2 * (1 - i / n); o.push([h - r + Math.cos(a) * r, z1 - r + Math.sin(a) * r]); } o.push([h, z0]); return o; };

// ---------------------------------------------------------------- prints
// Heights guessed from a picture: every patch of colour is a pillow with rounded edges, outlines are grooves, lighter patches stand higher
export function emboss(rgba, w, h, px, { depth = 0.25, pillow = 0.3 } = {}) {
  const L = new Float32Array(w * h), edge = new Uint8Array(w * h); for (let i = 0; i < L.length; i++) L[i] = (rgba[i * 4] * 0.3 + rgba[i * 4 + 1] * 0.59 + rgba[i * 4 + 2] * 0.11) / 255;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; let d = 0; for (let k = 0; k < 3; k++) d = Math.max(d, Math.abs(rgba[(i + 1) * 4 + k] - rgba[(i - 1) * 4 + k]), Math.abs(rgba[(i + w) * 4 + k] - rgba[(i - w) * 4 + k])); edge[i] = d > 30 ? 1 : 0; }
  const D = distance(w, h, i => edge[i]), r = pillow / px; return { w, h, px, z: L.map((l, i) => depth * (0.12 + 0.55 * round(Math.min(1, D[i] / r)) + 0.33 * l)) };
}
// Everything a printed, moulded part needs: { map, normal, arm, geo, z }, from its picture and, if there is one, its height map
//   W, H in cm; depth: how far the highest point stands above the lowest; bevel: width of the rounded outer edge; thick: z of the lowest point
export function moulding(img, heightImg, W, H, { depth = 0.3, bevel = 0.16, thick = 0.4, pillow, dome = 0, step, disc = false, gain = 1 } = {}) {
  const k = Math.min(512 / Math.max(W, H), 46), w = Math.max(16, Math.round(W * k)), h = Math.max(16, Math.round(H * k)), px = W / w, read = (im, ww = w, hh = h) => { const c = mkCanvas(ww, hh), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, ww, hh); return g.getImageData(0, 0, ww, hh).data; };
  const d = read(img), R = Math.min(W, H) / 2, hole = disc ? field(w, h, px, (x, y) => clamp(0.5 + (R - 0.02 - Math.hypot((x + 0.5) * px - W / 2, (y + 0.5) * px - H / 2)) / (px * 3), 0, 1)) : field(w, h, px, (x, y, i) => d[i * 4 + 3] / 255);
  let z; if (heightImg) { const q = read(heightImg); z = blurInside(field(w, h, px, (x, y, i) => q[i * 4] / 255 * depth), Float32Array.from(hole.z, (_, i) => q[i * 4 + 3] / 255), 1); } else z = blurInside(emboss(d, w, h, px, { depth, pillow: pillow ?? Math.min(0.32, R * 0.3) }), hole.z, 1);
  const S = blur(inside(hole), 2), lost = Math.min(bevel * 0.9, thick * 0.5); for (let i = 0; i < z.z.length; i++) { const u = bevelled(S.z[i] / bevel), y = (i / w | 0) + 0.5, x = i % w + 0.5; z.z[i] = thick + z.z[i] * (0.3 + 0.7 * u) - lost * (1 - u) + (dome ? dome * Math.max(0, 1 - ((x * px - W / 2) ** 2 + (y * px - H / 2) ** 2) / (R * R)) : 0); }
  return { z, alpha: hole, normal: normalTex(blur(z, 1), { gain }), arm: cavityTex(z, { r: 7, depth: Math.max(0.02, depth * 0.4), dark: 0.55, rough: [0.85, 0.15] }), geo: solid(W, H, (u, v) => sample(S, u, v), (u, v) => sample(z, u, v), { step: step ?? clamp(Math.max(W, H) / 70, 0.05, 0.16) }) };
}
// colours run on past the outline, so that no dark fringe shows where the piece ends
export function bleed(img, w, h) {
  const c = mkCanvas(w, h), g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h); g.globalCompositeOperation = 'destination-over'; for (const r of [1.5, 3, 5]) for (let i = 0; i < 8; i++) g.drawImage(img, Math.cos(i * Math.PI / 4) * r, Math.sin(i * Math.PI / 4) * r, w, h); return c;
}
// A part drawn in code. paint(g, kind) is called twice on a W × H cm canvas (units are cm, origin top left): kind 'color', then 'height' (white = high, `depth` cm)
//   alpha(x, y): outline (default: whatever was painted); grain: [tile name, strength], laid over the whole part
//   back: z of its rear edge; flat: only the maps carry the relief, the mesh stays a plain plate
// Two parts that differ only in their colours share everything else: shape, relief and shading are worked out once
const _shapes = new Map(), print64 = (a, h = 0) => { const b = new Int32Array(a.buffer, a.byteOffset, a.byteLength >> 2); let p = 2166136261 ^ h, q = 5381; for (let i = 0; i < b.length; i++) { p = Math.imul(p ^ b[i], 16777619); q = Math.imul(q, 33) ^ b[i]; } return a.length + ':' + p + ':' + q; };
export function drawn(W, H, res, paint, { depth = 0.12, soften = 1, bevel = 0.1, thick = 0.2, back = 0, step, alpha, grain, flat = false } = {}) {
  const w = Math.round(W * res), h = Math.round(H * res), px = W / w, layer = kind => { const c = mkCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.scale(res, res); paint(g, kind); return c; };
  const color = layer('color'), hc = layer('height').getContext('2d').getImageData(0, 0, w, h).data, cc = alpha ? null : color.getContext('2d').getImageData(0, 0, w, h).data, A = field(w, h, px, alpha ? (x, y) => alpha((x + 0.5) * px, (y + 0.5) * px) : (x, y, i) => cc[i * 4 + 3] / 255);
  const key = [W, H, res, depth, soften, bevel, thick, back, step, grain, flat, print64(hc), print64(A.z)].join('|'), known = _shapes.get(key); if (known) return { color, ...known };
  const z = blurInside(field(w, h, px, (x, y, i) => hc[i * 4] / 255 * depth), Float32Array.from(A.z, (_, i) => hc[i * 4 + 3] / 255), soften), S = blur(inside(A), 2); for (let i = 0; i < z.z.length; i++) z.z[i] += thick - bevel * (1 - bevelled(S.z[i] / bevel)); // outline and bevel come from the same smoothed distance, so the rim lies at one height and the walls are smooth
  if (grain) { const T = tile(grain[0]), n = T.z.w; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) z.z[i] += T.z.z[((y * px / T.cm * n) | 0) % n * n + ((x * px / T.cm * n) | 0) % n] * grain[1]; }
  const R = { z, alpha: A, normal: normalTex(z), arm: cavityTex(z, { r: 5, depth: Math.max(0.03, depth * 0.6), dark: 0.6, rough: [0.85, 0.15] }), geo: solid(W, H, (u, v) => sample(S, u, v), flat ? () => thick : (u, v) => sample(z, u, v), { back, step: step ?? clamp(Math.max(W, H) / 90, 0.05, 0.16) }) };
  _shapes.set(key, R); return { color, ...R };
}
// one geometry for all that are alike to the last corner
const _alike = new Map();
export function alike(geo) {
  if (geo.userData.live) return geo; // it changes its shape as it moves
  const k = ['position', 'normal', 'uv', 'color'].map(n => geo.attributes[n] ? print64(geo.attributes[n].array) : '-').join() + (geo.index ? print64(geo.index.array) : ''), q = _alike.get(k); if (!q) { _alike.set(k, geo); return geo; } if (q !== geo) geo.dispose(); return q;
}

// The same shape with fewer triangles, for a machine seen from across the aisle. All corners in one small box become one corner, so the
// surface stays closed; the boxes are flat, because the relief is in their depth. If an edge or the corner of a large face is among them,
// the new corner lies there, and it faces the way the large face does. Loose pieces never grow together, and small ones get finer boxes
export function coarse(geo, cell) {
  const { position: P, normal: N, uv: U, color: K } = geo.attributes, V = P.count, p = P.array, q = N.array, I = geo.index?.array, n = I ? I.length : V, bits = new Int32Array(p.buffer, p.byteOffset, V * 3);
  const slots = new Int32Array(1 << Math.ceil(Math.log2(V * 1.6 + 16))), mask = slots.length - 1, mix = h => { h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); return (h ^ h >>> 12) & mask; }, hash = (x, y, z) => mix(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791));
  // points: vertices at the same place are one
  const own = new Int32Array(V), first = new Int32Array(V); let C = 0; slots.fill(-1);
  for (let i = 0; i < V; i++) { const x = bits[i * 3], y = bits[i * 3 + 1], z = bits[i * 3 + 2]; for (let h = hash(x, y, z); ; h = h + 1 & mask) { const c = slots[h]; if (c < 0) { slots[h] = C; first[C] = i * 3; own[i] = C++; break; } const f = first[c]; if (bits[f] === x && bits[f + 1] === y && bits[f + 2] === z) { own[i] = c; break; } } }
  // pieces, and how large the faces round every point are
  const up = new Int32Array(C), area = new Float32Array(V), big = new Float32Array(C), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < C; i++) up[i] = i;
  for (let t = 0; t < n; t += 3) {
    const a = I ? I[t] : t, b = I ? I[t + 1] : t + 1, c = I ? I[t + 2] : t + 2, x = p[b * 3] - p[a * 3], y = p[b * 3 + 1] - p[a * 3 + 1], z = p[b * 3 + 2] - p[a * 3 + 2], X = p[c * 3] - p[a * 3], Y = p[c * 3 + 1] - p[a * 3 + 1], Z = p[c * 3 + 2] - p[a * 3 + 2], s = Math.hypot(y * Z - z * Y, z * X - x * Z, x * Y - y * X) + 1e-9;
    for (const v of [a, b, c]) { if (s > area[v]) area[v] = s; if (s > big[own[v]]) big[own[v]] = s; } const r = root(own[a]); up[root(own[b])] = r; up[root(own[c])] = r;
  }
  const lo = new Float32Array(C * 3).fill(1e9), hi = new Float32Array(C * 3).fill(-1e9); for (let i = 0; i < C; i++) { const r = root(i) * 3; for (let k = 0; k < 3; k++) { const v = p[first[i] + k]; if (v < lo[r + k]) lo[r + k] = v; if (v > hi[r + k]) hi[r + k] = v; } }
  // boxes. An edge is where the faces round a point look in different directions
  const side = new Int8Array(V), kind = new Int8Array(C).fill(-1), face = v => Math.round(v * 1.4) + 1; for (let i = 0; i < V; i++) { const x = q[i * 3], y = q[i * 3 + 1], z = q[i * 3 + 2], d = side[i] = face(x) * 9 + face(y) * 3 + face(z) + (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) > 0.99995 ? 27 : 0), c = own[i]; // what is quite flat stays apart from the bevel round it
    if (kind[c] < 0) kind[c] = d; else if (kind[c] !== d) kind[c] = 99; }
  const box = new Int32Array(C), key = new Int32Array(C * 4), sum = new Float64Array(C * 4); let B = 0; slots.fill(-1);
  for (let i = 0; i < C; i++) {
    const r = root(i), f = first[i], e = clamp(Math.max(hi[r * 3] - lo[r * 3], hi[r * 3 + 1] - lo[r * 3 + 1], hi[r * 3 + 2] - lo[r * 3 + 2]) / 6, cell / 3, cell), x = Math.floor(p[f] / e), y = Math.floor(p[f + 1] / e), z = Math.floor(p[f + 2] / e * 4); let b;
    for (let h = hash(x, y, z ^ r << 8); ; h = h + 1 & mask) { b = slots[h]; if (b < 0) { b = slots[h] = B++; key[b * 4] = x; key[b * 4 + 1] = y; key[b * 4 + 2] = z; key[b * 4 + 3] = r; break; } if (key[b * 4] === x && key[b * 4 + 1] === y && key[b * 4 + 2] === z && key[b * 4 + 3] === r) break; }
    const w = big[i] *= kind[i] === 99 ? 30 : 1; box[i] = b; b *= 4; sum[b] += p[f] * w; sum[b + 1] += p[f + 1] * w; sum[b + 2] += p[f + 2] * w; sum[b + 3] += w;
  }
  // one vertex for every direction a box has faces in
  const to = new Int32Array(V), best = [], where = []; let m = 0; slots.fill(-1);
  for (let i = 0; i < V; i++) { const b = box[own[i]], k = b * 64 + side[i]; area[i] *= kind[own[i]] === 99 ? 30 : 1; for (let h = mix(k); ; h = h + 1 & mask) { const j = slots[h]; if (j < 0) { slots[h] = to[i] = m++; best.push(i); where.push(k); break; } if (where[j] === k) { to[i] = j; if (area[i] > area[best[j]]) best[j] = i; break; } } }
  const pos = new Float32Array(m * 3), nor = new Float32Array(m * 3), uv = U && new Float32Array(m * 2), col = K && new Float32Array(m * 3), sw = new Float32Array(m), su = new Float32Array(m);
  for (let i = 0; i < V; i++) {
    const j = to[i], w = area[i]; for (let k = 0; k < 3; k++) { nor[j * 3 + k] += q[i * 3 + k] * w; if (K) col[j * 3 + k] += K.array[i * 3 + k] * w; } sw[j] += w;
    if (U) { const a = U.array, r = best[j] * 2; if (Math.abs(a[i * 2] - a[r]) < cell * 2 && Math.abs(a[i * 2 + 1] - a[r + 1]) < cell * 2) { uv[j * 2] += a[i * 2] * w; uv[j * 2 + 1] += a[i * 2 + 1] * w; su[j] += w; } } // not across the seam of a texture
  }
  for (let j = 0; j < m; j++) { const b = Math.floor(where[j] / 64) * 4, l = Math.hypot(nor[j * 3], nor[j * 3 + 1], nor[j * 3 + 2]) || 1; for (let k = 0; k < 3; k++) { pos[j * 3 + k] = sum[b + k] / sum[b + 3]; nor[j * 3 + k] /= l; if (K) col[j * 3 + k] /= sw[j]; } if (U) { uv[j * 2] /= su[j]; uv[j * 2 + 1] /= su[j]; } }
  const idx = [], B_ = i => box[own[i]]; for (let t = 0; t < n; t += 3) { const a = I ? I[t] : t, b = I ? I[t + 1] : t + 1, c = I ? I[t + 2] : t + 2; if (B_(a) !== B_(b) && B_(b) !== B_(c) && B_(a) !== B_(c)) idx.push(to[a], to[b], to[c]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); if (U) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (K) g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); return g;
}

// outlines for drawn(): 1 inside, 0 outside, with an edge as wide as a sample so that the shape comes out smooth
export const discAt = (R, cx = R, cy = R, e = 0.05) => (x, y) => clamp(0.5 + (R - 0.01 - Math.hypot(x - cx, y - cy)) / e, 0, 1);
export const roundRectAt = (W, H, r, e = 0.05) => (x, y) => { const dx = Math.max(0, Math.abs(x - W / 2) - (W / 2 - r)), dy = Math.max(0, Math.abs(y - H / 2) - (H / 2 - r)); return clamp(0.5 + (r - 0.01 - Math.hypot(dx, dy)) / e, 0, 1); };
// drawing in centimetres. ink(): the colour in the colour pass, the height 0…1 in the height pass
export const grey = v => { const q = Math.round(clamp(v, 0, 1) * 255); return `rgb(${q},${q},${q})`; };
export const inker = (g, kind) => (col, lev) => { g.fillStyle = g.strokeStyle = kind === 'color' ? col : grey(lev); };
export function box(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
export const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); };
// text `size` cm high, centred at x, y; squeezed to at most `max` cm
export function write(g, s, x, y, size, { font = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Arial Black",sans-serif', weight = 900, max = 0, spacing = 0, edge = 0 } = {}) {
  g.save(); g.translate(x, y); g.scale(size / 100, size / 100); g.font = `${weight} 100px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (spacing) g.letterSpacing = spacing * 100 + 'px';
  const w = g.measureText(s).width * size / 100; if (max && w > max) g.scale(max / w, 1); if (edge) { g.lineWidth = edge / size * 200; g.lineJoin = 'round'; g.strokeText(s, 0, 4); } g.fillText(s, 0, 4); g.restore(); return Math.min(w, max || 1e9);
}

// ---------------------------------------------------------------- shapes many parts share
// outline of a fluted wheel or knob: n flutes round a circle
export const fluted = (r, n, amp, per = 6) => new THREE.Shape(Array.from({ length: n * per }, (_, i) => { const a = i / (n * per) * Math.PI * 2, q = r + amp * Math.max(-0.45, Math.cos(a * n)); return new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q); }));
// turned part: its outline [[radius, z], …] spun round the axis that points at the player. Drawn in either direction: the solid is on the inside of the curve
export function spun(pts, n = 40) {
  let a = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }); return turned(new THREE.LatheGeometry((a < 0 ? pts.slice().reverse() : pts).map(p => new THREE.Vector2(p[0], p[1])), n).rotateX(Math.PI / 2));
}
// cut glass: rings of flat facets, each ring turned half a step against the one before. rings [[radius, z], …] from the rim to the top
export function jewel(rings, n = 12) {
  const at = (k, i) => { const [r, z] = rings[k], a = (i + (k % 2) / 2) / n * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, z]; }, p = []; const tri = (...q) => q.forEach(v => p.push(...v));
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const o = k % 2; tri(at(k, i), at(k, i + 1), at(k + 1, i + o)); if (rings[k + 1][0] > 1e-4) tri(at(k, i + 1), at(k + 1, i + 1 + o), at(k + 1, i + o)); }
  const last = rings.length - 1; if (rings[last][0] > 1e-4) for (let i = 1; i < n - 1; i++) tri(at(last, 0), at(last, i), at(last, i + 1));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); return g;
}
