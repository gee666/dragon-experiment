// Dorsal spines: a row of curved horn blades down the back and tail (spineLayout.js), each growing out of a skin
// mound on the body's midline. A few blade variants share the work; every spine follows the animated body each frame.
import * as THREE from 'three';
import { V3, hash3 } from '../lib/math.js';
import { ringAt, RADIAL } from './body.js';
import { createSpineBlade } from './spineBlade.js';

const VARIANTS = 3;
const TILT = .12;              // blades lean back towards the tail by this angle (radians) on top of their own sweep
const ROOT_SINK = .02;         // the skin line sits this far up the blade (fraction of the height)
const WOBBLE = .06;            // random lean to the side (radians), so the row is not ruler straight

// bodyParts: { body, spineLayout } from createBody.
export function createSpines(dragon, M, { body, spineLayout }) {
  const spines = spineLayout.spines.map((s, k) => ({
    ring: ringAt(s.ti), height: s.height, stretch: s.base / s.height,
    variant: Math.floor(hash3(k, 11, 3) * VARIANTS), lean: WOBBLE * (2 * hash3(k, 13, 5) - 1),
  }));
  const meshes = Array.from({ length: VARIANTS }, (_, v) => {
    const members = spines.filter(s => s.variant === v);
    const mesh = new THREE.InstancedMesh(createSpineBlade(v), M.keratinMat, Math.max(1, members.length));
    mesh.count = members.length; mesh.castShadow = mesh.receiveShadow = true; dragon.add(mesh);
    members.forEach((s, slot) => { s.mesh = mesh; s.slot = slot; });
    return mesh;
  });

  const m4 = new THREE.Matrix4(), bx = V3(0, 0, 0), by = V3(0, 0, 0), bz = V3(0, 0, 0);
  const cosT = Math.cos(TILT), sinT = Math.sin(TILT);
  function updateSpikes() {
    const F = body.userData.frames, pos = body.geometry.attributes.position.array;
    for (const s of spines) {
      const i = s.ring, U = F.U[i], T = F.T[i], S = F.S[i], top = i * (RADIAL + 1) * 3, h = s.height;
      by.copy(U).multiplyScalar(cosT).addScaledVector(T, -sinT).addScaledVector(S, s.lean).normalize();
      bz.copy(T).multiplyScalar(cosT).addScaledVector(U, sinT);
      bx.crossVectors(by, bz).normalize();
      bx.multiplyScalar(h); by.multiplyScalar(h); bz.multiplyScalar(h * s.stretch);
      m4.makeBasis(bx, by, bz).setPosition(pos[top] - U.x * h * ROOT_SINK, pos[top + 1] - U.y * h * ROOT_SINK, pos[top + 2] - U.z * h * ROOT_SINK);
      s.mesh.setMatrixAt(s.slot, m4);
    }
    for (const mesh of meshes) { mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); }
  }
  updateSpikes();
  return { updateSpikes };
}
