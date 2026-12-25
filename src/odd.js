// The board elements no pachinko hall has: black holes, antigravity, slow time, flames, size changers, portals, light strings and ice.
// Like gimmicks.js: each entry builds one element and returns how it moves. What they show is drawn by small shaders on flat pieces
// just above the board, so the balls roll over them. Their light stays below the glow of the lamps: the ball must stay the brightest thing.
import * as THREE from 'three';
import { fades } from './fade.js';
import { BALL_R } from './physics.js';
import { spun, sweep, barProfile, inker, box, dot, write, discAt, roundRectAt, join } from './relief.js';
const TAU = Math.PI * 2, ease = (v, to, dt, k) => v + (to - v) * Math.min(1, dt * k), circlePts = (x, y, r, n = 72) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * r]);
export const NOISE = `
  float hash( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float noise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hash( i ), hash( i + vec2( 1, 0 ) ), f.x ), mix( hash( i + vec2( 0, 1 ) ), hash( i + vec2( 1, 1 ) ), f.x ), f.y ); }
  float fbm( vec2 p ) { return noise( p ) * 0.55 + noise( p * 2.1 + 7.3 ) * 0.28 + noise( p * 4.3 + 1.9 ) * 0.17; }`;
// a flat piece with a shader of its own. p: cm from its centre · eye: the camera, seen from the piece · t: seconds
function lit(c, geo, uniforms, main, { add = false, order = 2, pars = '' } = {}) {
  uniforms.t = { value: 0 }; const m = new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uHall: THREE.ShaderLib.basic.uniforms.uHall, ...uniforms }, fog: true, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `varying vec2 p; varying vec3 eye;\n#include <fog_pars_vertex>\nvoid main() { p = position.xy; eye = ( inverse( modelMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz; vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `uniform float t; varying vec2 p; varying vec3 eye;\n#include <fog_pars_fragment>\n${NOISE}\n${pars}\nvoid main() {\n${main}\n#include <fog_fragment>\n}`,
  });
  if (add) fades(m); const q = new THREE.Mesh(geo, m); q.renderOrder = order; c.group.add(q); return q;
}
const col = (v, fb) => ({ value: new THREE.Color(v ?? fb) });
// a satin ring let into the board: low enough for the balls to roll over it
const inlay = (c, x, y, r, w = 0.3, mat = c.metal) => c.add(sweep(circlePts(x, y, r), [[-w / 2, 0], [-w / 2 + 0.05, 0.04], [0, 0.055], [w / 2 - 0.05, 0.04], [w / 2, 0]]), mat, false, true);

// a stream as rising bubbles: big ones wobble up the middle, small ones keep to the edge, out of the holes of a brass pipe
function bubbles(d, c) {
  const { x, y, w, h } = d, u = { hw: { value: w / 2 }, hh: { value: h / 2 }, n: { value: 0 }, ca: col(d.color ?? c.pal.a) }, q = lit(c, new THREE.PlaneGeometry(w + 0.6, h + 1), u, `
    float y = p.y + hh, end = smoothstep( 0.0, 1.0, y ) * smoothstep( 2.0 * hh + 0.4, 2.0 * hh - 3.0, y ), l = 0.0, body = exp( - pow( p.x / hw, 2.0 ) * 1.6 ) * 0.09;
    for ( int i = 0; i < 4; i ++ ) { float f = float( i ), s = 1.5 - f * 0.27, up = t * ( 7.5 - f * 1.3 ); vec2 g = vec2( p.x / s + f * 0.37, ( y - up ) / ( s * 1.25 ) ), id = floor( g ); float k = hash( id + f * 17.0 ); if ( k < 0.34 ) continue;
      vec2 e = ( fract( g ) - vec2( 0.5 + 0.22 * sin( t * ( 3.0 + k * 3.0 ) + k * 40.0 ), 0.5 ) ) * vec2( s, s * 1.25 ); float r = s * ( 0.13 + 0.17 * k ), a = length( e ), inside = 1.0 - smoothstep( hw - 0.2, hw + 0.25, abs( p.x ) + r );
      l += ( smoothstep( r, r - 0.05, a ) * ( 0.10 + 0.75 * smoothstep( r * 0.55, r, a ) ) + 0.9 * smoothstep( r * 0.26, 0.0, length( e - vec2( - 0.36, 0.38 ) * r ) ) ) * inside * ( 1.0 - f * 0.12 ); }
    gl_FragColor = vec4( ( mix( ca, vec3( 1.0 ), 0.55 ) * min( l, 1.2 ) * 0.62 + ca * body * ( 1.0 + min( n, 3.0 ) * 0.5 ) ) * end, 1.0 );`, { add: true, pars: 'uniform float hw, hh, n; uniform vec3 ca;' });
  q.position.set(x, y, 0.03); const W = w + 1.2, H = 0.9, pipe = c.part(`airpipe-${w}`, W, H, 48, (g, k) => { const ink = inker(g, k); ink('#c9973f', 0.7); box(g, 0.05, 0.12, W - 0.1, H - 0.24, 0.33); g.fill(); for (const s of [0.05, W - 0.4]) { ink('#a87a2c', 1); box(g, s, 0.03, 0.35, H - 0.06, 0.08); g.fill(); } for (let i = 0; i < 7; i++) { ink('#1c1405', 0.1); dot(g, 0.72 + i * (W - 1.44) / 6, H / 2 - 0.08, 0.11); g.fill(); } }, { depth: 0.05, thick: 0.01, bevel: 0.05, flat: true, alpha: roundRectAt(W, H, 0.3) }, { metalness: 0.7, roughness: 0.3 });
  pipe.position.set(x, y - h / 2 + 0.1, 0.008); c.fixed(pipe); let n = 0; return { update(dt, sim, fx, t) { u.t.value = t % 600; n = ease(n, sim.field(d.id)?.n ?? 0, dt, 6); u.n.value = n; }, fresh() { n = 0; } };
}

// the colours of the strings of light, low to high
export const SPECTRUM = ['#ff4a5e', '#ff8a3d', '#ffd166', '#8de36b', '#38e8c8', '#38a8ff', '#8f7bff', '#ff5ad0'];

// what flames look like: heat 0 to 2 → colour (dull red, orange, yellow-white), and one sheet of flame, W wide on either side and H high
export const FIRE = `
  vec3 flame( float h ) { return h * mix( mix( vec3( 1.0, 0.13, 0.012 ), vec3( 1.0, 0.40, 0.06 ), smoothstep( 0.12, 0.7, h ) ), vec3( 1.0, 0.80, 0.45 ), smoothstep( 0.75, 1.7, h ) ); }
  float sheet( vec2 q, float W, float H, float seed, float run ) {
    float y = q.y / H, x = q.x / W; vec2 s = vec2( q.x * 0.58 + seed * 7.1, q.y * 0.36 - run ); float bend = ( fbm( s * 0.62 + vec2( 3.0, - run * 0.2 ) ) - 0.5 ) * ( 0.25 + max( y, 0.0 ) * 1.7 ); x += bend;
    float n = fbm( s + vec2( bend * 1.6, 0.0 ) ) * 0.6 + fbm( s * 2.4 + vec2( bend * 2.6 + 4.0, - run * 0.8 ) ) * 0.4, wide = 1.0 - 0.6 * pow( clamp( y, 0.0, 1.0 ), 1.3 );
    float body = smoothstep( 1.0, 0.15, abs( x ) / wide ) * ( 1.12 - y ), f = body * 1.3 + ( n - 0.54 ) * ( 0.7 + max( y, 0.0 ) * 2.3 ); return smoothstep( 0.14, 1.0, f ) * smoothstep( 0.0, 0.06, y ) * smoothstep( 1.22, 0.95, y );
  }`;
// puffs of steam in front of the board. add(x, y, size)
function steam(c, n = 14, z = 1.42) {
  const geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)), at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), life = new THREE.InstancedBufferAttribute(new Float32Array(n * 2).fill(1), 2); geo.setAttribute('at', at); geo.setAttribute('life', life); geo.instanceCount = n; geo.userData.live = true;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uHall: THREE.ShaderLib.basic.uniforms.uHall },
    vertexShader: `attribute vec4 at; attribute vec2 life; varying vec2 p; varying vec2 l;\n#include <fog_pars_vertex>\nvoid main() { p = position.xy * 2.0; l = life; float a = life.x, r = at.w * ( 0.5 + 1.9 * sqrt( a ) ); vec4 mvPosition = modelViewMatrix * vec4( at.x + position.x * r * 2.0 + sin( life.y * 40.0 ) * a * 0.9, at.y + position.y * r * 2.0 + a * ( 2.0 + life.y * 2.4 ), at.z, 1.0 ); gl_Position = projectionMatrix * mvPosition; if ( a >= 1.0 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );\n#include <fog_vertex>\n}`,
    fragmentShader: `varying vec2 p; varying vec2 l;\n#include <fog_pars_fragment>\n${NOISE}\nvoid main() { float r = length( p ), n = fbm( p * 1.7 + l.y * 31.0 + vec2( 0.0, - l.x * 1.6 ) ), k = smoothstep( 1.0, 0.1, r + ( n - 0.5 ) * 1.3 ); gl_FragColor = vec4( vec3( 0.62, 0.68, 0.74 ) * ( 0.55 + 0.6 * n ), k * 0.42 * pow( 1.0 - l.x, 1.5 ) * smoothstep( 0.0, 0.08, l.x ) );\n#include <fog_fragment>\n}` });
  const q = new THREE.Mesh(geo, m); q.frustumCulled = false; q.renderOrder = 7; c.group.add(q); let k = 0, busy = false; return {
    add(x, y, size) { at.setXYZW(k, x, y, z, size); life.setXY(k, 0, Math.random()); at.needsUpdate = life.needsUpdate = true; k = (k + 1) % n; busy = true; },
    update(dt) { if (!busy) return; busy = false; for (let i = 0; i < n; i++) { const a = life.getX(i); if (a < 1) { life.setX(i, Math.min(1, a + dt / 1.5)); busy = true; } } life.needsUpdate = true; }, clear() { for (let i = 0; i < n; i++) life.setX(i, 1); life.needsUpdate = true; busy = false; },
  };
}

