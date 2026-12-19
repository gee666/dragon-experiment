// Skull: lofted upper head. The cross-section is bony: a flat top plate with a hard edge (canthus) to
// slab-like sides that end in an overhanging upper lip, and a vaulted palate inside the mouth that the
// lower jaw closes into. Sculpt features add the brow, the hollow in front of the eye, cheekbones,
// nasal bones, flared nostrils, horn bosses and skin folds.
import { lerp, clamp, V3, fbm, keyed, gauss, bezier2, smoothstep, TAU } from '../../lib/math.js';
import { sweep } from '../../lib/sweep.js';
import { makeHeadSurface, ringT, foldedAngle } from './surface.js';
import { eyeSocketScale, EYE_POSITION } from './eyeSocket.js';
import { mouthShade, lipSeam } from './mouthShade.js';
import { scuteKnobs, knobFeatures, SKULL_SCUTE_ROWS } from './scutes.js';
import { nostrilFeatures, NOSTRIL_BOSS } from './nostril.js';
import { LOWER_FANG_Z } from './dentition.js';

const SKULL_Z0 = -.44, SKULL_Z1 = 1.38;     // back of skull .. snout tip, along local z
const SKULL_RINGS = 260, SKULL_RADIAL = 180;
export const PALATE_ANGLE = 2.3;                    // folded section angle of the upper lip edge; beyond it is palate
const MOUTH_T = [.34, .4, .935, .975];              // palate fades in after the mouth corner and out at the snout tip

// Along the skull (t = 0 back, 1 tip): half width at lip level, top height, depth of the closed underside
// behind the mouth, half width of the flat top plate (fraction of the width) and height of the lip edge.
const SKULL_WIDTH = [[0,0],[.05,.2],[.13,.3],[.24,.335],[.34,.31],[.44,.265],[.58,.215],[.75,.2],[.86,.196],[.93,.186],[.97,.155],[.99,.095],[1,0]];
const SKULL_TOP = [[0,0],[.05,.2],[.13,.28],[.25,.3],[.37,.29],[.47,.24],[.6,.19],[.78,.165],[.88,.16],[.94,.142],[.975,.108],[.993,.058],[1,0]];
const SKULL_BOTTOM = [[0,0],[.05,.2],[.14,.25],[.24,.2],[.33,.12],[.42,.075],[.9,.068],[.97,.055],[1,0]];
const TOP_PLATE = [[0,.8],[.4,.86],[.5,.72],[.6,.58],[.9,.55],[1,.62]];
const LIP_LINE = [[0,0],[.05,-.05],[.2,-.062],[.6,-.062],[.85,-.057],[.95,-.048],[.985,-.036],[1,0]];
const SIDE_WALL = .42;               // how far up the side stays vertical above the lip (fraction of the height)
const LIP_ROLL = .013;               // the lip edge rolls down this far before the palate turns inwards
const PALATE_VAULT = -.01;           // height of the palate roof in the middle
const PALATE_INSET = .72;            // where the vault flattens out (fraction of the width)

// Upper lip: a rounded labial rim along the lip edge, a groove above it and a notch the lower fang slots into.
const LIP_BULGE = .012, LIP_ANGLE = PALATE_ANGLE - .07, LIP_SPREAD = .07;
const LIP_GROOVE = -.006, LIP_GROOVE_ANGLE = PALATE_ANGLE - .3, LIP_GROOVE_SPREAD = .08;
const GUM_RIDGE = .008, GUM_ANGLE = PALATE_ANGLE + .14, GUM_SPREAD = .06;
const PALATE_RUGAE = .004, PALATE_RUGAE_FREQ = 70;
const FANG_NOTCH = { radius: .022, amount: -.02 };
const SNOUT_PINCH = { width: .03, radius: .035 };   // the snout narrows where the lower fang passes it
const NAPE_SHADE = .22, NAPE_SHADE_T = [.07, .24];  // back of the head darkens towards the neck tone
// The heavy brow shades the top of the eye socket; the whole socket is a little darker.
const BROW_SHADE = { amount: .5, reach: [.085, .16], lift: [-.02, .05] };
const SOCKET_SHADE = { amount: .2, reach: [.08, .13] };
// Inside the mouth (mouthShade.js): dark from the mouth corner to here along the skull, gums round the tooth row.
const MOUTH_BACK_T = [.4, .76], GUM_SHADE_SPREAD = .1, MIDLINE_ANGLE = 2.65;

