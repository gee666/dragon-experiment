// Nape: blends the end of the neck into the back of the skull. It is welded to a ring of the animated
// neck surface (same vertices, UVs and colours), widens towards the head so the neck flows into the
// skull at a shallow angle, and closes in a dome inside the skull. Rebuilt every frame from the neck.
import * as THREE from 'three';
import { RINGS } from '../body.js';

const FIRST_RING = RINGS - 11;       // neck ring the nape is welded to
const CAP_RINGS = 5;                 // rings of the closing dome above the last neck ring
const FLARE = .14;                   // extra width at the head end
const CAP_HEIGHT = .05;              // dome height along the neck direction

export function createNape(dragon, M, body) {
  const bodyGeo = body.geometry, stride = bodyGeo.attributes.position.count / RINGS;
  const neckRings = RINGS - FIRST_RING, rings = neckRings + CAP_RINGS, count = rings * stride;
  const pos = new Float32Array(count * 3), uv = new Float32Array(count * 2), col = new Float32Array(count * 3), idx = [];
  const bodyUv = bodyGeo.attributes.uv.array, bodyCol = bodyGeo.attributes.color.array;
  for (let r = 0; r < rings; r++) {
    const src = FIRST_RING + Math.min(r, neckRings - 1), du = r >= neckRings ? (r - neckRings + 1) * .08 : 0;
    for (let j = 0; j < stride; j++) {
      const v = r * stride + j, b = src * stride + j;
      uv[v * 2] = bodyUv[b * 2] + du; uv[v * 2 + 1] = bodyUv[b * 2 + 1];
      col.set(bodyCol.subarray(b * 3, b * 3 + 3), v * 3);
      if (r < rings - 1 && j < stride - 1) idx.push(v, v + stride, v + 1, v + 1, v + stride, v + stride + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
  const mesh = new THREE.Mesh(g, M.bodySkin); mesh.castShadow = mesh.receiveShadow = true; dragon.add(mesh);

  const centre = new THREE.Vector3(), lastCentre = new THREE.Vector3(), axis = new THREE.Vector3(), prevCentre = new THREE.Vector3();
  const ringCentre = (ring, out) => {
    const p = bodyGeo.attributes.position.array; out.set(0, 0, 0);
    for (let j = 0; j < stride - 1; j++) { const b = (ring * stride + j) * 3; out.x += p[b]; out.y += p[b + 1]; out.z += p[b + 2]; }
    return out.multiplyScalar(1 / (stride - 1));
  };
  return function updateNape() {
    const p = bodyGeo.attributes.position.array, n = bodyGeo.attributes.normal.array;
    ringCentre(RINGS - 1, lastCentre); ringCentre(RINGS - 2, prevCentre);
    axis.subVectors(lastCentre, prevCentre).normalize();
    for (let r = 0; r < rings; r++) {
      const neck = r < neckRings, src = FIRST_RING + Math.min(r, neckRings - 1);
      const f = neck ? r / (neckRings - 1) : 1, flare = 1 + FLARE * f * f * (3 - 2 * f);
      const capAngle = neck ? 0 : (r - neckRings + 1) / CAP_RINGS * Math.PI / 2;
      const scale = flare * Math.cos(capAngle), lift = CAP_HEIGHT * Math.sin(capAngle);
      ringCentre(src, centre);
      for (let j = 0; j < stride; j++) {
        const v = (r * stride + j) * 3, b = (src * stride + j) * 3;
        pos[v] = centre.x + (p[b] - centre.x) * scale + axis.x * lift;
        pos[v + 1] = centre.y + (p[b + 1] - centre.y) * scale + axis.y * lift;
        pos[v + 2] = centre.z + (p[b + 2] - centre.z) * scale + axis.z * lift;
      }
    }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals();
    const out = g.attributes.normal.array;
    // Weld shading: the first ring uses the neck's own normals, the UV seam averages both sides.
    out.set(n.subarray(FIRST_RING * stride * 3, (FIRST_RING + 1) * stride * 3), 0);
    for (let r = 1; r < rings; r++) {
      const a = r * stride * 3, b = (r * stride + stride - 1) * 3;
      for (let c = 0; c < 3; c++) { const m = (out[a + c] + out[b + c]) * .5; out[a + c] = out[b + c] = m; }
    }
    g.attributes.normal.needsUpdate = true;
    g.computeBoundingSphere();
  };
}
