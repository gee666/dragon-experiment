// Lower jaw: hinged group with a sculpted mandible and the tongue. Its lip edge sits just inside the
// overhanging upper lip, so the closed mouth reads as one lip line; inside, the mouth floor dips for the tongue.
import * as THREE from 'three';
import { lerp, clamp, V3, fbm, keyed, gauss, bezier2, smoothstep, TAU } from '../../lib/math.js';
import { sweep, curvePts } from '../../lib/sweep.js';
import { makeHeadSurface, ringT, foldedAngle } from './surface.js';
import { scuteKnobs, knobFeatures, JAW_SCUTE_ROWS } from './scutes.js';
import { UPPER_FANG_Z, LOWER_FANG_Z } from './dentition.js';
import { mouthShade, lipSeam } from './mouthShade.js';

export const JAW_PIVOT = [0, -.045, -.07];   // hinge position inside the skull
const JAW_Z0 = -.1, JAW_Z1 = 1.33;
const JAW_RINGS = 150, JAW_RADIAL = 120;
export const JAW_MOUTH_ANGLE = .85;          // folded section angle of the lower lip edge; above it is mouth floor
const MOUTH_T = [.04, .1, .94, .985];

// Along the jaw: half width at the lip edge, depth of the underside, height of the lip edge (jaw space).
const JAW_WIDTH = [[0,0],[.06,.2],[.2,.25],[.4,.21],[.65,.174],[.85,.162],[.94,.148],[.98,.105],[.995,.05],[1,0]];
const JAW_BOTTOM = [[0,0],[.06,.15],[.22,.195],[.45,.15],[.7,.118],[.9,.1],[.97,.075],[1,0]];
const LIP_EDGE = [[0,0],[.06,.008],[.15,.014],[.9,.012],[.97,.008],[1,0]];
const FLOOR = -.016;                 // mouth floor in the middle, below the lip edge
const CLOSED_TOP = .012;             // rounded top where there is no mouth (hinge, chin)
const SIDE_WALL = .5;                // side stays vertical this far down (fraction of the depth)

const LOWER_LIP = .008, LOWER_LIP_ANGLE = JAW_MOUTH_ANGLE + .08, LOWER_LIP_SPREAD = .08;
const GUM_RIDGE = .007, GUM_ANGLE = JAW_MOUTH_ANGLE - .12, GUM_SPREAD = .07;

const JAW_FEATURES = [
  // Chin, mandible ridge along the lower side, jaw muscle at the back.
  { path: [[0,-.08,1.22],[0,-.07,1.3]], radius: .05, amount: .016 },
  { path: [[.17,-.11,.2],[.155,-.085,.7],[.13,-.07,1.1]], radius: .028, amount: .011 },
  { path: [[.2,-.08,.06]], radius: .09, amount: .03 },
  // Bulge over the root of the lower fang.
  { path: [[.155,-.01,LOWER_FANG_Z - JAW_PIVOT[2]]], radius: .026, amount: .012 },
  // Shallow hollow under the upper fang, so it lies against the jaw instead of cutting into it.
  { path: [[.16,-.03,UPPER_FANG_Z - JAW_PIVOT[2]],[.155,-.07,UPPER_FANG_Z - JAW_PIVOT[2]]], radius: .018, amount: -.008 },
  // Gular folds under the throat and small folds at the mouth corner.
  { path: [[0,-.18,.1],[0,-.15,.5]], radius: .11, amount: .006, waves: { axis: [0,0,1], freq: 75 } },
  { path: [[.22,-.02,.3]], radius: .06, amount: .004, waves: { axis: [0,1,.3], freq: 150 } },
];

// Tongue: flattened tapering tube resting on the mouth floor, with a groove down its middle.
const TONGUE_PATH = [[0,-.012,.08],[0,-.006,.4],[0,-.01,.72],[0,-.006,.95]];
const TONGUE_WIDTH = [[0,.1],[.5,.092],[.85,.058],[1,.006]];
const TONGUE_THICKNESS = [[0,.026],[.6,.02],[1,.005]];
const BELLY_PALE = .22;              // the underside of the jaw is paler, like a reptile's throat
// Inside the mouth (mouthShade.js): dark from the mouth corner to here along the jaw, gums round the tooth row, and
// the floor darker under the tongue. The tongue darkens towards its root and on its underside.
const MOUTH_BACK_T = [.12, .62], GUM_SHADE_SPREAD = .1, UNDER_TONGUE = [.15, .5];
const TONGUE_BACK = [0, .7], TONGUE_UNDERSIDE = .6;

const mouthAmount = t => smoothstep(MOUTH_T[0], MOUTH_T[1], t) * (1 - smoothstep(MOUTH_T[2], MOUTH_T[3], t));
const isMouthFloor = (t, a) => foldedAngle(a) < JAW_MOUTH_ANGLE && mouthAmount(t) > .5;

