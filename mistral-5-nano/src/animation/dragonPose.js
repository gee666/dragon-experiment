// Applies a pose (pose.js channels) to the dragon: moves the spine control points (torso, neck, tail), turns the
// wings, head and jaw, closes the eyelids, then rebuilds the body skin and everything that follows it.
import * as THREE from 'three';
import { keyed } from '../lib/math.js';
import { poseTail } from './tailPose.js';

// Rest pose of the parts that are turned rather than swept (radians).
const REST = { headPitch: .34, headYaw: .3, headRoll: 0, wingSweep: .03, wingRaise: -.06 };
const REST_HEAD = new THREE.Quaternion().setFromEuler(new THREE.Euler(REST.headPitch, REST.headYaw, REST.headRoll, 'YXZ'));
// How much of the torso shift each spine control point takes, by index: nothing behind the hips, full at the
// shoulders; the hind legs stay planted, so the hips take less than half of it. Front lift pivots about the hips.
const TORSO_SHARE = [[9, 0], [11, .15], [12, .45], [13, .8], [14, 1]];
const FRONT_LIFT_SHARE = [[11, 0], [12, .1], [13, .45], [14, .85], [15, 1]];
const NECK_BASE = 14;                 // last control point of the torso; the neck bends from here
const NECK_BEND_POWER = 1.5;          // the end of the neck moves most, the base least
// Neck tremor while it is tensed: world units at full tremor, and its two frequencies (Hz).
const TREMOR = { amount: .006, rates: [17, 23] };

export function poseDragon(d, pose, t, flickAt) {
  const { bodyCtrl, NC, ctrlNow } = d;
  const tremorX = TREMOR.amount * pose.neckTremor * Math.sin(t * TREMOR.rates[0] * 2 * Math.PI);
  const tremorY = TREMOR.amount * pose.neckTremor * Math.sin(t * TREMOR.rates[1] * 2 * Math.PI + 1.3);
  for (let k = 0; k < NC; k++) {
    const c = bodyCtrl[k], torso = keyed(TORSO_SHARE, k), lift = keyed(FRONT_LIFT_SHARE, k);
    const bend = k > NECK_BASE ? ((k - NECK_BASE) / (NC - 1 - NECK_BASE)) ** NECK_BEND_POWER : 0;
    ctrlNow[k].set(
      c[0] + torso * pose.bodyX + bend * (pose.neckX + tremorX),
      c[1] + torso * pose.bodyY + lift * pose.frontLift + bend * (pose.neckY + tremorY),
      c[2] + torso * pose.bodyZ + bend * pose.neckZ);
  }
  poseTail(ctrlNow, bodyCtrl, t, pose, flickAt);
  // Wings first: the body skin is welded around the wing roots as they are now, and flexes with them.
  for (const w of d.wingParts) {
    // Facing +z, the +x wing is the left one.
    const raise = REST.wingRaise + pose.wingRaise + (w.s > 0 ? pose.wingShrugL : pose.wingShrugR);
    w.wing.rotation.set(pose.wingTwist, w.s * (REST.wingSweep + pose.wingSweep), w.s * raise);
    d.flexWing(w.s, raise - REST.wingRaise);
  }
  // The head before the body: the end of the neck turns with it.
  d.head.rotation.set(REST.headPitch + pose.headPitch, REST.headYaw + pose.headYaw + pose.headShakeYaw, REST.headRoll + pose.headRoll + pose.headShakeRoll);
  d.aimHead(d.head.quaternion, REST_HEAD);
  const pts = d.bodyPath(pose.chest, pose.neckTension);
  d.body.userData.build(pts); d.updateSpikes(); d.updateTailTip();
  d.placeHead(pts[pts.length - 1]);
  d.jaw.rotation.x = Math.max(0, pose.jaw);
  d.updateHead();
  d.blinkEyes(Math.min(1, Math.max(pose.blink, pose.squint)));
  d.updateWingMembranes(t);
}
