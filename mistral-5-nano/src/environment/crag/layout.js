// Where things are on the crag: the broken outline of the cliff top, the ground the dragon occupies (kept clear
// of boulders, gravel and plants), and the line its tail rests along (the rock is fitted under it).
// World units (metres); the cliff top is around y = 0.
import { createNoise2D } from '../../lib/noise.js';
import { seededRandom } from '../../lib/random.js';
import { TAU, smoothstep } from '../../lib/math.js';

export const CLIFF_CENTER_Z = -2.35;
const OUTLINE_SEED = 40177;

// Plan of the top: a polygon of straight broken edges (corners: count, angular jitter as a share of their spacing,
// radius jitter) around the old rounded footprint, with a little noise along the edges.
const OUTLINE = { corners: 23, angleJitter: .38, radiusJitter: [-.1, .06], noise: .05, noiseScale: 2.3 };
const BASE_RADIUS = 4.65;
const baseRadius = a => BASE_RADIUS * (1 + .065 * Math.sin(a * 5) + .045 * Math.sin(a * 11) + .025 * Math.cos(a * 19));

// Footprint of the dragon on the rock (x, z, radius): belly, the four feet and the tail where it lies low.
const DRAGON_FOOTPRINT = [
  [0, -1.45, 1.2], [0, -.4, 1.2], [0, .6, 1.1],
  [.95, -1.1, .75], [-.95, -1.1, .75], [.9, 1.0, .75], [-.9, 1.0, .75],
  [-.2, -2.9, .55], [-.4, -3.7, .5],
];

// The four feet (x, z) and how far around them the rock is kept fairly even, so the toes can grip it.
const FEET = [[.95, -1.1], [-.95, -1.1], [.9, 1.0], [-.9, 1.0]];
const FOOT_REACH = [.55, 1.1];

// Underside of the tail at rest, from the hips to where it lifts off the cliff edge: x, z, height of its lowest
// point, half width. Rock is kept below it (with TAIL_GAP), and where it lies on the rock the rock rises to meet it.
// The gap is wider where the tail is raised over the boulder and its curve is followed less closely.
const TAIL_UNDERSIDE = [
  [-.05, -2.5, .946, .35], [-.1, -2.95, .93, .34], [-.25, -3.4, .96, .32], [-.35, -3.85, 1.06, .3], [-.5, -4.15, 1.12, .29],
  [-.55, -4.3, 1.055, .28], [-.5, -4.6, .79, .26], [-.4, -4.9, .47, .24], [-.35, -5.05, .3, .23], [-.2, -5.4, .134, .23],
  [.2, -5.65, .125, .22], [.6, -5.8, .129, .21], [1, -5.9, .098, .2], [1.4, -5.95, .081, .19], [1.8, -5.92, .11, .18],
  [2.2, -5.9, .152, .17], [2.6, -5.8, .153, .16], [3, -5.5, .11, .15], [3.2, -5.4, .143, .14], [3.4, -5.25, .231, .13],
  [3.6, -5, .415, .13],
];
const TAIL_GAP = { resting: .018, raised: .05, raisedFrom: [.2, .6] };
const TAIL_FLATNESS = 1.45;        // the tail is wider than deep: its underside rises over this many half widths
const TAIL_RESTING = .25;          // the tail rests on the rock where its underside is below this height
const TAIL_KEEP_OUT = .25;         // props stay this far beyond the tail's half width

const outlineRandom = seededRandom(OUTLINE_SEED);
const outlineNoise = createNoise2D(OUTLINE_SEED + 1);
const corners = Array.from({ length: OUTLINE.corners }, (_, k) => {
  const a = (k + .5 + (outlineRandom() - .5) * 2 * OUTLINE.angleJitter) / OUTLINE.corners * TAU;
  const [lo, hi] = OUTLINE.radiusJitter, r = baseRadius(a) * (1 + lo + (hi - lo) * outlineRandom());
  return { a, x: Math.cos(a) * r, z: Math.sin(a) * r };
});

