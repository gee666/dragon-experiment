// Tail motion. The length lying on the rock stays where it is; only the lifted end moves, swinging slowly about
// the point where it leaves the rock, like a resting cat's tail: two slow sways, a slow rise and fall, and now and
// then a flick of the tip (timed by the idle motion). Each control point follows the one before it with a delay,
// so the motion rolls out towards the tip instead of the whole end wagging stiffly. The actions lift and lash it.
const LIFT_ANCHOR = 4;                 // control point where the tail leaves the rock (the lifted end lies before it)
const SWAYS = [{ amount: .13, period: 9.3, phase: 0 }, { amount: .05, period: 5.3, phase: 1.3 }];   // radians
const RISE = { amount: .07, period: 7.7, phase: .6 };  // height change per unit of reach from the anchor
const LAG = .55;                       // seconds the motion takes from one control point to the next
const LASH = { amount: .2, speed: 6, rollOut: .6 };    // radians at full lash, angular speed, phase lag per point
const REACH_POWER = 1.4, FLICK_POWER = 3;

const TAU = 2 * Math.PI;
const wave = ({ amount, period, phase }, t) => amount * Math.sin(t / period * TAU + phase);

// ctrl: live control points (Vector3, at rest on entry); rest: bodyCtrl; pose: the smoothed pose channels;
// flickAt(time): strength of the tail-tip flick.
export function poseTail(ctrl, rest, t, pose, flickAt) {
  const [ax, , az] = rest[LIFT_ANCHOR];
  for (let k = 0; k < LIFT_ANCHOR; k++) {
    const steps = LIFT_ANCHOR - k, reach = steps / LIFT_ANCHOR, w = reach ** REACH_POWER, tau = t - steps * LAG;
    const yaw = w * SWAYS.reduce((sum, s) => sum + wave(s, tau), 0)
      + reach ** FLICK_POWER * flickAt(tau)
      + w * LASH.amount * pose.tailLash * Math.sin(t * LASH.speed - steps * LASH.rollOut);
    const dx = ctrl[k].x - ax, dz = ctrl[k].z - az, c = Math.cos(yaw), s = Math.sin(yaw), dist = Math.hypot(dx, dz);
    ctrl[k].x = ax + dx * c - dz * s;
    ctrl[k].z = az + dx * s + dz * c;
    ctrl[k].y += w * dist * (wave(RISE, tau) + pose.tailLift);
  }
}
