// Skin of skull and jaw: scale maps laid out for the face. Big armoured plates on top of the snout, over
// the brows and on every bony knob, fine scales on the cheeks, granules around the eye and nostril, a row
// of pale lip scales along both lips and a paler, granular throat. Seeds follow the face's own landmarks.
import * as THREE from 'three';
import { clamp, lerp, hash3, smoothstep, TAU } from '../../lib/math.js';
import { makeScaleField, scaleShape, mottle } from '../../materials/scaleField.js';
import { skullSurface, skullKnobs, PALATE_ANGLE } from './skull.js';
import { jawSurface, jawKnobs, JAW_MOUTH_ANGLE, JAW_PIVOT } from './jaw.js';
import { EYE_POSITION } from './eyeSocket.js';
import { NOSTRIL, nostrilDistance } from './nostril.js';

const SKULL_MAP = [2048, 1024], JAW_MAP = [1536, 768];
const KIND = { scale: 0, plate: 1, lip: 2, granule: 3, belly: 4, hidden: 5 };

// Scale radii (world units).
const SIZE = { cheek: .0082, back: .019, crown: .022, snoutPlate: .036, eyeGranule: .0055, nostril: .0055, hidden: .03, jawSide: .0085, throat: .0085, chin: .016 };
const EYE_RING = [.085, .15];           // granules within, cheek scales beyond
const NOSTRIL_RING = [.03, .07];
const KNOB_PLATE = 1.25;                 // plate radius relative to the knob it sits on
const LIP_ROWS = [                       // offset from the lip edge (section angle), radius, spacing factor
  { offset: .09, r: .0145, spacing: 2.05 },
  { offset: .24, r: .011, spacing: 2.05 },
];
const UPPER_LIP_Z = [.3, 1.32], LOWER_LIP_Z = [.28, 1.27];

// Colours (sRGB 0..1) and roughness per kind.
const COLOR = {
  [KIND.scale]: [.27, .25, .175], [KIND.plate]: [.32, .29, .2], [KIND.lip]: [.46, .41, .3],
  [KIND.granule]: [.21, .19, .14], [KIND.belly]: [.42, .37, .27], [KIND.hidden]: [.27, .25, .175],
};
const ROUGH = { [KIND.scale]: .6, [KIND.plate]: .48, [KIND.lip]: .55, [KIND.granule]: .62, [KIND.belly]: .6, [KIND.hidden]: .7 };
const FLATNESS = { [KIND.plate]: .55, [KIND.lip]: .45 };
const PLATE_WEAR = [.44, .4, .3];      // worn, paler centre of the big plates
const SEAM_COLOR = [.06, .052, .036];
const MOTTLE = { scale: 2.2, amount: .32 };   // large dark blotches across the head, whole scales at a time
const CELL_JITTER = .34;
const EDGE_SHADE = .72;                  // each scale darkens towards its seams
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
  r = lerp(SIZE.back, r, smoothstep(.06, .16, u));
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

function paintSkin(cell, out, nostril) {
  const s = cell.seed, kind = s ? s.kind : KIND.hidden, base = COLOR[kind];
  const { inside, height, seam } = scaleShape(cell, FLATNESS[kind] || 0);
  const jitter = s ? 1 - CELL_JITTER / 2 + CELL_JITTER * hash3(s.u * 997, s.v * 991, 7) : 1;
  if (s && s.blotch === undefined) s.blotch = 1 - MOTTLE.amount * clamp(mottle(s.point, MOTTLE.scale) + .15, 0, 1) * (kind === KIND.belly || kind === KIND.lip ? .4 : 1);
  const blotch = s ? s.blotch : 1;
  const wear = kind === KIND.plate ? clamp(1 - cell.d1 / cell.r, 0, 1) * .45 : 0;
  const rim = lerp(EDGE_SHADE, 1, smoothstep(0, cell.r * .45, cell.edge));
  for (let c = 0; c < 3; c++) out[c] = lerp(lerp(base[c] * jitter, PLATE_WEAR[c], wear) * blotch * rim, SEAM_COLOR[c], seam * .75);
  out[3] = height;
  out[4] = lerp(ROUGH[kind] + .08 * (jitter - 1), .92, seam);
  if (nostril) {
    // Smooth flared rim around a dark opening, no scale seams on the rim.
    const q = nostril(cell);
    if (q < NOSTRIL_RIM) {
      const rim = 1 - smoothstep(1, NOSTRIL_RIM, q), hole = 1 - smoothstep(.75, 1.05, q);
      for (let c = 0; c < 3; c++) out[c] = lerp(lerp(out[c], COLOR[KIND.scale][c] * .9, rim), NOSTRIL_COLOR[c], hole);
      out[3] = lerp(lerp(out[3], .75, rim), 0, hole); out[4] = lerp(out[4], .45, rim);
    }
  }
  return out;
}

// Exact nostril distance for pixels near it (the coarse metric grid is too blurry there).
function skullNostril(cell) {
  if (!cell.seed || nostrilNear(cell.seed.point) > NOSTRIL_RING[0] * 1.5 + cell.r) return Infinity;
  const p = skullSurface.evaluate(cell.u, cell.v * TAU);
  return nostrilDistance(p[0], p[2]);
}

function skinMaterial(maps, template) {
  return new THREE.MeshPhysicalMaterial({
    map: maps.color, bumpMap: maps.surface, bumpScale: template.bumpScale, roughnessMap: maps.surface, roughness: 1, metalness: 0,
    vertexColors: true, clearcoat: template.clearcoat, clearcoatRoughness: template.clearcoatRoughness,
  });
}

// Head skin materials, built from the same settings as the body skin (bump, clearcoat).
export function createHeadSkin(template) {
  const position = surface => (u, v) => surface.evaluate(u, v * TAU).slice(0, 3);
  const skull = makeScaleField({
    width: SKULL_MAP[0], height: SKULL_MAP[1], position: position(skullSurface), layout: skullLayout, salt: 21,
    fixedSeeds: fixedSeeds(skullSurface, PALATE_ANGLE, -1, UPPER_LIP_Z, skullKnobs),
    paint: (cell, out) => paintSkin(cell, out, skullNostril),
  });
  const jaw = makeScaleField({
    width: JAW_MAP[0], height: JAW_MAP[1], position: position(jawSurface), layout: jawLayout, salt: 37,
    fixedSeeds: fixedSeeds(jawSurface, JAW_MOUTH_ANGLE, 1, LOWER_LIP_Z.map(z => z - JAW_PIVOT[2]), jawKnobs),
    paint: (cell, out) => paintSkin(cell, out, null),
  });
  return { headSkin: skinMaterial(skull, template), jawSkin: skinMaterial(jaw, template) };
}
