// The view goes all the way round a machine, so a room must not stand between an eye behind it and its back. A room that sets `stepAside` has this done
// for it: whatever is in the way goes down into the floor while it is, and comes up again. Walls, floor and sky (anything wider than WIDE) stay
import * as THREE from 'three';

const WIDE = 160, FLAT = 3, BACK = -12, TX = [-22, 0, 22], TY = -22, DEEP = 4; // (cm: the back is at BACK, its lower part at TY, TX across it)

// the things of a room that could be in the way, each in a holder of its own that can be moved without touching what the room does with it
export function standing(root, under) {
  root.updateMatrixWorld(true); const found = [], box = new THREE.Box3(), size = new THREE.Vector3();
  const look = node => { for (const o of [...node.children]) {
    if (o === under) continue; box.setFromObject(o); if (box.isEmpty()) continue; box.getSize(size);
    if (size.x > WIDE || size.z > WIDE) { if (o.children.length) look(o); continue; }
    if (size.y < FLAT || box.max.y < -34 || box.min.z > BACK) continue; // flat on the ground, lower than the cabinet's foot, or all of it in front
    found.push({ o, node, box: box.clone() });
  } };
  look(root);
  return found.map(({ o, node, box }) => { const hold = new THREE.Group(); node.add(hold); hold.add(o); return { hold, box, sunk: 0, drop: box.max.y + 62 }; });
}

// does the line from the eye to (x, TY, BACK) pass through the box, seen from above, lower than its top?
function blocks(eye, x, b) {
  let t0 = 0, t1 = 0.96;
  for (const [from, to, lo, hi] of [[eye.x, x, b.min.x - 2, b.max.x + 2], [eye.z, BACK, b.min.z - 2, b.max.z + 2]]) {
    const d = to - from; if (Math.abs(d) < 1e-6) { if (from < lo || from > hi) return false; continue; }
    let u = (lo - from) / d, v = (hi - from) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 >= t1) return false;
  }
  return b.max.y > Math.min(eye.y + (TY - eye.y) * t0, eye.y + (TY - eye.y) * t1);
}

export function stepAside(list, eye, dt) {
  const behind = eye.z < BACK - DEEP;
  for (const a of list) {
    const want = behind && TX.some(x => blocks(eye, x, a.box)) ? 1 : 0; a.sunk += (want - a.sunk) * (1 - Math.exp(-dt * 7)); if (Math.abs(want - a.sunk) < 0.002) a.sunk = want;
    a.hold.position.y = -a.sunk * a.drop; a.hold.visible = a.sunk < 0.97;
  }
}
