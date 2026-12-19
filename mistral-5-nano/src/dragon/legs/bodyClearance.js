// How far a point lies outside the body surface (negative inside), measured from the nearest ring of the body
// at rest (before the limbs are welded on): the distance from the ring's centre against the radius of the body's
// section in that direction. Used to find where a limb leaves the body.
import * as THREE from 'three';
import { TAU } from '../../lib/math.js';
import { RADIAL } from '../body.js';

const COARSE_STEP = 6;     // rings skipped in the first pass of the nearest-ring search

// bodyParts: { body, bodyPath } from createBody.
export function createBodyClearance({ body, bodyPath }) {
  const points = bodyPath(0), F = body.userData.frames, P = body.geometry.attributes.position.array, stride = RADIAL + 1;
  const o = new THREE.Vector3();
  const radiusAt = (i, j) => {
    const k = (i * stride + j) * 3, p = points[i];
    return Math.hypot(P[k] - p.x, P[k + 1] - p.y, P[k + 2] - p.z);
  };
  const nearestRing = q => {
    let best = 0, bestD = Infinity;
    const search = (from, to, step) => {
      for (let i = Math.max(0, from); i <= Math.min(points.length - 1, to); i += step) {
        const d = points[i].distanceToSquared(q);
        if (d < bestD) { bestD = d; best = i; }
      }
    };
    search(0, points.length - 1, COARSE_STEP);
    search(best - COARSE_STEP, best + COARSE_STEP, 1);
    return best;
  };
  return q => {
    const i = nearestRing(q);
    o.subVectors(q, points[i]);
    const x = o.dot(F.S[i]), y = o.dot(F.U[i]), a = (Math.atan2(x, y) + TAU) % TAU;
    const f = a / TAU * RADIAL, j = Math.min(RADIAL - 1, Math.floor(f)), w = f - j;
    return Math.hypot(x, y) - (radiusAt(i, j) * (1 - w) + radiusAt(i, j + 1) * w);
  };
}