const SKULL_FEATURES = [
  // Heavy brow overhanging the eye, the socket rim under it and a bony knob at its back corner.
  { path: [[.13,.225,.56],[.19,.2,.47],[.235,.185,.39],[.24,.19,.3],[.215,.21,.2]], radius: .036, amount: .07, taper: [.4, 1] },
  { path: [[.24,.2,.31],[.24,.22,.25]], radius: .03, amount: .02 },
  { path: [[.255,.025,.46],[.275,.015,.3]], radius: .022, amount: .016 },
  // Hard edge between top plate and side of the snout, and the hollow in front of the eye.
  { path: [[.17,.2,.56],[.135,.172,.8],[.115,.158,1.1]], radius: .02, amount: .011, taper: [1, .4] },
  { path: [[.215,.085,.6],[.205,.065,.74]], radius: .045, amount: -.022 },
  // Paired nasal bones with a groove between them, and the bony nose plate at the tip.
  { path: [[.075,.205,.58],[.068,.18,.85],[.07,.165,1.12]], radius: .026, amount: .014 },
  { path: [[0,.21,.62],[0,.175,1.12]], radius: .024, amount: -.01 },
  { path: [[.03,.1,1.33],[.06,.06,1.35]], radius: .04, amount: .012 },
  // Maxilla above the tooth row, bulging over the fang root.
  { path: [[.22,-.01,.45],[.2,-.02,.8],[.19,-.02,1.15]], radius: .03, amount: .007 },
  { path: [[.205,-.01,.93]], radius: .04, amount: .014 },
  // Bosses the horns grow out of.
  { path: [[.15,.22,-.1],[.18,.26,-.2]], radius: .07, amount: .05 },
  { path: [[.29,.05,-.02]], radius: .055, amount: .035 },
  { path: [[.2,.25,.34]], radius: .03, amount: .02 },
  // Temporal muscle behind the eye and the crest on top of the skull.
  { path: [[.24,.16,.1],[.22,.2,-.08]], radius: .08, amount: .022 },
  { path: [[0,.3,.28],[0,.3,0],[0,.22,-.3]], radius: .03, amount: .018 },
  // Cheekbone with a groove under it, the cheek crest the frill grows from, and the jaw muscle near the hinge.
  { path: [[.27,.01,.4],[.31,-.005,.12],[.3,.005,-.08]], radius: .034, amount: .032 },
  { path: [[.27,-.035,.3],[.3,-.055,.06]], radius: .02, amount: -.012 },
  { path: [[.3,.0,.08],[.3,-.08,0],[.27,-.13,-.06]], radius: .045, amount: .03 },
  { path: [[.3,-.06,0]], radius: .07, amount: .02 },
  // Skin folds: temple, mouth corner and the back of the head where it meets the neck.
  { path: [[.27,.1,.21]], radius: .06, amount: .004, waves: { axis: [0,.4,1], freq: 150 } },
  { path: [[.26,-.03,.25]], radius: .06, amount: .005, waves: { axis: [0,1,.4], freq: 160 } },
  { path: [[.2,0,-.3],[.14,.16,-.34]], radius: .08, amount: .006, waves: { axis: [0,0,1], freq: 90 } },
  NOSTRIL_BOSS,
];

const mouthAmount = t => smoothstep(MOUTH_T[0], MOUTH_T[1], t) * (1 - smoothstep(MOUTH_T[2], MOUTH_T[3], t));
const isPalate = (t, a) => foldedAngle(a) > PALATE_ANGLE && mouthAmount(t) > .5;

function skullSection(t, a) {
  const phi = foldedAngle(a), side = a < Math.PI ? 1 : -1;
  const w = keyed(SKULL_WIDTH, t) - SNOUT_PINCH.width * gauss(lerp(SKULL_Z0, SKULL_Z1, t), LOWER_FANG_Z, SNOUT_PINCH.radius), top = keyed(SKULL_TOP, t), bot = keyed(SKULL_BOTTOM, t);
  const lip = Math.max(keyed(LIP_LINE, t), -.6 * bot);
  let p;
  if (phi <= PALATE_ANGLE) {
    p = bezier2([0, top], [keyed(TOP_PLATE, t) * w, top], [w, lerp(lip, top, SIDE_WALL)], [w, lip], phi / PALATE_ANGLE);
  } else {
    const s = (phi - PALATE_ANGLE) / (Math.PI - PALATE_ANGLE), m = mouthAmount(t);
    const under = bezier2([w, lip], [w, lerp(lip, -bot, .55)], [w * .55, -bot], [0, -bot], s);
    const palate = bezier2([w, lip], [w, lip - LIP_ROLL], [w * PALATE_INSET, PALATE_VAULT], [0, PALATE_VAULT], s);
    p = [lerp(under[0], palate[0], m), lerp(under[1], palate[1], m)];
  }
  return [side * p[0], p[1]];
}

