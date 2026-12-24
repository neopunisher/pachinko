// The air in the room at the seat of a future machine: thin haze, fog on the floor, the smoke and fire of smoke.js, and the beams of the
// moving lights in them. The line of sight of every pixel is followed through the air on a small picture (the steps are few: a soft
// blur hides them), which is then laid over the full one. The beams also light what they fall on.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { AREA, CABINET } from './smoke.js';
export const BEAMS = 10, GLOWS = 8;
const STEPS = 20, TALL = 460; // steps along a line of sight · rows of the small picture
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
const PARS = `precision highp float; varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 inv; uniform vec3 eye; uniform float t; ${CABINET}
  uniform vec3 bp[${BEAMS}], bd[${BEAMS}], bc[${BEAMS}]; uniform vec4 ba[${BEAMS}]; uniform int beams; // a beam: from, to where, colour · tan of its half angle, radius of its lens, number of rays it is split into, their angle
  vec3 spot( vec2 uv, float z ) { vec4 q = inv * vec4( vec3( uv, z ) * 2.0 - 1.0, 1.0 ); return q.xyz / q.w; }
  // does the cabinet stand between a and b?
  float shade( vec3 a, vec3 b ) { vec3 p = vec3( inCab( a.xy ), a.z ), v = vec3( inCab( b.xy ), b.z ) - p, h = vec3( 25.0, 43.6, 13.0 ); p.z += 10.0; vec3 k = 1.0 / ( v + vec3( 1e-4 ) ), n = - p * k, e = abs( k ) * h, lo = n - e, hi = n + e; float t0 = max( max( lo.x, lo.y ), lo.z ), t1 = min( min( hi.x, hi.y ), hi.z ); return t0 < t1 && t1 > 0.002 && t0 < 1.0 ? 0.0 : 1.0; }
  vec3 beam( int i, vec3 p ) { vec3 q = p - bp[ i ]; float h = dot( q, bd[ i ] ); if ( h <= 0.0 ) return vec3( 0.0 ); vec3 o = q - bd[ i ] * h; float r = length( o ), R = ba[ i ].y + h * ba[ i ].x, k = smoothstep( R, R * 0.45, r ); if ( k <= 0.0 ) return vec3( 0.0 );
    if ( ba[ i ].z > 0.0 ) { vec3 u = normalize( cross( bd[ i ], vec3( 0.0, 0.31, 0.95 ) ) ), w = cross( bd[ i ], u ); k *= 0.12 + 1.5 * smoothstep( 0.1, 0.9, 0.5 + 0.5 * cos( atan( dot( o, w ), dot( o, u ) ) * ba[ i ].z + ba[ i ].w ) ) * smoothstep( 0.05, 0.3, r / R ); }
    return bc[ i ] * k * 900.0 / ( ( R + 4.0 ) * ( R + 4.0 ) ); }`;
const AIR = `${PARS}
  uniform sampler2D tDye; uniform float air, fog, floorY, smokeK, fireK, power; uniform vec3 airC, fogC, smokeA, smokeB, lamp; uniform vec3 gp[${GLOWS}], gc[${GLOWS}]; uniform int glows;
  uniform highp sampler3D tNoise;
  float noise( vec3 p ) { return texture( tNoise, p / 32.0 ).r; }
  vec3 flame( float h ) { return h * mix( mix( vec3( 1.0, 0.10, 0.008 ), vec3( 1.0, 0.36, 0.05 ), smoothstep( 0.15, 0.75, h ) ), vec3( 1.0, 0.78, 0.42 ), smoothstep( 0.8, 1.9, h ) ); }
  void main() {
    vec3 end = spot( vUv, texture2D( tDepth, vUv ).r ), v = end - eye; float L = length( v ); v /= L; if ( v.z > -0.05 ) { gl_FragColor = vec4( 0, 0, 0, 1 ); return; }
    float a = max( 0.0, ( 74.0 - eye.z ) / v.z ), b = min( L, ( -170.0 - eye.z ) / v.z ), ds = ( b - a ) / ${STEPS}.0; vec3 sum = vec3( 0.0 ); float T = 1.0; if ( ds <= 0.0 ) { gl_FragColor = vec4( 0, 0, 0, 1 ); return; }
    float j = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ), s = a + ds * j;
    for ( int i = 0; i < ${STEPS}; i ++, s += ds ) {
      vec3 p = eye + v * s; vec2 c = inCab( p.xy ); float n = noise( p * vec3( 0.045, 0.06, 0.045 ) + vec3( t * 0.12, - t * 0.05, t * 0.08 ) ), n2 = noise( p * vec3( 0.13, 0.17, 0.11 ) - vec3( t * 0.21, t * 0.16, 0.0 ) ), clear = 1.0 - 0.94 * smoothstep( 27.5, 22.0, max( abs( c.x ), abs( c.y ) - 20.0 ) ) * smoothstep( -2.0, 4.0, p.z ); // the board stays easy to see
      float low = exp( - max( 0.0, p.y - floorY ) / 9.0 ), D = air * ( 0.45 + 1.1 * n * n2 * 2.0 ) + fog * low * smoothstep( 0.25, 0.75, n * 0.65 + n2 * 0.45 ) * 1.4; vec3 light = airC + fogC * low * 0.05, hot = vec3( 0.0 );
      vec2 uv = vec2( ( p.x + 3.4 * ( noise( vec3( p.z * 0.055, p.y * 0.05, t * 0.1 ) ) - 0.5 ) * 4.0 ) / ${2 * AREA[0]}.0 + 0.5, ( p.y - ( ${AREA[1]}.0 ) + 5.0 * ( n2 - 0.5 ) ) / ${AREA[2] - AREA[1]}.0 );
      if ( uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 ) { vec4 d = texture2D( tDye, uv ); float back = exp( - pow( ( p.z + 26.0 ) / 34.0, 2.0 ) ), k = d.r * back * ( 0.35 + 1.3 * n2 ); D += k * smokeK; light += mix( smokeA, smokeB, d.b ) * k * 0.05; float f = max( 0.0, d.g * ( 0.62 + 0.8 * n2 ) - 0.06 ) * exp( - pow( ( p.z + 14.0 ) / 17.0, 2.0 ) ); f *= 0.5 + 1.0 * noise( p * vec3( 0.34, 0.20, 0.3 ) - vec3( 0.0, t * 4.6, t * 0.7 ) ); hot = flame( f ) * fireK; }
      D *= clear; for ( int q = 0; q < ${BEAMS}; q ++ ) { if ( q >= beams ) break; vec3 e = beam( q, p ); if ( e.x + e.y + e.z > 0.0004 ) light += e * shade( p, bp[ q ] ); }
      for ( int q = 0; q < ${GLOWS}; q ++ ) { if ( q >= glows ) break; vec3 e = p - gp[ q ]; light += gc[ q ] * 60.0 / ( dot( e, e ) + 60.0 ); }
      float k = exp( - D * ds ); sum += T * ( light * ( 1.0 - k ) + hot * ds ); T *= k;
    }
    gl_FragColor = vec4( sum * power, mix( 1.0, T, power ) );
  }`;
