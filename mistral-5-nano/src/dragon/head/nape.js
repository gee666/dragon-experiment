// Nape: closes the end of the neck inside the skull with a low dome. The neck itself runs into the skull (see
// dragon/neckJoint.js); the dome is welded to its last ring (same vertices, UVs and colours) and only keeps the end
// of the tube from being open. Rebuilt every frame from the neck.
import * as THREE from 'three';
import { RINGS } from '../body.js';

const CAP_RINGS = 5;                 // rings of the closing dome above the last neck ring
const CAP_HEIGHT = .05;              // dome height along the neck direction
const CAP_UV_STEP = .08;             // texture offset per dome ring along the body's map

export function createNape(dragon, M, body) {
  const bodyGeo = body.geometry, stride = bodyGeo.attributes.position.count / RINGS, last = RINGS - 1;
  const rings = 1 + CAP_RINGS, count = rings * stride;
  const pos = new Float32Array(count * 3), uv = new Float32Array(count * 2), col = new Float32Array(count * 3), idx = [];
  const bodyUv = bodyGeo.attributes.uv.array, bodyCol = bodyGeo.attributes.color.array;
  for (let r = 0; r < rings; r++) {
    for (let j = 0; j < stride; j++) {
      const v = r * stride + j, b = last * stride + j;
      uv[v * 2] = bodyUv[b * 2] + r * CAP_UV_STEP; uv[v * 2 + 1] = bodyUv[b * 2 + 1];
      col.set(bodyCol.subarray(b * 3, b * 3 + 3), v * 3);
      if (r < rings - 1 && j < stride - 1) idx.push(v, v + stride, v + 1, v + 1, v + stride, v + stride + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
  const mesh = new THREE.Mesh(g, M.bodySkin); mesh.castShadow = mesh.receiveShadow = true; dragon.add(mesh);

  const centre = new THREE.Vector3(), prevCentre = new THREE.Vector3(), axis = new THREE.Vector3();
  const ringCentre = (ring, out) => {
    const p = bodyGeo.attributes.position.array; out.set(0, 0, 0);
    for (let j = 0; j < stride - 1; j++) { const b = (ring * stride + j) * 3; out.x += p[b]; out.y += p[b + 1]; out.z += p[b + 2]; }
    return out.multiplyScalar(1 / (stride - 1));
  };
  return function updateNape() {
    const p = bodyGeo.attributes.position.array, n = bodyGeo.attributes.normal.array;
    ringCentre(last, centre); ringCentre(last - 1, prevCentre);
    axis.subVectors(centre, prevCentre).normalize();
    for (let r = 0; r < rings; r++) {
      const capAngle = r / CAP_RINGS * Math.PI / 2, scale = Math.cos(capAngle), lift = CAP_HEIGHT * Math.sin(capAngle);
      for (let j = 0; j < stride; j++) {
        const v = (r * stride + j) * 3, b = (last * stride + j) * 3;
        pos[v] = centre.x + (p[b] - centre.x) * scale + axis.x * lift;
        pos[v + 1] = centre.y + (p[b + 1] - centre.y) * scale + axis.y * lift;
        pos[v + 2] = centre.z + (p[b + 2] - centre.z) * scale + axis.z * lift;
      }
    }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals();
    const out = g.attributes.normal.array;
    // Weld shading: the first ring uses the neck's own normals, the UV seam averages both sides.
    out.set(n.subarray(last * stride * 3, (last + 1) * stride * 3), 0);
    for (let r = 1; r < rings; r++) {
      const a = r * stride * 3, b = (r * stride + stride - 1) * 3;
      for (let c = 0; c < 3; c++) { const m = (out[a + c] + out[b + c]) * .5; out[a + c] = out[b + c] = m; }
    }
    g.attributes.normal.needsUpdate = true;
    g.computeBoundingSphere();
  };
}
