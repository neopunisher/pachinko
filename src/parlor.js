import * as THREE from 'three';
import { MODELS, ORDER } from './models.js';
import { mkCanvas, tex, carpet, wood, frontCanvas, fineWood } from './art.js';
import { mats, cabinetColor } from './machine.js';

const EYE = 118; // board-centre height above floor (cm)
export const PLAY_POSE = { pos: new THREE.Vector3(0, -8.5, 128), look: new THREE.Vector3(0, -10.5, 0) };

function signTex(text, sub, col, w = 256, h = 96) {
  const c = mkCanvas(w, h), g = c.getContext('2d'); g.fillStyle = '#070a12'; g.fillRect(0, 0, w, h);
  g.strokeStyle = col; g.lineWidth = 4; g.strokeRect(3, 3, w - 6, h - 6);
  g.fillStyle = '#fff'; g.shadowColor = col; g.shadowBlur = 4; g.font = '900 38px "Arial Black",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, 36);
  g.font = '700 22px "Arial Black",sans-serif'; g.fillStyle = col; g.fillText(sub, w / 2, 72); return tex(c);
}

export function buildParlor(boardCanvases) {
  const root = new THREE.Group(), machines = [];
  const lowMat = {}, fronts = {}, woodMat = new THREE.MeshStandardMaterial({ map: fineWood('#a8743a', { aged: true }), roughness: 0.55 });
  for (const id in MODELS) { const m = MODELS[id]; const fc = frontCanvas(m, m.layout(), boardCanvases[id], '#' + cabinetColor(m).toString(16).padStart(6, '0')); fronts[id] = tex(fc, true, 16); lowMat[id] = m.era === 'antique' ? (m.style.wood ? new THREE.MeshStandardMaterial({ map: fineWood(m.style.wood, { aged: true }), roughness: 0.55 }) : woodMat) : new THREE.MeshPhysicalMaterial({ color: cabinetColor(m), roughness: 0.3, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 }); }
  const bodyGeo = new THREE.BoxGeometry(50, 88, 24), frontGeo = new THREE.PlaneGeometry(50, 88);
  const glowGeo = new THREE.PlaneGeometry(56, 96);
  const lowFrontGeo = new THREE.PlaneGeometry(50, 28); { const uv = lowFrontGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 28 / 88); }
  const shelfGeo = new THREE.BoxGeometry(50, 28, 24);
  const stoolGeo = [new THREE.CylinderGeometry(1.6, 3.5, 40, 12).translate(0, 20, 0), new THREE.CylinderGeometry(14, 14, 5, 20).translate(0, 44, 0)];
  const stoolMat = new THREE.MeshStandardMaterial({ color: 0x23242b, roughness: 0.5 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0xb22a3a, roughness: 0.6 });

  function addMachine(modelId, x, z, ry, label) {
    const model = MODELS[modelId], g = new THREE.Group(); g.position.set(x, EYE, z); g.rotation.y = ry;
    const body = new THREE.Mesh(bodyGeo, lowMat[modelId]); body.position.set(0, -10, -12.5); g.add(body);
    const shelf = new THREE.Mesh(shelfGeo, lowMat[modelId]); shelf.position.set(0, -40, 12); g.add(shelf);
    const front = new THREE.Mesh(frontGeo, new THREE.MeshStandardMaterial({ map: fronts[modelId], roughness: 0.35, emissive: 0xffffff, emissiveMap: fronts[modelId], emissiveIntensity: model.era === 'modern' ? 0.45 : 0.16 }));
    front.position.set(0, -10, 0.3); g.add(front);
    const fl = new THREE.Mesh(lowFrontGeo, front.material); fl.position.set(0, -40, 24.05); g.add(fl);
    const glow = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({ color: model.pal.b, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.position.set(0, -10, 24.2); glow.visible = false; g.add(glow);
    // stool
    const st = new THREE.Group(); st.position.set(0, -EYE, 78);
    st.add(new THREE.Mesh(stoolGeo[0], stoolMat)); const seat = new THREE.Mesh(stoolGeo[1], seatMat); st.add(seat); g.add(st);
    // top data display
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(26, 9.75), new THREE.MeshBasicMaterial({ map: signTex(label, model.maker, model.pal.b), toneMapped: false })); sg.position.set(0, 41.5, 0.4); g.add(sg);
    root.add(g);
    const rec = { id: machines.length, modelId, group: g, glow, label, front, pos: new THREE.Vector3(x, EYE, z), ry };
    g.traverse(o => { o.userData.machine = rec; });
    machines.push(rec); return rec;
  }
  // modern islands
  let n = 100; const MIX = ORDER, K = MIX.length; // every machine in the hall order, mixed along both sides of each island
  const island = (z, flip) => {
    for (let i = 0; i < 8; i++) {
      const x = -182 + i * 52;
      addMachine(MIX[(i + flip * 8) % K], x, z + 12.5, 0, 'No.' + (++n));
      addMachine(MIX[(i + flip * 8 + 4 + ((K / 2) | 0)) % K], 182 - i * 52, z - 12.5, Math.PI, 'No.' + (++n));
    }
    // island top fascia
    const top = new THREE.Mesh(new THREE.BoxGeometry(432, 16, 54), mats.dark); top.position.set(0, EYE + 62, z); root.add(top);
    const neon = new THREE.Mesh(new THREE.BoxGeometry(430, 3, 56), new THREE.MeshBasicMaterial({ color: flip ? '#27e8ff' : '#ff2bd6', toneMapped: false })); neon.position.set(0, EYE + 53, z); root.add(neon);
    const base = new THREE.Mesh(new THREE.BoxGeometry(432, EYE - 55, 50), mats.dark); base.position.set(0, (EYE - 55) / 2 - 1 + 0, z); // lower island body below machines
    base.position.y = (EYE - 50) / 2 - 0; base.scale.y = 1; root.add(base); base.visible = false;
  };
  island(0, 0); island(-340, 1);
  // ---- room
  const floorT = carpet(); floorT.repeat.set(24, 18);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1000, 900), new THREE.MeshStandardMaterial({ map: floorT, roughness: 0.9 })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -150); root.add(floor);
  const wt = wood('#7a4a22'); wt.repeat.set(10, 6);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(1000, 900), new THREE.MeshStandardMaterial({ color: 0x15121f, roughness: 0.8 })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 300, -150); root.add(ceil);
  // light strips
  const strip = new THREE.BoxGeometry(6, 2, 880);
  for (let x = -450; x <= 650; x += 60) { const s = new THREE.Mesh(strip, new THREE.MeshBasicMaterial({ color: (x / 60) % 2 ? '#bcd7ff' : '#ffd9f4', toneMapped: false })); s.position.set(x, 298, -150); root.add(s); }
  // walls
  const wallM = new THREE.MeshStandardMaterial({ color: 0x1a1426, roughness: 0.7 });
  const mkWall = (w, h, x, y, z, ry, m = wallM) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.position.set(x, y, z); q.rotation.y = ry; root.add(q); return q; };
  mkWall(1100, 300, 100, 150, -600, 0); mkWall(1100, 300, 100, 150, 300, Math.PI);
  mkWall(900, 300, -450, 150, -150, Math.PI / 2);
  const woodWall = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.55 }); mkWall(900, 300, 700, 150, -150, -Math.PI / 2, woodWall);
  // big sign on far wall
  const bs = mkCanvas(1024, 256), bg = bs.getContext('2d'); bg.fillStyle = '#05060c'; bg.fillRect(0, 0, 1024, 256);
  bg.font = '900 150px "Arial Black",sans-serif'; bg.textAlign = 'center'; bg.textBaseline = 'middle'; bg.shadowColor = '#ff2bd6'; bg.shadowBlur = 10; bg.fillStyle = '#fff'; bg.fillText('PACHINKO', 512, 100);
  bg.font = '700 50px "Hiragino Sans",sans-serif'; bg.shadowColor = '#27e8ff'; bg.fillStyle = '#9ff'; bg.fillText('パチンコ  ·  PARLOR', 512, 205);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(400, 100), new THREE.MeshBasicMaterial({ map: tex(bs), toneMapped: false })); sign.position.set(0, 220, -598); root.add(sign);
  // pillars
  for (const [x, z] of [[-300, -170], [300, -170], [-300, 150], [300, 150], [420, -240], [420, 230]]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(30, 300, 30), mats.dark); p.position.set(x, 150, z); root.add(p);
    const ring = new THREE.Mesh(new THREE.BoxGeometry(31, 4, 31), new THREE.MeshBasicMaterial({ color: '#27e8ff', toneMapped: false })); ring.position.set(x, 120, z); root.add(ring);
  }
  // warm lights in retro corner
  for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(7, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false })); l.position.set(500 + (i % 2) * 60 - 30, 270, -150 + (i >> 1) * 160 - 80); root.add(l); }
  const lights = [];
  for (const [x, y, z, c, i] of [[0, 250, 150, 0xffffff, 1.4], [0, 250, -170, 0xb8c8ff, 1.4], [0, 250, -400, 0xffc8f0, 1.2], [0, 250, 330, 0xffd9a0, 1.0]]) { const l = new THREE.PointLight(c, i * 40000, 600, 2); l.position.set(x, y, z); root.add(l); lights.push(l); }
  return { root, machines, EYE };
}
