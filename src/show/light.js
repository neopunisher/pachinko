// Light you can see from the side: laser beams, sparks and embers (all one kind of ribbon that faces the eye, drawn in one go), and the
// moving heads that throw the beams of haze.js, on their truss.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { spun, join, layOut, skin } from '../relief.js';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function makeRibbons(max = 900) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const attr = (n, name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; }, A = attr(3, 'from'), B = attr(3, 'to'), C = attr(4, 'tint'), D = attr(2, 'form'); // form: half its width in cm, 1 for a laser
  const m = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, tall: { value: 1000 }, haze: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 from, to; attribute vec4 tint; attribute vec2 form; uniform float tall; varying vec4 c; varying vec2 q; varying float laser, len; varying vec3 at;
      void main() { vec3 e = position.x < 0.5 ? from : to, a = ( viewMatrix * vec4( from, 1.0 ) ).xyz, b = ( viewMatrix * vec4( to, 1.0 ) ).xyz, p = position.x < 0.5 ? a : b, d = b - a; len = length( to - from ); vec3 s = cross( normalize( d + 1e-5 ), normalize( - p ) ); s = normalize( s + 1e-5 );
        float px = - p.z * 2.0 / ( projectionMatrix[ 1 ][ 1 ] * tall ), w = max( form.x, px * 0.9 ); laser = form.y; c = tint; c.a *= form.x / w; w *= laser > 0.5 ? 7.0 : 1.6; p += s * position.y * w + normalize( d + 1e-5 ) * ( position.x * 2.0 - 1.0 ) * ( laser > 0.5 ? 0.0 : w ); q = vec2( position.x, position.y ); at = e; gl_Position = projectionMatrix * vec4( p, 1.0 ); }`,
    fragmentShader: `uniform float t, haze; varying vec4 c; varying vec2 q; varying float laser, len; varying vec3 at; float h( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
      float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + 1.0 ), f.x ), f.y ); }
      void main() { float r = abs( q.y ), k; if ( laser > 0.5 ) { float s = 0.45 + 0.9 * n( vec2( at.x + at.y * 0.7, at.z + at.y ) * 0.09 + t * 0.5 ) * haze; k = exp( - r * r * 90.0 ) * 0.9 + exp( - r * 7.0 ) * 0.10 * s; k *= smoothstep( 1.0, 0.75, r ); } else k = pow( max( 0.0, 1.0 - r ), 1.6 ) * smoothstep( 0.0, 0.12, q.x ) * smoothstep( 1.0, 0.8, q.x );
        gl_FragColor = vec4( c.rgb * c.a * k, 1.0 ); }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 8; g.instanceCount = 0; let n = 0;
  return {
    mesh, uniforms: m.uniforms,
    add(ax, ay, az, bx, by, bz, c, k, w, laser = 0) { if (n >= max) return; A.setXYZ(n, ax, ay, az); B.setXYZ(n, bx, by, bz); C.setXYZW(n, c.r, c.g, c.b, k); D.setXY(n++, w, laser); },
    done(t) { m.uniforms.t.value = t % 600; g.instanceCount = n; mesh.visible = n > 0; for (const a of [A, B, C, D]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } n = 0; },
  };
}

// sparks: small hot things that fly, fall, rise or are drawn somewhere, each a streak as long as it is fast
export function makeSparks(ribbons, max = 520) {
  const list = Array.from({ length: max }, () => ({ life: 0, p: V3(), v: V3(), c: new THREE.Color(), w: 0.1, span: 1, grav: 0, drag: 0.5, swirl: 0 })); let next = 0;
  return {
    emit(x, y, z, vx, vy, vz, { life = 1, c = null, w = 0.12, k = 1, grav = 0, drag = 0.6, swirl = 0 } = {}) { const s = list[next = (next + 1) % max]; s.p.set(x, y, z); s.v.set(vx, vy, vz); s.life = s.span = life; if (c) s.c.copy(c); else s.c.setRGB(1, 1, 1); Object.assign(s, { w, k, grav, drag, swirl }); },
    // force(s, dt): what else acts on a spark
    update(dt, t, force) { for (const s of list) { if (s.life <= 0) continue; s.life -= dt; const q = Math.exp(-s.drag * dt); s.v.multiplyScalar(q); s.v.y -= s.grav * dt; if (s.swirl) { s.v.x += Math.sin(s.p.y * 0.21 + t * 2.3 + s.w * 90) * s.swirl * dt; s.v.z += Math.cos(s.p.y * 0.17 + t * 1.9 + s.w * 70) * s.swirl * dt; } force?.(s, dt); s.p.addScaledVector(s.v, dt); const u = Math.max(0, s.life / s.span), k = s.k * Math.min(1, u * 3) * Math.min(1, (1 - u) * 9 + 0.15), l = 0.022; ribbons.add(s.p.x, s.p.y, s.p.z, s.p.x - s.v.x * l, s.p.y - s.v.y * l, s.p.z - s.v.z * l, s.c, k, s.w); } },
    clear() { for (const s of list) s.life = 0; },
  };
}

