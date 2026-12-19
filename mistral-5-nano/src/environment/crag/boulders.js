// Boulders on the cliff top: broken granite blocks (rockShapes.js) sunk well into the ground, the larger ones
// toward the rim, some split in two. One sits behind the dragon's hips where the tail drapes over it; its top is
// shaped to the tail's underside. All boulders are merged into one mesh (the feet and camera treat it as ground).
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { seededRandom } from '../../lib/random.js';
import { TAU, smoothstep } from '../../lib/math.js';
import { rockShape, splitRock } from './rockShapes.js';
import { topHeight } from './topSurface.js';
import { CLIFF_CENTER_Z, insideRim, isClearGround, tailCeiling } from './layout.js';

const BOULDER_SEED = 57203;
// Kinds of boulder: how many, size (half width, m), height and depth as a share of it, sunk depth (share of height),
// where (distance inside the rim), and the shape (subdivision, cleavage planes).
const KINDS = [
  { count: 4, size: [.45, .75], height: [.55, .8], depth: [.7, 1], sunk: [.3, .42], rim: [.35, 1.8], detail: 3, cuts: [7, 11] },
  { count: 6, size: [.24, .4], height: [.5, .85], depth: [.65, 1], sunk: [.3, .45], rim: [.3, 3.4], detail: 3, cuts: [7, 10] },
  { count: 9, size: [.1, .2], height: [.45, .8], depth: [.6, 1], sunk: [.25, .4], rim: [.2, 4], detail: 2, cuts: [4, 7] },
];
// The tail's boulder: its top is at `top` and it reaches `buried` below the ground.
const TAIL_BOULDER = { x: -.5, z: -4.2, size: [.62, .62, .5], yaw: .35, top: 1.16, buried: .15 };
const SPLIT = { chance: .35, minSize: .3, gap: .05, drift: .03, tilt: .06 };
const SPACING = 1.15;              // boulders keep this share of their sizes apart
const TILT = .18;                  // radians
const CREASE_ANGLE = 38 * Math.PI / 180;
const ATTEMPTS = 60;
const CONTACT = { height: .1, perSize: .12, shade: .85, underside: .35 };

const UP = new THREE.Vector3(0, 1, 0);
const between = (next, [a, b]) => a + (b - a) * next();

// Where the boulders go: [{ x, z, radius, ... }]. The top surface uses these to darken the ground around them.
export function planBoulders() {
  const next = seededRandom(BOULDER_SEED), placed = [{ ...TAIL_BOULDER, radius: TAIL_BOULDER.size[0], tail: true }];
  for (const kind of KINDS) for (let n = 0; n < kind.count; n++) for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const a = next() * TAU, r = next() * 4.7, x = Math.cos(a) * r, z = CLIFF_CENTER_Z + Math.sin(a) * r;
    const size = between(next, kind.size), rim = insideRim(x, z);
    if (rim < kind.rim[0] || rim > kind.rim[1] || !isClearGround(x, z, size * .8)) continue;
    if (placed.some(b => Math.hypot(b.x - x, b.z - z) < (b.radius + size) * SPACING)) continue;
    placed.push({ x, z, radius: size, kind, size: [size, size * between(next, kind.height), size * between(next, kind.depth)],
      yaw: next() * TAU, sunk: between(next, kind.sunk), seed: next() });
    break;
  }
  return placed;
}

// Places one rock geometry: scaled, turned, sunk into the ground, kept out of the tail; then sharp-edged normals
// and the shading where it meets the ground.
function placeRock(geometry, boulder, tilt) {
  const g = geometry.clone();
  g.scale(...boulder.size);
  g.rotateX(tilt[0]); g.rotateZ(tilt[1]); g.rotateY(boulder.yaw);
  g.computeBoundingBox();
  let height = g.boundingBox.max.y - g.boundingBox.min.y;
  const ground = topHeight(boulder.x, boulder.z);
  if (boulder.tail) {
    g.scale(1, (boulder.top - ground + boulder.buried) / height, 1);
    g.computeBoundingBox();
    height = g.boundingBox.max.y - g.boundingBox.min.y;
  }
  const lift = boulder.tail ? boulder.top - g.boundingBox.max.y : ground - g.boundingBox.min.y - height * boulder.sunk;
  g.translate(boulder.x, lift, boulder.z);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, Math.min(p.getY(i), tailCeiling(p.getX(i), p.getZ(i))));
  const creased = toCreasedNormals(g, CREASE_ANGLE);
  const cp = creased.attributes.position, cn = creased.attributes.normal, cavity = new Float32Array(cp.count);
  const reach = CONTACT.height + CONTACT.perSize * boulder.size[0];
  for (let i = 0; i < cp.count; i++) {
    const above = cp.getY(i) - topHeight(cp.getX(i), cp.getZ(i));
    cavity[i] = Math.min(1, CONTACT.shade * (1 - smoothstep(0, reach, above)) + CONTACT.underside * Math.max(0, -cn.getY(i)));
  }
  creased.setAttribute('cavity', new THREE.BufferAttribute(cavity, 1));
  return creased;
}

export function createBoulders(material, plan) {
  const next = seededRandom(BOULDER_SEED + 1), parts = [];
  for (const b of plan) {
    const detail = b.tail ? 3 : b.kind.detail, cuts = Math.round(between(next, b.tail ? [6, 8] : b.kind.cuts));
    const shape = rockShape(next, detail, cuts);
    const tilt = [(next() - .5) * 2 * TILT, (next() - .5) * 2 * TILT];
    if (!b.tail && b.radius > SPLIT.minSize && next() < SPLIT.chance) {
      const { pieces, normal } = splitRock(shape, next, SPLIT.gap / b.radius);
      normal.applyAxisAngle(UP, b.yaw);
      pieces.forEach((piece, side) => {
        const drift = (side ? -1 : 1) * SPLIT.drift;
        const half = { ...b, x: b.x + normal.x * drift, z: b.z + normal.z * drift };
        parts.push(placeRock(piece, half, [tilt[0] + (side ? SPLIT.tilt : 0), tilt[1] - (side ? SPLIT.tilt : 0)]));
      });
    } else parts.push(placeRock(shape, b, tilt));
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts), material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
