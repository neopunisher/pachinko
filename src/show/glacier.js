// WINTER MARSHAL: the hall of a general who commands the cold, cut into a glacier. Pillars of ice with light moving inside them, an empty
// throne far behind the machine, banners frozen stiff, spears standing in ranks without their soldiers, snow, an aurora overhead. Behind
// the cabinet stands a great crystal that grows with the one on the board, and frost creeps over the floor with it. When the crystal
// reaches the line the hall holds its breath (the snow hangs still in the air, the light drains to white), and then the crystal bursts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, V3 } from './works.js';

const FLOOR = -54, CZ = -42, TALL = 114; // the floor · how far behind the board the great crystal stands · how high it is when it reaches the line
const ROWS = [-8, -58, -108, -158, -208], PILLARS = ROWS.flatMap(z => [-1, 1].map(k => [k * 70, z])), R0 = 9; // two rows of pillars · the radius of one
const SPIRES = 30, BUDS = 240, BITS = 560, SEEN = 16, FLAKES = 1700; // spires of the great crystal · a small crystal for every frozen ball · pieces it bursts into · spires the floor mirrors · snow
const still = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

// What every surface of the hall knows: noise, and the night round it by direction (cliffs of ice, stars, the aurora). The floor and every
// facet of ice mirror the same sky. t is the time of the hall, which stands still while it holds its breath
const LIB = `
  uniform float t, k, hush, aur;
  float h1( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float n1( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h1( i ), h1( i + vec2( 1, 0 ) ), f.x ), mix( h1( i + vec2( 0, 1 ) ), h1( i + 1.0 ), f.x ), f.y ); }
  float h3( vec3 p ) { return fract( sin( dot( p, vec3( 127.1, 311.7, 74.7 ) ) ) * 43758.5453 ); }
  float n3( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( h3( i ), h3( i + vec3( 1, 0, 0 ) ), f.x ), mix( h3( i + vec3( 0, 1, 0 ) ), h3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( h3( i + vec3( 0, 0, 1 ) ), h3( i + vec3( 1, 0, 1 ) ), f.x ), mix( h3( i + vec3( 0, 1, 1 ) ), h3( i + 1.0 ), f.x ), f.y ), f.z ); }
  // three curtains: green at the foot, blue above, and a thin crimson hem
  vec3 aurora( float az, float el ) { vec3 c = vec3( 0.0 );
    for ( int j = 0; j < 3; j ++ ) { float f = float( j ), e = 0.185 + 0.085 * f + 0.045 * sin( az * ( 2.3 + f ) + t * ( 0.13 + 0.04 * f ) + f * 2.1 ) + 0.02 * sin( az * 8.0 - t * 0.21 + f * 4.0 ), s = el - e;
      float rays = 0.28 + 0.72 * n1( vec2( az * ( 30.0 + 11.0 * f ) + t * 0.07 * ( f - 1.0 ), f * 7.3 + t * 0.05 ) ), sheet = smoothstep( -0.012, 0.005, s ) * exp( - max( s, 0.0 ) / ( 0.085 + 0.04 * f ) ) * rays;
      c += ( mix( vec3( 0.07, 0.95, 0.56 ), vec3( 0.20, 0.25, 1.0 ), smoothstep( 0.0, 0.2, s ) ) * sheet + vec3( 1.0, 0.13, 0.30 ) * exp( - s * s / 0.0004 ) * rays * 0.22 ) * ( 0.85 - 0.22 * f ); }
    return c; }
  vec3 sky( vec3 d ) {
    float az = atan( d.x, - d.z ), el = d.y / ( length( d.xz ) + 1e-3 ); if ( el < 0.0 ) return vec3( 0.005, 0.014, 0.030 );
    float wall = 0.07 + 0.16 * smoothstep( 0.1, 1.0, abs( az ) ) + 0.05 * ( n1( vec2( az * 9.0, 3.0 ) ) - 0.5 ) + 0.024 * n1( vec2( az * 37.0, 8.0 ) );
    vec3 c = mix( vec3( 0.012, 0.034, 0.075 ), vec3( 0.002, 0.005, 0.016 ), smoothstep( 0.0, 0.6, el ) ) + aurora( az, el ) * aur;
    vec2 g = vec2( az, el ) * 230.0; float s = h1( floor( g ) ); c += vec3( 0.8, 0.9, 1.0 ) * step( 0.992, s ) * smoothstep( 0.45, 0.1, length( fract( g ) - 0.5 ) ) * ( 0.55 + 0.45 * sin( t * 2.0 + s * 90.0 ) );
    if ( el < wall ) { // the glacier the hall is cut into: blocks of ice, and an edge that catches the light of the sky
      vec2 q = vec2( az * 24.0 + el * 9.0 * sin( az * 5.0 ), el * 36.0 ); float cell = h1( floor( vec2( q.x + floor( q.y ) * 0.37, q.y ) ) ), streak = n1( vec2( az * 150.0, el * 6.0 ) );
      vec3 ice = vec3( 0.010, 0.032, 0.062 ) * ( 0.4 + 1.1 * cell ) + vec3( 0.03, 0.09, 0.13 ) * streak * streak * smoothstep( 0.0, 0.12, el );
      ice += vec3( 0.13, 0.36, 0.44 ) * exp( - ( wall - el ) / 0.011 ) * ( 0.35 + 0.65 * aur ); c = mix( ice, c, smoothstep( 0.004, 0.0, wall - el ) ); }
    return c; }
  // cracks: ice breaks along planes, so these are straight lines in three directions, each broken off somewhere
  float crk( vec3 q, vec3 d, float f, float s ) { float u = dot( q, d ) * f + ( n3( q * 0.07 + s ) - 0.5 ) * 0.9; return smoothstep( 0.026 + fwidth( u ), 0.0, abs( fract( u ) - 0.5 ) ) * step( 0.5, n3( q * 0.045 + s * 3.0 + floor( u ) * 0.37 ) ); }
  float fracture( vec3 q, float s ) { return crk( q, vec3( 0.62, 0.48, 0.62 ), 0.07, s * 9.0 ) + crk( q, vec3( -0.7, 0.55, 0.45 ), 0.085, s * 5.0 + 2.0 ) + 0.7 * crk( q, vec3( 0.2, -0.3, 0.93 ), 0.11, 7.0 ); }
  vec3 drained( vec3 c ) { return mix( c, vec3( dot( c, vec3( 0.34 ) ) ) * 1.5 + 0.05, hush * 0.8 ); }`;
const VERT = `attribute vec3 aux; varying vec3 wp; varying vec3 ax; varying vec2 uw;
  void main() { vec4 a = vec4( position, 1.0 );
  #ifdef USE_INSTANCING
    a = instanceMatrix * a;
  #endif
    a = modelMatrix * a; wp = a.xyz; ax = aux; uw = uv; gl_Position = projectionMatrix * viewMatrix * a; }`;
