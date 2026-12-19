// Roar: the dragon drops its head and fills its chest, then rears, throws the head back and opens the jaw wide on
// teeth, tongue and throat. Neck muscles bunch and tremble, the head shakes with the force of it, the wings spread
// half open and forward in threat and the tail lashes. Then the head comes down past rest and settles.
import { compileTracks, addTracks, pulse } from './tracks.js';

const DURATION = 4;
const SHAKE = { start: 1.0, rise: .2, end: 2.5, fall: .45, roll: .11, yaw: .06, rollRate: 5.3, yawRate: 3.7 };
const TREMOR = { amount: 1, start: .85, rise: .15, end: 2.5, fall: .3 };

const TRACKS = compileTracks({
  headPitch:   [[0, 0], [.42, .22], [.55, .17], [.88, -.62], [1.2, -.7], [2.4, -.6], [2.95, .14], [3.35, -.04], [4, 0]],
  headYaw:     [[0, 0], [.42, -.04], [.88, .16], [2.4, .12], [3.3, -.01], [4, 0]],
  neckY:       [[0, 0], [.42, -.11], [.88, .3], [2.4, .28], [3.0, -.05], [3.5, .01], [4, 0]],
  neckZ:       [[0, 0], [.42, .12], [.88, -.12], [2.4, -.1], [3.0, .06], [3.6, 0]],
  neckX:       [[0, 0], [.88, .06], [2.4, .05], [3.3, 0]],
  frontLift:   [[0, 0], [.42, -.04], [.88, .08], [2.4, .07], [3.1, -.012], [3.7, 0]],
  bodyZ:       [[0, 0], [.42, .03], [.88, -.04], [2.4, -.03], [3.2, 0]],
  chest:       [[0, 0], [.42, .1], [.88, .08], [2.4, -.045], [3.2, .005], [4, 0]],
  jaw:         [[0, 0], [.5, .01], [.9, .8], [2.3, .78], [2.7, .12], [3.0, 0]],
  wingRaise:   [[0, 0], [.42, .07], [.95, -.3], [2.4, -.28], [3.3, .04], [3.8, 0]],
  wingSweep:   [[0, 0], [.42, .06], [.95, -.3], [2.4, -.28], [3.4, .01], [4, 0]],
  wingTwist:   [[0, 0], [.95, .1], [2.4, .1], [3.4, 0]],
  tailLash:    [[0, 0], [.55, 0], [.9, 1], [2.4, .8], [3.7, 0]],
  tailLift:    [[0, 0], [.9, .2], [2.4, .17], [3.7, 0]],
  neckTension: [[0, 0], [.7, 0], [.9, 1], [2.4, 1], [2.9, 0]],
  squint:      [[0, 0], [.85, .32], [2.4, .32], [2.8, 0]],
});

function sample(pose, _cues, t, weight, time) {
  addTracks(pose, TRACKS, t, weight);
  const shake = pulse(t, SHAKE.start, SHAKE.rise, SHAKE.end, SHAKE.fall) * weight;
  pose.headShakeRoll += SHAKE.roll * Math.sin(time * SHAKE.rollRate * 2 * Math.PI) * shake;
  pose.headShakeYaw += SHAKE.yaw * Math.sin(time * SHAKE.yawRate * 2 * Math.PI + 1.1) * shake;
  pose.neckTremor += TREMOR.amount * pulse(t, TREMOR.start, TREMOR.rise, TREMOR.end, TREMOR.fall) * weight;
}

export const roarAction = { duration: DURATION, message: 'A low, rolling roar', sample };
