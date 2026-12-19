// Wing skeleton: the arm (a muscular upper arm, a bony elbow, a slim forearm ending in a knobbly wrist), four long
// fingers that taper to a point with knuckles along them and skin flanges running out into the membrane, and a
// short thumb with a big hooked claw. Built in the wing's own coordinates on the +x side (the left wing is the
// same group mirrored). Skins are assigned afterwards (see index.js), once the surfaces they are painted for exist.
import * as THREE from 'three';
import { TAU, V3, keyed, gauss, clamp, fbm, lerp, smoothstep } from '../../lib/math.js';
import { sweep, frames, curvePts } from '../../lib/sweep.js';
import { sweptSurface } from '../legs/limb.js';
import { createClaw } from '../legs/toes.js';

export const ROOT = V3(0, 0, 0), ELBOW = V3(.95, .32, -.78), WRIST = V3(1.55, 1.9, -.3);
// Fingers from the wrist: the middle and tip of each, and its thickness as a fraction of FINGER.radius.
const FINGERS = [
  { ctrl: [[2.5, 2.75, -.45], [3.6, 3.3, -.75]], scale: 1 },
  { ctrl: [[2.7, 1.95, -.8], [4.0, 1.7, -1.25]], scale: .9 },
  { ctrl: [[2.4, 1.0, -1.05], [3.3, .2, -1.7]], scale: .8 },
  { ctrl: [[1.95, .45, -1.2], [2.3, -.6, -1.9]], scale: .72 },
];
// The wing's upper surface faces this way (back, in the raised pose): from the first finger tip round to the last.
const UPPER = new THREE.Vector3().crossVectors(V3(...FINGERS[0].ctrl[1]).sub(WRIST), V3(...FINGERS[3].ctrl[1]).sub(WRIST)).normalize();
// Into the angle between upper arm and forearm (where the front membrane is), and out over the elbow point.
const INNER = ROOT.clone().add(WRIST).multiplyScalar(.5).sub(ELBOW).normalize();
const OUTER = INNER.clone().negate();

// Arm: the bone line runs on past the wrist joint by WRIST_CLUB, so the wrist closes over the finger roots.
const ARM_PATH = [V3(-.2, -.08, .05), ROOT, V3(.5, .1, -.48), ELBOW, V3(1.3, 1.05, -.62), WRIST];
const ARM = { rings: 120, radial: 40, wristClub: .12, noise: .02 };
// Half thickness across (width) and along the up hint (depth), keyed by arc length from the start (wing units):
// the arm starts as a thin point inside the shoulder (clear of the spine and its blades), then a thick muscular root, upper arm, the elbow at 1.52, slim
// forearm, the wrist club from 3.2 to the end.
const ARM_WIDTH = [[0, .02], [.13, .1], [.26, .19], [.59, .15], [.95, .115], [1.3, .092], [1.52, .098], [1.7, .078], [2.1, .068], [2.7, .06], [3.05, .064], [3.24, .08], [3.33, .088], [3.39, .07], [3.42, .03]];
const ARM_DEPTH = [[0, .02], [.13, .1], [.26, .2], [.59, .155], [.95, .12], [1.3, .095], [1.52, .102], [1.7, .08], [2.1, .07], [2.7, .062], [3.05, .066], [3.24, .082], [3.33, .09], [3.39, .072], [3.42, .03]];
// Bulges: arc position and length, direction, angular sharpness (cosine power), amount (fraction of the radius).
const ARM_BUMPS = [
  { s: .8, len: .35, dir: UPPER, sharp: 1.5, amount: .16 },                          // upper arm muscles
  { s: .9, len: .3, dir: UPPER.clone().negate(), sharp: 1.5, amount: .1 },
  { s: .95, len: .3, dir: INNER, sharp: 2, amount: .12 },
  { s: 1.53, len: .09, dir: OUTER, sharp: 3, amount: .22 },                          // the elbow point
  { s: 1.5, len: .06, dir: UPPER, sharp: 4, amount: .16 },
  { s: 1.5, len: .06, dir: UPPER.clone().negate(), sharp: 4, amount: .14 },
  { s: 1.95, len: .25, dir: INNER, sharp: 3, amount: .12 },                          // forearm, then two tendons
  { s: 2.45, len: .45, dir: UPPER, sharp: 24, amount: .09 },
  { s: 2.45, len: .45, dir: UPPER.clone().add(INNER).normalize(), sharp: 24, amount: .07 },
  { s: 3.27, len: .045, dir: UPPER, sharp: 8, amount: .3 },                          // wrist knobs
  { s: 3.3, len: .045, dir: UPPER.clone().negate(), sharp: 8, amount: .22 },
  { s: 3.25, len: .05, dir: INNER, sharp: 8, amount: .32 },
  { s: 3.31, len: .045, dir: OUTER, sharp: 8, amount: .26 },
  { s: 3.37, len: .035, dir: UPPER.clone().add(INNER).normalize(), sharp: 10, amount: .24 },
  { s: 3.36, len: .035, dir: OUTER.clone().sub(UPPER).normalize(), sharp: 10, amount: .2 },
];
const ARM_SHADE = { base: .92, bulge: .45, min: .8, max: 1.08 };   // vertex shade: bulges lighter, the rest a little darker
// The body skin is welded around this stub at the arm root (see bodyJoints.js): arc length from the start of the
// arm where it starts (`root`, at the shoulder joint, so the weld stays clear of the spine) and ends, radii as a
// fraction of the arm's there, and the width of the blend into the body.
const SHOULDER_STUB = { root: .22, length: .5, inset: .8, blend: .3 };

