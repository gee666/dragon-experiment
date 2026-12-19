// Body skin: scale maps painted for the body surface (tail, torso, neck). Every scale is a shingle overlapping the
// one behind it towards the tail (scaleField.js). Rows of keeled armour scutes run down the back (crocodile-like,
// biggest over the shoulders), medium scales cover the flanks, small ones the folds, armpits and limb roots, and the
// belly scutes (bellyPlates.js) the underside. Scale sizes change gradually between zones. Colours come from the
// shared palette (skinPalette.js): dark bronze-green on the back, lighter olive-bronze sides, warm low flanks.
import * as THREE from 'three';
import { clamp, lerp, hash3, keyed, smoothstep, fbm, TAU } from '../lib/math.js';
import { makeScaleField, shingleShape, mottle } from './scaleField.js';
import { createSkinMaterial } from './skinMaterial.js';
import { skinTone, finishScale } from './skinPalette.js';
import { measureBodySurface } from './bodySurface.js';
import { createBellyPlates, BELLY_HALF_WIDTH } from './bellyPlates.js';

// Texture size: the map runs one row of texels per ring along the body, so its length follows the ring count.
const TEXELS_PER_RING = 14.2, MAP_HEIGHT = 1536;
const KIND = { scale: 0, armor: 1, ridge: 2, fold: 3 };

// Scale radii (world units) on the torso; they shrink with the girth down the tail and up the neck.
const SIZE = { flank: .028, lowFlank: .019, border: .012, fold: .013, joint: .013, armorFill: .03 };
const GIRTH = { reference: .7, min: .2 };
// Rows of armour scutes across the back, by spine parameter ti: scute radius and scutes per side of the midline.
const SCUTE_RADIUS = [[0, .016], [6, .024], [10, .032], [11.5, .042], [13, .046], [14, .05], [14.8, .04], [15.6, .03], [18, .026]];
const SCUTE_COLUMNS = [[0, 1], [8, 1], [10.5, 2], [11.5, 3], [13.5, 4], [14.6, 3], [15.8, 2], [18, 2]];
const SCUTE_SPACING = [2.05, 2.1];      // centre spacing across and along a row, in scute radii
const SCUTE_SHRINK = .12;               // each column away from the spine is this much smaller
const ARMOR_ANGLE = [.5, .8];           // loose armour scales beyond the rows fade into flank scales here
const SHOULDER = { ti: [13.55, 14.55], angle: 1.15 };   // armour reaches further down over the shoulders
const LOW_FLANK = [1.7, 2.4];           // flank scales shrink towards the belly between these angles
const BORDER = .12;                     // scales grow from border size next to the belly scutes to full size over this width
const BELLY_EDGE_NOISE = { amount: .035, scale: 9, samples: 2048 };
const JOINT_REACH = [.08, .5];           // scales grow from joint size to full size over this distance from a limb root
const ROW_SCUTE_MIN = .55;              // scutes of the rows are left out this close to a limb root (joint weight)
const FOLD_MASK = [.2, .6];             // fold mask over which the skin turns to fold scales
const CANDIDATES = [4.5, 440];          // dart-throwing grid (per ring along, total around), fine enough for the small scales

// Look. Shingle shape per kind (see shingleShape), roughness, and the weathering.
const SHAPE = {
  [KIND.scale]: { tilt: .7, keel: .08, keelWidth: .25 },
  [KIND.armor]: { tilt: .5, keel: .22, keelWidth: .18 },
  [KIND.ridge]: { tilt: .4, keel: .34, keelWidth: .16 },
  [KIND.fold]: { tilt: .55 },
};
const ROUGH = { [KIND.scale]: .6, [KIND.armor]: .56, [KIND.ridge]: .54, [KIND.fold]: .72 };
const RELIEF = { reference: .05, depth: .3 };   // height map range: scales of this radius use it all; relief per radius
const JITTER = .14;                     // scale to scale brightness
const BLOTCH = { scale: 1.1, edges: [.02, .28], amount: .32 }, SPECKLE = { chance: .04, lift: .2 };
const BANDS = { period: .85, warp: 2.2, edges: [.25, .75], amount: .26 };   // dark crossbands over back and upper flanks
const FOLD_DARK = .72;                  // grime in the folds
const DUST = { amount: .4, lower: [1.4, 2.5], scale: 3 };
const DULL = { scale: 1.6, amount: .14 };   // dull, dusty patches and glossier ones

// Mirrored seed copies (see scaleField.js) map back to the painted half, v in 0..0.5.
const seedV = v => v < 0 ? -v : v > .5 ? 1 - v : v;

