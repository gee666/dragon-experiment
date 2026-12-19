// Skin of skull and jaw: scale maps laid out for the face. Big armoured plates on top of the snout, over
// the brows and on every bony knob, fine scales on the cheeks, granules around the eye and nostril, a row
// of pale lip scales along both lips and a paler, granular throat. Seeds follow the face's own landmarks.
// Colours follow the body: dark bronze-green on top, warmer and paler down the cheeks to the jaw and throat, with a dark
// mask around the eyes and a dark, wet margin round each eye opening. The plates are painted as bone (armorPlates.js).
import { clamp, lerp, hash3, smoothstep, TAU } from '../../lib/math.js';
import { makeScaleField, shingleShape, mottle } from '../../materials/scaleField.js';
import { createSkinMaterial } from '../../materials/skinMaterial.js';
import { skinTone, finishScale, BELLY } from '../../materials/skinPalette.js';
import { skullSurface, skullKnobs, PALATE_ANGLE } from './skull.js';
import { jawSurface, jawKnobs, JAW_MOUTH_ANGLE, JAW_PIVOT } from './jaw.js';
import { EYE_POSITION, eyeOpening } from './eyeSocket.js';
import { paintPlate } from './armorPlates.js';
import { sculptAt } from '../../lib/sculpt.js';
import { NOSTRIL, nostrilDistance } from './nostril.js';

const SKULL_MAP = [2048, 1024], JAW_MAP = [1536, 768];
const KIND = { scale: 0, plate: 1, lip: 2, granule: 3, belly: 4, hidden: 5 };

// Scale radii (world units).
const SIZE = { cheek: .0082, back: .012, crown: .022, snoutPlate: .036, eyeGranule: .0055, nostril: .0055, hidden: .03, jawSide: .0085, throat: .0085, chin: .016 };
const EYE_RING = [.085, .15];           // granules within, cheek scales beyond
const NOSTRIL_RING = [.03, .07];
const KNOB_PLATE = 1.25;                 // plate radius relative to the knob it sits on
const LIP_ROWS = [                       // offset from the lip edge (section angle), radius, spacing factor
  { offset: .09, r: .0145, spacing: 2.05 },
  { offset: .24, r: .011, spacing: 2.05 },
];
const UPPER_LIP_Z = [.3, 1.32], LOWER_LIP_Z = [.28, 1.27];

// Look, in the body's colours: exposure (skinTone) from the top of the head down the sides (skull) and from the lip
// down to the throat (jaw), lips and throat paler; shingle shape and roughness per kind; dark blotches across the
// head, whole scales at a time.
const SKULL_EXPOSURE = { top: .74, side: .3, phi: [.35, 2.2] };
const JAW_EXPOSURE = { top: .3, side: .05, phi: [1, 2.6] };
const EYE_MASK = { stripe: [[.19,.09,.37],[.24,.1,.12],[.26,.06,-.08]], radius: .1, amount: .5 };   // stripe from the eye back
const EYE_MASK_BRUSH = [{ path: EYE_MASK.stripe, radius: EYE_MASK.radius, amount: 1 }];
const EYE_RIM = { reach: .14, width: [.97, 1.17], color: [.018, .013, .011], rough: .26, height: .3 };
const PALER = { [KIND.lip]: .35, [KIND.belly]: .75 };   // share of the belly scutes' colour
const SHAPE = {
  [KIND.scale]: { tilt: .6, keel: .06 }, [KIND.plate]: { tilt: .25, keel: .1, keelWidth: .3 }, [KIND.lip]: { tilt: .2 },
  [KIND.granule]: { tilt: .1 }, [KIND.belly]: { tilt: .5 }, [KIND.hidden]: { tilt: .5 },
};
const ROUGH = { [KIND.scale]: .72, [KIND.lip]: .62, [KIND.granule]: .72, [KIND.belly]: .64, [KIND.hidden]: .7 };
const DRY_LOOK = { clearcoat: .02, clearcoatRoughness: .7, specularIntensity: .55 };   // dry, dull skin and bone, no wet sheen
const MOTTLE = { scale: 2.2, amount: .28 };
const CELL_JITTER = .14;
const RELIEF = { reference: .036, depth: .3 };   // height map range: scales of this radius use it all; relief per radius
const NOSTRIL_COLOR = [.025, .018, .014], NOSTRIL_RIM = 1.6;

