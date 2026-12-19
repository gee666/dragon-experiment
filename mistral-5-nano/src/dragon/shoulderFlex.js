// The skin over the wing roots moves with the wings. A raised wing bunches the skin between its root and the spine
// into a bulge with a fold beside the root, and stretches the flank under the root flatter; a lowered wing stretches
// the back above the root smooth and swells the big muscles behind and below it, with a crease under the arm.
// The shapes are sculpt brushes on the body at rest ([ti, angle], radius and amount in world units, as in
// bodyAnatomy.js), mixed in per side each frame by how far that wing is turned up or down from its rest pose.
import { spline1, clamp } from '../lib/math.js';
import { sculptAt } from '../lib/sculpt.js';
import { bodySurfaceMap } from './bodyAnatomy.js';

const PI = Math.PI;
const RAISED = [
  { path: [[13.6, .38], [14.2, .42]], radius: .1, amount: .045 },
  { path: [[13.6, .58], [14.2, .6]], radius: .035, amount: -.03 },
  { path: [[13.6, 1.15], [14.2, 1.2]], radius: .18, amount: -.025 },
];
const LOWERED = [
  { path: [[13.6, .42], [14.2, .45]], radius: .12, amount: -.025 },
  { path: [[13.3, 1.0], [13.9, 1.15]], radius: .17, amount: .05 },
  { path: [[13.7, 1.0], [14.2, 1.0]], radius: .035, amount: -.025 },
];
const FULL = { raised: .9, lowered: 1.1 };   // turn from rest (radians) at which a shape is fully there
const REACH = 1e-4;                         // shape amounts (fraction of the radius) below this are left out

// ringRestT: rest spine parameter per ring; radial: vertices around; curve, bodyW, bodyH: the body at rest.
export function createShoulderFlex(ringRestT, radial, curve, bodyW, bodyH) {
  const { arcAt, meanRadius, toSurface } = bodySurfaceMap(curve, bodyW, bodyH), stride = radial + 1;
  const field = features => {
    const brushes = features.map(f => ({ ...f, path: f.path.map(toSurface) }));
    const out = new Float32Array(ringRestT.length * stride);
    ringRestT.forEach((ti, i) => {
      const w = spline1(bodyW, ti), h = spline1(bodyH, ti), mr = meanRadius(ti), s = arcAt(ti);
      for (let j = 0; j <= radial; j++) {
        const a = j / radial * 2 * PI, signed = a > PI ? a - 2 * PI : a;
        const d = sculptAt(brushes, signed * mr, s, 0) / Math.hypot(w * Math.sin(a), h * Math.cos(a));
        out[i * stride + j] = Math.abs(d) > REACH ? d : 0;
      }
    });
    return out;
  };
  const raised = field(RAISED), lowered = field(LOWERED);
  // Per side (index 0: the +x side, the first half of each ring; 1: the -x side): how much of each shape shows.
  const up = [0, 0], down = [0, 0];

  // side: +1 or -1 (the wing's x side); turn: how far that wing is raised from rest (radians, negative lowered).
  function flex(side, turn) {
    const k = side > 0 ? 0 : 1;
    up[k] = clamp(turn / FULL.raised, 0, 1); down[k] = clamp(-turn / FULL.lowered, 0, 1);
  }

  // Radius multiplier of vertex j of ring i.
  function relief(i, j) {
    const k = i * stride + j, side = 2 * j < radial ? 0 : 1;
    return 1 + up[side] * raised[k] + down[side] * lowered[k];
  }

  return { flex, relief };
}
