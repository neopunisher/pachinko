// SLOW MAGIC: a hill meadow at blue dusk, a long way from anywhere. Small pale flowers stand in drifts, old stones stand in a ring, and behind
// the cabinet turn the rings of a great clock made of light, as slowly as the sky does. Every page of the spell lights a stone. When it is wound
// the whole hill runs backward: the stars draw their trails, pages and petals fly back the way they came, and gold goes over the grass.
// Every memory lights a lantern; with all of them alight the hill comes into flower, stars fall and a hundred lanterns go up
import * as THREE from 'three';
import { BOTTOM } from '../machine.js';
import { metals, noise3, TAU, V3 } from './works.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
const Q = { name: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 'medium' : 'high' }; // (phones and tablets are given less to draw)

const FLOOR = BOTTOM, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), soft = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, wrap = (v, a, b) => a + ((((v - a) % (b - a)) + (b - a)) % (b - a));
const dir = (az, el) => V3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)), g3 = v => `vec3( ${v.x.toFixed(4)}, ${v.y.toFixed(4)}, ${v.z.toFixed(4)} )`, f1 = v => v.toFixed(2);
// the sky turns round POLE · the moon · the plane of the river of stars · the lights of an inn in the valley
const POLE = dir(-0.40, 0.30), E1 = V3().crossVectors(POLE, V3(0, 1, 0)).normalize(), E2 = V3().crossVectors(POLE, E1), MOON = dir(0.47, 0.205), MR = V3().crossVectors(V3(0, 1, 0), MOON).normalize(), MU = V3().crossVectors(MOON, MR), RIVER = V3(0.446, 0.862, 0.240).normalize(), INN = dir(-0.335, -0.030);
// the hill: level where the cabinet stands, rolling round it, falling away to the valley
const hill = (x, z) => { const d = Math.hypot(x, z + 4), far = soft((d - 32) / 70); return FLOOR + far * (3.4 * Math.sin(x * 0.023 + 1.3) * Math.cos(z * 0.019 + 0.4) + 1.6 * Math.sin(x * 0.051 + z * 0.037 + 2)) - 30 * soft((d - 170) / 330) ** 1.4; };
const hash2 = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }, vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g); return (hash2(i, j) * (1 - u) + hash2(i + 1, j) * u) * (1 - w) + (hash2(i, j + 1) * (1 - u) + hash2(i + 1, j + 1) * u) * w; };
const pathX = z => 46 - z * 0.25 + 30 * Math.sin(z * 0.016), onPath = (x, z) => z < 13 && Math.abs(x - pathX(z)) < 7.5, onDais = (x, z) => Math.hypot(x, z - 2) < 32.5, clear = (x, z) => Math.abs(x) < 41 && z > -15 && z < 52;

const LIB = `
  float h1( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float n1( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h1( i ), h1( i + vec2( 1, 0 ) ), f.x ), mix( h1( i + vec2( 0, 1 ) ), h1( i + 1.0 ), f.x ), f.y ); }
  float h3( vec3 p ) { return fract( sin( dot( p, vec3( 127.1, 311.7, 74.7 ) ) ) * 43758.5453 ); }
  float n3( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( h3( i ), h3( i + vec3( 1, 0, 0 ) ), f.x ), mix( h3( i + vec3( 0, 1, 0 ) ), h3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( h3( i + vec3( 0, 0, 1 ) ), h3( i + vec3( 1, 0, 1 ) ), f.x ), mix( h3( i + vec3( 0, 1, 1 ) ), h3( i + 1.0 ), f.x ), f.y ), f.z ); }`;
// what lights the hill besides the sky: the lantern on its post (L0), the open book (L1), the board of the machine, the lanterns of the memories.
// waves: the gold that runs over the grass as time runs back, and the pale ring of a flowering
const LIGHT = `
  uniform float k, gold, goldR, pulse, pulseR, L0k, lit; uniform vec3 L0, L1, warm, ca, cb, cc;
  const vec3 MIST = vec3( 0.047, 0.083, 0.138 );
  vec3 lamps( vec3 p, float a ) { vec3 l0 = L0 - p, l1 = L1 - p, lc = vec3( 0.0, -4.0, 20.0 ) - p; return warm * L0k * ( 0.55 + 0.45 * a ) / ( 1.0 + dot( l0, l0 ) / 380.0 ) + vec3( 1.0, 0.86, 0.62 ) * 0.11 / ( 1.0 + dot( l1, l1 ) / 110.0 ) + vec3( 0.50, 0.62, 0.90 ) * 0.15 / ( 1.0 + dot( lc, lc ) / 700.0 ) + warm * 0.10 * lit / ( 1.0 + dot( p.xz, p.xz ) / 2400.0 ); }
  vec3 waves( vec3 p, float a ) { float d = length( p.xz - vec2( 0.0, -4.0 ) ); return vec3( 1.0, 0.70, 0.24 ) * ( exp( - pow( ( d - goldR ) / 15.0, 2.0 ) ) * ( 0.5 + a ) + 0.05 ) * gold + ca * exp( - pow( ( d - pulseR ) / 18.0, 2.0 ) ) * pulse * ( 0.35 + a ); }
  vec3 haze( vec3 col, vec3 p ) { return mix( col, MIST, smoothstep( 120.0, 420.0, length( p.xz ) ) * 0.9 ); }`;
const glsl = (uniforms, vertexShader, fragmentShader, o = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: LIB + fragmentShader, transparent: true, ...o });
const FLAT = 'varying vec3 p; varying vec3 nn; void main() { p = position; nn = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }';
const QUAD = 'varying vec2 q; void main() { q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }';
const HASH = 'float hv( vec2 p ) { return fract( sin( dot( p, vec2( 12.99, 78.23 ) ) ) * 43758.55 ); }';
const geo = (o, index) => { const g = new THREE.BufferGeometry(); for (const k in o) g.setAttribute(k, new THREE.Float32BufferAttribute(o[k][0], o[k][1])); if (index) g.setIndex(index); return g; };

// a tuft of grass: five blades that lean out of it. uv: across the blade, and how high up it
function tuft(rnd) {
  const P = [], U = [], I = [];
  for (let b = 0; b < 5; b++) { const a = rnd() * TAU, lean = 0.25 + rnd() * 0.75, h = 3.2 + rnd() * 3.4, w = 0.2 + rnd() * 0.15, ox = (rnd() - 0.5) * 1.7, oz = (rnd() - 0.5) * 1.7, cx = Math.cos(a), cz = Math.sin(a), n = P.length / 3;
    for (const [u, v] of [[-1, 0], [1, 0], [-0.62, 0.55], [0.62, 0.55], [0, 1]]) { const out = lean * v * v * h * 0.5; P.push(ox + cx * out - cz * u * w, v * h * (1 - 0.18 * lean * v), oz + cz * out + cx * u * w); U.push(u, v); }
    I.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4); }
  return geo({ position: [P, 3], uv: [U, 2] }, I);
}
// a flower: stem, five petals, an eye. `shut` is the same flower as a bud. uv.x: which part (0 stem, 1 petal, 2 eye) · uv.y: how far up the stem or out along the petal
function bloom() {
  const P = [], C = [], U = [], I = [], H = 5, put = (o, c, u, v) => { P.push(...o); C.push(...c); U.push(u, v); return P.length / 3 - 1; };
  const s = [[-0.07, 0], [0.07, 0], [-0.05, 1], [0.05, 1]].map(([x, v]) => put([x, v * H, 0], [x, v * H, 0], 0, v)); I.push(s[0], s[1], s[2], s[1], s[3], s[2]);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, fold = (r, side, up) => { const q = r * Math.cos(up), e = side * (0.35 + 0.65 * Math.cos(up)); return [Math.cos(a) * q - Math.sin(a) * e, H + r * Math.sin(up), Math.sin(a) * q + Math.cos(a) * e]; };
    const v = [[0.1, 0, 0], [0.62, 0.37, 0.55], [0.62, -0.37, 0.55], [1.02, 0, 1]].map(([r, side, k]) => put(fold(r, side, 0.44 + 0.14 * k), fold(r, side, 1.3), 1, k)); I.push(v[0], v[1], v[2], v[1], v[3], v[2]); }
  const c = put([0, H + 0.14, 0], [0, H + 0.3, 0], 2, 0), rim = Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TAU; return put([Math.cos(a) * 0.25, H + 0.07, Math.sin(a) * 0.25], [Math.cos(a) * 0.1, H + 0.2, Math.sin(a) * 0.1], 2, 1); }); for (let i = 0; i < 6; i++) I.push(c, rim[(i + 1) % 6], rim[i]);
  return geo({ position: [P, 3], shut: [C, 3], uv: [U, 2] }, I);
}
// a standing stone, w × h × d: a rough block that narrows to a slanting top, worn round by a very long time
function menhir(seed, w, h, d, lean = 0) {
  const box = new THREE.BoxGeometry(1, 1, 1, 8, 18, 6); box.deleteAttribute('normal'); box.deleteAttribute('uv'); const g = mergeVertices(box, 1e-4), p = g.attributes.position, v = V3(), slant = (noise3(seed, 1.5, 2.5) - 0.5) * 0.7, sharp = 1.3 + noise3(seed, 5.5, 3.5) * 1.7;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const y = v.y + 0.5, ax = v.x * Math.sqrt(1 - 1.2 * v.z * v.z), az = v.z * Math.sqrt(1 - 1.2 * v.x * v.x), taper = 1 - 0.5 * y ** sharp, top = soft((y - 0.7) / 0.3);
    const x = ax * w * taper * 1.15, z = az * d * taper * 1.15, Y = y * h * (1 + slant * v.x * 2 * y) - top * top * h * 0.2 * ax * ax, q = 1 + (noise3(x * 0.13 + seed, Y * 0.09, z * 0.13) - 0.5) * 0.6 + (noise3(x * 0.45, Y * 0.36 + seed, z * 0.45) - 0.5) * 0.2;
    p.setXYZ(i, x * q + lean * Y + (noise3(seed, Y * 0.05, 7.5) - 0.5) * w * 0.4 * y, Y, z * q); }
  g.computeVertexNormals(); return g;
}
const lathe = (pts, n = 14) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);

