// Skull: lofted upper head with sculpted brow ridges, eye sockets, cheekbones, nasal ridges, nostrils,
// horn bosses, an overhanging upper lip and skin folds. Its underside is the palate (mouth material).
import * as THREE from 'three';
import { lerp, clamp, V3, fbm, keyed, gauss } from '../../lib/math.js';
import { sweep } from '../../lib/sweep.js';
import { makeHeadSurface, ringT, foldedAngle } from './surface.js';
import { eyeSocketScale } from './eyeSocket.js';
import { scuteFeatures, SKULL_SCUTE_ROWS } from './scutes.js';

const SKULL_Z0 = -.44, SKULL_Z1 = 1.38;     // back of skull .. snout tip, along local z
const SKULL_RINGS = 170, SKULL_RADIAL = 144;
const SCALE_REPEAT = 3;                             // finer scales on the face than on the neck
export const PALATE_ANGLE = 2.3;                    // |angle| beyond which the underside is palate
const PALATE_T = [.36, .935];
const NOSTRIL = [.1, .142, 1.255];

// Half width, top height and bottom depth of the base section along the skull (t = 0 back, 1 tip).
const SKULL_WIDTH = [[0,0],[.05,.2],[.13,.3],[.24,.335],[.34,.305],[.44,.25],[.58,.2],[.75,.18],[.88,.18],[.95,.16],[.985,.1],[1,0]];
const SKULL_TOP = [[0,0],[.05,.2],[.13,.28],[.25,.3],[.37,.29],[.47,.235],[.6,.195],[.78,.17],[.9,.165],[.96,.135],[.985,.08],[1,0]];
const SKULL_BOTTOM = [[0,0],[.05,.2],[.14,.25],[.24,.2],[.33,.11],[.42,.05],[.98,.035],[1,0]];

// Upper lip: a rounded flange just outside the palate edge, with a groove above it.
const LIP_BULGE = .022, LIP_ANGLE = 2.18, LIP_SPREAD = .13;
const LIP_FESTOON = .5, LIP_FESTOON_FREQ = 150;     // lip bulges out between the teeth
const LIP_GROOVE = -.01, LIP_GROOVE_ANGLE = 1.92, LIP_GROOVE_SPREAD = .07;
const GUM_RIDGE = .014, GUM_ANGLE = 2.45, GUM_SPREAD = .07;
const PALATE_RUGAE = .006, PALATE_RUGAE_FREQ = 70;
const NAPE_SHADE = .22, NAPE_SHADE_T = [.07, .24];  // back of the head darkens towards the neck tone

const SKULL_FEATURES = [
  // Brow ridge overhanging the eye, and the socket under it.
  { path: [[.15,.215,.54],[.2,.19,.43],[.215,.18,.33],[.2,.21,.16]], radius: .032, amount: .045 },
  { path: [[.245,.03,.45],[.265,.02,.3]], radius: .022, amount: .014 },
  // Ridge running from the eye down the side of the snout.
  { path: [[.2,.16,.5],[.17,.15,.72],[.15,.13,.98]], radius: .028, amount: .016, taper: [1, .2] },
  // Paired nasal ridges with a groove between them.
  { path: [[.085,.215,.55],[.075,.19,.85],[.08,.175,1.16]], radius: .026, amount: .017 },
  { path: [[0,.21,.6],[0,.18,1.12]], radius: .028, amount: -.012 },
  // Nostril bosses and the nostrils carved into them.
  { path: [[.08,.14,1.2],[.095,.13,1.29]], radius: .045, amount: .03 },
  { path: [[.095,.15,1.235],[.108,.138,1.28]], radius: .015, amount: -.034 },
  // Rounded snout tip and chin of the upper jaw.
  { path: [[0,.0,1.34]], radius: .05, amount: .012 },
  // Bosses the horns grow out of.
  { path: [[.15,.22,-.1],[.18,.26,-.2]], radius: .07, amount: .05 },
  { path: [[.29,.05,-.02]], radius: .055, amount: .035 },
  { path: [[.2,.25,.34]], radius: .03, amount: .02 },
  // Temporal muscle behind the eye and the crest on top of the skull.
  { path: [[.24,.16,.1],[.22,.2,-.08]], radius: .08, amount: .022 },
  { path: [[0,.3,.28],[0,.3,0],[0,.22,-.3]], radius: .03, amount: .018 },
  // Cheekbone with a groove under it, and the jaw muscle near the hinge.
  { path: [[.27,.01,.33],[.31,-.005,.12],[.3,.005,-.08]], radius: .034, amount: .03 },
  { path: [[.27,-.035,.3],[.3,-.055,.06]], radius: .02, amount: -.012 },
  { path: [[.3,-.06,0]], radius: .07, amount: .02 },
  // Skin folds: temple, mouth corner and the back of the head where it meets the neck.
  { path: [[.27,.1,.21]], radius: .06, amount: .004, waves: { axis: [0,.4,1], freq: 150 } },
  { path: [[.26,-.03,.25]], radius: .06, amount: .005, waves: { axis: [0,1,.4], freq: 160 } },
  { path: [[.2,0,-.3],[.14,.16,-.34]], radius: .08, amount: .006, waves: { axis: [0,0,1], freq: 90 } },
];

