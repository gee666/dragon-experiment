// Welds the body skin around the roots of the legs and wing arms, so the limbs grow out of the body instead
// of being plugged into it. Each limb root is a tapered capsule (a stub hidden inside the limb); the body surface
// is the smooth union of its own cross-section and the stubs, found per vertex by marching inward along the ring's
// radial direction. Where a stub leaves the body at a slant, neighbouring rays can land on the body and on the stub
// and the skin would break into a sharp fin between them; so the push of the skin out of its section is then
// smoothed over the surrounding vertices, which spreads it into a broad fillet of muscle and skin. On the inside of
// a bend of the body (the base of the neck) neighbouring rings fan together, and skin pushed far out there would
// fold over itself; once the surface is placed, the pushed skin is relaxed towards its neighbours (relax()).
// Joints on animated parts (the wings) are re-read every frame from their object's matrix.
import * as THREE from 'three';

const MAX_PUSH = .9;          // furthest the skin can be pulled out from its own section (world units)
const MARCH_STEPS = 24;
const MARCH_EPSILON = 1e-4;
const RING_MARGIN = 1.1;      // rings whose centre is farther than this plus the stub radius and blend are skipped
// The push is smoothed by repeated 1-2-1 averaging this many times along the body and around it.
const SMOOTHING = { along: 12, around: 6 };
// Relaxing: passes, the share of the way to the neighbours' average moved per pass, and the push (world units) at
// which a vertex relaxes fully (less pushed skin relaxes less, unpushed skin not at all).
const RELAX = { passes: 6, rate: .5, fullAt: .04 };

const _dir = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Vector3();
const _section = [0, 0];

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

