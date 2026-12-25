// What is round the machine of the hundred nails: the school's training ground on a mountain top, at first light. Standing stones and posts
// full of nails ring the cabinet, far peaks stand in a sea of cloud, and aura (what a ball has once it has been struck often enough) rises
// round the cabinet, the stones and the posts, as high as the count of woken balls. In the jackpot it stands as a pillar in the sky, every
// stone leaves the ground and circles, and rings run out over the cloud
import * as THREE from 'three';
import { TAU, V3, weld, metals, rock, noise3 } from './works.js';
import { layOut, skin } from '../relief.js';
import { NOISE } from '../odd.js';
const Q = { name: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 'medium' : 'high' }; // (phones and tablets are given less to draw)
import { BOTTOM } from '../machine.js';
const FLOOR = BOTTOM - 0.2, DECK = -92, HIGH = 62, FAR = 640, MID = -22, POOLS = 20; // the ground · the top of the cloud, and how deep its heads and folds go · how far off the sky's wall stands · the middle of the summit (z) · lit places on the ground
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false }, f1 = v => v.toFixed(1);
const FLAT = 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }';
// the sky and the cloud are painted by the same two functions, so the plane of cloud near the summit and the cloud drawn on the sky behind it are one sea
const AIR = `${NOISE}
  uniform float t, awake, k; uniform vec3 eye, sun, ca, cb, cc; uniform vec4 ring[ 3 ]; // sun: where it stands · ring: a wave on the cloud: how far it has run (cm), how strong it is
  vec3 skyAt( vec3 d ) { d = normalize( d ); float el = max( 0.0, d.y ) / max( 0.001, length( d.xz ) ), s = max( 0.0, dot( d, sun ) ), side = 0.3 + 0.7 * s * s;
    vec3 c = mix( vec3( 0.60, 0.31, 0.16 ) * ( 0.25 + 0.75 * side ), vec3( 0.040, 0.150, 0.145 ), smoothstep( 0.0, 0.15, el ) ); c = mix( c, vec3( 0.007, 0.022, 0.056 ), smoothstep( 0.06, 0.40, el ) );
    return c + vec3( 0.34, 0.08, 0.12 ) * exp( - el * el / 0.006 ) * 0.3 * side + vec3( 1.0, 0.72, 0.40 ) * ( smoothstep( 0.99990, 0.99997, s ) * 0.8 + pow( s, 500.0 ) * 0.42 + pow( s, 40.0 ) * 0.2 + pow( s, 6.0 ) * 0.09 ); }
  // The cloud is a layer ${HIGH} cm deep with a heaped top. heap: how high the top stands at a place (0 … 1), with the rings that run out over it
  float swell( vec2 w ) { float r = length( w - vec2( 0.0, ${f1(MID)} ) ), a = 0.0; for ( int i = 0; i < 3; i ++ ) a += ring[ i ].y * exp( - pow( ( r - ring[ i ].x ) / ( 24.0 + ring[ i ].x * 0.05 ), 2.0 ) ); return a; }
  float heap( vec2 w ) { vec2 q = w * 0.0036 + vec2( t * 0.0040, - t * 0.0017 ); float v = noise( q ) * 0.68 + noise( q * 2.7 + 11.0 ) * 0.32; return clamp( ( 1.0 - ( 1.0 - v ) * ( 1.0 - v ) ) * 0.9 + swell( w ) * 0.45, 0.0, 1.0 ); }
  // what the eye sees of it. w: where its ray enters the layer · slope: how steeply it comes down. The ray is followed down through the layer until it meets
  // the top, so a head of cloud hides what lies behind it; that place is lit by the low sun. Far out the cloud lies in long banks, one behind the other
  vec4 sea( vec2 w, float slope ) {
    vec3 d = vec3( w.x - eye.x, 0.0, w.y - eye.z ); float far = length( d ), out_ = smoothstep( 1100.0, 3400.0, far ), len = min( 700.0, ${f1(HIGH)} / max( 0.03, slope ) ), u0 = 0.0, g0 = 1.0 - heap( w ), u = 1.0; vec2 dir = d.xz / far;
    for ( int i = 1; i <= STEPS; i ++ ) { float ui = float( i ) / float( STEPS ), g = 1.0 - ui - heap( w + dir * len * ui ); if ( g <= 0.0 ) { u = u0 + ( ui - u0 ) * g0 / max( 0.0001, g0 - g ); break; } u0 = ui; g0 = g; }
    vec2 at = w + dir * len * u; float h = heap( at ), hx = heap( at + vec2( 26.0, 0.0 ) ) - h, hz = heap( at + vec2( 0.0, 26.0 ) ) - h, lit = clamp( dot( normalize( vec3( - hx * 2.4, 1.0, - hz * 2.4 ) ), normalize( vec3( sun.x, 0.30, sun.z ) ) ), 0.0, 1.0 );
    float bank = fbm( vec2( d.x / far * 5.5 + t * 0.002, log( far ) * 3.4 + d.z / far * 1.3 ) ), to = max( 0.0, dot( d / far, normalize( vec3( sun.x, 0.0, sun.z ) ) ) ); h = mix( h, bank, out_ ); lit = mix( lit * lit, smoothstep( 0.4, 0.72, bank ) * ( 0.3 + 0.7 * to ), out_ );
    float wisp = fbm( at * 0.013 + vec2( t * 0.011, 0.0 ) ); lit = clamp( lit + ( wisp - 0.5 ) * 0.34 * ( 1.0 - out_ ), 0.0, 1.0 );
    vec3 c = mix( vec3( 0.060, 0.095, 0.165 ), vec3( 0.86, 0.57, 0.43 ), lit ) * ( 0.42 + 0.62 * h ) * ( 0.9 + 0.2 * wisp ) + vec3( 1.0, 0.66, 0.36 ) * pow( to, 90.0 ) * smoothstep( 0.4, 0.8, h ) * 0.45; // (with the sun's road over it)
    c += mix( ca, cb, 0.25 ) * swell( at ) * ( 0.2 + 0.4 * h ) + mix( ca, cb, 0.4 ) * awake * 0.06 * exp( - length( at - vec2( 0.0, ${f1(MID)} ) ) / 380.0 );
    return vec4( mix( mix( vec3( 0.15, 0.17, 0.23 ), skyAt( d ), 0.6 ), c, exp( - far / 5200.0 ) ), h ); }`;
