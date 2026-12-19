// Horns: keratin tubes with growth rings and fine grooves. Each one is rooted deep inside its
// skin boss and leaves the skin steeply with a flared base, so it grows out of the head instead of sitting on it.
// Colour and polish run from where the horn leaves the skin to its tip (materials/keratinMaterial.js).
import * as THREE from 'three';
import { clamp, V3, TAU } from '../../lib/math.js';
import { sweep, curvePts } from '../../lib/sweep.js';
import { keratinTone } from '../../materials/keratinMaterial.js';

const HORN_RINGS = 64, HORN_RADIAL = 22;
const ROOT_DEPTH = .45;                // the root starts this fraction of the way towards the head axis
const BASE_FLARE = .35, BASE_FLARE_LENGTH = .05;
const GROWTH_RINGS = 52, GROWTH_RING_DEPTH = .085;
const GROOVES = 7, GROOVE_DEPTH = .03;
const DETAIL_PER_UNIT = 4;             // keratin detail tiles per world unit along the horn

// Horn layout for the +x side: control points, base radius, flattening, growth rings.
const HORNS = [
  { path: [[.15,.22,-.1],[.25,.36,-.45],[.35,.43,-.85],[.43,.38,-1.22],[.46,.25,-1.5]], radius: .088, flat: .85, rings: true },
  { path: [[.29,.05,-.02],[.4,0,-.36],[.5,-.06,-.7]], radius: .056, flat: .85, rings: true },
  { path: [[.2,.25,.34],[.25,.31,.22],[.28,.33,.1]], radius: .03, flat: .8, rings: false },
];

// Growth ridges round the horn: 1 on a ridge, 0 in the groove between two, fading out towards the tip.
const ridgeWave = (t, a) => Math.pow(Math.abs(Math.sin(t * GROWTH_RINGS + .6 * Math.sin(a * 2) + 2 * Math.sin(t * 9))), .5);

// One horn or spine. maturity (0..1) is how far the colour gets towards the pale tip; young spines stay darker.
export function horn(parent, ctrl, { radius, flat, rings, maturity = 1 }, material) {
  const [x, y, z] = ctrl[0], root = V3(x * (1 - ROOT_DEPTH), y * (1 - ROOT_DEPTH), z);
  const pts = curvePts([root, ...ctrl.map(p => V3(...p))], HORN_RINGS - 1);
  const length = pts.reduce((sum, p, i) => i ? sum + p.distanceTo(pts[i - 1]) : 0, 0);
  const skin = clamp(root.distanceTo(V3(x, y, z)) / length, 0, .9);
  const grown = t => clamp((t - skin) / (1 - skin), 0, 1);       // 0 where the horn leaves the skin, 1 at the tip
  const mesh = sweep(parent, {
    pts, up: V3(0, 1, 0), radial: HORN_RADIAL, material,
    uv: (t, a) => [t * length * DETAIL_PER_UNIT, a / TAU],
    tint: (t, a) => keratinTone(grown(t) * maturity, rings ? (1 - ridgeWave(t, a)) * Math.pow(1 - t, 1.5) : 0),
    shape: (i, t, a) => {
      const flare = 1 + BASE_FLARE * Math.exp(-t / BASE_FLARE_LENGTH);
      const ringed = rings ? 1 + GROWTH_RING_DEPTH * ridgeWave(t, a) * Math.pow(1 - t, .6) : 1;
      const grooved = 1 + GROOVE_DEPTH * Math.sin(a * GROOVES) * (1 - t);
      const r = (radius * Math.pow(1 - t, .85) + .003) * flare * ringed * grooved;
      return [Math.sin(a) * r * flat, Math.cos(a) * r];
    },
  });
  const hornT = Float32Array.from({ length: mesh.geometry.attributes.position.count }, (_, k) => grown(Math.floor(k / (HORN_RADIAL + 1)) / (HORN_RINGS - 1)));
  mesh.geometry.setAttribute('hornT', new THREE.BufferAttribute(hornT, 1));
  return mesh;
}

export function createHorns(head, M) {
  for (const side of [-1, 1]) for (const h of HORNS) horn(head, h.path.map(([x, y, z]) => [x * side, y, z]), h, M.keratinMat);
}