// body: { body (mesh at rest, welded), RINGS, RADIAL, ringRestT, folds (per-vertex fold mask), jointDistance(p) }
export function createBodySkin({ body, RINGS, RADIAL, ringRestT, folds, jointDistance }) {
  const surface = measureBodySurface(body.geometry, RINGS, RADIAL, ringRestT, folds);
  const paintPlate = createBellyPlates(surface);
  const point = new THREE.Vector3();
  const girth = u => clamp(surface.lateral(u, 0) / Math.PI / GIRTH.reference, GIRTH.min, 1);
  // Half width of the belly scutes along the body, with a little irregularity.
  const edgeTable = Float32Array.from({ length: BELLY_EDGE_NOISE.samples + 1 }, (_, k) => {
    const u = k / BELLY_EDGE_NOISE.samples;
    return keyed(BELLY_HALF_WIDTH, surface.spineT(u)) + BELLY_EDGE_NOISE.amount * fbm(u * BELLY_EDGE_NOISE.scale, .37, 1.7);
  });
  const bellyEdge = u => edgeTable[Math.round(clamp(u, 0, 1) * BELLY_EDGE_NOISE.samples)];
  const jointWeight = p => 1 - smoothstep(JOINT_REACH[0], JOINT_REACH[1], jointDistance(point.fromArray(p)));

  // Transverse rows of scutes down the back: the midline scute (under the spines) and columns either side.
  function scuteRows() {
    const seeds = [], end = surface.length(0);
    for (let s = 0; s < end;) {
      const u = surface.uAt(s, 0), ti = surface.spineT(u), r0 = keyed(SCUTE_RADIUS, ti) * girth(u), half = surface.lateral(u, 0);
      const columns = Math.round(keyed(SCUTE_COLUMNS, ti));
      for (let c = 0, d = 0; c <= columns; c++) {
        const r = r0 * (1 - SCUTE_SHRINK * c), v = .5 * d / half;
        if (jointWeight(surface.position(u, v)) < ROW_SCUTE_MIN) seeds.push({ u, v, r, kind: c ? KIND.armor : KIND.ridge });
        d += r * SCUTE_SPACING[0];
      }
      s += r0 * SCUTE_SPACING[1];
    }
    return seeds;
  }

  function layout(u, v, p) {
    const ti = surface.spineT(u), angle = v * TAU, lat = surface.lateral(u, v), edge = bellyEdge(u), g = girth(u);
    const shoulder = smoothstep(SHOULDER.ti[0] - .3, SHOULDER.ti[0], ti) * (1 - smoothstep(SHOULDER.ti[1], SHOULDER.ti[1] + .3, ti));
    const armor = 1 - smoothstep(ARMOR_ANGLE[0], lerp(ARMOR_ANGLE[1], SHOULDER.angle, shoulder), angle);
    let r = lerp(lerp(SIZE.flank, SIZE.lowFlank, smoothstep(LOW_FLANK[0], LOW_FLANK[1], angle)), SIZE.armorFill, armor);
    r = lerp(SIZE.border, r, smoothstep(0, BORDER, lat - edge));
    const fold = smoothstep(FOLD_MASK[0], FOLD_MASK[1], surface.fold(u, v)), joint = jointWeight(p);
    r = lerp(lerp(r, SIZE.fold, fold), SIZE.joint, joint) * g;
    return { r, kind: fold > .5 ? KIND.fold : armor > .5 && joint < .5 ? KIND.armor : KIND.scale };
  }

  // Per scale, once: its colour (by height up the side, blotches, crossbands), dust and roughness.
  function lookOf(s) {
    const v = seedV(s.v), lat = surface.lateral(s.u, v), edge = bellyEdge(s.u), top = surface.lateral(s.u, 0);
    const exposure = clamp((lat - edge) / Math.max(1e-3, top - edge), 0, 1), lower = smoothstep(DUST.lower[0], DUST.lower[1], v * TAU);
    const jitter = 1 - JITTER / 2 + JITTER * hash3(s.u * 997, v * 991, 7);
    const blotch = 1 - BLOTCH.amount * (1 - lower * .6) * smoothstep(BLOTCH.edges[0], BLOTCH.edges[1], mottle(s.point, BLOTCH.scale));
    const warp = BANDS.warp * mottle(s.point, .8);
    const band = 1 - BANDS.amount * (1 - lower) * smoothstep(BANDS.edges[0], BANDS.edges[1], Math.sin(surface.along(s.u, 0) / BANDS.period * TAU + warp));
    const speckle = hash3(s.u * 571, v * 577, 3) < SPECKLE.chance ? 1 + SPECKLE.lift : 1;
    const fold = s.kind === KIND.fold ? FOLD_DARK : 1, shade = jitter * blotch * band * speckle * fold;
    s.base = skinTone(exposure).map(c => c * shade);
    s.dust = DUST.amount * lower * clamp(mottle(s.point, DUST.scale) + .5, 0, 1);
    s.rough = ROUGH[s.kind] + DULL.amount * mottle(s.point, DULL.scale);
  }

  function paint(cell, out) {
    const s = cell.seed;
    if (surface.lateral(cell.u, cell.v) < bellyEdge(cell.u)) return paintPlate(cell.u, cell.v, bellyEdge(cell.u), out);
    if (!s.base) lookOf(s);
    const shape = shingleShape(cell, SHAPE[s.kind]);
    finishScale(out, s.base, shape, s);
    out[3] = shape.height * cell.r / RELIEF.reference;
    return out;
  }

  const maps = makeScaleField({ width: Math.round(RINGS * TEXELS_PER_RING / 16) * 16, height: MAP_HEIGHT, position: surface.position, layout, paint, flow: -1, fixedSeeds: scuteRows(), salt: 53, candidateGrid: [Math.round(RINGS * CANDIDATES[0]), CANDIDATES[1]] });
  return createSkinMaterial(maps, RELIEF.reference * RELIEF.depth);
}
