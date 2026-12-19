// Height of the rock under the dragon, so the feet stand on it: rays cast straight down onto the solid scene
// meshes (cliff top, rocks) around the feet. Works in the dragon group's coordinates.
import * as THREE from 'three';
import { buildTriangleBVH } from '../../lib/triangleBVH.js';

const PROBE_HEIGHT = 3;         // rays start this far above the dragon's origin (above the feet, below the belly)
const PROBE_DEPTH = 6;          // and look this far down
const FALLBACK_HEIGHT = -.14;   // used if nothing is hit (nominal rock height under the dragon)

// region: { min: [x, z], max: [x, z] } in the dragon's coordinates, the area (both sides) the feet stand on.
export function createGroundProbe(dragon, region) {
  const scene = dragon.parent;
  scene.updateMatrixWorld(true);
  const area = new THREE.Box3(
    dragon.localToWorld(new THREE.Vector3(region.min[0], -PROBE_DEPTH, region.min[1])),
    dragon.localToWorld(new THREE.Vector3(region.max[0], PROBE_HEIGHT, region.max[1])),
  );
  const box = new THREE.Box3();
  const ground = scene.children
    .filter(o => o.isMesh && !o.isInstancedMesh && !o.material.transparent)
    .filter(o => { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); return box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).intersectsBox(area); })
    .map(o => ({ bvh: buildTriangleBVH(o.geometry), inverse: o.matrixWorld.clone().invert(), matrix: o.matrixWorld }));

  const ray = new THREE.Ray(), local = new THREE.Ray(), hit = new THREE.Vector3(), point = new THREE.Vector3();
  return function groundAt(x, z) {
    ray.origin.set(x, PROBE_HEIGHT, z); dragon.localToWorld(ray.origin); ray.direction.set(0, -1, 0);
    let top = -Infinity;
    for (const g of ground) {
      local.copy(ray).applyMatrix4(g.inverse);
      g.bvh.intersectRay(local, Infinity, false, p => {
        hit.copy(p).applyMatrix4(g.matrix);
        if (hit.y > top) top = hit.y;
      });
    }
    if (top === -Infinity) return FALLBACK_HEIGHT;
    return dragon.worldToLocal(point.set(ray.origin.x, top, ray.origin.z)).y;
  };
}
