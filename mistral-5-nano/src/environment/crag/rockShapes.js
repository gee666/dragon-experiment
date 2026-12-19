// Shapes of loose rocks: a lumpy ball sliced by flat cleavage planes, so it has broken facets with sharp edges
// between them and weathered, rounded parts in between. A rock can also be split in two along a crack.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm } from '../../lib/math.js';

const LUMP = { amount: .22, scale: 1.2 };     // large-scale unevenness of the ball before it is cut
const CUT_DEPTH = [.45, .78];                 // cleavage planes lie this far from the centre
const UNDERSIDE = { at: -.3, squash: .25 };   // the buried underside is flattened
const PITTING = { amount: .025, scale: .18 };
const CUT_LOWEST = -.3;            // cleavage planes face mostly up and sideways, where the rock shows above ground

const cutDirection = next => {
  const y = CUT_LOWEST + (1 - CUT_LOWEST) * next(), a = next() * Math.PI * 2, r = Math.sqrt(1 - y * y);
  return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
};

// Moves everything beyond the plane { normal, depth } onto it.
function cut(position, normal, depth) {
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    const beyond = v.dot(normal) - depth;
    if (beyond > 0) position.setXYZ(i, v.x - normal.x * beyond, v.y - normal.y * beyond, v.z - normal.z * beyond);
  }
}

// An indexed unit-size rock (about -1..1). detail: icosahedron subdivision; cuts: number of cleavage planes.
export function rockShape(next, detail, cuts) {
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.attributes.position, v = new THREE.Vector3(), seed = next() * 100;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + LUMP.amount * fbm(v.x / LUMP.scale + seed, v.y / LUMP.scale, v.z / LUMP.scale));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  for (let c = 0; c < cuts; c++) cut(p, cutDirection(next), CUT_DEPTH[0] + (CUT_DEPTH[1] - CUT_DEPTH[0]) * next());
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    if (v.y < UNDERSIDE.at) v.y = UNDERSIDE.at + (v.y - UNDERSIDE.at) * UNDERSIDE.squash;
    v.multiplyScalar(1 + PITTING.amount * fbm(v.x / PITTING.scale + seed, v.y / PITTING.scale, v.z / PITTING.scale));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

// Splits a rock along a vertical plane through it into two pieces with a gap between them.
export function splitRock(geometry, next, gap) {
  const a = next() * Math.PI, normal = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
  const pieces = [normal, normal.clone().negate()].map(n => {
    const piece = geometry.clone();
    cut(piece.attributes.position, n.clone().negate(), -gap / 2);
    return piece;
  });
  return { pieces, normal };
}