const BLUR = `precision highp float; varying vec2 vUv; uniform sampler2D tAir, tDepth; uniform vec2 dir, nf; float far( vec2 uv ) { float z = texture2D( tDepth, uv ).r * 2.0 - 1.0; return 2.0 * nf.x * nf.y / ( nf.y + nf.x - z * ( nf.y - nf.x ) ); }
  void main() { float z = far( vUv ), w = 0.0; vec4 s = vec4( 0.0 ); for ( int i = -3; i <= 3; i ++ ) { vec2 q = vUv + dir * float( i ); float k = exp( - float( i * i ) * 0.16 ) / ( 1.0 + abs( min( far( q ), 320.0 ) - min( z, 320.0 ) ) * 0.35 ); s += texture2D( tAir, q ) * k; w += k; } gl_FragColor = s / w; }`;
const LAY = `${PARS}
  uniform sampler2D tDiffuse, tAir, tDye; uniform float power, fireK; uniform vec2 low; uniform vec4 bend; // bend: a point on the screen that light goes round (x, y, strength, height of the picture over its width)
  void main() {
    vec2 uv = vUv; vec3 end = spot( vUv, texture2D( tDepth, vUv ).r );
    if ( fireK > 0.0 ) { vec3 v = normalize( end - eye ); vec3 p = eye + v * ( ( -14.0 - eye.z ) / v.z ); vec2 q = vec2( p.x / ${2 * AREA[0]}.0 + 0.5, ( p.y - 6.0 - ( ${AREA[1]}.0 ) ) / ${AREA[2] - AREA[1]}.0 ); float h = texture2D( tDye, q ).g; uv += vec2( sin( p.y * 1.9 - t * 17.0 + sin( p.x * 1.1 ) * 2.0 ), cos( p.y * 1.4 - t * 13.0 ) ) * 0.0011 * min( h, 1.0 ) * power; } // hot air shimmers
    if ( bend.z > 0.0 ) { vec2 d = ( vUv - bend.xy ) * vec2( 1.0, bend.w ); float r = length( d ); uv -= d / vec2( 1.0, bend.w ) * bend.z * 0.0011 / ( r * r + 0.004 ); }
    vec3 c = texture2D( tDiffuse, uv ).rgb, n = normalize( cross( dFdx( end ), dFdy( end ) ) ), sum = vec3( 0.0 );
    if ( length( end - eye ) < 900.0 ) for ( int i = 0; i < ${BEAMS}; i ++ ) { if ( i >= beams ) break; vec3 e = beam( i, end ); if ( e.x + e.y + e.z > 0.002 ) { vec3 q = normalize( bp[ i ] - end ); float k = dot( n, q ); sum += e * ( 0.25 + 0.75 * max( k, 0.0 ) ) * shade( end + q * 1.5, bp[ i ] ); } }
    c += ( c * 1.5 + 0.006 ) * min( sum, vec3( 3.0 ) ) * power * 0.5;
    vec2 g = vUv * low - 0.5, f = fract( g ); g = ( floor( g ) + 0.5 ) / low; vec2 e = 1.0 / low; vec4 A = mix( mix( texture2D( tAir, g ), texture2D( tAir, g + vec2( e.x, 0 ) ), f.x ), mix( texture2D( tAir, g + vec2( 0, e.y ) ), texture2D( tAir, g + e ), f.x ), f.y );
    gl_FragColor = vec4( c * A.a + A.rgb, 1.0 );
  }`;

