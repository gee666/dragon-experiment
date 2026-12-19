// Tail motion. The length lying on the rock stays where it is; only the lifted end moves, swinging slowly about
// the point where it leaves the rock, like a resting cat's tail: two slow sways, a slow rise and fall, and now and
// then a lazy twitch of the tip. Each control point follows the one before it with a delay, so the motion rolls
// out towards the tip instead of the whole end wagging stiffly. The roar lashes it; fire and flapping lift it.
const LIFT_ANCHOR = 4;                 // control point where the tail leaves the rock (the lifted end lies before it)
const SWAYS = [{ amount: .13, period: 9.3, phase: 0 }, { amount: .05, period: 5.3, phase: 1.3 }];   // radians
const RISE = { amount: .07, period: 7.7, phase: .6 };  // height change per unit of reach from the anchor
const LAG = .55;                       // seconds the motion takes from one control point to the next
const FLICK = { every: 6.8, length: 1.1, amount: .2 };
const ROAR = { rise: .22, lash: .18, speed: 6 };
const FIRE_RISE = .1, FLAP_RISE = .08;
const REACH_POWER = 1.4, FLICK_POWER = 3;

const TAU = 2 * Math.PI;
const wave = ({ amount, period, phase }, t) => amount * Math.sin(t / period * TAU + phase);
function flick(t) {
  const p = ((t % FLICK.every) + FLICK.every) % FLICK.every;
  return p < FLICK.length ? Math.sin(p / FLICK.length * Math.PI) ** 2 : 0;
}

// ctrl: live control points (Vector3, at rest on entry); rest: bodyCtrl; phase: from actionPhase.
export function poseTail(ctrl, rest, t, { roarT, rear, lunge, env }) {
  const [ax, , az] = rest[LIFT_ANCHOR];
  for (let k = 0; k < LIFT_ANCHOR; k++) {
    const steps = LIFT_ANCHOR - k, reach = steps / LIFT_ANCHOR, w = reach ** REACH_POWER, tau = t - steps * LAG;
    const yaw = w * SWAYS.reduce((sum, s) => sum + wave(s, tau), 0)
      + reach ** FLICK_POWER * FLICK.amount * flick(tau)
      + w * ROAR.lash * rear * Math.sin(roarT * ROAR.speed - steps * .6);
    const dx = ctrl[k].x - ax, dz = ctrl[k].z - az, c = Math.cos(yaw), s = Math.sin(yaw), dist = Math.hypot(dx, dz);
    ctrl[k].x = ax + dx * c - dz * s;
    ctrl[k].z = az + dx * s + dz * c;
    ctrl[k].y += w * dist * (wave(RISE, tau) + ROAR.rise * rear + FIRE_RISE * lunge + FLAP_RISE * env);
  }
}
