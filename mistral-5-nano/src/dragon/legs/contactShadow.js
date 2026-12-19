// Contact shadow under a foot: a thin sheet draped over the rock, darkest right under the pads, toes and claws
// that touch it and fading out within a few centimetres, so the foot presses into the rock instead of floating on
// it. The feet never move, so the darkness is worked out once from the foot's own vertices close to the rock.
import * as THREE from 'three';
import { clamp } from '../../lib/math.js';

const REACH = .13;               // how far the darkness spreads out from a touching point (m, gaussian width)
const MAX_HEIGHT = .14;          // skin higher than this above the rock casts no contact shadow
const HEIGHT_FALLOFF = .035;     // darkness drops by a factor e for every this much height of the skin above the rock
const CELL = .02;                // grid spacing of the sheet (m)
const LIFT = .006;               // sheet sits this far above the rock
const OPACITY = .85;             // darkness right under a touching point
const COLOR = 0x0b0907;          // a warm near black, like the rock's own crevices

// group: the leg's group (its meshes give the foot); groundAt(x, z): rock height in the group's coordinates.
export function createContactShadow(group, groundAt) {
  const near = [], v = new THREE.Vector3();
  group.updateMatrix();
  for (const mesh of group.children) {
    if (!mesh.isMesh) continue;
    const p = mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrix);
      const h = v.y - groundAt(v.x, v.z);
      if (h < MAX_HEIGHT) near.push(v.x, v.z, Math.max(0, h));
    }
  }
  if (!near.length) return null;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let k = 0; k < near.length; k += 3) {
    minX = Math.min(minX, near[k]); maxX = Math.max(maxX, near[k]);
    minZ = Math.min(minZ, near[k + 1]); maxZ = Math.max(maxZ, near[k + 1]);
  }
  const pad = 3 * REACH;
  minX -= pad; maxX += pad; minZ -= pad; maxZ += pad;
  const nx = Math.ceil((maxX - minX) / CELL), nz = Math.ceil((maxZ - minZ) / CELL);

  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), col = new Float32Array((nx + 1) * (nz + 1) * 4), idx = [];
  const reach2 = 1 / (REACH * REACH), cutoff = (3 * REACH) ** 2;
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    const x = minX + i * CELL, z = minZ + j * CELL, k = i * (nz + 1) + j;
    let dark = 0;
    for (let n = 0; n < near.length; n += 3) {
      const d2 = (near[n] - x) ** 2 + (near[n + 1] - z) ** 2;
      if (d2 < cutoff) dark = Math.max(dark, Math.exp(-d2 * reach2 - near[n + 2] / HEIGHT_FALLOFF));
    }
    pos.set([x, groundAt(x, z) + LIFT, z], k * 3);
    col.set([1, 1, 1, clamp(dark, 0, 1) * OPACITY], k * 4);
    if (i < nx && j < nz) idx.push(k, k + 1, k + nz + 1, k + 1, k + nz + 2, k + nz + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 4));
  geometry.setIndex(idx);
  // Darkens the colour only: the frame's alpha is left alone, or the page behind the canvas would show through.
  const material = new THREE.MeshBasicMaterial({
    color: COLOR, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  const sheet = new THREE.Mesh(geometry, material);
  group.add(sheet);
  return sheet;
}
