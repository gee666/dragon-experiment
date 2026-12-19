// Fore leg anatomy (+x side, dragon coordinates). Lion-like but heavier: a muscular shoulder over the upper arm,
// the elbow tucked back with its bony point, a thick forearm tapering into tendons, a bony wrist, and a broad,
// heavy hand on four splayed toes with a dewclaw on the inside of the wrist.
// Landmarks along the limb (t): shoulder .19, elbow .51, wrist .83, knuckles 1.
import { ANGLE } from './limb.js';

const { outer, back, inner, front } = ANGLE;

export const FORE_LEG = {
  // Bone line from the root inside the chest to the knuckles. plant: how much each point follows the rock
  // under it (designed for rock at GROUND_DESIGN_HEIGHT, see index.js).
  path: [[.34, 2.08, .64], [.56, 1.68, .56], [.72, 1.3, .36], [.8, 1.0, .2], [.83, .62, .32], [.85, .26, .46], [.86, .07, .6], [.87, -.03, .74]],
  plant: [0, 0, 0, 0, 0, .6, 1, 1],
  rings: 170, radial: 64,
  // Half thickness across the limb (side) and along its swing (fore).
  side: [[0, .34], [.12, .33], [.19, .31], [.3, .27], [.4, .23], [.51, .2], [.57, .21], [.66, .19], [.76, .16], [.83, .15], [.88, .21], [.94, .29], [.975, .29], [1, .15]],
  fore: [[0, .38], [.12, .38], [.19, .36], [.3, .32], [.4, .27], [.51, .24], [.57, .25], [.66, .22], [.76, .18], [.83, .15], [.88, .125], [.94, .11], [.975, .1], [1, .05]],
  soleFrom: .86,
  // Brushes: path of [t, angle], radius and amount in world units.
  features: [
    // Shoulder: the deltoid cap over the front and outside, triceps filling the back of the upper arm, biceps in front.
    { path: [[.16, front + .9], [.33, front + 1.2]], radius: .15, amount: .115, taper: [1, .45] },
    { path: [[.14, outer + .15], [.27, outer + .2]], radius: .13, amount: .068 },
    { path: [[.2, back - .15], [.46, back - .25]], radius: .14, amount: .121, taper: [1, .6] },
    { path: [[.24, outer + .65], [.44, outer + .7]], radius: .09, amount: .068, taper: [1, .5] },
    { path: [[.25, front - .1], [.45, front]], radius: .09, amount: .068, taper: [1, .4] },
    { path: [[.22, outer + .35], [.43, outer + .35]], radius: .04, amount: -.048 },
    // Elbow: the bony point behind it and knobs either side.
    { path: [[.49, back], [.52, back]], radius: .07, amount: .101 },
    { path: [[.5, outer + .1], [.51, outer + .1]], radius: .05, amount: .047 },
    { path: [[.5, inner + .1], [.51, inner + .1]], radius: .05, amount: .034 },
    // Forearm: extensors in front and outside, flexors behind and inside, then tendons running down to the wrist.
    { path: [[.55, front + .7], [.72, front + .9]], radius: .1, amount: .081, taper: [1, .15] },
    { path: [[.54, front - .25], [.7, front - .3]], radius: .08, amount: .054, taper: [1, .2] },
    { path: [[.55, back + .55], [.73, back + .45]], radius: .1, amount: .074, taper: [1, .15] },
    { path: [[.54, outer + .55], [.66, outer + .7]], radius: .07, amount: .047, taper: [1, .2] },
    { path: [[.67, back - .15], [.82, back - .1]], radius: .022, amount: .027 },
    { path: [[.67, back + .3], [.82, back + .25]], radius: .02, amount: .024 },
    { path: [[.69, front + .3], [.83, front + .25]], radius: .018, amount: .019 },
    { path: [[.69, front - .3], [.83, front - .25]], radius: .018, amount: .019 },
    // Wrist: knobs of the forearm bones on either side, the carpal pad behind.
    { path: [[.825, outer + .2], [.835, outer + .2]], radius: .045, amount: .054 },
    { path: [[.825, inner - .2], [.835, inner - .2]], radius: .04, amount: .041 },
    { path: [[.835, back + .1], [.85, back + .1]], radius: .05, amount: .061 },
    // Hand: tendons over the back of the hand, a knuckle at the root of each toe, the palm pad beneath.
    { path: [[.87, front + .45], [.98, front + .55]], radius: .018, amount: .019 },
    { path: [[.87, front - .45], [.98, front - .55]], radius: .018, amount: .019 },
    { path: [[.97, front + .85], [.98, front + .85]], radius: .035, amount: .03 },
    { path: [[.97, front + .28], [.98, front + .28]], radius: .035, amount: .034 },
    { path: [[.97, front - .28], [.98, front - .28]], radius: .035, amount: .034 },
    { path: [[.97, front - .85], [.98, front - .85]], radius: .035, amount: .03 },
    { path: [[.9, back], [.98, back]], radius: .08, amount: .041 },
  ],
  // Skin folds (fine, darker scales) on the inside of the bends, [t, angle] and radius.
  folds: [
    { at: [.5, front], radius: .12 }, { at: [.2, inner], radius: .14 },
    { at: [.84, front], radius: .08 }, { at: [.84, back + .8], radius: .06 },
  ],
  // Rows of big keeled scutes: down the front of the forearm and over the back of the hand.
  scutes: [{ t: [.56, .8], angle: front, radius: .03 }, { t: [.87, .985], angle: front, radius: .028 }],
  // Toes, inner to outer: root offset across the end of the hand, heading (radians, out from straight ahead),
  // length, radius, claw length and thickness.
  toes: [
    { across: -.19, back: .04, heading: -.5, length: .38, radius: .076, claw: [.27, .058] },
    { across: -.065, back: 0, heading: -.17, length: .46, radius: .088, claw: [.31, .066] },
    { across: .065, back: 0, heading: .14, length: .47, radius: .088, claw: [.31, .066] },
    { across: .19, back: .04, heading: .46, length: .4, radius: .078, claw: [.28, .06] },
  ],
  // Dewclaw on the inside of the wrist: root [t, angle], direction, length, radius, claw.
  dewclaw: { at: [.85, inner + .45], dir: [-.45, -.75, -.5], length: .1, radius: .04, claw: [.15, .036] },
};