// The truss with its moving heads. heads: [{ x, y, z, up }], up: it stands on the floor. aim(i, target, color, strength) turns one to a point
export function makeRig(env, heads, { truss = 47, z = -48, wide = 104 } = {}) {
  const root = new THREE.Group(), P = o => new THREE.MeshPhysicalMaterial({ envMap: env, fog: false, ...o }), dark = skin(P({ color: 0x16181e, roughness: 0.46, metalness: 0.35, clearcoat: 0.3, clearcoatRoughness: 0.4, envMapIntensity: 1.3 }), 'cast', 0.5), alu = skin(P({ color: 0x3a3f4a, roughness: 0.5, metalness: 0.7, envMapIntensity: 0.55 }), 'brushed', 0.6);
  const mesh = (g, m, to = root) => { const q = new THREE.Mesh(g, m); to.add(q); return q; }, rod = (a, b, r) => { const d = V3().subVectors(b, a), g = new THREE.CylinderGeometry(r, r, d.length(), 10, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.clone().normalize())); return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }, box = (w, h, d, x, y, zz, r = 0.4) => new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y, zz);
  if (truss) { const g = [], n = Math.round(wide * 2 / 10); for (const [dy, dz] of [[0, 0], [0, 8], [7, 4]]) g.push(rod(V3(-wide, truss + dy, z + dz), V3(wide, truss + dy, z + dz), 0.95)); for (let i = 0; i < n; i++) { const x0 = -wide + i * 10, x1 = x0 + 10, m = x0 + 5; g.push(rod(V3(x0, truss, z), V3(m, truss + 7, z + 4), 0.42), rod(V3(m, truss + 7, z + 4), V3(x1, truss, z), 0.42), rod(V3(x0, truss, z + 8), V3(m, truss + 7, z + 4), 0.42), rod(V3(m, truss + 7, z + 4), V3(x1, truss, z + 8), 0.42), rod(V3(x0, truss, z), V3(x1, truss, z + 8), 0.36)); } mesh(layOut(join(g.map(q => q.toNonIndexed()))), alu); }
  // base, yoke and lamp house: the yoke turns on the base (pan), the lamp in the yoke (tilt)
  const loose = l => layOut(join(l.map(q => q.index ? q.toNonIndexed() : q))), baseG = loose([box(7.4, 2.4, 5.6, 0, 1.2, 0, 0.7), box(5, 0.7, 4, 0, 2.6, 0, 0.3)]), yokeG = loose([box(8.4, 1.2, 2.6, 0, -0.8, 0, 0.5), box(1.1, 7, 2.8, -4.1, -3.8, 0, 0.5), box(1.1, 7, 2.8, 4.1, -3.8, 0, 0.5)]);
  const houseG = loose([spun([[0, -4.4], [1.9, -4.4], [2.6, -3.9], [2.9, -2.6], [2.9, -1.9], [3.15, -1.8], [3.15, -1.5], [2.9, -1.4], [2.9, -1], [3.15, -0.9], [3.15, -0.6], [2.9, -0.5], [2.9, 2.2], [3.2, 2.5], [3.2, 4.1], [2.95, 4.3], [2.75, 4.3], [2.6, 3.6], [0, 3.5]], 36), new THREE.CylinderGeometry(0.8, 0.8, 7.2, 16).rotateZ(Math.PI / 2)]), lensG = new THREE.CircleGeometry(2.55, 36).translate(0, 0, 3.75), haloG = new THREE.PlaneGeometry(26, 26);
  const halo = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.12, 'rgba(255,255,255,.42)'); r.addColorStop(0.4, 'rgba(255,255,255,.08)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const units = heads.map(h => {
    const g = new THREE.Group(), yoke = new THREE.Group(), house = new THREE.Group(); g.position.set(h.x, h.y, h.z); if (h.up) g.rotation.z = Math.PI; root.add(g); mesh(baseG, dark, g); g.add(yoke); mesh(yokeG, dark, yoke); house.position.y = -5.6; yoke.add(house); mesh(houseG, dark, house); const lens = mesh(lensG, new THREE.MeshBasicMaterial({ color: 0, fog: false }), house), flare = mesh(haloG, new THREE.MeshBasicMaterial({ map: halo, color: 0, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), root); g.visible = !h.hidden; flare.visible = !h.hidden; flare.renderOrder = 7;
    return { h, g, yoke, house, lens, flare, pan: 0, tilt: 0.4, c: new THREE.Color(), k: 0, d: V3(0, -1, 0), at: V3(h.x, h.y + (h.up ? 5.6 : -5.6), h.z) };
  });
  const v = V3();
  return {
    root, units,
    // follow: how fast the head swings round (per second). Its motors take time, so a light never jumps
    aim(dt, i, to, c, k, follow = 5) {
      const q = units[i], s = q.h.up ? -1 : 1; v.subVectors(to, q.at); v.x *= s; v.y *= s; const pan = Math.atan2(v.x, v.z), tilt = Math.atan2(Math.hypot(v.x, v.z), -v.y); let e = pan - q.pan; e -= Math.round(e / (2 * Math.PI)) * 2 * Math.PI; const f = 1 - Math.exp(-dt * follow); q.pan += e * f; q.tilt += (tilt - q.tilt) * f; q.c.lerp(c, 1 - Math.exp(-dt * 9)); q.k += (k - q.k) * (1 - Math.exp(-dt * 9));
      q.yoke.rotation.y = q.pan; q.house.rotation.x = Math.PI / 2 - q.tilt; const st = Math.sin(q.tilt); q.d.set(Math.sin(q.pan) * st * s, -Math.cos(q.tilt) * s, Math.cos(q.pan) * st).normalize(); q.lens.material.color.copy(q.c).multiplyScalar(0.05 + q.k * 1.6);
    },
    // what the eye sees of the lamps themselves: bright when they look at it
    flares(eye) { for (const q of units) { if (q.h.hidden) continue; v.subVectors(eye, q.at).normalize(); const face = Math.max(0, v.dot(q.d)); q.flare.position.copy(q.at).addScaledVector(q.d, 4).addScaledVector(v, 1.5); q.flare.lookAt(eye); q.flare.material.color.copy(q.c).multiplyScalar(q.k * (0.10 + 0.9 * face ** 6)); } },
    dispose() { root.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material !== dark && o.material !== alu) o.material.dispose(); } }); halo.dispose(); },
  };
}
