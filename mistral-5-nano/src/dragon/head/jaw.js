// Lower jaw: hinged group with a sculpted mandible (chin, lower lip, jaw muscle, throat folds) and the tongue.
import * as THREE from 'three';
import { lerp, clamp, V3, fbm, keyed, gauss } from '../../lib/math.js';
import { sweep, curvePts } from '../../lib/sweep.js';
import { makeHeadSurface, ringT, foldedAngle } from './surface.js';
import { scuteFeatures, JAW_SCUTE_ROWS } from './scutes.js';

const JAW_PIVOT = [0, -.045, -.07];          // hinge position inside the skull
const JAW_Z0 = -.1, JAW_Z1 = 1.31;
const JAW_RINGS = 116, JAW_RADIAL = 88;
const SCALE_REPEAT = 3;
export const JAW_MOUTH_ANGLE = .8;                  // |angle| below which the top is mouth floor
const JAW_MOUTH_T = [.06, .95];
const JAW_TOP = .035;

const JAW_WIDTH = [[0,0],[.06,.2],[.2,.26],[.4,.225],[.65,.185],[.85,.165],[.95,.14],[.99,.07],[1,0]];
const JAW_BOTTOM = [[0,0],[.06,.15],[.22,.195],[.45,.15],[.7,.118],[.9,.105],[.97,.08],[1,0]];

const LOWER_LIP = .014, LOWER_LIP_ANGLE = 1.02, LOWER_LIP_SPREAD = .14;
const GUM_RIDGE = .01, GUM_ANGLE = .66, GUM_SPREAD = .08;

const JAW_FEATURES = [
  // Chin, mandible ridge along the lower side, jaw muscle at the back.
  { path: [[0,-.085,1.2],[0,-.075,1.28]], radius: .05, amount: .018 },
  { path: [[.16,-.13,.2],[.15,-.105,.7],[.12,-.085,1.1]], radius: .03, amount: .012 },
  { path: [[.2,-.09,.06]], radius: .09, amount: .03 },
  // Gular folds under the throat and small folds at the mouth corner.
  { path: [[0,-.18,.1],[0,-.15,.5]], radius: .11, amount: .006, waves: { axis: [0,0,1], freq: 75 } },
  { path: [[.22,.0,.3]], radius: .06, amount: .004, waves: { axis: [0,1,.3], freq: 150 } },
];

// Tongue: flattened tapering tube resting on the mouth floor, with a groove down its middle.
const TONGUE_PATH = [[0,.015,.08],[0,.03,.4],[0,.025,.72],[0,.03,.92]];
const TONGUE_WIDTH = [[0,.1],[.5,.095],[.85,.06],[1,.006]];
const TONGUE_THICKNESS = [[0,.035],[.6,.024],[1,.005]];

const isMouthFloor = (t, a) => foldedAngle(a) < JAW_MOUTH_ANGLE && t > JAW_MOUTH_T[0] && t < JAW_MOUTH_T[1];

function jawSection(t, a) {
  const s = Math.sin(a), c = Math.cos(a), w = keyed(JAW_WIDTH, t);
  return [Math.sign(s) * Math.pow(Math.abs(s), .8) * w, Math.sign(c) * Math.pow(Math.abs(c), .8) * (c > 0 ? JAW_TOP : keyed(JAW_BOTTOM, t))];
}

function jawLip(t, a) {
  const aa = foldedAngle(a), along = clamp((t - .08) * 10, 0, 1) * clamp((.97 - t) * 25, 0, 1);
  const gum = isMouthFloor(t, a) ? GUM_RIDGE * gauss(aa, GUM_ANGLE, GUM_SPREAD) : 0;
  return along * (LOWER_LIP * gauss(aa, LOWER_LIP_ANGLE, LOWER_LIP_SPREAD) + gum);
}

const JAW_SURFACE = {
  z0: JAW_Z0, z1: JAW_Z1, section: jawSection, lip: jawLip, features: JAW_FEATURES,
  detail: { amount: .006, scale: 9 },
};
export const jawSurface = makeHeadSurface({
  ...JAW_SURFACE, features: [...JAW_FEATURES, ...scuteFeatures(makeHeadSurface(JAW_SURFACE), JAW_SCUTE_ROWS, 13)],
});

// Darker in folds; the underside of the jaw is paler, like a reptile's throat.
function jawTint(t0, a) {
  const t = ringT(t0), c = Math.cos(a), disp = jawSurface.evaluate(t, a)[3];
  const cavity = clamp(1 + 3.5 * disp, .7, 1.18), belly = clamp(-c - .3, 0, 1) * .22;
  const m = (.9 + .14 * fbm(c * 2 + 4, Math.sin(a) * 2, t * 5)) * cavity;
  return [m * (1.02 + belly), m * (1 + belly * .85), m * (.95 + belly * .5)];
}

export function createJaw(head, M) {
  const jaw = new THREE.Group(); jaw.position.set(...JAW_PIVOT); head.add(jaw);
  const pts = Array.from({ length: JAW_RINGS }, (_, i) => V3(0, 0, lerp(JAW_Z0, JAW_Z1, ringT(i / (JAW_RINGS - 1)))));
  sweep(jaw, {
    pts, radial: JAW_RADIAL, material: M.limbSkin, mouthMaterial: M.mouthMat, tint: jawTint,
    vrep: SCALE_REPEAT, uScale: SCALE_REPEAT,
    shape: (i, t0, a) => jawSurface.evaluate(ringT(t0), a).slice(0, 2),
    mouth: (t0, a) => isMouthFloor(ringT(t0), a),
  });
  sweep(jaw, {
    pts: curvePts(TONGUE_PATH, 39), radial: 24, material: M.tongueMat,
    shape: (i, t, a) => {
      const s = Math.sin(a), c = Math.cos(a), groove = 1 - .35 * gauss(foldedAngle(a), 0, .25);
      return [s * keyed(TONGUE_WIDTH, t), c * keyed(TONGUE_THICKNESS, t) * (c > 0 ? groove : .6)];
    },
  });
  return jaw;
}
