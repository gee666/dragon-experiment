// Legs: two fore and two hind legs, each one sculpted surface from inside the body down to the knuckles (limb.js),
// with splayed toes, claws and a dewclaw (toes.js), standing on the rock under them with a contact shadow
// (contactShadow.js). Every leg is built on the
// +x side and mirrored for the left; the skin is painted once per kind of leg.
import * as THREE from 'three';
import { V3, keyed } from '../../lib/math.js';
import { createLimb } from './limb.js';
import { createToe } from './toes.js';
import { createGroundProbe } from './ground.js';
import { createBodyClearance } from './bodyClearance.js';
import { createContactShadow } from './contactShadow.js';
import { FORE_LEG } from './foreLeg.js';
import { HIND_LEG } from './hindLeg.js';
import { createLegSkin } from '../../materials/legSkin.js';
import { createToeSkin, createClawMaterial } from '../../materials/toeSkin.js';

const GROUND_DESIGN_HEIGHT = -.14;                  // rock height (dragon coordinates) the leg data was laid out for
const FOOT_AREA = { min: [-1.7, -2.4], max: [1.7, 1.7] };   // where the ground is probed
const TOE_SETBACK = .07;                            // toe roots start this far inside the end of the foot
const DEWCLAW_DEPTH = .3;                           // dewclaw root sunk this fraction of the way to the bone line
const REFERENCE_TOE = 2;                            // toe of the right fore foot the toe skin is painted on
// The body skin is welded around a stub inside each leg root (see bodyJoints.js): from the root to t, radii as a
// fraction of the leg's, and how far the weld spreads over the body.
const STUB = { t: .15, inset: .92, blend: .34 };

// bodyParts: the body at rest (createBody), to tell where the legs leave it. Returns the stubs of all four legs,
// for the body to weld around.
export function createLegs(dragon, bodyParts) {
  const ground = createGroundProbe(dragon, FOOT_AREA);
  const bodyClearance = createBodyClearance(bodyParts);
  const materials = { toeSkin: undefined, claw: createClawMaterial() };
  const toes = [], stubs = [];
  for (const spec of [FORE_LEG, HIND_LEG]) {
    let skin;
    for (const s of [1, -1]) {
      const group = new THREE.Group(); group.scale.x = s; dragon.add(group);
      const groundAt = (x, z) => ground(s * x, z);
      const path = spec.path.map((p, k) => V3(p[0], p[1] + spec.plant[k] * (groundAt(p[0], p[2]) - GROUND_DESIGN_HEIGHT), p[2]));
      const limb = createLimb(group, { ...spec, path }, skin, groundAt);
      if (!skin) { skin = createLegSkin(limb, spec, bodyClearance); limb.mesh.material = skin; }
      toes.push(...createFoot(group, spec, limb, materials, groundAt));
      createContactShadow(group, groundAt);
      stubs.push(stubOf(spec, limb, s));
    }
  }
  const reference = toes[REFERENCE_TOE];
  materials.toeSkin = createToeSkin(reference.surface, reference.length);
  for (const toe of toes) toe.mesh.material = materials.toeSkin;
  return stubs;
}

// Toes fanned out from the end of the foot, and the dewclaw.
function createFoot(group, spec, limb, materials, groundAt) {
  const { pts, frames } = limb, end = pts[pts.length - 1], T = frames.T[pts.length - 1];
  const forward = V3(T.x, 0, T.z).normalize(), across = V3(forward.z, 0, -forward.x);
  const toes = spec.toes.map(toe => {
    const base = end.clone().addScaledVector(across, toe.across).addScaledVector(forward, -toe.back - TOE_SETBACK);
    const dir = forward.clone().multiplyScalar(Math.cos(toe.heading)).addScaledVector(across, Math.sin(toe.heading));
    return createToe(group, { base, dir, length: toe.length, radius: toe.radius, claw: { length: toe.claw[0], thickness: toe.claw[1] } }, materials, groundAt);
  });
  const d = spec.dewclaw, root = V3(...limb.restPoint(d.at)), bone = pts[Math.round(d.at[0] * (pts.length - 1))];
  const base = root.lerp(bone, DEWCLAW_DEPTH);
  toes.push(createToe(group, { base, dir: V3(...d.dir).normalize(), length: d.length, radius: d.radius, claw: { length: d.claw[0], thickness: d.claw[1] }, free: true }, materials, groundAt));
  return toes;
}

function stubOf(spec, limb, s) {
  const { pts } = limb, b = pts[Math.round(STUB.t * (pts.length - 1))], a = pts[0];
  const radius = t => Math.min(keyed(spec.side, t), keyed(spec.fore, t)) * STUB.inset;
  return { a: V3(s * a.x, a.y, a.z), b: V3(s * b.x, b.y, b.z), ra: radius(0), rb: radius(STUB.t), blend: STUB.blend };
}
