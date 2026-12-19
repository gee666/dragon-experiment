// Wing skins, in the style and colours of the body skin (bodySkin.js) so the wing arm grows out of the shoulder
// without a change of skin. The arm map is painted for the arm surface (u along the arm, v once around it): small
// joint scales where it leaves the body, bigger scales over the upper side of the upper arm, finer ones on the
// forearm and underneath, and bony plates over the knobs of the wrist. The finger map is painted once for a
// reference finger and shared: a strip of fine scales along the top and bottom of the bone, bare leathery skin on
// the flanges where the membrane wraps over it, and dark horn on the spike past the membrane.
import { lerp, hash3, smoothstep, fbm, TAU } from '../lib/math.js';
import { makeScaleField, shingleShape, mottle } from './scaleField.js';
import { createSkinMaterial } from './skinMaterial.js';
import { skinTone, finishScale } from './skinPalette.js';

const KIND = { scale: 0, joint: 1, knob: 2, leather: 3 };
const RELIEF = { reference: .03, depth: .3 };   // height map range (scale radius in wing units that uses it all); relief per radius

// The relief is painted in wing units: scaled to world units for the bump.
const skinMaterial = (maps, worldScale) => createSkinMaterial(maps, RELIEF.reference * RELIEF.depth * worldScale);

// Arm. Scale radii in world units; zones along the arm (u) and by how much the skin faces the wing's upper side.
const ARM_MAP = [2048, 512], ARM_CANDIDATES = [1400, 300];
const ARM_SIZE = { joint: .013, upperArm: .026, underArm: .017, upperFore: .019, underFore: .013, knob: .024 };
const ROOT_ZONE = [.1, .24];            // joint scales near the body, growing to full size over this u range
const FOREARM = [.42, .52];             // upper arm sizes give way to forearm sizes
const WRIST_ZONE = [.93, .955];         // bony plates over the wrist knobs
const FACING = [-.35, .55];             // normal . upper: under side below the first value, upper side above the second
// Look: exposure (skinTone) of the upper and under side, matching the body round the shoulder; shingle shape and
// roughness per kind.
const ARM_EXPOSURE = { upper: .9, under: .35 };
const ARM_SHAPE = { [KIND.scale]: { tilt: .7, keel: .08, keelWidth: .25 }, [KIND.joint]: { tilt: .7, keel: .08, keelWidth: .25 }, [KIND.knob]: { tilt: .25, keel: .12, keelWidth: .3 } };
const ARM_ROUGH = { [KIND.scale]: .6, [KIND.joint]: .6, [KIND.knob]: .52 };
const ARM_LOOK = { jitter: .14, blotch: { scale: 1.1, edges: [.02, .28], amount: .32 }, dull: { scale: 1.6, amount: .14 } };

// Fingers. v = 0 is the wing's upper side; the flanges lie a quarter turn round.
const FINGER_MAP = [1024, 256], FINGER_CANDIDATES = [900, 160];
const FINGER_SIZE = { scale: .009, knuckle: .013, leather: .014 };
const SCALE_BAND = .5;                  // |cos(angle)| above which the bone has scales; below it bare skin
const KNUCKLES = [.4, .69], KNUCKLE_WIDTH = .035;
const SPIKE_U = [.88, .95];             // skin turns to horn over this u range
const FINGER_EXPOSURE = { upper: .8, under: .45 };
const FINGER_SHAPE = { [KIND.scale]: { tilt: .65 }, [KIND.knob]: { tilt: .3, keel: .1, keelWidth: .3 } };
const LEATHER = [.13, .1, .082], HORN = [.06, .05, .04];
const LEATHER_GRAIN = { scale: 90, amount: .25 };
const FINGER_JITTER = .14;
const FINGER_ROUGH = { [KIND.scale]: .66, [KIND.knob]: .58, [KIND.leather]: .72, horn: .4 };