// Fingers: base radius, how far the bone runs on past the membrane as a bare spike, sweep resolution.
const FINGER = { radius: .062, spike: .16, rings: 90, radial: 28 };
// Radius along the bone (fraction of the base radius, t over the whole bone including the spike); knuckles swell it.
const FINGER_PROFILE = [[0, 1.25], [.05, 1.02], [.12, .76], [.25, .6], [.38, .54], [.5, .5], [.62, .44], [.75, .36], [.86, .26], [.93, .15], [1, .015]];
const KNUCKLES = [{ t: .4, amount: .55, width: .02 }, { t: .69, amount: .5, width: .018 }];
// Cross-section: flatter across the membrane, and drawn out into a thin flange where the membrane joins it.
const FINGER_FLAT = .8, FLANGE = { amount: .6, power: 8, fadeIn: [.02, .1], fadeOut: .12 };
const FINGER_SHADE = { knuckle: .12, under: .1 };

// Thumb: a short stout digit leaving the front of the wrist, and its claw.
const THUMB = { dir: V3(.15, .45, 1).normalize(), start: .03, length: .26, radius: .056, rings: 24, radial: 24 };
const THUMB_PROFILE = [[0, 1], [.45, .82], [.6, .9], [.75, .84], [1, .74]];
const THUMB_CLAW = { length: .27, thickness: .062, sink: .6 };
// Thumb and wrist share the arm skin: the thumb takes this stretch of it (u along the arm).
const THUMB_SKIN_U = [.86, .95];

const arcLengths = pts => { const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + pts[i].distanceTo(pts[i - 1])); return s; };

// Angle (around the section, 0 on U, a quarter turn on S) a direction points to, seen along the tangent.
function sectionAngle(dir, T, S, U) {
  const d = dir.clone().addScaledVector(T, -dir.dot(T));
  return Math.atan2(d.dot(S), d.dot(U));
}

function createArm(wing) {
  const ctrl = [...ARM_PATH, WRIST.clone().add(WRIST.clone().sub(ARM_PATH[4]).normalize().multiplyScalar(ARM.wristClub))];
  const pts = curvePts(ctrl, ARM.rings - 1), F = frames(pts, V3(0, 1, 0)), arc = arcLengths(pts), length = arc[arc.length - 1];
  const width = ARM_WIDTH.map(([s, v]) => [s / length, v]), depth = ARM_DEPTH.map(([s, v]) => [s / length, v]);
  const bumpAngle = pts.map((p, i) => ARM_BUMPS.map(b => sectionAngle(b.dir, F.T[i], F.S[i], F.U[i])));
  const shade = new Float32Array(ARM.rings * (ARM.radial + 1));
  const mesh = sweep(wing, {
    pts, radial: ARM.radial, orient: () => F, uv: (t, a) => [t, a / TAU],
    shape: (i, t, a) => {
      let bulge = 0;
      ARM_BUMPS.forEach((b, k) => {
        const g = gauss(arc[i], b.s, b.len);
        if (g > 1e-3) bulge += b.amount * g * Math.pow(Math.max(0, Math.cos(a - bumpAngle[i][k])), b.sharp);
      });
      const r = 1 + bulge + ARM.noise * fbm(Math.cos(a) * 2, Math.sin(a) * 2, t * 14);
      shade[i * (ARM.radial + 1) + Math.round(a / TAU * ARM.radial)] = clamp(ARM_SHADE.base + ARM_SHADE.bulge * bulge, ARM_SHADE.min, ARM_SHADE.max);
      return [Math.sin(a) * keyed(width, t) * r, Math.cos(a) * keyed(depth, t) * r];
    },
    tint: (t, a, i) => { const m = shade[i * (ARM.radial + 1) + Math.round(a / TAU * ARM.radial)]; return [m, m, m]; },
  });
  const surface = sweptSurface(mesh.geometry, ARM.rings, ARM.radial);
  const stubRing = arc.findIndex(s => s >= SHOULDER_STUB.length), rootRing = arc.findIndex(s => s >= SHOULDER_STUB.root);
  const stubRadius = t => Math.min(keyed(width, t), keyed(depth, t)) * SHOULDER_STUB.inset;
  const stub = { a: pts[rootRing].clone(), b: pts[stubRing].clone(), ra: stubRadius(rootRing / (ARM.rings - 1)), rb: stubRadius(stubRing / (ARM.rings - 1)), blend: SHOULDER_STUB.blend };
  return { mesh, surface, length, stub, line: pts };
}

