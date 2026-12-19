// Welds the body skin around the roots of the legs and wing arms, so the limbs grow out of the body instead
// of being plugged into it. Each limb root is a tapered capsule (a stub hidden inside the limb); the body surface
// is the smooth union of its own cross-section and the stubs, found per vertex by marching inward along the ring's
// radial direction. Joints on animated parts (the wings) are re-read every frame from their object's matrix.
import * as THREE from 'three';

const MAX_PUSH = .9;          // furthest the skin can be pulled out from its own section (world units)
const MARCH_STEPS = 24;
const MARCH_EPSILON = 1e-4;
const RING_MARGIN = 1.1;      // rings whose centre is farther than this plus the stub radius and blend are skipped

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _ab = new THREE.Vector3();
const _dir = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Vector3();

// Polynomial smooth minimum: like min(a, b), rounded over a blend width k.
function smoothMin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * .25;
}

// Distance from p to a capsule from A (radius ra) to B (radius rb), negative inside.
function capsuleDistance(p, j) {
  _q.subVectors(p, j.A);
  const h = THREE.MathUtils.clamp(_q.dot(j.AB) / j.lenSq, 0, 1);
  _q.addScaledVector(j.AB, -h);
  return _q.length() - (j.ra + (j.rb - j.ra) * h);
}

// `current` holds the points and frames of the sweep being built ({ points, F }).
export function createJoints(current) {
  const joints = [], ringJoints = [];

  // joint: { a, b: Vector3 in the coordinates of `object` (or of the dragon if null), ra, rb, blend, object }
  function add(joint) {
    joints.push({ ...joint, A: new THREE.Vector3(), B: new THREE.Vector3(), AB: new THREE.Vector3(), lenSq: 1 });
  }

  // Called once per build, after the frames: places the stubs and finds the rings near them.
  function prepare() {
    const pts = current.points;
    for (const j of joints) {
      j.A.copy(j.a); j.B.copy(j.b);
      if (j.object) { j.object.updateMatrix(); j.A.applyMatrix4(j.object.matrix); j.B.applyMatrix4(j.object.matrix); }
      j.AB.subVectors(j.B, j.A); j.lenSq = Math.max(1e-9, j.AB.lengthSq());
    }
    for (let i = 0; i < pts.length; i++) {
      const near = ringJoints[i] || (ringJoints[i] = []);
      near.length = 0;
      for (const j of joints) if (capsuleDistance(pts[i], j) < RING_MARGIN + j.blend) near.push(j);
    }
  }

  // Section offset (x, y) of ring i -> offset after welding.
  function weld(i, x, y) {
    const near = ringJoints[i];
    if (!near || !near.length) return [x, y];
    const r0 = Math.hypot(x, y);
    if (r0 < 1e-6) return [x, y];
    const { points, F } = current, S = F.S[i], U = F.U[i];
    _dir.set(0, 0, 0).addScaledVector(S, x / r0).addScaledVector(U, y / r0);
    const field = t => {
      _p.copy(points[i]).addScaledVector(_dir, t);
      let d = t - r0;
      for (const j of near) d = smoothMin(d, capsuleDistance(_p, j), j.blend);
      return d;
    };
    let t = r0 + MAX_PUSH;
    for (let k = 0; k < MARCH_STEPS; k++) {
      const d = field(t);
      if (d < MARCH_EPSILON) break;
      t -= d;
      if (t <= r0) { t = r0; break; }
    }
    const s = t / r0;
    return [x * s, y * s];
  }

  // Distance from p to the nearest stub as last placed (negative inside).
  const distance = p => joints.reduce((d, j) => Math.min(d, capsuleDistance(p, j)), Infinity);

  return { add, prepare, weld, distance };
}
