// Breathe fire: the dragon rears back and draws a long breath (chest swelling, head pulled up and back, a glow
// building in the throat), snaps the head forward and down and lets go a roaring jet of flame while slowly sweeping
// it across the valley and emptying its chest, then closes the jaw on a last curl of smoke and settles.
import { compileTracks, addTracks, pulse } from './tracks.js';

const DURATION = 5;
const FLAME = { start: 1.04, rise: .1, end: 3.55, fall: .3 };          // flame emission (cue 0..1)
const THROAT_GLOW = { start: .25, rise: .6, end: 1.12, fall: .1 };      // embers stirring in the throat while it inhales
const AFTER_SMOKE = { start: 3.3, rise: .2, end: 4.9, fall: 1 };        // smoke rolling out of the mouth afterwards
// Slow sweep of the head while the flame pours out (radians, cycles per second).
const SWEEP = { yaw: .13, pitch: .04, rate: .32 };
const RECOIL_SHAKE = { amount: .018, rate: 9 };                         // the head trembles against the jet

const TRACKS = compileTracks({
  chest:     [[0, 0], [.3, -.01], [.95, .14], [1.1, .13], [1.8, .07], [3.4, -.035], [4.2, .005], [5, 0]],
  neckY:     [[0, 0], [.3, -.04], [.95, .16], [1.16, -.1], [3.4, -.07], [4.1, .03], [4.7, -.005], [5, 0]],
  neckZ:     [[0, 0], [.3, .04], [.95, -.24], [1.16, .3], [1.4, .26], [3.4, .25], [4.1, -.04], [4.7, .01], [5, 0]],
  neckX:     [[0, 0], [.95, .06], [1.16, -.26], [3.4, -.24], [4.3, .02], [5, 0]],
  frontLift: [[0, 0], [.3, -.015], [.95, .045], [1.16, -.03], [3.4, -.02], [4.2, .005], [5, 0]],
  bodyZ:     [[0, 0], [.95, -.04], [1.16, .035], [1.45, -.01], [3.4, -.015], [4.2, 0], [5, 0]],
  headPitch: [[0, 0], [.3, .07], [.95, -.44], [1.1, -.06], [1.25, -.13], [3.4, -.11], [3.95, .07], [4.45, -.02], [5, 0]],
  headYaw:   [[0, 0], [.95, .05], [1.18, -.72], [3.4, -.68], [4.35, .03], [5, 0]],
  headRoll:  [[0, 0], [.95, .04], [1.2, -.03], [3.4, -.02], [4.3, 0]],
  jaw:       [[0, 0], [.55, .02], [.92, .1], [1.0, .07], [1.12, .5], [3.4, .52], [3.8, .06], [4.1, 0]],
  wingRaise: [[0, 0], [.95, .12], [1.18, -.05], [1.5, -.02], [3.4, -.02], [4.2, .01], [5, 0]],
  wingSweep: [[0, 0], [.95, .1], [1.2, -.07], [3.4, -.04], [4.3, 0]],
  tailLift:  [[0, 0], [.95, .07], [1.3, .1], [3.4, .08], [4.6, 0]],
  squint:    [[0, 0], [1.05, .05], [1.2, .38], [3.4, .35], [3.9, 0]],
});

function sample(pose, cues, t, weight, time) {
  addTracks(pose, TRACKS, t, weight);
  const flame = pulse(t, FLAME.start, FLAME.rise, FLAME.end, FLAME.fall);
  const sweep = Math.sin((t - FLAME.start) * SWEEP.rate * 2 * Math.PI) * flame * weight;
  pose.headYaw += SWEEP.yaw * sweep;
  pose.neckX += SWEEP.yaw * .5 * sweep;
  pose.headPitch += SWEEP.pitch * Math.sin((t - FLAME.start) * SWEEP.rate * 3 * Math.PI) * flame * weight;
  pose.headShakeRoll += RECOIL_SHAKE.amount * Math.sin(time * RECOIL_SHAKE.rate * 2 * Math.PI) * flame * weight;
  cues.fire = Math.max(cues.fire, flame * weight);
  cues.throatGlow = Math.max(cues.throatGlow, pulse(t, THROAT_GLOW.start, THROAT_GLOW.rise, THROAT_GLOW.end, THROAT_GLOW.fall) * weight);
  cues.mouthSmoke = Math.max(cues.mouthSmoke, pulse(t, AFTER_SMOKE.start, AFTER_SMOKE.rise, AFTER_SMOKE.end, AFTER_SMOKE.fall) * weight);
}

export const fireAction = { duration: DURATION, message: 'Ember breath', sample };
