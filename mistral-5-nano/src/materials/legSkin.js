// Leg skin: scale maps painted for one limb surface (u along the limb, v once around it), in the same style and
// colours as the body skin (bodySkin.js) so the legs grow out of the body without a change of skin. Big rough
// scales on the outside and the front, smaller ones behind, small ones on the inside, fine darker scales in the
// folds of the joints and where the leg leaves the body, rows of keeled scutes down the front of the lower leg and
// over the top of the foot, pebbly pads under the foot. Lower legs and feet are dusty from the rock.
import * as THREE from 'three';
import { clamp, lerp, hash3, smoothstep, fbm, TAU } from '../lib/math.js';
import { makeScaleField, shingleShape, mottle } from './scaleField.js';
import { createSkinMaterial } from './skinMaterial.js';
import { skinTone, finishScale } from './skinPalette.js';

const MAP = [1536, 768];
const CANDIDATES = [800, 440];
const KIND = { scale: 0, scute: 1, fold: 2, joint: 3, sole: 4 };

// Scale radii (world units) by side of the limb, and for the special zones.
const SIZE = { outer: .031, front: .028, back: .02, inner: .014, fold: .011, joint: .013, sole: .0085 };
const LOWER_LEG = { t: [.45, .8], scale: .78 };   // scales shrink down the lower leg
const JOINT_REACH = [.04, .4];           // clearance from the body over which scales grow from joint size
const JOINT_ZONE = [.3, .45];           // the body is only looked for on the upper limb, faded out over this t range
const ZONE_KIND = .5;                   // joint or fold weight above which a scale takes that kind
const SOLE_NORMAL = -.3;                // on the foot, skin facing further down than this is sole
const SCUTE_SPACING = 2.05;             // along a scute row, in scute radii
const SCUTE_COLUMNS = 1;                // scutes either side of each row's middle one
const SCUTE_SHRINK = .2;                // side columns are this much smaller than the middle one
const SCUTE_GAP = 1.02;                 // side columns sit this far out, in sums of neighbouring radii
const SCUTE_FADE = [.6, .18];           // scutes start and end smaller: size at the band ends, fraction of the band faded

// Look. Exposure (skinTone) of the outside and the inside of the leg, the sole's colour, shingle shape per kind
// (see shingleShape), roughness and weathering.
const EXPOSURE = { outer: .42, inner: .08 };
const SOLE = [.2, .18, .13], SOLE_DARK = .85;
const SHAPE = {
  [KIND.scale]: { tilt: .7, keel: .08, keelWidth: .25 }, [KIND.scute]: { tilt: .45, keel: .26, keelWidth: .18 },
  [KIND.fold]: { tilt: .55 }, [KIND.joint]: { tilt: .7, keel: .08, keelWidth: .25 }, [KIND.sole]: { tilt: .15 },
};
const ROUGH = { [KIND.scale]: .6, [KIND.scute]: .54, [KIND.fold]: .72, [KIND.joint]: .6, [KIND.sole]: .86 };
const RELIEF = { reference: .04, depth: .3 };   // height map range: scales of this radius use it all; relief per radius
const JITTER = .14, BLOTCH = { scale: 1.1, edges: [.02, .28], amount: .32 }, SPECKLE = { chance: .04, lift: .2 };
const DUSTY = { t: [.5, .97], amount: .55, scale: 3 };
const FOLD_DARK = .72;
const DULL = { scale: 1.6, amount: .14 };
const METRIC_STEP = .002;               // u, v step for measuring surface lengths

