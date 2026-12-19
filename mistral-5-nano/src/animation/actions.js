// The three triggered actions. A button or key only records the request; the animation loop starts it on its next
// frame, stamped with the loop's own animation time. (Start times taken from a separate clock drift away from the
// loop's time while the page loads or sits in a background tab, and the actions then never play.)
// A new action takes over from one still running: the old one hands over smoothly instead of being cut off.
import { smoothstep } from '../lib/math.js';
import { fireAction } from './fireAction.js';
import { flapAction } from './flapAction.js';
import { roarAction } from './roarAction.js';

const HANDOVER = .45;                 // seconds an interrupted action takes to fade out
const TAKE_OVER = { rise: .3, fall: .9 };   // how quickly an action takes the head and body from the idle motion

export function createActions(say) {
  const running = [];
  let requested = null;
  const request = action => () => { requested = action; say(action.message); };

  // Called once per frame, first thing, with the loop's animation time.
  function update(time) {
    if (requested) {
      for (const r of running) r.stop = Math.min(r.stop, time);
      running.push({ action: requested, start: time, stop: Infinity });
      requested = null;
    }
    for (let i = running.length - 1; i >= 0; i--) {
      const r = running[i];
      if (time - r.start > r.action.duration || time - r.stop > HANDOVER) running.splice(i, 1);
    }
  }

  // Adds the running actions into pose and cues. Returns how much of the head and body they claim (0..1).
  function apply(pose, cues, time) {
    let claim = 0;
    for (const r of running) {
      const t = time - r.start, weight = r.stop === Infinity ? 1 : 1 - smoothstep(r.stop, r.stop + HANDOVER, time);
      r.action.sample(pose, cues, t, weight, time);
      claim = Math.max(claim, weight * smoothstep(0, TAKE_OVER.rise, t) * (1 - smoothstep(r.action.duration - TAKE_OVER.fall, r.action.duration, t)));
    }
    return claim;
  }

  return { flap: request(flapAction), fire: request(fireAction), roar: request(roarAction), update, apply };
}