// Ice: every facet is flat (its normal comes from the surface itself), mirrors the sky, and has light inside that moves upward in slow bands.
// aux: its own seed · a glint (0 to 1) · what it is (0 ice, 1 dark steel under frost, 2 the one crimson thing)
const ICE = `uniform float flare, crack, glow; uniform vec3 tint, red; varying vec3 wp; varying vec3 ax;
  void main() {
    vec3 n = normalize( cross( dFdx( wp ), dFdy( wp ) ) ), v = normalize( cameraPosition - wp ); if ( dot( n, v ) < 0.0 ) n = - n;
    float nv = max( dot( n, v ), 0.0 ), f = pow( 1.0 - nv, 3.0 ), key = max( dot( n, normalize( vec3( -0.3, 0.75, 0.6 ) ) ), 0.0 ), h = wp.y + 54.0, seed = ax.x, steel = step( 0.5, ax.z ) * step( ax.z, 1.5 ), heart = step( 1.5, ax.z );
    float vein = n3( wp * 0.12 + seed * 17.0 - vec3( 0.0, t * 0.22, 0.0 ) ), band = pow( 0.5 + 0.5 * sin( h * 0.055 - t * 0.7 + seed * 6.2832 ), 6.0 ), inner = ( 0.08 + 1.3 * vein * vein * vein + 0.9 * band ) * ( 0.3 + 0.7 * nv ) * glow * ( 1.0 - steel );
    float cr = crack > 0.002 ? fracture( wp, seed ) * crack * ( 1.0 - steel ) : 0.0, milk = n3( wp * vec3( 0.33, 0.05, 0.33 ) + seed * 3.0 ), strata = n1( vec2( h * 0.16 + seed * 31.0, seed * 7.0 ) );
    vec3 through = sky( normalize( vec3( n.x * 0.6 - v.x, abs( n.y * 0.4 - v.y ) + 0.2 + 0.3 * vein, n.z * 0.6 - v.z ) ) ); // the light of the sky that has come through it
    vec3 col = mix( vec3( 0.010, 0.034, 0.072 ) * ( 0.45 + 1.1 * milk ) * ( 0.7 + 0.6 * strata ), vec3( 0.012, 0.016, 0.026 ), steel ) * ( 0.45 + 1.3 * key ) + vec3( 0.40, 0.68, 0.95 ) * ( 0.06 * key * key + 0.40 * f ) * ( 1.0 - 0.5 * steel ) + sky( reflect( - v, n ) ) * ( 0.12 + 0.88 * f ) + through * ( 0.25 + 0.5 * milk ) * nv * ( 1.0 - steel )
      + mix( tint, red, heart ) * inner * ( 1.0 + 3.0 * heart ) + vec3( 0.85, 0.95, 1.0 ) * ( cr * 2.4 + pow( max( dot( reflect( - v, n ), normalize( vec3( -0.3, 0.75, 0.6 ) ) ), 0.0 ), 42.0 ) * ( 1.0 - 0.6 * steel ) + flare * ( 0.12 + 0.6 * band + 0.5 * f ) * ( 1.0 - steel ) + ax.y * ( 0.5 + 1.5 * f + 0.8 * key ) );
    col = mix( col, vec3( 0.010, 0.030, 0.058 ), smoothstep( 150.0, 470.0, distance( cameraPosition, wp ) ) * 0.72 ); gl_FragColor = vec4( drained( col ), k ); }`;
// The floor: polished ice. It mirrors the sky, the pillars and the great crystal; frost grows over it from under the crystal, in ferns
const GROUND = `uniform float fr, fa, wave, flare, crack; uniform vec3 pil[ ${PILLARS.length} ]; uniform vec4 seg[ ${SEEN} ]; uniform vec3 tint; varying vec3 wp;
  void main() {
    vec3 p = wp, v = normalize( p - cameraPosition ); float far = length( p.xz - cameraPosition.xz );
    vec2 jig = vec2( n1( p.xz * 0.21 ), n1( p.xz * 0.21 + 31.0 ) ) - 0.5; vec3 r = normalize( vec3( v.x + jig.x * 0.035, - v.y, v.z + jig.y * 0.035 ) ); float fres = 0.07 + 0.93 * pow( 1.0 - max( r.y, 0.0 ), 4.0 );
    vec3 refl = sky( r );
    for ( int i = 0; i < ${PILLARS.length}; i ++ ) { vec2 o = p.xz - pil[ i ].xy; float s = - dot( o, r.xz ) / dot( r.xz, r.xz ); if ( s > 0.0 ) { float d = length( o + r.xz * s ), R = pil[ i ].z, h = r.y * s, m = smoothstep( R, R * 0.74, d ) * smoothstep( 200.0, 70.0, h );
        if ( m > 0.0 ) { float band = pow( 0.5 + 0.5 * sin( h * 0.055 - t * 0.7 + float( i ) * 2.4 ), 6.0 ); refl = mix( refl, vec3( 0.02, 0.07, 0.13 ) * ( 0.7 + 1.7 * smoothstep( 0.3, 1.0, d / R ) ) + tint * ( 0.10 + 0.5 * band ) + vec3( 0.9, 0.97, 1.0 ) * ( flare * 0.5 + crack * 0.8 ), m ); } } }
    if ( p.z > ${CZ}.0 && r.z < -0.001 ) { float s = ( ${CZ}.0 - p.z ) / r.z, m = 0.0; vec2 q = p.xy + r.xy * s;
      for ( int i = 0; i < ${SEEN}; i ++ ) { vec2 a = seg[ i ].xy, b = seg[ i ].zw - a; float l = dot( b, b ); if ( l < 9.0 ) continue; float u = clamp( dot( q - a, b ) / l, 0.0, 1.0 ), w = 5.5 * ( 1.0 - 0.8 * u ); m = max( m, smoothstep( w, w * 0.4, length( q - a - b * u ) ) ); }
      refl = mix( refl, vec3( 0.08, 0.22, 0.34 ) + tint * 0.32 + flare * 0.4, m * 0.9 ); }
    // the ice itself: dark and deep, with old cracks in it
    float deep = n1( p.xz * 0.012 + 5.0 ), old = fracture( vec3( p.x, 0.0, p.z ) * 0.5, 0.3 ) * smoothstep( 330.0, 90.0, far );
    vec3 col = vec3( 0.005, 0.020, 0.046 ) * ( 0.6 + 0.9 * deep ) + vec3( 0.09, 0.24, 0.34 ) * old * ( 0.25 + 0.75 * deep ) * ( 0.55 + crack * 3.0 ) + refl * fres;
    // frost
    vec2 o = p.xz - vec2( 0.0, ${CZ}.0 ); o.y *= 1.2; float d = length( o ), ang = atan( o.x, o.y ), reach = fr * ( 0.7 + 0.3 * n1( vec2( ang * 3.0, 4.0 ) ) ), in_ = ( reach - d ) / 70.0, frost = 0.0;
    if ( in_ > 0.0 ) { vec2 pc = vec2( ang * 14.0, d * 0.085 ) + ( vec2( n1( p.xz * 0.05 ), n1( p.xz * 0.05 + 9.0 ) ) - 0.5 ) * 1.5; float body = smoothstep( 0.0, 1.0, in_ ), a = 1.0 - abs( 2.0 * n1( pc ) - 1.0 ), b = 1.0 - abs( 2.0 * n1( pc * 2.9 + 4.0 ) - 1.0 ), c = 1.0 - abs( 2.0 * n1( p.xz * 0.8 ) - 1.0 );
      frost = clamp( ( pow( a, 5.0 ) + 0.6 * pow( b, 6.0 ) + 0.3 * pow( c, 8.0 ) ) * ( 0.45 + 1.1 * body ) + body * body * 0.42 * ( 0.5 + 0.5 * n1( p.xz * 0.11 ) ), 0.0, 1.0 ) * smoothstep( 0.0, 0.08, in_ ) * fa; }
    float id = h1( floor( p.xz * 1.4 ) ); vec3 white = vec3( 0.20, 0.33, 0.44 ) * ( 0.8 + 0.3 * n1( p.xz * 0.4 ) ) + vec3( 0.7, 0.9, 1.0 ) * step( 0.985, id ) * ( 0.5 + 0.5 * sin( t * 3.0 + id * 70.0 ) ) * smoothstep( 240.0, 80.0, far ) + refl * fres * 0.2;
    col = mix( col, white, frost );
    col += vec3( 0.8, 0.95, 1.0 ) * ( exp( - pow( ( d - wave * 300.0 ) / 12.0, 2.0 ) ) * 2.6 + smoothstep( wave * 300.0, wave * 300.0 - 130.0, d ) * 0.22 ) * smoothstep( 1.3, 0.1, wave );
    vec2 e = abs( p.xz ) - vec2( 25.0, 24.0 ); col *= 0.3 + 0.7 * smoothstep( 0.0, 20.0, length( max( e, 0.0 ) ) ); // the cabinet stands on it
    for ( int i = 0; i < 2; i ++ ) { vec2 l = p.xz - vec2( i == 0 ? -76.0 : 76.0, -40.0 ); col += tint * 0.05 / ( 1.0 + dot( l, l ) / 500.0 ); }
    gl_FragColor = vec4( mix( drained( vec3( 0.005, 0.014, 0.030 ) ), drained( col ), smoothstep( 560.0, 230.0, length( p.xz + vec2( 0.0, 70.0 ) ) ) ), k ); }`;
