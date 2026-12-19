// Body skin: scale maps painted for the body surface (tail, torso, neck). Rows of keeled armour scutes down the
// back (crocodile-like, biggest over the shoulders), medium scales on the flanks, small ones in folds, armpits and
// around the limb roots, and the belly plates (bellyPlates.js) down the underside. The back is dark, the flanks
// lighter with dark blotches, the lower flanks dusty.
import * as THREE from 'three';
import { clamp, lerp, hash3, keyed, smoothstep, fbm, TAU } from '../lib/math.js';
import { makeScaleField, mottle } from './scaleField.js';
import { measureBodySurface } from './bodySurface.js';
import { createBellyPlates, BELLY_HALF_WIDTH } from './bellyPlates.js';

const MAP = [4096, 1536];
const KIND = { scale: 0, armor: 1, ridge: 2, fold: 3, belly: 4, joint: 5 };

// Scale radii (world units) on the torso; they shrink with the girth down the tail.
const SIZE = { flank: .03, lowFlank: .02, border: .014, fold: .013, joint: .013, belly: .03, armorFill: .03 };
const GIRTH = { reference: .7, min: .2 };
// Rows of armour scutes across the back, by spine parameter ti: scute radius and scutes per side of the midline.
const SCUTE_RADIUS = [[0, .02], [4, .032], [5.5, .042], [7, .046], [8, .05], [8.8, .04], [9.6, .03], [12, .026]];
const SCUTE_COLUMNS = [[0, 1], [4.5, 2], [5.5, 3], [7.5, 4], [8.6, 3], [9.8, 2], [12, 2]];
const SCUTE_SPACING = [2.05, 2.1];      // centre spacing across and along a row, in scute radii
const SCUTE_SHRINK = .12;               // each column away from the spine is this much smaller
const ARMOR_ANGLE = [.5, .8];           // loose armour scales beyond the rows fade into flank scales here
const SHOULDER = { ti: [7.55, 8.55], angle: 1.15 };   // armour reaches further down over the shoulders
const LOW_FLANK = [1.7, 2.4];           // flank scales shrink towards the belly between these angles
const BORDER = .06;                     // width of the band of small scales along the belly plates
const BELLY_EDGE_NOISE = { amount: .04, scale: 6 };
const JOINT_REACH = [.06, .2];         // scales shrink to joint size within this distance of a limb root
const FOLD_MASK = .35;                  // fold mask above which the skin has fold scales
const CANDIDATES = [1300, 440];         // dart-throwing grid, fine enough for the small scales

// Look: colours (sRGB 0..1), roughness, shape.
const BACK = [.11, .104, .082], FLANK = [.23, .212, .158], LOW = [.27, .245, .185], DUST = [.32, .29, .23];
const ARMOR_WEAR = [.3, .28, .22], SEAM = [.035, .03, .022];
const JOINT = { color: [.27, .25, .185], tilt: .55, blend: .7 };   // around limb roots: overlapping, lighter, like the limb scales
const ROUGH = { [KIND.scale]: .68, [KIND.armor]: .6, [KIND.ridge]: .58, [KIND.fold]: .78, [KIND.joint]: .45 };   // joint: glossier, like the limbs
const KEEL = { [KIND.ridge]: [.32, .22], [KIND.armor]: [.2, .16] };   // keel height and half width (fraction of the radius)
const DOME = { [KIND.scale]: .9, [KIND.fold]: .95, [KIND.armor]: .55, [KIND.ridge]: .5, [KIND.joint]: .9 };   // how rounded (vs flat-topped)
const GROOVE = 1.8;                     // seam width, in units of the cell's groove width
const CORNER = 1.55;
const MIN_EDGE_SOFTNESS = .004;          // world units; keeps scale outlines from aliasing at texel size                    // scale outline radius (in seed radii) beyond which cell corners are cut round
const TILT = .3;                        // flank scales lift towards their tail-side edge (overlap)
const JITTER = .34, EDGE_SHADE = .74;
const BLOTCH = { scale: 1.1, edges: [.02, .28], amount: .45 }, SPECKLE = { chance: .05, lift: .35 };
const BANDS = { period: .85, warp: 2.2, edges: [.25, .75], amount: .3 };   // dark crossbands over back and upper flanks
const SEAM_DARKNESS = .6;
const DUST_AMOUNT = .35, BORDER_GROOVE = .0035;
const MATERIAL = { bumpScale: 6, clearcoat: .08, clearcoatRoughness: .6 };