// a hoop seen from the side: `a` wide and `b` deep on either side of its middle, of a rod with radius q. set(a) opens or closes it
function hoop(a, b, q, n = 56, m = 8) {
  const g = new THREE.BufferGeometry(), P = new Float32Array((n + 1) * (m + 1) * 3), N = new Float32Array(P.length), I = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = i * (m + 1) + j; I.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1); }
  g.setIndex(I); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(P.length / 3 * 2), 2));
  g.set = w => { let k = 0; for (let i = 0; i <= n; i++) { const u = i / n * TAU, l = Math.hypot(b * Math.cos(u), w * Math.sin(u)), nx = b * Math.cos(u) / l, nz = w * Math.sin(u) / l; for (let j = 0; j <= m; j++, k += 3) { const v = j / m * TAU, h = Math.cos(v), y = Math.sin(v); N[k] = nx * h; N[k + 1] = y; N[k + 2] = nz * h; P[k] = w * Math.cos(u) + N[k] * q; P[k + 1] = y * q; P[k + 2] = b * Math.sin(u) + N[k + 2] * q; } } g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; };
  g.userData.cm = g.userData.live = true; g.set(a); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), a * 2 + b); return g;
}
// bubbles that burst: a ring that flies apart in drops. add(x, y, size)
function bursts(c, n = 10) {
  const geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)), at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4); geo.setAttribute('at', at); geo.instanceCount = n; geo.userData.live = true; // its own, or alike() gives it the geometry of another such plane
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 at; varying vec2 p; varying float a;\nvoid main() { p = position.xy * 2.0; a = at.w; gl_Position = a >= 1.0 ? vec4( 2.0, 2.0, 2.0, 1.0 ) : projectionMatrix * modelViewMatrix * vec4( at.xy + position.xy * at.z * 5.0, 1.45, 1.0 ); }',
    fragmentShader: 'varying vec2 p; varying float a;\nvoid main() { float r = length( p ), q = 0.42 + 0.5 * sqrt( a ), n = 11.0, s = abs( fract( atan( p.y, p.x ) / 6.28319 * n ) - 0.5 ) * 2.0, k = exp( - pow( ( r - q ) / 0.05, 2.0 ) ) * mix( 1.0, smoothstep( 0.55, 0.95, s ), smoothstep( 0.0, 0.3, a ) ); gl_FragColor = vec4( vec3( 0.75, 0.93, 1.0 ) * k * ( 1.0 - a ) * 0.8, 1.0 ); }' });
  const q = new THREE.Mesh(geo, m); q.frustumCulled = false; q.renderOrder = 7; c.group.add(q); let k = 0, busy = false; return {
    add(x, y, size) { at.setXYZW(k, x, y, size, 0); k = (k + 1) % n; at.needsUpdate = busy = true; }, clear() { for (let i = 0; i < n; i++) at.setW(i, 1); at.needsUpdate = true; },
    update(dt) { if (!busy) return; busy = false; for (let i = 0; i < n; i++) if (at.getW(i) < 1) { at.setW(i, Math.min(1, at.getW(i) + dt / 0.4)); busy = true; } at.needsUpdate = true; },
  };
}
// how balls of radius r lie when n of them have been dropped into a bin w wide: each rolls to the lowest free spot
function pile(w, r, n) { const o = []; for (let i = 0; i < n; i++) { let best = null; for (let k = 0; k <= 60; k++) { const x = -w / 2 + r + (w - 2 * r) * k / 60; let y = r; for (const [a, b] of o) { const e = 4 * r * r - (x - a) ** 2; if (e > 0) y = Math.max(y, b + Math.sqrt(e)); } const c = y + 0.02 * Math.sin(k * 7.3 + i * 2.1) * r; if (!best || c < best[2]) best = [x, y, c]; } o.push(best); } return o; }
const SIZE = ['S', 'M', 'L'], bars = (x0, y0, x1, y1, fit) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / (fit * 2 + 0.2))), ux = (x1 - x0) / L, uy = (y1 - y0) / L; return Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n + uy * 0.1, y0 + (y1 - y0) * i / n - ux * 0.1]); };
const rods = (c, pts, color) => { c.add(join(pts.map(([x, y]) => new THREE.CylinderGeometry(0.1, 0.1, 1.3, 14).rotateX(Math.PI / 2).translate(x, y, 0.67))), c.S.trim); const m = c.lampMat(color, 0.85); c.add(join(pts.map(([x, y]) => new THREE.CircleGeometry(0.075, 16).translate(x, y, 1.326))), m, false, false); return m; };