// A banner, frozen stiff: a dark field, one crimson band, and the device of the hall on it: a frost star of six arms
const CLOTH = `uniform float flare; uniform vec3 red; varying vec3 wp; varying vec2 uw;
  float barb( vec2 s, float c, float l ) { vec2 d = vec2( 0.5, 0.866 ), e = s - vec2( c, 0.0 ); return length( e - d * clamp( dot( e, d ), 0.0, l ) ); }
  void main() {
    vec3 n = normalize( cross( dFdx( wp ), dFdy( wp ) ) ), v = normalize( cameraPosition - wp ); if ( dot( n, v ) < 0.0 ) n = - n; float f = pow( 1.0 - max( dot( n, v ), 0.0 ), 3.0 ), key = max( dot( n, normalize( vec3( -0.3, 0.6, 0.75 ) ) ), 0.0 ), x = abs( uw.x - 0.5 ) * 2.0;
    vec3 col = vec3( 0.012, 0.032, 0.080 ) * ( 0.75 + 0.5 * n1( uw * vec2( 40.0, 170.0 ) ) ); col = mix( col, red * ( 0.34 + 0.2 * n1( uw * vec2( 30.0, 210.0 ) ) ), smoothstep( 0.25, 0.22, x ) );
    col = mix( col, vec3( 0.34, 0.48, 0.62 ), smoothstep( 0.022, 0.012, abs( x - 0.34 ) ) * 0.8 ); col = mix( col, vec3( 0.20, 0.32, 0.46 ), smoothstep( 0.90, 0.93, x ) );
    vec2 q = ( uw - vec2( 0.5, 0.74 ) ) * vec2( 1.0, 4.6 ); float a = atan( q.y, q.x ) + 1.5708, sec = abs( mod( a + 0.5236, 1.0472 ) - 0.5236 ), rr = length( q ); vec2 s = vec2( cos( sec ), sin( sec ) ) * rr;
    float star = min( min( length( vec2( max( s.x - 0.33, 0.0 ), s.y ) ), min( barb( s, 0.13, 0.10 ), barb( s, 0.22, 0.07 ) ) ), abs( rr - 0.075 ) + 0.008 ); col = mix( col, vec3( 0.62, 0.76, 0.88 ), smoothstep( 0.026, 0.016, star ) );
    float ice = smoothstep( 0.5, 0.0, uw.y + 0.3 * ( n1( uw * vec2( 9.0, 30.0 ) ) - 0.5 ) ); col = mix( col, vec3( 0.24, 0.36, 0.48 ) * ( 0.8 + 0.3 * n1( uw * vec2( 24.0, 110.0 ) ) ), ice * 0.9 );
    col = col * ( 0.4 + 1.0 * key + flare * 0.5 ) + sky( reflect( - v, n ) ) * f * 0.3; col = mix( col, vec3( 0.010, 0.030, 0.058 ), smoothstep( 150.0, 470.0, distance( cameraPosition, wp ) ) * 0.72 ); gl_FragColor = vec4( drained( col ), k ); }`;
const SNOW = [`attribute vec4 seed; uniform float fall, size; uniform vec2 wind; varying float a;
  void main() { vec3 q = position; float sp = 0.6 + 0.8 * seed.x, dr = 0.6 + 0.8 * seed.y; q.y = ${FLOOR}.0 + mod( q.y - ${FLOOR}.0 - fall * sp, 170.0 );
    q.x = mod( q.x + wind.x * dr + sin( fall * 0.05 * sp + seed.z * 6.283 ) * 6.0 + 180.0, 360.0 ) - 180.0; q.z = mod( q.z + wind.y * dr + cos( fall * 0.04 * sp + seed.w * 6.283 ) * 5.0 + 240.0, 340.0 ) - 240.0;
    vec4 mv = viewMatrix * vec4( q, 1.0 ); gl_Position = projectionMatrix * mv; gl_PointSize = size * ( 0.5 + seed.z ) / max( 1.0, - mv.z );
    a = ( 0.3 + 0.7 * seed.w ) * smoothstep( ${FLOOR}.0, ${FLOOR + 7}.0, q.y ) * smoothstep( 4.0, 30.0, - mv.z ) * ( 1.0 - smoothstep( -30.0, 8.0, q.z ) * smoothstep( 44.0, 30.0, abs( q.x ) ) ); }`, // (none between the player and the board)
`uniform float k, hush, bright; varying float a; void main() { vec2 c = gl_PointCoord - 0.5; gl_FragColor = vec4( mix( vec3( 0.62, 0.80, 1.0 ), vec3( 1.0 ), hush ) * exp( - dot( c, c ) * 16.0 ) * a * ( bright + hush * 1.3 ) * k, 1.0 ); }`];

