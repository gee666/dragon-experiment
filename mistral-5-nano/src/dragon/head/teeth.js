// Teeth: curved, slightly flattened cones rooted along the gum lines of skull and jaw.
// Uneven lengths, a pair of fangs on each jaw, and each tooth leans outwards like a crocodile's.
import * as THREE from 'three';
import { lerp, TAU, V3, hash3 } from '../../lib/math.js';
import { skullSurface, PALATE_ANGLE } from './skull.js';
import { jawSurface, JAW_MOUTH_ANGLE } from './jaw.js';

const TOOTH_CURVE = .28;          // backwards hook of the tip
const TOOTH_FLATTEN = .72;        // side-to-side flattening of the cross-section
const ROOT_SINK = .2; 
const ROOT_COLOR = [.5, .4, .26], TIP_COLOR = [1, .97, .9];            // fraction of each tooth hidden in the gum
const UPPER = { count: 14, t0: .41, t1: .9, fangs: [10, 3], base: .055, spread: .03, fang: .14, lean: .32 };
const LOWER = { count: 12, t0: .14, t1: .87, fangs: [10, 2], base: .04, spread: .025, fang: .115, lean: .18 };

function toothGeometry() {
  const g = new THREE.ConeGeometry(.5, 1, 10, 6);
  g.translate(0, .5, 0);
  const p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), k = Math.sqrt(y);
    col.push(...ROOT_COLOR.map((c, n) => lerp(c, TIP_COLOR[n], k)));
    p.setX(i, p.getX(i) * TOOTH_FLATTEN);
    p.setZ(i, p.getZ(i) * (1 + .15 * (1 - y)) - TOOTH_CURVE * y * y);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// Teeth along one gum line. dirSign = -1 for the upper jaw (teeth point down), +1 for the lower jaw.
function toothRow(surface, angle, cfg, dirSign, salt) {
  const list = [], up = V3(0, dirSign, 0), out = V3(0, 0, 0), q = new THREE.Quaternion(), m = new THREE.Matrix4();
  for (const side of [-1, 1]) {
    const a = side > 0 ? angle : TAU - angle;
    for (let k = 0; k < cfg.count; k++) {
      const t = lerp(cfg.t0, cfg.t1, (k + .25 * hash3(k, side, salt)) / (cfg.count - 1));
      const isFang = cfg.fangs.includes(k);
      const len = isFang ? cfg.fang : cfg.base + cfg.spread * hash3(k, side, salt + 1) * Math.sin(Math.PI * (k + 1) / (cfg.count + 1));
      const { point } = surface.frame(t, a);
      out.set(side, 0, 0);
      const dir = up.clone().addScaledVector(out, cfg.lean + .08 * hash3(k, side, salt + 2)).normalize();
      // Local +y along the tooth, +z towards the snout so the hook points back.
      const zAxis = V3(0, 0, 1).addScaledVector(dir, -dir.z).normalize(), xAxis = new THREE.Vector3().crossVectors(dir, zAxis);
      m.makeBasis(xAxis, dir, zAxis); q.setFromRotationMatrix(m);
      const r = len * (isFang ? .27 : .32);
      list.push({ position: point.clone().addScaledVector(dir, -len * ROOT_SINK), quaternion: q.clone(), scale: V3(r, len, r * 1.15) });
    }
  }
  return list;
}

function addTeeth(parent, geometry, material, list) {
  const mesh = new THREE.InstancedMesh(geometry, material, list.length), m = new THREE.Matrix4();
  list.forEach((tooth, k) => mesh.setMatrixAt(k, m.compose(tooth.position, tooth.quaternion, tooth.scale)));
  mesh.castShadow = true; parent.add(mesh);
  return mesh;
}

export function createTeeth(head, jaw, M) {
  const geometry = toothGeometry();
  addTeeth(head, geometry, M.toothMat, toothRow(skullSurface, PALATE_ANGLE - .1, UPPER, -1, 3));
  addTeeth(jaw, geometry, M.toothMat, toothRow(jawSurface, JAW_MOUTH_ANGLE - .1, LOWER, 1, 5));
}
