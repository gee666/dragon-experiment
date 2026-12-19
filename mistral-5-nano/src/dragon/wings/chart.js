// A flat chart of the whole membrane for its maps: the panels at rest projected onto the wing's plane, so painted
// vessels and scars run on across panels at their true size. Maps a point (wing coordinates) to [u, v] in 0..1.
import * as THREE from 'three';

const MARGIN = .03;                     // empty border around the membrane, as a fraction of the chart

// points: every outline point of the membrane; normal: the wing plane's normal; along: a direction in the plane
// that becomes u.
export function createChart(points, normal, along) {
  const e1 = along.clone().addScaledVector(normal, -along.dot(normal)).normalize(), e2 = new THREE.Vector3().crossVectors(normal, e1);
  const xs = points.map(p => p.dot(e1)), ys = points.map(p => p.dot(e2));
  const min = [Math.min(...xs), Math.min(...ys)], span = Math.max(Math.max(...xs) - min[0], Math.max(...ys) - min[1]);
  const size = span * (1 + 2 * MARGIN), pad = span * MARGIN;
  const toUV = (x, y, z) => [(x * e1.x + y * e1.y + z * e1.z - min[0] + pad) / size, (x * e2.x + y * e2.y + z * e2.z - min[1] + pad) / size];
  return { toUV, size };
}