const SKY = `${AIR} uniform sampler2D ridges; varying vec3 p;
  void main() {
    vec3 d = p - eye; float az = atan( d.x, - d.z ), el = d.y / length( d.xz ), seam = smoothstep( 3.14, 2.5, abs( az ) ); vec2 s = vec2( az * 405.0, el * 405.0 - 8.5 ); vec3 col = skyAt( d ), low = mix( vec3( 0.15, 0.17, 0.23 ), skyAt( vec3( d.x, 0.0, d.z ) ), 0.6 ); // s: where that is on a wall 405 cm from the seat (what the numbers below were made for) · seam: behind the player's back, where the wall meets itself
    // the last stars, and thin high cloud that the sun reaches first
    for ( int i = 0; i < 2; i ++ ) { float z = i == 0 ? 8.0 : 19.0; vec2 g = s / z, id = floor( g ), f = fract( g ) - 0.5 - 0.6 * ( vec2( hash( id + 1.7 ), hash( id + 9.1 ) ) - 0.5 ); float a = hash( id + float( i ) * 31.0 ), r = length( f ) * z; col += vec3( 0.8, 0.9, 1.0 ) * step( 0.86, a ) * exp( - r * r * ( i == 0 ? 3.0 : 1.2 ) ) * ( 0.5 + 0.5 * sin( t * ( 1.0 + a * 3.0 ) + a * 50.0 ) ) * smoothstep( 0.18, 0.5, el ) * 0.8 * seam; }
    float ci = fbm( vec2( s.x * 0.0045 + t * 0.003, s.y * 0.03 + 2.0 ) + 0.4 * fbm( s * vec2( 0.012, 0.05 ) ) ); ci = smoothstep( 0.5, 0.8, ci ) * smoothstep( 0.04, 0.16, el ) * smoothstep( 0.7, 0.25, el ) * seam;
    col += mix( vec3( 0.62, 0.22, 0.17 ), vec3( 0.06, 0.12, 0.15 ), smoothstep( 0.08, 0.36, el ) ) * ci * 0.5;
    // when all of it is awake, aura hangs in the sky over the summit like a curtain
    float cur = fbm( vec2( s.x * 0.014 + t * 0.05, s.y * 0.004 - t * 0.12 ) ); col += mix( ca, cc, smoothstep( 30.0, 150.0, s.y ) ) * awake * cur * cur * ( 0.35 + 0.65 * exp( - pow( s.x / 240.0, 2.0 ) ) ) * smoothstep( 10.0, 90.0, s.y ) * 0.11 * seam;
    // the cloud far out, to the edge of the world
    if ( d.y < -0.001 ) { low = sea( eye.xz + d.xz * ( ( ${f1(DECK)} - eye.y ) / d.y ), - el ).rgb; col = low; }
    // three ranges of peaks in ink, each with its feet in the cloud: dark at the crest, washed out below, and gold where a slope faces the sun
    vec2 uv = vec2( az / 6.2831853 + 0.5, 0.25 ); vec4 H = texture2D( ridges, uv ), L = texture2D( ridges, vec2( uv.x, 0.75 ) );
    for ( int i = 0; i < 3; i ++ ) { float fi = float( i ), foot = -17.0 - 8.5 * fi, top = i == 0 ? H.x : i == 1 ? H.y : H.z, lit = i == 0 ? L.x : i == 1 ? L.y : L.z, dn = top - s.y, v = dn / max( 8.0, top - foot ), grain = smoothstep( 0.3, 0.7, fbm( vec2( ( s.x + dn * ( lit - 0.5 ) * 1.7 ) * 0.075 + fi * 9.0, dn * 0.028 ) ) );
      vec3 ink = mix( vec3( 0.080, 0.120, 0.165 ), vec3( 0.012, 0.034, 0.046 ), fi * 0.5 ), c = mix( ink * ( 0.8 + 0.4 * grain ), low, smoothstep( 0.25, 1.05, v ) * 0.92 );
      c += vec3( 0.70, 0.40, 0.20 ) * lit * smoothstep( 0.66, 0.0, v ) * ( 0.15 + 0.85 * grain ) * ( 0.48 - 0.1 * fi ) + vec3( 1.0, 0.66, 0.34 ) * lit * exp( - v * v * 500.0 ) * 0.36 + vec3( 0.05, 0.085, 0.12 ) * ( 1.0 - lit ) * smoothstep( 0.45, 0.0, v ) * grain;
      col = mix( col, c, smoothstep( 0.7, -0.7, s.y - top ) ); col = mix( col, low, smoothstep( foot + 6.0, foot - 2.0, s.y ) ); }
    gl_FragColor = vec4( col, k ); }`;
const SEA = `${AIR} uniform float soft; varying vec3 p; void main() { vec4 c = sea( p.xz, ( eye.y - p.y ) / max( 1.0, length( p.xz - eye.xz ) ) ); gl_FragColor = vec4( c.rgb, k * mix( 1.0, smoothstep( 0.45, 0.9, c.a ) * 0.7, soft ) ); }`;
// aura round a thing: a sheath of cold flame with a clear edge, thin inside, with streaks that rise in it. box, low: the thing as one or two boxes (half its width, half its height, height of its middle)
const AURA = `${NOISE} uniform float t, k, tall, reach, seed, base; uniform vec4 box, low; uniform vec2 size; uniform vec3 ca, cb, cc; varying vec3 p;
  // how far outside a box a point is. Above its middle the way up counts short, so the flames stand high over it
  float away( vec2 q, vec2 h ) { vec2 e = max( abs( q ) - h, 0.0 ); if ( q.y > 0.0 ) e.y /= 1.0 + tall; return length( e ); }
  void main() {
    vec2 q = p.xy; q.x += sin( q.y * 0.06 + t * 1.6 + seed ) * 1.2 * smoothstep( 0.0, 40.0, q.y - box.z - box.y );
    float d = away( q - vec2( 0.0, box.z ), box.xy ); if ( low.x > 0.0 ) d = min( d, away( q - vec2( 0.0, low.z ), low.xy ) );
    float n = fbm( vec2( q.x * 0.11 + seed, q.y * 0.036 - t * 1.5 ) ), n2 = noise( vec2( q.x * 0.42 - seed, q.y * 0.1 - t * 3.3 ) ), fil = pow( noise( vec2( q.x * 0.8 + seed * 3.0, q.y * 0.035 - t * 3.1 ) ), 3.0 );
    float f = d / ( reach * ( 0.2 + 1.25 * n + 0.55 * n2 * n2 ) ), g = pow( max( 0.0, 1.0 - f ), 1.7 ) * smoothstep( 0.0, 1.4, d ), rim = smoothstep( 0.6, 0.97, f ) * smoothstep( 1.0, 0.95, f ); // f: 0 at the thing, 1 at the tip of the tongue of flame that stands there · g: strongest at the thing itself, nothing over it (no pane of light)
    vec3 c = mix( ca, cb, 0.5 * g ) * g * ( 0.4 + 1.5 * fil ) + mix( cc, ca, 0.3 ) * rim * 0.15;
    gl_FragColor = vec4( c * k * smoothstep( size.x, size.x - 8.0, abs( p.x ) ) * smoothstep( size.y, size.y - 20.0, p.y ) * smoothstep( base - 1.0, base + 5.0, p.y ), 1.0 ); }`;