export { lit, col, inlay, bursts };
export const ODD = {
  // A black hole. The board opens into a funnel of bent space: the shader follows the line of sight down into it, so it has real depth
  well(d, c) {
    const R = d.r + 0.62, u = { r: { value: d.r }, core: { value: d.core }, spin: { value: d.spin }, n: { value: 0 }, need: { value: d.need ?? 0 }, open: { value: 0 }, lit: { value: 1 }, flash: { value: 0 }, wide: { value: d.r }, ca: col(d.color, c.pal.b), cb: col(null, c.pal.a), cc: col(null, c.pal.c) };
    const q = lit(c, new THREE.CircleGeometry(R + 4.6, 96), u, `
      float d0 = length( p ), a0 = atan( p.y, p.x ), edge = smoothstep( r + 0.03, r - 0.05, d0 ); vec3 col = vec3( 0.0 ); float alpha = 0.0;
      if ( edge > 0.0 ) { // look down into the funnel; light bends toward the core on its way
        vec3 o = vec3( p, 0.0 ), v = normalize( o - eye ); float hit = 0.0;
        for ( int i = 0; i < 30; i ++ ) { float q = length( o.xy ), z = dip( q ); if ( o.z <= z ) { hit = 1.0; break; } float s = max( 0.05, ( o.z - z ) * 0.42 ); v.xy -= o.xy / ( q * q + 0.6 ) * s * 0.055; v = normalize( v ); o += v * s; }
        float q = length( o.xy ), a = atan( o.y, o.x ), deep = clamp( - o.z / 5.0, 0.0, 1.0 ), w = spin * t;
        // the grid of space, dragged round and inward
        float g = log( q + 0.25 ) * 5.2 + t * 0.35 * lit, h = a * 3.8197 - w * 1.1 / ( 0.5 + q * 0.42 ) , lines = max( grid( g ), grid( h ) ) * smoothstep( 0.25, 1.3, q );
        col = mix( cb * 0.05, vec3( 0.004, 0.004, 0.014 ), deep ) + mix( cb, ca, smoothstep( 0.0, 0.6, deep ) ) * lines * ( 0.30 - 0.16 * deep ) * ( 0.75 + 0.5 * lit );
        // the disc of hot matter: brighter where it comes toward the eye
        float s = a - w * 5.0 / ( 0.4 + q ), band = fbm( vec2( q * 2.6 - 1.0, s * 1.2 ) ) * fbm( vec2( q * 5.0, sin( s ) * 3.0 + cos( s ) * 2.0 ) + 3.0 ), disc = smoothstep( core * 0.98, core * 1.25, q ) * smoothstep( r * 0.82, core * 1.3, q );
        vec3 hot = mix( cc, vec3( 1.0, 0.93, 0.8 ), smoothstep( core * 1.9, core * 1.05, q ) ); hot = mix( hot, cb, smoothstep( core * 1.6, r * 0.8, q ) );
        col += hot * disc * band * ( 0.55 + 0.45 * sin( a * 1.0 + 0.6 ) ) * ( 1.35 + 0.55 * min( n, 6.0 ) * lit ) * ( 1.0 + open * 0.8 );
        float ring = exp( - pow( ( q - core * 1.02 ) / 0.07, 2.0 ) ); col += mix( vec3( 1.0, 0.86, 0.66 ), ca, 0.25 ) * ring * ( 0.9 + 0.5 * open );
        col *= smoothstep( core * 0.86, core * 0.97, q ) * 0.985 + 0.015; alpha = 1.0; col *= mix( 1.0, 0.22, 1.0 - max( lit, open ) );
        col *= 0.55 + 0.45 * smoothstep( r, r - 0.5, d0 ); // the rim throws its shadow in
      }
      // round the rim: how many balls are in orbit, out of how many
      float rim = smoothstep( 0.1, 0.05, abs( d0 - r - 0.36 ) ); if ( rim > 0.0 && need > 0.0 ) { float k = fract( ( a0 / 6.28319 ) + 0.25 + 1.0 ), i = 1.0 - k, seg = i * need, on = step( seg, n ), gap = smoothstep( 0.0, 0.06, fract( seg ) ) * smoothstep( 1.0, 0.94, fract( seg ) ); vec3 lamp = mix( ca, cc, n / need ); float all = step( 0.5, open ); lamp = mix( lamp, vec3( 1.0, 0.95, 0.85 ), all * ( 0.5 + 0.5 * sin( t * 10.0 - i * 40.0 ) ) ); col = mix( col, lamp * ( max( on, all ) * 1.05 + 0.10 ), rim * gap ); alpha = max( alpha, rim * gap ); }
      // a jackpot opens it: the pull reaches out over the board, and is seen there
      if ( wide > r + 0.2 && d0 > r + 0.55 ) { float e = smoothstep( wide, wide - 1.6, d0 ), f = fbm( vec2( log( d0 ) * 6.0 + t * 2.2, a0 * 3.0 - spin * t * 1.4 ) ); float k = e * pow( f, 2.0 ) * 0.9 + exp( - pow( ( d0 - wide ) / 0.16, 2.0 ) ) * 0.5; col = mix( cb, ca, f ) * k; alpha = min( 0.62, k ); }
      col += vec3( 1.0, 0.9, 0.78 ) * flash * exp( - pow( ( d0 - ( 1.0 - flash ) * 12.0 ) / 0.9, 2.0 ) ); alpha = max( alpha, flash * exp( - pow( ( d0 - ( 1.0 - flash ) * 12.0 ) / 0.9, 2.0 ) ) );
      gl_FragColor = vec4( col, alpha );`, { pars: `uniform float r, core, spin, n, need, open, lit, flash, wide; uniform vec3 ca, cb, cc;
      float dip( float q ) { return -2.1 * max( 0.0, 1.0 / ( q * q * 0.35 + 0.25 ) - 1.0 / ( r * r * 0.35 + 0.25 ) ); }
      float grid( float x ) { float f = abs( fract( x ) - 0.5 ), w = max( fwidth( x ), 0.001 ); return smoothstep( 0.5 - max( 0.06, w * 1.3 ), 0.5, f ) * smoothstep( 0.9, 0.25, w ); }` });
    q.position.set(d.x, d.y, 0.012); inlay(c, d.x, d.y, d.r + 0.1, 0.24); inlay(c, d.x, d.y, d.r + 0.66, 0.2);
    // a ball it swallows goes round the core once more, drawn out long and thin, and is gone
    const lost = [0, 1, 2].map(() => { const g = new THREE.Mesh(c.ballGeo, c.S.chrome); g.visible = false; c.group.add(g); return { g, u: 1, a: 0, q: 0 }; }); let turn = 0;
    let on = 0; return {
      poke(id, e) { if (id !== d.id + 'Core' || e.x === undefined) return; const o = lost[turn = (turn + 1) % 3]; o.u = 0; o.a = Math.atan2(e.y - d.y, e.x - d.x); o.q = Math.hypot(e.x - d.x, e.y - d.y); },
      update(dt, sim, fx, t) { for (const o of lost) { o.g.visible = o.u < 1; if (o.u >= 1) continue; o.u += dt / 0.5; const w = Math.min(1, o.u), q = o.q * (1 - w) ** 0.7, a = o.a + d.spin * (3.2 * w + 6.5 * w * w), k = (1 - w) ** 0.75, long = 1 + 1.9 * w; o.g.position.set(d.x + Math.cos(a) * q, d.y + Math.sin(a) * q, 0.62 - 0.5 * w); o.g.rotation.set(0, 0, a + Math.PI / 2); o.g.scale.set(Math.max(0.01, k * long), Math.max(0.01, k / Math.sqrt(long)), Math.max(0.01, k * 0.8)); }
        const f = sim.field(d.id); u.t.value = t % 600; u.n.value = ease(u.n.value, on, dt, 9); u.lit.value = ease(u.lit.value, f?.on ? 1 : 0, dt, 5); u.wide.value = ease(u.wide.value, f?.on && f.r > d.r + 0.5 ? f.r : d.r, dt, 5); u.open.value = ease(u.open.value, f?.on && f.r > d.r + 0.5 ? 1 : 0, dt, 5); u.flash.value = Math.max(0, u.flash.value - dt * 1.5); },
      signal(name, e) { if (name === 'orbit') on = e.n; else if (name === 'win') { on = 0; u.flash.value = 1; } else if (name === 'roll' || name === 'over') on = 0; }, fresh() { on = 0; u.flash.value = 0; for (const o of lost) { o.u = 1; o.g.visible = false; } },
    };
  },
  // Antigravity: a shaft of light with arrows running up it, a coil at its foot and a lens at its head
  stream(d, c) {
    if (d.style?.look === 'bubbles') return bubbles(d, c); const { x, y, w, h } = d, up = Math.sign(d.v), k = d.color ?? c.pal.b, u = { hw: { value: w / 2 }, hh: { value: h / 2 }, n: { value: 0 }, ca: col(k), v: { value: d.v / 20 }, hurry: { value: 1 } };
    const q = lit(c, new THREE.PlaneGeometry(w + 0.3, h), u, `
      float x = p.x / hw, y = p.y * sign( v ), a = abs( x ), ends = smoothstep( - hh, - hh + 1.4, y ) * smoothstep( hh, hh - 3.4, y ), run = t * abs( v ) * hurry;
      float wall = exp( - pow( ( a - 0.94 ) / 0.05, 2.0 ) ) * 0.62, body = ( 1.0 - a * a * 0.6 ) * 0.10 * step( a, 1.0 ); float s = fract( ( y + a * hw * 0.8 - run ) / 2.6 ), arrow = smoothstep( 0.62, 0.7, s ) * smoothstep( 0.92, 0.72, s ) * step( a, 0.72 ) * 0.42;
      float dust = 0.0; for ( int i = 0; i < 3; i ++ ) { float f = float( i ); vec2 g = vec2( ( x + 1.0 ) * ( 2.0 + f ), ( y - run * ( 1.2 + f * 0.45 ) ) * 0.55 ), id = floor( g ); vec2 e = fract( g ) - vec2( 0.2 + 0.6 * hash( id + f ), 0.5 ); dust += step( 0.62, hash( id * 1.7 + f * 9.0 ) ) * smoothstep( 0.1, 0.0, length( e * vec2( 0.55, 0.16 ) ) * 2.4 ); }
      float l = ( wall + body + arrow * ( 0.8 + min( n, 3.0 ) * 0.25 ) + dust * 0.55 * step( a, 0.9 ) ) * ends; gl_FragColor = vec4( mix( ca, vec3( 1.0 ), clamp( dust * 0.5, 0.0, 0.6 ) ) * l * 0.95, 1.0 );`, { add: true, pars: 'uniform float hw, hh, n, v, hurry; uniform vec3 ca;' });
    q.position.set(x, y, 0.03);
    // the coil that drives it: copper windings between two cheeks, sunk into the board so that balls roll over
    const foot = y - up * h / 2, W = w + 1.5, H = 2.3, coil = c.part(`coil-${w}`, W, H, 44, (g, kind) => {
      const ink = inker(g, kind); ink('#2b3040', 0.3); g.fillRect(0, 0, W, H); ink('#8d97ad', 0.8); box(g, 0.06, 0.06, W - 0.12, H - 0.12, 0.3); g.lineWidth = 0.1; g.stroke();
      for (let i = 0; i < 9; i++) { const yy = 0.42 + i * (H - 0.84) / 8; ink(i % 2 ? '#d9894a' : '#b9682e', 0.72); g.lineWidth = 0.13; g.beginPath(); g.moveTo(0.55, yy); g.quadraticCurveTo(W / 2, yy + 0.16, W - 0.55, yy); g.stroke(); }
      for (const s of [0.05, 0.95]) { ink('#aab4c8', 0.95); box(g, W * s - 0.16, 0.2, 0.32, H - 0.4, 0.12); g.fill(); } for (const [a, b] of [[0.28, 0.28], [W - 0.28, 0.28], [0.28, H - 0.28], [W - 0.28, H - 0.28]]) { ink('#e8edf6', 1); dot(g, a, b, 0.11); g.fill(); ink('#3a4152', 0.4); dot(g, a, b, 0.045); g.fill(); }
    }, { depth: 0.045, thick: 0.01, bevel: 0.04, flat: true, alpha: roundRectAt(W, H, 0.34) }, { metalness: 0.55, roughness: 0.34 }); coil.position.set(x, foot + up * 0.55, 0.006); if (up < 0) coil.rotation.z = Math.PI; c.fixed(coil);
    let n = 0; return { update(dt, sim, fx, t) { const f = sim.field(d.id); u.t.value = t % 600; n = ease(n, f?.n ?? 0, dt, 6); u.n.value = n; }, fresh() { n = 0; } };
  },
  // A string of light, a finger above the board. It trembles when a ball has broken it, and above the ball it is dark for that moment
  string(d, c) {
    const dx = d.x1 - d.x, dy = d.y1 - d.y, L = Math.hypot(dx, dy), k = d.color ?? SPECTRUM[(d.n ?? 0) % 8], u = { hl: { value: L / 2 }, on: { value: 0 }, hit: { value: 0 }, wob: { value: 0 }, cut: { value: 0 }, at: { value: 0 }, beat: { value: 0 }, all: { value: 0 }, ph: { value: (d.n ?? 0) * 1.7 }, ca: col(k) };
    const q = lit(c, new THREE.PlaneGeometry(2.4, L), u, `
      float y = p.y, v = ( y + hl ) / ( 2.0 * hl ), sway = sin( v * 9.4248 ) * sin( t * 47.0 + ph ) * wob * 0.17 + sin( v * 3.1416 ) * sin( t * 31.0 + ph ) * wob * 0.12, x = abs( p.x - sway ), w = max( 0.05, fwidth( p.x ) * 0.9 );
      float k = 0.34 + on * ( 0.75 + 0.35 * sin( t * 6.5 ) ) + hit * 1.3 + all * ( 0.15 + beat * 1.1 ), shade = 1.0 - 0.93 * cut * smoothstep( at - 0.1, at + 0.35, y ), ends = smoothstep( 0.0, 0.2, y + hl ) * smoothstep( 0.0, 0.3, hl - y );
      float core = exp( - x * x / ( w * w ) ) * 0.05 / w, halo = exp( - x * 4.6 ) * 0.20 + exp( - x * 1.9 ) * 0.045, run = on * exp( - pow( ( fract( v - t * 0.85 ) - 0.5 ) * 7.0, 2.0 ) ) * 0.9, live = min( 1.0, on + hit + all * beat );
      vec3 col = mix( ca, vec3( 1.0 ), 0.72 * live ) * core * ( k + run ) + ca * halo * ( k - 0.2 + run ); col += mix( ca, vec3( 1.0 ), 0.5 ) * cut * exp( - dot( vec2( p.x, y - at ), vec2( p.x, y - at ) ) * 3.2 ) * 0.9;
      gl_FragColor = vec4( col * shade * ends * smoothstep( 1.2, 0.7, abs( p.x ) ), 1.0 );`, { add: true, order: 6, pars: 'uniform float hl, on, hit, wob, cut, at, beat, all, ph; uniform vec3 ca;' });
    q.position.set((d.x + d.x1) / 2, (d.y + d.y1) / 2, 0.62); q.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
    // the lens it comes from, let into the board
    const lens = c.part('stringLens', 0.9, 0.9, 60, (g, kind) => { const ink = inker(g, kind); ink('#c9a24a', 0.8); dot(g, 0.45, 0.45, 0.42); g.fill(); ink('#6a4d1c', 0.4); dot(g, 0.45, 0.45, 0.31); g.fill(); ink('#f7ecd0', 0.7); dot(g, 0.45, 0.45, 0.24); g.fill(); ink('#ffffff', 1); dot(g, 0.38, 0.38, 0.07); g.fill(); }, { depth: 0.05, thick: 0.01, bevel: 0.03, flat: true, alpha: discAt(0.45, 0.45, 0.43) }, { metalness: 0.5, roughness: 0.25 }); lens.position.set(d.x, d.y - 0.12, 0.01); c.fixed(lens);
    let want = false, party = 0; return {
      update(dt, sim, fx, t) { u.t.value = t % 600; u.on.value = ease(u.on.value, want ? 1 : 0, dt, want ? 7 : 12); u.hit.value = Math.max(0, u.hit.value - dt * 2.6); u.wob.value *= Math.exp(-dt * 3.4); u.cut.value = Math.max(0, u.cut.value - dt * 11); u.beat.value *= Math.exp(-dt * 7); u.all.value = ease(u.all.value, party, dt, 5); },
      signal(name, e) { if (name === 'tune') want = e.want === d.n; else if (name === 'note' && e.n === d.n) { u.wob.value = Math.min(1.4, u.wob.value + (e.hit ? 1.2 : 0.55)); u.hit.value = Math.max(u.hit.value, e.hit ? 1 : 0.16); if (e.x !== undefined) { u.cut.value = 1; u.at.value = ((e.x - d.x) * dx + (e.y - d.y) * dy) / L - L / 2; } } else if (name === 'win') { want = false; party = 1; u.hit.value = 1; u.wob.value = 1.4; } else if (name === 'over') party = 0; else if (name === 'beat') { if ((e.step + (d.n ?? 0)) % 2 === 0 || e.step % 8 === 0) u.beat.value = 1; } },
      fresh() { want = false; party = 0; for (const k of ['on', 'hit', 'wob', 'cut', 'beat', 'all']) u[k].value = 0; },
    };
  },
  // The score: a lamp for every note of the tune, line after line, set into the wood
  score(d, c) {
    const dx = d.x1 - d.x, dy = d.y1 - d.y, L = Math.hypot(dx, dy), N = d.lines * d.notes, u = { L: { value: L }, n: { value: N }, per: { value: d.notes }, done: { value: 0 }, on: { value: 1 }, all: { value: 0 }, beat: { value: 0 }, ca: col(null, c.pal.b), cb: col(null, c.pal.c) };
    const q = lit(c, new THREE.PlaneGeometry(L + 0.8, 0.9), u, `
      float s = ( p.x + L * 0.5 ) / L * n, i = floor( s ); if ( i < 0.0 || i >= n ) discard; float bar = floor( i / per ), k = ( i + 0.5 ) / n * L - L * 0.5, a = length( vec2( p.x - k, p.y ) ), r = 0.27, w = fwidth( a );
      float lamp = smoothstep( r + w, r - w, a ), rim = smoothstep( r + 0.1 + w, r + 0.1 - w, a ) - lamp, lit = step( i + 0.5, done ), next = step( abs( i - done ), 0.5 ) * ( 0.35 + 0.45 * sin( t * 6.5 ) ) * on;
      float chase = all * ( 0.25 + 0.75 * step( 0.5, fract( ( i - floor( t * 8.3 ) ) / 4.0 ) ) * ( 0.4 + beat ) ); vec3 c = mix( ca, cb, step( bar + 1.0, floor( done / per ) + 0.01 ) ); c = mix( c, hue( i / n ), all ); float v = max( max( lit * 0.95, max( 0.0, next ) ), chase ), dome = 0.55 + 0.6 * smoothstep( 0.3, 0.0, length( vec2( p.x - k + 0.08, p.y - 0.08 ) ) );
      vec3 col = mix( vec3( 0.045, 0.035, 0.05 ) + 0.10 * smoothstep( 0.16, 0.0, length( vec2( p.x - k + 0.09, p.y - 0.1 ) ) ), c * dome * 1.15, clamp( v, 0.0, 1.0 ) ) * lamp + vec3( 0.42, 0.31, 0.14 ) * rim * 0.8; gl_FragColor = vec4( col, max( lamp, rim ) );`,
      { pars: `uniform float L, n, per, done, on, all, beat; uniform vec3 ca, cb; vec3 hue( float h ) { return clamp( abs( mod( h * 6.0 + vec3( 0.0, 4.0, 2.0 ), 6.0 ) - 3.0 ) - 1.0, 0.0, 1.0 ) * 0.8 + 0.2; }` });
    q.position.set((d.x + d.x1) / 2, (d.y + d.y1) / 2, 0.03); q.rotation.z = Math.atan2(dy, dx); let party = 0;
    return { update(dt, sim, fx, t) { u.t.value = t % 600; u.beat.value *= Math.exp(-dt * 7); u.all.value = ease(u.all.value, party, dt, 6); }, signal(name, e) { if (name === 'tune') { u.done.value = e.line * d.notes + e.pos; u.on.value = e.want >= 0 ? 1 : 0; } else if (name === 'win') { party = 1; u.done.value = N; u.on.value = 0; } else if (name === 'over') { party = 0; u.done.value = 0; } else if (name === 'beat') u.beat.value = 1; }, fresh() { party = 0; u.done.value = 0; u.all.value = 0; } };
  },
  // One of two doors in space: a shaft of light that goes into the board, much deeper than the machine is
  portal(d, c) {
    const r = d.r, a = (d.face ?? 90) * Math.PI / 180, u = { r: { value: r }, flow: { value: d.exit ? -1 : 1 }, flash: { value: 0 }, fx: { value: Math.cos(a) }, fy: { value: Math.sin(a) }, ca: col(d.color, c.pal.b) };
    const q = lit(c, new THREE.CircleGeometry(r + 2.6, 64), u, `
      float d0 = length( p ), a0 = atan( p.y, p.x ), w = fwidth( d0 ), n = fbm( vec2( a0 * 2.0 + sin( a0 ) * 1.5, d0 * 1.6 - t * 1.6 * flow ) ), edge = r - 0.12 + ( n - 0.5 ) * 0.22, in0 = smoothstep( edge + w, edge - w, d0 ); vec3 col = vec3( 0.0 ); float al = 0.0;
      if ( in0 > 0.0 ) { vec2 v = normalize( p - eye.xy ) * length( p - eye.xy ) / eye.z; float A = dot( v, v ), B = dot( p, v ), C = d0 * d0 - r * r, z = ( - B + sqrt( max( 0.0, B * B - A * C ) ) ) / max( A, 1e-5 ); z = min( z, 60.0 ); vec2 h = p + v * z; float q = atan( h.y, h.x ), deep = 1.0 - exp( - z / 9.0 ), s = log( z + 1.0 ) * 2.2 - t * 1.5 * flow;
        float ring = pow( 0.5 + 0.5 * sin( s * 6.2832 ), 6.0 ), arm = pow( 0.5 + 0.5 * sin( q * 3.0 + s * 3.0 + n * 2.0 ), 3.0 ); col = ca * ( 0.05 + ring * 0.42 * ( 1.0 - deep * 0.55 ) + arm * 0.30 * deep ) + mix( ca, vec3( 1.0 ), 0.6 ) * pow( deep, 5.0 ) * 0.85; col += ca * flash * ( 0.25 + ring * 0.8 ); al = in0; }
      float rim = exp( - pow( ( d0 - edge ) / 0.085, 2.0 ) ), out0 = smoothstep( edge, edge + 0.1, d0 ), wisps = out0 * pow( n, 2.0 ) * exp( - ( d0 - r ) * 1.7 ) * 0.75, jet = out0 * smoothstep( 0.55, 1.0, dot( p / d0, vec2( fx, fy ) ) ) * exp( - ( d0 - r ) * 1.1 ) * ( 0.18 + flash * 1.1 ) * ( 0.6 + 0.8 * n );
      col += mix( ca, vec3( 1.0 ), 0.55 ) * rim * ( 0.8 + flash ); al = max( al, rim ); float o = wisps + jet; col = mix( col, ca * 1.1, clamp( o, 0.0, 1.0 ) * ( 1.0 - al ) ); al = max( al, min( 0.85, o ) ); gl_FragColor = vec4( col, al );`, { pars: 'uniform float r, flow, flash, fx, fy; uniform vec3 ca;' });
    q.position.set(d.x, d.y, 0.02); inlay(c, d.x, d.y, r + 0.08, 0.2);
    return { update(dt, sim, fx, t) { u.t.value = t % 600; u.flash.value = Math.max(0, u.flash.value - dt * 4); }, signal(name, e) { if (name === 'portal' && (e.id === d.id || e.id === d.to)) u.flash.value = 1; }, fresh() { u.flash.value = 0; } };
  },
  // Flames out of an iron grate. Two sheets, one behind the balls and a thin one before them: a ball in the fire is in it
  burner(d, c) {
    const { x, y, w, h } = d, u = { W: { value: w / 2 + 0.35 }, H: { value: h }, blast: { value: 0 }, run: { value: 0 }, front: { value: 0 }, seed: { value: x * 0.37 } }, W = w + 3.4, HH = h * 1.75;
    const body = `
      vec2 q = vec2( p.x, p.y + ${(HH / 2).toFixed(2)} ); float H1 = H * ( 0.94 + 0.42 * blast ), a = sheet( q, W, H1, seed, run ), b = sheet( q * vec2( -1.0, 1.0 ), W * 0.74, H1 * 0.7, seed + 3.7, run * 1.23 ), k = mix( a * 0.62 + b * 0.75, a * b * 0.9 + a * 0.12, front );
      vec3 col = flame( k * ( 1.25 + 0.5 * blast ) ); float e = 0.0; for ( int i = 0; i < 3; i ++ ) { float f = float( i ); vec2 g = vec2( q.x * ( 0.62 + f * 0.13 ) + sin( q.y * 0.9 + f * 2.0 ) * 0.22 + seed, q.y * 0.42 - run * ( 0.8 + f * 0.3 ) ), id = floor( g ), o = fract( g ) - vec2( 0.25 + 0.5 * hash( id + f ), 0.5 ); e += step( 0.55 - blast * 0.25, hash( id * 1.3 + f * 5.0 ) ) * smoothstep( 0.07, 0.0, length( o * vec2( 1.0, 0.5 ) ) ); }
      col += vec3( 1.0, 0.45, 0.10 ) * e * smoothstep( W * 1.25, W * 0.4, abs( q.x ) ) * smoothstep( 0.4, 1.6, q.y ) * smoothstep( ${HH.toFixed(2)}, H, q.y ) * ( 1.0 - front ) * 1.1; col += vec3( 1.0, 0.24, 0.03 ) * 0.16 * exp( - dot( vec2( q.x / W, ( q.y - H * 0.28 ) / H ), vec2( q.x / W, ( q.y - H * 0.28 ) / H ) ) * 2.6 ) * ( 1.0 - front );
      vec2 m = vec2( ${(W / 2).toFixed(2)} - abs( p.x ), ${(HH / 2).toFixed(2)} - p.y ); gl_FragColor = vec4( col * smoothstep( 0.0, 0.6, min( m.x, m.y ) ), 1.0 );`, o = { add: true, pars: `uniform float W, H, blast, run, front, seed; ${FIRE}` };
    const back = lit(c, new THREE.PlaneGeometry(W, HH), u, body, { ...o, order: 2 }), u2 = { W: u.W, H: u.H, blast: u.blast, run: u.run, front: { value: 1 }, seed: { value: u.seed.value + 5.3 } }, fore = lit(c, new THREE.PlaneGeometry(W, HH), u2, body, { ...o, order: 6 }); back.position.set(x, y + HH / 2, 0.035); fore.position.set(x, y + HH / 2, 1.34);
    // the grate: cast iron, glowing between its bars
    const GW = w + 1.5, GH = 1.7, bars = Math.round(GW / 0.62), hot = { k: { value: 1 } }, glow = lit(c, new THREE.PlaneGeometry(GW - 0.5, 1.0), hot, 'float n = fbm( p * 1.6 + vec2( t * 0.15, - t * 0.35 ) ); gl_FragColor = vec4( vec3( 1.0, 0.30, 0.05 ) * ( 0.35 + 0.9 * n ) * k + vec3( 1.0, 0.75, 0.35 ) * smoothstep( 0.58, 0.8, n ) * 0.7 * k, 1.0 );', { order: 1, pars: 'uniform float k;' }); glow.position.set(x, y - 0.35, 0.02);
    const grate = c.part(`grate-${w}`, GW, GH, 44, (g, kind) => { const ink = inker(g, kind); ink('#3a302b', 0.75); g.fillRect(0, 0, GW, GH); ink('#6d5a4c', 1); box(g, 0.08, 0.08, GW - 0.16, GH - 0.16, 0.16); g.lineWidth = 0.1; g.stroke(); for (const k of [0.32, GW - 0.32]) for (const v of [0.32, GH - 0.32]) { ink('#a08a72', 1); dot(g, k, v, 0.11); g.fill(); } g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < bars; i++) { box(g, 0.62 + i * (GW - 1.24) / bars + 0.09, 0.42, (GW - 1.24) / bars - 0.18, GH - 0.84, 0.12); g.fill(); } g.globalCompositeOperation = 'source-over'; }, { depth: 0.05, thick: 0.012, bevel: 0.04, flat: true }, { metalness: 0.6, roughness: 0.5 }); grate.position.set(x, y - 0.35, 0.03); c.fixed(grate);
    let blow = 0; return { update(dt, sim, fx, t) { const f = fx.win ? 1 : blow; u.blast.value = ease(u.blast.value, f, dt, f > u.blast.value ? 6 : 1.6); u.run.value = (u.run.value + dt * (1.55 + 1.5 * u.blast.value)) % 500; hot.t.value = t % 600; hot.k.value = 0.75 + 0.5 * u.blast.value + 0.1 * Math.sin(t * 9); }, signal(name, e) { if (name === 'blow') blow = e.on ? 1 : 0; }, fresh() { blow = 0; u.blast.value = 0; } };
  },
  // A slab of ice over what lies under it. Hot balls thin it and crack it; gone, it falls apart, and later grows back from its edges
  ice(d, c) {
    const { x, y, w, h, roof } = d, b = 0.13, top = h / 2 + w / 2 * roof, H = h / 2 + top, s = new THREE.Shape([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [0, top], [-w / 2, h / 2]].map(q => new THREE.Vector2(...q))), DEEP = 1.16;
    const glass = new THREE.MeshPhysicalMaterial({ color: '#d8f2ff', metalness: 0, roughness: 0.1, transparent: true, opacity: 0.34, envMap: c.S.chrome.envMap, envMapIntensity: 1.5, clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false }), g = new THREE.Group(); g.position.set(x, y, 0.06); c.group.add(g);
    const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: DEEP - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b * 0.4, bevelSegments: 3 }).translate(0, 0, b), glass); slab.renderOrder = 5; g.add(slab);
    const u = { k: { value: 1 }, grow: { value: 1 }, hit: { value: new THREE.Vector3() }, crack: { value: 0 }, flash: { value: 0 }, box: { value: new THREE.Vector2(w / 2, h / 2) }, roof: { value: roof } }, face = lit(c, new THREE.PlaneGeometry(w + 0.1, H).translate(0, (top - h / 2) / 2, 0), u, `
      float over = min( min( box.x - abs( p.x ), p.y + box.y ), ( box.y + ( box.x - abs( p.x ) ) * roof - p.y ) * 0.95 ); if ( over < 0.0 ) discard; vec2 v = ( p - eye.xy ) / eye.z; vec3 col = vec3( 0.0 ); float al = 0.0, melt = 1.0 - k;
      float front = smoothstep( grow * 4.6 + 0.1, grow * 4.6 - 0.6, over + ( fbm( p * 2.2 ) - 0.5 ) * 1.2 ); // it grows in from the edge
      for ( int i = 0; i < 4; i ++ ) { float f = float( i ), z = 0.12 + f * 0.27; vec2 q = p + v * z; // look into it: veins and bubbles at four depths
        float c1 = vein( q * ( 0.42 + f * 0.08 ) + f * 5.7 ), c2 = vein( q * 1.15 + f * 3.1 + 9.0 ), away = 1.0 - f * 0.2, sharp = smoothstep( 0.075 + 0.05 * melt, 0.0, c1 ) * ( 0.35 + 0.9 * melt ) + smoothstep( 0.05, 0.0, c2 ) * smoothstep( 0.25, 0.9, melt + crack * 0.3 ) * 0.7; vec2 cell = floor( q * 2.6 + f * 11.0 ), o = fract( q * 2.6 + f * 11.0 ) - 0.3 - 0.4 * hash( cell ); float bub = step( 0.72, hash( cell + 3.3 ) ) * smoothstep( 0.16, 0.10, length( o ) ) * 0.35;
        col += vec3( 0.75, 0.93, 1.0 ) * ( sharp * 0.5 + bub ) * away; al += ( sharp * 0.4 + bub * 0.5 ) * away; }
      float frost = pow( fbm( p * 1.4 + 2.0 ), 1.6 ) * ( 0.95 - 0.75 * melt ) + smoothstep( 0.65, 0.0, over ) * ( 0.62 - 0.4 * melt ), fine = noise( p * 14.0 ) * 0.5 + noise( p * 27.0 ) * 0.5; frost *= 0.7 + 0.6 * fine; col += vec3( 0.55, 0.78, 0.92 ) * frost; al += frost * 0.85 + 0.12 * k;
      float wet = smoothstep( 0.62, 0.8, noise( vec2( p.x * 2.6, p.y * 0.5 + t * 0.55 ) ) ) * melt; col += vec3( 0.7, 0.9, 1.0 ) * wet * 0.22; al += wet * 0.1;
      float dh = length( p - hit.xy ); col += flame( hit.z * exp( - dh * dh * 0.9 ) * 1.25 ) + vec3( 1.0, 0.30, 0.05 ) * 0.10 * melt; al = clamp( al, 0.0, 0.9 ) * front + hit.z * exp( - dh * dh * 0.9 ) * 0.4; col += vec3( 0.8, 0.95, 1.0 ) * flash * 0.8; al += flash * 0.5; gl_FragColor = vec4( col, clamp( al, 0.0, 0.94 ) );`,
      { order: 5, pars: `uniform float k, grow, crack, flash, roof; uniform vec3 hit; uniform vec2 box; ${FIRE}\nfloat vein( vec2 q ) { vec2 i = floor( q ), f = fract( q ); float a = 8.0, b = 8.0; for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) { vec2 g = vec2( float( x ), float( y ) ), o = g + vec2( hash( i + g ), hash( i + g + 17.3 ) ) - f; float e = length( o ); if ( e < a ) { b = a; a = e; } else if ( e < b ) b = e; } return b - a; }` });
    face.position.set(x, y, 0.06 + DEEP + 0.012);
    const N = 34, bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.62, 0).scale(1, 0.62, 0.45), glass.clone(), N), puffs = steam(c), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), P = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, w: 0, k: 1 })); bits.material.opacity = 0.62; bits.visible = false; bits.frustumCulled = false; bits.renderOrder = 6; c.group.add(bits);
    let k = 1, on = true, fall = 9, grow = 1, wait = 0; const show = () => { slab.visible = face.visible = on; };
    return {
      update(dt, sim, fx, t) {
        u.t.value = t % 600; u.hit.value.z = Math.max(0, u.hit.value.z - dt * 1.5); u.flash.value = Math.max(0, u.flash.value - dt * 3); u.crack.value = ease(u.crack.value, 0, dt, 0.5); u.k.value = ease(u.k.value, k, dt, 5); grow = Math.min(1, grow + dt / 1.3); u.grow.value = grow; glass.opacity = (0.16 + 0.2 * u.k.value) * grow; const deep = 0.42 + 0.58 * u.k.value; slab.scale.z = deep; face.position.z = 0.06 + DEEP * deep + 0.012; puffs.update(dt); wait -= dt;
        if (on && u.hit.value.z > 0.35 && wait < 0) { wait = 0.09; puffs.add(x + u.hit.value.x + (Math.random() - 0.5), y + u.hit.value.y, 0.55 + Math.random() * 0.4); }
        if (fall < 1.6) { fall += dt; for (let i = 0; i < N; i++) { const o = P[i]; o.vy -= 420 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z = Math.min(1.5, o.z + o.vz * dt); q4.setFromEuler(e3.set(o.r + fall * o.w, o.r * 2 + fall * o.w * 0.7, o.r * 3)); bits.setMatrixAt(i, m4.compose(v3.set(o.x, o.y, o.z), q4, s3.setScalar(o.k * Math.max(0, 1 - fall / 1.5)))); } bits.instanceMatrix.needsUpdate = true; } else bits.visible = false;
      },
      signal(name, e) {
        if (name === 'melt') {
          k = e.k; if (e.freeze) { on = true; grow = 0; u.k.value = 1; u.hit.value.z = 0; show(); return; } if (e.x !== undefined) { u.hit.value.set(e.x - x, Math.max(-h / 2, Math.min(top, e.y - y - 0.45)), Math.min(1.3, 0.5 + (e.q ?? 0.5) * 0.7)); for (let i = 0; i < 3; i++) puffs.add(e.x + (Math.random() - 0.5) * 1.4, e.y - 0.3, 0.7 + Math.random() * 0.6); }
          if (k <= 0 && on) { on = false; show(); fall = 0; bits.visible = true; for (const o of P) { o.x = x + (Math.random() - 0.5) * w; o.y = y - h / 2 + Math.random() * H * 0.8; o.z = 0.3 + Math.random() * 0.8; o.vx = (o.x - x) * 9 + (Math.random() - 0.5) * 60; o.vy = 30 + Math.random() * 110; o.vz = Math.random() * 3; o.r = Math.random() * 7; o.w = 4 + Math.random() * 10; o.k = 0.5 + Math.random() * 1.1; } for (let i = 0; i < 9; i++) puffs.add(x + (Math.random() - 0.5) * w, y + (Math.random() - 0.3) * h, 1.2 + Math.random()); }
        } else if (name === 'strike') { u.crack.value = 1; u.flash.value = 0.5; }
      },
      fresh() { on = true; k = 1; grow = 1; fall = 9; bits.visible = false; u.k.value = 1; u.hit.value.z = u.flash.value = 0; puffs.clear(); show(); },
    };
  },
  // The hammer: an iron head on a long arm, thrown by a cam. It hangs over the anvil in front of the balls and falls when a hot one lies there
  hammer(d, c) {
    const to = c.layout.decor.find(q => q.id === d.of), S = -Math.sign(d.side), tx = to.x - d.x, ty = to.y + 2.55 - d.y, L = Math.hypot(tx, ty), low = Math.atan2(ty, Math.abs(tx)), high = low + 0.95, g = new THREE.Group(); g.position.set(d.x, d.y, 0); g.scale.x = S; c.group.add(g); const swing = new THREE.Group(); g.add(swing);
    const AW = L + 0.6, arm = c.part(`hammerArm-${L.toFixed(1)}`, AW, 1.0, 48, (q, kind) => { const ink = inker(q, kind); ink('#4a4642', 0.7); q.fillRect(0, 0, AW, 1); ink('#77706a', 1); box(q, 0.05, 0.05, AW - 0.1, 0.9, 0.3); q.lineWidth = 0.12; q.stroke(); q.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 4; i++) { dot(q, 1.35 + i * (AW - 2.6) / 3.4, 0.5, 0.2 - i * 0.012); q.fill(); } q.globalCompositeOperation = 'source-over'; }, { depth: 0.1, thick: 0.2, bevel: 0.07, alpha: roundRectAt(AW, 1.0, 0.42) }, { metalness: 0.85, roughness: 0.36 }); arm.position.set(AW / 2 - 0.45, 0, 1.42); swing.add(arm);
    const HW = 2.0, HH = 2.9, head = c.part('hammerHead', HW, HH, 52, (q, kind) => { const ink = inker(q, kind); ink('#3b3734', 0.7); q.fillRect(0, 0, HW, HH); ink('#c9973f', 1); q.fillRect(0, 0.34, HW, 0.3); q.fillRect(0, HH - 0.86, HW, 0.3); ink('#8d8680', 1); q.fillRect(0, HH - 0.4, HW, 0.4); ink('#ff9a4a', 0.9); write(q, '鍛', HW / 2, HH / 2 - 0.06, 1.05, { max: HW - 0.5 }); for (const a of [0.24, HW - 0.24]) for (const v of [0.49, HH - 0.71]) { ink('#fff1cf', 1); dot(q, a, v, 0.075); q.fill(); } }, { depth: 0.12, thick: 0.34, bevel: 0.13, alpha: roundRectAt(HW, HH, 0.2) }, { metalness: 0.7, roughness: 0.34 }); head.position.set(L, 0, 1.4); head.scale.x = S; swing.add(head);
    const hub = c.cast(new THREE.Mesh(spun([[0, 0.34], [0.3, 0.32], [0.42, 0.22], [0.5, 0.2], [0.72, 0.16], [0.8, 0.06], [0.8, -0.5]], 32).translate(0, 0, 1.6), c.S.brass)); g.add(hub); const post = c.cast(new THREE.Mesh(spun([[0, 1.3], [0.34, 1.3], [0.42, 1.2], [0.42, 0]], 20), c.S.trim)); g.add(post);
    let a = high, v = 0, at = 9, struck = false; return {
      update(dt) { at += dt; if (at < 0.6) { v -= 60 * dt; a += v * dt; if (a < low) { a = low; v = Math.abs(v) > 2 ? -v * 0.22 : 0; } } else if (a < high) { const u = (at - 0.6) * 3.2; a = Math.min(high, low + 0.95 * Math.min(1, (Math.floor(u) + Math.min(1, (u % 1) * 4)) / 6)); } swing.rotation.z = a; head.rotation.z = -a * 1; },
      signal(name, e) { if (name === 'strike' && e.id === d.of) { at = 0; v = -3; } }, fresh() { a = high; at = 9; v = 0; },
    };
  },
  // Makes balls smaller or bigger: two hoops with a cone of light between them. When the rings change places, pistons open or close the lower hoop
  changer(d, c) {
    if (d.style === 'bath') return bath(d, c);
    const R = d.upright ? 0.95 : d.r, B = 0.84, Z = 0.92, TOP = d.upright ? 0.55 : 1.0, LOW = d.upright ? -0.75 : -0.85, g = new THREE.Group(), narrow = R * 0.56, wide = R + (d.upright ? 0.45 : 0.75), at = k => narrow + (wide - narrow) * (k + 1) / 2; g.position.set(d.x, d.y, 0); if (d.upright) g.rotation.z = (d.face ?? 28) * Math.PI / 180 + Math.PI / 2; c.group.add(g);
    const u = { k: { value: -1 }, on: { value: 1 }, flash: { value: 0 }, up: { value: R + 0.05 }, low: { value: at(-1) }, y0: { value: LOW }, y1: { value: TOP }, ca: col(null, c.pal.a), cb: col(null, c.pal.b) };
    const q = lit(c, new THREE.PlaneGeometry(wide * 2 + 1.2, TOP - LOW + 0.5), u, `
      float y = p.y + ( y0 + y1 ) * 0.5, v = clamp( ( y - y0 ) / ( y1 - y0 ), 0.0, 1.0 ), w = mix( low, up, v * v * ( 3.0 - 2.0 * v ) ), a = abs( p.x ) / w, in0 = smoothstep( 1.0, 0.97, a ), ends = smoothstep( y0 - 0.1, y0 + 0.12, y ) * smoothstep( y1 + 0.1, y1 - 0.1, y );
      float edge = exp( - pow( ( a - 1.0 ) * w / 0.055, 2.0 ) ) * 0.55, lane = ( p.x / w * 0.5 + 0.5 ) * 9.0, id = floor( lane ), line = smoothstep( 0.32, 0.0, abs( fract( lane ) - 0.5 ) ), dash = smoothstep( 0.5, 1.0, fract( y * 0.55 + t * 1.5 + hash( vec2( id, 3.0 ) ) ) );
      vec3 ink = mix( ca, cb, k * 0.5 + 0.5 ); float side = ( abs( p.x ) - up * 0.62 ) * k, arrow = 0.0; for ( int i = 0; i < 2; i ++ ) { float f = float( i ); arrow += smoothstep( 0.09, 0.03, abs( side - 0.18 + f * 0.36 + abs( y - ( y0 + y1 ) * 0.5 ) * 0.8 ) ) * ( 0.35 + 0.65 * pow( 0.5 + 0.5 * sin( t * 6.0 + f * 1.6 ), 2.0 ) ); } arrow *= step( abs( y - ( y0 + y1 ) * 0.5 ), 0.42 ) * smoothstep( 0.0, 0.5, abs( k ) );
      float l = ( in0 * ( 0.10 + line * dash * 0.5 + flash * 0.7 * ( 1.0 - a * 0.6 ) ) + edge ) * ends + arrow * 0.8 * in0; gl_FragColor = vec4( mix( ink, vec3( 1.0 ), clamp( flash * 0.5 + arrow * 0.35, 0.0, 0.7 ) ) * l * on, 1.0 );`, { add: true, order: 5, pars: 'uniform float k, on, flash, up, low, y0, y1; uniform vec3 ca, cb;' });
    c.group.remove(q); g.add(q); q.position.set(0, (TOP + LOW) / 2, 0.34); const top = new THREE.Mesh(hoop(R + 0.05, B, 0.085), c.S.trim), low = new THREE.Mesh(hoop(at(-1), B, 0.085), c.S.trim), lamp = c.lampMat(c.pal.a, 0.8), band = new THREE.Mesh(hoop(at(-1) + 0.02, B, 0.045), lamp); for (const m of [top, low, band]) { m.position.z = Z; c.cast(m); g.add(m); } top.position.y = TOP; low.position.y = LOW; band.position.y = LOW + 0.1;
    // pistons on either side: a barrel at the upper hoop, a rod down to the lower one
    const X0 = R + 0.42, arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * X0, TOP, Z); const barrel = c.cast(new THREE.Mesh(spun([[0, 0.16], [0.15, 0.16], [0.17, 0.1], [0.17, -0.9], [0.1, -0.96], [0, -0.96]], 18).rotateX(-Math.PI / 2), c.S.brass)), rod = c.cast(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 10).translate(0, -0.5, 0), c.S.trim)), pin = c.cast(new THREE.Mesh(spun([[0, 0.24], [0.2, 0.22], [0.26, 0.14], [0.26, -0.8], [0, -0.8]], 20), c.S.trim)); a.add(barrel, rod); g.add(a); pin.position.copy(a.position); g.add(pin); return { a, rod, s }; });
    const shape = k => { const w = at(k); low.geometry.set(w); band.geometry.set(w + 0.02); u.low.value = w; for (const { a, rod, s } of arms) { const dx = s * (w + 0.06) - s * X0, dy = LOW - TOP, l = Math.hypot(dx, dy); a.rotation.z = Math.atan2(dx, -dy); rod.scale.y = l; } lamp.color.copy(u.ca.value).lerp(u.cb.value, k * 0.5 + 0.5).multiplyScalar(0.12 + 0.8 * u.on.value); };
    let want = Math.sign(d.by ?? -1), on = d.off ? 0 : 1, k = want; u.on.value = on; shape(k); return {
      update(dt, sim, fx, t) { u.t.value = t % 600; u.flash.value = Math.max(0, u.flash.value - dt * 3.5); const v = u.on.value; u.on.value = ease(v, on, dt, 5); if (Math.abs(k - want) > 0.002 || Math.abs(v - on) > 0.002) { k = ease(k, want, dt, 7); if (Math.abs(k - want) < 0.003) k = want; u.k.value = k; shape(k); } },
      poke(id) { if (id === d.id) u.flash.value = 1; },
      signal(name, e) { if (d.upright) { if (name === 'act') { on = e.to ? 1 : 0; if (e.to) want = e.split > 1 ? -1 : 1; } } else if (name === 'rings') { on = e.on ? 1 : 0; want = Math.sign(d.by) * e.flip; } }, fresh() { want = Math.sign(d.by ?? -1); on = d.off ? 0 : 1; u.flash.value = 0; },
    };
  },
  // A grating in a slide: bars across the way, as far apart as the balls that shall drop through are wide
  grate(d, c) { rods(c, bars(d.x, d.y, d.x1, d.y1, d.fit), d.fit < 0.5 ? c.pal.a : '#dfeef6'); },
  // The lid of a pocket that asks for a size: bars that let the small ones in, or two sprung jaws that only a giant pushes open
  pocket(d, c) {
    if (!d.fit) return; const w = d.hw + 0.2, y = d.y + 0.9, rise = w * Math.tan(11 * Math.PI / 180); if (d.fit > 0) { rods(c, [...bars(d.x - w, y, d.x, y + rise, d.fit), ...bars(d.x, y + rise, d.x + w, y, d.fit).slice(1)], c.pal.a); return; }
    const L = Math.hypot(w, rise), a0 = Math.atan2(rise, w), jaw = c.part(`jaw-${w.toFixed(2)}`, L, 1.24, 60, (g, kind) => { const ink = inker(g, kind); ink('#ff7fb8', 0.55); g.fillRect(0, 0, L, 1.24); for (let i = 0; i < 4; i++) { ink('#ffd0e4', 0.95); g.fillRect(0.14 + i * (L - 0.2) / 4, 0.1, 0.08, 1.04); } }, { depth: 0.05, thick: 0.1, bevel: 0.04 }, { roughness: 0.25, clearcoat: 1 });
    const jaws = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(d.x + s * w, y - 0.07, 0.66); const m = s < 0 ? jaw : jaw.clone(); m.rotation.x = -Math.PI / 2; const f = new THREE.Group(); m.position.set(L / 2, 0, 0); f.add(m); f.scale.x = -s; g.add(f); const pin = c.cast(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.3, 14).rotateX(Math.PI / 2), c.S.trim)); g.add(pin); c.group.add(g); return { g, s }; });
    let a = 0, v = 0; const pose = () => { for (const { g, s } of jaws) g.rotation.z = -s * (a0 - a); }; pose(); return { update(dt) { if (!a && !v) return; const n = Math.max(1, Math.ceil(dt / 0.004)), h = Math.min(dt, 0.05) / n; for (let i = 0; i < n; i++) { v += (-420 * a - 11 * v) * h; a += v * h; if (a < 0) { a = 0; v = Math.abs(v) > 1 ? -v * 0.35 : 0; } } a = Math.min(1.35, a); pose(); }, poke(id) { if (id === d.id) { a = Math.max(a, 0.9); v = 6; } }, fresh() { a = v = 0; pose(); } };
  },
  // A bin whose balls are the score: whatever drops in lies on the pile. When all the bins are full their floors open; in a jackpot everything falls through
  gauge(d, c) {
    const form = c.layout.sizes[d.n], m = c.layout.matter[form], r = m.r ?? BALL_R, s = r / BALL_R, at = pile(d.w, r, d.of), tint = [c.pal.a, '#ffffff', c.pal.b][d.n], N = d.of + 12, balls = new THREE.InstancedMesh(c.ballGeo, c.S.chrome, N); balls.frustumCulled = false; balls.count = 0; c.cast(balls); c.group.add(balls); const dye = new THREE.Color(['#8fe0ff', '#ffffff', '#ffa6d2'][d.n]); for (let i = 0; i < N; i++) balls.setColorAt(i, dye);
    // the plate under it: its letter, and a row of lamps
    const W = d.w + 0.3, H = 1.0, plate = c.part(`bin-${d.n}-${W.toFixed(2)}`, W, H, 60, (g, kind) => { const ink = inker(g, kind); ink('#10222c', 0.45); g.fillRect(0, 0, W, H); ink('#b9ccd6', 0.9); box(g, 0.05, 0.05, W - 0.1, H - 0.1, 0.16); g.lineWidth = 0.09; g.stroke(); ink(tint, 1); write(g, SIZE[d.n], 0.55, H * 0.53, 0.82, { font: '"Arial Black","Helvetica Neue",sans-serif' }); ink('#04090c', 0.1); box(g, 1.0, H / 2 - 0.2, W - 1.22, 0.4, 0.1); g.fill(); }, { depth: 0.08, thick: 0.14, bevel: 0.06, alpha: roundRectAt(W, H, 0.2) }, { roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1, glow: 0.12 }); plate.position.set(d.x, d.y - H / 2 - 0.12, 1.02); c.fixed(plate);
    const BW = W - 1.34, u = { n: { value: 0 }, of: { value: d.of }, W: { value: BW }, all: { value: 0 }, flash: { value: 0 }, ca: col(null, tint) }, row = lit(c, new THREE.PlaneGeometry(BW, 0.3), u, 'float s = ( p.x / W + 0.5 ) * of, i = floor( s ), gap = smoothstep( 0.04, 0.16, fract( s ) ) * smoothstep( 0.96, 0.84, fract( s ) ), on0 = step( i + 0.5, n ), next = step( abs( i - floor( n + 0.01 ) ), 0.5 ) * ( 0.3 + 0.3 * sin( t * 5.0 ) ), chase = all * step( 0.5, fract( ( i - floor( t * 9.0 ) ) / 3.0 ) ); gl_FragColor = vec4( mix( ca * 0.08, mix( ca, vec3( 1.0 ), flash * 0.7 ) * 1.05, clamp( max( max( on0, next * 0.6 ), chase ), 0.0, 1.0 ) ) * gap, 1.0 );', { pars: 'uniform float n, of, W, all, flash; uniform vec3 ca;', order: 4 }); row.position.set(d.x + 0.39, plate.position.y, 1.26);
    const lie = Array.from({ length: d.of }, () => ({ on: false, x: 0, y: 0, tx: 0, ty: 0, vy: 0, t: 9 })), loose = []; at.forEach(([x, y], i) => { lie[i].tx = d.x + x; lie[i].ty = d.y + 0.12 + y; }); let n = 0, moving = true, party = 0; const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
    const set = k => { n = k; lie.forEach((b, i) => { b.on = i < k; b.x = b.tx; b.y = b.ty; b.t = 9; b.vy = 0; }); loose.length = 0; moving = true; };
    return {
      update(dt, sim, fx, t) {
        u.t.value = t % 600; u.n.value = ease(u.n.value, n, dt, 14); u.all.value = party; u.flash.value = Math.max(0, u.flash.value - dt * 3); if (!moving) return; moving = false; let k = 0; const show = (b, i, z = 1) => balls.setMatrixAt(k++, m4.compose(p3.set(b.x, b.y, 0.07 + r), q4.setFromEuler(e3.set(b.y * 1.3 + i, b.x + i * 2, i)), s3.setScalar(s * z)));
        lie.forEach((b, i) => { if (!b.on) return; if (b.t < 1) { moving = true; b.vy -= 400 * dt; b.y += b.vy * dt; const a = Math.min(1, dt * 14); b.x += (b.tx - b.x) * a; if (b.y <= b.ty) { b.y = b.ty; if (b.vy < -30) b.vy *= -0.22; else { b.t = 9; b.x = b.tx; } } } show(b, i); });
        for (let i = loose.length; i--;) { const b = loose[i]; moving = true; b.vy -= 400 * dt; b.y += b.vy * dt; if (b.y < d.y - 0.9) { loose.splice(i, 1); continue; } show(b, i + 7, Math.min(1, Math.max(0, (b.y - d.y + 0.9) / 0.8))); } balls.count = k; balls.instanceMatrix.needsUpdate = true;
      },
      signal(name, e) {
        if (name === 'tubes') {
          if (e.empty) { for (const b of lie) if (b.on) { loose.push({ x: b.x, y: b.y, vy: -Math.random() * 20 }); b.on = false; } n = 0; moving = true; return; } if (e.k === undefined) return set(e.at[d.n]); if (e.k !== d.n) return; u.flash.value = 1; moving = true;
          if (e.big || e.full) { if (loose.length < 11) loose.push({ x: e.x, y: e.y, vy: -40 }); } else { const b = lie[e.at[d.n] - 1]; n = e.at[d.n]; Object.assign(b, { on: true, x: e.x, y: Math.max(e.y, b.ty), vy: -30, t: 0 }); }
        } else if (name === 'win') party = 1; else if (name === 'over') party = 0;
      }, fresh() { party = 0; set(0); },
    };
  },
};
// The bubble bath: a tub with claw feet. What falls in floats up again as a bubble. A duck lives in it
function bath(d, c) {
  const R = d.r, W = R * 2 + 0.7, H = 2.9, tub = c.part(`tub-${R}`, W, H, 48, (g, kind) => {
    const ink = inker(g, kind), side = o => { g.beginPath(); g.moveTo(0.18 + o, 0.36); g.bezierCurveTo(0.24 + o, 1.5, 0.62 + o, H - 0.62 - o, 1.35 + o, H - 0.55 - o); g.lineTo(W - 1.35 - o, H - 0.55 - o); g.bezierCurveTo(W - 0.62 - o, H - 0.62 - o, W - 0.24 - o, 1.5, W - 0.18 - o, 0.36); g.closePath(); };
    for (const s of [0.95, W - 0.95]) { ink('#f2b84a', 0.55); g.beginPath(); g.moveTo(s - 0.3, H - 1.0); g.quadraticCurveTo(s - 0.42, H - 0.3, s - 0.3, H - 0.06); g.lineTo(s + 0.3, H - 0.06); g.quadraticCurveTo(s + 0.42, H - 0.3, s + 0.3, H - 1.0); g.fill(); for (let i = -1; i < 2; i++) { ink('#ffe3a0', 0.85); dot(g, s + i * 0.19, H - 0.13, 0.1); g.fill(); } }
    side(0); ink('#dfe9ee', 0.5); g.fill(); for (let i = 1; i < 6; i++) { side(i * 0.07); ink(['', '#e6eff3', '#edf4f7', '#f3f8fa', '#f8fbfc', '#fcfeff'][i], 0.5 + i * 0.07); g.fill(); } ink('#ffffff', 1); box(g, 0.04, 0.05, W - 0.08, 0.42, 0.2); g.fill(); ink('#c9d9e0', 0.72); box(g, 0.3, 0.44, W - 0.6, 0.07, 0.03); g.fill();
    ink('#2499c9', 1); write(g, 'BUBBLE BATH', W / 2, 1.32, 0.62, { max: W - 1.5, font: '"Arial Black","Helvetica Neue",sans-serif' }); for (const [x, y, q] of [[-1.5, 1.95, 0.13], [-1.1, 2.08, 0.08], [1.35, 1.98, 0.15], [0.95, 2.1, 0.07], [0, 2.02, 0.1]]) { ink('#8fd6f2', 0.98); g.lineWidth = 0.045; dot(g, W / 2 + x, y, q); g.stroke(); }
  }, { depth: 0.16, thick: 0.22, bevel: 0.1, flat: false }, { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06, glow: 0.1 }); tub.position.set(d.x, d.y - H / 2 + 0.05, 1.3); c.fixed(tub);
  const N = 40, foam = c.cast(new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshPhysicalMaterial({ color: '#f4fbff', roughness: 0.22, clearcoat: 1, transparent: true, opacity: 0.82, emissive: '#5fa8c4', emissiveIntensity: 0.12, iridescence: 0.7, iridescenceIOR: 1.3 }), N), true, true); foam.frustumCulled = false; foam.renderOrder = 3; c.group.add(foam);
  const P = Array.from({ length: N }, (_, i) => { const v = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, w = Math.abs(Math.sin(i * 78.233) * 12543.123) % 1, x = (i / (N - 1) - 0.5) * (W - 0.75); return { x, z: 0.32 + w * 0.95, r: 0.16 + v * 0.26 + 0.12 * (1 - Math.abs(x) / (W / 2)), f: v * 6.28, y: 0.02 + v * 0.16 + 0.24 * (1 - (2 * x / W) ** 2) }; }), m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  const duck = new THREE.Group(), Y = c.plastic('#ffd12e', 0.1), O = c.plastic('#ff8a1c', 0.1), ball = new THREE.SphereGeometry(1, 20, 14), bit = (g, m, sx, sy, sz, x, y, z) => { const q = c.cast(new THREE.Mesh(g, m)); q.scale.set(sx, sy, sz); q.position.set(x, y, z); duck.add(q); }; bit(ball, Y, 0.52, 0.34, 0.36, 0, 0.2, 0); bit(ball, Y, 0.3, 0.29, 0.28, 0.3, 0.62, 0); bit(ball, O, 0.17, 0.07, 0.13, 0.6, 0.58, 0); bit(ball, Y, 0.2, 0.13, 0.12, -0.5, 0.36, 0); bit(ball, c.S.cavity, 0.045, 0.055, 0.045, 0.42, 0.7, 0.24); duck.position.set(d.x + (d.x < 0 ? 1 : -1) * R * 0.52, d.y + 0.3, 1.06); if (d.x > 0) duck.rotation.y = Math.PI; c.group.add(duck);
  const first = c.layout.decor.find(q => q.type === 'changer' && q.style === 'bath') === d, pops = first ? bursts(c) : null, y0 = duck.position.y; let stir = 0, dip = 0; return {
    update(dt, sim, fx, t) { stir = Math.max(0, stir - dt * 1.4); pops?.update(dt); const a = 0.03 + stir * 0.16; P.forEach((b, i) => { const w = Math.sin(t * (1.6 + (i % 5) * 0.3) + b.f), e = Math.exp(-((d.x + b.x - dip) ** 2) * 0.7) * stir; foam.setMatrixAt(i, m4.compose(p3.set(d.x + b.x, d.y + b.y + w * a + e * 0.45, b.z), q0, s3.setScalar(b.r * (1 + w * 0.05 + e * 0.3)))); }); foam.instanceMatrix.needsUpdate = true; duck.position.y = y0 + Math.sin(t * 1.9) * (0.05 + stir * 0.2); duck.rotation.z = Math.sin(t * 1.5) * (0.06 + stir * 0.3); },
    poke(id, e) { if (id === d.id) { stir = 1; dip = e.x; } else if (pops && (id === 'pop' || id === 'needle')) pops.add(e.x, e.y, 0.8); }, fresh() { stir = 0; pops?.clear(); },
  };
}
