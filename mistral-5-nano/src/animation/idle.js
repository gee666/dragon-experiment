// Idle life: slow uneven breathing that lifts chest, neck and wings; the head watching the valley, turning to a new
// spot now and then and holding there, the neck following a beat behind; blinks (often as the head turns, sometimes
// twice); every so often a shift of weight, a flick of the tail tip or a resettling shrug of the wings. Events come
// at random intervals from a private random sequence, and slow noise keeps the rest from ever looping exactly.
import { seededRandom, randomBetween } from '../lib/random.js';
import { createNoise2D } from '../lib/noise.js';
import { smoothDamp, smoothstep, lerp } from '../lib/math.js';

const IDLE_SEED = 51277;

// Breathing: seconds per breath (varied by slow noise), share of it spent inhaling, and what one breath moves.
const BREATH = { period: 4.6, periodWander: .14, inhale: .42, chest: .032, neckY: .014, headPitch: -.018, wingRaise: .018, bodyY: .006, jaw: .006 };
const JAW_REST = .006;
// Gaze: hold times, ranges of head yaw and pitch (radians from rest), how fast head and neck follow, and how much
// of a turn the neck takes (as world offset per radian of turn).
const GAZE = { hold: [2.2, 6.5], glanceChance: .3, glanceHold: [.8, 1.6], yaw: [-.55, .4], pitch: [-.14, .16],
  headTime: .5, neckTime: 1.1, neckX: .3, neckZ: -.06, neckY: -.12, tilt: .45, blinkTurn: .25 };
const HEAD_DRIFT = { yaw: .03, pitch: .025, roll: .02, rate: .23 };   // slow noise on top of the gaze
// Blinks: interval, chance of a double blink, and the lid motion (close, hold shut, open, seconds).
const BLINK = { every: [2.5, 7], doubleChance: .2, doubleGap: .28, close: .07, hold: .04, open: .15 };
// Weight shifts: interval, torso offsets, and how slowly the body moves over.
const WEIGHT = { every: [5, 11], x: .03, z: .02, dip: .012, time: 1.4 };
// Tail flicks: interval, strength range, duration.
const FLICK = { every: [4, 10], amount: [.12, .26], length: 1.1 };
// Wing shrugs: interval, chance both wings move (else one), lift (radians) and duration.
const SHRUG = { every: [8, 18], bothChance: .5, lift: [.07, .13], length: 1.6 };