// the pillar of the jackpot: a column of the same behind the cabinet, with two strands that wind round it. p.y: cm over the ground
const PILLAR = `${NOISE} uniform float t, k, top; uniform vec3 ca, cb, cc; varying vec3 p;
  void main() {
    float y = p.y, x = p.x + sin( y * 0.013 + t * 0.9 ) * 3.0, n = fbm( vec2( x * 0.012 + 5.0, y * 0.02 - t * 1.9 ) ), n2 = noise( vec2( x * 0.05, y * 0.075 - t * 4.2 ) ), wd = 27.0 + 16.0 * exp( - y / 30.0 ) + 15.0 * n + 8.0 * n2 + 4.0 * noise( vec2( x * 0.3, y * 0.21 - t * 7.0 ) ), f = abs( x ) / wd;
    float body = smoothstep( 1.0, 0.93, f ), edge = body * smoothstep( 0.7, 1.0, f ), lines = pow( noise( vec2( x * 0.55, y * 0.016 - t * 5.2 ) ), 3.0 ), th = asin( clamp( x / 40.0, -1.0, 1.0 ) );
    float coil = pow( 0.5 + 0.5 * sin( th * 2.0 + y * 0.05 - t * 5.5 ), 22.0 ) + 0.6 * pow( 0.5 + 0.5 * sin( - th * 2.0 + y * 0.05 - t * 5.5 + 2.1 ), 22.0 );
    vec3 c = ca * body * ( 0.025 + 0.5 * lines + 0.1 * pow( 1.0 - f, 2.0 ) ) + mix( cc, ca, 0.35 ) * edge * 0.45 + mix( ca, cb, 0.65 ) * coil * step( abs( x ), 40.0 ) * 0.5;
    gl_FragColor = vec4( c * k * smoothstep( top, top - 70.0, y ) * smoothstep( 0.0, 6.0, y ), 1.0 ); }`;
// what the ground itself shows of it: ripples that run out from the machine, a pool of light under it and under every lit stone, rings of dust
const GROUND = `varying vec3 wp; uniform float uT, uFill; uniform vec4 uPuff[ 4 ]; uniform vec3 uPool[ ${POOLS} ], uA, uB;
  vec3 auraOn( vec3 w ) { float r = length( w.xz - vec2( 0.0, 2.0 ) ), a = uFill * ( pow( 0.5 + 0.5 * sin( r * 0.36 - uT * 2.2 ), 10.0 ) * exp( - r / 70.0 ) * 0.3 + exp( - r * r / 2600.0 ) * 0.035 ), b = 0.0;
    for ( int i = 0; i < 4; i ++ ) b += uPuff[ i ].y * exp( - pow( ( r - uPuff[ i ].x ) / ( 2.5 + uPuff[ i ].x * 0.04 ), 2.0 ) );
    vec3 c = uA * a + mix( uA, uB, 0.5 ) * b; for ( int i = 0; i < ${POOLS}; i ++ ) { vec2 e = w.xz - uPool[ i ].xy; c += uA * uPool[ i ].z * exp( - dot( e, e ) / 70.0 ); }
    return c * smoothstep( ${f1(FLOOR + 9)}, ${f1(FLOOR + 2)}, w.y ); }
  float standsOn( vec3 w ) { vec2 e = max( abs( w.xz - vec2( 0.0, 3.0 ) ) - vec2( 23.0, 19.0 ), 0.0 ); return 0.25 + 0.75 * smoothstep( 0.0, 15.0, length( e ) ); }`;