// A finger bone along `edge` (the membrane's edge, wrist to tip), running on as a bare spike past the tip.
function createFinger(wing, edge, scale) {
  const n = edge.length - 1, dir = edge[n].clone().sub(edge[n - 1]).normalize();
  const membraneLength = arcLengths(edge)[n], total = membraneLength + FINGER.spike;
  const pts = curvePts([...edge.filter((p, k) => k % 4 === 0 || k === n), edge[n].clone().addScaledVector(dir, FINGER.spike)], FINGER.rings - 1);
  const tipT = membraneLength / total, radius = FINGER.radius * scale;
  const swell = t => 1 + KNUCKLES.reduce((sum, k) => sum + k.amount * gauss(t, k.t, k.width), 0);
  const flange = t => smoothstep(FLANGE.fadeIn[0], FLANGE.fadeIn[1], t) * (1 - smoothstep(tipT - FLANGE.fadeOut, tipT, t));
  const mesh = sweep(wing, {
    pts, radial: FINGER.radial, up: UPPER, uv: (t, a) => [t, a / TAU],
    shape: (i, t, a) => {
      const r = radius * keyed(FINGER_PROFILE, t) * swell(t), side = Math.abs(Math.sin(a));
      return [Math.sin(a) * r * (1 + FLANGE.amount * flange(t) * Math.pow(side, FLANGE.power)), Math.cos(a) * r * FINGER_FLAT];
    },
    tint: (t, a) => { const m = 1 + FINGER_SHADE.knuckle * (swell(t) - 1) / KNUCKLES[0].amount - FINGER_SHADE.under * Math.max(0, -Math.cos(a)); return [m, m, m]; },
  });
  return { mesh, surface: sweptSurface(mesh.geometry, FINGER.rings, FINGER.radial) };
}

function createThumb(wing, clawMaterial) {
  const base = WRIST.clone().addScaledVector(THUMB.dir, THUMB.start), end = base.clone().addScaledVector(THUMB.dir, THUMB.length);
  const pts = curvePts([base, base.clone().lerp(end, .5), end], THUMB.rings - 1);
  const mesh = sweep(wing, {
    pts, radial: THUMB.radial, up: UPPER, uv: (t, a) => [lerp(THUMB_SKIN_U[0], THUMB_SKIN_U[1], t), a / TAU],
    shape: (i, t, a) => { const r = THUMB.radius * keyed(THUMB_PROFILE, t); return [Math.sin(a) * r, Math.cos(a) * r]; },
  });
  const flat = V3(THUMB.dir.x, 0, THUMB.dir.z).normalize();
  createClaw(wing, { base: end.clone().addScaledVector(THUMB.dir, -THUMB_CLAW.thickness * THUMB_CLAW.sink), dir: flat, length: THUMB_CLAW.length, thickness: THUMB_CLAW.thickness }, clawMaterial, null);
  return mesh;
}

// rows: points per membrane edge. Returns the meshes (arm and thumb share one skin, the fingers another), the
// surfaces the skins are painted for, the membrane edges along the fingers, and the shoulder stub.
export function createSkeleton(wing, rows, clawMaterial) {
  const arm = createArm(wing);
  const fingerEdges = FINGERS.map(f => curvePts([WRIST, V3(...f.ctrl[0]), V3(...f.ctrl[1])], rows));
  const fingers = fingerEdges.map((edge, k) => createFinger(wing, edge, FINGERS[k].scale));
  const thumb = createThumb(wing, clawMaterial);
  return { arm, fingers, thumb, fingerEdges, stub: arm.stub, upper: UPPER };
}
