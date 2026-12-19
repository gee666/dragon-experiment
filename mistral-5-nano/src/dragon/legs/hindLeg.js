// Hind leg anatomy (+x side, dragon coordinates), crouched: a massive thigh (quadriceps in front, hamstrings
// behind, a groove between them) folding at the knee cap, a calf muscle that runs into the heel tendon and the
// bony point of the hock, a short sloping foot on three big toes, a smaller inner toe and a spur behind.
// Landmarks along the limb (t): hip .19, knee .5, hock .81, ball of the foot 1.
import { ANGLE } from './limb.js';

const { outer, back, inner, front } = ANGLE;

export const HIND_LEG = {
  path: [[.32, 1.92, -1.64], [.6, 1.52, -1.5], [.82, 1.22, -1.3], [.96, .95, -1.1], [.98, .62, -1.38], [.98, .34, -1.64], [.98, .1, -1.5], [.98, -.03, -1.32]],
  plant: [0, 0, 0, 0, 0, .5, 1, 1],
  rings: 180, radial: 64,
  // Stub the body skin is welded around (legs/index.js): from the root to t, radii (fraction of the leg's) at either end, blend.
  stub: { t: .2, inset: [.98, .9], blend: .42 },
  side: [[0, .42], [.1, .42], [.19, .4], [.28, .36], [.38, .29], [.49, .21], [.55, .2], [.62, .18], [.72, .14], [.81, .13], [.86, .15], [.92, .22], [.97, .3], [1, .15]],
  fore: [[0, .48], [.1, .5], [.19, .48], [.28, .42], [.38, .34], [.49, .24], [.55, .25], [.62, .23], [.72, .16], [.81, .15], [.86, .12], [.92, .11], [.97, .1], [1, .05]],
  soleFrom: .87,
  features: [
    // Thigh: haunch over the hip, quadriceps in front, the outer vastus, hamstrings behind, a groove between.
    { path: [[.08, outer - .3], [.2, outer + .2]], radius: .2, amount: .068 },
    { path: [[.2, front], [.44, front - .1]], radius: .16, amount: .121, taper: [1, .45] },
    { path: [[.22, front + .8], [.45, front + .9]], radius: .14, amount: .115, taper: [1, .35] },
    { path: [[.18, back - .8], [.44, back - .65]], radius: .14, amount: .108, taper: [1, .35] },
    { path: [[.2, back + .1], [.44, back + .1]], radius: .12, amount: .095, taper: [1, .5] },
    { path: [[.2, outer + .05], [.45, outer + .12]], radius: .045, amount: -.064 },
    // Knee: the cap in front, knobs either side.
    { path: [[.48, front + .1], [.5, front + .1]], radius: .07, amount: .081 },
    { path: [[.49, outer - .1], [.5, outer - .1]], radius: .05, amount: .041 },
    { path: [[.49, inner + .1], [.5, inner + .1]], radius: .05, amount: .034 },
    // Shank: the calf muscle in two heads behind, the shin in front, the heel tendon with grooves either side.
    { path: [[.53, back - .25], [.67, back - .2]], radius: .1, amount: .101, taper: [1, .2] },
    { path: [[.53, back + .35], [.66, back + .3]], radius: .09, amount: .081, taper: [1, .2] },
    { path: [[.54, front + .35], [.72, front + .3]], radius: .06, amount: .047, taper: [1, .3] },
    { path: [[.54, front - .2], [.78, front - .15]], radius: .028, amount: .022 },
    { path: [[.66, back], [.8, back]], radius: .032, amount: .041 },
    { path: [[.66, back - .45], [.79, back - .4]], radius: .024, amount: -.035 },
    { path: [[.66, back + .45], [.79, back + .4]], radius: .024, amount: -.035 },
    // Hock: the heel point behind, knobs either side.
    { path: [[.8, back], [.82, back]], radius: .055, amount: .088 },
    { path: [[.8, outer + .15], [.81, outer + .15]], radius: .045, amount: .047 },
    { path: [[.8, inner - .15], [.81, inner - .15]], radius: .04, amount: .038 },
    // Foot: tendons over the top, knuckles at the toe roots, the ball pad beneath.
    { path: [[.86, front + .4], [.98, front + .5]], radius: .018, amount: .019 },
    { path: [[.86, front - .4], [.98, front - .5]], radius: .018, amount: .019 },
    { path: [[.97, front + .65], [.98, front + .65]], radius: .04, amount: .034 },
    { path: [[.97, front], [.98, front]], radius: .04, amount: .038 },
    { path: [[.97, front - .65], [.98, front - .65]], radius: .04, amount: .034 },
    { path: [[.9, back], [.98, back]], radius: .09, amount: .041 },
  ],
  folds: [
    { at: [.5, back], radius: .14 }, { at: [.15, inner], radius: .18 },
    { at: [.81, front], radius: .1 },
  ],
  scutes: [{ t: [.55, .78], angle: front, radius: .028 }, { t: [.86, .985], angle: front, radius: .03 }],
  toes: [
    { across: -.25, back: .08, heading: -.85, length: .32, radius: .074, claw: [.22, .05] },
    { across: -.13, back: 0, heading: -.32, length: .5, radius: .094, claw: [.32, .066] },
    { across: .01, back: -.02, heading: 0, length: .56, radius: .102, claw: [.35, .072] },
    { across: .15, back: 0, heading: .32, length: .5, radius: .094, claw: [.32, .066] },
  ],
  // Spur on the back of the foot, above the rock.
  dewclaw: { at: [.88, back + .2], dir: [.1, -.35, -.95], length: .09, radius: .045, claw: [.13, .04] },
};
