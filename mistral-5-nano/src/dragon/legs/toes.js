// Toes and claws. A toe grows out of the end of the hand or foot, arches over its knuckle and lies on the rock
// with a pad under every joint; bony knuckles stand out on top. Its claw is thick at the root, flattened from
// side to side with a keel along the top, and hooks down until its tip bites into the rock.
// A dewclaw is a short toe hanging free, with its own claw.
import { TAU, V3, keyed, gauss, angleDiff, clamp } from '../../lib/math.js';
import { sweep, curvePts } from '../../lib/sweep.js';
import { pressOnGround, sweptSurface } from './limb.js';

const TOE_RINGS = 34, TOE_RADIAL = 28;
const STATIONS = [0, .22, .45, .7, 1];                  // control points along the toe (fraction of its length)
const ARCH = [0, .034, .008, 0, .026];                  // lift above lying flat at each station (knuckle arch, raised tip)
// Half width along the toe (fraction of the toe radius); the toe is a little flatter than wide, flatter still below.
const TOE_WIDTH = [[0, 1], [.2, 1.05], [.33, .94], [.47, .98], [.62, .88], [.78, .86], [.92, .74], [.97, .6], [1, .25]];
const TOE_DEPTH = .86, TOE_BELLY = .78;
const KNUCKLES = [.33, .63], KNUCKLE = { amount: .14, width: .07, spread: .7 };
const PADS = [.17, .5, .82], PAD = { amount: .16, width: .08, spread: 1.1 };

const CLAW_RINGS = 26, CLAW_RADIAL = 16;
// Claw: rise (radians above level where it leaves the toe), bend radius as a fraction of its length, most it may
// turn, how deep the tip bites into the rock, how far its root sinks into the toe (fraction of its thickness),
// width against height, keel on top and groove beneath (fraction of the height, angular width), taper, tip radius.
const CLAW = { rise: .32, bend: .8, maxTurn: 2, bite: .012, steps: 60, sink: .6, flat: .6, keel: [.18, .45], groove: [.12, .5], taper: .78, tip: .0015 };
// Claw colour (linear): pale, dusty root, near black along the body of the claw, a worn, lighter tip; the root and
// tip colours reach this far along the claw.
const CLAW_ROOT = [.03, .024, .018], CLAW_BODY = [.006, .005, .0045], CLAW_TIP = [.028, .025, .022];
const CLAW_ROOT_LENGTH = .2, CLAW_TIP_LENGTH = .25;
const PAD_SHADE = { amount: .25, spread: .6 };          // the underside of a toe is darker

// Hooked claw from `base`, leaving along `dir` (horizontal) tipped up by CLAW.rise, curling down until it bites
// into the rock (or has turned CLAW.maxTurn). thickness: height at the root. Without groundAt the claw hangs free
// and simply curls (the wing's thumb claw).
export function createClaw(parent, { base, dir, length, thickness }, material, groundAt) {
  const R = length * CLAW.bend, step = length / CLAW.steps, pts = [base.clone()], p = base.clone();
  let turn = 0;
  while (turn < CLAW.maxTurn) {
    const pitch = CLAW.rise - turn;
    p.addScaledVector(dir, Math.cos(pitch) * step).y += Math.sin(pitch) * step;
    pts.push(p.clone()); turn += step / R;
    if (groundAt && p.y < groundAt(p.x, p.z) - CLAW.bite) break;
  }
  const path = curvePts(pts, CLAW_RINGS - 1);
  return sweep(parent, {
    pts: path, radial: CLAW_RADIAL, material, up: V3(0, 1, 0),
    shape: (i, t, a) => {
      const h = thickness * Math.pow(1 - t, CLAW.taper) + CLAW.tip;
      const keel = 1 + CLAW.keel[0] * gauss(angleDiff(a, 0), 0, CLAW.keel[1]) - CLAW.groove[0] * gauss(angleDiff(a, Math.PI), 0, CLAW.groove[1]);
      return [Math.sin(a) * h * CLAW.flat, Math.cos(a) * h * keel];
    },
    tint: t => { const root = clamp(1 - t / CLAW_ROOT_LENGTH, 0, 1), tip = clamp((t - 1) / CLAW_TIP_LENGTH + 1, 0, 1);
      return [0, 1, 2].map(c => CLAW_BODY[c] + (CLAW_ROOT[c] - CLAW_BODY[c]) * root + (CLAW_TIP[c] - CLAW_BODY[c]) * tip); },
  });
}

// A toe lying on the rock from `base` (inside the end of the foot) along the horizontal `dir`, with its claw.
// When `free` it is a dewclaw: it follows `dir` (any direction) and never touches the rock.
export function createToe(parent, { base, dir, length, radius, claw, free = false }, materials, groundAt) {
  const depth = radius * TOE_DEPTH;
  const ctrl = STATIONS.map((s, k) => {
    const q = base.clone().addScaledVector(dir, s * length);
    if (k && !free) q.y = groundAt(q.x, q.z) + depth * TOE_BELLY * keyed(TOE_WIDTH, s) + ARCH[k];
    return q;
  });
  const pts = curvePts(ctrl, TOE_RINGS - 1);
  const up = free ? V3(0, 1, 0).addScaledVector(dir, -dir.y).normalize() : V3(0, 1, 0);
  const mesh = sweep(parent, {
    pts, radial: TOE_RADIAL, material: materials.toeSkin, up, uv: (t, a) => [t, a / TAU],
    shape: (i, t, a) => {
      const w = radius * keyed(TOE_WIDTH, t), c = Math.cos(a), top = gauss(angleDiff(a, 0), 0, KNUCKLE.spread), under = gauss(angleDiff(a, Math.PI), 0, PAD.spread);
      let r = 1;
      for (const k of KNUCKLES) r += KNUCKLE.amount * gauss(t, k, KNUCKLE.width) * top;
      for (const k of PADS) r += PAD.amount * gauss(t, k, PAD.width) * under;
      return [Math.sin(a) * w * r, c * w * TOE_DEPTH * (c < 0 ? TOE_BELLY : 1) * r];
    },
    tint: (t, a) => { const m = 1 - PAD_SHADE.amount * gauss(angleDiff(a, Math.PI), 0, PAD_SHADE.spread); return [m, m, m]; },
    warp: free ? null : (i, j, q) => pressOnGround(q, groundAt),
  });
  const end = pts[pts.length - 1], into = pts[pts.length - 1].clone().sub(pts[pts.length - 2]).normalize();
  const clawDir = V3(into.x, 0, into.z).normalize();
  const clawBase = end.clone().addScaledVector(into, -claw.thickness * CLAW.sink);
  createClaw(parent, { base: clawBase, dir: free ? into : clawDir, length: claw.length, thickness: claw.thickness }, materials.claw, free ? null : groundAt);
  return { mesh, length, surface: sweptSurface(mesh.geometry, TOE_RINGS, TOE_RADIAL) };
}
