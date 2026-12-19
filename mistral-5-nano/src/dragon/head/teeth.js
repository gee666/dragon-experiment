// Teeth: curved, flattened cones rooted inside the lips (layout in dentition.js). Upper teeth hang just
// inside the upper lip and close outside the lower jaw; lower teeth stand inside the upper lip, except the
// lower fang, which rises outside it. Sizes, lean and twist are jittered per tooth and per side.
import * as THREE from 'three';
import { lerp, TAU, V3, hash3 } from '../../lib/math.js';
import { skullSurface, PALATE_ANGLE } from './skull.js';
import { jawSurface, JAW_MOUTH_ANGLE, JAW_PIVOT } from './jaw.js';
import { UPPER_TEETH, LOWER_TEETH } from './dentition.js';

const TOOTH_SEGMENTS = [12, 8];
const TOOTH_CURVE = .22, FANG_CURVE = .34;     // backwards hook of the tip, relative to the length
const TOOTH_FLATTEN = .7;                      // side-to-side flattening of the cross-section
const CARINA = .12;                            // sharp front and back cutting edges
// Stained root, ivory body, paler worn tip.
const ROOT_COLOR = [.2, .13, .07], BODY_COLOR = [.5, .43, .3], TIP_COLOR = [.66, .6, .48];
const ROOT_SINK = .012;                         // how deep each tooth sits in the gum
const LENGTH_JITTER = .3, LEAN_JITTER = .12, TWIST_JITTER = .3;
const WIDTH_RATIO = .3, FANG_WIDTH_RATIO = .21;

// Each row: surface, section angle of the root, which way the teeth point, how far they lean out.
const UPPER = { angle: PALATE_ANGLE + .11, dir: -1, lean: .18, fangLean: .1, salt: 3 };
const LOWER = { angle: JAW_MOUTH_ANGLE - .1, dir: 1, lean: .08, fangLean: .3, fangAngle: JAW_MOUTH_ANGLE + .02, salt: 5, zOffset: -JAW_PIVOT[2] };

function toothGeometry(curve) {
  const g = new THREE.ConeGeometry(.5, 1, ...TOOTH_SEGMENTS);
  g.translate(0, .5, 0);
  const p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z) || 1;
    const edge = 1 + CARINA * Math.pow(Math.abs(z) / r, 8);
    col.push(...(y < .35 ? ROOT_COLOR.map((c, n) => lerp(c, BODY_COLOR[n], y / .35)) : BODY_COLOR.map((c, n) => lerp(c, TIP_COLOR[n], (y - .35) / .65))));
    p.setXYZ(i, x * TOOTH_FLATTEN, y, z * edge * (1 + .15 * (1 - y)) - curve * y * y);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// Instance transforms for one row of teeth on both sides.
function toothRow(surface, layout, cfg, fang) {
  const list = [], out = V3(0, 0, 0), q = new THREE.Quaternion(), m = new THREE.Matrix4(), twist = new THREE.Quaternion();
  for (const side of [-1, 1]) {
    layout.forEach((tooth, k) => {
      if (!!tooth.fang !== fang) return;
      const salt = cfg.salt + (side > 0 ? 0 : 17), jitter = n => hash3(k, n, salt);
      const z = tooth.z + (cfg.zOffset || 0) + (jitter(1) - .5) * .012;
      const angle = fang && cfg.fangAngle ? cfg.fangAngle : cfg.angle, a = side > 0 ? angle : TAU - angle;
      const { point } = surface.frame((z - surface.z0) / (surface.z1 - surface.z0), a);
      const len = tooth.len * (1 + (jitter(2) - .5) * (fang ? .1 : LENGTH_JITTER));
      out.set(side, 0, 0);
      const dir = V3(0, cfg.dir, 0).addScaledVector(out, (fang ? cfg.fangLean : cfg.lean) + LEAN_JITTER * (jitter(3) - .5)).normalize();
      // Local +y along the tooth, +z towards the snout so the hook points back.
      const zAxis = V3(0, 0, 1).addScaledVector(dir, -dir.z).normalize(), xAxis = new THREE.Vector3().crossVectors(dir, zAxis);
      m.makeBasis(xAxis, dir, zAxis); q.setFromRotationMatrix(m);
      q.multiply(twist.setFromAxisAngle(V3(0, 1, 0), TWIST_JITTER * (jitter(4) - .5)));
      const r = tooth.len * (fang ? FANG_WIDTH_RATIO : WIDTH_RATIO);
      list.push({ position: point.clone().addScaledVector(dir, -ROOT_SINK), quaternion: q.clone(), scale: V3(r, len, r * 1.15) });
    });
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
  const toothGeo = toothGeometry(TOOTH_CURVE), fangGeo = toothGeometry(FANG_CURVE);
  for (const fang of [false, true]) {
    const geometry = fang ? fangGeo : toothGeo;
    addTeeth(head, geometry, M.toothMat, toothRow(skullSurface, UPPER_TEETH, UPPER, fang));
    addTeeth(jaw, geometry, M.toothMat, toothRow(jawSurface, LOWER_TEETH, LOWER, fang));
  }
}