// `current` holds the points and frames of the sweep being built ({ points, F }); rings and radial give its grid.
export function createJoints(current, rings, radial) {
  const joints = [], ringJoints = [], stride = radial + 1;
  // Per vertex: how far the skin is pushed out of its section (world units), and scratch space for the smoothing.
  const push = new Float32Array(rings * stride), spare = new Float32Array(rings * stride);
  const placed = new Float32Array(rings * stride * 3);
  let first = rings, last = -1;   // the rings near a stub

  // joint: { a, b: Vector3 in the coordinates of `object` (or of the dragon if null), ra, rb, blend, object }
  function add(joint) {
    joints.push({ ...joint, A: new THREE.Vector3(), B: new THREE.Vector3(), AB: new THREE.Vector3(), lenSq: 1 });
  }

  // Outermost point of the union along ring i's radial direction through the section offset (x, y): its distance from
  // the ring's centre, at least r0 = |(x, y)|.
  function march(i, x, y, r0) {
    const near = ringJoints[i], { points, F } = current;
    _dir.set(0, 0, 0).addScaledVector(F.S[i], x / r0).addScaledVector(F.U[i], y / r0);
    const field = t => {
      _p.copy(points[i]).addScaledVector(_dir, t);
      let d = t - r0;
      for (const j of near) d = smoothMin(d, capsuleDistance(_p, j), j.blend);
      return d;
    };
    // A stub farther from the section's own surface than the march reaches plus its blend cannot pull the skin out.
    _p.copy(points[i]).addScaledVector(_dir, r0);
    let reachable = false;
    for (const j of near) if (capsuleDistance(_p, j) <= MAX_PUSH + j.blend) { reachable = true; break; }
    if (!reachable) return r0;
    let t = r0 + MAX_PUSH;
    for (let k = 0; k < MARCH_STEPS; k++) {
      const d = field(t);
      if (d < MARCH_EPSILON) break;
      t -= d;
      if (t <= r0) return r0;
    }
    return t;
  }

  // One 1-2-1 averaging pass of the push over rings first..last, along the body (di = 1) or around it (dj = 1).
  function smoothPass(di, dj) {
    spare.set(push);
    for (let i = first; i <= last; i++) for (let j = 0; j < radial; j++) {
      const i0 = Math.max(0, i - di), i1 = Math.min(rings - 1, i + di);
      const j0 = (j - dj + radial) % radial, j1 = (j + dj) % radial;
      push[i * stride + j] = (2 * spare[i * stride + j] + spare[i0 * stride + j0] + spare[i1 * stride + j1]) * .25;
    }
    for (let i = first; i <= last; i++) push[i * stride + radial] = push[i * stride];
  }

  // Called once per build, after the frames: places the stubs, finds the rings near them and works out the push of
  // every vertex there. section(i, j, out) writes the offset (x, y) of vertex j of ring i before welding into out.
  function prepare(section) {
    const pts = current.points;
    for (const j of joints) {
      j.A.copy(j.a); j.B.copy(j.b);
      if (j.object) { j.object.updateMatrix(); j.A.applyMatrix4(j.object.matrix); j.B.applyMatrix4(j.object.matrix); }
      j.AB.subVectors(j.B, j.A); j.lenSq = Math.max(1e-9, j.AB.lengthSq());
    }
    push.fill(0, first * stride, (last + 1) * stride);
    first = rings; last = -1;
    for (let i = 0; i < pts.length; i++) {
      const near = ringJoints[i] || (ringJoints[i] = []);
      near.length = 0;
      for (const j of joints) if (capsuleDistance(pts[i], j) < RING_MARGIN + j.blend) near.push(j);
      if (!near.length) continue;
      first = Math.min(first, i); last = Math.max(last, i);
      for (let k = 0; k < stride; k++) {
        section(i, k, _section);
        const r0 = Math.hypot(_section[0], _section[1]);
        if (r0 > 1e-6) push[i * stride + k] = march(i, _section[0], _section[1], r0) - r0;
      }
    }
    if (last < 0) return;
    // Widen the smoothed band so the push can spread past the rings that reach a stub.
    first = Math.max(0, first - SMOOTHING.along); last = Math.min(rings - 1, last + SMOOTHING.along);
    for (let k = 0; k < SMOOTHING.along; k++) smoothPass(1, 0);
    for (let k = 0; k < SMOOTHING.around; k++) smoothPass(0, 1);
  }

  // Section offset (x, y) of vertex j of ring i -> offset after welding, written into out.
  function weld(i, j, x, y, out) {
    const r0 = Math.hypot(x, y), s = r0 > 1e-6 ? 1 + push[i * stride + j] / r0 : 1;
    out[0] = x * s; out[1] = y * s;
    return out;
  }

  // Relaxes the pushed skin of the placed surface (positions, changed in place) towards its neighbours.
  function relax(pos) {
    if (last < 0) return;
    const from = Math.max(1, first), to = Math.min(rings - 2, last);
    for (let pass = 0; pass < RELAX.passes; pass++) {
      placed.set(pos.subarray((from - 1) * stride * 3, (to + 2) * stride * 3), (from - 1) * stride * 3);
      for (let i = from; i <= to; i++) for (let j = 0; j < radial; j++) {
        const v = i * stride + j, w = RELAX.rate * Math.min(1, push[v] / RELAX.fullAt);
        if (w <= 0) continue;
        const a = (v - stride) * 3, b = (v + stride) * 3, c = (i * stride + (j + radial - 1) % radial) * 3, d = (i * stride + (j + 1) % radial) * 3;
        for (let e = 0; e < 3; e++) pos[v * 3 + e] += w * ((placed[a + e] + placed[b + e] + placed[c + e] + placed[d + e]) * .25 - placed[v * 3 + e]);
      }
      for (let i = from; i <= to; i++) pos.copyWithin((i * stride + radial) * 3, i * stride * 3, i * stride * 3 + 3);
    }
  }

  // Distance from p to the nearest stub as last placed (negative inside).
  const distance = p => joints.reduce((d, j) => Math.min(d, capsuleDistance(p, j)), Infinity);

  return { add, prepare, weld, relax, distance };
}
