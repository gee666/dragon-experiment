// The dragon's pose as a set of named channels, each an offset from the rest pose (0 = at rest). The idle motion
// and the actions add their targets into a fresh pose every frame; the smoother then follows those targets with a
// critically damped spring per channel, so no channel ever jumps, even when an action is cut short or restarted.
import { smoothDamp } from '../lib/math.js';

// Channel -> smoothing time (seconds). Heavy parts follow more slowly than light ones; 0 passes the target through.
export const CHANNELS = {
  chest: .18,                         // swelling of chest and belly (breath)
  bodyX: .3, bodyY: .12, bodyZ: .2,   // torso shift (world units), carried on into the neck
  frontLift: .16,                     // shoulders raised over the planted hind quarters (world units)
  neckX: .16, neckY: .14, neckZ: .14, // offset of the end of the neck (world units)
  neckTension: .12,                   // 0..1, neck muscles bunched
  headPitch: .09, headYaw: .11, headRoll: .1,
  headShakeRoll: .025, headShakeYaw: .025, neckTremor: .02,
  jaw: .07,
  wingRaise: .06, wingSweep: .09, wingTwist: .08, wingShrugL: .12, wingShrugR: .12,
  tailLift: .35, tailLash: .25,
  squint: .12, blink: 0,
};
const NAMES = Object.keys(CHANNELS);

export const createPose = () => Object.fromEntries(NAMES.map(n => [n, 0]));
export const clearPose = pose => { for (const n of NAMES) pose[n] = 0; };

// target: the pose the idle and actions ask for this frame; current: what the dragon shows.
export function createPoseSmoother() {
  const target = createPose(), current = createPose();
  const springs = Object.fromEntries(NAMES.map(n => [n, { value: 0, velocity: 0 }]));
  function update(dt) {
    for (const n of NAMES) current[n] = CHANNELS[n] ? smoothDamp(springs[n], target[n], CHANNELS[n], dt) : target[n];
  }
  return { target, current, update };
}
