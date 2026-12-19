// Toe skin and claws. The toe map is painted once on a reference toe (u along it, v once around, 0 on top) and
// shared by every toe: a row of broad keeled scutes along the top, small scales down the sides and pebbly pads
// underneath, dusty from the rock. Claws are dark horn coloured per vertex (see toes.js).
import * as THREE from 'three';
import { clamp, lerp, hash3, smoothstep, gauss, angleDiff, TAU } from '../lib/math.js';
import { makeScaleField } from './scaleField.js';

const MAP = [1024, 512];
const CANDIDATES = [420, 260];
const KIND = { scale: 0, scute: 1, pad: 2 };
const SIZE = { side: .0095, pad: .0062, scute: .03 };
const SCUTE = { from: .04, to: .95, spacing: 1.95, shrinkToTip: .45, band: .8 };   // the row along the top: u range, spacing in radii, half width (radians) kept clear of side scales
const PAD_ANGLE = 2.05;                 // around from the top, beyond this the skin is pad
const BESIDE_SCUTES = { width: .5, grow: .4 };   // next to the scutes (radians), side scales are this much bigger
// Colours (sRGB 0..1) and look, matching the leg skin.
const SIDE = [.26, .238, .18], SCUTE_COLOR = [.3, .275, .21], PAD = [.19, .17, .135], DUST = [.34, .31, .25], SEAM = [.035, .03, .022];
const ROUGH = { [KIND.scale]: .7, [KIND.scute]: .58, [KIND.pad]: .88 };
const KEEL = { height: .22, width: .2 };
const JITTER = .3, DUST_AMOUNT = .3, EDGE_SHADE = .72, SEAM_DARKNESS = .6, GROOVE = 1.8, CORNER = 1.5, MIN_EDGE_SOFTNESS = .002;
const MATERIAL = { bumpScale: 5, clearcoat: .08, clearcoatRoughness: .6 };
const CLAW_LOOK = { roughness: .48, clearcoat: .25, clearcoatRoughness: .35 };

// surface: { position(u, v) } of the reference toe; toeLength: its length.
export function createToeSkin(surface, toeLength) {
  const scuteRow = () => {
    const seeds = [];
    for (let u = SCUTE.from; u < SCUTE.to;) {
      const r = SIZE.scute * (1 - SCUTE.shrinkToTip * u);
      seeds.push({ u, v: 0, r, kind: KIND.scute });
      u += r * SCUTE.spacing / toeLength;
    }
    return seeds;
  };
  const layout = (u, v) => {
    const a = Math.abs(angleDiff(v * TAU, 0));
    if (a > PAD_ANGLE) return { r: SIZE.pad, kind: KIND.pad };
    if (a < SCUTE.band) return { r: SIZE.scute * 2, kind: KIND.scute };   // too big to fit between the row: the scutes fill the band
    return { r: SIZE.side * (1 + BESIDE_SCUTES.grow * (1 - smoothstep(SCUTE.band, SCUTE.band + BESIDE_SCUTES.width, a))), kind: KIND.scale };
  };
  const paint = (cell, out) => {
    const s = cell.seed, kind = s ? s.kind : KIND.scale, r = cell.r;
    const q = Math.max(cell.d1 / Math.max(1e-6, cell.d1 + cell.edge), cell.d1 / (r * CORNER));
    const inside = smoothstep(0, Math.max(cell.groove * GROOVE, MIN_EDGE_SOFTNESS), cell.edge) * (1 - smoothstep(.84, 1, q));
    const radial = clamp(1 - q * q, 0, 1), seam = 1 - inside;
    let h = inside * (.25 + .75 * Math.sqrt(radial));
    let keel = 0;
    if (kind === KIND.scute) { keel = gauss(angleDiff(cell.v * TAU, 0), 0, KEEL.width) * inside; h = inside * (.7 + .3 * radial) + KEEL.height * keel; }
    const jitter = s ? 1 - JITTER / 2 + JITTER * hash3(s.u * 733, (s.v - Math.floor(s.v)) * 739, 9) : 1;
    const base = kind === KIND.scute ? SCUTE_COLOR : kind === KIND.pad ? PAD : SIDE;
    const dust = DUST_AMOUNT * (kind === KIND.pad ? 1 : .5) * (s ? hash3(s.u * 211, s.v * 223, 4) : .5);
    const rim = lerp(EDGE_SHADE, 1, smoothstep(0, .6, radial));
    for (let c = 0; c < 3; c++) out[c] = lerp(lerp(base[c] * jitter, DUST[c], dust) * rim, SEAM[c], seam * SEAM_DARKNESS);
    out[3] = clamp(h, 0, 1);
    out[4] = lerp(ROUGH[kind] - .08 * keel, .92, seam);
    return out;
  };
  const maps = makeScaleField({ width: MAP[0], height: MAP[1], position: surface.position, layout, paint, fixedSeeds: scuteRow(), salt: 89, candidateGrid: CANDIDATES, wrap: true });
  return new THREE.MeshPhysicalMaterial({
    map: maps.color, bumpMap: maps.surface, bumpScale: MATERIAL.bumpScale, roughnessMap: maps.surface, roughness: 1, metalness: 0,
    vertexColors: true, clearcoat: MATERIAL.clearcoat, clearcoatRoughness: MATERIAL.clearcoatRoughness,
  });
}

export function createClawMaterial() {
  return new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0, ...CLAW_LOOK });
}