// limb: { surface (position(u, v), normal(u, v)), restPoint([t, angle]) } from createLimb; spec: the leg's anatomy
// data (folds, scutes, soleFrom); bodyClearance(point): distance outside the body.
export function createLegSkin(limb, spec, bodyClearance) {
  const { surface } = limb;
  const folds = spec.folds.map(f => ({ at: limb.restPoint(f.at), radius: f.radius }));
  const point = new THREE.Vector3();
  // Surface length of one unit of u, or of v, at (u, v).
  const span = (u0, v0, u1, v1) => { const a = surface.position(u0, v0), b = surface.position(u1, v1); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); };
  const lengthU = (u, v) => { const u0 = Math.max(0, u - METRIC_STEP), u1 = Math.min(1, u + METRIC_STEP); return span(u0, v, u1, v) / (u1 - u0); };
  const lengthV = (u, v) => span(u, v - METRIC_STEP, u, v + METRIC_STEP) / (2 * METRIC_STEP);
  const foldWeight = p => folds.reduce((m, f) => Math.max(m, Math.exp(-((p[0] - f.at[0]) ** 2 + (p[1] - f.at[1]) ** 2 + (p[2] - f.at[2]) ** 2) / (f.radius * f.radius))), 0);
  const jointWeight = (u, p) => u > JOINT_ZONE[1] ? 0 :
    (1 - smoothstep(JOINT_ZONE[0], JOINT_ZONE[1], u)) * (1 - smoothstep(JOINT_REACH[0], JOINT_REACH[1], bodyClearance(point.fromArray(p))));
  const isSole = (u, v) => u > spec.soleFrom && surface.normal(u, v)[1] < SOLE_NORMAL;

  // Rows of scutes: one down the middle of each band and SCUTE_COLUMNS either side, smaller and staggered by half
  // a step; they grow in at the top of the band and shrink again at its end.
  function scuteRows() {
    const seeds = [];
    for (const band of spec.scutes) {
      const v0 = ((band.angle / TAU) % 1 + 1) % 1, length = band.t[1] - band.t[0];
      for (let u = band.t[0]; u < band.t[1];) {
        const f = (u - band.t[0]) / length, edge = smoothstep(0, SCUTE_FADE[1], Math.min(f, 1 - f));
        const r0 = band.radius * lerp(SCUTE_FADE[0], 1, edge), step = r0 * SCUTE_SPACING / lengthU(u, v0), around = lengthV(u, v0);
        for (let c = -SCUTE_COLUMNS; c <= SCUTE_COLUMNS; c++) {
          const r = r0 * (1 - SCUTE_SHRINK * Math.abs(c));
          seeds.push({ u: u + (c ? step / 2 : 0), v: v0 + c * (r0 + r) * SCUTE_GAP / around, r, kind: KIND.scute });
        }
        u += step;
      }
    }
    return seeds;
  }

  function layout(u, v, p) {
    const a = v * TAU, c = Math.cos(a), s = Math.sin(a);
    if (isSole(u, v)) return { r: SIZE.sole, kind: KIND.sole };
    let r = (c > 0 ? SIZE.outer : SIZE.inner) * c * c + (s > 0 ? SIZE.back : SIZE.front) * s * s;
    r *= lerp(1, LOWER_LEG.scale, smoothstep(LOWER_LEG.t[0], LOWER_LEG.t[1], u));
    const fold = foldWeight(p), joint = jointWeight(u, p);
    r = lerp(r, SIZE.fold, fold);
    r = lerp(r, SIZE.joint, joint);
    return { r, kind: joint > ZONE_KIND ? KIND.joint : fold > ZONE_KIND ? KIND.fold : KIND.scale };
  }

  // Per scale, once: colour by side (darker outside, lighter inside), blotches, dust towards the feet, roughness.
  function lookOf(s) {
    const v = s.v - Math.floor(s.v), p = s.point;   // seeds copied across the seam (v - 1, v + 1) look like the original
    const jitter = 1 - JITTER / 2 + JITTER * hash3(s.u * 997, v * 991, 11);
    const blotch = 1 - BLOTCH.amount * smoothstep(BLOTCH.edges[0], BLOTCH.edges[1], mottle(p, BLOTCH.scale));
    const speckle = hash3(s.u * 571, v * 577, 5) < SPECKLE.chance ? 1 + SPECKLE.lift : 1;
    const dark = s.kind === KIND.fold ? FOLD_DARK : s.kind === KIND.sole ? SOLE_DARK : 1, shade = jitter * blotch * speckle * dark;
    const base = s.kind === KIND.sole ? SOLE : skinTone(lerp(EXPOSURE.inner, EXPOSURE.outer, (1 + Math.cos(v * TAU)) / 2));
    s.base = base.map(c => c * shade);
    s.dust = DUSTY.amount * smoothstep(DUSTY.t[0], DUSTY.t[1], s.u) * clamp(fbm(p[0] * DUSTY.scale, p[1] * DUSTY.scale, p[2] * DUSTY.scale) + .6, 0, 1);
    s.rough = ROUGH[s.kind] + DULL.amount * mottle(p, DULL.scale);
  }

  function paint(cell, out) {
    const s = cell.seed;
    if (!s.base) lookOf(s);
    const shape = shingleShape(cell, SHAPE[s.kind]);
    finishScale(out, s.base, shape, s);
    out[3] = shape.height * cell.r / RELIEF.reference;
    return out;
  }

  const maps = makeScaleField({ width: MAP[0], height: MAP[1], position: surface.position, layout, paint, flow: 1, fixedSeeds: scuteRows(), salt: 71, candidateGrid: CANDIDATES, wrap: true });
  return createSkinMaterial(maps, RELIEF.reference * RELIEF.depth);
}