// Mirrored seed copies (see scaleField.js) map back to the painted half, v in 0..0.5.
const seedV = v => v < 0 ? -v : v > .5 ? 1 - v : v;

// body: { body (mesh at rest, welded), RINGS, RADIAL, ringRestT, folds (per-vertex fold mask), jointDistance(p) }
export function createBodySkin({ body, RINGS, RADIAL, ringRestT, folds, jointDistance }) {
  const surface = measureBodySurface(body.geometry, RINGS, RADIAL, ringRestT, folds);
  const paintPlate = createBellyPlates(surface);
  const point = new THREE.Vector3();
  const girth = u => clamp(surface.lateral(u, 0) / Math.PI / GIRTH.reference, GIRTH.min, 1);
  const bellyEdge = (u, p) => keyed(BELLY_HALF_WIDTH, surface.spineT(u)) + BELLY_EDGE_NOISE.amount * fbm(p[0] * BELLY_EDGE_NOISE.scale, p[1] * BELLY_EDGE_NOISE.scale, p[2] * BELLY_EDGE_NOISE.scale);

  // Transverse rows of scutes down the back: the midline scute (under the spines) and columns either side.
  function scuteRows() {
    const seeds = [], end = surface.length(0);
    for (let s = 0; s < end;) {
      const u = surface.uAt(s, 0), ti = surface.spineT(u), r0 = keyed(SCUTE_RADIUS, ti) * girth(u), half = surface.lateral(u, 0);
      const columns = Math.round(keyed(SCUTE_COLUMNS, ti));
      for (let c = 0, d = 0; c <= columns; c++) {
        const r = r0 * (1 - SCUTE_SHRINK * c);
        seeds.push({ u, v: .5 * d / half, r, kind: c ? KIND.armor : KIND.ridge });
        d += r * SCUTE_SPACING[0];
      }
      s += r0 * SCUTE_SPACING[1];
    }
    return seeds;
  }

  function layout(u, v, p) {
    const ti = surface.spineT(u), angle = v * TAU, lat = surface.lateral(u, v), edge = bellyEdge(u, p), g = girth(u);
    if (lat < edge) return { r: SIZE.belly * g, kind: KIND.belly };
    if (lat < edge + BORDER * g) return { r: SIZE.border * g, kind: KIND.scale };
    if (surface.fold(u, v) > FOLD_MASK) return { r: SIZE.fold * g, kind: KIND.fold };
    const shoulder = smoothstep(SHOULDER.ti[0] - .3, SHOULDER.ti[0], ti) * (1 - smoothstep(SHOULDER.ti[1], SHOULDER.ti[1] + .3, ti));
    const armor = 1 - smoothstep(ARMOR_ANGLE[0], lerp(ARMOR_ANGLE[1], SHOULDER.angle, shoulder), angle);
    const flank = lerp(SIZE.flank, SIZE.lowFlank, smoothstep(LOW_FLANK[0], LOW_FLANK[1], angle));
    let r = lerp(flank, SIZE.armorFill, armor) * g;
    const near = smoothstep(JOINT_REACH[0], JOINT_REACH[1], jointDistance(point.fromArray(p)));
    r = lerp(SIZE.joint, r, near);
    return { r, kind: near < .5 ? KIND.joint : armor > .5 ? KIND.armor : KIND.scale };
  }

  const regionColor = (angle, c) => lerp(lerp(BACK[c], FLANK[c], smoothstep(.45, 1.45, angle)), LOW[c], smoothstep(1.9, 2.6, angle));

  function paint(cell, out) {
    const s = cell.seed, kind = s ? s.kind : KIND.scale;
    if (kind === KIND.belly) {
      paintPlate(cell.u, cell.v, s.point, out);
      // Seam and a little shadow where the plates meet the side scales.
      if (cell.other && cell.other.kind !== KIND.belly) {
        const seam = 1 - smoothstep(0, BORDER_GROOVE * 2, cell.edge);
        for (let c = 0; c < 3; c++) out[c] = lerp(out[c], SEAM[c], seam * .8);
        out[3] *= 1 - seam * .7; out[4] = lerp(out[4], .9, seam);
      }
      return out;
    }
    const angle = cell.v * TAU, r = cell.r;
    // Rounded scale: a dome over the cell (q: 0 at its centre, 1 at its seam), with its corners cut round where the
    // cell reaches past the scale's radius; seams and corners show the darker skin between scales.
    const q = Math.max(cell.d1 / Math.max(1e-6, cell.d1 + cell.edge), cell.d1 / (r * CORNER));
    const inside = smoothstep(0, Math.max(cell.groove * GROOVE, MIN_EDGE_SOFTNESS), cell.edge) * (1 - smoothstep(.84, 1, q));
    const radial = clamp(1 - q * q, 0, 1), rounded = Math.sqrt(radial), seam = 1 - inside;
    let h = inside * lerp(.85, .15 + .85 * lerp(rounded, radial, .5), DOME[kind]);
    // Offsets from the scale's centre: along the body (towards the head is positive) and around it.
    const du = s ? surface.along(cell.u, cell.v) - surface.along(s.u, seedV(s.v)) : 0;
    const dv = s ? surface.lateral(cell.u, cell.v) - surface.lateral(s.u, seedV(s.v)) : 0;
    if (kind === KIND.scale || kind === KIND.fold || kind === KIND.joint) h += (kind === KIND.joint ? JOINT.tilt : TILT) * clamp(-du / r, -1, 1) * inside;
    const keel = KEEL[kind] ? (1 - smoothstep(0, r * KEEL[kind][1], Math.abs(dv))) * inside * rounded : 0;
    if (keel) h += KEEL[kind][0] * keel;

    if (s && s.shade === undefined) {
      const jitter = 1 - JITTER / 2 + JITTER * hash3(s.u * 997, seedV(s.v) * 991, 7);
      const lower = smoothstep(1.4, 2.4, seedV(s.v) * TAU);
      const blotch = 1 - BLOTCH.amount * (1 - lower * .6) * smoothstep(BLOTCH.edges[0], BLOTCH.edges[1], mottle(s.point, BLOTCH.scale));
      const along = surface.along(s.u, 0), warp = BANDS.warp * mottle(s.point, .8);
      const band = 1 - BANDS.amount * (1 - lower) * smoothstep(BANDS.edges[0], BANDS.edges[1], Math.sin(along / BANDS.period * TAU + warp));
      const speckle = hash3(s.u * 571, seedV(s.v) * 577, 3) < SPECKLE.chance ? 1 + SPECKLE.lift : 1;
      s.shade = jitter * blotch * band * speckle;
      s.dust = DUST_AMOUNT * lower * clamp(fbm(s.point[0] * 3, s.point[1] * 3, s.point[2] * 3) + .5, 0, 1);
    }
    const shade = s ? s.shade : 1, dust = s ? s.dust : 0;
    const wear = keel * .7 + (KEEL[kind] ? .25 * radial : 0);
    const rim = lerp(EDGE_SHADE, 1, smoothstep(0, .6, radial));
    const foldDark = kind === KIND.fold ? .75 : 1;
    for (let c = 0; c < 3; c++) {
      let base = (kind === KIND.joint ? lerp(regionColor(angle, c), JOINT.color[c], JOINT.blend) : regionColor(angle, c)) * shade * foldDark;
      base = lerp(base, ARMOR_WEAR[c] * shade, clamp(wear, 0, 1));
      base = lerp(base, DUST[c], dust);
      out[c] = lerp(base * rim, SEAM[c], seam * SEAM_DARKNESS);
    }
    out[3] = clamp(h, 0, 1);
    out[4] = lerp(ROUGH[kind] + .1 * dust - .08 * wear, .92, seam);
    return out;
  }

  const maps = makeScaleField({ width: MAP[0], height: MAP[1], position: surface.position, layout, paint, fixedSeeds: scuteRows(), salt: 53, candidateGrid: CANDIDATES });
  return new THREE.MeshPhysicalMaterial({
    map: maps.color, bumpMap: maps.surface, bumpScale: MATERIAL.bumpScale, roughnessMap: maps.surface, roughness: 1, metalness: 0,
    vertexColors: true, clearcoat: MATERIAL.clearcoat, clearcoatRoughness: MATERIAL.clearcoatRoughness,
  });
}