// Radius of the top's outline at angle a (around the cliff centre): where the ray meets the polygon edge.
export function outlineRadius(a) {
  a = ((a % TAU) + TAU) % TAU;
  let k = corners.findIndex(c => c.a > a);
  if (k < 0) k = 0;
  const p = corners[(k + OUTLINE.corners - 1) % OUTLINE.corners], q = corners[k];
  const dx = Math.cos(a), dz = Math.sin(a), ex = q.x - p.x, ez = q.z - p.z;
  const r = (p.x * ez - p.z * ex) / (dx * ez - dz * ex);
  return r + OUTLINE.noise * outlineNoise.fbm(dx * OUTLINE.noiseScale, dz * OUTLINE.noiseScale, 3);
}

// Distance inside the outline (negative outside), in metres measured along the radius.
export function insideRim(x, z) {
  const dz = z - CLIFF_CENTER_Z;
  return outlineRadius(Math.atan2(dz, x)) - Math.hypot(x, dz);
}

const inDragonFootprint = (x, z, margin = 0) =>
  DRAGON_FOOTPRINT.some(([px, pz, r]) => (x - px) ** 2 + (z - pz) ** 2 < (r + margin) ** 2);

// 1 under a foot, falling to 0 away from the feet.
export function footWeight(x, z) {
  let near = Infinity;
  for (const [fx, fz] of FEET) near = Math.min(near, Math.hypot(x - fx, z - fz));
  return 1 - smoothstep(FOOT_REACH[0], FOOT_REACH[1], near);
}

const tailGap = bottom => TAIL_GAP.resting + (TAIL_GAP.raised - TAIL_GAP.resting) * smoothstep(...TAIL_GAP.raisedFrom, bottom);

// Nearest point of the tail underside: distance across, height of the underside there and half width.
const _near = { distance: Infinity, bottom: 0, halfWidth: 0 };
function nearestTail(x, z) {
  _near.distance = Infinity;
  for (let k = 0; k < TAIL_UNDERSIDE.length - 1; k++) {
    const [ax, az, ay, aw] = TAIL_UNDERSIDE[k], [bx, bz, by, bw] = TAIL_UNDERSIDE[k + 1];
    const ex = bx - ax, ez = bz - az, len2 = ex * ex + ez * ez;
    const u = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / len2));
    const d = Math.hypot(x - ax - ex * u, z - az - ez * u);
    if (d < _near.distance) { _near.distance = d; _near.bottom = ay + (by - ay) * u; _near.halfWidth = aw + (bw - aw) * u; }
  }
  return _near;
}

// Highest the rock may reach at (x, z) without entering the tail: under its round underside, rising to the sides.
export function tailCeiling(x, z) {
  const { distance: d, bottom, halfWidth } = nearestTail(x, z), w = halfWidth * TAIL_FLATNESS;
  const rise = d < w ? w - Math.sqrt(w * w - d * d) : w + (d - w) * 2;
  return bottom - tailGap(bottom) + rise;
}

// Where the tail lies on the rock: { weight (0..1, 1 right under it), height the rock should rise to }.
export function tailBed(x, z) {
  const { distance: d, bottom, halfWidth: w } = nearestTail(x, z);
  const weight = (1 - smoothstep(.5 * w, 1.6 * w, d)) * (1 - smoothstep(TAIL_RESTING - .08, TAIL_RESTING, bottom));
  return { weight, height: bottom - tailGap(bottom) };
}

const nearTail = (x, z, margin = 0) => { const t = nearestTail(x, z); return t.distance < t.halfWidth + TAIL_KEEP_OUT + margin; };

// Ground free for loose stones and plants: on the top, off the dragon and its tail.
export const isClearGround = (x, z, margin = 0) => insideRim(x, z) > margin && !inDragonFootprint(x, z, margin) && !nearTail(x, z, margin);
