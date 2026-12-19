// The foot of the rock pinnacle: below the upper wall, the rock is pushed out over the mountainside so the pinnacle
// widens into it instead of standing on it like a post, and deep down it sinks under the ground.
import { fbm, smoothstep } from '../../lib/math.js';
import { terrainHeight } from '../terrainHeight.js';
import { CLIFF_CENTER_Z } from './layout.js';

// From `from` down to `cover` above the top of the ground around it, the wall is pushed out over the ground, keeping
// `cover` above it and `margin` out from it, at most `spread` beyond the column. Below `tuckFrom` it sinks under the
// ground (to `tuck` by `tuckTo`). The ground is sampled every `step` along each direction out to `reach`.
const DRAPE = { from: -3, cover: .9, margin: .5, spread: 5, tuck: -1.2, tuckFrom: -10, tuckTo: -17, reach: 16, step: .2 };
// The draped rock keeps the wall's blocks and gets broader lumps (`lumps` m high, `lumpScale` m across).
const APRON = { lumps: .45, lumpScale: 3.2 };

// Terrain heights along the ray from the cliff centre in direction (c, s).
function groundProfile(c, s) {
  const heights = [];
  for (let r = 0; r <= DRAPE.reach; r += DRAPE.step) heights.push(terrainHeight(c * r, CLIFF_CENTER_Z + s * r));
  return { heights, top: Math.max(...heights) };
}

// Outermost radius along a ground profile where the ground still reaches `height` (or the edge of its top).
function groundRadius({ heights, top }, height) {
  const level = Math.min(height, top - .05);
  for (let k = heights.length - 2; k >= 0; k--) {
    if (heights[k] < level) continue;
    const fall = heights[k] - heights[k + 1];
    return (k + (fall > 1e-6 ? Math.min(1, (heights[k] - level) / fall) : 0)) * DRAPE.step;
  }
  return 0;
}

// For the wall column in direction (c, s): moves a wall point at radius r and height y (with the wall's own relief
// there) out over the ground. Returns the new radius.
export function wallFoot(c, s) {
  const ground = groundProfile(c, s);
  return (r, y, relief) => {
    const drape = smoothstep(DRAPE.from, ground.top + DRAPE.cover, y);
    if (drape <= 0) return r;
    const tuck = smoothstep(DRAPE.tuckFrom, DRAPE.tuckTo, y), margin = DRAPE.margin * (1 - tuck);
    const cover = DRAPE.cover + (DRAPE.tuck - DRAPE.cover) * tuck;
    const lumps = APRON.lumps * fbm(c * r / APRON.lumpScale + 9, y / APRON.lumpScale, s * r / APRON.lumpScale);
    const skin = Math.min(groundRadius(ground, y - cover) + margin + Math.max(-.8 * margin, relief + lumps), r + DRAPE.spread);
    return r + Math.max(0, skin - r) * drape;
  };
}
