// Wing skins, in the style and colours of the body skin (bodySkin.js) so the wing arm grows out of the shoulder
// without a change of skin. The arm map is painted for the arm surface (u along the arm, v once around it): small
// joint scales where it leaves the body, bigger scales over the upper side of the upper arm, finer ones on the
// forearm and underneath, and bony plates over the knobs of the wrist. The finger map is painted once for a
// reference finger and shared: a strip of fine scales along the top and bottom of the bone, bare leathery skin on
// the flanges where the membrane wraps over it, and dark horn on the spike past the membrane.
import * as THREE from 'three';
import { clamp, lerp, hash3, smoothstep, fbm, TAU } from '../lib/math.js';
import { makeScaleField, scaleShape, mottle } from './scaleField.js';

const KIND = { scale: 0, joint: 1, knob: 2, leather: 3 };
const SEAM = [.035, .03, .022], SEAM_DARKNESS = .6, EDGE_SHADE = .74;
const MATERIAL = { bumpScale: 6, fingerBumpScale: 2.5, clearcoat: .08, clearcoatRoughness: .6 };
const METRIC_STEP = .002;

// Arm. Scale radii in world units; zones along the arm (u) and by how much the skin faces the wing's upper side.
const ARM_MAP = [2048, 512], ARM_CANDIDATES = [1400, 300];
const ARM_SIZE = { joint: .013, upperArm: .026, underArm: .017, upperFore: .019, underFore: .013, knob: .024 };
const ROOT_ZONE = [.1, .24];            // joint scales near the body, growing to full size over this u range
const FOREARM = [.42, .52];             // upper arm sizes give way to forearm sizes
const WRIST_ZONE = [.93, .955];         // bony plates over the wrist knobs
const FACING = [-.35, .55];             // normal . upper: under side below the first value, upper side above the second
const ARM_UPPER = [.15, .14, .108], ARM_UNDER = [.23, .212, .158], JOINT = [.27, .25, .185], KNOB = [.3, .28, .22];
const JOINT_BLEND = .7;
const ARM_ROUGH = { [KIND.scale]: .68, [KIND.joint]: .45, [KIND.knob]: .6 };
const ARM_LOOK = { tilt: .3, jitter: .34, blotch: { scale: 1.1, edges: [.02, .28], amount: .4 }, knobWear: .5 };

// Fingers. v = 0 is the wing's upper side; the flanges lie a quarter turn round.
const FINGER_MAP = [1024, 256], FINGER_CANDIDATES = [900, 160];
const FINGER_SIZE = { scale: .009, knuckle: .013, leather: .014 };
const SCALE_BAND = .5;                  // |cos(angle)| above which the bone has scales; below it bare skin
const KNUCKLES = [.4, .69], KNUCKLE_WIDTH = .035;
const SPIKE_U = [.88, .95];             // skin turns to horn over this u range
const FINGER_UPPER = [.16, .145, .11], FINGER_UNDER = [.2, .18, .14], LEATHER = [.13, .1, .082], HORN = [.06, .05, .04];
const LEATHER_GRAIN = { scale: 90, amount: .25 };
const FINGER_ROUGH = { [KIND.scale]: .66, [KIND.knob]: .58, [KIND.leather]: .72, horn: .4 };

// Surface length of one unit of u at (u, v).
function lengthAlong(surface, u, v) {
  const u0 = Math.max(0, u - METRIC_STEP), u1 = Math.min(1, u + METRIC_STEP), a = surface.position(u0, v), b = surface.position(u1, v);
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / (u1 - u0);
}