function jawSection(t, a) {
  const phi = foldedAngle(a), side = a < Math.PI ? 1 : -1;
  const w = keyed(JAW_WIDTH, t), bot = keyed(JAW_BOTTOM, t), edge = keyed(LIP_EDGE, t);
  let p;
  if (phi <= JAW_MOUTH_ANGLE) {
    const s = phi / JAW_MOUTH_ANGLE, m = mouthAmount(t), top = Math.min(CLOSED_TOP, w * .3);
    const floor = bezier2([0, FLOOR], [w * .55, FLOOR], [w * .92, edge], [w, edge], s);
    const closed = bezier2([0, edge + top], [w * .6, edge + top], [w, edge + top * .6], [w, edge], s);
    p = [lerp(closed[0], floor[0], m), lerp(closed[1], floor[1], m)];
  } else {
    const s = (phi - JAW_MOUTH_ANGLE) / (Math.PI - JAW_MOUTH_ANGLE);
    p = bezier2([w, edge], [w, lerp(edge, -bot, SIDE_WALL)], [w * .55, -bot], [0, -bot], s);
  }
  return [side * p[0], p[1]];
}

function jawLip(t, a) {
  const phi = foldedAngle(a), m = mouthAmount(t);
  const gum = phi < JAW_MOUTH_ANGLE ? GUM_RIDGE * gauss(phi, GUM_ANGLE, GUM_SPREAD) : 0;
  return m * (LOWER_LIP * gauss(phi, LOWER_LIP_ANGLE, LOWER_LIP_SPREAD) + gum);
}

const JAW_SURFACE = {
  z0: JAW_Z0, z1: JAW_Z1, section: jawSection, lip: jawLip, features: JAW_FEATURES,
  detail: { amount: .004, scale: 9 },
};
export const jawKnobs = scuteKnobs(makeHeadSurface(JAW_SURFACE), JAW_SCUTE_ROWS, 13);
export const jawSurface = makeHeadSurface({ ...JAW_SURFACE, features: [...JAW_FEATURES, ...knobFeatures(jawKnobs)] });

// Darker in folds; the underside of the jaw is paler.
function jawTint(t0, a) {
  const t = ringT(t0), c = Math.cos(a), disp = jawSurface.evaluate(t, a)[3];
  const cavity = clamp(1 + 3.5 * disp, .62, 1.18), belly = clamp(-c - .3, 0, 1) * BELLY_PALE;
  const m = (.92 + .12 * fbm(c * 2 + 4, Math.sin(a) * 2, t * 5)) * cavity;
  const skin = [m * (1 + belly), m * (1 + belly * .85), m * (1 + belly * .55)];
  const phi = foldedAngle(a), open = smoothstep(.5, .7, mouthAmount(t)), inside = smoothstep(JAW_MOUTH_ANGLE, JAW_MOUTH_ANGLE - .08, phi) * open;
  const seam = lerp(1, lipSeam(JAW_MOUTH_ANGLE - phi), open);
  if (inside <= 0) return skin.map(v => v * seam);
  const back = 1 - smoothstep(MOUTH_BACK_T[0], MOUTH_BACK_T[1], t);
  const mouth = mouthShade(back * back, gauss(phi, GUM_ANGLE, GUM_SHADE_SPREAD), 1 - smoothstep(UNDER_TONGUE[0], UNDER_TONGUE[1], phi));
  return mouth.map((v, k) => lerp(skin[k], v, inside) * seam);
}

function tongueTint(t, a) {
  const back = 1 - smoothstep(TONGUE_BACK[0], TONGUE_BACK[1], t);
  return mouthShade(back * back, 0, TONGUE_UNDERSIDE * smoothstep(.2, -.4, Math.cos(a)));
}

export function createJaw(head, M) {
  const jaw = new THREE.Group(); jaw.position.set(...JAW_PIVOT); head.add(jaw);
  const pts = Array.from({ length: JAW_RINGS }, (_, i) => V3(0, 0, lerp(JAW_Z0, JAW_Z1, ringT(i / (JAW_RINGS - 1)))));
  sweep(jaw, {
    pts, radial: JAW_RADIAL, material: M.jawSkin, mouthMaterial: M.mouthMat, tint: jawTint,
    uv: (t0, a) => [ringT(t0), a / TAU],
    shape: (i, t0, a) => jawSurface.evaluate(ringT(t0), a).slice(0, 2),
    mouth: (t0, a) => isMouthFloor(ringT(t0), a),
  });
  sweep(jaw, {
    pts: curvePts(TONGUE_PATH, 39), radial: 24, material: M.tongueMat, tint: tongueTint,
    shape: (i, t, a) => {
      const s = Math.sin(a), c = Math.cos(a), groove = 1 - .35 * gauss(foldedAngle(a), 0, .25);
      return [s * keyed(TONGUE_WIDTH, t), c * keyed(TONGUE_THICKNESS, t) * (c > 0 ? groove : .6)];
    },
  });
  return jaw;
}