const isPalate = (t, a) => foldedAngle(a) > PALATE_ANGLE && t > PALATE_T[0] && t < PALATE_T[1];

function skullSection(t, a) {
  const s = Math.sin(a), c = Math.cos(a), w = keyed(SKULL_WIDTH, t), top = keyed(SKULL_TOP, t), bot = keyed(SKULL_BOTTOM, t);
  const p = lerp(2.1, 2.9, clamp((t - .35) / .4, 0, 1));
  return [Math.sign(s) * Math.pow(Math.abs(s), 2 / p) * w, Math.sign(c) * Math.pow(Math.abs(c), 2 / p) * (c > 0 ? top : bot)];
}

function skullLip(t, a) {
  const aa = foldedAngle(a), along = clamp((t - .37) * 12, 0, 1) * clamp((.975 - t) * 25, 0, 1);
  const palate = isPalate(t, a) ? GUM_RIDGE * gauss(aa, GUM_ANGLE, GUM_SPREAD) + PALATE_RUGAE * Math.max(0, Math.sin(t * PALATE_RUGAE_FREQ)) * gauss(aa, Math.PI, .4) : 0;
  return along * (LIP_BULGE * (1 + LIP_FESTOON * Math.sin(t * LIP_FESTOON_FREQ)) * gauss(aa, LIP_ANGLE, LIP_SPREAD) + LIP_GROOVE * gauss(aa, LIP_GROOVE_ANGLE, LIP_GROOVE_SPREAD) + palate);
}

const SKULL_SURFACE = {
  z0: SKULL_Z0, z1: SKULL_Z1, section: skullSection, lip: skullLip, features: SKULL_FEATURES,
  detail: { amount: .007, scale: 9 }, reshape: eyeSocketScale,
};
export const skullSurface = makeHeadSurface({
  ...SKULL_SURFACE, features: [...SKULL_FEATURES, ...scuteFeatures(makeHeadSurface(SKULL_SURFACE), SKULL_SCUTE_ROWS, 11)],
});

// Darker in grooves and sockets, lighter on ridges; slightly warmer on the lips; darker towards the neck.
function skullTint(t0, a) {
  const t = ringT(t0), c = Math.cos(a), disp = skullSurface.evaluate(t, a)[3];
  const cavity = clamp(1 + 3.5 * disp, .7, 1.18), lip = gauss(foldedAngle(a), LIP_ANGLE, .15) * .08;
  const nape = 1 - NAPE_SHADE * clamp((NAPE_SHADE_T[1] - t) / (NAPE_SHADE_T[1] - NAPE_SHADE_T[0]), 0, 1);
  const m = (.9 + .14 * fbm(c * 2, Math.sin(a) * 2, t * 5) - .1 * Math.max(0, c) * (1 - t)) * cavity * nape;
  return [m * (1.02 + lip), m * (1 + lip * .6), m * .95];
}

export function createSkull(head, M) {
  const pts = Array.from({ length: SKULL_RINGS }, (_, i) => V3(0, 0, lerp(SKULL_Z0, SKULL_Z1, ringT(i / (SKULL_RINGS - 1)))));
  sweep(head, {
    pts, radial: SKULL_RADIAL, material: M.limbSkin, mouthMaterial: M.mouthMat, tint: skullTint,
    vrep: SCALE_REPEAT, uScale: SCALE_REPEAT,
    shape: (i, t0, a) => skullSurface.evaluate(ringT(t0), a).slice(0, 2),
    mouth: (t0, a) => isPalate(ringT(t0), a),
  });
  // Dark nostril lining sunk into the carved nostril.
  for (const side of [-1, 1]) {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), M.nostrilMat);
    nostril.position.set(side * NOSTRIL[0], NOSTRIL[1], NOSTRIL[2]);
    nostril.scale.set(.012, .01, .03); nostril.rotation.set(-.2, side * .35, 0);
    head.add(nostril);
  }
}
