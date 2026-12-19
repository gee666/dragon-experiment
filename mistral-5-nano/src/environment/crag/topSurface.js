// The cliff top: weathered slabs (slabs.js) meeting in open joints, their edges rounded off, lower slabs broken
// away along the rim and a rounded drop at the very edge. Under the feet the slabs are kept fairly even; where the
// tail lies the rock rises to meet it and never enters it. Built as a fine polar grid whose outer ring is the rim
// the wall (wall.js) hangs from.
import * as THREE from 'three';
import { createNoise2D } from '../../lib/noise.js';
import { TAU, clamp, smoothstep } from '../../lib/math.js';
import { slabAt, slabHeight } from './slabs.js';
import { CLIFF_CENTER_Z, outlineRadius, insideRim, footWeight, tailBed, tailCeiling } from './layout.js';

const SURFACE_SEED = 61523;
const RIM_SEGMENTS = 640;          // vertices around the rim (shared with the wall)
const RINGS = 105;                 // rings from the centre to the rim (about 4.5 cm apart)

const BASE = { level: .02, amount: .05, scale: 3.2 };          // gentle swell of the whole top
const JOINT = { width: .075, depth: .05, depthJitter: .4 };   // rounded slab edges dropping into the joints
const FINE = { amount: .012, scale: .14 };                     // small knobs and pits
const FEET_RELIEF = .2;            // share of the slab relief left under the feet
const RIM_BEVEL = { width: .22, drop: [.04, .22], scale: .9 };  // the edge rounds down over this width, by a varying drop
// Shading baked per vertex (0..1): dark joints, and the ground around the foot of each boulder.
const CAVITY = { joint: .75, jointReach: 1.7, contact: .7, contactReach: [.75, 1.45] };

const noise = createNoise2D(SURFACE_SEED);

// Height of the bare rock, before it is fitted to the tail.
function rockHeight(x, z) {
  const base = BASE.level + BASE.amount * noise.fbm(x / BASE.scale, z / BASE.scale, 3);
  const { cell, neighbour, edge } = slabAt(x, z);
  const own = slabHeight(cell, x, z), other = slabHeight(neighbour, x, z);
  const floor = Math.min(own, other) - JOINT.depth * (1 + JOINT.depthJitter * noise.noise(x * 3.1, z * 3.1));
  const t = clamp(edge / JOINT.width, 0, 1);
  const slab = floor + (own - floor) * t * (2 - t) + FINE.amount * noise.fbm(x / FINE.scale, z / FINE.scale, 3);
  const relief = 1 - (1 - FEET_RELIEF) * footWeight(x, z);
  const bevel = 1 - smoothstep(0, RIM_BEVEL.width, insideRim(x, z));
  const drop = RIM_BEVEL.drop[0] + (RIM_BEVEL.drop[1] - RIM_BEVEL.drop[0]) * (.5 + .5 * noise.noise(x / RIM_BEVEL.scale + 7, z / RIM_BEVEL.scale));
  return base + slab * relief - drop * bevel * bevel;
}

// Height of the cliff top at (x, z).
export function topHeight(x, z) {
  const bed = tailBed(x, z);
  const h = rockHeight(x, z);
  return Math.min(h + (bed.height - h) * bed.weight, tailCeiling(x, z));
}

// Distance to the nearest slab joint (m).
export const jointDistance = (x, z) => slabAt(x, z).edge;

// boulders: [{ x, z, radius }] resting on the top, darkening the rock around them. Returns { mesh, rim }, where
// rim holds the RIM_SEGMENTS outer vertices (x, y, z) in order of angle.
export function createTopSurface(material, boulders) {
  const count = 1 + RINGS * RIM_SEGMENTS, pos = new Float32Array(count * 3), cavity = new Float32Array(count);
  const put = (k, x, z) => {
    const y = topHeight(x, z);
    pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
    let shade = CAVITY.joint * (1 - smoothstep(0, JOINT.width * CAVITY.jointReach, jointDistance(x, z)));
    for (const b of boulders) {
      const d = Math.hypot(x - b.x, z - b.z) / b.radius;
      shade += CAVITY.contact * (1 - smoothstep(CAVITY.contactReach[0], CAVITY.contactReach[1], d));
    }
    cavity[k] = Math.min(1, shade);
  };
  put(0, 0, CLIFF_CENTER_Z);
  for (let i = 0; i < RIM_SEGMENTS; i++) {
    const a = i / RIM_SEGMENTS * TAU, rim = outlineRadius(a), c = Math.cos(a), s = Math.sin(a);
    for (let j = 1; j <= RINGS; j++) put(1 + (j - 1) * RIM_SEGMENTS + i, c * rim * j / RINGS, CLIFF_CENTER_Z + s * rim * j / RINGS);
  }
  const index = [], at = (j, i) => 1 + (j - 1) * RIM_SEGMENTS + (i % RIM_SEGMENTS);
  for (let i = 0; i < RIM_SEGMENTS; i++) {
    index.push(0, at(1, i + 1), at(1, i));
    for (let j = 1; j < RINGS; j++) index.push(at(j, i), at(j, i + 1), at(j + 1, i), at(j, i + 1), at(j + 1, i + 1), at(j + 1, i));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('cavity', new THREE.BufferAttribute(cavity, 1));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  const rim = pos.slice(at(RINGS, 0) * 3, (at(RINGS, 0) + RIM_SEGMENTS) * 3);
  return { mesh, rim };
}
