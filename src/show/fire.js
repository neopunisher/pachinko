// Flames with sharp tongues: sheets that face the eye. The fluid of smoke.js gives them their glow and what blows away from them
import * as THREE from 'three';
import { NOISE, FIRE } from '../odd.js';
const VERT = 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', make = (geo, uniforms, main, pars = '') => { const m = new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: `varying vec2 p;\n${NOISE}\n${FIRE}\n${pars}\nvoid main() {\n${main}\n}` }), q = new THREE.Mesh(geo, m); q.frustumCulled = false; q.renderOrder = 8; return q; };
// a fire W wide to either side and H high, standing at the origin
export function blaze(W, H, seed) {
  const g = new THREE.Group(), u = { k: { value: 0 }, run: { value: seed * 3 }, lean: { value: 0 }, hi: { value: 1 } }, sheets = [[0, -3.5, 1, 1], [3.1, 0.5, 0.82, 0.75], [7.7, 4, 0.7, 0.45]].map(([s, z, size, k]) => { const q = make(new THREE.PlaneGeometry(W * 3.4, H * 1.9).translate(0, H * 0.95, 0), { ...u, seed: { value: seed + s }, part: { value: k } }, `
    float y = max( p.y, 0.0 ), W = ${(W * size).toFixed(2)}, H = ${(H * size).toFixed(2)} * hi; vec2 q = vec2( p.x - lean * y * y / H, p.y ) * 7.0 / ${W.toFixed(2)}; float f = sheet( q, W * 7.0 / ${W.toFixed(2)}, H * 7.0 / ${W.toFixed(2)}, seed, run ), f2 = sheet( q * vec2( -1.7, 1.55 ), W * 9.0 / ${W.toFixed(2)}, H * 8.0 / ${W.toFixed(2)}, seed + 2.3, run * 1.4 );
    float h = f * ( 0.55 + 0.75 * f2 ); gl_FragColor = vec4( flame( h * 1.7 ) * k * part * smoothstep( ${(W * 1.7).toFixed(2)}, ${(W * 1.35).toFixed(2)}, abs( p.x ) ) * smoothstep( ${(H * 1.9).toFixed(2)}, ${(H * 1.5).toFixed(2)}, p.y ), 1.0 );`, 'uniform float k, run, lean, hi, seed, part;'); q.position.z = z; g.add(q); return q; });
  return { g, sheets, set(dt, k, high, lean, speed = 1) { u.k.value = k; u.hi.value = high; u.lean.value = lean; u.run.value = (u.run.value + dt * 1.35 * speed) % 900; } };
}
// a jet of fire, L long, from the origin along +x, wide W at its end
export function jet(L, W) {
  const u = { k: { value: 0 }, run: { value: 0 }, reach: { value: 0 } }, g = new THREE.Group(); for (const [seed, k] of [[1.3, 1], [6.1, 0.7]]) g.add(make(new THREE.PlaneGeometry(L * 1.15, W * 2.6).translate(L * 0.55, 0, 0), { ...u, seed: { value: seed }, part: { value: k } }, `
    float x = p.x / ${L.toFixed(1)}, w = mix( 0.9, ${W.toFixed(1)}, pow( clamp( x, 0.0, 1.0 ), 0.8 ) ), v = p.y / w; vec2 s = vec2( p.x * 0.115 - run * 5.2, p.y * 0.21 + seed * 9.0 ); float bend = ( fbm( s * 0.7 + 3.0 ) - 0.5 ) * x * 1.5; v += bend;
    float n = fbm( s + vec2( bend, 0.0 ) ) * 0.6 + fbm( s * 2.6 + vec2( - run * 2.0, bend * 2.0 ) ) * 0.4, body = smoothstep( 1.0, 0.1, abs( v ) ) * ( 1.22 - 0.75 * x ), f = smoothstep( 0.16, 0.95, body * 1.25 + ( n - 0.54 ) * ( 0.5 + x * 2.6 ) ) * smoothstep( reach, reach - 0.22, x ) * step( 0.0, x );
    gl_FragColor = vec4( flame( f * ( 1.9 - 0.8 * x ) ) * k * part, 1.0 );`, 'uniform float k, run, reach, seed, part;'));
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), m = new THREE.Matrix4(); g.matrixAutoUpdate = false; let out = 0; return {
    g, set(dt, k, from, dir, eye) { out = k > 0.02 ? Math.min(1.25, out + dt * 3.6) : 0; g.visible = k > 0.02; if (!g.visible) return; u.k.value = Math.min(1, k * 1.1); u.reach.value = out; u.run.value = (u.run.value + dt) % 300; X.copy(dir).normalize(); Z.subVectors(eye, from); Z.addScaledVector(X, -Z.dot(X)).normalize(); Y.crossVectors(Z, X); m.makeBasis(X, Y, Z).setPosition(from); g.matrix.copy(m); g.matrixWorldNeedsUpdate = true; },
  };
}
