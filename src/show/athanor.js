// MAGNUM OPUS: an alchemist's workshop at night. A great circle is inlaid in the floor round the machine: rings, a star of seven points
// and the old signs of the seven metals. On the left stands the athanor, the brick furnace that never goes out, with the egg in its
// window; on the right a copper still drips through its worm into a glass. Beside the cabinet two stacks of seven glass aludels, one
// vessel for every metal: lead, tin, iron, copper, quicksilver, silver, gold. They light from the bottom up as the ring makes them.
// Two balls that meet in the ring throw lightning across the circle; the seventh metal is the Great Work, and the room turns to gold.
import * as THREE from 'three';
import { hoop, weld, metals, glowing, noise3, TAU, V3 } from './works.js';
import { spun, field, normalTex, skin } from '../relief.js';
import { blaze } from './fire.js';
const PI = Math.PI, FY = -54.4, CZ = -24, soft = u => u * u * (3 - 2 * u), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
// the seven metals, from the heaviest sleep to the sun: the metal of its collar (colour, roughness) and the light of its vessel
const METALS = [['lead', 0x565c68, 0.62, '#8f9cc4'], ['tin', 0xb4bcc2, 0.4, '#dfe6c6'], ['iron', 0x4a4038, 0.6, '#ff5a30'], ['copper', 0xd9834f, 0.3, '#62e8c4'], ['quicksilver', 0xf0f4fa, 0.04, '#cdd6ff'], ['silver', 0xe2e6ee, 0.18, '#fff1dc'], ['gold', 0xf2bd45, 0.2, '#ffb43c']];
const SLOT = [2, 5, 1, 6, 3, 4, 0], NODE = 66.5; // where on the star each metal has its sign: the first two lie in the open floor left and right, gold lies behind the machine
const EGG = ['#5a3f78', '#5a3f78', '#dfe8ff', '#dfe8ff', '#ffd24a', '#ffd24a', '#ff4030', '#ffc23c']; // the work in the egg: black, white, yellow, red, and gold at last

// a turned part that stands: its outline [[radius, height], …]
const lathe = (pts, n = 40) => spun(pts, n).rotateX(-PI / 2), block = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const curve = (pts, n = 22) => new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1]))).getPoints(n).map(p => [Math.max(0.01, p.x), p.y]); // the same outline, rounded
const pipe = (pts, r, n = 48, sides = 12) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(...p))), n, r, sides, false);
const rod = (r, a, b, sides = 8) => { const A = V3(...a), B = V3(...b), g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), sides); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), B.clone().sub(A).normalize())); A.add(B).multiplyScalar(0.5); return g.translate(A.x, A.y, A.z); };
const ringY = (R, r, y, n = 48) => new THREE.TorusGeometry(R, r, 8, n).rotateX(PI / 2).translate(0, y, 0); // a hoop of round bar, lying flat
const studs = (n, R, y, r, a0 = 0) => Array.from({ length: n }, (_, i) => new THREE.SphereGeometry(r, 8, 6).translate(Math.cos(a0 + i / n * TAU) * R, y, Math.sin(a0 + i / n * TAU) * R));
// a doorway with a round head, standing on y: its face, and the frame round it
const arch = (w, h, y = 0) => { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, y); s.lineTo(r, y); s.lineTo(r, y + h - r); s.absarc(0, y + h - r, r, 0, PI, false); s.lineTo(-r, y); return s; };
const archPlate = (w, h, th = 0.2) => new THREE.ExtrudeGeometry(arch(w, h), { depth: th, bevelEnabled: false, curveSegments: 20 });
const archFrame = (w, h, b, th) => { const s = arch(w + 2 * b, h + b, -b * 0.2); s.holes.push(new THREE.Path(arch(w, h).getPoints(20))); return new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.18, bevelSegments: 1, curveSegments: 20 }); };

// brickwork: a tile of 20 cm, two bricks wide and four courses high. Its colours, and how the bricks stand out of the mortar
function masonry(env) {
  const N = 128, W = 20; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, tone = Array.from({ length: 8 }, () => [rnd(), rnd()]);
  const cell = (x, y) => { const v = y / N * 4, row = Math.floor(v), u = (x / N * 2 + (row % 2) * 0.5) % 2, col = Math.floor(u), fu = u - col, fv = v - row; return [row * 2 + col, Math.min(Math.min(fu, 1 - fu) * 10, Math.min(fv, 1 - fv) * 5)]; };
  const F = field(N, N, W / N, (x, y) => Math.min(1, cell(x, y)[1] / 0.6) * 0.34 + noise3(x * 0.23, y * 0.23, 3) * 0.12), data = new Uint8Array(N * N * 4);
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) { const [id, e] = cell(x, y), [a, b] = tone[id], m = Math.min(1, e / 0.5), g = (0.7 + 0.6 * noise3(x * 0.31, y * 0.31, 9)) * (b > 0.8 ? 0.5 : 1), c = [0.40 + 0.2 * a, 0.19 + 0.1 * a + 0.05 * b, 0.11 + 0.05 * b], mo = [0.12, 0.1, 0.085]; for (let k = 0; k < 3; k++) data[i + k] = 255 * Math.min(1, mo[k] + (c[k] * g - mo[k]) * m); data[i + 3] = 255; }
  const map = new THREE.DataTexture(data, N, N); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1 / W, 1 / W); map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.anisotropy = 4; map.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ map, normalMap: normalTex(F, { wrap: true, cm: W }), normalScale: new THREE.Vector2(1.5, 1.5), roughness: 0.94, metalness: 0, envMap: env, envMapIntensity: 0.75 }); m.userData.cm = true; return m;
}

const VERT3 = 'varying vec3 P, N, V; void main() { P = position; N = normalize( normalMatrix * normal ); vec4 q = modelViewMatrix * vec4( position, 1.0 ); V = - q.xyz; gl_Position = projectionMatrix * q; }', FLAT = 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }';
const NOISE = 'float h( vec2 q ) { q = fract( q * vec2( 123.34, 456.21 ) ); q += dot( q, q + 45.32 ); return fract( q.x * q.y ); } float n( vec2 q ) { vec2 i = floor( q ), f = fract( q ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + 1.0 ), f.x ), f.y ); }';
// the signs of the metals, drawn with a pen: how far a point of a medallion (1 = its rim) is from the nearest stroke
const GLYPH = `float seg( vec2 p, vec2 a, vec2 b ) { vec2 d = b - a, q = p - a; return length( q - d * clamp( dot( q, d ) / dot( d, d ), 0.0, 1.0 ) ); } float rg( vec2 p, vec2 c, float r ) { return abs( length( p - c ) - r ); }
  float glyph( int i, vec2 u ) {
    if ( i == 0 ) return min( min( seg( u, vec2( -0.2, 0.66 ), vec2( -0.2, -0.2 ) ), seg( u, vec2( -0.44, 0.42 ), vec2( 0.04, 0.42 ) ) ), min( u.y > -0.14 ? rg( u, vec2( 0.06, -0.14 ), 0.26 ) : 9.0, min( seg( u, vec2( 0.32, -0.14 ), vec2( 0.2, -0.58 ) ), seg( u, vec2( 0.2, -0.58 ), vec2( 0.38, -0.66 ) ) ) ) );
    if ( i == 1 ) return min( min( seg( u, vec2( 0.24, 0.62 ), vec2( 0.24, -0.66 ) ), seg( u, vec2( -0.5, -0.2 ), vec2( 0.5, -0.2 ) ) ), min( u.x > -0.26 ? rg( u, vec2( -0.26, 0.3 ), 0.28 ) : 9.0, seg( u, vec2( -0.26, 0.02 ), vec2( -0.5, -0.2 ) ) ) );
    if ( i == 2 ) return min( min( rg( u, vec2( -0.14 ), 0.36 ), seg( u, vec2( 0.12 ), vec2( 0.58 ) ) ), min( seg( u, vec2( 0.58 ), vec2( 0.26, 0.58 ) ), seg( u, vec2( 0.58 ), vec2( 0.58, 0.26 ) ) ) );
    if ( i == 3 ) return min( rg( u, vec2( 0.0, 0.22 ), 0.34 ), min( seg( u, vec2( 0.0, -0.12 ), vec2( 0.0, -0.68 ) ), seg( u, vec2( -0.24, -0.42 ), vec2( 0.24, -0.42 ) ) ) );
    if ( i == 4 ) return min( min( rg( u, vec2( 0.0, 0.06 ), 0.26 ), u.y < 0.58 ? rg( u, vec2( 0.0, 0.58 ), 0.26 ) : 9.0 ), min( seg( u, vec2( 0.0, -0.2 ), vec2( 0.0, -0.7 ) ), seg( u, vec2( -0.2, -0.48 ), vec2( 0.2, -0.48 ) ) ) );
    if ( i == 5 ) return min( length( u - vec2( 0.26, 0.0 ) ) > 0.46 ? rg( u, vec2( 0.0 ), 0.56 ) : 9.0, length( u ) < 0.56 ? rg( u, vec2( 0.26, 0.0 ), 0.46 ) : 9.0 );
    return min( rg( u, vec2( 0.0 ), 0.54 ), max( 0.0, length( u ) - 0.1 ) );
  }`;

