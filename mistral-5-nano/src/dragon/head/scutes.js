// Scutes: rows of bony knobs under the skin along the brow, nasal ridges, cheekbones, crown and jaw line.
// They are sculpt features of the surface itself (not separate meshes), so the scales run over them
// without a seam. Each row is a guide line; every knob is snapped onto the surface it raises.
import { lerp, hash3 } from '../../lib/math.js';
import { curvePts } from '../../lib/sweep.js';

const KNOB_LENGTH = 1.5;        // knobs are longer along the row than across it
const KNOB_HEIGHT = .9;         // bump height relative to the knob size
const SIZE_JITTER = .3;

export const SKULL_SCUTE_ROWS = [
  { path: [[.15,.235,.52],[.2,.21,.42],[.215,.2,.32],[.2,.225,.17]], count: 5, size: [.024, .02] },
  { path: [[.088,.218,.56],[.078,.192,.85],[.084,.176,1.12]], count: 10, size: [.017, .01] },
  { path: [[.27,.01,.3],[.31,-.005,.12],[.3,.005,-.04]], count: 5, size: [.017, .022] },
  { path: [[.07,.3,.22],[.08,.29,.02],[.09,.25,-.2]], count: 4, size: [.02, .024] },
];
export const JAW_SCUTE_ROWS = [
  { path: [[.17,-.13,.22],[.15,-.105,.7],[.12,-.085,1.06]], count: 9, size: [.016, .011] },
];

// Every knob of the given rows, snapped onto `surface` (a head surface without the knobs):
// { t, a, point, dir, size } with dir the direction of the row. The scale maps put a plate on each knob.
export function scuteKnobs(surface, rows, salt) {
  const knobs = [];
  rows.forEach((row, r) => {
    const pts = curvePts(row.path, row.count - 1);
    pts.forEach((p, k) => {
      const { t, a } = surface.project(p.x, p.y, p.z), { point } = surface.frame(t, a);
      const next = pts[Math.min(k + 1, pts.length - 1)], prev = pts[Math.max(k - 1, 0)];
      const dir = next.clone().sub(prev).normalize();
      const size = lerp(row.size[0], row.size[1], k / Math.max(1, row.count - 1)) * (1 - SIZE_JITTER / 2 + SIZE_JITTER * hash3(k, r, salt));
      knobs.push({ t, a, point, dir, size });
    });
  });
  return knobs;
}

// Sculpt features that raise the knobs.
export function knobFeatures(knobs) {
  return knobs.map(({ point, dir, size }) => {
    const half = size * (KNOB_LENGTH - 1);
    return {
      path: [point.clone().addScaledVector(dir, -half).toArray(), point.clone().addScaledVector(dir, half).toArray()],
      radius: size, amount: size * KNOB_HEIGHT,
    };
  });
}