export default function build({ env, pal, model }) {
  const root = new THREE.Group(), M = metals(env), rnd = (() => { let z = 2470; return () => (z = (z * 16807) % 2147483647) / 2147483647; })(), add = (g, m, o = root, order = -3) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = order; o.add(q); return q; }, group = (o = root) => { const g = new THREE.Group(); o.add(g); return g; };
  const rules = model?.manifest?.rules ?? {}, WIND = rules.wind ?? 9, NEED = rules.need ?? 10, FEW = Q.name === 'low' ? 0.45 : Q.name === 'medium' ? 0.7 : 1, calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const blue = new THREE.Color(pal.a), goldC = new THREE.Color(pal.b), lilac = new THREE.Color(pal.c), warm = new THREE.Color('#ffb466'), white = new THREE.Color('#ffffff'), moonC = new THREE.Color('#8fb6ff'), pale = new THREE.Color('#cfe0ff'), amber = new THREE.Color('#ffd27a'), c1 = new THREE.Color(), c2 = new THREE.Color(), c3 = new THREE.Color(), v = V3(), w = V3(), to = V3();
  const U = { t: { value: 0 }, T: { value: 0 }, k: { value: 0 }, win: { value: 0 }, gold: { value: 0 }, goldR: { value: -99 }, pulse: { value: 0 }, pulseR: { value: 0 }, bloomR: { value: -99 }, full: { value: 0 }, lit: { value: 0 }, spring: { value: 0 }, L0: { value: V3(40.8, -26.4, 5) }, L0k: { value: 1 }, L1: { value: V3(-43, FLOOR + 10, 10) }, warm: { value: warm }, ca: { value: blue }, cb: { value: goldC }, cc: { value: lilac } };

  // ---------------------------------------------------------------- the sky: dusk, the river of stars, a thin moon, ridge behind ridge
  // The stars lie in rings round the pole, in cells much longer than they are wide: so a star can draw a trail along its ring (len) as the sky turns
  const su = { t: U.t, k: U.k, win: U.win, gold: U.gold, rot: { value: 0 }, len: { value: 0 }, way: { value: 1 } };
  const sky = add(new THREE.SphereGeometry(1500, 48, 32), glsl(su, 'varying vec3 w; void main() { vec4 a = modelMatrix * vec4( position, 1.0 ); w = a.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * a; }', `uniform float t, k, rot, len, way, win, gold; varying vec3 w;
    const vec3 POLE = ${g3(POLE)}, E1 = ${g3(E1)}, E2 = ${g3(E2)}, MOON = ${g3(MOON)}, MR = ${g3(MR)}, MU = ${g3(MU)}, RIVER = ${g3(RIVER)}, INN = ${g3(INN)};
    float layer( vec3 n, float s, float A, float seed, float thick ) {
      float rho = acos( clamp( dot( n, POLE ), -1.0, 1.0 ) ), phi = atan( dot( n, E2 ), dot( n, E1 ) ) - rot, i = floor( rho / s ), rc = ( i + 0.5 ) * s, cnt = max( 3.0, floor( 6.2832 * sin( rc ) / ( s * A ) ) ), u = fract( phi / 6.2832 ) * cnt, j = floor( u ), f = u - j, arc = 6.2832 * sin( rc ) / cnt, v = 0.0;
      for ( int q = 0; q < 2; q ++ ) { // the star of this cell, then the one next door, whose trail reaches in here
        float o = q == 0 ? 0.0 : - way; vec2 id = vec2( i, mod( j + o + cnt, cnt ) ) + seed; float a = h1( id ), m = pow( h1( id + 5.5 ), 5.0 ), along = ( f - o - 0.12 - 0.76 * h1( id + 3.1 ) ) * arc * way, dr = ( rho / s - i - 0.3 - 0.4 * h1( id + 7.7 ) ) * s, wd = s * thick * ( 0.62 + 0.75 * m ), L = len * arc * 0.86, tail = clamp( along, 0.0, L ), d2 = dr * dr + ( along - tail ) * ( along - tail );
        v += step( 0.40, a ) * exp( - d2 / ( wd * wd ) ) * ( 0.22 + 1.7 * m ) * ( 1.0 - 0.6 * tail / max( L, 1e-4 ) ) * ( 0.70 + 0.30 * sin( t * ( 0.9 + 2.6 * a ) + a * 60.0 ) ); }
      return v; }
    void main() {
      vec3 n = normalize( w ); float el = n.y, up = clamp( el, 0.0, 1.0 ), az = atan( n.x, - n.z );
      vec3 col = mix( vec3( 0.088, 0.172, 0.320 ), vec3( 0.019, 0.046, 0.132 ), smoothstep( 0.0, 0.22, up ) ); col = mix( col, vec3( 0.007, 0.015, 0.050 ), smoothstep( 0.15, 0.75, up ) );
      float day = exp( - pow( ( az - 0.62 ) / 0.75, 2.0 ) ) * exp( - max( 0.0, el + 0.02 ) / 0.10 ); col += vec3( 0.42, 0.20, 0.16 ) * day * 0.55 + vec3( 0.10, 0.16, 0.20 ) * exp( - max( 0.0, el ) / 0.06 ) * 0.45;
      float bd = dot( n, RIVER ), dust = n3( n * 5.0 + 2.0 ) * 0.6 + n3( n * 14.0 ) * 0.3 + n3( n * 40.0 ) * 0.1, river = exp( - bd * bd / 0.016 ) * ( 0.25 + 1.1 * dust * dust ) * smoothstep( 0.02, 0.3, el ) * ( 1.0 - 0.7 * smoothstep( 0.52, 0.72, n3( n * 9.0 + 7.0 ) ) * exp( - bd * bd / 0.004 ) );
      col += ( vec3( 0.10, 0.13, 0.24 ) + vec3( 0.10, 0.06, 0.10 ) * dust ) * river * ( 1.5 + 0.8 * win );
      float open = smoothstep( 0.0, 0.16, el ), s = 1.5 * layer( n, 0.0052, 30.0, 1.0, 0.17 ) + 0.9 * layer( n, 0.0034, 44.0, 17.0, 0.19 ) + 3.2 * layer( n, 0.016, 10.0, 41.0, 0.066 );
      col += mix( vec3( 0.80, 0.90, 1.0 ), vec3( 1.0, 0.86, 0.58 ), gold * 0.85 ) * s * open * ( 0.8 + 2.2 * river + 0.5 * win + 0.6 * gold );
      // the moon, three days old, and the rest of it in the light of the earth
      vec2 mq = vec2( dot( n, MR ), dot( n, MU ) ) / 0.031; float md = length( mq ), disc = smoothstep( 1.0, 0.94, md ) * step( 0.0, dot( n, MOON ) ), cut = smoothstep( 0.90, 1.0, length( mq - vec2( 0.40, 0.30 ) ) );
      col += vec3( 1.0, 0.95, 0.84 ) * disc * cut * 1.5 + vec3( 0.20, 0.26, 0.38 ) * disc * ( 1.0 - cut ) * 0.16 + vec3( 0.28, 0.34, 0.50 ) * exp( - md * 0.5 ) * 0.20 * step( 0.0, dot( n, MOON ) );
      // three ridges, each nearer and darker, with the mist of the valley between them; a few windows are lit down there
      vec3 hz = normalize( vec3( n.x, 0.0, n.z ) ), mist = vec3( 0.085, 0.150, 0.250 ) + vec3( 0.20, 0.10, 0.07 ) * day; float e = fwidth( el ) * 1.2;
      float r1 = 0.060 + 0.085 * ( n3( hz * 2.3 + 1.0 ) - 0.45 ) + 0.035 * ( n3( hz * 6.5 + 4.0 ) - 0.5 ) + 0.012 * n3( hz * 21.0 ), r2 = 0.022 + 0.060 * ( n3( hz * 3.4 + 9.0 ) - 0.5 ) + 0.022 * ( n3( hz * 10.0 + 2.0 ) - 0.5 ) + 0.006 * n3( hz * 37.0 ), r3 = -0.022 + 0.040 * ( n3( hz * 5.1 + 15.0 ) - 0.5 ) + 0.012 * ( n3( hz * 17.0 ) - 0.5 );
      col = mix( col, mix( mist, vec3( 0.050, 0.085, 0.160 ), smoothstep( -0.03, 0.10, el ) ) + vec3( 0.07, 0.09, 0.13 ) * smoothstep( 0.085, 0.13, el ), smoothstep( r1 + e, r1 - e, el ) );
      col = mix( col, mix( mist * 0.8, vec3( 0.028, 0.050, 0.100 ), smoothstep( -0.05, 0.06, el ) ), smoothstep( r2 + e, r2 - e, el ) );
      col = mix( col, mix( mist * 0.62, vec3( 0.012, 0.024, 0.050 ), smoothstep( -0.07, 0.02, el ) ), smoothstep( r3 + e, r3 - e, el ) );
      for ( int i = 0; i < 5; i ++ ) { float fi = float( i ); vec3 q = n - normalize( INN + vec3( 0.011 * fi - 0.02, 0.004 * sin( fi * 2.3 ), 0.006 * cos( fi * 1.7 ) ) ); col += vec3( 1.0, 0.62, 0.26 ) * exp( - dot( q, q ) / 2.2e-6 ) * ( 0.75 + 0.25 * sin( t * ( 2.0 + fi ) + fi * 9.0 ) ) * 1.6; }
      col = mix( col, MISTY, smoothstep( -0.03, -0.14, el ) ) + vec3( 0.50, 0.32, 0.08 ) * gold * 0.22 * exp( - max( 0.0, el ) / 0.22 );
      gl_FragColor = vec4( col, k ); }`.replace('MISTY', 'vec3( 0.047, 0.083, 0.138 )'), { side: THREE.BackSide, depthWrite: false }), root, -6);

  // ---------------------------------------------------------------- the ground: grass, the way over the hill, the round of old flags the machine stands on
  const land = new THREE.PlaneGeometry(900, 900, 128, 128).rotateX(-Math.PI / 2); { const p = land.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hill(p.getX(i), p.getZ(i))); land.computeVertexNormals(); }
  add(land, glsl({ ...U }, FLAT, `${LIGHT} uniform float t, win, full, spring; varying vec3 p, nn;
    void main() { vec2 q = p.xz; float d = length( q - vec2( 0.0, -4.0 ) ), a = n1( q * 0.035 ) * 0.55 + n1( q * 0.14 + 3.0 ) * 0.3 + n1( q * 0.7 ) * 0.15;
      vec3 col = mix( vec3( 0.010, 0.030, 0.040 ), vec3( 0.030, 0.085, 0.085 ), a ) * ( 0.55 + 0.6 * dot( normalize( nn ), normalize( vec3( -0.3, 0.8, 0.5 ) ) ) );
      float px = 46.0 - p.z * 0.25 + 30.0 * sin( p.z * 0.016 ), pw = 5.0 + 2.5 * n1( q * 0.2 ), path = smoothstep( pw, pw * 0.45, abs( p.x - px ) ) * smoothstep( 14.0, -4.0, p.z );
      col = mix( col, vec3( 0.058, 0.068, 0.084 ) * ( 0.7 + 0.6 * n1( q * 1.1 ) ), path * 0.8 );
      // far off the flowers are a haze of blue
      float drift = smoothstep( 0.48, 0.70, n1( q * 0.035 + vec2( 3.0, 0.0 ) ) ) * ( 1.0 - path ), fine = clamp( fwidth( q.x ) * 0.9 * 1.6 - 0.3, 0.0, 1.0 ); vec2 fc = floor( q * 0.9 ), ff = fract( q * 0.9 ) - 0.5;
      float dot_ = step( 0.78 - 0.3 * full, h1( fc ) ) * smoothstep( 0.30, 0.06, length( ff - 0.3 * ( vec2( h1( fc + 1.0 ), h1( fc + 2.0 ) ) - 0.5 ) ) ); col += mix( ca, cc, 0.25 ) * drift * mix( dot_ * 0.42, 0.045 + 0.05 * full, fine ) * smoothstep( 60.0, 130.0, d ) * ( 1.0 + full );
      col *= 0.8 + lamps( p, a ) * 5.0;
      // the flags: three courses round, moss in the joints, and a line cut in the outer course that fills with light as the spell is wound
      vec2 c = q - vec2( 0.0, 2.0 ); float dd = length( c ), slab = smoothstep( 31.0, 30.2, dd + 0.9 * n1( q * 0.6 ) );
      if ( slab > 0.0 ) { float course = floor( dd / 10.4 ), ang = atan( c.y, c.x ), cnt = 5.0 + course * 7.0, u = ang / 6.2832 * cnt + course * 0.37, f = fract( u ), joint = min( min( fract( dd / 10.4 ), 1.0 - fract( dd / 10.4 ) ) * 10.4, min( f, 1.0 - f ) * 6.2832 * max( dd, 3.0 ) / cnt ), tone = 0.5 + 0.5 * h1( vec2( course, mod( floor( u ), cnt ) ) );
        vec3 sc = mix( vec3( 0.040, 0.046, 0.060 ), vec3( 0.090, 0.098, 0.122 ), tone * ( 0.55 + 0.45 * n1( q * 0.9 ) ) ); sc = mix( sc, vec3( 0.020, 0.052, 0.040 ), smoothstep( 0.5, 0.78, n1( q * 0.25 + 9.0 ) ) * 0.75 ); sc *= 0.3 + 0.7 * smoothstep( 0.0, 0.4, joint ); sc *= 0.5 + lamps( p, 0.6 ) * 3.6;
        float cut = smoothstep( 0.55, 0.2, abs( dd - 26.2 ) ), turn = fract( 0.25 - ang / 6.2832 ), on = step( turn, spring ) * step( 0.001, spring ); sc = mix( sc * ( 1.0 - 0.5 * cut ), mix( ca, vec3( 1.0, 0.78, 0.36 ), gold ) * 1.5, cut * on ); col = mix( col, sc, slab ); }
      col *= 1.0 - 0.6 * exp( - ( q.x * q.x / 520.0 + ( q.y - 4.0 ) * ( q.y - 4.0 ) / 420.0 ) );
      col += waves( p, a ); gl_FragColor = vec4( haze( col, p ), k * smoothstep( 440.0, 360.0, length( q ) ) ); }`), root, -5);

  // ---------------------------------------------------------------- grass and flowers. They bend to a wind that is told the time of the room: so it too blows backward
  const SWAY = `${HASH} uniform float T; vec3 sway( vec3 a, vec3 base, float id, float up ) { float g = sin( T * 1.1 + base.x * 0.06 + base.z * 0.045 ) * 0.6 + sin( T * 2.3 + base.x * 0.19 - base.z * 0.13 + id * 6.0 ) * 0.4; a.x += g * up * 1.3; a.z += cos( T * 0.9 + id * 12.0 ) * up * 0.5; return a; }`;
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), s3 = V3(), UP = V3(0, 1, 0);
  const sow = (mesh, n, where) => { let i = 0; for (let tries = 0; i < n && tries < n * 60; tries++) { const o = where(); if (!o || onDais(o.x, o.z)) continue; mesh.setMatrixAt(i++, m4.compose(v.set(o.x, hill(o.x, o.z) - 0.15, o.z), q4.setFromEuler(e3.set(o.tilt ?? 0, rnd() * TAU, 0, 'YXZ')), s3.set(o.s, o.h ?? o.s, o.s))); } mesh.count = i; mesh.frustumCulled = false; mesh.instanceMatrix.needsUpdate = true; return mesh; };
  const grass = new THREE.InstancedMesh(tuft(rnd), glsl({ ...U }, `${SWAY} varying float h, id; varying vec3 p;
    void main() { vec3 base = instanceMatrix[ 3 ].xyz; id = hv( base.xz ); vec4 a = instanceMatrix * vec4( position, 1.0 ); a.xyz = sway( a.xyz, base, id, uv.y * uv.y ); h = uv.y; p = a.xyz; gl_Position = projectionMatrix * viewMatrix * modelMatrix * a; }`, `${LIGHT} varying float h, id; varying vec3 p;
    void main() { vec3 alb = mix( vec3( 0.012, 0.036, 0.040 ), vec3( 0.050, 0.140, 0.120 ), h ) * ( 0.65 + 0.7 * id ), col = alb * ( 0.42 + 0.5 * h + lamps( p, h ) * 5.0 ) + vec3( 0.03, 0.06, 0.12 ) * h * h * 0.5 + waves( p, h ) * ( 0.3 + 0.7 * h ); gl_FragColor = vec4( haze( col, p ), k ); }`, { side: THREE.DoubleSide }), Math.round(4300 * FEW)); grass.renderOrder = -4; root.add(grass);
  sow(grass, grass.instanceMatrix.count, () => { const x = (rnd() - 0.5) * 360, z = -200 + rnd() * 330, d = Math.hypot(x, z); if (rnd() > clamp(1.3 - d / 140, 0.1, 1) || onPath(x, z) || clear(x, z)) return null; const s = (0.6 + rnd() * 0.7) * (1 + d / 150); return { x, z, s, h: s * (0.8 + rnd() * 0.7) }; });
  // the flowers. Three in eight of them are not out: those open when the hill flowers (bloomR: how far the flowering has come, full: how much of it is left)
  const flowers = new THREE.InstancedMesh(bloom(), glsl({ ...U }, `${SWAY} attribute vec3 shut; uniform float bloomR, full, pulse, pulseR, gold, goldR; varying vec2 vu; varying vec3 p; varying float id, glow;
    void main() { vec3 base = instanceMatrix[ 3 ].xyz; id = hv( base.xz ); float d = length( base.xz - vec2( 0.0, -4.0 ) ), late = step( 0.625, fract( id * 31.0 ) ), front = smoothstep( bloomR, bloomR - 34.0, d ) * full, open = mix( 0.62 + 0.38 * fract( id * 7.0 ), 1.0, front ), ring = exp( - pow( ( d - pulseR ) / 18.0, 2.0 ) ) * pulse;
      vec3 q = mix( shut, position, min( 1.0, open + ring ) ) * mix( 1.0, front, late ) * ( 1.0 + 0.30 * front + 0.25 * ring ); vec4 a = instanceMatrix * vec4( q, 1.0 ); a.xyz = sway( a.xyz, base, id, uv.x < 0.5 ? uv.y * uv.y : 1.0 ); vu = uv; p = a.xyz; glow = 0.5 * front + ring + exp( - pow( ( d - goldR ) / 15.0, 2.0 ) ) * gold; gl_Position = projectionMatrix * viewMatrix * modelMatrix * a; }`, `${LIGHT} varying vec2 vu; varying vec3 p; varying float id, glow;
    void main() { vec3 petal = mix( mix( vec3( 0.26, 0.56, 1.0 ), ca, 0.25 + 0.75 * vu.y ), cc, 0.85 * step( 0.86, fract( id * 13.0 ) ) ), col = vu.x < 0.5 ? vec3( 0.016, 0.060, 0.042 ) * ( 0.5 + vu.y ) : vu.x < 1.5 ? petal * ( 0.34 + 0.30 * vu.y ) : vec3( 1.0, 0.86, 0.50 ) * 0.75;
      col *= 0.85 + lamps( p, 1.0 ) * 1.6 + glow * 1.3; if ( vu.x > 0.5 ) col += mix( ca, vec3( 1.0, 0.80, 0.40 ), gold ) * glow * 0.35; gl_FragColor = vec4( haze( col, p ), k ); }`, { side: THREE.DoubleSide }), Math.round(4400 * FEW)); flowers.renderOrder = -4; root.add(flowers);
  sow(flowers, flowers.instanceMatrix.count, () => { const x = (rnd() - 0.5) * 300, z = -170 + rnd() * (rnd() < 0.86 ? 206 : 290), d = Math.hypot(x, z), m = vn(x * 0.035 + 3, z * 0.035); if ((m < 0.41 + rnd() * 0.1 && rnd() > 0.06) || rnd() > clamp(1.35 - d / 130, 0.16, 1) || onPath(x, z) || clear(x, z)) return null; const s = (0.60 + rnd() * 0.5) * (1 + d / 220); return { x, z, s, h: s * (0.8 + rnd() * 0.9), tilt: 0.15 + rnd() * 0.5 }; });

  // ---------------------------------------------------------------- stone, wood and leather in the light of the hill. mark: a sign cut into the face that looks at the machine; on: how brightly it is lit
  const lit = (o = {}) => glsl({ ...U, c0: { value: new THREE.Color(o.c0 ?? '#2a2c36') }, c1: { value: new THREE.Color(o.c1 ?? '#5a5d6b') }, moss: { value: o.moss ?? 0 }, seed: { value: o.seed ?? 1 }, size: { value: o.size ?? V3(1, 1, 1) }, mark: { value: o.mark ?? 0 }, on: { value: 0 } }, 'varying vec3 p, n, o, on_; void main() { o = position; on_ = normal; n = normalize( mat3( modelMatrix ) * normal ); vec4 a = modelMatrix * vec4( position, 1.0 ); p = a.xyz; gl_Position = projectionMatrix * viewMatrix * a; }', `${LIGHT} uniform vec3 c0, c1, size; uniform float moss, seed, mark, on; varying vec3 p, n, o, on_;
    void main() { vec3 N = normalize( n ), V = normalize( cameraPosition - p ); float a = n3( o * 0.22 + seed ) * 0.55 + n3( o * 0.8 + seed ) * 0.3 + n3( o * 3.2 ) * 0.15; vec3 alb = mix( c0, c1, a );
      float green = smoothstep( 0.45, 0.8, N.y * 0.55 + n3( o * 0.3 + 5.0 + seed ) * 0.75 + moss - 0.5 * clamp( ( p.y - ${f1(FLOOR)} ) / 26.0, 0.0, 1.0 ) ) * step( 0.001, moss ); alb = mix( alb, vec3( 0.040, 0.095, 0.058 ), green * 0.85 ); alb = mix( alb, vec3( 0.40, 0.44, 0.42 ), smoothstep( 0.80, 0.86, n3( o * 1.7 + 11.0 ) ) * 0.45 * step( 0.001, moss ) );
      vec3 col = alb * ( vec3( 0.075, 0.125, 0.235 ) * ( 0.55 + 0.45 * N.y ) + vec3( 0.20, 0.26, 0.40 ) * max( 0.0, dot( N, ${g3(MOON)} ) ) * 0.9 + vec3( 0.30, 0.15, 0.10 ) * max( 0.0, dot( N, ${g3(dir(0.62, 0.05))} ) ) * 0.25 ) + vec3( 0.05, 0.09, 0.17 ) * pow( 1.0 - max( 0.0, dot( N, V ) ), 3.0 ) * 0.6;
      vec3 l0 = L0 - p, lc = vec3( 0.0, -4.0, 20.0 ) - p, l1 = L1 - p; float d0 = dot( l0, l0 ), dc = dot( lc, lc ), d1 = dot( l1, l1 );
      col += alb * ( warm * L0k * 0.95 * max( 0.0, dot( N, l0 ) * inversesqrt( d0 ) * 0.8 + 0.2 ) / ( 1.0 + d0 / 420.0 ) + vec3( 0.50, 0.62, 0.90 ) * 1.5 * max( 0.0, dot( N, lc ) * inversesqrt( dc ) ) / ( 1.0 + dc / 1100.0 ) + vec3( 1.0, 0.86, 0.62 ) * 0.7 * max( 0.0, dot( N, l1 ) * inversesqrt( d1 ) * 0.6 + 0.4 ) / ( 1.0 + d1 / 90.0 ) + vec3( 1.0, 0.70, 0.25 ) * gold * 0.55 + warm * lit * 0.5 / ( 1.0 + dc / 2600.0 ) );
      if ( mark > 0.0 ) { // cut into the face: a spiral, and under it a row of cups, as on the oldest stones there are
        vec2 g = o.xy - vec2( 0.0, size.y * 0.60 ); float rr = length( g ), turn = h1( vec2( seed, 3.0 ) ) < 0.5 ? 1.0 : -1.0, pitch = size.x * 0.085, cut = smoothstep( pitch * 0.30, pitch * 0.12, abs( fract( rr / pitch - turn * atan( g.y, g.x ) / 6.2832 ) - 0.5 ) * pitch ) * step( rr, size.x * 0.27 ) * smoothstep( 0.0, pitch * 0.4, rr );
        for ( int i = 0; i < 4; i ++ ) { float fi = float( i ), rad = size.x * ( 0.030 + 0.030 * h1( vec2( fi, seed ) ) ); cut = max( cut, smoothstep( rad, rad * 0.55, length( o.xy - vec2( size.x * 0.12 * ( h1( vec2( fi + 5.0, seed ) ) - 0.5 ), size.y * ( 0.40 - 0.065 * fi ) ) ) ) ); }
        cut *= smoothstep( 0.2, 0.6, on_.z ); col = col * ( 1.0 - 0.55 * cut ) + mix( ca, vec3( 1.0, 0.78, 0.36 ), gold ) * cut * on * 1.7; col += mix( ca, vec3( 1.0, 0.78, 0.36 ), gold ) * alb * on * 0.35 * smoothstep( 0.0, 0.7, on_.z ) * exp( - abs( o.y - size.y * 0.5 ) / ( size.y * 0.4 ) ); }
      gl_FragColor = vec4( haze( col, p ), k ); }`);
  // the ring: one stone for every page the spell needs. They are lit in turn, the way a clock goes, from the left of the machine round behind it
  const nL = Math.ceil(WIND / 2), nR = WIND - nL, stones = Array.from({ length: WIND }, (_, i) => {
    const left = i < nL, j = left ? i : i - nL, a = left ? -1.82 + (nL > 1 ? j / (nL - 1) : 0.5) * 1.26 : 0.58 + (nR > 1 ? j / (nR - 1) : 0.5) * 1.20, x = Math.sin(a) * 66 + (rnd() - 0.5) * 5, z = -14 - Math.cos(a) * 66 + (rnd() - 0.5) * 5, back = Math.cos(a), h = 27 + 15 * Math.max(0, back) + rnd() * 7, wd = 8.5 + rnd() * 3.4, dp = 5.5 + rnd() * 2, mat = lit({ moss: 0.26, seed: 3 + i * 7.3, size: V3(wd, h, dp), mark: 1 });
    const q = add(menhir(11 + i * 5.7, wd, h, dp, (rnd() - 0.5) * 0.09), mat); q.position.set(x, hill(x, z) - 1.2, z); q.rotation.set((rnd() - 0.5) * 0.08, Math.atan2(-x, 6 - z), (rnd() - 0.5) * 0.07); return { q, mat, x, z, top: V3(x, hill(x, z) + h * 0.62, z), on: 0, kick: 0 };
  });
  // one that fell long ago, a milestone where the way goes by, and small stones in the grass
  { const fallen = add(menhir(71, 9, 30, 6), lit({ moss: 0.45, seed: 71, size: V3(9, 30, 6) })); fallen.position.set(-78, hill(-78, -40) + 2.2, -40); fallen.rotation.set(0.1, 0.7, 1.46);
    const mile = add(menhir(83, 7.5, 15, 5), lit({ moss: 0.32, seed: 83, size: V3(7.5, 15, 5), mark: 1 })); mile.position.set(61, hill(61, -24) - 0.8, -24); mile.rotation.set(-0.06, -0.5, 0.11); mile.material.uniforms.on.value = 0.22;
    for (let i = 0; i < 26; i++) { const x = (rnd() - 0.5) * 260, z = -150 + rnd() * 176; if (onDais(x, z) || Math.abs(x) < 34 && z > -10) continue; const s = 1.2 + rnd() ** 2 * 5, r = add(menhir(100 + i, s * 1.6, s, s * 1.3), lit({ moss: 0.5, seed: 100 + i })); r.position.set(x, hill(x, z) - s * 0.3, z); r.rotation.y = rnd() * TAU; } }

  // ---------------------------------------------------------------- the lantern on its crook by the way: the one warm light
  const wood = lit({ c0: '#1b120d', c1: '#4a3323', seed: 5 }), post = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(47, FLOOR - 2, 4), V3(47.3, -40, 4), V3(46.6, -27, 4.2), V3(45.4, -20.6, 4.5), V3(43.2, -18.8, 4.8), V3(41.3, -19.6, 5), V3(40.8, -21.4, 5)]), 48, 0.62, 7), wood);
  const lamp = group(); lamp.position.set(40.8, -21.6, 5); const glass = new THREE.MeshBasicMaterial({ color: warm, transparent: true, fog: false });
  { const bars = Array.from({ length: 6 }, (_, i) => new THREE.CylinderGeometry(0.11, 0.11, 3.7, 5).translate(Math.cos(i / 6 * TAU + 0.52) * 1.42, -4.9, Math.sin(i / 6 * TAU + 0.52) * 1.42));
    add(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 5).translate(0, -1.1, 0), M.brass, lamp); add(new THREE.TorusGeometry(0.42, 0.09, 6, 16).translate(0, -2.3, 0), M.brass, lamp); add(new THREE.ConeGeometry(2.2, 1.3, 6).translate(0, -3.15, 0), M.brass, lamp); add(new THREE.CylinderGeometry(1.55, 1.75, 0.36, 6).translate(0, -6.9, 0), M.brass, lamp); for (const b of bars) add(b, M.brass, lamp);
    add(new THREE.CylinderGeometry(1.42, 1.25, 3.3, 6).translate(0, -5.1, 0), glass, lamp); }

  // ---------------------------------------------------------------- the book, left open on a stone, and its pages
  const PAPER = `${LIGHT} uniform float glowK; varying vec2 vu; varying vec3 p; varying float id;
    void main() { float row = floor( vu.y * 14.0 ), fy = fract( vu.y * 14.0 ), wx = vu.x * 10.0 + h1( vec2( row, id ) ) * 7.0, ink = step( 0.30, fy ) * step( fy, 0.60 ) * step( 0.24, h1( vec2( floor( wx ), row + id * 31.0 ) ) ) * step( 0.12, fract( wx ) ) * step( 0.09, vu.x ) * step( vu.x, 0.91 ) * step( 1.0, row ) * step( row, 12.0 );
      vec3 col = vec3( 0.78, 0.74, 0.64 ) * ( vec3( 0.10, 0.15, 0.26 ) + lamps( p, 1.0 ) * 2.0 + vec3( 1.0, 0.72, 0.30 ) * gold * 0.5 + cc * glowK * 0.10 ) + mix( cc, vec3( 1.0, 0.80, 0.40 ), gold ) * ink * ( 0.16 + glowK + gold ); gl_FragColor = vec4( haze( col, p ), k ); }`;
  const paper = (glowK, o = {}) => glsl({ ...U, glowK: { value: glowK } }, `varying vec2 vu; varying vec3 p; varying float id;
    void main() { vu = uv; vec4 a = vec4( position, 1.0 );
      #ifdef USE_INSTANCING
        a = instanceMatrix * a; id = float( gl_InstanceID );
      #else
        id = 77.0;
      #endif
      a = modelMatrix * a; p = a.xyz; gl_Position = projectionMatrix * viewMatrix * a; }`, PAPER, { side: THREE.DoubleSide, ...o });
  const leaf = (wd, h) => { const g = new THREE.PlaneGeometry(wd, h, 8, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / wd + 0.5; p.setZ(i, Math.sin(u * Math.PI) * wd * 0.10 + (u - 0.5) * (u - 0.5) * wd * 0.2); } g.computeVertexNormals(); return g; };
  const BOOK = V3(-44, hill(-44, 9) + 6.4, 9), rest = add(menhir(55, 15, 6.5, 11), lit({ moss: 0.5, seed: 55, size: V3(15, 6.5, 11) })); rest.position.set(-44.5, hill(-44, 9) - 1.2, 8); rest.rotation.y = 0.3;
  const book = group(); book.position.copy(BOOK); book.rotation.set(-0.97, 0.36, 0.05, 'YXZ'); U.L1.value.set(BOOK.x + 0.5, BOOK.y + 4.5, BOOK.z + 2.5);
  { const leather = lit({ c0: '#1a1024', c1: '#4a2f5e', seed: 9 }), block = lit({ c0: '#6f6a5c', c1: '#b3ab95', seed: 2 }); add(new THREE.BoxGeometry(13.6, 9.6, 0.5).translate(0, 0, -0.25), leather, book); add(new THREE.BoxGeometry(0.9, 9.7, 0.9).translate(0, 0, -0.1), leather, book);
    for (const s of [-1, 1]) { add(new THREE.BoxGeometry(6.2, 8.8, 0.8).translate(s * 3.25, 0, 0.42), block, book); const page = add(leaf(6.3, 8.8).translate(3.25, 0, 0.84), paper(0.4), book); page.scale.x = s; }
    add(new THREE.BoxGeometry(0.34, 12, 0.08).translate(1.2, -3.6, 0.95), new THREE.MeshBasicMaterial({ color: new THREE.Color('#7a2038').multiplyScalar(0.5), transparent: true, fog: false }), book); }
  // loose pages: most go round behind the machine on a wide slow ring, a few rise from the book in a spiral. Where each is depends on the time of the room and on nothing else
  const PAGES = Math.round(24 * FEW), pages = new THREE.InstancedMesh(leaf(3.5, 4.9), paper(0.22), PAGES); pages.frustumCulled = false; pages.renderOrder = -2; root.add(pages);
  const sheets = Array.from({ length: PAGES }, (_, i) => ({ up: i % 4 === 3, a: rnd() * TAU, v: 0.085 + rnd() * 0.075, r: 46 + rnd() * 17, y: -24 + rnd() * 66, tilt: (rnd() - 0.5) * 0.5, s: 0.8 + rnd() * 0.5, f: rnd() * TAU }));
  // petals on the wind
  const PETALS = Math.round(90 * FEW), petals = new THREE.InstancedMesh(new THREE.CircleGeometry(0.62, 5).scale(1, 0.62, 1), glsl({ k: U.k, ca: U.ca, cc: U.cc, gold: U.gold }, `varying float id; void main() { id = float( gl_InstanceID ); gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4( position, 1.0 ); }`, `uniform float k, gold; uniform vec3 ca, cc; varying float id; void main() { gl_FragColor = vec4( mix( mix( ca, cc, step( 0.7, fract( id * 0.37 ) ) ), vec3( 1.0, 0.82, 0.45 ), gold * 0.8 ) * ( 0.34 + 0.2 * fract( id * 0.61 ) + 0.5 * gold ), k ); }`, { side: THREE.DoubleSide }), PETALS); petals.frustumCulled = false; petals.renderOrder = -2; root.add(petals);
  const drift = Array.from({ length: PETALS }, () => ({ x: (rnd() - 0.5) * 280, y: rnd() * 118, z: -112 + rnd() * 96, v: 4.5 + rnd() * 7, w: 1.1 + rnd() * 2.2, f: rnd() * TAU, s: 0.6 + rnd() * 0.8 }));

  // ---------------------------------------------------------------- the clock of light behind the machine: dials within dials, each on its own tilt, and two hands
  const astro = group(); astro.position.set(0, 4, -94); const au = { k: U.k, gold: U.gold, t: U.t, win: U.win };
  const RING = `uniform float k, gold, t, win, a, r0, r1, n, big, rows, marks, lit, glow; uniform vec3 c; varying vec2 q;
    void main() { float r = length( q ); if ( r > 1.0 || r < r0 - 0.03 ) discard; float th = atan( q.y, q.x ) + a, u = th / 6.2832, px = fwidth( r ) * 1.2 + 0.0006, wd = ( r - r0 ) / ( r1 - r0 );
      float band = smoothstep( r0 - px, r0 + px, r ) * smoothstep( r1 + px, r1 - px, r ), rim = smoothstep( px * 2.2, 0.0, abs( r - r0 ) ) + smoothstep( px * 2.2, 0.0, abs( r - r1 ) ) + 0.6 * smoothstep( px * 1.6, 0.0, abs( wd - 0.62 ) * ( r1 - r0 ) );
      float f = fract( u * n ), af = min( 0.4, fwidth( u * n ) ), major = step( fract( floor( u * n ) / big + 0.5 / big ), 1.0 / big ), tick = ( 1.0 - smoothstep( 0.07, 0.07 + af, abs( f - 0.5 ) ) ) * step( mix( 0.80, 0.62, major ), wd );
      float G = n * 0.5, gf = fract( u * G ), row = floor( wd / 0.62 * rows ), rf = fract( wd / 0.62 * rows ), glyph = step( wd, 0.60 ) * step( 0.42, h1( vec2( floor( u * G ), row + n ) ) ) * step( 0.16, gf ) * step( gf, 0.84 ) * step( 0.24, rf ) * step( rf, 0.72 ) * step( 0.5, rows );
      float v = rim * 0.9 + band * ( tick * 0.9 + glyph * 0.42 + 0.05 ), hot = 0.0;
      if ( marks > 0.5 ) { float mf = fract( u * marks ), mi = mod( floor( u * marks ), marks ), dia = abs( mf - 0.5 ) * 2.0 * 6.2832 * r / marks / ( ( r1 - r0 ) * 0.9 ) + abs( wd - 0.5 ) * 2.0, on = step( mi + 0.5, lit ); v += band * ( smoothstep( 0.12, 0.0, abs( dia - 0.86 ) ) * 0.9 + smoothstep( 0.9, 0.6, dia ) * on * 1.6 ); hot = band * smoothstep( 0.9, 0.6, dia ) * on; }
      vec3 col = mix( mix( c, vec3( 1.0, 0.80, 0.40 ), max( gold, hot ) ), vec3( 1.0 ), 0.25 * win ); gl_FragColor = vec4( col, k * v * ( glow + 0.55 * gold + 0.3 * win ) ); }`;
  const ring = (R, o, tilt, speed) => { const g = group(astro); g.rotation.set(...tilt); const u = { ...au, a: { value: 0 }, r0: { value: o.r0 }, r1: { value: 1 }, n: { value: o.n }, big: { value: o.big ?? 5 }, rows: { value: o.rows ?? 2 }, marks: { value: o.marks ?? 0 }, lit: { value: 0 }, glow: { value: o.glow ?? 0.5 }, c: { value: new THREE.Color(o.c ?? pal.a) } }; const q = add(new THREE.PlaneGeometry(2, 2), glsl(u, QUAD, RING, { blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), g, -2); q.scale.setScalar(R); return { g, u, speed, a0: rnd() * TAU }; };
  const rings = [ring(66, { r0: 0.905, n: 120, big: 10, rows: 2, glow: 0.72 }, [-0.08, 0.05, 0], 0.016), ring(57, { r0: 0.90, n: WIND * 4, big: 4, rows: 0, marks: WIND, glow: 0.8, c: pal.c }, [0.30, -0.22, 0], -0.027), ring(47, { r0: 0.89, n: 72, big: 6, rows: 2, glow: 0.62 }, [-0.52, 0.40, 0], 0.046), ring(70, { r0: 0.975, n: 240, big: 20, rows: 0, glow: 0.4, c: pal.b }, [1.06, 0.28, 0], 0.09)];
  for (const [R, tilt] of [[66, [-0.08, 0.05, 0]], [47, [-0.52, 0.40, 0]]]) { const g = group(astro); g.rotation.set(...tilt); add(new THREE.TorusGeometry(R + 0.3, 0.36, 8, 160), M.brass, g); }
  const HAND = 'uniform float k, gold, glow; uniform vec3 c; varying vec2 q; void main() { float e = 1.0 - abs( q.y ) * 2.0, u = q.x + 0.5; gl_FragColor = vec4( mix( c, vec3( 1.0, 0.80, 0.40 ), gold ), k * ( e * e * e * 0.9 + smoothstep( 0.85, 1.0, e ) ) * smoothstep( 0.0, 0.03, u ) * smoothstep( 1.0, 0.985, u ) * ( 0.25 + 0.75 * u ) * ( glow + 0.6 * gold ) ); }';
  const hands = [[62, 3.4, 0.020, pal.a], [44, 4.6, 0.0017, pal.b]].map(([len, wd, speed, c]) => { const g = group(astro), q = add(new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0), glsl({ k: U.k, gold: U.gold, glow: { value: 1.0 }, c: { value: new THREE.Color(c) } }, QUAD.replace('q = position.xy', 'q = position.xy - vec2( 0.5, 0.0 )'), HAND, { blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), g, -2); q.scale.set(len, wd, 1); return { g, speed, a0: c === pal.a ? 2.56 : 0.24 }; });

  // ---------------------------------------------------------------- small lights: fireflies, and the glow round every lantern
  const flat = new THREE.PlaneGeometry(1, 1), FLIES = Math.round(80 * FEW), fg = new THREE.InstancedBufferGeometry(); fg.index = flat.index; fg.setAttribute('position', flat.attributes.position); fg.instanceCount = FLIES;
  { const B = [], P = []; for (let i = 0; i < FLIES; i++) { let x, z; do { x = (rnd() - 0.5) * 250; z = -120 + rnd() * 150; } while (Math.abs(x) < 30 && z > -22); B.push(x, hill(x, z) + 3 + rnd() ** 1.6 * 24, z); P.push(rnd(), rnd(), rnd(), rnd()); } fg.setAttribute('base', new THREE.InstancedBufferAttribute(new Float32Array(B), 3)); fg.setAttribute('ph', new THREE.InstancedBufferAttribute(new Float32Array(P), 4)); }
  add(fg, glsl({ T: U.T, k: U.k, gold: U.gold }, `attribute vec3 base; attribute vec4 ph; uniform float T; varying vec2 q; varying float b;
    void main() { vec3 c = base + vec3( sin( T * ( 0.21 + 0.2 * ph.x ) + ph.y * 6.28 ) * ( 5.0 + 9.0 * ph.z ) + sin( T * 0.9 * ph.w + ph.x * 9.0 ) * 1.5, sin( T * ( 0.33 + 0.3 * ph.y ) + ph.z * 6.28 ) * ( 1.5 + 3.5 * ph.w ) + sin( T * 1.3 + ph.y * 20.0 ) * 0.6, cos( T * ( 0.17 + 0.2 * ph.z ) + ph.w * 6.28 ) * ( 5.0 + 8.0 * ph.x ) );
      b = pow( 0.5 + 0.5 * sin( T * ( 0.8 + 1.3 * ph.w ) + ph.x * 40.0 ), 4.0 ); q = position.xy * 2.0; vec4 mv = viewMatrix * vec4( c, 1.0 ); mv.xy += position.xy * ( 2.6 + 1.6 * ph.y ); gl_Position = projectionMatrix * mv; }`, 'uniform float k, gold; varying vec2 q; varying float b; void main() { float r = dot( q, q ); gl_FragColor = vec4( mix( vec3( 0.80, 1.0, 0.42 ), vec3( 1.0, 0.80, 0.36 ), gold ), k * b * ( exp( - r * 26.0 ) * 1.6 + exp( - r * 5.0 ) * 0.28 ) ); }', { blending: THREE.AdditiveBlending, depthWrite: false }), root, -1);
  const SKYL = Math.round(56 * FEW), HALOS = NEED + SKYL + 4, hg = new THREE.InstancedBufferGeometry(); hg.index = flat.index; hg.setAttribute('position', flat.attributes.position); const hAt = new THREE.InstancedBufferAttribute(new Float32Array(HALOS * 4), 4), hC = new THREE.InstancedBufferAttribute(new Float32Array(HALOS * 4), 4); hAt.setUsage(THREE.DynamicDrawUsage); hC.setUsage(THREE.DynamicDrawUsage); hg.setAttribute('at', hAt); hg.setAttribute('tint', hC); hg.instanceCount = HALOS;
  add(hg, glsl({ k: U.k }, 'attribute vec4 at, tint; varying vec2 q; varying vec4 c; void main() { q = position.xy * 2.0; c = tint; vec4 mv = viewMatrix * vec4( at.xyz, 1.0 ); mv.xy += position.xy * at.w; gl_Position = projectionMatrix * mv; }', 'uniform float k; varying vec2 q; varying vec4 c; void main() { float r = dot( q, q ); gl_FragColor = vec4( c.rgb, c.a * k * ( exp( - r * 9.0 ) * 0.8 + exp( - r * 2.6 ) * 0.3 ) * smoothstep( 1.0, 0.6, r ) ); }', { blending: THREE.AdditiveBlending, depthWrite: false }), root, -1);
  let halos = 0; const halo = (x, y, z, size, c, a) => { if (halos >= HALOS) return; hAt.setXYZW(halos, x, y, z, size); hC.setXYZW(halos++, c.r, c.g, c.b, a); };

  // ---------------------------------------------------------------- the lanterns of the memories: paper ones that hang in the air on both sides of the machine. One is lit for every memory
  const SHADE = lathe([[0.02, 2.1], [0.78, 2.04], [1.42, 1.25], [1.62, 0], [1.42, -1.25], [0.78, -2.04], [0.02, -2.1]], 18), CAPS = (() => { const a = lathe([[0.02, 2.5], [0.5, 2.48], [0.86, 2.06], [0.02, 2.02]], 12), b = lathe([[0.02, -2.02], [0.86, -2.06], [0.6, -2.4], [0.02, -2.44]], 12), c = new THREE.TorusGeometry(0.34, 0.07, 5, 12).translate(0, 2.84, 0), d = new THREE.CylinderGeometry(0.05, 0.02, 2.2, 5).translate(0, -3.5, 0); return [a, b, c, d]; })();
  const SHADE_FS = 'uniform float k, on, gold; uniform vec3 warm; varying vec3 o; void main() { float rib = 0.86 + 0.14 * cos( atan( o.z, o.x ) * 9.0 ), hot = exp( - pow( ( o.y + 0.5 ) / 1.5, 2.0 ) ); vec3 col = mix( vec3( 0.050, 0.070, 0.115 ) * ( 0.7 + 0.3 * rib ), mix( warm, vec3( 1.0, 0.86, 0.5 ), 0.35 + 0.4 * gold ) * rib * ( 0.55 + 1.5 * hot ), on ); gl_FragColor = vec4( col, k ); }';
  const lanterns = Array.from({ length: NEED }, (_, i) => { const side = i % 2 ? 1 : -1, row = Math.floor(i / 2), rows = Math.ceil(NEED / 2), g = group(), mat = glsl({ k: U.k, gold: U.gold, warm: U.warm, on: { value: 0 } }, 'varying vec3 o; void main() { o = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', SHADE_FS);
    add(SHADE, mat, g); for (const c of CAPS) add(c, M.brass, g); const at = V3(side * (33.5 + 3.8 * (row % 2)), -33 + row * (58 / Math.max(1, rows - 1)), 3 - (row % 2) * 6); g.position.copy(at); return { g, mat, at, on: 0, want: 0, wait: 0, f: rnd() * TAU }; });
  // and those that are let go when the jackpot comes: they rise from all over the hill
  const fleet = new THREE.InstancedMesh(lathe([[0.02, 2.0], [1.15, 1.9], [1.5, 0.6], [1.2, -1.6], [0.9, -1.9], [0.86, -1.6], [1.12, 0.5], [0.02, 1.7]], 10), glsl({ k: U.k, full: U.full, warm: U.warm }, 'varying vec3 o; void main() { o = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4( position, 1.0 ); }', 'uniform float k, full; uniform vec3 warm; varying vec3 o; void main() { float hot = exp( - pow( ( o.y + 1.4 ) / 1.6, 2.0 ) ); gl_FragColor = vec4( mix( vec3( 1.0, 0.50, 0.20 ), vec3( 1.0, 0.82, 0.48 ), hot ) * ( 0.30 + 1.15 * hot ) * ( 0.8 + 0.2 * cos( atan( o.z, o.x ) * 6.0 ) ), k * min( 1.0, full * 3.0 ) ); }', { side: THREE.DoubleSide }), SKYL); fleet.frustumCulled = false; fleet.renderOrder = -2; root.add(fleet);
  const sails = Array.from({ length: SKYL }, (_, i) => { let x, z; do { x = (rnd() - 0.5) * 330; z = -210 + rnd() * 215; } while (Math.abs(x) < 34 && z > -30); return { x, z, d: i < 6 ? rnd() * 0.8 : 0.6 + rnd() * 9, v: 5.5 + rnd() * 5, f: rnd() * TAU, s: 1.1 + rnd() * 0.9 + Math.max(0, -z) / 150 }; });

  // ---------------------------------------------------------------- what moves
  let T = 0, spin = 0, whirl = 0, rate = 1, rw = 0, big = false, streak = 0, gold = 0, goldR = -99, pulse = 0, pulseR = 0, bloomR = -99, full = 0, since = 99, meteor = 9, mist = 0, motes = 0, flick = 1, hush = 0, shown = 0, was = 0, memN = 0;
  const fly = (S, from, at, c, n = 9) => { for (let i = 0; i < n; i++) { const life = 0.42 + i * 0.03, j = 1.6; S.sparks.emit(from.x + (rnd() - 0.5) * j, from.y + (rnd() - 0.5) * j, from.z, (at.x - from.x) / life + (rnd() - 0.5) * 5, (at.y - from.y) / life + (rnd() - 0.5) * 5, (at.z - from.z) / life, { life, c, w: 0.16 - i * 0.008, k: 1.3 - i * 0.07, drag: 0, grav: 0 }); } };
  const star = (S, strong) => { const k = rnd() < 0.72 ? -1 : 1, x = -k * (40 + rnd() * 170), y = 58 + rnd() * 60, z = -150 - rnd() * 90, sp = 150 + rnd() * 90, vy = -(0.3 + rnd() * 0.35) * sp; for (let i = 0; i < 14; i++) S.sparks.emit(x - k * i * 1.5, y + i * 1.5 * (-vy / sp), z, k * sp, vy, 0, { life: (strong ? 1.5 : 1.15) - i * 0.045, c: i < 4 ? white : i < 9 ? pale : blue, w: 0.2 - i * 0.009, k: (strong ? 1.25 : 0.8) - i * 0.05, drag: 0, grav: 0 }); };
  return {
    root, plinth: false, rig: false, hover: 0, shine: 1, stepAside: true,
    reflect: { sky: [[0, '#04060f'], [0.30, '#0b1836'], [0.47, '#274a78'], [0.52, '#5a4a52'], [0.56, '#0e1c22'], [1, '#04090c']], boxes: [[30, 12, 0x9fc0ff, 3.0, 0, 26, 12, Math.PI / 2, 0], [14, 34, 0x6f9cff, 2.6, -32, 4, 10, 0, Math.PI / 2.4, 0.4], [10, 22, 0xffb466, 4.6, 34, -8, 12, 0, -Math.PI / 2.4, 0.4], [70, 4, 0xbcd4ff, 2.2, 0, -8, 36, 0, Math.PI, 0.15], [80, 46, 0x8fa8d0, 0.4, 0, 6, 48, 0, Math.PI, 0.4], [1.3, 1.3, 0xfff0d0, 22, 22, 18, 30, Math.PI / 2, 0, 0.45], [1.3, 1.3, 0xdfe8ff, 20, -18, 20, 32, Math.PI / 2, 0, 0.45]] },
    air: { air: 0.00035, fog: 0.0042, fogC: new THREE.Color('#9fc4ff').multiplyScalar(0.55), airC: new THREE.Color(0.006, 0.011, 0.024), smokeA: new THREE.Color('#8fb0dc'), smokeB: new THREE.Color('#f0d8a8'), smokeK: 0.034 }, law: { x: 40, y: 3, z: 0.13, w: 1.2 },
    cue(name, S, e) {
      if (name === 'spring') { if (e.x !== undefined && e.n > 0) { const s = stones[Math.min(WIND, e.n) - 1]; S.board(e.x, e.y, 2, v); fly(S, v, s.top, blue); s.kick = -0.42; } } // (a page flies to its stone: the stone is lit as it lands)
      else if (name === 'rewind') { rw = Math.max(e.time, 1) + 0.15; big = !!e.big; goldR = 300; S.shake(big ? 0.55 : 0.4, 0.5); for (const s of stones) s.kick = 1; }
      else if (name === 'rewound') { rw = Math.min(rw, 0.4); pulse = 1; pulseR = 0; hush = 1; for (let i = 0; i < 26; i++) { const a = rnd() * TAU; S.sparks.emit(Math.cos(a) * 26, -30 + rnd() * 50, -6 + Math.sin(a) * 8, Math.cos(a) * (30 + rnd() * 40), 6 + rnd() * 16, Math.sin(a) * 20, { life: 1 + rnd() * 0.8, c: rnd() < 0.5 ? amber : blue, w: 0.1, k: 0.9, drag: 1.4, grav: -4 }); } }
      else if (name === 'memory') { if (e.x !== undefined && e.n > 0) { const l = lanterns[Math.min(NEED, e.n) - 1]; S.board(e.x, e.y, 2, v); fly(S, v, l.g.position, amber, 11); l.wait = 0.45; } }
      else if (name === 'win') { if (full < 0.05 || since > 30) since = 0; bloomR = 0; meteor = 0.3; pulse = 1; pulseR = 0; }
      else if (name === 'round') { pulse = 1; pulseR = 0; for (let i = 0; i < 3; i++) star(S, true); }
      else if (name === 'door') { if (e.open) { S.board(0, -15, 2, v); for (let i = 0; i < 16; i++) S.sparks.emit(v.x + (rnd() - 0.5) * 8, v.y, v.z + 2, (rnd() - 0.5) * 44, 14 + rnd() * 30, 6 + rnd() * 18, { life: 1.1 + rnd(), c: rnd() < 0.6 ? blue : lilac, w: 0.11, k: 0.9, drag: 1.1, grav: 12, swirl: 30 }); } }
      else if (name === 'over') { pulse = 1; pulseR = 0; for (let i = 0; i < 5; i++) star(S, true); }
    },
    lights(S) {
      const { t, win } = S, L0 = U.L0.value, n = lanterns.reduce((a, l) => a + l.on, 0), g = gold;
      S.lamps([c1.copy(moonC).lerp(amber, g * 0.7), c2.copy(warm).lerp(amber, g * 0.4), c3.copy(pale).lerp(amber, g * 0.6)], [300 + 220 * win + 240 * g, (290 + 26 * n + 160 * win) * flick, 430 + 160 * win + 120 * g]);
      S.glow(L0.x, L0.y, L0.z, warm, 1.15 * flick); S.glow(BOOK.x, BOOK.y + 4, BOOK.z + 2, c1.copy(goldC).lerp(amber, g), 0.3 + 0.9 * g + 0.3 * win);
      for (const side of [-1, 1]) { let m = 0, y = 0; for (const l of lanterns) if (l.at.x * side > 0) { m += l.on; y += l.on * l.g.position.y; } if (m > 0.05) S.glow(side * 31, y / m, 2, warm, 0.2 + 0.16 * m); }
      if (g > 0.02) S.glow(0, 6, -46, amber, 1.5 * g); if (win > 0.05) S.glow(0, 44, -30, pale, 0.7 * win);
      // the moon comes through the mist in one long shaft
      to.set(-18, -44, 0).sub(v.set(104, 66, -150)).normalize(); S.beam(v.x, v.y, v.z, to.x, to.y, to.z, c1.copy(moonC).lerp(amber, g * 0.8), 0.20 + 0.14 * win + 0.2 * g, 0.075, 5);
    },
    update(dt, S) {
      const { t, win } = S, G = S.game, back = rw > 0 || !!S.sim?.rw, still = calm.matches; rw = Math.max(0, rw - dt);
      // the time of the room. Everything that drifts, turns or circles is where this says: when it runs back, so does all of that
      const want = back ? (still ? -1.5 : big ? -9 : -7) : 1 + win * 0.7; rate += (want - rate) * Math.min(1, dt * (back ? 9 : 2.4)); T += dt * rate; streak += ((back && !still ? 1 : 0) - streak) * Math.min(1, dt * (back ? 5 : 1.7)); gold += ((back ? 1 : 0) - gold) * Math.min(1, dt * (back ? 6 : 1.5));
      su.rot.value += dt * (rate < 0 ? rate * (still ? 0.002 : 0.020) : rate * 0.0011); su.len.value = streak; su.way.value = 1; sky.position.copy(S.eye);
      if (back) { goldR -= dt * 250; if (goldR < -40) goldR = 300; } else goldR = Math.max(-99, goldR - dt * 250); pulse = Math.max(0, pulse - dt * 0.42); pulseR += dt * 150; hush = Math.max(0, hush - dt);
      since += dt * Math.max(-1, rate); const jack = !!S.big || win > 0.5; full = jack ? Math.min(1, full + dt * 1.5) : Math.max(0, full - dt / 7); if (jack) bloomR += dt * 95; flick = 0.9 + 0.1 * noise3(t * 6, 1, 2) + 0.05 * Math.sin(t * 23);
      U.t.value = t % 600; U.T.value = T; U.k.value = S.power; U.win.value = win; U.gold.value = gold; U.goldR.value = goldR; U.pulse.value = pulse; U.pulseR.value = pulseR; U.bloomR.value = bloomR; U.full.value = full; U.L0k.value = flick;
      // the stones: as many are lit as the spell has pages; all of them flare as it goes off
      const n = G ? G.spring ?? 0 : 0; if (n < shown) shown = n; stones.forEach((s, i) => { if (s.kick < 0) { s.kick = Math.min(0, s.kick + dt); if (s.kick === 0) { s.kick = 1; shown = Math.max(shown, i + 1); } } else s.kick = Math.max(0, s.kick - dt * 1.6); if (i < n && s.kick >= 0 && i >= shown) shown = i + 1; s.on += ((i < shown ? 0.62 + 0.1 * Math.sin(t * 1.7 + i) : 0) + s.kick * 0.9 + gold * 0.5 - s.on) * Math.min(1, dt * 7); s.mat.uniforms.on.value = s.on; });
      U.spring.value += (shown / WIND - U.spring.value) * Math.min(1, dt * 5); rings[1].u.lit.value = shown;
      // the lantern on the crook swings a little
      lamp.rotation.z = Math.sin(T * 0.83) * 0.045; lamp.rotation.x = Math.sin(T * 0.61 + 1) * 0.03; U.L0.value.set(0, -5.1, 0).applyEuler(lamp.rotation).add(lamp.position); glass.color.copy(warm).multiplyScalar(S.power * (1.7 + 0.9 * flick)); glass.opacity = S.power;
      halos = 0; halo(U.L0.value.x, U.L0.value.y, U.L0.value.z, 15, warm, 0.5 * flick); halo(BOOK.x, BOOK.y + 2.5, BOOK.z + 1.5, 16 + 6 * gold, c1.copy(goldC).lerp(amber, gold), 0.16 + 0.4 * gold);
      // the memories: a lantern is lit when its spark arrives; in the jackpot they all burn and rise a little
      const mem = G ? G.mem ?? 0 : 0; if (mem !== was) { if (mem < was && !jack) for (const l of lanterns) l.wait = 0; was = mem; } memN = jack ? NEED : mem; let lit_ = 0;
      lanterns.forEach((l, i) => { if (l.wait > 0) { l.wait -= dt; if (l.wait <= 0) { l.on = 1.6; for (let j = 0; j < 10; j++) S.sparks.emit(l.g.position.x, l.g.position.y, l.g.position.z, (rnd() - 0.5) * 30, (rnd() - 0.3) * 30, (rnd() - 0.5) * 30, { life: 0.5 + rnd() * 0.6, c: amber, w: 0.09, k: 1, drag: 2.2, grav: 10 }); } } const want = i < memN && l.wait <= 0 ? 1 : 0; l.on += (want - l.on) * Math.min(1, dt * (want ? 3 : 1.2)); lit_ += Math.min(1, l.on);
        l.g.position.set(l.at.x + Math.sin(T * 0.37 + l.f) * 0.8, l.at.y + Math.sin(T * 0.6 + l.f * 2) * 0.9 + Math.min(1, l.on) * 1.4 + full * (3 + 2 * Math.sin(T * 0.5 + i)), l.at.z); l.g.rotation.set(Math.sin(T * 0.5 + l.f) * 0.06, T * 0.1 + l.f, Math.sin(T * 0.43 + l.f) * 0.06); l.mat.uniforms.on.value = Math.min(1.25, l.on);
        halo(l.g.position.x, l.g.position.y, l.g.position.z, 5 + 8 * l.on, warm, 0.04 + 0.4 * Math.min(1.4, l.on)); });
      U.lit.value = lit_ / NEED;
      // pages and petals
      sheets.forEach((p, i) => { if (p.up) { const h = wrap(p.a + T * 0.036, 0, 1), a = h * 10 + p.f, s = p.s * soft(h / 0.08) * soft((1 - h) / 0.16); m4.compose(v.set(BOOK.x + Math.sin(a) * (2 + 15 * h), BOOK.y + 3 + h * 92, BOOK.z - 2 + Math.cos(a) * (2 + 9 * h) - h * 20), q4.setFromEuler(e3.set(a * 1.3, a * 0.9, Math.sin(a * 2) * 0.8)), s3.setScalar(s)); }
        else { const u = p.a + T * p.v; m4.compose(v.set(Math.sin(u) * p.r, p.y + Math.sin(u * 1.7 + p.f) * 5 + Math.sin(u) * p.tilt * 26, -68 + Math.cos(u) * p.r * 0.8), q4.setFromEuler(e3.set(u * 2.3 + p.f, u * 1.3, Math.sin(u * 3.1 + p.f) * 0.9)), s3.setScalar(p.s)); } pages.setMatrixAt(i, m4); }); pages.instanceMatrix.needsUpdate = true;
      drift.forEach((p, i) => { const x = wrap(p.x + T * p.v, -140, 140), y = wrap(p.y - T * p.w, 0, 118), a = T * 1.6 + p.f, s = p.s * soft((140 - Math.abs(x)) / 14) * soft(y / 8) * soft((118 - y) / 10); m4.compose(v.set(x + Math.sin(a * 0.5) * 3, hill(x, p.z) + 1 + y + Math.sin(a * 0.7) * 1.5, p.z), q4.setFromEuler(e3.set(a, a * 0.7 + p.f, a * 1.3)), s3.setScalar(s)); petals.setMatrixAt(i, m4); }); petals.instanceMatrix.needsUpdate = true;
      // the clock: its rings turn with the time, which is to say fast and the wrong way while the spell works
      spin += dt * (rate < 0 ? rate * 5 : rate); for (const r of rings) r.u.a.value = r.a0 + spin * r.speed; hands.forEach((h, i) => { h.g.rotation.z = h.a0 - spin * h.speed - (i ? 0.25 : 1) * whirl; }); whirl += dt * Math.min(0, rate) * 0.55; astro.rotation.z = Math.sin(t * 0.05) * 0.02;
      // the lanterns of the jackpot go up, each in its own time, and sway as they go
      sails.forEach((p, i) => { const up = (since - p.d) * p.v, span = 96 + p.f * 9, h = up % span, on = full > 0.01 && up > 0; if (on) { const y = hill(p.x, p.z) + 2 + h, x = p.x + Math.sin(since * 0.31 + p.f) * (2 + h * 0.05), s = p.s * soft(h / 5) * soft((span - h) / 16); m4.compose(v.set(x, y, p.z + Math.cos(since * 0.23 + p.f) * 2), q4.setFromEuler(e3.set(Math.sin(since * 0.5 + p.f) * 0.08, p.f, Math.sin(since * 0.4 + p.f) * 0.08)), s3.setScalar(s)); halo(v.x, v.y - 1.2, v.z, 8 * s, warm, 0.36 * Math.min(1, full * 3) * s / p.s); } else m4.makeScale(0, 0, 0); fleet.setMatrixAt(i, m4); }); fleet.instanceMatrix.needsUpdate = true; // gone from sight, one is let go again from the grass for as long as the jackpot lasts
      for (let i = halos; i < HALOS; i++) hAt.setW(i, 0); hAt.needsUpdate = hC.needsUpdate = true;
      // a falling star now and then; a shower of them in the jackpot
      if ((meteor -= dt) < 0) { meteor = jack ? 0.25 + rnd() * 0.7 : 11 + rnd() * 16; star(S, jack); }
      // mist lies in the hollows and drifts; while time runs back it is drawn to the machine, and gold dust comes in from the hill
      for (mist += dt * 2.2; mist > 1; mist--) { const k = rnd() < 0.5 ? -1 : 1; S.smoke.puff(k * (34 + rnd() * 80), FLOOR + 3 + rnd() * 9, 9 + rnd() * 7, { vx: -k * (5 + rnd() * 9) * rate, vy: 2, smoke: 1.5 + gold, mix: gold, wide: 2.6 }); }
      S.smoke.pull.set(0, -6, 150 * streak, 70);
      if (back && !still) for (motes += dt * 46; motes > 1; motes--) { const a = rnd() * TAU, r = 60 + rnd() * 70, x = Math.cos(a) * r, z = -20 + Math.sin(a) * r * 0.6, y = hill(x, z) + rnd() * 34; S.sparks.emit(x, y, z, -x * 1.5, (2 - y) * 0.6, -(z + 4) * 1.5, { life: 0.5 + rnd() * 0.25, c: rnd() < 0.7 ? amber : white, w: 0.09, k: 0.85, drag: 0, grav: 0 }); }
      // flowers come loose when the hill is in bloom
      if (jack && !still) for (motes += dt * 20; motes > 1; motes--) { const x = (rnd() - 0.5) * 230, z = -110 + rnd() * 120; if (Math.abs(x) < 26 && z > -16) continue; S.sparks.emit(x, hill(x, z) + 4, z, (rnd() - 0.5) * 6, 9 + rnd() * 12, (rnd() - 0.5) * 6, { life: 2.2 + rnd() * 2, c: rnd() < 0.6 ? blue : rnd() < 0.5 ? lilac : white, w: 0.1, k: 0.75, drag: 0.5, grav: -3, swirl: 16 }); }
    },
    dispose() { root.traverse(o => { if (o.isMesh) { o.geometry.dispose(); for (const m of [o.material].flat()) m.dispose(); } }); for (const k in M) M[k].dispose(); flat.dispose(); },
  };
}
