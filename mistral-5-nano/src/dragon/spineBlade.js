// Geometry of one dorsal spine: a curved, laterally flattened blade of horn, height 1 (local +y out of the skin),
// its base running along local z (+z towards the head) and sweeping back towards the tail as it rises. The leading
// edge is rounded and thick, the trailing edge thin and chipped. The root flares and goes on below the skin, so the
// blade grows out of the body. Growth ridges run parallel to the base; the colour goes from a dark, skin-toned root
// through brown horn to a pale, worn tip, paler along the leading edge.
import * as THREE from 'three';
import { lerp, clamp, smoothstep, fbm } from '../lib/math.js';
import { seededRandom } from '../lib/random.js';

const ROWS = 34, AROUND = 36;          // sections up the blade, vertices around each section
const SINK = .3;                       // the root reaches this far below the skin (fraction of the height)
const ROOT_FLARE = { amount: .45, length: .12 };   // the base widens just above the skin
const HALF_THICK = .085;               // half thickness at the base (fraction of the height)
const LEADING_BIAS = .3;               // the leading edge is thicker than the trailing one
const SWEEP = [.5, .75];              // how far the tip leans back (fraction of the height), by variant range
const CHORD_POWER = 1.1;               // how the blade narrows towards its tip
const RIDGES = { count: 12, depth: .12 };         // growth ridges parallel to the base
const STRIATIONS = { count: 9, depth: .14 };     // fine grooves running up the blade
const CHIPS = { count: [2, 4], depth: [.12, .3], width: .035 };
const TINT = { root: [.008, .008, .006], horn: [.03, .024, .017], tip: [.13, .105, .075] };   // linear
const ROOT_FADE = [0, .3];             // the dark, skin-toned root gives way to horn over this height
const LOOK = { streak: .5, groove: .55, wear: .5, chipWear: 2.5 };

// variant: integer, picks the sweep and the chips in the trailing edge.
export function createSpineBlade(variant) {
  const rand = seededRandom(9001 + variant * 7919);
  const sweep = lerp(SWEEP[0], SWEEP[1], rand());
  const chips = Array.from({ length: CHIPS.count[0] + Math.floor(rand() * (CHIPS.count[1] - CHIPS.count[0] + 1)) },
    () => ({ at: .15 + .7 * rand(), depth: lerp(CHIPS.depth[0], CHIPS.depth[1], rand()) }));
  const chipAt = s => chips.reduce((m, c) => Math.max(m, c.depth * Math.exp(-(((s - c.at) / CHIPS.width) ** 2))), 0);

  const pos = [], col = [], idx = [];
  for (let r = 0; r <= ROWS; r++) {
    const s = lerp(-SINK, 1, r / ROWS), up = Math.max(0, s);
    const flare = 1 + ROOT_FLARE.amount * Math.exp(-up / ROOT_FLARE.length);
    const chord = Math.pow(1 - up, CHORD_POWER) * flare + .01;
    const thick = HALF_THICK * Math.pow(1 - up, .8) * flare;
    const ring = Math.pow(Math.abs(Math.sin(up * RIDGES.count * Math.PI + .7 * fbm(up * 4, variant, 0))), .5);
    const ridge = 1 + RIDGES.depth * ring * (1 - up);
    const back = -sweep * Math.pow(up, 1.7);
    const chip = chipAt(up);
    for (let k = 0; k < AROUND; k++) {
      const a = k / AROUND * 2 * Math.PI, u = Math.cos(a), side = Math.sin(a);
      // u = 1 leading edge (towards the head), -1 trailing edge.
      const half = chord / 2 * (u < 0 ? 1 - chip * -u : 1);
      const groove = Math.sin(u * STRIATIONS.count * Math.PI + variant);
      const x = side * thick * ridge * (1 + LEADING_BIAS * u) * (1 + STRIATIONS.depth * groove * (1 - .5 * up));
      pos.push(x, s, back + u * half);
      // Colour: dark root, brown horn going pale towards the tip, darker growth grooves and streaks up the blade,
      // the leading edge and the chipped trailing edge worn paler.
      const streak = LOOK.streak * fbm(u * 5 + variant * 3.1, up * 1.5, side);
      const shade = (1 - streak) * (1 - LOOK.groove * (1 - ring) * (1 - up)) * (1 - .5 * LOOK.groove * Math.max(0, -groove));
      const wear = clamp(LOOK.wear * smoothstep(.4, 1, u) * up + LOOK.chipWear * chip * Math.max(0, -u), 0, 1);
      const horn = smoothstep(ROOT_FADE[0], ROOT_FADE[1], s), toTip = Math.pow(smoothstep(0, 1, up), 1.4);
      col.push(...TINT.root.map((root, n) => clamp(lerp(lerp(root, lerp(TINT.horn[n], TINT.tip[n], toTip), horn) * shade, TINT.tip[n], wear * horn), 0, 1)));
      if (r < ROWS) { const v = r * AROUND + k, n = r * AROUND + (k + 1) % AROUND; idx.push(v, n, v + AROUND, n, n + AROUND, v + AROUND); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