export default function build({ env, pal }) {
  const root = new THREE.Group(), M = metals(env), v = V3(), w = V3(), far = V3();
  const add = (g, m, to = root) => { const q = new THREE.Mesh(g, m); to.add(q); return q; }, group = (to = root, x = 0, y = 0, z = 0, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; to.add(g); return g; };
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const amber = new THREE.Color(pal.a), ember = new THREE.Color(pal.b), teal = new THREE.Color(pal.c), gold = new THREE.Color('#ffc65a'), aurum = new THREE.Color('#ff9d14'), fire = new THREE.Color('#ff8a2e'), white = new THREE.Color('#fff2dc'), moon = new THREE.Color('#62d6c2'), silver = new THREE.Color('#bfe9ff'), hue = METALS.map(q => new THREE.Color(q[3])), tint = new THREE.Color(), tint2 = new THREE.Color();
  const std = (o, tile, k = 1) => { const m = new THREE.MeshStandardMaterial({ envMap: env, ...o }); return tile ? skin(m, tile, k) : m; };
  const brick = masonry(env), stone = std({ color: 0x66564a, roughness: 0.9, metalness: 0.02, envMapIntensity: 0.7 }, 'stone', 1.5), clay = std({ color: 0x3a2a20, roughness: 0.85, metalness: 0, envMapIntensity: 0.6 }, 'cast', 0.8), wood = std({ color: 0x3b2413, roughness: 0.8, metalness: 0, envMapIntensity: 0.6 }, 'brushed', 1.4);
  const cu = std({ color: 0xcf7743, metalness: 1, roughness: 0.33, envMapIntensity: 1.15 }, 'hammer', 0.9), green = std({ color: 0x4f8f7c, metalness: 0.55, roughness: 0.6, envMapIntensity: 0.9 }, 'cast', 1), soot = new THREE.MeshBasicMaterial({ color: 0x040302 }), coal = glowing('#ff6a1e', 1), made = [brick, stone, clay, wood, cu, green, soot, coal];
  const metal = METALS.map(([, c, r], i) => { const m = std({ color: c, metalness: 1, roughness: r, envMapIntensity: 1.2, emissive: hue[i], emissiveIntensity: 0 }); made.push(m); return m; });
  // glass is only its shine: the rim that catches the light, and two lamps in it
  const glass = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, c: { value: new THREE.Color(0.62, 0.86, 0.8) } }, vertexShader: VERT3,
    fragmentShader: 'uniform float k; uniform vec3 c; varying vec3 P, N, V; void main() { vec3 nn = normalize( N ), e = normalize( V ), r = reflect( - e, nn ); float f = 1.0 - abs( dot( nn, e ) ), hl = pow( max( 0.0, dot( r, normalize( vec3( -0.45, 0.5, 0.74 ) ) ) ), 70.0 ) + 0.45 * pow( max( 0.0, dot( r, normalize( vec3( 0.55, 0.25, 0.8 ) ) ) ), 28.0 ); gl_FragColor = vec4( ( c * ( 0.012 + 0.3 * pow( f, 3.0 ) ) + vec3( 1.0, 0.9, 0.74 ) * hl * 0.55 ) * k, 1.0 ); }' }); made.push(glass);
  // what glows in a vessel: bubbles rise in it, slow curls turn in it
  const liquids = [], liquid = (c, sp = 1) => { const m = new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(c) }, k: { value: 0.08 }, t: { value: 0 }, sp: { value: sp } }, vertexShader: VERT3,
    fragmentShader: `uniform vec3 c; uniform float k, t, sp; varying vec3 P, N, V; ${NOISE} void main() { float f = abs( dot( normalize( N ), normalize( V ) ) ), a = atan( P.z, P.x ); vec2 g = vec2( a * 14.0 / 6.2831853, P.y * 0.9 - t * sp ), id = floor( g ), q = fract( g ) - 0.5; float r = h( id ), bub = smoothstep( 0.2, 0.06, length( q - ( vec2( r, fract( r * 7.3 ) ) - 0.5 ) * 0.5 ) ) * step( 0.5, r ), curl = 0.72 + 0.28 * sin( P.y * 1.3 + t * 1.7 * sp + a * 2.0 );
      gl_FragColor = vec4( c * ( 0.012 + k * ( 0.3 + 0.7 * f ) * curl ) + ( c * 0.6 + 0.4 ) * bub * k * 0.7, 1.0 ); }` }); liquids.push(m); made.push(m); return m; };
  // the light a flame or a lit vessel lays on what stands round it
  const card = new THREE.PlaneGeometry(1, 1), halo = (c, size, to, x, y, z) => { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(c) }, k: { value: 0 } }, vertexShader: 'varying vec2 q; void main() { q = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'uniform vec3 c; uniform float k; varying vec2 q; void main() { float d = max( 0.0, 1.0 - length( q ) ); gl_FragColor = vec4( c * k * d * d * ( 0.4 + 0.6 * d ), 1.0 ); }' }), o = add(card, m, to); o.scale.set(size, size, 1); o.position.set(x, y, z); o.renderOrder = 6; made.push(m); return m.uniforms; };

  // ---------------------------------------------------------------- the floor: flagstones, and the great circle inlaid in them
  const nodes = METALS.map((_, i) => { const a = PI / 2 + SLOT[i] * TAU / 7; return new THREE.Vector3(Math.cos(a) * NODE, CZ - Math.sin(a) * NODE, a); }); // x, z in the room, and the angle round the circle
  const floor = add(new THREE.PlaneGeometry(560, 380).rotateX(-PI / 2).translate(0, FY, -70), new THREE.ShaderMaterial({ transparent: true, uniforms: { t: { value: 0 }, k: { value: 0 }, win: { value: 0 }, flash: { value: 0 }, wave: { value: 9 }, live: { value: 0.2 }, zap: { value: new THREE.Vector4() }, lit: { value: new Float32Array(7) }, hue: { value: hue }, node: { value: nodes }, arc: { value: [0, 1, 2, 3].map(() => V3()) }, fl: { value: new THREE.Vector2(1, 1) } }, vertexShader: FLAT,
    fragmentShader: `uniform float t, k, win, flash, wave, live; uniform vec4 zap; uniform float lit[ 7 ]; uniform vec3 hue[ 7 ], node[ 7 ], arc[ 4 ]; uniform vec2 fl; varying vec3 p; const float PI = 3.14159265, TAU = 6.2831853; ${NOISE} ${GLYPH}
      float bolt( vec2 q, vec2 a, vec2 b, float sd ) { vec2 d = b - a; float l = length( d ); vec2 e = d / l, nn = vec2( - e.y, e.x ); float s = dot( q - a, e ) / l, c = clamp( s, 0.0, 1.0 ), kick = floor( t * 22.0 ), off = ( n( vec2( c * 7.0 + sd, sd * 3.1 + kick ) ) - 0.5 ) * 15.0 * sin( c * PI ) + ( n( vec2( c * 26.0 + sd, 4.0 + kick ) ) - 0.5 ) * 3.0 * sin( c * PI ), dd = abs( dot( q - a, nn ) - off ) + abs( s - c ) * l; return exp( - dd * 1.3 ) + 0.3 * exp( - dd * 0.22 ); }
      void main() {
        vec2 g = p.xz / vec2( 27.0, 19.0 ); g.x += 0.5 * mod( floor( g.y ), 2.0 ); vec2 id = floor( g ), f = fract( g ), e2 = min( f, 1.0 - f ) * vec2( 27.0, 19.0 ); float edge = min( e2.x, e2.y ), seam = smoothstep( 0.1, 0.8, edge ), grain = 0.55 + 0.9 * n( p.xz * 0.7 ) * n( p.xz * 0.19 + 3.0 );
        vec3 col = vec3( 0.07, 0.046, 0.032 ) * ( 0.55 + 0.45 * h( id ) ) * grain * ( 0.3 + 0.7 * seam );
        vec2 q = p.xz - vec2( 0.0, ${CZ.toFixed(1)} ); float r = length( q ), phi = atan( - q.y, q.x ), wd = fwidth( r ) * 0.9 + 0.06;
        #define L( d, s ) smoothstep( s + wd, s * 0.35, d )
        float rings = max( max( L( abs( r - 78.0 ), 0.75 ), L( abs( r - 73.6 ), 0.4 ) ), max( L( abs( r - 59.4 ), 0.5 ), max( L( abs( r - 31.0 ), 0.42 ), L( abs( r - 27.6 ), 0.3 ) ) ) );
        float tick = L( abs( fract( phi * 84.0 / TAU ) - 0.5 ) * TAU / 84.0 * r, 0.26 ) * step( 73.6, r ) * step( r, 78.0 ) + L( abs( fract( phi * 28.0 / TAU ) - 0.5 ) * TAU / 28.0 * r, 0.3 ) * step( 27.6, r ) * step( r, 31.0 );
        float star = 99.0, inner = 99.0; for ( int s = 0; s < 7; s ++ ) { float a = PI / 2.0 + float( s ) * TAU / 7.0, b = a + 3.0 * TAU / 7.0, c = a + 2.0 * TAU / 7.0; star = min( star, seg( q, 59.4 * vec2( cos( a ), - sin( a ) ), 59.4 * vec2( cos( b ), - sin( b ) ) ) ); inner = min( inner, seg( q, 59.4 * vec2( cos( a ), - sin( a ) ), 59.4 * vec2( cos( c ), - sin( c ) ) ) ); }
        float lines = max( max( rings, tick * 0.8 ), max( L( star, 0.46 ), L( inner, 0.24 ) * 0.6 ) );
        // the medallions of the metals: a lit one shines in the colour of its vessel
        vec3 medal = vec3( 0.0 ), pool = vec3( 0.0 ); float hole = 0.0;
        for ( int i = 0; i < 7; i ++ ) { vec2 u = vec2( q.x - node[ i ].x, - ( p.z - node[ i ].y ) ) / 7.2; float d = length( u ); if ( d < 3.2 ) { pool += mix( hue[ i ], vec3( 1.0, 0.7, 0.2 ), win * 0.85 ) * lit[ i ] * exp( - d * d * 0.9 ) * 0.5; if ( d < 1.2 ) { hole = max( hole, smoothstep( 1.12, 1.0, d ) ); float m = max( L( abs( d - 1.0 ) * 7.2, 0.55 ), max( L( abs( d - 0.86 ) * 7.2, 0.22 ), L( glyph( i, u * 1.3 ) * 7.2 / 1.3, 0.5 ) ) ); medal += m * mix( vec3( 1.0, 0.62, 0.22 ) * live, mix( hue[ i ] * 1.5, vec3( 1.0, 0.7, 0.2 ) * 2.2, win * 0.85 ), min( 1.0, lit[ i ] ) ) * ( 1.0 + max( 0.0, lit[ i ] - 1.0 ) * 2.0 ); } } }
        // a ball in the ring: a comet that runs round the rim
        float band = smoothstep( 4.4, 1.2, abs( r - 75.8 ) ); vec3 comet = vec3( 0.0 ); for ( int i = 0; i < 4; i ++ ) { float behind = mod( ( arc[ i ].x - phi ) * arc[ i ].y, TAU ); comet += arc[ i ].z * ( exp( - behind * 2.0 ) + 2.4 * exp( - behind * behind * 70.0 ) ) * ( arc[ i ].y > 0.0 ? vec3( 0.72, 0.95, 1.0 ) : vec3( 1.0, 0.7, 0.24 ) ); }
        // two met: lightning from where they met to every sign, and a ring that runs out
        float storm = 0.0; if ( zap.y > 0.01 ) { vec2 a = 76.0 * vec2( cos( zap.x ), - sin( zap.x ) ); for ( int i = 0; i < 7; i ++ ) storm += bolt( q, a, node[ i ].xy - vec2( 0.0, ${CZ.toFixed(1)} ), zap.z + float( i ) * 5.3 ); storm *= zap.y; }
        float shock = exp( - pow( ( r - wave * 170.0 ) / 6.0, 2.0 ) ) * smoothstep( 1.25, 0.1, wave ), turn = 0.6 + 0.4 * sin( phi * 7.0 - t * 2.6 ), fa = length( ( p.xz - vec2( -70.0, -27.0 ) ) * vec2( 1.0, 1.2 ) ), fb = length( ( p.xz - vec2( 70.0, -27.0 ) ) * vec2( 1.0, 1.2 ) );
        vec3 ink = mix( vec3( 1.0, 0.56, 0.18 ), vec3( 1.0, 0.86, 0.5 ), clamp( win * 0.7 + flash * 0.6, 0.0, 1.0 ) ), warm = vec3( 1.0, 0.44, 0.13 ) * ( fl.x / ( 1.0 + fa * fa / 260.0 ) ) + vec3( 1.0, 0.5, 0.16 ) * ( 0.55 * fl.y / ( 1.0 + fb * fb / 180.0 ) );
        col *= 0.32 + 4.2 * warm + pool * 7.0 + flash * vec3( 3.0, 2.2, 1.2 ) + win * vec3( 2.2, 1.5, 0.5 ) * ( 0.6 + 0.4 * turn );
        col = mix( col, col * 0.25, hole ) + ink * lines * ( 1.0 - hole ) * ( live + win * ( 0.5 + 0.9 * turn ) + flash * 1.6 ) + medal + pool * 0.07 + band * comet * 1.6 + vec3( 1.0, 0.9, 0.66 ) * storm * 1.5 + ink * shock * 0.9;
        float under = 1.0 - 0.8 * smoothstep( 1.0, 0.3, length( ( p.xz - vec2( 0.0, 5.0 ) ) / vec2( 44.0, 34.0 ) ) );
        gl_FragColor = vec4( col * under * smoothstep( 280.0, 110.0, length( q ) ), k ); }` })); floor.renderOrder = -1; floor.frustumCulled = false;
  // ---------------------------------------------------------------- the back wall: dressed stone, and a window with the moon in it
  const WIN = [-116, 36], wall = add(new THREE.PlaneGeometry(520, 170).translate(0, 30.6, -98), new THREE.ShaderMaterial({ transparent: true, uniforms: { t: { value: 0 }, k: { value: 0 }, win: { value: 0 }, flash: { value: 0 }, fl: { value: new THREE.Vector2(1, 1) } }, vertexShader: FLAT,
    fragmentShader: `uniform float t, k, win, flash; uniform vec2 fl; varying vec3 p; ${NOISE}
      void main() {
        vec2 g = p.xy / vec2( 34.0, 17.0 ); g.x += 0.5 * mod( floor( g.y ), 2.0 ); vec2 id = floor( g ), f = fract( g ), e = min( f, 1.0 - f ) * vec2( 34.0, 17.0 ); float seam = smoothstep( 0.15, 1.2, min( e.x, e.y ) ), grain = 0.5 + 1.0 * n( p.xy * 0.5 ) * n( p.xy * 0.13 + 5.0 );
        vec3 col = vec3( 0.085, 0.058, 0.042 ) * ( 0.6 + 0.4 * h( id ) ) * grain * ( 0.3 + 0.7 * seam ); vec2 da = p.xy - vec2( -92.0, -36.0 ), db = p.xy - vec2( 92.0, -40.0 );
        col *= 0.085 + vec3( 1.0, 0.5, 0.2 ) * ( 0.8 * fl.x / ( 1.0 + dot( da, da ) / 1700.0 ) ) + vec3( 1.0, 0.6, 0.3 ) * ( 0.45 * fl.y / ( 1.0 + dot( db, db ) / 1200.0 ) ) + flash * vec3( 1.3, 1.0, 0.6 ) + win * vec3( 1.2, 0.8, 0.3 ) * ( 0.7 + 0.3 * sin( t * 2.6 + p.x * 0.02 ) );
        vec2 wq = p.xy - vec2( ${WIN[0].toFixed(1)}, ${WIN[1].toFixed(1)} ); float d = wq.y < 22.0 ? max( abs( wq.x ) - 8.0, - wq.y ) : length( vec2( wq.x, wq.y - 22.0 ) ) - 8.0, inside = smoothstep( 0.3, -0.3, d ), jamb = smoothstep( 2.6, 2.0, d ) * ( 1.0 - inside );
        vec2 dq = vec2( wq.x + wq.y, wq.x - wq.y ) / 4.4; float lead = smoothstep( 0.03, 0.1, min( abs( fract( dq.x ) - 0.5 ), abs( fract( dq.y ) - 0.5 ) ) ), sickle = max( 0.0, smoothstep( 4.2, 3.8, length( wq - vec2( 1.5, 19.0 ) ) ) - smoothstep( 4.0, 3.5, length( wq - vec2( 3.4, 20.3 ) ) ) );
        col = mix( col * ( 1.0 + 1.2 * jamb ), ( vec3( 0.03, 0.13, 0.125 ) * ( 0.5 + wq.y / 34.0 ) + vec3( 0.75, 1.0, 0.92 ) * sickle * 1.5 ) * ( 0.2 + 0.8 * lead ), inside );
        gl_FragColor = vec4( col * smoothstep( 250.0, 120.0, abs( p.x ) ), k ); }` })); wall.renderOrder = -2; wall.frustumCulled = false;

  // ---------------------------------------------------------------- the athanor: a tower of brick on a hearth, its fire, the egg in its window
  const A = group(root, -71, 0, -42, 0.3), B = group(root, 70, 0, -42, 0);
  add(weld([block(36, 30, 30, 0, FY + 15, 0), lathe([[0, 31], [11.6, 31], [11.6, 70], [0, 70]], 40).translate(0, FY, 0)]), brick, A);
  add(weld([block(38.4, 3, 32.4, 0, FY + 1.5, 0), block(39, 2.4, 33, 0, FY + 31.2, 0), lathe([[11, 69.4], [12.7, 69.4], [12.9, 71], [11, 71]], 40).translate(0, FY, 0), archFrame(13, 14, 2.4, 1.6).translate(0, FY + 4, 14.3), block(18, 1.2, 4, 0, FY + 3.5, 16.2), block(11, 1.1, 3.6, 0, FY + 42.6, 12.6)]), stone, A);
  add(weld([lathe([[0, 0.6], ...curve([[12.3, 0.6], [12.5, 1.8], [11.4, 4], [8.2, 7.6], [4.4, 9.8], [3.7, 12.4]], 16), [0, 12.4]], 40).translate(0, FY + 70, 0)]), green, A);
  add(weld([pipe([[0, FY + 81, 0], [0, FY + 100, 0], [0, FY + 112, -4], [0, FY + 124, -16], [0, FY + 140, -40]], 3.1, 40, 14), ringY(11.95, 0.55, FY + 36), ringY(11.95, 0.55, FY + 65), ...studs(16, 12.1, FY + 36, 0.5), ...studs(16, 12.1, FY + 65, 0.5, 0.2), archFrame(8.4, 11, 1.2, 1.1).translate(0, FY + 43.6, 11.2),
    ...[-4, -2, 0, 2, 4].map(x => rod(0.32, [x, FY + 4.1, 15.7], [x, FY + 10.6, 15.7])), rod(0.32, [-5.6, FY + 10.6, 15.7], [5.6, FY + 10.6, 15.7]), rod(0.24, [-17.5, FY + 32.7, 12.5], [-8.6, FY + 33.3, 14.4]), rod(0.24, [-17.5, FY + 32.7, 13.3], [-8.6, FY + 33.3, 14.0])]), M.iron, A);
  add(weld([ringY(3.6, 0.7, FY + 82.6), ringY(3.5, 0.5, FY + 100)]), M.brass, A); add(weld([archPlate(13, 14).translate(0, FY + 4, 15.02), archPlate(8.4, 11).translate(0, FY + 43.6, 11.5)]), soot, A);
  add(new THREE.CircleGeometry(5.9, 24, 0, PI).scale(1, 0.5, 1).translate(0, FY + 4.2, 15.3), coal, A);
  add(weld([-14.6, 14.6].map((x, i) => lathe([[0, 0], [1.5, 0], [2.2, 2.8], [1.85, 2.8], [1.3, 0.5], [0, 0.5]], 20).translate(x, FY + 32.4, 7 - i * 3))), clay, A); for (const [i, x] of [-14.6, 14.6].entries()) add(new THREE.CircleGeometry(1.7, 16).rotateX(-PI / 2).translate(x, FY + 34.6, 7 - i * 3), coal, A);
  const fA = blaze(4.4, 10.5, 2.3); fA.g.position.set(0, FY + 4.6, 16); A.add(fA.g); const glowA = halo('#ff7a22', 64, A, 0, FY + 11, 17.2);
  const eggK = liquid(EGG[0], 0.7); add(lathe([...curve([[0.01, -2.85], [1.5, -2.65], [2.7, -1.5], [2.95, 0], [2.75, 1.0]], 14), [0, 1.0]], 28).translate(0, FY + 47.3, 13.4), eggK, A); const eggGlow = halo(EGG[0], 26, A, 0, FY + 47.6, 15);
  add(lathe(curve([[0.02, -3.1], [1.6, -2.9], [2.9, -1.6], [3.2, 0], [2.9, 1.5], [1.7, 2.8], [0.95, 3.5], [0.85, 5.6], [1.15, 5.9]], 26), 28).translate(0, FY + 47.3, 13.4), glass, A).renderOrder = 7;

  // ---------------------------------------------------------------- the still: a copper pot on its hearth, the swan's neck, the worm, the glass that takes what drips
  add(weld([lathe([[0, 0], [15.5, 0], [15.5, 15], [0, 15]], 44).translate(0, FY, 0)]), brick, B); add(weld([lathe([[14, 15], [16.5, 15], [16.5, 17], [14, 17]], 44).translate(0, FY, 0), archFrame(9, 8.5, 1.9, 1.4).translate(0, FY + 2.4, 15.0)]), stone, B);
  add(weld([lathe([[0, 15.5], ...curve([[10, 15.5], [14.6, 18], [17, 23], [17.2, 28.5], [15, 34], [10.5, 38], [7.4, 40], [7, 41.6]], 28), [0, 41.6]], 56).translate(0, FY, 0), lathe([[0, 41.4], ...curve([[7.2, 41.4], [8.4, 43], [10.4, 47], [10, 51.5], [7.4, 55], [4, 57], [2.6, 58.8]], 22), [0, 58.8]], 48).translate(0, FY, 0),
    pipe([[0, FY + 57.5, 0], [0, FY + 64, 0], [-4, FY + 68.5, 4], [-11, FY + 68, 12], [-16, FY + 61, 19], [-17, FY + 49, 21]], 1.9, 48, 14), pipe(Array.from({ length: 73 }, (_, i) => { const a = i / 72 * 6 * TAU; return [-17 + Math.cos(a) * 3.4, FY + 48.5 - i / 72 * 23, 21 + Math.sin(a) * 3.4]; }), 0.72, 260, 8), rod(0.6, [-17, FY + 26.4, 21], [-17, FY + 22.4, 21])]), cu, B);
  add(weld([ringY(17.35, 0.5, FY + 25.8), ringY(7.5, 0.6, FY + 40.6), ringY(2.4, 0.6, FY + 58.2), ...studs(22, 17.45, FY + 25.8, 0.42), hoop(3.5, 2.5, 0.9).translate(0, FY + 31, 16.25)]), M.brass, B);
  add(weld([archPlate(9, 8.5).translate(0, FY + 2.4, 15.56)]), soot, B); add(new THREE.CircleGeometry(4, 20, 0, PI).scale(1, 0.5, 1).translate(0, FY + 2.6, 15.8), coal, B);
  const sight = liquid('#ffb43c', 1.6); add(new THREE.CircleGeometry(2.5, 24).translate(0, FY + 31, 16.6), sight, B);
  add(weld([...[0, 1, 2].map(i => { const a = i / 3 * TAU + 0.5; return rod(0.3, [-17 + Math.cos(a) * 4.7, FY, 21 + Math.sin(a) * 4.7], [-17 + Math.cos(a) * 4.7, FY + 50, 21 + Math.sin(a) * 4.7]); }), ringY(4.7, 0.3, FY + 49.6).translate(-17, 0, 21), ringY(4.7, 0.3, FY + 25.4).translate(-17, 0, 21), ringY(4.5, 0.36, FY + 7.8).translate(-17, 0, 21)]), M.iron, B);
  const take = liquid(pal.c, 1.2); add(lathe([...curve([[0.01, -5.95], [3.2, -5.3], [5.45, -2.9], [6.05, 0], [5.9, 1.2]], 16), [0, 1.2]], 32).translate(-17, FY + 13, 21), take, B); const takeGlow = halo(pal.c, 34, B, -17, FY + 13, 24);
  add(lathe(curve([[0.02, -6.3], [3.4, -5.6], [5.8, -3], [6.4, 0], [5.9, 2.8], [3.8, 5.3], [1.9, 6.6], [1.6, 9.4], [2.1, 9.9]], 28), 32).translate(-17, FY + 13, 21), glass, B).renderOrder = 7;
  const fB = blaze(3, 6.4, 5.1); fB.g.position.set(0, FY + 2.8, 16.4); B.add(fB.g); const glowB = halo('#ff7a22', 46, B, 0, FY + 8, 17.6);
  A.updateMatrixWorld(true); B.updateMatrixWorld(true); const at = (g, x, y, z) => g.localToWorld(V3(x, y, z)), mouthA = at(A, 0, FY + 9, 16), mouthB = at(B, 0, FY + 6, 16.4), vent = at(B, 0, FY + 59, 0), drip = at(B, -17, FY + 22, 21), cup = at(B, -17, FY + 23, 21), eggAt = at(A, 0, FY + 47.5, 14);

  // ---------------------------------------------------------------- the seven metals: a stack of aludels on either side of the machine
  const bulbY = i => FY + 16.5 + i * 10.4, juice = METALS.map((_, i) => liquid(hue[i], 0.8 + i * 0.12)), bulbGlow = [[], []];
  const stacks = [-1, 1].map((s, n) => {
    const g = group(root, s * 39, 0, -8), list = [];
    add(weld([lathe([[0, 0], [6.3, 0], [6.3, 2.2], [5.4, 3], [5.4, 6.5], [6, 7.2], [6, 8.6], [0, 8.6]], 32).translate(0, FY, 0)]), stone, g);
    add(weld([lathe([[0, 8.6], [3.4, 8.6], [4.3, 10.3], [4, 10.4], [3.2, 9.3], [0, 9.3]], 24).translate(0, FY, 0), ...[0, 1, 2].map(i => { const a = -PI / 2 + i / 3 * TAU; return rod(0.32, [Math.cos(a) * 5, FY + 8.6, Math.sin(a) * 5], [Math.cos(a) * 5, FY + 86.5, Math.sin(a) * 5]); }), ...Array.from({ length: 8 }, (_, i) => ringY(5, 0.26, bulbY(i) - 5.2, 32))]), M.iron, g);
    add(new THREE.CircleGeometry(3.1, 20).rotateX(-PI / 2).translate(0, FY + 9.8, 0), coal, g);
    for (let i = 0; i < 7; i++) { add(weld([lathe([[1.3, -0.8], [2.4, -0.8], [2.75, -0.45], [2.75, 0.45], [2.4, 0.8], [1.3, 0.8]], 28).translate(0, bulbY(i) - 5.2, 0)]), metal[i], g); add(lathe([...curve([[0.01, -4.5], [1.5, -4.45], [2.95, -3.05], [3.95, -0.8], [4.0, 0.5], [3.6, 1.9]], 14), [0, 1.9]], 28).translate(0, bulbY(i), 0), juice[i], g); list.push(lathe(curve([[1.45, -5.2], [1.7, -4.7], [3.2, -3.2], [4.25, -0.8], [4.3, 0.6], [3.6, 2.6], [2.3, 4.2], [1.5, 5.0], [1.45, 5.2]], 22), 28).translate(0, bulbY(i), 0)); bulbGlow[n].push(halo(hue[i], 24, g, 0, bulbY(i), 4.6)); }
    add(weld(list), glass, g).renderOrder = 7; const top = bulbY(6) + 5.2;
    add(weld([lathe([[0, 0], [2.5, 0], [4.2, 1.5], [4.6, 3.6], [3.8, 5.8], [2, 7.2], [0.9, 7.8], [0, 7.9]], 28).translate(0, top, 0), pipe([[s * 3.4, top + 4.4, 0], [s * 7.4, top + 3.8, 0.4], [s * 9.8, top - 0.6, 0.8], [s * 10.4, top - 6.5, 1]], 0.55, 24, 8)]), cu, g); add(new THREE.SphereGeometry(1, 16, 12).translate(0, top + 8.6, 0), M.brass, g);
    return { g, x: s * 39, s };
  });

  // ---------------------------------------------------------------- shelves of jars on the wall, chains and lanterns from the dark above
  const shapes = [[[0, 0], [2.2, 0], [2.6, 0.6], [2.6, 5.6], [2.0, 6.6], [1.5, 6.8], [1.5, 7.6], [1.9, 7.8], [1.9, 8.4], [0, 8.4]], [[0, 0], [2.0, 0], [3.2, 1.4], [3.4, 3.2], [2.6, 4.8], [1.8, 5.2], [2.0, 5.8], [0, 5.8]], [[0, 0], [1.7, 0], [2.1, 0.5], [2.1, 4.2], [1.2, 5.6], [0.7, 6.2], [0.7, 8.6], [1.0, 8.9], [0, 8.9]], [[0, 0], [1.2, 0], [1.6, 0.8], [1.5, 2.6], [0.7, 3.6], [0.55, 5.0], [0.8, 5.2], [0, 5.2]]];
  const wares = [[], [], [], []], glaze = ['#6a4428', '#3f2a1c', '#7a6840', '#2f5c50', '#8f7d5c', '#1e2c24', '#5a2c20'], spirit = [teal, amber, ember, white], planks = [], irons = [];
  for (const s of [-1, 1]) for (const [y, x0, x1] of [[12, 44, 62], [30, 44, s < 0 ? 90 : 128], [48.5, 44, s < 0 ? 90 : 128]]) {
    planks.push(block(x1 - x0 + 6, 1.5, 9.5, s * (x0 + x1) / 2, y - 0.75, -91)); for (let x = x0 + 3; x < x1; x += 20) irons.push(rod(0.4, [s * x, y - 1.5, -95.5], [s * x, y - 8, -95.5]), rod(0.4, [s * x, y - 7.6, -95.5], [s * x, y - 1.6, -88]));
    for (let x = x0; x < x1; x += 3.6 + rnd() * 3.4) { const k = rnd() < 0.13 ? 3 : (rnd() * 3) | 0, q = 0.8 + rnd() * 0.5; wares[k].push([s * x, y, -91.5 + (rnd() - 0.5) * 3.4, q, k === 3 ? spirit[(rnd() * 4) | 0].clone().multiplyScalar(0.2 + rnd() * 0.3) : new THREE.Color(glaze[(rnd() * glaze.length) | 0]).multiplyScalar(0.6 + rnd() * 0.7)]); if (k === 3) x -= 1.5; }
  }
  add(weld(planks), wood); add(weld(irons), M.iron); const pot = std({ color: 0xffffff, roughness: 0.55, metalness: 0.05, envMapIntensity: 0.8 }), vial = new THREE.MeshBasicMaterial({ color: 0xffffff }), m4 = new THREE.Matrix4(); made.push(pot, vial);
  wares.forEach((list, k) => { const q = new THREE.InstancedMesh(lathe(shapes[k], 16), k === 3 ? vial : pot, list.length); list.forEach(([x, y, z, size, c], i) => { q.setMatrixAt(i, m4.makeScale(size, size * (0.85 + (i % 3) * 0.12), size).setPosition(x, y, z)); q.setColorAt(i, c); }); q.frustumCulled = false; root.add(q); });
  const link = new THREE.TorusGeometry(0.95, 0.2, 5, 10).scale(1, 1.5, 1), lampK = [];
  const hung = [[-50, -34, 39, 1], [-104, -62, 27, 1], [-63, -70, 52, 0], [52, -30, 42, 1], [108, -58, 22, 1], [66, -74, 54, 0], [-122, -40, 44, 0], [124, -30, 50, 0]].map(([x, z, y1, lamp], i) => {
    const g = group(root, x, 82, z), n = Math.round((82 - y1) / 2.25), parts = []; for (let k = 0; k < n; k++) parts.push(link.clone().rotateY(k % 2 ? PI / 2 : 0).translate(0, -1.1 - k * 2.25, 0)); const end = -n * 2.25 - 0.6;
    if (lamp) { parts.push(lathe([[0, 0], [0.5, 0], [2.6, -1.9], [2.9, -1.9], [2.9, -2.3], [0, -2.3]], 16).translate(0, end, 0), lathe([[0, -7.6], [2.6, -7.6], [2.9, -7.9], [2.6, -8.4], [0, -8.4]], 16).translate(0, end, 0), ...[0, 1, 2, 3].map(j => rod(0.16, [Math.cos(j * PI / 2 + 0.6) * 2.5, end - 2.3, Math.sin(j * PI / 2 + 0.6) * 2.5], [Math.cos(j * PI / 2 + 0.6) * 2.5, end - 7.6, Math.sin(j * PI / 2 + 0.6) * 2.5]))); add(new THREE.SphereGeometry(1.15, 12, 10).scale(1, 1.5, 1).translate(0, end - 5.2, 0), coal, g); lampK.push(halo('#ff9a3c', 30, g, 0, end - 5, 1.5)); }
    else parts.push(pipe([[0, end, 0], [0, end - 2.4, 0], [1.4, end - 4, 0], [2.2, end - 2.6, 0]], 0.26, 12, 6));
    add(weld(parts), M.iron, g); return { g, i, lamp, x, y: 82 + end - 5, z, swing: 0 };
  });

  // ---------------------------------------------------------------- what happens
  const E = { lit: new Float32Array(7), ign: new Float32Array(7), on: new Array(7).fill(false) }, bolts = [], eggC = new THREE.Color(EGG[0]), eggTo = new THREE.Color();
  let flash = 0, wave = 9, boil = 0, roar = 0, door = 0, zap = 0, zapA = 0, zapSeed = 0, flick = 1, embers = 0, dust = 0, motes = 0, dripT = 1, sigh = 0, trail = 0, fresh = true, ringAt = null;
  const U = floor.material.uniforms, W = wall.material.uniforms;
  // where a thing that stands deeper in the room lies in the sheet of smoke, as the eye sees it
  const slab = (S, p, zs, to) => { const k = (S.eye.z - zs) / (S.eye.z - p.z); return to.set(S.eye.x + (p.x - S.eye.x) * k, S.eye.y + (p.y - S.eye.y) * k, zs); };
  const burst = (S, x, y, z, n, speed, c, o = {}) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, b = rnd() * PI, q = speed * (0.3 + rnd()); S.sparks.emit(x, y, z, Math.cos(a) * Math.sin(b) * q, Math.abs(Math.cos(b)) * q * 0.9 + speed * 0.2, Math.sin(a) * Math.sin(b) * q * 0.5, { life: 0.6 + rnd() * 1.5, c: rnd() < 0.3 ? white : c, w: 0.08 + rnd() * 0.1, k: 1, grav: 60, drag: 1, swirl: 20, ...o }); } };
  const api = {
    root, plinth: false, rig: false, shine: 1, stepAside: true,
    reflect: { sky: [[0, '#20110a'], [0.4, '#140a05'], [0.52, '#3a1c0a'], [0.6, '#150a05'], [1, '#040201']], boxes: [[26, 12, 0xffdcae, 3.0, 0, 24, 12, PI / 2, 0], [16, 30, 0xff7a24, 6, -30, -4, 8, 0, PI / 2.4, 0.35], [16, 30, 0xffa850, 3.4, 30, -4, 8, 0, -PI / 2.4, 0.35], [8, 18, 0x62d6c2, 2.4, 33, 16, 2, 0, -PI / 2.2, 0.4], [60, 3, 0xffb060, 2.6, 0, -9, 34, 0, PI, 0.1]] },
    fireK: 0.03, air: { air: 0.0011, fog: 0.011, fogC: new THREE.Color('#ff8a3c').multiplyScalar(0.45), airC: new THREE.Color(0.011, 0.0065, 0.0035), smokeA: new THREE.Color('#8a7460'), smokeB: new THREE.Color('#ffb070'), smokeK: 0.05 }, law: { x: 300, y: 16, z: 0.4, w: 1.25 },
    cue(name, S, e) {
      const still = calm.matches;
      if (name === 'inject') { const a = e.dir > 0 ? PI : 0; for (let i = 0; i < 22; i++) S.sparks.emit(Math.cos(a) * 75.8 + (rnd() - 0.5) * 6, FY + 0.6, CZ - Math.sin(a) * 75.8 + (rnd() - 0.5) * 6, (rnd() - 0.5) * 20, 30 + rnd() * 60, e.dir * (20 + rnd() * 40), { life: 0.7 + rnd() * 0.9, c: e.dir > 0 ? silver : gold, w: 0.08 + rnd() * 0.08, k: 1, grav: 50, drag: 1, swirl: 14 }); }
      else if (name === 'ringOut') sigh = 1;
      else if (name === 'smash') {
        const big = e.big || e.auto, ring = ringAt, k = big ? 0.45 : 1; zapA = ring ? Math.atan2(e.y - ring.y, e.x - ring.x) : -PI / 2; zap = Math.max(zap, k); zapSeed = rnd() * 40; flash = Math.max(flash, still ? 0.3 * k : k); wave = 0; boil = Math.max(boil, k);
        S.shake(big ? 0.25 : 0.85, big ? 0.3 : 0.55); for (const q of hung) q.swing = Math.max(q.swing, k);
        // lightning leaps from the signs in the floor to the flanks of the machine, and the circle throws up gold
        if (!still) for (const s of [-1, 1]) for (let j = 0; j < (big ? 1 : 2); j++) { const nd = nodes[s < 0 ? (j ? 2 : 0) : (j ? 3 : 1)]; bolts.push({ a: V3(nd.x, FY + 0.4, nd.y), b: S.stood(s * 26.5, (ring?.y ?? 3) - 6 + j * 14, 6, V3()), life: 0.46 + rnd() * 0.14, seed: rnd() * 90 }); }
        for (let i = 0; i < (big ? 26 : 90); i++) { const a = rnd() * TAU, r0 = i % 3 ? 76 : 59; S.sparks.emit(Math.cos(a) * r0, FY + 0.6, CZ - Math.sin(a) * r0, Math.cos(a) * 14, 50 + rnd() * 110, -Math.sin(a) * 14, { life: 0.8 + rnd() * 1.6, c: rnd() < 0.7 ? gold : white, w: 0.08 + rnd() * 0.1, k: 1, grav: 70, drag: 0.9, swirl: 30 }); }
        burst(S, vent.x, vent.y, vent.z, big ? 8 : 26, 46, amber); burst(S, mouthA.x, mouthA.y, mouthA.z, big ? 8 : 30, 60, fire); burst(S, cup.x, cup.y - 9, cup.z, big ? 4 : 14, 30, teal);
      }
      else if (name === 'lamps') { if (e.won) flash = Math.max(flash, still ? 0.3 : 1); }
      else if (name === 'win') { roar = Math.max(roar, 0.6); wave = 0; S.shake(1, 0.9); }
      else if (name === 'round') { wave = 0; flash = Math.max(flash, still ? 0.25 : 0.8); boil = 1; S.shake(0.9, 0.8); for (let i = 0; i < 150; i++) { const a = rnd() * TAU, r0 = [78, 59, 30][i % 3]; S.sparks.emit(Math.cos(a) * r0, FY + 0.6, CZ - Math.sin(a) * r0, (rnd() - 0.5) * 30, 80 + rnd() * 170, (rnd() - 0.5) * 30, { life: 1.2 + rnd() * 1.8, c: rnd() < 0.75 ? gold : white, w: 0.1 + rnd() * 0.12, k: 1, grav: 75, drag: 0.8, swirl: 36 }); } }
      else if (name === 'door') door = e.open ? 1 : 0;
      else if (name === 'over') { door = 0; flash = Math.max(flash, still ? 0.2 : 0.6); wave = 0; sigh = 1; for (const s of stacks) for (let i = 0; i < 7; i++) burst(S, s.x, bulbY(i), -6, 9, 30, hue[i]); }
    },
    lights(S) {
      const { t, win } = S, beat = 0.6 + 0.4 * Math.sin(t * 5.2), F = flick * (1 + roar * 0.8 + boil * 0.4);
      S.lamps([tint.copy(fire).lerp(gold, win * 0.6), tint2.copy(amber).lerp(ember, 0.35 + 0.3 * Math.sin(t * 0.4)), white], [300 * F + flash * 700 + win * 520 * beat, 250 + 90 * F + flash * 600 + win * 520 * (1.6 - beat), 430 + flash * 420 + win * 160]); this.shine = 1 + 0.25 * flash + 0.2 * win;
      // the moon through the window; the fire of the athanor across the floor; at the Great Work the sun comes up behind the machine
      S.beam(WIN[0] + 2, WIN[1] + 17, -96, 0.8, -0.36, 0.48, moon, 0.42 * (1 - 0.6 * win), 0.04, 6); v.subVectors(far.set(-8, FY + 2, 16), mouthA).normalize(); S.beam(mouthA.x, mouthA.y, mouthA.z, v.x, v.y, v.z, fire, 0.3 * F, 0.3, 4);
      if (win > 0.03) for (let i = 0; i < 6; i++) { const s = i < 3 ? -1 : 1, a = PI * (0.07 + 0.13 * (i % 3)) + Math.sin(t * 0.5 + i * 1.3) * 0.07; S.beam(s * 8, FY + 2, -60, s * Math.cos(a), Math.sin(a), 0.3, gold, win * (0.5 + 0.5 * beat * ((i + Math.floor(t * 1.3)) % 2 ? 1 : 0.4)), 0.045, 4, 0, 0); }
    },
    update(dt, S) {
      const { t, win } = S, P = S.power, n = S.big ? 7 : Math.min(7, S.game?.lamps ?? 0), still = calm.matches; if (!ringAt && S.game) ringAt = S.game.layout.decor.find(d => d.type === 'ring') ?? null;
      flash = Math.max(0, flash - dt * 1.8); wave = Math.min(9, wave + dt * 0.85); boil = Math.max(0, boil - dt * 0.5); zap = Math.max(0, zap - dt * 1.9); sigh = Math.max(0, sigh - dt * 0.8); roar += ((S.big ? 0.65 + 0.35 * door : 0) - roar) * Math.min(1, dt * 1.6); flick = 0.72 + 0.56 * noise3(t * 3.3, 1.7, 2);
      const F = flick * (1 + roar * 0.9 + boil * 0.5), F2 = (0.7 + 0.5 * noise3(t * 2.9, 5, 1)) * (1 + roar * 0.6 + boil * 0.8);
      // the vessels of the metals fill with light from the bottom up
      for (let i = 0; i < 7; i++) { const on = i < n; if (on && !E.on[i] && !fresh) { E.ign[i] = 1; for (const s of stacks) { burst(S, s.x, bulbY(i), -5, 22, 34, hue[i]); slab(S, v.set(s.x, bulbY(i), -8), -26, w); S.smoke.puff(w.x, w.y, 4, { smoke: 3, vy: 120 }); } } E.on[i] = on; E.lit[i] += ((on ? 1 : 0) - E.lit[i]) * Math.min(1, dt * (on ? 3.5 : 1.2)); E.ign[i] = Math.max(0, E.ign[i] - dt * 1.4);
        const k = E.lit[i] * (0.54 + 0.09 * Math.sin(t * 2.1 + i * 1.7) + win * 0.2 * (0.6 + 0.4 * Math.sin(t * 5.2 - i * 0.9))) + E.ign[i] * 0.9 + flash * 0.1; juice[i].uniforms.k.value = 0.025 + k; juice[i].uniforms.c.value.copy(hue[i]).lerp(aurum, 0.8 * win); for (const g of bulbGlow) g[i].c.value.copy(juice[i].uniforms.c.value); juice[i].uniforms.sp.value = (0.8 + i * 0.12) * (0.4 + 1.6 * E.lit[i] + 3 * boil + 2 * win); metal[i].emissiveIntensity = 0.12 * E.lit[i] + 0.5 * E.ign[i]; for (const g of bulbGlow) g[i].k.value = P * (0.2 * E.lit[i] + 0.5 * E.ign[i]); } fresh = false;
      for (const m of liquids) m.uniforms.t.value = t % 600; glass.uniforms.k.value = P * (1 + 0.6 * flash);
      // the egg in the athanor goes through its colours as the work goes on
      eggC.lerp(eggTo.set(EGG[n]), Math.min(1, dt * 1.5)); eggK.uniforms.c.value.copy(eggC); eggK.uniforms.k.value = 0.5 + 0.12 * n + 0.2 * Math.sin(t * 1.3) + boil * 0.6 + win * 0.5; eggK.uniforms.sp.value = 0.5 + n * 0.25 + boil * 3; eggGlow.c.value.copy(eggC); eggGlow.k.value = P * (0.16 + 0.03 * n + 0.25 * boil + 0.2 * win);
      take.uniforms.k.value = 0.6 + 0.12 * Math.sin(t * 1.7) + boil * 0.9 + win * 0.4; take.uniforms.sp.value = 1 + boil * 5 + win * 2; takeGlow.k.value = P * (0.2 + 0.3 * boil + 0.15 * win); sight.uniforms.k.value = 0.6 + 0.3 * F2 + boil; sight.uniforms.sp.value = 1.6 + boil * 5 + win * 3;
      // the fires
      fA.set(dt, (0.8 + 0.2 * roar) * P, (0.7 + 0.3 * flick) * Math.min(2.6, 0.8 + 0.25 * F + 1.1 * roar), 0.08 * Math.sin(t * 0.7), 0.9 + 0.3 * F + 0.5 * roar); fB.set(dt, 0.7 * P, 0.7 + 0.3 * F2, 0.1 * Math.sin(t * 0.9 + 2), 1 + 0.3 * F2); glowA.k.value = P * (0.3 * F + 0.25 * roar); glowB.k.value = P * 0.2 * F2; coal.color.setRGB(1, 0.42, 0.11).multiplyScalar(0.7 + 0.5 * F); lampK.forEach((u, i) => { u.k.value = P * (0.2 + 0.07 * noise3(t * 4, i * 3.1, 2) + 0.1 * win); });
      slab(S, mouthA, -14, v); S.smoke.puff(v.x, v.y + 2, 4.6 + 2 * roar, { vy: 300 * F + 500 * roar, vx: 40 + Math.sin(t * 2.7) * 40, heat: 3.2 * Math.min(1.6, F) + 5 * roar, wide: 1.1, smoke: 0.25 + 0.4 * roar }); slab(S, mouthB, -14, v); S.smoke.puff(v.x, v.y, 3.2, { vy: 220 * F2, vx: -30, heat: 2 * Math.min(1.5, F2), smoke: 0.15 });
      // the still breathes; when two meet it boils over, and so does the glass under its worm
      slab(S, vent, -26, v); S.smoke.puff(v.x, v.y + 2, 3.2, { vy: 90 + 520 * boil + 260 * win, vx: -20, smoke: 0.5 + 16 * boil + 4 * win + 5 * sigh }); if (boil > 0.05 || win > 0.2) { slab(S, cup, -26, v); S.smoke.puff(v.x, v.y, 2.8, { vy: 240 * boil + 120 * win, smoke: 7 * boil + 2 * win, mix: 1 }); for (const s of stacks) { slab(S, w.set(s.x + s.s * 10.4, bulbY(6) - 2, -7), -26, v); S.smoke.puff(v.x, v.y, 2.2, { vy: -60, vx: s.s * 60, smoke: 5 * boil + 2 * win }); } }
      if ((dripT -= dt * (1 + boil * 6 + win * 3)) < 0) { dripT = 0.9 + rnd() * 0.6; S.sparks.emit(drip.x, drip.y, drip.z, 0, -4, 0, { life: 0.5, c: teal, w: 0.13, k: 1, grav: 60, drag: 0 }); }
      S.glow(mouthA.x, mouthA.y, mouthA.z + 3, fire, 1.1 * F); S.glow(mouthB.x, mouthB.y, mouthB.z + 3, fire, 0.6 * F2); S.glow(cup.x, cup.y - 10, cup.z + 2, teal, 0.22 + 0.5 * boil); S.glow(eggAt.x, eggAt.y, eggAt.z + 2, eggC, 0.2 + 0.4 * boil + 0.3 * win);
      let top = -1; for (let i = 0; i < 7; i++) if (E.lit[i] > 0.3) top = i; if (top >= 0) for (const s of stacks) S.glow(s.x, bulbY(top), -4, hue[top], 0.22 * E.lit[top] + 0.5 * E.ign[top] + 0.3 * win); if (flash > 0.02 || win > 0.05) S.glow(0, FY + 10, 18, gold, 1.3 * flash + 0.5 * win);
      // sparks out of the fire, dust in the air, and gold that rains when the work is done
      for (embers += dt * (7 + 26 * (F - 1) + 30 * roar); embers > 1; embers--) S.sparks.emit(mouthA.x + (rnd() - 0.5) * 8, mouthA.y - 2, mouthA.z, 8 + rnd() * 16, 26 + rnd() * 50 * F, 4 + rnd() * 14, { life: 1.5 + rnd() * 2.4, c: rnd() < 0.6 ? fire : gold, w: 0.06 + rnd() * 0.07, k: 0.9, grav: -8, drag: 0.4, swirl: 40 });
      for (motes += dt * 2.2; motes > 1; motes--) S.sparks.emit(-104 + rnd() * 60, 6 + rnd() * 44, -84 + rnd() * 36, (rnd() - 0.5) * 3, -1.5 - rnd() * 2, (rnd() - 0.5) * 3, { life: 4 + rnd() * 3, c: moon, w: 0.05, k: 0.35, grav: 0, drag: 0.1, swirl: 6 });
      if (win > 0.2) for (dust += dt * 84 * win; dust > 1; dust--) S.sparks.emit((rnd() - 0.5) * 230, 58, -56 + rnd() * 74, (rnd() - 0.5) * 10, -20 - rnd() * 26, 0, { life: 3.4, c: rnd() < 0.8 ? gold : white, w: 0.1 + rnd() * 0.14, k: 0.9, grav: 5, drag: 0.15, swirl: 26 });
      // lightning, redrawn while it lasts
      for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; if ((b.life -= dt) <= 0) { bolts.splice(i, 1); continue; } const kick = Math.floor(t * 26), N = 9; v.copy(b.a); for (let j = 1; j <= N; j++) { const u = j / N, bend = Math.sin(u * PI) * 9; w.lerpVectors(b.a, b.b, u); if (j < N) { w.x += (noise3(u * 7 + b.seed, kick, 1) - 0.5) * bend; w.y += (noise3(u * 7 + b.seed, kick, 5) - 0.5) * bend + Math.sin(u * PI) * 6; w.z += (noise3(u * 7 + b.seed, kick, 9) - 0.5) * bend * 0.6; } S.laser(v, w, white, 1.5 * Math.min(1, b.life * 6), 0.16); S.laser(v, w, gold, 0.6 * Math.min(1, b.life * 6), 0.5); v.copy(w); } }
      // the chains
      for (const q of hung) { q.swing = Math.max(0, q.swing - dt * 0.35); q.g.rotation.z = Math.sin(t * (0.9 + q.i * 0.07) + q.i * 2.1) * (0.012 + 0.07 * q.swing); q.g.rotation.x = Math.cos(t * (0.8 + q.i * 0.05) + q.i) * (0.008 + 0.04 * q.swing); }
      // the balls in the ring, on the rim of the circle
      let live = 0; const sim = S.sim, R = ringAt; if (sim?.fly && R) for (let i = 0; i < sim.n && live < 4; i++) { const fl = sim.fly[i]; if (!fl) continue; const a = Math.atan2(sim.y[i] - R.y, sim.x[i] - R.x), on = Math.min(1, (Math.abs(fl) - 1) * 6 + 0.3); U.arc.value[live++].set(a, fl > 0 ? 1 : -1, on); if ((trail += dt * 26) > 1) { trail--; S.sparks.emit(Math.cos(a) * 75.8, FY + 0.6, CZ - Math.sin(a) * 75.8, 0, 10 + rnd() * 22, 0, { life: 0.5 + rnd() * 0.5, c: fl > 0 ? silver : gold, w: 0.07, k: 0.9, grav: 20, drag: 1, swirl: 10 }); } } for (; live < 4; live++) U.arc.value[live].z = 0;
      U.t.value = W.t.value = t % 600; U.k.value = W.k.value = P; U.win.value = W.win.value = win; U.flash.value = W.flash.value = flash; U.wave.value = wave; U.live.value = 0.24 + 0.05 * n + 0.05 * Math.sin(t * 0.8); U.zap.value.set(zapA, zap, zapSeed, 0); U.lit.value.set(E.lit); for (let i = 0; i < 7; i++) U.lit.value[i] = Math.min(1.6, E.lit[i] + E.ign[i] * 0.6); U.fl.value.set(F, F2); W.fl.value.set(F, F2);
    },
    dispose() { root.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); for (const k in M) M[k].dispose(); for (const m of made) { m.map?.dispose(); if (m.userData.cm && m.map) m.normalMap?.dispose(); m.dispose(); } floor.material.dispose(); wall.material.dispose(); },
  };
  return api;
}