export function createIdle() {
  const next = seededRandom(IDLE_SEED), noise = createNoise2D(IDLE_SEED);
  let breathPhase = 0;
  const gaze = { yaw: 0, pitch: 0, until: 0 };
  const head = { yaw: { value: 0, velocity: 0 }, pitch: { value: 0, velocity: 0 } };
  const neck = { yaw: { value: 0, velocity: 0 }, pitch: { value: 0, velocity: 0 } };
  const weight = { x: 0, z: 0, dip: 0, until: randomBetween(next, WEIGHT.every), sx: { value: 0, velocity: 0 }, sz: { value: 0, velocity: 0 }, started: -10 };
  const blink = { next: randomBetween(next, BLINK.every), starts: [-10, -10] };
  const flicks = [{ start: -10, amount: 0 }, { start: -10, amount: 0 }];
  let nextFlick = randomBetween(next, FLICK.every);
  const shrug = { start: -10, left: 0, right: 0, next: randomBetween(next, SHRUG.every) };

  function startBlink(time) {
    blink.starts[0] = time;
    blink.starts[1] = next() < BLINK.doubleChance ? time + BLINK.doubleGap : -10;
    blink.next = time + randomBetween(next, BLINK.every);
  }
  const lid = (time, start) => {
    const t = time - start, { close, hold, open } = BLINK;
    if (t < 0 || t > close + hold + open) return 0;
    return t < close ? smoothstep(0, close, t) : t < close + hold ? 1 : 1 - smoothstep(close + hold, close + hold + open, t);
  };
  // Breath shape over one cycle (0..1): a fuller, quicker inhale and a long, slackening exhale.
  const breathShape = p => p < BREATH.inhale ? smoothstep(0, BREATH.inhale, p) : 1 - smoothstep(BREATH.inhale, 1, p);
  const event = (time, start, length) => { const t = (time - start) / length; return t < 0 || t > 1 ? 0 : t; };

  // Strength of the tail flick (0..1) at a given time: the tail reads it with a delay along its length.
  function flickAt(time) {
    let sum = 0;
    for (const f of flicks) {
      const p = event(time, f.start, FLICK.length);
      if (p > 0) sum += f.amount * Math.sin(p * Math.PI) ** 2;
    }
    return sum;
  }

  // Adds the idle motion into pose. freedom (0..1): how much of the head and body the actions leave to it.
  function apply(pose, time, dt, freedom) {
    breathPhase += dt / (BREATH.period * (1 + BREATH.periodWander * noise.noise(time * .05, 3.1)));
    const b = breathShape(breathPhase % 1), calm = .35 + .65 * freedom;
    pose.chest += calm * BREATH.chest * (b - .4);
    pose.neckY += calm * BREATH.neckY * b;
    pose.headPitch += calm * BREATH.headPitch * b;
    pose.wingRaise += calm * BREATH.wingRaise * b;
    pose.bodyY += calm * BREATH.bodyY * b;
    pose.jaw += freedom * (JAW_REST + BREATH.jaw * b);

    if (time > gaze.until) {
      const glance = next() < GAZE.glanceChance, yaw = randomBetween(next, GAZE.yaw);
      if (Math.abs(yaw - gaze.yaw) > GAZE.blinkTurn) startBlink(time + .05);
      gaze.yaw = glance ? lerp(gaze.yaw, yaw, .5) : yaw;
      gaze.pitch = randomBetween(next, GAZE.pitch);
      gaze.until = time + randomBetween(next, glance ? GAZE.glanceHold : GAZE.hold);
    }
    smoothDamp(head.yaw, gaze.yaw, GAZE.headTime, dt); smoothDamp(head.pitch, gaze.pitch, GAZE.headTime, dt);
    smoothDamp(neck.yaw, gaze.yaw, GAZE.neckTime, dt); smoothDamp(neck.pitch, gaze.pitch, GAZE.neckTime, dt);
    const drift = k => noise.noise(time * HEAD_DRIFT.rate, k * 7.3);
    pose.headYaw += freedom * (head.yaw.value + HEAD_DRIFT.yaw * drift(1));
    pose.headPitch += freedom * (head.pitch.value + HEAD_DRIFT.pitch * drift(2));
    pose.headRoll += freedom * (GAZE.tilt * (neck.yaw.value - head.yaw.value) + HEAD_DRIFT.roll * drift(3));
    pose.neckX += freedom * GAZE.neckX * neck.yaw.value;
    pose.neckZ += freedom * GAZE.neckZ * Math.abs(neck.yaw.value);
    pose.neckY += freedom * GAZE.neckY * neck.pitch.value;

    if (time > weight.until) {
      weight.x = (next() * 2 - 1) * WEIGHT.x; weight.z = (next() * 2 - 1) * WEIGHT.z;
      weight.started = time; weight.until = time + randomBetween(next, WEIGHT.every);
    }
    smoothDamp(weight.sx, weight.x, WEIGHT.time, dt); smoothDamp(weight.sz, weight.z, WEIGHT.time, dt);
    const settling = event(time, weight.started, WEIGHT.time * 2);
    pose.bodyX += weight.sx.value;
    pose.bodyZ += weight.sz.value;
    pose.bodyY -= WEIGHT.dip * Math.sin(settling * Math.PI);

    if (time > blink.next) startBlink(time);
    pose.blink = Math.max(pose.blink, lid(time, blink.starts[0]), lid(time, blink.starts[1]));

    if (time > nextFlick) {
      flicks.unshift(flicks.pop());
      flicks[0].start = time; flicks[0].amount = randomBetween(next, FLICK.amount);
      nextFlick = time + randomBetween(next, FLICK.every);
    }

    if (time > shrug.next) {
      const both = next() < SHRUG.bothChance, left = next() < .5, lift = randomBetween(next, SHRUG.lift);
      shrug.start = time; shrug.left = both || left ? lift : 0; shrug.right = both || !left ? lift * (both ? .8 : 1) : 0;
      shrug.next = time + randomBetween(next, SHRUG.every);
    }
    const s = event(time, shrug.start, SHRUG.length);
    // Up, a small dip past rest as the wing drops back, then still.
    const shrugCurve = s <= 0 ? 0 : s < .35 ? Math.sin(s / .35 * Math.PI / 2) : Math.cos((s - .35) / .65 * Math.PI * 1.5) * (1 - s) / .65;
    pose.wingShrugL += shrug.left * shrugCurve * freedom;
    pose.wingShrugR += shrug.right * shrugCurve * freedom;
  }

  return { apply, flickAt };
}
