// Shared eye placement, and the skin of the skull wrapped around the eyeball. Around the eye the skull
// surface is pulled onto a sphere just larger than the eyeball, except inside an almond-shaped opening
// where it sinks behind the ball. The skull itself forms the fixed eyelids, so there is no seam.
import * as THREE from 'three';
import { V3 } from '../../lib/math.js';

export const EYE_POSITION = [.192, .09, .37];
const EYE_LOOK = [.82, .1, .56];             // outward and forward, level, so the brow shades it
export const EYE_RADIUS = .078;
export const LID_WRAP = EYE_RADIUS + .008;           // skin radius around the ball, the lid thickness
const BEHIND_BALL = EYE_RADIUS - .012;              // skin radius inside the opening
const OPENING = [.93, .7];                           // half width / half height of the almond, as sines
const OPENING_SOFTNESS = .22;
const INFLUENCE = [.09, .13];                      // full effect within, fades out by

// Eye frame for the +x side; the -x side mirrors it.
export function eyeBasis(side) {
  const ez = V3(side * EYE_LOOK[0], EYE_LOOK[1], EYE_LOOK[2]).normalize();
  const ex = new THREE.Vector3().crossVectors(V3(0, 1, 0), ez).normalize(), ey = new THREE.Vector3().crossVectors(ez, ex);
  return { ex, ey, ez };
}
const BASIS = eyeBasis(1);
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

// Where the direction from the eye centre to (ax, y, z) points through the almond opening: below 1 inside it,
// 1 on its edge, growing outwards; 2 for directions pointing back into the head.
function almondOf(ex, ey, ez, d) {
  const ux = ex / d, uy = ey / d, uz = ez / d;
  const lx = ux * BASIS.ex.x + uy * BASIS.ex.y + uz * BASIS.ex.z;
  const ly = ux * BASIS.ey.x + uy * BASIS.ey.y + uz * BASIS.ey.z;
  const lz = ux * BASIS.ez.x + uy * BASIS.ez.y + uz * BASIS.ez.z;
  return lz > 0 ? Math.hypot(lx / OPENING[0], ly / OPENING[1]) : 2;
}

// How far a head-space point lies from the edge of the eye opening, measured as above (1 = the lid margin).
export function eyeOpening(x, y, z) {
  const ex = Math.abs(x) - EYE_POSITION[0], ey = y - EYE_POSITION[1], ez = z - EYE_POSITION[2];
  return almondOf(ex, ey, ez, Math.max(1e-6, Math.hypot(ex, ey, ez)));
}

// Takes a skull point (x, y at height z along the skull) and returns the radial scale that wraps it around the eye.
export function eyeSocketScale(x, y, z) {
  const ax = Math.abs(x), ex = ax - EYE_POSITION[0], ey = y - EYE_POSITION[1], ez = z - EYE_POSITION[2];
  const d = Math.hypot(ex, ey, ez);
  const weight = 1 - smooth(INFLUENCE[0], INFLUENCE[1], d);
  if (weight <= 0) return 1;
  const almond = almondOf(ex, ey, ez, d);
  const target = BEHIND_BALL + (LID_WRAP - BEHIND_BALL) * smooth(1 - OPENING_SOFTNESS, 1 + OPENING_SOFTNESS * .3, almond);
  // Find the scale s along the section's radial ray (x, y) that lands at distance `target` from the eye centre.
  const len2 = ax * ax + y * y, dot = ax * EYE_POSITION[0] + y * EYE_POSITION[1];
  const c = EYE_POSITION[0] ** 2 + EYE_POSITION[1] ** 2 + ez * ez - target * target;
  const disc = dot * dot - len2 * c;
  const s = (dot + Math.sqrt(Math.max(0, disc))) / len2;
  return 1 + (s - 1) * weight;
}
