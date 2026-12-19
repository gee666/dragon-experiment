// Where the dorsal spines grow and how big they are. Shared by the body (which raises a mound of skin under each
// spine's root) and by the spines themselves. Spines are placed by spine parameter ti (0 = tail tip, see bodyCtrl),
// spaced by their own base length so big blades stand further apart than the small ones down the tail.
import { keyed, hash3, gauss } from '../lib/math.js';

// Height (world units) against ti: small at the neck end, big over the shoulders and the hips with a dip over
// the waist between them, smaller at the neck base and shrinking down the tail to the tip.
const HEIGHT = [
  [.6, .035], [2, .055], [4, .09], [6, .14], [8, .2], [9.6, .28], [11, .38], [12.1, .5], [12.8, .38],
  [13.3, .4], [14.1, .56], [14.8, .44], [15.4, .26], [16.3, .15], [17.3, .09],
];
// Base length along the back as a fraction of the height: broad, low blades on the tail, taller ones on the torso.
const BASE = [[0, 1.25], [6, 1.1], [11, .95], [14, .85], [17.3, .8]];
// Spacing between spine centres, in base lengths: wider gaps down the thin tail, so it does not read as a saw.
const GAP = [[0, 3], [4, 2.4], [8, 1.8], [10, 1.55], [12, 1.45]];
const SIZE_JITTER = .22, BASE_JITTER = .15;
// Between the wing roots the blades are lower, so the wing arms swing clear of them in every pose: by `amount` at ti,
// easing off over `width`. Only the heights change; the blades keep their places along the back.
const WING_ROOTS = { ti: 13.9, width: .5, amount: .6 };
const RANGE = [.75, 17.3];        // first and last ti with a spine (the spade covers the tail tip)
const ARC_SAMPLES = 2000;

// curve: the rest spine (tail tip first); nc: number of control points.
// Returns { spines: [{ ti, arc, height, base }] from the tail tip to the neck, arcAt(ti) (rest arc length) }.
export function layoutSpines(curve, nc) {
  const lengths = curve.getLengths(ARC_SAMPLES);
  const arcAt = ti => { const f = ti / (nc - 1) * ARC_SAMPLES, k = Math.min(ARC_SAMPLES - 1, Math.floor(f)); return lengths[k] + (lengths[k + 1] - lengths[k]) * (f - k); };
  const tiAt = s => { let k = 0; while (k < ARC_SAMPLES - 1 && lengths[k + 1] < s) k++; return (k + (s - lengths[k]) / Math.max(1e-9, lengths[k + 1] - lengths[k])) / ARC_SAMPLES * (nc - 1); };
  const spines = [];
  for (let s = arcAt(RANGE[1]), k = 0; s > arcAt(RANGE[0]); k++) {
    const ti = tiAt(s), height = keyed(HEIGHT, ti) * (1 + SIZE_JITTER * (hash3(k, 3, 17) - .5));
    const base = height * keyed(BASE, ti) * (1 + BASE_JITTER * (hash3(k, 5, 23) - .5));
    spines.push({ ti, arc: s, height: height * (1 - WING_ROOTS.amount * gauss(ti, WING_ROOTS.ti, WING_ROOTS.width)), base });
    s -= base * keyed(GAP, ti);
  }
  return { spines: spines.reverse(), arcAt };
}
