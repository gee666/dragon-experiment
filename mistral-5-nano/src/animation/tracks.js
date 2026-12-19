// Keyframe tracks for the actions: channel -> [[time, value], ...], interpolated smoothly through the keys
// (lib/math.js keyed), so moves ease in and out and flow into each other instead of stopping at every key.
import { keyed, smoothstep } from '../lib/math.js';

// Pre-splits a { channel: keys } table so sampling it every frame allocates nothing.
export const compileTracks = table => Object.entries(table);

// Adds every track at time t, times weight, into pose.
export function addTracks(pose, tracks, t, weight) {
  for (const [name, keys] of tracks) pose[name] += weight * keyed(keys, t);
}

// 0 before start, eased up to 1 over `rise`, held, eased back to 0 over `fall` ending at `end`.
export const pulse = (t, start, rise, end, fall) => smoothstep(start, start + rise, t) * (1 - smoothstep(end - fall, end, t));