const eyeDistance = p => Math.hypot(Math.abs(p[0]) - EYE_POSITION[0], p[1] - EYE_POSITION[1], p[2] - EYE_POSITION[2]);
const nostrilNear = p => Math.hypot(Math.abs(p[0]) - NOSTRIL.center[0], p[1] - NOSTRIL.center[1], p[2] - NOSTRIL.center[2]);
// Blend towards fine scales near the eye and the nostril.
function nearFeatures(p, r) {
  r = lerp(SIZE.eyeGranule, r, smoothstep(EYE_RING[0], EYE_RING[1], eyeDistance(p)));
  return lerp(SIZE.nostril, r, smoothstep(NOSTRIL_RING[0], NOSTRIL_RING[1], nostrilNear(p)));
}

function skullLayout(u, v, p) {
  const phi = v * TAU;
  if (phi > PALATE_ANGLE + .06) return { r: SIZE.hidden, kind: KIND.hidden };
  const top = 1 - smoothstep(.5, .85, phi), snout = smoothstep(.47, .56, u) * (1 - smoothstep(.9, .975, u));
  const crown = (1 - smoothstep(.42, .5, u)) * smoothstep(.1, .2, u);
  let r = lerp(SIZE.cheek, SIZE.snoutPlate, top * snout);
  r = lerp(r, SIZE.crown, top * crown);
  r = lerp(SIZE.back, r, smoothstep(.04, .26, u));
  r = nearFeatures(p, r);
  const near = Math.min(eyeDistance(p) / EYE_RING[1], nostrilNear(p) / NOSTRIL_RING[1]);
  const kind = near < .7 ? KIND.granule : r > .018 ? KIND.plate : KIND.scale;
  return { r, kind };
}

function jawLayout(u, v, p) {
  const phi = v * TAU;
  if (phi < JAW_MOUTH_ANGLE - .06) return { r: SIZE.hidden, kind: KIND.hidden };
  const under = smoothstep(2.0, 2.5, phi), chin = smoothstep(.88, .95, u);
  const r = lerp(lerp(SIZE.jawSide, SIZE.throat, under), SIZE.chin, chin * under);
  return { r, kind: under > .5 && chin < .5 ? KIND.belly : r > .015 ? KIND.plate : KIND.scale };
}

// Rows of lip scales, then a plate on every bony knob.
function fixedSeeds(surface, edgeAngle, side, zRange, knobs) {
  const seeds = [];
  LIP_ROWS.forEach((row, n) => {
    const angle = edgeAngle + side * row.offset;
    for (let z = zRange[0] + n * row.r; z < zRange[1]; z += row.r * row.spacing) {
      const t = (z - surface.z0) / (surface.z1 - surface.z0);
      seeds.push({ u: t, v: angle / TAU, r: row.r, kind: KIND.lip });
    }
  });
  for (const k of knobs) seeds.push({ u: k.t, v: Math.min(k.a, TAU - k.a) / TAU, r: k.size * KNOB_PLATE, kind: KIND.plate });
  return seeds;
}

// Dark mask around the eye and back along a stripe behind it (0..1), skull only.
const eyeMask = p => smoothstep(.15, .6, sculptAt(EYE_MASK_BRUSH, p[0], p[1], p[2]));

function lookOf(s, face) {
  const phi = Math.min(s.v, 1 - s.v) * TAU, kind = s.kind, { exposure: range } = face;
  const exposure = lerp(range.top, range.side, smoothstep(range.phi[0], range.phi[1], phi));
  const jitter = 1 - CELL_JITTER / 2 + CELL_JITTER * hash3(s.u * 997, s.v * 991, 7);
  const blotch = 1 - MOTTLE.amount * clamp(mottle(s.point, MOTTLE.scale) + .15, 0, 1) * (kind === KIND.belly || kind === KIND.lip ? .4 : 1);
  const mask = face.eyeMask ? 1 - EYE_MASK.amount * eyeMask(s.point) : 1;
  const tone = skinTone(exposure), pale = PALER[kind] || 0;
  s.base = tone.map((c, k) => lerp(c, BELLY.plate[k], pale) * jitter * blotch * mask);
  s.dust = 0;
  s.rough = ROUGH[kind];
}

