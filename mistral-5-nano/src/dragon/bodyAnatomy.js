// Anatomy under the body skin: chest and shoulder muscles, the shoulder blades, faint ribs, the waist, the
// haunches, the neck muscles and skin folds at the neck base and in the armpits.
// Features are sculpt brushes (lib/sculpt.js) placed by spine parameter ti (0..NC-1, see bodyCtrl) and angle
// around the body (0 = spine, PI = belly midline); they are converted to surface distances (along the spine,
// around the section) so radii and amounts are in world units. All features are mirrored left/right.
import { clamp, fbm, spline1, smoothstep } from '../lib/math.js';
import { sculptAt } from '../lib/sculpt.js';

const PI = Math.PI;
const SKIN_LUMPS = { amount: .014, scale: 1.6 };   // low, irregular unevenness everywhere
const RIB_PERIOD = .17, FOLD_PERIOD = .085, ARMPIT_FOLD_PERIOD = .07;
const RIB_SLANT = .45;                              // ribs sweep back towards the belly
const ARC_SAMPLES = 2000;
const FOLD_AREA = 1.3;                              // fold mask reaches a little beyond each fold feature
const RELIEF_LIMIT = [.72, 1.4];                    // relief never shrinks or grows a section by more than this
const TAIL_ANATOMY = [8.4, 9.4];                    // ti over which the anatomy fades in down the tail

// [ti, angle] paths, radius and amount in world units.
const FEATURES = [
  // Chest: two heavy pectorals either side of a breastbone furrow over a deep keel, a crease where they end on the ribcage.
  { path: [[14.4, 2.8], [14.1, 2.4], [13.9, 2.05]], radius: .27, amount: .13, taper: [1, .55] },
  { path: [[13.35, PI], [14.65, PI]], radius: .08, amount: -.045 },
  { path: [[13.9, PI], [14.55, PI]], radius: .26, amount: .07 },
  { fold: true, path: [[13.62, 2.95], [13.58, 2.25]], radius: .055, amount: -.03 },
  // Shoulders: the mass over each fore leg root, the shoulder blade rolling under the skin with a hollow behind
  // it, and the big wing muscle the wing arm grows out of.
  { path: [[14.45, 1.35], [14.05, 1.75]], radius: .27, amount: .12 },
  { path: [[13.65, .38], [13.95, .85], [14.2, 1.3]], radius: .12, amount: .075, taper: [.6, 1] },
  { path: [[13.4, .5], [13.85, 1.4]], radius: .08, amount: -.04 },
  { path: [[14.35, .55], [13.95, .72]], radius: .26, amount: .12 },
  // The neck widens into the shoulders over trapezius-like slopes.
  { path: [[15.4, .72], [14.7, .78], [14.15, .55]], radius: .2, amount: .08, taper: [.5, 1] },
  // Ribcage, faint ribs on the flank, the waist tucked in before the hips.
  { path: [[13.3, 1.5], [13.9, 1.85]], radius: .35, amount: .05 },
  { path: [[12.75, 1.45], [13.75, 1.55]], radius: .32, amount: .02, waves: { axis: [RIB_SLANT, 1, 0], freq: 2 * PI / RIB_PERIOD } },
  { path: [[12.55, 1.25], [12.55, 2.5]], radius: .26, amount: -.085 },
  { path: [[12.2, PI], [12.95, PI]], radius: .26, amount: -.07 },
  // Haunches over the hind leg roots, the hip bone ridge, a dip in the back between ribs and hips.
  { path: [[12.15, .95], [11.95, 1.45]], radius: .26, amount: .11 },
  { path: [[12.4, .45], [11.85, .55]], radius: .1, amount: .035 },
  { path: [[12.45, 0], [12.85, 0]], radius: .16, amount: -.035 },
  // Tail root: the haunches run on into the tail as one mass. Rope-like muscles either side of the spine and the
  // heavy muscle low on each side that pulls the thigh back, with a shallow groove between them, fading down the tail.
  { path: [[12.3, .5], [11, .55], [9.4, .6]], radius: .14, amount: .06, taper: [1, .35] },
  { path: [[12.1, 1.75], [11, 1.65], [9.8, 1.55]], radius: .2, amount: .08, taper: [1, .3] },
  { path: [[12.2, 1.1], [10.4, 1.05], [9, 1]], radius: .05, amount: -.022, taper: [1, .4] },
  // Neck: rope-like muscles low on the sides and along the back of the neck, a groove between them.
  { path: [[14.7, 2.3], [15.4, 2.05], [16.4, 1.92], [17.3, 1.88]], radius: .085, amount: .048, taper: [1.3, .6] },
  { path: [[14.9, .62], [16, .55], [17.3, .6]], radius: .09, amount: .042, taper: [1.2, .7] },
  { path: [[15, 1.35], [16.5, 1.3], [17.4, 1.3]], radius: .05, amount: -.025 },
  // Skin folds on the inside of the neck bend (back and sides of the neck base) and in each armpit.
  { fold: true, path: [[14.6, .3], [15.45, .45]], radius: .16, amount: .018, waves: { axis: [-.3, 1, 0], freq: 2 * PI / FOLD_PERIOD } },
  { fold: true, path: [[14.7, 1.0], [15.3, 1.25]], radius: .12, amount: .014, waves: { axis: [-.5, 1, 0], freq: 2 * PI / FOLD_PERIOD } },
  { fold: true, path: [[13.95, 1.85], [13.72, 2.25]], radius: .05, amount: -.035 },
  { fold: true, path: [[13.92, 1.9], [13.7, 2.35]], radius: .1, amount: .014, waves: { axis: [1, .6, 0], freq: 2 * PI / ARMPIT_FOLD_PERIOD } },
  // Groin crease in front of each hind leg.
  { fold: true, path: [[12.35, 1.75], [12.45, 2.2]], radius: .05, amount: -.03 },
];

