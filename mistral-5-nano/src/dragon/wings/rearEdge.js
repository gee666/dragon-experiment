// The held edge of the rear membrane panel: from the wrist along the forearm and the upper arm to the shoulder, then
// back over the flank to where the membrane meets the body. The arm part moves with the wing. The flank part lies on
// the body's skin wherever the wing and the body are: each frame it is laid between its shoulder end (moving with
// the wing) and its flank end (staying with the body), then pressed onto the skin, a little below it so the membrane
// grows out of the body without a gap.
import * as THREE from 'three';
import { smoothstep } from '../../lib/math.js';
import { curvePts } from '../../lib/sweep.js';
import { ROOT, ELBOW, WRIST } from './skeleton.js';

const SKIN_INSET = .02;        // how far below the skin the membrane's edge runs (dragon units)
const ONTO_SKIN = .3;          // share of the flank part over which the edge eases from the shoulder onto the skin

const _toWing = new THREE.Matrix4(), _q = new THREE.Vector3(), _onSkin = new THREE.Vector3();

// wing: the wing group (its matrix is the wing's pose); flank: where the membrane meets the body (dragon coordinates);
// rows: points along the edge; probe: the body probe (bodyProbe.js).
export function createRearEdge(wing, flank, rows, probe) {
  wing.updateMatrix();
  const restFlank = flank.clone().applyMatrix4(_toWing.copy(wing.matrix).invert());
  const points = curvePts([WRIST, ELBOW, ROOT, restFlank], rows);
  const rest = points.map(p => p.clone()), restOnBody = points.map(p => p.clone().applyMatrix4(wing.matrix));
  // How far each point lies along the flank part (0 at the shoulder and all along the arm, 1 at the flank).
  const root = points.reduce((best, p, i) => p.distanceTo(ROOT) < points[best].distanceTo(ROOT) ? i : best, 0);
  const arc = [0];
  for (let i = root + 1; i <= rows; i++) arc.push(arc[arc.length - 1] + points[i].distanceTo(points[i - 1]));
  const along = points.map((p, i) => i <= root ? 0 : arc[i - root] / arc[arc.length - 1]);

  // Called after the wing is posed and the body rebuilt. Until the first call the edge runs straight from the shoulder
  // to the flank.
  function update() {
    _toWing.copy(wing.matrix).invert();
    for (let i = root + 1; i <= rows; i++) {
      _q.copy(rest[i]).applyMatrix4(wing.matrix).lerp(restOnBody[i], along[i]);
      probe.ontoSkin(_onSkin.copy(_q), SKIN_INSET);
      points[i].copy(_q.lerp(_onSkin, smoothstep(0, ONTO_SKIN, along[i]))).applyMatrix4(_toWing);
    }
  }
  return { points, update };
}
