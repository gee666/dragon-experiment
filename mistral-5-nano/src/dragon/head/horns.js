// Horns: keratin tubes with growth rings and fine grooves. Each one is rooted deep inside its
// skin boss and leaves the skin steeply with a flared base, so it grows out of the head instead of sitting on it.
import { lerp, V3 } from '../../lib/math.js';
import { sweep, curvePts } from '../../lib/sweep.js';

const HORN_RINGS = 64, HORN_RADIAL = 22;
const ROOT_DEPTH = .45;                // the root starts this fraction of the way towards the head axis
const BASE_FLARE = .35, BASE_FLARE_LENGTH = .05;
const GROWTH_RINGS = 52, GROWTH_RING_DEPTH = .085;
const GROOVES = 7, GROOVE_DEPTH = .03;

const hornTint = t => { const k = Math.pow(t, 1.8); return [lerp(.03, .38, k), lerp(.026, .31, k), lerp(.022, .22, k)]; };

// Horn layout for the +x side: control points, base radius, flattening, growth rings.
const HORNS = [
  { path: [[.15,.22,-.1],[.25,.36,-.45],[.35,.43,-.85],[.43,.38,-1.22],[.46,.25,-1.5]], radius: .088, flat: .85, rings: true },
  { path: [[.29,.05,-.02],[.4,0,-.36],[.5,-.06,-.7]], radius: .056, flat: .85, rings: true },
  { path: [[.2,.25,.34],[.25,.31,.22],[.28,.33,.1]], radius: .03, flat: .8, rings: false },
];

// One horn or spine. tint(t) overrides the default dark-root-to-pale-tip colouring.
export function horn(parent, ctrl, { radius, flat, rings, tint = hornTint }, material) {
  const [x, y, z] = ctrl[0], root = V3(x * (1 - ROOT_DEPTH), y * (1 - ROOT_DEPTH), z);
  const path = [root, ...ctrl.map(p => V3(...p))];
  return sweep(parent, {
    pts: curvePts(path, HORN_RINGS - 1), up: V3(0, 1, 0), radial: HORN_RADIAL, material, tint,
    shape: (i, t, a) => {
      const flare = 1 + BASE_FLARE * Math.exp(-t / BASE_FLARE_LENGTH);
      const ringed = rings ? 1 + GROWTH_RING_DEPTH * Math.pow(Math.abs(Math.sin(t * GROWTH_RINGS + .6 * Math.sin(a * 2) + 2 * Math.sin(t * 9))), .5) * Math.pow(1 - t, .6) : 1;
      const grooved = 1 + GROOVE_DEPTH * Math.sin(a * GROOVES) * (1 - t);
      const r = (radius * Math.pow(1 - t, .85) + .003) * flare * ringed * grooved;
      return [Math.sin(a) * r * flat, Math.cos(a) * r];
    },
  });
}

export function createHorns(head, M) {
  for (const side of [-1, 1]) for (const h of HORNS) horn(head, h.path.map(([x, y, z]) => [x * side, y, z]), h, M.hornMat);
}
