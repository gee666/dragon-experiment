// Toe skin and claws. The toe map is painted once on a reference toe (u along it, v once around, 0 on top) and
// shared by every toe: a row of broad keeled scutes along the top, small shingled scales down the sides and pebbly
// pads underneath, dusty from the rock, in the colours of the leg skin. Claws are dark horn coloured per vertex
// (see toes.js).
import * as THREE from 'three';
import { lerp, hash3, smoothstep, angleDiff, TAU } from '../lib/math.js';
import { makeScaleField, shingleShape } from './scaleField.js';
import { createSkinMaterial } from './skinMaterial.js';
import { skinTone, finishScale } from './skinPalette.js';
import { withDragonLight } from './dragonLight.js';

const MAP = [1024, 512];
const CANDIDATES = [420, 260];
const KIND = { scale: 0, scute: 1, pad: 2 };
const SIZE = { side: .0095, pad: .0062, scute: .03 };
const SCUTE = { from: .04, to: .95, spacing: 1.95, shrinkToTip: .45, band: .8 };   // the row along the top: u range, spacing in radii, half width (radians) kept clear of side scales
const PAD_ANGLE = 2.05;                 // around from the top, beyond this the skin is pad
const BESIDE_SCUTES = { width: .5, grow: .4 };   // next to the scutes (radians), side scales are this much bigger
// Look: exposure (skinTone) of the top and the sides, the pad colour, shingle shape and roughness per kind, dust.
const EXPOSURE = { scute: .3, side: .12 };
const PAD = [.2, .18, .13];
const SHAPE = { [KIND.scale]: { tilt: .65 }, [KIND.scute]: { tilt: .45, keel: .22, keelWidth: .2 }, [KIND.pad]: { tilt: .1 } };
const ROUGH = { [KIND.scale]: .66, [KIND.scute]: .56, [KIND.pad]: .86 };
const DUST = { [KIND.scale]: .3, [KIND.scute]: .22, [KIND.pad]: .55 };
const JITTER = .14;
const RELIEF = { reference: .03, depth: .3 };   // height map range: scales of this radius use it all; relief per radius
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
  const lookOf = s => {
    const jitter = 1 - JITTER / 2 + JITTER * hash3(s.u * 733, (s.v - Math.floor(s.v)) * 739, 9);
    const base = s.kind === KIND.pad ? PAD : skinTone(s.kind === KIND.scute ? EXPOSURE.scute : EXPOSURE.side);
    s.base = base.map(c => c * jitter);
    s.dust = DUST[s.kind] * lerp(.5, 1, hash3(s.u * 211, s.v * 223, 4));
    s.rough = ROUGH[s.kind];
  };
  const paint = (cell, out) => {
    const s = cell.seed;
    if (!s.base) lookOf(s);
    const shape = shingleShape(cell, SHAPE[s.kind]);
    finishScale(out, s.base, shape, s);
    out[3] = shape.height * cell.r / RELIEF.reference;
    return out;
  };
  const maps = makeScaleField({ width: MAP[0], height: MAP[1], position: surface.position, layout, paint, flow: 1, fixedSeeds: scuteRow(), salt: 89, candidateGrid: CANDIDATES, wrap: true });
  return createSkinMaterial(maps, RELIEF.reference * RELIEF.depth);
}

export function createClawMaterial() {
  return withDragonLight(new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0, ...CLAW_LOOK }));
}
