// A lofted head part (skull or jaw): a straight path along local z, a base cross-section and sculpt
// features on top. Gives the sweep its shape and lets other parts find points and normals on the surface.
import * as THREE from 'three';
import { lerp, TAU, fbm } from '../../lib/math.js';
import { sculptAt } from '../../lib/sculpt.js';

const RING_EVEN_MIX = .45;           // 0 = cosine ring spacing (dense ends), 1 = even spacing
const NORMAL_STEP = 1e-3;            // finite-difference step for surface normals
const CAP_FADE = 30;                  // displacement fades out over the last 1/CAP_FADE at both closed ends
const PROJECT_STEPS = 720;           // angular search resolution when projecting a point onto the surface

// Section angle folded to 0..PI (0 = top, PI = bottom), the same on both sides.
export const foldedAngle = a => Math.abs(a > Math.PI ? a - TAU : a);

// Ring parameter: denser rings at both closed ends so the caps stay round.
export const ringT = t0 => lerp((1 - Math.cos(Math.PI * t0)) / 2, t0, RING_EVEN_MIX);

// section(t, a) -> [x, y] base cross-section; a = 0 points up, a = PI/2 towards +x.
// lip(t, a) -> extra radial offset described in section space (lips, gums).
// detail = { amount, scale } high-frequency skin noise.
// reshape(x, y, z) -> radial scale applied last (optional), e.g. skin wrapped around the eyes.
export function makeHeadSurface({ z0, z1, section, lip, features, detail, reshape = null }) {
  const out = [0, 0, 0, 0];
  function evaluate(t, a) {
    const [bx, by] = section(t, a), z = lerp(z0, z1, t), len = Math.max(Math.hypot(bx, by), 1e-6);
    const s = Math.sin(a), c = Math.cos(a);
    const cap = Math.min(1, t * CAP_FADE, (1 - t) * CAP_FADE);
    const disp = cap * (sculptAt(features, bx, by, z) + lip(t, a)
      + detail.amount * fbm(c * detail.scale, s * detail.scale, t * detail.scale * 4));
    let k = (len + disp) / len;
    if (reshape) k *= reshape(bx * k, by * k, z);
    out[0] = bx * k; out[1] = by * k; out[2] = z; out[3] = len * (k - 1);
    return out;
  }
  const _p = new THREE.Vector3(), _pt = new THREE.Vector3(), _pa = new THREE.Vector3();
  // Point and outward normal at (t, a).
  function frame(t, a, point = new THREE.Vector3(), normal = new THREE.Vector3()) {
    evaluate(t, a); _p.set(out[0], out[1], out[2]);
    evaluate(Math.min(1, t + NORMAL_STEP), a); _pt.set(out[0], out[1], out[2]).sub(_p);
    evaluate(t, a + NORMAL_STEP); _pa.set(out[0], out[1], out[2]).sub(_p);
    normal.crossVectors(_pt, _pa).normalize();
    point.copy(_p);
    return { point, normal };
  }
  // Parameters of the surface point radially "under" a local point (same z, same direction from the axis).
  function project(x, y, z) {
    const t = (z - z0) / (z1 - z0), target = Math.atan2(x, y);
    let bestA = 0, best = Infinity;
    for (let k = 0; k < PROJECT_STEPS; k++) {
      const a = k / PROJECT_STEPS * TAU, [bx, by] = section(t, a);
      const d = Math.abs(Math.atan2(Math.sin(Math.atan2(bx, by) - target), Math.cos(Math.atan2(bx, by) - target)));
      if (d < best) { best = d; bestA = a; }
    }
    return { t, a: bestA };
  }
  return { evaluate, frame, project, z0, z1 };
}