function skinMaterial(maps, bumpScale) {
  return new THREE.MeshPhysicalMaterial({
    map: maps.color, bumpMap: maps.surface, bumpScale, roughnessMap: maps.surface, roughness: 1, metalness: 0,
    vertexColors: true, clearcoat: MATERIAL.clearcoat, clearcoatRoughness: MATERIAL.clearcoatRoughness,
  });
}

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
    const s = cell.seed, kind = s ? s.kind : KIND.scale, { inside, height, seam } = scaleShape(cell, kind === KIND.knob ? .6 : 0);
    let h = height;
    if (s) {
      if (s.shade === undefined) {
        const v = s.v - Math.floor(s.v);
        s.lu = lengthAlong(surface, s.u, v);
        s.up = facing(s.u, v);
        const blotch = 1 - ARM_LOOK.blotch.amount * smoothstep(ARM_LOOK.blotch.edges[0], ARM_LOOK.blotch.edges[1], mottle(s.point, ARM_LOOK.blotch.scale));
        s.shade = (1 - ARM_LOOK.jitter / 2 + ARM_LOOK.jitter * hash3(s.u * 997, v * 991, 13)) * blotch;
      }
      if (kind !== KIND.knob) h += ARM_LOOK.tilt * clamp((cell.u - s.u) * s.lu / cell.r, -1, 1) * inside;
    }
    const up = s ? s.up : .5, shade = s ? s.shade : 1;
    const radial = clamp(1 - cell.d1 / cell.r, 0, 1), rim = lerp(EDGE_SHADE, 1, smoothstep(0, .6, radial));
    for (let c = 0; c < 3; c++) {
      let base = lerp(ARM_UNDER[c], ARM_UPPER[c], up);
      if (kind === KIND.joint) base = lerp(base, JOINT[c], JOINT_BLEND);
      if (kind === KIND.knob) base = lerp(base, KNOB[c], ARM_LOOK.knobWear * radial);
      out[c] = lerp(base * shade * rim, SEAM[c], seam * SEAM_DARKNESS);
    }
    out[3] = clamp(h, 0, 1);
    out[4] = lerp(ARM_ROUGH[kind], .92, seam);
    return out;
  };
  return skinMaterial(makeScaleField({ width: ARM_MAP[0], height: ARM_MAP[1], position: surface.position, layout, paint, salt: 97, candidateGrid: ARM_CANDIDATES, wrap: true }), MATERIAL.bumpScale);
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
  const paint = (cell, out) => {
    const s = cell.seed, kind = s ? s.kind : KIND.leather, horn = smoothstep(SPIKE_U[0], SPIKE_U[1], cell.u);
    const scaled = smoothstep(SCALE_BAND - .08, SCALE_BAND + .08, band(cell.v));
    const { height, seam } = scaleShape(cell, kind === KIND.knob ? .5 : 0);
    const shade = s ? 1 - .15 + .3 * hash3(s.u * 733, (s.v - Math.floor(s.v)) * 739, 17) : 1;
    const grain = 1 + LEATHER_GRAIN.amount * fbm(cell.u * LEATHER_GRAIN.scale, cell.v * LEATHER_GRAIN.scale * .25, 3);
    const upperSide = Math.cos(cell.v * TAU) > 0 ? 1 : 0;
    for (let c = 0; c < 3; c++) {
      const scale = lerp(lerp(FINGER_UNDER[c], FINGER_UPPER[c], upperSide) * shade, SEAM[c], seam * SEAM_DARKNESS);
      out[c] = lerp(lerp(LEATHER[c] * grain, scale, scaled), HORN[c], horn);
    }
    out[3] = lerp(lerp(.5 + .3 * (grain - 1), height, scaled), .5, horn);
    out[4] = lerp(lerp(FINGER_ROUGH[KIND.leather], lerp(FINGER_ROUGH[kind === KIND.knob ? KIND.knob : KIND.scale], .92, seam), scaled), FINGER_ROUGH.horn, horn);
    return out;
  };
  return skinMaterial(makeScaleField({ width: FINGER_MAP[0], height: FINGER_MAP[1], position: surface.position, layout, paint, salt: 101, candidateGrid: FINGER_CANDIDATES, wrap: true }), MATERIAL.fingerBumpScale);
}