// face: { exposure, eyeMask, nostril(cell), eyeRim(cell) }; the two callbacks return Infinity far from the feature.
function paintSkin(cell, out, face) {
  const s = cell.seed;
  if (!s.base) lookOf(s, face);
  const shape = shingleShape(cell, SHAPE[s.kind]);
  if (s.kind === KIND.plate) paintPlate(cell, out, s.base, shape);
  else { finishScale(out, s.base, shape, s); out[3] = shape.height; }
  out[3] *= cell.r / RELIEF.reference;
  const q = face.nostril(cell);
  if (q < NOSTRIL_RIM) {
    // Smooth flared rim around a dark opening, no scale seams on the rim.
    const rim = 1 - smoothstep(1, NOSTRIL_RIM, q), hole = 1 - smoothstep(.75, 1.05, q);
    for (let c = 0; c < 3; c++) out[c] = lerp(lerp(out[c], s.base[c] * .9, rim), NOSTRIL_COLOR[c], hole);
    out[3] = lerp(lerp(out[3], .75 * SIZE.nostril / RELIEF.reference, rim), 0, hole); out[4] = lerp(out[4], .45, rim);
  }
  const e = face.eyeRim(cell);
  if (e < EYE_RIM.width[1]) {
    // Dark, wet lid margin round the eye opening, smooth instead of scaly.
    const rim = 1 - smoothstep(EYE_RIM.width[0], EYE_RIM.width[1], e);
    for (let c = 0; c < 3; c++) out[c] = lerp(out[c], EYE_RIM.color[c], rim);
    out[3] = lerp(out[3], EYE_RIM.height * SIZE.eyeGranule / RELIEF.reference, rim); out[4] = lerp(out[4], EYE_RIM.rough, rim);
  }
  return out;
}

// Exact distances for pixels near the nostril and the eye (the coarse metric grid is too blurry there).
function skullNostril(cell) {
  if (!cell.seed || nostrilNear(cell.seed.point) > NOSTRIL_RING[0] * 1.5 + cell.r) return Infinity;
  const p = skullSurface.evaluate(cell.u, cell.v * TAU);
  return nostrilDistance(p[0], p[2]);
}
function skullEyeRim(cell) {
  if (!cell.seed || eyeDistance(cell.seed.point) > EYE_RIM.reach + cell.r) return Infinity;
  const p = skullSurface.evaluate(cell.u, cell.v * TAU);
  return eyeOpening(p[0], p[1], p[2]);
}
const nowhere = () => Infinity;
const SKULL_FACE = { exposure: SKULL_EXPOSURE, eyeMask: true, nostril: skullNostril, eyeRim: skullEyeRim };
const JAW_FACE = { exposure: JAW_EXPOSURE, eyeMask: false, nostril: nowhere, eyeRim: nowhere };

// Head skin materials: scales overlap backwards, towards the neck.
export function createHeadSkin() {
  const position = surface => (u, v) => surface.evaluate(u, v * TAU).slice(0, 3);
  const skull = makeScaleField({
    width: SKULL_MAP[0], height: SKULL_MAP[1], position: position(skullSurface), layout: skullLayout, flow: -1, salt: 21,
    fixedSeeds: fixedSeeds(skullSurface, PALATE_ANGLE, -1, UPPER_LIP_Z, skullKnobs),
    paint: (cell, out) => paintSkin(cell, out, SKULL_FACE),
  });
  const jaw = makeScaleField({
    width: JAW_MAP[0], height: JAW_MAP[1], position: position(jawSurface), layout: jawLayout, flow: -1, salt: 37,
    fixedSeeds: fixedSeeds(jawSurface, JAW_MOUTH_ANGLE, 1, LOWER_LIP_Z.map(z => z - JAW_PIVOT[2]), jawKnobs),
    paint: (cell, out) => paintSkin(cell, out, JAW_FACE),
  });
  const depth = RELIEF.reference * RELIEF.depth;
  return { headSkin: createSkinMaterial(skull, depth, DRY_LOOK), jawSkin: createSkinMaterial(jaw, depth, DRY_LOOK) };
}
