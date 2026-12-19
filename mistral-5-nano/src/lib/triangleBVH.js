// Bounding-volume hierarchy over the triangles of a geometry that does not change, for fast ray casts.
// Works in the geometry's local space; the caller transforms the ray in and the hits out.
import * as THREE from 'three';

const LEAF_TRIANGLES = 8;

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _point = new THREE.Vector3();

export function buildTriangleBVH(geometry) {
  const position = geometry.attributes.position, index = geometry.index;
  const triangleCount = (index ? index.count : position.count) / 3;
  const corners = new Float32Array(triangleCount * 9), centroids = new Float32Array(triangleCount * 3);
  for (let t = 0; t < triangleCount; t++) for (let k = 0; k < 3; k++) {
    const v = index ? index.getX(t * 3 + k) : t * 3 + k;
    for (let axis = 0; axis < 3; axis++) {
      const value = position.getComponent(v, axis);
      corners[t * 9 + k * 3 + axis] = value; centroids[t * 3 + axis] += value / 3;
    }
  }
  const order = Uint32Array.from({ length: triangleCount }, (_, i) => i);

  function corner(t, k, target) { return target.fromArray(corners, t * 9 + k * 3); }

  function buildNode(start, end) {
    const box = new THREE.Box3(), spread = new THREE.Box3();
    for (let i = start; i < end; i++) {
      const t = order[i];
      for (let k = 0; k < 3; k++) box.expandByPoint(corner(t, k, _a));
      spread.expandByPoint(_a.fromArray(centroids, t * 3));
    }
    if (end - start <= LEAF_TRIANGLES) return { box, start, end, left: null, right: null };
    spread.getSize(_a);
    const axis = _a.x > _a.y ? (_a.x > _a.z ? 0 : 2) : (_a.y > _a.z ? 1 : 2);
    order.subarray(start, end).sort((p, q) => centroids[p * 3 + axis] - centroids[q * 3 + axis]);
    const mid = (start + end) >> 1;
    return { box, start, end, left: buildNode(start, mid), right: buildNode(mid, end) };
  }
  const root = buildNode(0, triangleCount);
  const stack = [];

  // Calls onHit(point, a, b, c) for every triangle the ray crosses within `far`. Vectors are reused: copy them.
  function intersectRay(ray, far, cullBackFaces, onHit) {
    const farSquared = far * far;
    stack.length = 0; stack.push(root);
    while (stack.length) {
      const node = stack.pop();
      if (!ray.intersectBox(node.box, _point) || ray.origin.distanceToSquared(_point) > farSquared) continue;
      if (node.left) { stack.push(node.left, node.right); continue; }
      for (let i = node.start; i < node.end; i++) {
        const t = order[i];
        if (!ray.intersectTriangle(corner(t, 0, _a), corner(t, 1, _b), corner(t, 2, _c), cullBackFaces, _point)) continue;
        if (ray.origin.distanceToSquared(_point) <= farSquared) onHit(_point, _a, _b, _c);
      }
    }
  }

  return { intersectRay };
}
