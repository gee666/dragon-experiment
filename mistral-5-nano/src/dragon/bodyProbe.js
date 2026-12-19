// Questions about the body surface as it is now (after its last build): how far a point lies outside it, and where
// a point lands when it is moved onto the skin. Both work from the nearest ring of the body: the distance from the
// ring's centre against the radius of the body's section in that direction.
import * as THREE from 'three';
import { TAU } from '../lib/math.js';

const COARSE_STEP = 6;     // rings skipped in the first pass of the nearest-ring search

const _o = new THREE.Vector3();

// body: the body mesh; current: { points, F } of its last build; radial: vertices around one ring.
export function createBodyProbe(body, current, radial) {
  const stride = radial + 1, P = body.geometry.attributes.position.array;
  const radiusAt = (i, j) => {
    const k = (i * stride + j) * 3, p = current.points[i];
    return Math.hypot(P[k] - p.x, P[k + 1] - p.y, P[k + 2] - p.z);
  };
  const nearestRing = q => {
    const points = current.points;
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
  // Nearest ring, offset of q across it (x along S, y along U) and the section's radius in that direction.
  function section(q) {
    const i = nearestRing(q), { S, U } = current.F;
    _o.subVectors(q, current.points[i]);
    const x = _o.dot(S[i]), y = _o.dot(U[i]), f = (Math.atan2(x, y) + TAU) % TAU / TAU * radial;
    const j = Math.min(radial - 1, Math.floor(f)), w = f - j;
    return { i, x, y, radius: radiusAt(i, j) * (1 - w) + radiusAt(i, j + 1) * w };
  }

  // How far q lies outside the body (negative inside).
  function clearance(q) {
    const { x, y, radius } = section(q);
    return Math.hypot(x, y) - radius;
  }

  // Moves q (changed in place) across its ring onto the skin, `inset` below it.
  function ontoSkin(q, inset) {
    const { i, x, y, radius } = section(q), r = Math.hypot(x, y);
    if (r < 1e-6) return q;
    const { S, U } = current.F, k = (radius - inset) / r;
    return q.addScaledVector(S[i], x * (k - 1)).addScaledVector(U[i], y * (k - 1));
  }

  return { clearance, ontoSkin };
}
