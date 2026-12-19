// Leg skin: scale maps painted for one limb surface (u along the limb, v once around it), in the same style and
// colours as the body skin (bodySkin.js) so the legs grow out of the body without a change of skin. Big rough
// scales on the outside and the front, smaller ones behind, small ones on the inside, fine darker scales in the
// folds of the joints and where the leg leaves the body, rows of keeled scutes down the front of the lower leg and
// over the top of the foot, pebbly pads under the foot. Lower legs and feet are dusty from the rock.
import * as THREE from 'three';
import { clamp, lerp, hash3, smoothstep, fbm, TAU } from '../lib/math.js';
import { makeScaleField, mottle } from './scaleField.js';

const MAP = [1536, 768];
const CANDIDATES = [800, 440];
const KIND = { scale: 0, scute: 1, fold: 2, joint: 3, sole: 4 };

// Scale radii (world units) by side of the limb, and for the special zones.
const SIZE = { outer: .031, front: .028, back: .02, inner: .014, fold: .011, joint: .013, sole: .0085 };
const LOWER_LEG = { t: [.45, .8], scale: .78 };   // scales shrink down the lower leg
const JOINT_REACH = [.06, .22];          // clearance from the body over which scales grow from joint size
const JOINT_ZONE = [.3, .45];           // the body is only looked for on the upper limb, faded out over this t range
const ZONE_KIND = .5;                   // joint or fold weight above which a scale takes that kind
const SOLE_NORMAL = -.3;                // on the foot, skin facing further down than this is sole
const SCUTE_SPACING = 2.05;             // along a scute row, in scute radii
const SCUTE_COLUMNS = 1;                // scutes either side of each row's middle one
const SCUTE_SHRINK = .2;                // side columns are this much smaller than the middle one
const SCUTE_GAP = 1.02;                 // side columns sit this far out, in sums of neighbouring radii
const SCUTE_FADE = [.6, .18];           // scutes start and end smaller: size at the band ends, fraction of the band faded

// Look: colours (sRGB 0..1), matching the body's flank, low flank, dust and joint skin.
const OUTER = [.23, .212, .158], INNER = [.27, .245, .185], DUST = [.33, .3, .24], JOINT = [.27, .25, .185];
const SOLE = [.2, .18, .145], SEAM = [.035, .03, .022], WEAR = [.31, .29, .23];
const JOINT_BLEND = .7;
const ROUGH = { [KIND.scale]: .68, [KIND.scute]: .6, [KIND.fold]: .78, [KIND.joint]: .5, [KIND.sole]: .86 };
const DOME = { [KIND.scale]: .9, [KIND.scute]: .55, [KIND.fold]: .95, [KIND.joint]: .9, [KIND.sole]: 1 };
const KEEL = { height: .24, width: .18 };
const TILT = .3;                        // scales lift towards their lower edge, overlapping like tiles down the leg
const GROOVE = 1.8, CORNER = 1.55, MIN_EDGE_SOFTNESS = .004, EDGE_SHADE = .74, SEAM_DARKNESS = .6;
const JITTER = .34, BLOTCH = { scale: 1.1, edges: [.02, .28], amount: .45 }, SPECKLE = { chance: .05, lift: .35 };
const DUSTY = { t: [.55, .97], amount: .5, scale: 3 };
const FOLD_DARK = .75, SOLE_DARK = .85;
const MATERIAL = { bumpScale: 6, clearcoat: .08, clearcoatRoughness: .6 };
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

  // Colour by side and height: darker outside, lighter inside, joint skin near the body, dust towards the feet.
  const sideColor = (v, ch) => lerp(INNER[ch], OUTER[ch], (1 + Math.cos(v * TAU)) / 2);

  function paint(cell, out) {
    const s = cell.seed, kind = s ? s.kind : KIND.scale, r = cell.r;
    const q = Math.max(cell.d1 / Math.max(1e-6, cell.d1 + cell.edge), cell.d1 / (r * CORNER));
    const inside = smoothstep(0, Math.max(cell.groove * GROOVE, MIN_EDGE_SOFTNESS), cell.edge) * (1 - smoothstep(.84, 1, q));
    const radial = clamp(1 - q * q, 0, 1), rounded = Math.sqrt(radial), seam = 1 - inside;
    let h = inside * lerp(.85, .15 + .85 * lerp(rounded, radial, .5), DOME[kind]);
    let keel = 0;
    if (s) {
      if (s.shade === undefined) {
        // Seeds copied across the seam (v - 1, v + 1) get the same look as the original.
        const v = s.v - Math.floor(s.v), p = s.point;
        s.lu = lengthU(s.u, v); s.lv = lengthV(s.u, v);
        const jitter = 1 - JITTER / 2 + JITTER * hash3(s.u * 997, v * 991, 11);
        const blotch = 1 - BLOTCH.amount * smoothstep(BLOTCH.edges[0], BLOTCH.edges[1], mottle(p, BLOTCH.scale));
        const speckle = hash3(s.u * 571, v * 577, 5) < SPECKLE.chance ? 1 + SPECKLE.lift : 1;
        s.shade = jitter * blotch * speckle;
        s.dust = DUSTY.amount * smoothstep(DUSTY.t[0], DUSTY.t[1], s.u) * clamp(fbm(p[0] * DUSTY.scale, p[1] * DUSTY.scale, p[2] * DUSTY.scale) + .6, 0, 1);
        s.joint = kind === KIND.joint ? JOINT_BLEND : 0;
      }
      const du = (cell.u - s.u) * s.lu, dv = (cell.v - s.v) * s.lv;
      if (kind !== KIND.scute && kind !== KIND.sole) h += TILT * clamp(du / r, -1, 1) * inside;
      if (kind === KIND.scute) keel = (1 - smoothstep(0, r * KEEL.width, Math.abs(dv))) * inside * rounded;
      h += KEEL.height * keel;
    }
    const shade = s ? s.shade : 1, dust = s ? s.dust : 0, joint = s ? s.joint : 0;
    const wear = keel * .7 + (kind === KIND.scute ? .25 * radial : 0);
    const rim = lerp(EDGE_SHADE, 1, smoothstep(0, .6, radial));
    const dark = kind === KIND.fold ? FOLD_DARK : kind === KIND.sole ? SOLE_DARK : 1;
    for (let ch = 0; ch < 3; ch++) {
      let base = kind === KIND.sole ? SOLE[ch] : lerp(sideColor(cell.v, ch), JOINT[ch], joint);
      base = lerp(base * shade * dark, WEAR[ch] * shade, clamp(wear, 0, 1));
      base = lerp(base, DUST[ch], dust);
      out[ch] = lerp(base * rim, SEAM[ch], seam * SEAM_DARKNESS);
    }
    out[3] = clamp(h, 0, 1);
    out[4] = lerp(ROUGH[kind] + .1 * dust - .08 * wear, .92, seam);
    return out;
  }

  const maps = makeScaleField({ width: MAP[0], height: MAP[1], position: surface.position, layout, paint, fixedSeeds: scuteRows(), salt: 71, candidateGrid: CANDIDATES, wrap: true });
  return new THREE.MeshPhysicalMaterial({
    map: maps.color, bumpMap: maps.surface, bumpScale: MATERIAL.bumpScale, roughnessMap: maps.surface, roughness: 1, metalness: 0,
    vertexColors: true, clearcoat: MATERIAL.clearcoat, clearcoatRoughness: MATERIAL.clearcoatRoughness,
  });
}
