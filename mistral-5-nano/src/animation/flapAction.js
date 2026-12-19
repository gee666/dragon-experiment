// Flap: a crouch and a gathering of the wings, then three heavy beats. Each upstroke lifts the wings high, swept
// back and feathered; each downstroke drives them out and down, faster than they rose, and the air it throws lifts
// the body on its legs and blows dust and grass out across the rock. The wings overshoot and settle at the end.
import { keyed, clamp } from '../lib/math.js';
import { compileTracks, addTracks } from './tracks.js';

const DURATION = 5;
const DOWNSTROKE_RAISE = [[0, 0], [.35, -.12], [.5, -.1], [.95, .52], [1.38, -.95], [1.98, .48], [2.4, -1], [3.02, .44], [3.44, -.85], [3.95, .12], [4.35, -.04], [4.8, 0]];
const FULL_GUST_SPEED = 2.2;                           // downstroke speed (rad/s) at which the wind it throws is full
const SPEED_STEP = .03;                                // seconds over which the wing speed is measured

const TRACKS = compileTracks({
  wingRaise: DOWNSTROKE_RAISE,
  wingSweep: [[0, 0], [.35, .14], [.95, .24], [1.38, -.16], [1.98, .24], [2.4, -.18], [3.02, .22], [3.44, -.14], [3.95, .05], [4.6, 0]],
  wingTwist: [[0, 0], [.35, -.05], [.95, -.16], [1.38, .13], [1.98, -.16], [2.4, .13], [3.02, -.15], [3.44, .1], [4.1, -.01], [4.6, 0]],
  bodyY:     [[0, 0], [.4, -.05], [.95, -.035], [1.48, .055], [1.98, -.03], [2.5, .06], [3.02, -.03], [3.55, .05], [4.05, -.02], [4.55, .005], [5, 0]],
  frontLift: [[0, 0], [.4, -.03], [.95, -.01], [1.48, .04], [1.98, -.01], [2.5, .045], [3.02, -.01], [3.55, .035], [4.1, -.01], [4.7, 0]],
  chest:     [[0, 0], [.4, .05], [1.48, .02], [2.5, .05], [3.55, .03], [4.4, -.01], [5, 0]],
  neckY:     [[0, 0], [.4, -.06], [1.0, -.03], [1.55, .05], [2.05, -.03], [2.6, .05], [3.1, -.03], [3.6, .04], [4.2, -.01], [5, 0]],
  neckZ:     [[0, 0], [.4, .05], [1.55, -.03], [2.6, -.03], [3.6, -.02], [4.4, 0]],
  headPitch: [[0, 0], [.4, .1], [1.0, .07], [1.55, -.1], [2.08, .06], [2.6, -.1], [3.12, .06], [3.62, -.08], [4.2, .03], [4.8, 0]],
  headYaw:   [[0, 0], [.5, -.08], [3.6, -.06], [4.6, 0]],
  tailLift:  [[0, 0], [.6, .05], [1.5, .1], [3.6, .09], [4.8, 0]],
  tailLash:  [[0, 0], [1, .25], [3.5, .25], [4.6, 0]],
  squint:    [[0, 0], [1.3, .2], [3.6, .2], [4.2, 0]],
});

function sample(pose, cues, t, weight) {
  addTracks(pose, TRACKS, t, weight);
  const downSpeed = (keyed(DOWNSTROKE_RAISE, t - SPEED_STEP) - keyed(DOWNSTROKE_RAISE, t)) / SPEED_STEP;
  const gust = clamp(downSpeed / FULL_GUST_SPEED, 0, 1) * weight;
  cues.gust = Math.max(cues.gust, gust);
}

export const flapAction = { duration: DURATION, message: 'Wings unfurling', sample };