// ---------------------------------------------------------------- shapes
// every shape carries aux (see ICE) and nothing else: no normals are needed
const mark = (g, seed = 0, kind = 0, keepUv = false) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = seed; a[i * 3 + 2] = kind; } for (const key of Object.keys(g.attributes)) if (key !== 'position' && !(keepUv && key === 'uv')) g.deleteAttribute(key); g.setAttribute('aux', new THREE.BufferAttribute(a, 3)); return g; };
const prism = (r0, r1, h, n = 6, a = 0) => new THREE.CylinderGeometry(r1, r0, h, n, 1).rotateY(a).translate(0, h / 2, 0); // stands on y = 0
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
// a crystal: a six-sided shaft that ends in a point. It stands on y = 0, w wide, d deep, h high
const spire = (w, d, h, n = 6, tip = 0.26) => mergeGeometries([new THREE.CylinderGeometry(0.86, 1, 1 - tip, n, 1, true).translate(0, (1 - tip) / 2, 0), new THREE.ConeGeometry(0.86, tip, n, 1, true).translate(0, 1 - tip / 2, 0)]).scale(w / 2, h, d / 2);
const lean = (g, rx, rz, x = 0, y = 0, z = 0, ry = 0) => g.applyMatrix4(new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'ZXY')), V3(1, 1, 1)));