export default function build({ env, pal, model, S: S0 }) {
  const root = new THREE.Group(), under = new THREE.Group(), M = metals(env), rnd = (() => { let z = 2311; return () => (z = (z * 16807) % 2147483647) / 2147483647; })(), add = (g, m, o = root) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; o.add(q); return q; };
  const ca = new THREE.Color(pal.a), cb = new THREE.Color(pal.b), cc = new THREE.Color(pal.c), white = new THREE.Color(1, 1, 1), dawn = new THREE.Color('#ffc890'), cool = new THREE.Color('#bfe9dc'), c0 = new THREE.Color(), c1 = new THREE.Color(), v = V3(), w = V3(), to = V3(), m4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), eul = new THREE.Euler();
  const march = `#define STEPS ${Q.name === 'low' ? 4 : Q.name === 'medium' ? 6 : 8}\n`; // how many steps the eye's ray takes through the cloud
  const N = Math.max(4, Math.min(13, model?.manifest?.rules?.need ?? 9)), NAILS = Math.max(5, Math.min(24, Math.round(model?.manifest?.board?.elements?.find(e => e.type === 'beacon')?.wake ?? 13))), less = Q.name === 'low' ? 0.45 : Q.name === 'medium' ? 0.7 : 1, step = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  // the far peaks: the outline of each range is worked out here once: how high it stands at every point along the sky, and how far that slope faces the sun
  const RW = 2048, WALL = TAU * 405, crag = (x, s) => { let a = 0, k = 0.6, f = 1; for (let i = 0; i < 5; i++) { const n = 1 - Math.abs(2 * noise3(x * f + s, s * 1.7 + i * 3.3, 0.5) - 1); a += n * n * k; k *= 0.4; f *= 2.05; } return a; };
  const range = (x, i) => -17 - 8.5 * i + [112, 92, 70][i] * crag((x - 340) * [0.0046, 0.0064, 0.009][i], [3.7, 15.2, 26.9][i]) ** 1.5, peak = (x, i) => { const b = 0.5 * step(WALL / 2 - 220, WALL / 2, Math.abs(x)); return range(x, i) * (1 - b) + range(x - Math.sign(x) * WALL, i) * b; }, half = new Uint16Array(RW * 2 * 4);
  for (let x = 0; x < RW; x++) for (let i = 0; i < 3; i++) { const X = ((x + 0.5) / RW - 0.5) * WALL; half[x * 4 + i] = THREE.DataUtils.toHalfFloat(peak(X, i)); half[(RW + x) * 4 + i] = THREE.DataUtils.toHalfFloat(Math.max(0, Math.min(1, 0.5 - (peak(X + 1.5, i) - peak(X - 1.5, i)) * 0.6))); }
  const ridges = new THREE.DataTexture(half, RW, 2, THREE.RGBAFormat, THREE.HalfFloatType); ridges.magFilter = ridges.minFilter = THREE.LinearFilter; ridges.wrapS = THREE.RepeatWrapping; ridges.needsUpdate = true;
  let notch = 0, low = 1e9; for (let a = 0.37; a < 0.455; a += 0.003) { let h = -99; for (let e = -8; e <= 8; e += 4) for (let i = 0; i < 3; i++) h = Math.max(h, peak(a * 405 + e, i)); if (h < low) { low = h; notch = a; } } const sunEl = Math.atan(Math.max(3, low + 8.5 - 1) / 405), sun = V3(Math.sin(notch) * Math.cos(sunEl), Math.sin(sunEl), -Math.cos(notch) * Math.cos(sunEl)); // the sun stands in the lowest notch of the peaks to the right, its rim just over it
  const U = { t: { value: 0 }, k: { value: 0 }, awake: { value: 0 }, eye: { value: S0.eye }, sun: { value: sun }, ring: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, ca: { value: ca }, cb: { value: cb }, cc: { value: cc }, ridges: { value: ridges } };
  const glsl = (uniforms, fragmentShader, o = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: FLAT, fragmentShader, transparent: true, depthWrite: false, ...o }), glow = (uniforms, frag) => glsl(uniforms, frag, { blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  // the sky stands all round the summit (the player may walk the eye round the machine), the cloud lies under it as far as the sky's wall, and a thinner sheet of it a little higher softens the foot of the cliffs
  const sky = add(new THREE.CylinderGeometry(FAR, FAR, 1400, 64, 1, true).translate(0, 380, 0), glsl(U, march + SKY, { side: THREE.BackSide })); sky.renderOrder = -5;
  const sea = add(new THREE.CircleGeometry(FAR + 6, 64).rotateX(-Math.PI / 2).translate(0, DECK, 0), glsl({ ...U, soft: { value: 0 } }, march + SEA)); sea.renderOrder = -4;
  const mist = add(new THREE.CircleGeometry(340, 48).rotateX(-Math.PI / 2).translate(0, DECK + 7, MID), glsl({ ...U, soft: { value: 1 } }, march + SEA)); mist.renderOrder = -3;

  // the summit: flat where the school trains, crags at the rim, then cliffs that go down into the cloud. high(x, z): how high the ground is there
  const rimAt = a => 104 + 20 * (noise3(Math.cos(a) * 1.4 + 5, Math.sin(a) * 1.4, 0.3) - 0.5) * 2 + 8 * (noise3(Math.cos(a) * 4 + 1, Math.sin(a) * 4, 2.2) - 0.5);
  const high = (x, z) => { const zz = (z - MID) / 0.92, q = Math.hypot(x, zz) / rimAt(Math.atan2(zz, x)), out = Math.max(0, q - 1); return FLOOR + (noise3(x * 0.06, 1.3, z * 0.06) - 0.5) * 3 * step(0.6, 0.95, q) + noise3(x * 0.034 + 9, 4.1, z * 0.034) ** 2.6 * 56 * step(0.7, 1, q) * (z > 6 ? 0.2 : 1) * (1 - step(0.15, 0.5, out)) + (noise3(x * 0.05, 8, z * 0.05) - 0.5) * 16 * step(0, 0.3, out) - out ** 1.15 * 190; };
  const G = { uT: { value: 0 }, uFill: { value: 0 }, uPuff: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uPool: { value: Array.from({ length: POOLS }, () => V3(0, 0, 0)) }, uA: { value: ca }, uB: { value: cb } };
  // stone and wood here are lit by the lamps of the seat; this adds the low sun behind them, and to the ground what GROUND draws
  const sunlit = (m, ground = false) => { m.onBeforeCompile = sh => { if (ground) { Object.assign(sh.uniforms, G); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <project_vertex>', '#include <project_vertex>\nwp = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;'); }
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${ground ? GROUND : ''}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${ground ? 'diffuseColor.rgb *= standsOn( wp ); totalEmissiveRadiance += auraOn( wp );' : ''} totalEmissiveRadiance += diffuseColor.rgb * vec3( 1.0, 0.58, 0.28 ) * pow( max( 0.0, dot( normal, normalize( ( viewMatrix * vec4( 0.62, 0.30, -0.72, 0.0 ) ).xyz ) ) ), 1.6 ) * 0.6;`); }; m.customProgramCacheKey = () => 'summit' + ground; return m; };
  const earth = sunlit(M.rock.clone(), true), stone = sunlit(M.rock.clone()), wood = sunlit(skin(new THREE.MeshStandardMaterial({ color: 0x6b4a30, roughness: 0.82, metalness: 0, envMap: env, envMapIntensity: 0.5 }), 'bamboo', 1.4)), rope = new THREE.MeshStandardMaterial({ color: 0xbfa878, roughness: 0.95, metalness: 0, envMap: env, envMapIntensity: 0.3 }); earth.color.set(0xffffff); earth.vertexColors = true; stone.color.set('#7c8886'); const hewn = sunlit(M.rock.clone()); hewn.color.set(0xffffff); hewn.vertexColors = true;
  const paint = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3), q = new THREE.Color(); for (let i = 0; i < p.count; i++) { f(p.getX(i), p.getY(i), p.getZ(i), q); c[i * 3] = q.r; c[i * 3 + 1] = q.g; c[i * 3 + 2] = q.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }, tint = new THREE.Color();
  add((() => { const I = 128, J = 36, P = [], C = [], idx = [], c = new THREE.Color(), tint = new THREE.Color(), g = new THREE.BufferGeometry();
    for (let j = 0; j <= J; j++) for (let i = 0; i <= I; i++) { const a = i / I * TAU + Math.PI / 2, u = j / J, o = Math.max(0, u - 0.66) / 0.34, q = Math.min(1, u / 0.66) + o * 0.4 + o * o * 0.22, R = rimAt(a) * q, x = Math.cos(a) * R, z = MID + Math.sin(a) * R * 0.92, y = high(x, z); P.push(x, y, z);
      const n = noise3(x * 0.09, 7, z * 0.09), tone = 0.2 + 0.1 * n, slope = Math.abs(high(x + 1, z) - high(x - 1, z)) + Math.abs(high(x, z + 1) - high(x, z - 1)), level = 1 - step(0.5, 1.6, slope); c.setRGB(tone * 0.95, tone * 1.02, tone);
      c.lerp(tint.setRGB(0.30, 0.27, 0.22), (1 - step(34, 58, Math.hypot(x, z - 2))) * 0.8); /* trodden bare round the machine */ c.lerp(tint.setRGB(0.10, 0.19, 0.12), step(0.5, 0.75, noise3(x * 0.05 + 3, 2, z * 0.05)) * level * (q < 1 ? 0.6 : 0)); /* moss */ c.lerp(tint.setRGB(0.55, 0.60, 0.66), step(5, 16, y - FLOOR) * level); // frost on the crags
      if (q > 1) c.multiplyScalar(0.5 + 0.25 * Math.sin(y * 0.35 + n * 6)); C.push(c.r, c.g, c.b); }
    for (let j = 0; j < J; j++) for (let i = 0; i < I; i++) { const a = j * (I + 1) + i, b = a + I + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(idx); g.computeVertexNormals(); return layOut(g); })(), earth);

  // aura round one thing: a sheet that faces the eye. half: half the thing's width and height
  const sheath = (W, H, y0, box, low = [0, 0, 0], seed = rnd() * 40) => { const u = { t: U.t, k: { value: 0 }, tall: { value: 1 }, reach: { value: 4 }, seed: { value: seed }, base: { value: -H }, box: { value: new THREE.Vector4(...box, 0) }, low: { value: new THREE.Vector4(...low, 0) }, size: { value: new THREE.Vector2(W / 2, y0 + H / 2) }, ca: U.ca, cb: U.cb, cc: U.cc }, q = new THREE.Mesh(new THREE.PlaneGeometry(W, H).translate(0, y0, 0), glow(u, AURA)); q.frustumCulled = false; q.renderOrder = 3; q.u = u; return q; };
  // standing stones, one for every ball that must wake. Each has thirteen nails driven into its face: they light from the bottom up when its ball has come home
  const bend = (seed, wd, h, slant, x, y, z, o) => { const u = Math.max(0, y / h), k = 1 - 0.3 * u ** 1.4, n = noise3(x * 0.13 + seed, y * 0.09, z * 0.13 + seed) - 0.5, m = noise3(x * 0.45, y * 0.4 + seed, z * 0.45) - 0.5, top = Math.max(0, u - 0.76) / 0.24; return o.set(x * k + n * 2.4 + m * 0.7, y - top * h * (0.1 + 0.16 * (0.5 + slant * x / wd) + 0.12 * (noise3(x * 0.3 + seed, 3, z * 0.4) - 0.5)), z * k + n * 1.4 + m * 0.6); };
  const STUD = { vertexShader: 'uniform float h; varying float vy; void main() { vy = position.y / h; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'uniform float on; uniform vec3 ca; varying float vy; void main() { float l = smoothstep( 0.0, 0.07, on * 1.1 - ( vy - 0.16 ) / 0.68 ); gl_FragColor = vec4( mix( vec3( 0.13, 0.09, 0.04 ), ca * 1.5 + 0.25, l ), 1.0 ); }' };
  const slabs = Array.from({ length: N }, (_, i) => {
    const s = i % 2 ? 1 : -1, n = s < 0 ? Math.ceil(N / 2) : Math.floor(N / 2), u = n > 1 ? (i >> 1) / (n - 1) : 0.5, z = (s < 0 ? 8 : 1) - 92 * u, sx = s < 0 ? 86 - 38 * u : u < 0.5 ? 83 - 30 * u : 49 - 26 * (u - 0.5), x = s * sx * (143 - z) / 143; // (on the right a gap is left in the row: the sun stands in it)
    const wd = 7 + rnd() * 3.5, h = 29 + 22 * u + rnd() * 8, d = 3.6 + rnd() * 1.4, slant = rnd() < 0.5 ? -1 : 1, seed = 10 + i * 7.3, g = new THREE.Group(), y = high(x, z) - 2.5;
    const box = new THREE.BoxGeometry(wd, h, d, 6, 14, 3).translate(0, h / 2, 0), p = box.attributes.position; for (let k = 0; k < p.count; k++) { bend(seed, wd, h, slant, p.getX(k), p.getY(k), p.getZ(k), v); p.setXYZ(k, v.x, v.y, v.z); } box.computeVertexNormals();
    add(paint(layOut(box), (px, py, pz, c) => { const a = noise3(px * 0.2 + seed, py * 0.12, pz * 0.2), b = noise3(px * 0.5, py * 0.5 + seed, pz * 0.5), tone = 0.22 + 0.13 * a + 0.03 * Math.sin(py * 0.7 + a * 5); c.setRGB(tone * 0.97, tone * 1.02, tone); c.lerp(tint.setRGB(0.11, 0.18, 0.11), (1 - step(1, 0.32 * h, py + b * 6)) * 0.65); c.lerp(tint.setRGB(0.34, 0.37, 0.24), step(0.62, 0.8, b) * 0.5); c.lerp(tint.setRGB(0.6, 0.65, 0.72), step(0.74 * h, 0.95 * h, py + a * 5) * 0.6); }), hewn, g); // moss at the foot, lichen, frost on the head
    const on = { value: 0 }; add(weld(Array.from({ length: NAILS }, (_, k) => { bend(seed, wd, h, slant, (noise3(k * 0.7, seed, 1) - 0.5) * 1.4, h * (0.16 + 0.6 * k / (NAILS - 1)), d / 2, v); return new THREE.SphereGeometry(0.44, 10, 6).scale(1, 1, 0.7).translate(v.x, v.y, v.z + 0.16); })), new THREE.ShaderMaterial({ uniforms: { on, h: { value: h }, ca: U.ca }, ...STUD }), g);
    g.position.set(x, y, z); g.rotation.set((rnd() - 0.5) * 0.12, Math.atan2(-x, 70 - z), (rnd() - 0.5) * 0.18, 'YXZ'); root.add(g); const a = sheath(wd + 22, h + 44, 12, [wd / 2 - 1.5, h / 2 - 1, 0]); a.position.set(x, y + h / 2, z); a.u.base.value = -h / 2 + 2; root.add(a);
    return { g, a, on, x, y, z, h, lit: 0, flash: 0, up: 3 + rnd() * 4, ph: rnd() * TAU };
  });
  // flat stones laid in a ring round the place where the machine stands
  add(paint(weld(Array.from({ length: 15 }, (_, i) => { const a = (i + 0.5) / 15 * TAU, len = 12.5 + rnd() * 2.5, g = new THREE.BoxGeometry(len, 1.3, 9 + rnd() * 3, 4, 1, 3), p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) + (noise3(p.getX(k) * 0.3 + i, 2, p.getZ(k) * 0.3) - 0.5) * 2.2, p.getY(k), p.getZ(k) + (noise3(p.getX(k) * 0.3, i, p.getZ(k) * 0.3 + 4) - 0.5) * 2.2); g.computeVertexNormals(); return g.rotateY(Math.PI / 2 - a + (rnd() - 0.5) * 0.12).translate(Math.cos(a) * 40, FLOOR + 0.05 + rnd() * 0.25, 1 + Math.sin(a) * 37); })), (px, py, pz, c) => { const a = noise3(px * 0.12, 5, pz * 0.12), tone = 0.25 + 0.12 * a; c.setRGB(tone, tone * 1.02, tone * 0.98); }), earth);
  // the posts the pupils are thrown at: wood, bound with rope, studded with nails
  const posts = [[-37, 14, 32], [38, 12, 30], [-53, 22, 34], [52, 24, 36], [-32, -40, 35], [33, -38, 38]].map(([x, z, h], i) => {
    const g = new THREE.Group(), r0 = 2.5, trunk = new THREE.CylinderGeometry(r0 * 0.84, r0, h, 14, 8).translate(0, h / 2, 0), p = trunk.attributes.position, seed = 60 + i * 5.1; for (let k = 0; k < p.count; k++) { const yy = p.getY(k); p.setX(k, p.getX(k) + (noise3(yy * 0.15 + seed, 1, 2) - 0.5) * 1.1); p.setZ(k, p.getZ(k) + (noise3(yy * 0.15, seed, 5) - 0.5) * 1.1); } trunk.computeVertexNormals(); add(layOut(trunk), wood, g);
    add(weld([0.2, 0.235, 0.27, 0.66, 0.695].map(u => new THREE.TorusGeometry(r0 * 0.97, 0.38, 6, 18).rotateX(Math.PI / 2).translate((noise3(u * h * 0.15 + seed, 1, 2) - 0.5) * 1.1, u * h, (noise3(u * h * 0.15, seed, 5) - 0.5) * 1.1))), rope, g);
    add(weld(Array.from({ length: 30 }, (_, k) => { const yy = h * (0.3 + 0.66 * rnd()), a = k * 2.4 + rnd(), tilt = (rnd() - 0.5) * 0.5, sink = rnd() * 0.5; return weld([new THREE.CylinderGeometry(0.2, 0.2, 2.6, 6).rotateZ(-Math.PI / 2).translate(r0 + 0.2 - sink, 0, 0), new THREE.CylinderGeometry(0.58, 0.5, 0.26, 8).rotateZ(-Math.PI / 2).translate(r0 + 1.5 - sink, 0, 0)]).rotateZ(tilt).rotateY(a).translate((noise3(yy * 0.15 + seed, 1, 2) - 0.5) * 1.1, yy, (noise3(yy * 0.15, seed, 5) - 0.5) * 1.1); })), M.steel, g);
    const y = high(x, z) - 1; g.position.set(x, y, z); g.rotation.set((rnd() - 0.5) * 0.06, rnd() * TAU, (rnd() - 0.5) * 0.06); root.add(g); const a = sheath(22, h + 36, 10, [r0 + 0.4, h / 2 - 1, 0]); a.position.set(x, y + h / 2, z); a.u.base.value = -h / 2 + 2; root.add(a); return { g, a, x, y, z, h };
  });
  // boulders that have always lain here
  const rocks = [[-90, -34, 11, 1], [92, -54, 13, 2], [-72, -92, 9, 3], [76, -100, 10, 4], [-30, -108, 8, 5], [26, -112, 9, 6], [-64, 24, 6, 7], [68, 25, 5.5, 8], [104, -6, 9, 9], [-102, 4, 8, 10]].map(([x, z, r, s]) => { const q = add(rock(s * 3.7, 3), stone), y = high(x, z) + r * 0.32; q.position.set(x, y, z); q.scale.set(r * (0.9 + rnd() * 0.3), r * (0.6 + rnd() * 0.25), r * (0.9 + rnd() * 0.3)); q.rotation.set(rnd(), rnd() * TAU, rnd()); return { q, y, up: 5 + rnd() * 9, ph: rnd() * TAU }; });
  // and the loose stones: the first things to leave the ground. th: how awake the machine must be before this one lifts · H: how high it hangs · R, oy, a: its round in the jackpot
  const NS = Math.round(72 * less), pebbles = new THREE.InstancedMesh(rock(31, 2), stone, NS), stones = Array.from({ length: NS }, (_, i) => { let x, z; do { const a = rnd() * TAU, r = 28 + rnd() * 62; x = Math.cos(a) * r; z = MID + 4 + Math.sin(a) * r * 0.82; } while (Math.abs(x) < 36 && z > -28 || z > 24); const r = 0.9 + rnd() ** 2 * 3.1;
    return { x, z, y: high(x, z) + r * 0.3, sx: r * (0.8 + rnd() * 0.5), sy: r * (0.55 + rnd() * 0.4), sz: r * (0.8 + rnd() * 0.5), r, th: 0.05 + 0.9 * rnd(), H: 5 + rnd() * 34, ph: rnd() * TAU, bob: 0.6 + rnd() * 0.8, R: i % 2 ? 46 + rnd() * 12 : 88 + rnd() * 20, oy: i % 2 ? -4 + rnd() * 32 : 16 + rnd() * 24, cz: i % 2 ? -42 : -62, a: rnd() * TAU, w: (i % 2 ? -1 : 1) * (0.5 + rnd() * 0.5), r0: [rnd() * TAU, rnd() * TAU, rnd() * TAU], spin: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], f: 0, j: 0, vj: 0 }; });
  pebbles.frustumCulled = false; root.add(pebbles);
  // every stone in the air has some of it round it
  const haloS = new THREE.InstancedBufferAttribute(new Float32Array(NS * 2), 2), haloG = new THREE.PlaneGeometry(1, 1); haloG.setAttribute('s', haloS); haloS.setUsage(THREE.DynamicDrawUsage);
  const halo = new THREE.InstancedMesh(haloG, new THREE.ShaderMaterial({ uniforms: { ca: U.ca, cc: U.cc }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec2 s; varying vec2 q; varying float a; void main() { q = position.xy * 2.0; a = s.x; vec4 mv = modelViewMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ); mv.xy += position.xy * s.y; gl_Position = projectionMatrix * mv; }', fragmentShader: 'uniform vec3 ca, cc; varying vec2 q; varying float a; void main() { float r = dot( q, q ), I = exp( - r * 3.4 ); gl_FragColor = vec4( mix( cc, ca, I ) * I * a * ( 1.0 - smoothstep( 0.8, 1.0, r ) ), 1.0 ); }' }), NS); halo.frustumCulled = false; halo.renderOrder = 3; root.add(halo);

  // round the cabinet itself, and the pillar: they are part of it and move with it
  const own = sheath(190, 250, 22, [27.6, 54.7, -5.2], [32.3, 18.5, -41.5]); own.position.set(0, -10, -20); own.u.base.value = FLOOR + 10 - 14; own.u.seed.value = 3; under.add(own);
  const PU = { t: U.t, k: { value: 0 }, top: { value: 0 }, ca: U.ca, cb: U.cb, cc: U.cc }, pillar = add(new THREE.PlaneGeometry(220, 330).translate(0, 165, 0), glow(PU, PILLAR), under); pillar.position.set(0, FLOOR, -17.5); pillar.renderOrder = 2;

  const streaks = Array.from({ length: 28 }, () => ({ life: 0, p: V3(), d: V3() })), rings = U.ring.value.map(() => ({ r: 0, k: 0 })), puffs = G.uPuff.value.map(() => ({ r: 0, k: 0 })), later = [];
  let level = 0, pulse = 0, surge = 0, quiver = 0, round = 0, stream = false, dustT = 0, si = 0, ri = 0, pi = 0, landK = 0, moteT = 0; const landAt = V3();
  const ring = k => { const q = rings[ri = (ri + 1) % rings.length]; q.r = 30; q.k = k; }, dust = k => { const q = puffs[pi = (pi + 1) % puffs.length]; q.r = 22; q.k = k; };
  const jump = (k, share) => { if (!calm.matches) for (const s of stones) if (rnd() < share) s.vj = Math.max(s.vj, k * (0.5 + rnd())); };
  const rise = (S, n, k) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = 30 + rnd() * 14; S.sparks.emit(Math.cos(a) * r, FLOOR + 1 + rnd() * 30, -6 + Math.sin(a) * r * 0.5, Math.cos(a) * 18 * rnd(), (60 + rnd() * 150) * k, Math.sin(a) * 10, { life: 0.8 + rnd() * 1.6, c: rnd() < 0.25 ? cc : rnd() < 0.3 ? cb : ca, w: 0.08 + rnd() * 0.1, k: 0.85, grav: -30, drag: 0.5, swirl: 40 }); } };
  return {
    root, under, plinth: false, rig: false, hover: 0, shine: 1, stepAside: true,
    reflect: { sky: [[0, '#0a1626'], [0.34, '#103238'], [0.47, '#8a5a34'], [0.52, '#c58a52'], [0.58, '#27343a'], [1, '#060d0d']], boxes: [[26, 11, 0xffffff, 3.4, 0, 24, 12, Math.PI / 2, 0], [12, 34, 0x8ff0c8, 3.6, -30, 2, 8, 0, Math.PI / 2.4, 0.35], [12, 34, 0xffc88a, 4.6, 30, 2, 8, 0, -Math.PI / 2.4, 0.35], [60, 3, 0xffd9a8, 2.6, 0, -9, 34, 0, Math.PI, 0.1], [76, 46, 0x9ab4b8, 0.42, 0, 5, 46, 0, Math.PI, 0.4], [1.3, 1.3, 0xffffff, 22, -16, 19, 30, Math.PI / 2, 0, 0.45], [1.3, 1.3, 0xffffff, 22, 16, 19, 30, Math.PI / 2, 0, 0.45]] },
    air: { air: 0.0006, fog: 0.004, fogC: new THREE.Color('#a8f0d2').multiplyScalar(0.4), airC: new THREE.Color(0.010, 0.013, 0.016), smokeA: new THREE.Color('#b9b3a4'), smokeB: new THREE.Color('#8ef0c4'), smokeK: 0.05 }, law: { x: 120, y: 12, z: 0.55, w: 1.2 },
    cue(name, S, e = {}) {
      if (name === 'wake') { // a ball has had its thirteenth nail: its aura leaps off the board. While the door is open they come in a stream, and each is only the streak
        S.board(e.x ?? 0, e.y ?? 0, 2.5, v); const q = streaks[si = (si + 1) % streaks.length]; q.life = 0.5; q.p.copy(v); q.d.set((rnd() - 0.5) * 0.22 + v.x * 0.004, 1, 0.1 + rnd() * 0.1).normalize(); pulse = Math.min(1.4, pulse + (stream ? 0.1 : 0.5));
        for (let i = stream ? 1 : 6; i--;) S.sparks.emit(v.x, v.y, v.z + 1, (rnd() - 0.5) * 44, 50 + rnd() * 100, 6 + rnd() * 22, { life: 0.45 + rnd() * 0.5, c: rnd() < 0.3 ? cc : ca, w: 0.09, k: 0.8, grav: -60, drag: 1.2 });
        if (dustT <= 0) { dustT = stream ? 0.5 : 0.12; dust(stream ? 0.3 : 0.55); jump(stream ? 20 : 34, stream ? 0.1 : 0.3); for (const s of [-1, 1]) S.smoke.puff(s * 31, FLOOR + 4, 6, { vx: s * 420, vy: 50, smoke: stream ? 0.4 : 0.9 }); }
      } else if (name === 'land') { S.board(e.x ?? 0, e.y ?? 0, 4, landAt); landK = 1; if (!stream) for (let i = 3; i--;) S.sparks.emit(landAt.x, landAt.y, landAt.z, (rnd() - 0.5) * 30, (rnd() - 0.5) * 30, 10 + rnd() * 20, { life: 0.3 + rnd() * 0.3, c: cb, w: 0.08, k: 0.7, drag: 2 }); }
      else if (name === 'crest') { // one more of them has come down the shaft: the aura steps up and one more stone is lit
        const q = slabs[Math.min(N, e.n ?? 1) - 1]; pulse = 1.3; dust(1); ring(0.3); jump(60, 0.5); S.shake(0.3, 0.5); if (q) { q.flash = 1; for (let i = 16; i--;) S.sparks.emit(q.x + (rnd() - 0.5) * 8, q.y + q.h * (0.3 + 0.7 * rnd()), q.z + 3, (rnd() - 0.5) * 30, 40 + rnd() * 110, (rnd() - 0.5) * 30, { life: 0.7 + rnd() * 1.1, c: rnd() < 0.3 ? cb : ca, w: 0.1, k: 0.85, grav: -40, drag: 0.8, swirl: 30 }); }
        for (const s of [-1, 1]) S.smoke.puff(s * 31, FLOOR + 4, 7, { vx: s * 700, vy: 90, smoke: 1.3, mix: 0.5 });
      } else if (name === 'win') { // all of it wakes: the pillar goes up, everything loose leaves the ground, three rings run out over the cloud
        pulse = 1.4; surge = 1; round = 0; dust(1.6); ring(1); later.push([S.t + 0.55, 0.8], [S.t + 1.15, 0.6]); jump(110, 1); S.shake(1.3, 1.6); rise(S, Math.round(170 * less), 1.3); for (const q of slabs) q.flash = 1;
        for (const s of [-1, 1]) { S.smoke.puff(s * 30, FLOOR + 5, 9, { vx: s * 1500, vy: 160, smoke: 2.2, mix: 0.6 }); S.smoke.puff(s * 22, FLOOR + 22, 8, { vx: s * 500, vy: 900, smoke: 1.2, mix: 1 }); }
      } else if (name === 'round') { round = e.n ?? round + 1; surge = 1; pulse = 1; ring(0.7); dust(0.9); jump(50, 0.6); S.shake(0.45, 0.6); rise(S, Math.round(50 * less), 1); }
      else if (name === 'door') stream = !!e.open;
      else if (name === 'over') { stream = false; surge = 0.6; ring(0.5); later.push([S.t + 1.4, 0], [S.t + 1.4, -0.9]); } // (a dust ring when the stones are down again)
    },
    lights(S) {
      const { t, win } = S, L = level, beat = 0.5 + 0.5 * Math.sin(t * 7); this.hover = 4.2 * win; this.shine = 1 + 0.2 * L + 0.2 * pulse;
      S.lamps([c0.copy(cool).lerp(ca, 0.3 * L), c1.copy(dawn).lerp(cb, 0.3 * L), white], [400 + 110 * L + 160 * pulse + win * 260 * beat, 470 + 100 * L + win * 260 * (1 - beat), 560 + 80 * win]);
      S.beam(170, -34, -150, -0.80, 0.11, 0.60, dawn, 0.8 + 0.2 * Math.sin(t * 0.23), 0.2, 10, 7, t * 0.02); // first light, low across the summit
      S.stood(0, 46, -6, v); S.glow(v.x, v.y, v.z, ca, 0.12 * L + 0.22 * pulse + 0.2 * win); for (const s of [-1, 1]) { S.stood(s * 33, -8, -8, v); S.glow(v.x, v.y, v.z, s < 0 ? ca : c0.copy(ca).lerp(cb, 0.4), 0.08 * L + 0.14 * pulse + 0.14 * win); }
      if (landK > 0.02) S.glow(landAt.x, landAt.y, landAt.z + 3, cb, landK * 0.9);
      let n = 0; for (const q of slabs) if (n < 5 && q.flash > 0.03) { n++; S.beam(q.x, q.y + q.h, q.z, 0, 1, 0, ca, 0.55 * q.flash, 0.035, 2.5); }
    },
    update(dt, S) {
      const { t, win } = S, g = S.game, need = g?.R?.need || N, crest = g ? Math.min(need, g.crest ?? 0) : 0, flying = g?.home?.n ?? 0, still = calm.matches, ease = (k) => 1 - Math.exp(-dt * k);
      level += (Math.max(win, crest / need) - level) * ease(2.2); pulse *= Math.exp(-dt * 2.6); surge *= Math.exp(-dt * 1.3); quiver += (Math.min(1, flying / 3) - quiver) * ease(4); dustT -= dt; landK *= Math.exp(-dt * 5);
      for (let i = later.length; i--;) if (t >= later[i][0]) { const k = later[i][1]; if (k > 0) ring(k); else if (k < 0) dust(-k); later.splice(i, 1); }
      U.t.value = G.uT.value = t % 600; U.k.value = S.power; U.awake.value = win; rings.forEach((q, i) => { q.r += (230 + q.r * 0.45) * dt; q.k *= Math.exp(-dt * 0.42); U.ring.value[i].set(q.r, q.k, 0, 0); }); puffs.forEach((q, i) => { q.r += (64 + q.r * 0.3) * dt; q.k *= Math.exp(-dt * 1.7); G.uPuff.value[i].set(q.r, q.k, 0, 0); });
      G.uFill.value = (0.06 + level * (0.75 + 0.25 * Math.sin(t * 3.1)) + pulse * 0.5) * S.power;
      // the sheath round the cabinet, and the pillar
      const flick = 0.92 + 0.08 * Math.sin(t * 11.3) * Math.sin(t * 7.1), O = own.u; O.k.value = (0.42 + 0.5 * level - 0.4 * win + 0.3 * pulse + 0.1 * quiver) * flick * S.power; O.reach.value = 4.5 + 11 * level + 3 * win + 5 * pulse + 2 * quiver; O.tall.value = 0.8 + 2 * level + 2.5 * win;
      PU.k.value = win * (0.17 + 0.2 * surge + 0.03 * Math.sin(t * 9)) * S.power; PU.top.value = 40 + 620 * win ** 0.7; pillar.visible = win > 0.01; const ex = S.eye.x, ez = S.eye.z, el = Math.hypot(ex, ez) || 1; // they stand behind the cabinet, whichever side the eye is on
      own.position.set(-ex / el * 20, -10, -ez / el * 20); pillar.position.set(-ex / el * 22, FLOOR, -ez / el * 22); own.rotation.y = pillar.rotation.y = Math.atan2(ex, ez);
      // the stones: lit one by one as the count goes up, all of them in the jackpot, where they also leave the ground a little
      slabs.forEach((q, i) => { const on = win > 0.4 || i < crest ? 1 : 0; q.lit += (on - q.lit) * ease(on ? 2.4 : 1.2); q.flash *= Math.exp(-dt * 1.1); q.on.value = q.lit; const lift = still ? 0 : win * (q.up + Math.sin(t * 0.8 + q.ph) * 1.2); q.g.position.y = q.y + lift; q.a.position.y = q.y + q.h / 2 + lift;
        const u = q.a.u, k = q.lit * (0.5 - 0.24 * win) + q.flash * 0.45; q.a.visible = k > 0.012; u.k.value = k * flick * S.power; u.reach.value = 3 + 2.5 * q.lit + 4 * q.flash + 3 * win; u.tall.value = 1.2 + 1.4 * q.lit + win; q.a.rotation.y = Math.atan2(S.eye.x - q.x, S.eye.z - q.z); G.uPool.value[i].set(q.x, q.z, q.lit * (0.32 + 0.1 * Math.sin(t * 2.3 + i)) * (1 - 0.6 * win)); });
      posts.forEach((q, i) => { const u = q.a.u, k = level * 0.5 + pulse * 0.15; q.a.visible = k > 0.012; u.k.value = k * flick * S.power; u.reach.value = 2.4 + 3.4 * level + pulse; u.tall.value = 1.2 + 1.6 * level; q.a.rotation.y = Math.atan2(S.eye.x - q.x, S.eye.z - q.z); G.uPool.value[N + i].set(q.x, q.z, level * 0.22); });
      rocks.forEach(q => { q.q.position.y = q.y + (still ? 0 : win * win * (q.up + Math.sin(t * 0.6 + q.ph) * 1.5)); });
      // the loose stones: each lifts when the machine is awake enough for it, hangs and turns; in the jackpot they all go round the cabinet
      stones.forEach((s, i) => { const want = win > 0.25 || level > s.th ? 1 : 0; s.f += (want - s.f) * ease(want ? 1.1 : 0.7); if (s.vj || s.j > 0) { s.vj -= 240 * dt; s.j += s.vj * dt; if (s.j <= 0) s.j = s.vj = 0; }
        const o = still ? 0 : step(0.35, 1, win) * s.f, hang = s.f * (s.H + Math.sin(t * s.bob + s.ph) * 1.6); s.a += dt * s.w * 0.55 * (0.2 + win); v.set(s.x, s.y + hang + s.j, s.z);
        if (o > 0) v.lerp(w.set(Math.cos(s.a) * s.R, s.oy + Math.sin(t * 0.7 + s.ph) * 3, s.cz + Math.sin(s.a) * s.R * 0.42), o);
        const turn = still ? 0 : t * s.f; m4.compose(v, quat.setFromEuler(eul.set(s.r0[0] + turn * s.spin[0], s.r0[1] + turn * s.spin[1], s.r0[2] + turn * s.spin[2])), w.set(s.sx, s.sy, s.sz)); pebbles.setMatrixAt(i, m4); halo.setMatrixAt(i, m4.makeTranslation(v.x, v.y, v.z)); haloS.setXY(i, s.f * (0.1 + 0.1 * win + 0.06 * pulse) * S.power, s.f > 0.02 ? 4 + s.r * 3 : 0); });
      pebbles.instanceMatrix.needsUpdate = halo.instanceMatrix.needsUpdate = haloS.needsUpdate = true;
      S.smoke.puff(-106, FLOOR + 7 + 5 * Math.sin(t * 0.31), 7, { vx: 240 + 80 * Math.sin(t * 0.17), vy: 14, smoke: 0.2 + 0.1 * Math.sin(t * 0.53) }); // thin cloud that the wind takes over the summit
      // streaks of aura on their way up
      for (const q of streaks) if (q.life > 0) { q.life -= dt; const u = 1 - Math.max(0, q.life) / 0.5, a = Math.max(0, u - 0.2) ** 0.8 * 210, b = u ** 0.8 * 210, k = Math.min(1, q.life * 8); v.copy(q.p).addScaledVector(q.d, a); w.copy(q.p).addScaledVector(q.d, b); S.laser(v, w, ca, 0.9 * k, 0.22); to.copy(q.p).addScaledVector(q.d, b - Math.min(b, 14)); S.laser(to, w, white, 0.8 * k, 0.1); }
      // balls in the air leave some of it behind them, and it rises from the ground round the machine as the count goes up
      const sim = S.sim; if (sim?.fly) { let n = 0; for (let i = 0; i < sim.n && n < 8; i++) if (sim.fly[i] && rnd() < dt * 26) { n++; S.board(sim.x[i], sim.y[i], 3, v); S.sparks.emit(v.x, v.y, v.z, (rnd() - 0.5) * 14, (rnd() - 0.5) * 14, 4 + rnd() * 8, { life: 0.3 + rnd() * 0.35, c: rnd() < 0.3 ? cb : ca, w: 0.07, k: 0.7, drag: 2 }); } }
      moteT -= dt * (0.5 + 7 * level + 10 * win) * less; while (moteT < 0) { moteT += 0.25; const s = rnd() < 0.5 ? -1 : 1; S.stood(s * (26 + rnd() * 9), -52 + rnd() * 70, -2 - rnd() * 16, v); S.sparks.emit(v.x, v.y, v.z, s * rnd() * 5, 12 + rnd() * 26 + 60 * win, 0, { life: 1 + rnd() * 1.4, c: rnd() < 0.2 ? cc : ca, w: 0.06 + rnd() * 0.05, k: 0.6, grav: -14, drag: 0.4, swirl: 18 }); }
    },
    dispose() { root.traverse(o => { if (o.isMesh) { o.geometry.dispose(); for (const m of [o.material].flat()) m.dispose(); } }); for (const k in M) M[k].dispose(); ridges.dispose(); },
  };
}