// smooth noise that repeats every 32 units, as a block the chip can look up
function noiseBlock() {
  const N = 32, M = 64, rnd = new Float32Array(N ** 3), out = new Uint8Array(M ** 3); let s = 77; for (let i = 0; i < rnd.length; i++) rnd[i] = (s = (s * 16807) % 2147483647) / 2147483647; const at = (x, y, z) => rnd[(x & 31) + (y & 31) * N + (z & 31) * N * N];
  for (let z = 0, i = 0; z < M; z++) for (let y = 0; y < M; y++) for (let x = 0; x < M; x++, i++) { const X = x >> 1, Y = y >> 1, Z = z >> 1, a = (x & 1) / 2, b = (y & 1) / 2, c = (z & 1) / 2, L = (u, v, k) => u + (v - u) * k; out[i] = 255 * L(L(L(at(X, Y, Z), at(X + 1, Y, Z), a), L(at(X, Y + 1, Z), at(X + 1, Y + 1, Z), a), b), L(L(at(X, Y, Z + 1), at(X + 1, Y, Z + 1), a), L(at(X, Y + 1, Z + 1), at(X + 1, Y + 1, Z + 1), a), b), c); }
  const t = new THREE.Data3DTexture(out, M, M, M); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

export class Haze extends Pass {
  constructor(camera, depth) { // depth(): the depth picture of the scene
    super(); this.camera = camera; this.depth = depth; this.enabled = false; this.needsSwap = true;
    const v3 = n => Array.from({ length: n }, () => new THREE.Vector3()), c3 = n => Array.from({ length: n }, () => new THREE.Color(0));
    this.beams = { bp: { value: v3(BEAMS) }, bd: { value: v3(BEAMS) }, bc: { value: c3(BEAMS) }, ba: { value: Array.from({ length: BEAMS }, () => new THREE.Vector4()) }, beams: { value: 0 } };
    const all = { ...this.beams, tDepth: { value: null }, inv: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() }, t: { value: 0 }, cab: { value: new THREE.Vector4(1, 0, 0, -10) }, power: { value: 0 }, tDye: { value: null }, fireK: { value: 0 } };
    this.u = { ...all, tNoise: { value: noiseBlock() }, air: { value: 0.0009 }, fog: { value: 0.012 }, floorY: { value: -54 }, smokeK: { value: 0.03 }, airC: { value: new THREE.Color(0) }, fogC: { value: new THREE.Color(1, 1, 1) }, smokeA: { value: new THREE.Color(1, 1, 1) }, smokeB: { value: new THREE.Color(1, 1, 1) }, gp: { value: v3(GLOWS) }, gc: { value: c3(GLOWS) }, glows: { value: 0 } };
    this.lay = { ...all, tDiffuse: { value: null }, tAir: { value: null }, low: { value: new THREE.Vector2() }, bend: { value: new THREE.Vector4() } };
    const quad = (uniforms, fragmentShader) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false })), rt = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.airQ = quad(this.u, AIR); this.blurQ = quad({ tAir: { value: null }, tDepth: { value: null }, dir: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2() } }, BLUR); this.layQ = quad(this.lay, LAY); this.a = rt(); this.b = rt();
  }
  setSize(w, h) { const k = Math.min(1, TALL / h); this.w = Math.max(2, Math.round(w * k)); this.h = Math.max(2, Math.round(h * k)); this.a.setSize(this.w, this.h); this.b.setSize(this.w, this.h); this.lay.low.value.set(this.w, this.h); }
  render(renderer, write, read) {
    const cam = this.camera, u = this.u, d = this.depth(); u.tDepth.value = d; cam.updateMatrixWorld(); u.inv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); u.eye.value.setFromMatrixPosition(cam.matrixWorld);
    const to = (q, target) => { renderer.setRenderTarget(target); q.render(renderer); }, B = this.blurQ.material.uniforms; to(this.airQ, this.a); B.tDepth.value = d; B.nf.value.set(cam.near, cam.far);
    B.tAir.value = this.a.texture; B.dir.value.set(1.3 / this.w, 0); to(this.blurQ, this.b); B.tAir.value = this.b.texture; B.dir.value.set(0, 1.3 / this.h); to(this.blurQ, this.a);
    this.lay.tDiffuse.value = read.texture; this.lay.tAir.value = this.a.texture; to(this.layQ, this.renderToScreen ? null : write);
  }
  dispose() { this.a.dispose(); this.b.dispose(); }
}
