// A sculpted limb: one swept surface from the root (hidden in the body) down to the end of the hand or foot.
// The cross-section is an ellipse around the bone line, shaped by muscle, bone and tendon brushes (lib/sculpt.js).
// Brushes are placed on the limb by [t, angle] (t: 0 at the root, 1 at the knuckles; angle: see ANGLE), so the
// anatomy data reads like a map of the limb. On the inside of every bend the skin is squeezed into a crease
// instead of folding through itself, and the sole is pressed flat onto the rock.
// Built in +x coordinates; the left limb is built the same way (on its own rock) inside a mirrored group.
import { TAU, V3, keyed, clamp } from '../../lib/math.js';
import { sweep, frames, curvePts } from '../../lib/sweep.js';
import { sculptAt } from '../../lib/sculpt.js';

// Angles around the limb. The frames keep "up" pointing out of the body, so 0 is the outer side; a quarter turn
// on is the back of the upper limb, the calf and the sole, three quarters the front of the limb and top of the foot.
export const ANGLE = { outer: 0, back: Math.PI / 2, inner: Math.PI, front: -Math.PI / 2 };
const OUTWARD = V3(1, 0, 0);
const CREASE = { start: .6, reach: .9 };   // the inside of a bend is squeezed past start, and never beyond reach, of its radius
const BEND_SPREAD = .04;                   // bends are measured over this length of the bone line
const JOINT_ROUNDING = .13;                // the bone line is rounded through each joint over about this length
const RELIEF_MIN = .55;                    // brushes never shrink the section below this fraction
// Vertex shade (multiplies the skin map): darker in hollows and bend creases, a little lighter on bulges.
const SHADE = { hollow: 3.2, crease: 1.6, bulge: .8, min: .5, max: 1.08 };
const SOLE = { lift: .004, soften: .025 };  // the sole flattens this far above the rock, eased in over soften

// Bend direction (towards the centre of the bend) and radius at each point of a path, measured over BEND_SPREAD
// either side; null where it runs straight.
function bendsOf(pts, T) {
  const n = pts.length, w = Math.max(1, Math.round(BEND_SPREAD / pts[0].distanceTo(pts[1])));
  return pts.map((p, i) => {
    const a = Math.max(0, i - w), b = Math.min(n - 1, i + w);
    const k = T[b].clone().sub(T[a]).divideScalar(Math.max(1e-6, pts[b].distanceTo(pts[a])));
    const c = k.length();
    return c > 1e-3 ? { n: k.divideScalar(c), radius: 1 / c } : null;
  });
}

// Like min(c, limit), but eased in from `from` so the crease has no hard edge.
function softLimit(c, from, limit) {
  if (c <= from) return c;
  const room = limit - from;
  return from + room * (1 - Math.exp(-(c - from) / room));
}

// Height above the rock, pressed flat into a sole just above it.
export function pressOnGround(point, groundAt) {
  const g = groundAt(point.x, point.z) + SOLE.lift, e = point.y - g;
  if (e < SOLE.soften) point.y = g + SOLE.soften * Math.exp(e / SOLE.soften - 1);
}

// Bilinear surface sampler over the vertex grid of a swept mesh: u along (ring fraction), v around (wraps).
export function sweptSurface(geometry, rings, radial) {
  const P = geometry.attributes.position.array, N = geometry.attributes.normal.array, stride = radial + 1;
  const sample = (arr, u, v) => {
    const x = clamp(u, 0, 1) * (rings - 1), y = (v - Math.floor(v)) * radial;
    const i = Math.min(rings - 2, Math.floor(x)), j = Math.min(radial - 1, Math.floor(y)), fx = x - i, fy = y - j;
    const at = (a, b, c) => arr[((i + a) * stride + j + b) * 3 + c];
    return [0, 1, 2].map(c => (at(0, 0, c) * (1 - fx) + at(1, 0, c) * fx) * (1 - fy) + (at(0, 1, c) * (1 - fx) + at(1, 1, c) * fx) * fy);
  };
  return { position: (u, v) => sample(P, u, v), normal: (u, v) => sample(N, u, v) };
}

// spec: { path, rings, radial, side, fore (half thickness keys across and along the limb's swing), features
// ([t, angle] brush paths), soleFrom (t from which the underside is pressed onto the rock) }.
// Rounds the corners of a path (ends kept): repeated 1-2-1 averaging, a gaussian of about `length`.
function roundCorners(pts, length) {
  const passes = Math.round(2 * (length / pts[0].distanceTo(pts[1])) ** 2), n = pts.length;
  let a = pts.map(p => p.clone()), b = pts.map(p => p.clone());
  for (let k = 0; k < passes; k++) {
    for (let i = 1; i < n - 1; i++) b[i].copy(a[i]).multiplyScalar(2).add(a[i - 1]).add(a[i + 1]).multiplyScalar(.25);
    [a, b] = [b, a];
  }
  return a;
}

export function createLimb(parent, spec, material, groundAt) {
  const { rings, radial, side, fore } = spec;
  const pts = roundCorners(curvePts(spec.path, rings - 1), JOINT_ROUNDING), F = frames(pts, OUTWARD), bends = bendsOf(pts, F.T);
  const ring = t => Math.round(clamp(t, 0, 1) * (rings - 1));
  // Point on the plain (unsculpted) surface at [t, angle].
  const restPoint = ([t, a]) => {
    const i = ring(t), p = pts[i].clone().addScaledVector(F.S[i], Math.sin(a) * keyed(fore, t)).addScaledVector(F.U[i], Math.cos(a) * keyed(side, t));
    return [p.x, p.y, p.z];
  };
  const features = spec.features.map(f => ({ ...f, path: f.path.map(restPoint) }));

  const shade = new Float32Array(rings * (radial + 1)), p = V3(0, 0, 0);
  const shape = (i, t, a) => {
    let x = Math.sin(a) * keyed(fore, t), y = Math.cos(a) * keyed(side, t);
    const r = Math.max(1e-4, Math.hypot(x, y));
    p.copy(pts[i]).addScaledVector(F.S[i], x).addScaledVector(F.U[i], y);
    const d = sculptAt(features, p.x, p.y, p.z), f = Math.max(RELIEF_MIN, 1 + d / r);
    x *= f; y *= f;
    let squeeze = 0;
    const b = bends[i];
    if (b) {
      const nx = b.n.dot(F.S[i]), ny = b.n.dot(F.U[i]), c = x * nx + y * ny;
      const c2 = softLimit(c, CREASE.start * b.radius, CREASE.reach * b.radius);
      x += nx * (c2 - c); y += ny * (c2 - c); squeeze = (c - c2) / r;
    }
    shade[i * (radial + 1) + Math.round(a / TAU * radial)] =
      clamp(1 - SHADE.hollow * Math.max(0, -d) - SHADE.crease * squeeze + SHADE.bulge * Math.max(0, d), SHADE.min, SHADE.max);
    return [x, y];
  };
  const soleRing = ring(spec.soleFrom);
  const mesh = sweep(parent, {
    pts, radial, material, shape, orient: () => F,
    tint: (t, a, i) => { const m = shade[i * (radial + 1) + Math.round(a / TAU * radial)]; return [m, m, m]; },
    uv: (t, a) => [t, a / TAU],
    warp: (i, j, q) => { if (i >= soleRing) pressOnGround(q, groundAt); },
  });
  return { mesh, pts, frames: F, restPoint, surface: sweptSurface(mesh.geometry, rings, radial) };
}