export default function build({ pal }) {
  const root = new THREE.Group(), rnd = (() => { let z = 2350; return () => (z = (z * 16807) % 2147483647) / 2147483647; })(), v = V3(), w = V3(), to = V3(), dir = V3(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), UP = V3(0, 1, 0);
  const ice = new THREE.Color(pal.a), pale = new THREE.Color(pal.b), white = new THREE.Color(1, 1, 1), deep = new THREE.Color('#3f6dff'), crimson = new THREE.Color('#b3123a'), airC = new THREE.Color(0.004, 0.010, 0.022), airW = new THREE.Color(0.11, 0.12, 0.13), fogC = new THREE.Color('#6fb4e6'), mixC = new THREE.Color();
  const U = { t: { value: 0 }, k: { value: 0 }, hush: { value: 0 }, aur: { value: 1 } }, glsl = (uniforms, fragment, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, ...uniforms }, vertexShader: VERT, fragmentShader: LIB + fragment, transparent: true, ...o });
  const add = (g, m, o = root) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; o.add(q); return q; }, group = (o = root) => { const g = new THREE.Group(); o.add(g); return g; };
  const hall = glsl({ flare: { value: 0 }, crack: { value: 0 }, glow: { value: 0.75 }, tint: { value: ice }, red: { value: crimson } }, ICE), gem = glsl({ flare: { value: 0 }, crack: { value: 0 }, glow: { value: 1.5 }, tint: { value: ice }, red: { value: crimson } }, ICE);
  const cloth = glsl({ flare: { value: 0 }, red: { value: crimson } }, CLOTH, { side: THREE.DoubleSide });
  // the night, far behind everything
  const night = add(new THREE.PlaneGeometry(1700, 900).translate(0, 90, -320), glsl({}, 'varying vec3 wp; void main() { gl_FragColor = vec4( drained( sky( normalize( wp - cameraPosition ) ) ), k ); }', { depthWrite: false })); night.renderOrder = -5;
  const GU = { fr: { value: 0 }, fa: { value: 1 }, wave: { value: 9 }, flare: { value: 0 }, crack: { value: 0 }, tint: { value: ice }, pil: { value: PILLARS.map(([x, z]) => V3(x, z, R0 * 0.94)) }, seg: { value: Array.from({ length: SEEN }, () => new THREE.Vector4()) } };
  const floor = add(new THREE.PlaneGeometry(900, 620).rotateX(-Math.PI / 2).translate(0, FLOOR, -100), glsl(GU, GROUND)); floor.renderOrder = -4;

  // the pillars: drums of ice with a joint between them, on a foot, and small crystals that have grown there. The seed of each is its place in the row: the floor mirrors the same light
  const column = i => { const s = [], seed = i * 2.4 / TAU; let y = 0, r = R0; s.push(prism(r + 5, r + 4, 3.2, 6, 0.52), prism(r + 3, r + 1.2, 6, 6).translate(0, 3.2, 0), prism(r + 1.7, r + 1.7, 1.6, 12).translate(0, 9.2, 0)); y = 10.8;
    for (const h of [30, 38, 44, 40, 52]) { const a = y * 0.011 + i * 0.4; s.push(prism(r, r - 0.4, h, 6, a).translate(0, y, 0), prism(r + 0.3, r + 0.3, 1.2, 6, a).translate(0, y + h, 0)); y += h + 1.2; r -= 0.4; }
    for (let j = 0; j < 5; j++) { const a = rnd() * TAU, h = 7 + rnd() * 13, t = 2.2 + rnd() * 2.6; s.push(lean(spire(t, t, h), Math.cos(a) * 0.5, Math.sin(a) * 0.5, -Math.sin(a) * (R0 + 2.5), 2.6, Math.cos(a) * (R0 + 2.5), rnd() * 3)); }
    return mergeGeometries(s.map(g => mark(g, seed))).translate(PILLARS[i][0], FLOOR, PILLARS[i][1]); };
  PILLARS.forEach((_, i) => add(column(i), hall)); // (one each, so the one in the way can step aside)

  // the banners: one on every pillar, on a rod, facing the hall
  const flag = (() => { const g = new THREE.PlaneGeometry(10.5, 48, 6, 16).translate(0, -24, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i); if (y < -40) y = -40 + (y + 40) * (0.25 + 0.75 * Math.abs(x) / 5.25) * 1.5; p.setXYZ(i, x, y, Math.sin(x * 0.75 + 0.5) * 0.55 * Math.min(1, -y / 12) + Math.sin(y * 0.21) * 0.25); } return mark(g, 0, 0, true); })();
  const rod = mergeGeometries([mark(new THREE.CylinderGeometry(0.42, 0.42, 14, 6).rotateZ(Math.PI / 2), 0.3, 1), mark(lean(spire(1.5, 1.5, 3.2), 0, -Math.PI / 2, 7, 0, 0), 0.3), mark(lean(spire(1.5, 1.5, 3.2), 0, Math.PI / 2, -7, 0, 0), 0.6), mark(box(1.1, 1.1, 5, 0, -0.55, -2.4), 0.3, 1)]);
  const banners = PILLARS.map(([x, z], i) => { const g = group(); g.position.set(x - Math.sign(x) * 2.5, 37, z + R0 + 3.6); add(rod, hall, g); const hang = group(g); add(flag, cloth, hang); return { hang, a: 0, v: 0, k: Math.sign(x), far: i >> 1 }; });

  // the throne, far behind the machine: steps, a seat, and a back of blades of ice as high as the pillars. Nobody sits on it. A sabre stands in the ice before it
  { const s = [], Z = -214; for (let i = 0; i < 5; i++) s.push(mark(box(136 - i * 15, 3.4, 78 - i * 10, 0, i * 3.4, Z - i * 5), 0.11 * i));
    s.push(mark(box(30, 11, 24, 0, 17, Z - 20), 0.7), mark(box(6.5, 22, 26, -18, 17, Z - 20), 0.2), mark(box(6.5, 22, 26, 18, 17, Z - 20), 0.5), mark(lean(spire(7, 7, 12), 0, 0, -18, 39, Z - 9), 0.3), mark(lean(spire(7, 7, 12), 0, 0, 18, 39, Z - 9), 0.8));
    for (let j = -3; j <= 3; j++) { const a = Math.abs(j), h = [168, 142, 114, 88][a]; s.push(mark(lean(spire(15 - a * 1.6, 6, h), 0, -j * 0.075, j * 10.5, 17, Z - 33 - a * 1.5), 0.13 + a * 0.21 + (j > 0 ? 0.5 : 0))); }
    s.push(mark(lean(box(1.5, 36, 0.5, 0, 0, 0), 0.05, 0.16, 0, 10.2, Z + 13), 0.4, 1), mark(lean(box(9, 1.1, 1.8, 0, 33, 0), 0.05, 0.16, 0, 10.2, Z + 13), 0.4, 1), mark(lean(new THREE.CylinderGeometry(0.8, 0.8, 7.5, 8).translate(0, 38.6, 0), 0.05, 0.16, 0, 10.2, Z + 13), 0.4, 2));
    add(mergeGeometries(s).translate(0, FLOOR, 0), hall); }

  // ranks of spears: a shaft of dark steel, a blade of ice. They stand in the aisle and behind the pillars, and nobody holds them
  const pike = mergeGeometries([mark(new THREE.CylinderGeometry(0.42, 0.52, 58, 6).translate(0, 29, 0), 0.2, 1), mark(prism(1.25, 1.25, 1.4, 6).translate(0, 57, 0), 0.2, 1), mark(new THREE.OctahedronGeometry(1).scale(1.7, 7, 0.55).translate(0, 65, 0), 0.6)]);
  const pikes = [-1, 1].map(() => { const q = new THREE.InstancedMesh(pike, hall, 40); q.frustumCulled = false; root.add(q); return q; }); { const n = [0, 0]; for (const x of [47, 55, 92, 101]) for (const k of [-1, 1]) for (let i = 0; i < 10; i++) pikes[(k + 1) / 2].setMatrixAt(n[(k + 1) / 2]++, m4.compose(v.set(k * (x + (rnd() - 0.5)), FLOOR, -70 - i * 14.5 - (x > 60 ? 6 : 0)), q4.setFromEuler(e3.set((rnd() - 0.5) * 0.05, rnd() * 3, -k * (0.03 + rnd() * 0.03))), w.setScalar(0.95 + rnd() * 0.12))); }

  // two clusters of crystal on the floor: the low lights of the hall shine out of them
  const lanterns = [-1, 1].map(k => { const s = []; for (let j = 0; j < 7; j++) { const a = j / 7 * TAU + rnd(), far = j ? 3 + rnd() * 4 : 0, h = j ? 6 + rnd() * 9 : 17, t = j ? 2.4 + rnd() * 2 : 4.6; s.push(mark(lean(spire(t, t, h), Math.cos(a) * 0.1 * far, Math.sin(a) * 0.1 * far, -Math.sin(a) * far, 0, Math.cos(a) * far, rnd() * 3), rnd())); } return add(mergeGeometries(s).translate(k * 76, FLOOR, -40), gem); });

  // the great crystal: spires that fan out from behind the cabinet and grow, and one small crystal for every ball that has frozen on the board
  const shard = spire(2, 2, 1), unit = n => { const g = mark(shard.clone()); g.deleteAttribute('aux'); const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aux', a); return g; };
  const crystal = new THREE.InstancedMesh(unit(SPIRES + BUDS), gem, SPIRES + BUDS), debris = new THREE.InstancedMesh(unit(BITS).translate(0, -0.5, 0), gem, BITS); for (const g of [crystal, debris]) { g.frustumCulled = false; g.count = 0; g.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(g); }
  const spires = Array.from({ length: SPIRES }, (_, i) => { const big = i % 3 !== 1, a = (i / (SPIRES - 1) * 2 - 1) * 1.36 + (rnd() - 0.5) * 0.12, tilt = (rnd() - 0.5) * 0.5; return { a, x: 26 * Math.sin(a) + (rnd() - 0.5) * 5, z: CZ + (rnd() - 0.5) * 14, L: (48 + 67 * Math.cos(a)) * (big ? 0.82 + rnd() * 0.22 : 0.42 + rnd() * 0.25), w: big ? 5.2 + rnd() * 3.4 : 2.6 + rnd() * 2, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, rnd() * TAU, -a, 'ZXY')), d: V3(Math.sin(a), Math.cos(a) * Math.cos(tilt), Math.cos(a) * Math.sin(tilt)), seed: rnd(), at: rnd() * 0.35, len: 0, flash: 0, big }; });
  spires.forEach(s => s.d.set(0, 1, 0).applyQuaternion(s.q)); const seen = spires.filter(s => s.big).sort((a, b) => Math.abs(b.a) - Math.abs(a.a)).slice(0, SEEN), sides = spires.filter(s => Math.abs(s.a) > 0.5);
  const buds = Array.from({ length: BUDS }, () => ({ x: NaN, y: NaN, age: 0, flash: 0, on: false, p: V3(), q: new THREE.Quaternion(), len: 0, w: 0, seed: rnd(), h: rnd(), g: rnd() })), bits = Array.from({ length: BITS }, () => ({ on: 0, p: V3(), v: V3(), w: V3(), s: V3(), q: new THREE.Quaternion(), seed: 0 }));
  const glints = Array.from({ length: 4 }, () => ({ p: V3(), life: 0 })); let nextGlint = 0;

  // the snow: every flake falls in a box round the hall, over and over. It is moved by two numbers (how far it has fallen, where the wind has carried it), so it can hang still
  const snowG = new THREE.BufferGeometry(); { const p = new Float32Array(FLAKES * 3), s = new Float32Array(FLAKES * 4); for (let i = 0; i < FLAKES; i++) { p.set([rnd() * 360 - 180, FLOOR + rnd() * 170, rnd() * 340 - 240], i * 3); s.set([rnd(), rnd(), rnd(), rnd()], i * 4); } snowG.setAttribute('position', new THREE.BufferAttribute(p, 3)); snowG.setAttribute('seed', new THREE.BufferAttribute(s, 4)); }
  const SU = { k: U.k, hush: U.hush, fall: { value: 0 }, size: { value: 600 }, wind: { value: new THREE.Vector2() }, bright: { value: 0.5 } }, snow = new THREE.Points(snowG, new THREE.ShaderMaterial({ uniforms: SU, vertexShader: SNOW[0], fragmentShader: SNOW[1], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); snow.frustumCulled = false; snow.renderOrder = 2; root.add(snow);

  let tt = 0, hush = 0, holding = 0, flare = 0, crack = 0, flash = 0, gust = 0, gustDir = 1, pulse = 0, born = 1, grow = 0, wave = 9, gone = false, goneT = 0, frost = 0, frostA = 1, blast = 0, breath = 0, side = 1;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), back = u => { const c = 1.9; u = clamp(u) - 1; return 1 + (c + 1) * u * u * u + c * u * u; }; // (a little too far, and back)
  // a glint on the great crystal at height k (0 to 1), on a side of it that the cabinet does not hide
  const glint = k => { const y = FLOOR + TALL * (0.12 + 0.88 * k) * 0.62; let best = null, low = 1e9; side = -side; for (const s of sides) { if (s.a * side < 0 || s.len < 12) continue; const u = clamp((y - FLOOR) / (s.len * s.d.y || 1), 0.45, 1), c = Math.abs(FLOOR + s.len * s.d.y * u - y) + rnd() * 14; if (Math.abs(s.x + s.d.x * s.len * u) > 40 && c < low) { low = c; best = s; best.u = u; } }
    if (!best) return null; best.flash = 1; const g = glints[nextGlint = (nextGlint + 1) % glints.length]; g.p.set(best.x, FLOOR, best.z).addScaledVector(best.d, best.len * best.u); g.p.z += 4; g.life = 1; return g.p; };
  // the crystal bursts: every spire breaks into pieces, every small crystal comes off, and they fall for `time` seconds
  const burst = (S, time) => { const soft = still.matches ? 0.3 : 1; let n = 0; gone = true; goneT = 0; flash = soft; crack = 1; flare = 1; wave = 0; blast = 0.5; S.shake(1.6, 1.2);
    const cast = (p, q, sx, sy, seed) => { if (n >= BITS) return; const b = bits[n++]; b.on = time + 0.3 + rnd() * 0.7; b.p.copy(p); b.q.copy(q); b.s.set(sx, sy, sx * 0.8); b.seed = seed; v.set(p.x, (p.y - FLOOR) * 0.6 - 16, 0).normalize(); const sp = soft * (30 + rnd() * 80) * (sx < 2.4 ? 1.5 : 1); b.v.set(v.x * sp + (rnd() - 0.5) * 40, soft * (55 + rnd() * 125) + v.y * sp * 0.5, soft * (rnd() - 0.3) * 60); b.w.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(soft * 11); };
    for (const s of spires) { const m = Math.ceil(s.len / 15); for (let j = 0; j < m; j++) { const u = (j + 0.5) / m, wd = s.w * (1 - 0.7 * u) * (0.55 + 0.45 * s.len / s.L); cast(v.set(s.x, FLOOR, s.z).addScaledVector(s.d, s.len * u).clone(), q4.copy(s.q).multiply(new THREE.Quaternion().setFromEuler(e3.set(rnd() - 0.5, rnd() * 3, rnd() - 0.5))), wd, s.len / m * 1.25, s.seed); } s.len = 0; }
    for (const b of buds) { if (b.on) cast(w.copy(b.p).addScaledVector(dir.set(0, 1, 0).applyQuaternion(b.q), b.len * 0.5), b.q, b.w, b.len, b.seed); b.on = false; b.x = NaN; }
    for (let i = 0; i < 150 * soft; i++) { const s = spires[(rnd() * SPIRES) | 0], l = s.L * (0.2 + 0.8 * grow) * rnd(); cast(w.set(s.x, FLOOR, s.z).addScaledVector(s.d, l), q4.setFromEuler(e3.set(rnd() * 6, rnd() * 6, rnd() * 6)), 0.7 + rnd() * 1.5, 2.5 + rnd() * 4, rnd()); } for (let i = n; i < BITS; i++) bits[i].on = 0; // (and splinters)
    for (let i = 0; i < 240 * soft; i++) { const s = spires[(rnd() * SPIRES) | 0], u = rnd(), sp = 70 + rnd() * 210; v.set(s.x, FLOOR, s.z).addScaledVector(s.d, s.L * u * (0.3 + 0.7 * grow)); S.sparks.emit(v.x, v.y, v.z + 3, s.d.x * sp + (rnd() - 0.5) * 90, s.d.y * sp * 0.7 + rnd() * 60, (rnd() - 0.2) * 90, { life: 0.6 + rnd() * 1.6, c: rnd() < 0.5 ? white : rnd() < 0.7 ? pale : ice, w: 0.09 + rnd() * 0.15, k: 1, grav: 150, drag: 0.8 }); } };

  return {
    root, plinth: false, rig: false, hover: 0, shine: 1, stepAside: true,
    reflect: { sky: [[0, '#050d1c'], [0.3, '#082436'], [0.44, '#17605c'], [0.52, '#0c2a4a'], [0.62, '#040a16'], [1, '#010206']], boxes: [[26, 12, 0xe6f4ff, 3.0, 0, 24, 12, Math.PI / 2, 0], [14, 34, 0x8fdcff, 6, -30, -2, 8, 0, Math.PI / 2.4, 0.35], [14, 34, 0x8fdcff, 6, 30, -2, 8, 0, -Math.PI / 2.4, 0.35], [46, 2.2, 0xdff2ff, 4.5, 0, 9, 40, 0, Math.PI, 0.1], [60, 7, 0x2fd6a0, 1.3, 0, 20, 40, 0, Math.PI, 0.5], [40, 5, 0xb3123a, 1.1, 0, -10, 32, 0, Math.PI, 0.3], [76, 46, 0x6c98c8, 0.42, 0, 5, 46, 0, Math.PI, 0.4], [1.3, 1.3, 0xeaf6ff, 22, -16, 19, 30, Math.PI / 2, 0, 0.45], [1.3, 1.3, 0xeaf6ff, 22, 16, 19, 30, Math.PI / 2, 0, 0.45]] },
    air: { air: 0.0012, fog: 0.016, fogC, airC: airC.clone(), smokeA: new THREE.Color('#cfe6ff'), smokeB: new THREE.Color('#ffffff'), smokeK: 0.07 }, law: { x: 300, y: 64, z: 0.24, w: 1.2 },
    cue(name, S, e) {
      if (name === 'freeze') { pulse = 1; const p = glint(e?.k ?? grow); if (p) for (let i = 0; i < 3; i++) S.sparks.emit(p.x, p.y, p.z, (rnd() - 0.5) * 50, 10 + rnd() * 40, 10 + rnd() * 30, { life: 0.5 + rnd() * 0.6, c: rnd() < 0.5 ? white : ice, w: 0.07 + rnd() * 0.06, k: 0.9, grav: 60, drag: 1.4 }); }
      else if (name === 'chill') { gust = 1; gustDir = e && e.x > 0 ? -1 : 1; flare = Math.max(flare, 0.9); for (const b of banners) b.v += gustDir * (1.1 + rnd() * 0.6); }
      else if (name === 'win') { holding = 3.8; flare = Math.max(flare, 0.5); }
      else if (name === 'shatter') { holding = 0; burst(S, e?.time ?? 2); }
      else if (name === 'shard') { S.board(e.x, e.y, 2, to); S.sparks.emit(to.x, to.y, to.z, (rnd() - 0.5) * 40, 20 + rnd() * 40, 20 + rnd() * 40, { life: 0.4 + rnd() * 0.5, c: rnd() < 0.5 ? white : ice, w: 0.06 + rnd() * 0.05, k: 0.9, grav: 120, drag: 1.2 }); }
      else if (name === 'round') flare = 1; else if (name === 'door') { if (e?.open) gust = Math.max(gust, 0.45); } else if (name === 'over') { flare = Math.max(flare, 0.6); holding = 0; }
      else if (name === 'crystal' && e?.clear) { gone = false; born = 0; grow = 0; frost = 0; frostA = 1; for (const s of spires) s.len = 0; for (const b of buds) { b.on = false; b.x = NaN; } }
    },
    lights(S) {
      const { t, win } = S, H = hush, tip = FLOOR + TALL * (0.2 + 0.8 * grow) * born, show = gone && win > 0.3 ? 1 : 0;
      S.heads((i, x, q) => { const a = tt * 0.17 + i * 2.3; to.set(x * 0.62 + Math.sin(a) * 24, FLOOR, -30 + Math.cos(a * 1.3) * 34); if (i % 4 === 1) to.set(Math.sign(x) * (46 + 16 * Math.sin(a)), FLOOR + 16 + grow * 34, CZ); if (show) to.lerp(v.set(x * (0.3 + 0.8 * Math.sin(t * 0.9 + i)), -14 + 44 * Math.sin(t * 1.2 + i * 1.3), -34), win * 0.8); if (H > 0.02) to.lerp(v.set(x * 0.3, FLOOR + (tip - FLOOR) * 0.55, CZ), H);
        return { to, c: H > 0.3 ? white : i % 3 === 0 ? pale : ice, k: (q?.h?.up ? 0.32 : 0.22) + 0.16 * flare + H * 0.5 + flash * 0.7 + show * 0.2, a: 0.06 - 0.022 * H, follow: 3, rays: flash > 0.15 || show ? 5 : 0, spin: t * 1.2 }; });
      const B = 1 + 1.7 * H + 3.2 * flash + 0.5 * flare; this.shine = 0.85 + 0.5 * H + 0.8 * flash; S.lamps([mixC.copy(ice).lerp(white, Math.max(H, flash)), white, w3.copy(deep).lerp(white, Math.max(H, flash))], [(430 + 50 * Math.sin(t * 0.7)) * B, (330 + 420 * H) * B, 520 * B]);
    },
    update(dt, S) {
      const { t } = S, calm = still.matches, sim = S.sim, G = S.game;
      // the held breath: the hall's own time runs out, and comes back when the crystal bursts (or when nothing came of it)
      if (holding > 0) holding -= dt; const H = holding > 0 ? (calm ? 0.5 : 1) : 0; hush += (H - hush) * Math.min(1, dt * (H ? 2.6 : 1.8)); const live = 1 - Math.min(1, hush * 1.3); tt += dt * live;
      flare = Math.max(0, flare - dt * 0.8); crack = Math.max(0, crack - dt * 0.3); flash = Math.max(0, flash - dt * 1.3); gust = Math.max(0, gust - dt * 0.5); pulse = Math.max(0, pulse - dt * 2.5); wave += dt * 0.55; born = Math.min(1, born + dt * 0.4); blast = Math.max(0, blast - dt);
      if (gone) { goneT += dt; if (!S.big && goneT > 9) { gone = false; born = 0; grow = 0; frost = 0; frostA = 1; } } else grow += (clamp(G?.height ?? 0) - grow) * Math.min(1, dt * 1.8);
      U.t.value = tt % 900; U.k.value = S.power; U.hush.value = Math.max(hush, flash); U.aur.value = (1 - 0.72 * hush) * (0.8 + 0.2 * Math.sin(tt * 0.23)) + flash * 0.6;
      hall.uniforms.flare.value = flare * 0.8 + flash; hall.uniforms.crack.value = crack * crack; gem.uniforms.flare.value = flash + pulse * 0.12 + hush * 0.5; gem.uniforms.crack.value = 0.1 + hush * 0.7; // (a few planes show in it always: it is one crystal) gem.uniforms.glow.value = 1.3 + 0.5 * grow + flare * 0.5; cloth.uniforms.flare.value = flare * 0.6 + flash;
      // snow, and the wind that a FROST gate lets in
      const blow = (calm ? 0.3 : 1) * gust * gustDir; SU.fall.value = (SU.fall.value + dt * live * (11 + 9 * gust)) % 34000; SU.wind.value.x += dt * live * (5 + 150 * blow); SU.wind.value.y += dt * live * 3; SU.size.value = 0.8 * (S.ribbons?.uniforms?.tall?.value ?? 860); SU.bright.value = 0.85 + 0.35 * flare;
      if (!calm) for (const b of banners) { b.v += (-34 * b.a - 3.2 * b.v) * dt; b.a = clamp(b.a + b.v * dt, -0.3, 0.3); b.hang.rotation.z = b.a * 0.3; b.hang.rotation.x = Math.abs(b.a) * 0.35; }
      // mist along the floor, like breath: out, and a pause. None while the hall holds its own
      breath = 0.5 + 0.5 * Math.sin(tt * 0.9); if (live > 0.5) for (const k of [-1, 1]) S.smoke.puff(k * (74 + 14 * Math.sin(tt * 0.31 + k)), FLOOR + 2, 7, { vx: -k * (30 + 90 * breath) + blow * 900, vy: -20, smoke: 0.1 + 0.3 * breath, wide: 2.2 });
      if (gust > 0.4) S.smoke.puff(-gustDir * 96, -30 + 16 * Math.sin(tt * 2), 15, { vx: gustDir * 1500 * gust, smoke: 1.3 * gust, wide: 1.2 }); if (blast > 0) for (const k of [-1, 1]) S.smoke.puff(k * 44, -22, 15, { vx: k * 2100 * blast, vy: 500, smoke: 9 * blast });

      // the great crystal
      let n = 0; const aux = crystal.geometry.attributes.aux, up = back(born);
      if (!gone) {
        for (const s of spires) { const want = s.L * (0.2 + 0.8 * Math.pow(clamp((grow * 1.12 - s.at) / (1 - s.at)), 0.85)) * up; s.len += (want - s.len) * Math.min(1, dt * 2.2); s.flash = Math.max(0, s.flash - dt * 1.7); const wd = s.w * (0.55 + 0.45 * s.len / s.L) * (1 + pulse * 0.05); crystal.setMatrixAt(n, m4.compose(v.set(s.x, FLOOR - 1, s.z), s.q, w.set(wd, Math.max(0.01, s.len), wd * 0.8))); aux.setXYZ(n++, s.seed, s.flash, 0); }
        const N = sim?.nodes, Gr = sim?.grow ?? G?.crystal; if (N && Gr?.seed) { const ky = (TALL - 12) / Math.max(1, Gr.line - Gr.seed.y), kx = 8.2, X = o => (o.x - Gr.seed.x) * kx, Y = o => FLOOR + 5 + (o.y - Gr.seed.y) * ky;
          for (let j = 0; j < N.length && j < BUDS; j++) { const o = N[j], b = buds[j]; if (o.gone) { b.on = false; continue; } if (b.x !== o.x || b.y !== o.y) { b.x = o.x; b.y = o.y; b.age = 0; b.flash = 1; b.on = true; const from = N[o.parent], x0 = from ? X(from) : 0, y0 = from ? Y(from) : FLOOR + 2, dx = X(o) - x0, dy = Y(o) - y0, l = Math.hypot(dx, dy) || 1; b.len = l * 0.9 + 9; b.w = 2.6 + b.h * 1.9; b.q.setFromEuler(e3.set((b.g - 0.5) * 0.7, b.h * TAU, -Math.atan2(dx, dy), 'ZXY')); b.p.set(x0 + dx * 0.25, y0 + dy * 0.25, CZ + 7 + (b.g - 0.5) * 18); }
            b.age += dt; b.flash = Math.max(0, b.flash - dt * 1.5); const z = back(b.age / 0.45) * up; crystal.setMatrixAt(n, m4.compose(b.p, b.q, w.set(b.w * z, b.len * z, b.w * 0.8 * z))); aux.setXYZ(n++, b.seed, b.flash, 0); }
          for (let j = N.length; j < BUDS && buds[j].on; j++) { buds[j].on = false; buds[j].x = NaN; } }
        seen.forEach((s, i) => GU.seg.value[i].set(s.x, FLOOR, s.x + s.d.x * s.len, FLOOR + s.d.y * s.len));
      } else for (const q of GU.seg.value) q.set(0, 0, 0, 0);
      crystal.count = n; crystal.instanceMatrix.needsUpdate = aux.needsUpdate = true;
      // its pieces: they fly, fall, skip once over the ice and are gone
      let c = 0; const auxB = debris.geometry.attributes.aux; for (const b of bits) { if (b.on <= 0) continue; b.on -= dt; b.v.y -= 95 * dt; b.v.x *= 1 - Math.min(1, dt * 0.8); b.p.addScaledVector(b.v, dt); if (b.p.z > (Math.abs(b.p.x) < 31 + b.s.y * 0.5 ? -27 : 26)) b.v.z = -Math.abs(b.v.z) * 0.4 - 4; // (none comes between the player and the board) const sp = b.w.length(); if (sp > 0.01) b.q.premultiply(q4.setFromAxisAngle(v.copy(b.w).divideScalar(sp), sp * dt));
        const low = FLOOR + b.s.x * 0.7; if (b.p.y < low) { b.p.y = low; if (b.v.y < -70) S.sparks.emit(b.p.x, low, b.p.z, b.v.x * 0.4, 30 + rnd() * 50, b.v.z * 0.4, { life: 0.3 + rnd() * 0.4, c: pale, w: 0.07, k: 0.8, grav: 160, drag: 1 }); b.v.y = Math.abs(b.v.y) * 0.3; b.v.x *= 0.62; b.v.z *= 0.62; b.w.multiplyScalar(0.55); }
        const z = clamp(b.on / 0.6); debris.setMatrixAt(c, m4.compose(b.p, b.q, w.copy(b.s).multiplyScalar(z))); auxB.setXYZ(c++, b.seed, 0.2 + flash, 0); } debris.count = c; if (c) debris.instanceMatrix.needsUpdate = auxB.needsUpdate = true;

      // frost on the floor: it follows the crystal, and when that bursts it runs to the walls and is gone
      if (gone) { frost += dt * 330; frostA = Math.max(0, frostA - dt * 0.42); } else frost += ((30 + 150 * grow) * up - frost) * Math.min(1, dt * 1.5);
      GU.fr.value = frost; GU.fa.value = frostA; GU.wave.value = Math.min(9, wave); GU.flare.value = flare * 0.6 + flash; GU.crack.value = crack * crack;
      // light in the air
      lanterns.forEach((_, i) => S.glow((i ? 1 : -1) * 76, FLOOR + 9, -36, ice, 0.7 + 0.3 * Math.sin(tt * 1.3 + i * 2) + flare)); if (!gone) for (const k of [-1, 1]) S.glow(k * (44 + 22 * grow), FLOOR + 14 + 26 * grow, CZ + 8, hush > 0.3 ? white : ice, (0.45 + 0.9 * grow + pulse * 0.5 + hush * 2) * up);
      for (const g of glints) if (g.life > 0) { g.life -= dt * 2.2; S.glow(g.p.x, g.p.y, g.p.z, white, 2.2 * g.life * g.life); if (g.life > 0.86) S.smoke.puff(g.p.x, g.p.y, 4.5, { vy: 60, smoke: 1.6 }); }
      if (S.air) { S.air.airC.value.copy(airC).lerp(airW, Math.max(hush * 0.85, flash * 0.6)); S.air.air.value = 0.0012 + 0.0022 * hush + 0.002 * flash; }
    },
    dispose() { const seenM = new Set(); root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && !seenM.has(o.material)) { seenM.add(o.material); o.material.dispose(); } }); shard.dispose(); },
  };
}
const w3 = new THREE.Color();