function skullLip(t, a) {
  const phi = foldedAngle(a), m = mouthAmount(t), z = lerp(SKULL_Z0, SKULL_Z1, t);
  const notch = FANG_NOTCH.amount * gauss(z, LOWER_FANG_Z, FANG_NOTCH.radius) * gauss(phi, PALATE_ANGLE, .25);
  const palate = phi > PALATE_ANGLE ? GUM_RIDGE * gauss(phi, GUM_ANGLE, GUM_SPREAD) + PALATE_RUGAE * Math.max(0, Math.sin(t * PALATE_RUGAE_FREQ)) * gauss(phi, Math.PI, .4) : 0;
  return m * (LIP_BULGE * gauss(phi, LIP_ANGLE, LIP_SPREAD) + LIP_GROOVE * gauss(phi, LIP_GROOVE_ANGLE, LIP_GROOVE_SPREAD) + palate + notch);
}

const SKULL_SURFACE = {
  z0: SKULL_Z0, z1: SKULL_Z1, section: skullSection, lip: skullLip, features: SKULL_FEATURES,
  detail: { amount: .004, scale: 9 }, reshape: eyeSocketScale,
};
const baseSkull = makeHeadSurface(SKULL_SURFACE);
export const skullKnobs = scuteKnobs(baseSkull, SKULL_SCUTE_ROWS, 11);
export const skullSurface = makeHeadSurface({
  ...SKULL_SURFACE, features: [...SKULL_FEATURES, ...knobFeatures(skullKnobs), ...nostrilFeatures(baseSkull)],
});

// Shade of the brow over the eye socket at a skull point (1 = none).
function eyeShade(x, y, z) {
  const d = Math.hypot(Math.abs(x) - EYE_POSITION[0], y - EYE_POSITION[1], z - EYE_POSITION[2]);
  const brow = (1 - smoothstep(BROW_SHADE.reach[0], BROW_SHADE.reach[1], d)) * smoothstep(BROW_SHADE.lift[0], BROW_SHADE.lift[1], y - EYE_POSITION[1]);
  return (1 - BROW_SHADE.amount * brow) * (1 - SOCKET_SHADE.amount * (1 - smoothstep(SOCKET_SHADE.reach[0], SOCKET_SHADE.reach[1], d)));
}

// Darker in grooves and sockets, lighter on ridges; darker towards the neck and under the brow. Inside the mouth,
// the mouth shading takes over just past the lip edge.
function skullTint(t0, a) {
  const t = ringT(t0), c = Math.cos(a), [x, y, z, disp] = skullSurface.evaluate(t, a);
  const cavity = clamp(1 + 3.5 * disp, .62, 1.18);
  const nape = 1 - NAPE_SHADE * clamp((NAPE_SHADE_T[1] - t) / (NAPE_SHADE_T[1] - NAPE_SHADE_T[0]), 0, 1);
  const m = (.92 + .12 * fbm(c * 2, Math.sin(a) * 2, t * 5)) * cavity * nape * eyeShade(x, y, z);
  const phi = foldedAngle(a), open = smoothstep(.5, .7, mouthAmount(t)), inside = smoothstep(PALATE_ANGLE, PALATE_ANGLE + .08, phi) * open;
  const seam = lerp(1, lipSeam(phi - PALATE_ANGLE), open);
  if (inside <= 0) return [m * seam, m * seam, m * seam];
  const back = 1 - smoothstep(MOUTH_BACK_T[0], MOUTH_BACK_T[1], t);
  const mouth = mouthShade(back * back, gauss(phi, GUM_ANGLE, GUM_SHADE_SPREAD), smoothstep(MIDLINE_ANGLE, Math.PI, phi));
  return mouth.map(v => lerp(m, v, inside) * seam);
}

export function createSkull(head, M) {
  const pts = Array.from({ length: SKULL_RINGS }, (_, i) => V3(0, 0, lerp(SKULL_Z0, SKULL_Z1, ringT(i / (SKULL_RINGS - 1)))));
  sweep(head, {
    pts, radial: SKULL_RADIAL, material: M.headSkin, mouthMaterial: M.mouthMat, tint: skullTint,
    uv: (t0, a) => [ringT(t0), a / TAU],
    shape: (i, t0, a) => skullSurface.evaluate(ringT(t0), a).slice(0, 2),
    mouth: (t0, a) => isPalate(ringT(t0), a),
  });
}