// surface: { position(u, v), normal(u, v) } of the arm in wing units; upper: the wing's upper-side direction;
// worldScale: world units per wing unit.
export function createWingArmSkin(surface, upper, worldScale) {
  const facing = (u, v) => { const n = surface.normal(u, v); return smoothstep(FACING[0], FACING[1], n[0] * upper.x + n[1] * upper.y + n[2] * upper.z); };
  const layout = (u, v) => {
    const up = facing(u, v), fore = smoothstep(FOREARM[0], FOREARM[1], u);
    let r = lerp(lerp(ARM_SIZE.underArm, ARM_SIZE.upperArm, up), lerp(ARM_SIZE.underFore, ARM_SIZE.upperFore, up), fore);
    const root = smoothstep(ROOT_ZONE[0], ROOT_ZONE[1], u), wrist = smoothstep(WRIST_ZONE[0], WRIST_ZONE[1], u);
    r = lerp(lerp(ARM_SIZE.joint, r, root), ARM_SIZE.knob, wrist);
    const kind = root < .5 ? KIND.joint : wrist > .5 ? KIND.knob : KIND.scale;
    return { r: r / worldScale, kind };
  };
  const paint = (cell, out) => {
    const s = cell.seed;
    if (!s.base) {
      const v = s.v - Math.floor(s.v), blotch = 1 - ARM_LOOK.blotch.amount * smoothstep(ARM_LOOK.blotch.edges[0], ARM_LOOK.blotch.edges[1], mottle(s.point, ARM_LOOK.blotch.scale));
      const shade = (1 - ARM_LOOK.jitter / 2 + ARM_LOOK.jitter * hash3(s.u * 997, v * 991, 13)) * blotch;
      s.base = skinTone(lerp(ARM_EXPOSURE.under, ARM_EXPOSURE.upper, facing(s.u, v))).map(x => x * shade);
      s.rough = ARM_ROUGH[s.kind] + ARM_LOOK.dull.amount * mottle(s.point, ARM_LOOK.dull.scale);
      s.dust = 0;
    }
    const shape = shingleShape(cell, ARM_SHAPE[s.kind]);
    finishScale(out, s.base, shape, s);
    out[3] = shape.height * cell.r / RELIEF.reference;
    return out;
  };
  return skinMaterial(makeScaleField({ width: ARM_MAP[0], height: ARM_MAP[1], position: surface.position, layout, paint, flow: 1, salt: 97, candidateGrid: ARM_CANDIDATES, wrap: true }), worldScale);
}

// surface: the reference finger (u along it including the spike, v around from the upper side).
export function createWingFingerSkin(surface, worldScale) {
  const band = v => Math.abs(Math.cos(v * TAU));
  const knuckle = u => KNUCKLES.reduce((m, k) => Math.max(m, 1 - smoothstep(0, KNUCKLE_WIDTH, Math.abs(u - k))), 0);
  const layout = (u, v) => {
    if (band(v) < SCALE_BAND) return { r: FINGER_SIZE.leather / worldScale, kind: KIND.leather };
    const k = knuckle(u);
    return { r: lerp(FINGER_SIZE.scale, FINGER_SIZE.knuckle, k) / worldScale, kind: k > .5 ? KIND.knob : KIND.scale };
  };
  const scaleColor = [0, 0, 0, 0, 0];
  const paint = (cell, out) => {
    const s = cell.seed, horn = smoothstep(SPIKE_U[0], SPIKE_U[1], cell.u);
    const scaled = smoothstep(SCALE_BAND - .08, SCALE_BAND + .08, band(cell.v));
    if (!s.base) {
      const v = s.v - Math.floor(s.v), shade = 1 - FINGER_JITTER / 2 + FINGER_JITTER * hash3(s.u * 733, v * 739, 17);
      s.base = skinTone(Math.cos(v * TAU) > 0 ? FINGER_EXPOSURE.upper : FINGER_EXPOSURE.under).map(x => x * shade);
      s.rough = FINGER_ROUGH[s.kind === KIND.knob ? KIND.knob : KIND.scale];
      s.dust = 0;
    }
    const shape = shingleShape(cell, FINGER_SHAPE[s.kind === KIND.knob ? KIND.knob : KIND.scale]);
    finishScale(scaleColor, s.base, shape, s);
    const grain = 1 + LEATHER_GRAIN.amount * fbm(cell.u * LEATHER_GRAIN.scale, cell.v * LEATHER_GRAIN.scale * .25, 3);
    for (let c = 0; c < 3; c++) out[c] = lerp(lerp(LEATHER[c] * grain, scaleColor[c], scaled), HORN[c], horn);
    const scaleHeight = shape.height * cell.r / RELIEF.reference, flat = FINGER_SIZE.scale / worldScale / RELIEF.reference;
    out[3] = lerp(lerp(flat * (.5 + .3 * (grain - 1)), scaleHeight, scaled), flat * .5, horn);
    out[4] = lerp(lerp(FINGER_ROUGH[KIND.leather], scaleColor[4], scaled), FINGER_ROUGH.horn, horn);
    return out;
  };
  return skinMaterial(makeScaleField({ width: FINGER_MAP[0], height: FINGER_MAP[1], position: surface.position, layout, paint, flow: 1, salt: 101, candidateGrid: FINGER_CANDIDATES, wrap: true }), worldScale);
}
