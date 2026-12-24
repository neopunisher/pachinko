// Shows the relief of a surface the way a texture artist would: its height map, its normal map and the lit result side by side.
//   node tools/maps.mjs tiles [out.png]         every material grain in src/relief.js
//   node tools/maps.mjs <machine id> [out.png]  every printed or moulded part of one machine
import { writeFile, mkdir } from 'node:fs/promises'; import { dirname, resolve } from 'node:path'; import { openGame } from './browser.mjs';
const [what = 'tiles', out = `reports/${what}-maps.png`] = process.argv.slice(2);

function sheet(items, cols) { // runs in the page. items: [{ name, z, normal, scene, camera }]
  const C = 170, G = 14, W = cols * (C * 3 + G * 2 + 26) + 26, rows = Math.ceil(items.length / cols), H = rows * (C + 46) + 26, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#dcdde0'; g.fillRect(0, 0, W, H);
  const R = __p.renderer, was = R.getPixelRatio(), size = R.getSize(new __p.THREE.Vector2()); R.setPixelRatio(2); R.setSize(C, C, false);
  items.forEach((it, i) => {
    const x = 26 + (i % cols) * (C * 3 + G * 2 + 26), y = 30 + ((i / cols) | 0) * (C + 46), F = it.z; g.fillStyle = '#1c1d22'; g.font = '700 14px Helvetica'; g.fillText(it.name, x, y - 7);
    let lo = 1e9, hi = -1e9; for (const v of F.z) { if (v < lo) lo = v; if (v > hi) hi = v; } const hc = document.createElement('canvas'); hc.width = F.w; hc.height = F.h; const hg = hc.getContext('2d'), id = hg.createImageData(F.w, F.h); F.z.forEach((v, k) => { const q = 255 * (v - lo) / (hi - lo || 1); id.data[k * 4] = id.data[k * 4 + 1] = id.data[k * 4 + 2] = q; id.data[k * 4 + 3] = 255; }); hg.putImageData(id, 0, 0);
    const k = Math.min(C / F.w, C / F.h), w = F.w * k, h = F.h * k; g.fillStyle = '#c9cacd'; g.fillRect(x, y, C, C); g.fillRect(x + C + G, y, C, C); g.drawImage(hc, x + (C - w) / 2, y + (C - h) / 2, w, h); g.drawImage(it.normal.image, x + C + G + (C - w) / 2, y + (C - h) / 2, w, h);
    R.shadowMap.needsUpdate = true; R.setRenderTarget(null); R.render(it.scene, it.camera); g.drawImage(R.domElement, x + (C + G) * 2, y, C, C); g.fillStyle = '#6a6c74'; g.font = '11px Helvetica'; g.fillText(`${(hi - lo).toFixed(3)} cm deep`, x, y + C + 14);
  });
  R.setPixelRatio(was); R.setSize(size.x, size.y, false); return c.toDataURL('image/png').split(',')[1];
}
function stage() { // one light rig for all the pictures
  const T = __p.THREE, s = new T.Scene(); s.background = new T.Color('#c9cacd'); s.environment = __p.scene.environment; s.environmentIntensity = 0.75; const k = new T.DirectionalLight(0xffffff, 3); k.position.set(-5, 6, 9); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); Object.assign(k.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.1, far: 40 }); k.shadow.bias = -0.0006; s.add(k); return s;
}
function tiles() {
  const T = __p.THREE, r = __p.relief, look = { brushed: ['#d9dfe8', 1, 0.45], polish: ['#ffffff', 1, 0.08], peel: ['#8a0714', 0.2, 0.35, 1], spark: ['#23252d', 0, 0.75], mould: ['#ffc428', 0, 0.3, 1], cast: ['#8d7440', 1, 0.5], hammer: ['#b9854a', 1, 0.35], enamel: ['#efe7d2', 0, 0.4, 0.6], bamboo: ['#a8b85a', 0, 0.6], stone: ['#85847e', 0, 0.95], leather: ['#5a2418', 0, 0.6], knurl: ['#c9ccd2', 1, 0.35], rubber: ['#17181c', 0, 0.9], holes: ['#3a3c44', 0.8, 0.5] };
  return sheet(r.TILE_NAMES.map(name => {
    const t = r.tile(name), [color, metalness, roughness, clearcoat = 0] = look[name] || ['#bbbbbb', 0, 0.6], scene = stage(), m = r.skin(new T.MeshPhysicalMaterial({ color, metalness, roughness, clearcoat, clearcoatRoughness: 0.12 }), name, 1, { coat: clearcoat ? 0.5 : 0 }), b = new T.Mesh(r.layOut(new T.BoxGeometry(5, 5, 3)), m); b.rotation.set(0.32, 0.5, 0); b.castShadow = b.receiveShadow = true; scene.add(b); const cam = new T.PerspectiveCamera(30, 1, 0.1, 100); cam.position.set(0, 0, 14.5); return { name, z: t.z, normal: t.normal, scene, camera: cam };
  }), 3);
}
function parts() {
  const T = __p.THREE, list = __p.api.group.userData.relief; if (!list.length) return null;
  return sheet(list.map(R => { const o = new T.Mesh(R.geo, R.mat), scene = stage(), G = new T.Group(); o.castShadow = o.receiveShadow = true; G.add(o); G.rotation.set(-0.35, 0.5, 0); scene.add(G); o.geometry.computeBoundingSphere(); const d = o.geometry.boundingSphere.radius * 3.6, k = d / 14; scene.children[0].position.multiplyScalar(k); const cam = new T.PerspectiveCamera(34, 1, 0.1, 400); cam.position.set(0, 0, d); return { name: R.name, z: R.z, normal: R.normal, scene, camera: cam }; }), 2);
}
const g = await openGame({ width: 900, height: 700, ...(what === 'tiles' ? {} : { only: what }) });
try {
  if (what !== 'tiles') { await g.sit(what); await g.advance(0.3); }
  const b = await g.js(`(() => { ${sheet} ${stage} ${tiles} ${parts} return ${what === 'tiles' ? 'tiles' : 'parts'}(); })()`); if (!b) throw new Error('this machine has no parts with relief');
  await mkdir(dirname(resolve(out)), { recursive: true }); await writeFile(out, Buffer.from(b, 'base64')); console.log(out, g.errors.length ? 'console: ' + g.errors.join(' | ') : '');
} catch (e) { console.error(e.message, g.errors.join(' | ')); process.exitCode = 1; } finally { await g.close(); }
