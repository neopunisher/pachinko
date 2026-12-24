// What the metal of a machine mirrors at the seat of a future machine: not the hall, but the room that is there now. All modern machines
// share one reflection map, and only one of them is seen once the hall is dark: so the map itself is repainted, hall and room mixed.
// The map is a cube with one level for every roughness (three/PMREMGenerator); each face of each level is painted from the same place in both.
import * as THREE from 'three';
export function makeMirror(renderer, tex) {
  const rt = tex.target, levels = Math.max(1, rt.texture.mipmaps.length), base = rt.clone(), cam = new THREE.CubeCamera(1, 10, null), u = { a: { value: null }, b: { value: null }, k: { value: 0 }, s: { value: 1 }, lod: { value: 0 } };
  const box = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 5), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, blending: THREE.NoBlending, depthTest: false, depthWrite: false, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); gl_Position.z = gl_Position.w; }', fragmentShader: 'uniform samplerCube a, b; uniform float k, s, lod; varying vec3 d; void main() { gl_FragColor = vec4( mix( textureLod( a, d, lod ).rgb, textureLod( b, d, lod ).rgb * s, k ), 1.0 ); }' }));
  const paint = (a, b, k, s, to) => { u.a.value = a; u.b.value = b; u.k.value = k; u.s.value = s; cam.renderTarget = to; for (let l = 0; l < levels; l++) { const size = to.width >> l; u.lod.value = l; cam.activeMipmapLevel = l; to.viewport.set(0, 0, size, size); cam.update(renderer, box); } to.viewport.set(0, 0, to.width, to.height); };
  paint(tex, tex, 0, 1, base); let k0 = 0, s0 = 1; return {
    // room: the reflection map of the room, k: how much of it, s: how bright it is now
    show(room, k, s = 1) { if (!room) k = 0; if (k === k0 && (k === 0 || Math.abs(s - s0) < 0.03)) return; k0 = k; s0 = s; paint(base.texture, room ?? base.texture, k, s, rt); },
  };
}