// Maps [ti, angle] on the body at rest to surface distances [around, along, 0] (world units), the space the sculpt
// brushes work in. curve is the rest spine; bodyW/bodyH are the rest half-width and half-depth per control point.
export function bodySurfaceMap(curve, bodyW, bodyH) {
  const nc = bodyW.length, lengths = curve.getLengths(ARC_SAMPLES);
  const arcAt = ti => { const f = ti / (nc - 1) * ARC_SAMPLES, k = Math.min(ARC_SAMPLES - 1, Math.floor(f)); return lengths[k] + (lengths[k + 1] - lengths[k]) * (f - k); };
  const meanRadius = ti => (spline1(bodyW, ti) + spline1(bodyH, ti)) * .5;
  const toSurface = ([ti, a]) => [a * meanRadius(ti), arcAt(ti), 0];
  return { arcAt, meanRadius, toSurface };
}

// Relief per vertex (radius multiplier), crease depth (for shading the hollows) and fold mask (0..1, where the skin
// folds and wants small scales), for rings at rest parameters ringRestT and `radial` steps around.
// curve is the rest spine; bodyW/bodyH are the rest half-width and half-depth per control point.
export function anatomyRelief(ringRestT, radial, curve, bodyW, bodyH) {
  const { arcAt, toSurface } = bodySurfaceMap(curve, bodyW, bodyH);
  const features = FEATURES.map(f => ({ ...f, path: f.path.map(toSurface) }));
  const foldAreas = features.filter(f => f.fold).map(f => ({ path: f.path, radius: f.radius * FOLD_AREA, amount: 1 }));
  const rings = ringRestT.length, n = rings * (radial + 1), relief = new Float32Array(n), crease = new Float32Array(n), folds = new Float32Array(n);
  for (let i = 0; i < rings; i++) {
    const ti = ringRestT[i], w = spline1(bodyW, ti), h = spline1(bodyH, ti), mr = (w + h) * .5, s = arcAt(ti);
    // The thin end of the tail is left smooth; anatomy fades in towards the tail root.
    const on = smoothstep(TAIL_ANATOMY[0], TAIL_ANATOMY[1], ti);
    for (let j = 0; j <= radial; j++) {
      const a = j / radial * 2 * PI, signed = a > PI ? a - 2 * PI : a;
      const r = Math.hypot(w * Math.sin(a), h * Math.cos(a));
      const lumps = SKIN_LUMPS.amount * fbm(Math.cos(a) * SKIN_LUMPS.scale, Math.sin(a) * SKIN_LUMPS.scale, s * SKIN_LUMPS.scale);
      const d = on * sculptAt(features, signed * mr, s, 0) + lumps * mr;
      const k = i * (radial + 1) + j;
      relief[k] = clamp(1 + d / r, RELIEF_LIMIT[0], RELIEF_LIMIT[1]);
      crease[k] = Math.max(0, -d);
      folds[k] = Math.min(1, on * sculptAt(foldAreas, signed * mr, s, 0));
    }
  }
  return { relief, crease, folds };
}
