// The joint between neck and head. The head turns on the end of the neck; the last stretch of the neck curves round
// into it: its rings turn towards the skull's own direction, fully at the end and less and less down the neck, and
// the last of them take on the skull's cross-section, so the skin of the neck runs on into the skull in every pose and
// the end of the neck never shows as a collar behind the head. When the head turns away from its rest pose, the skin on
// the inside of the bend bunches into soft folds (deeper the further it turns); on the outside it is stretched smooth.
import * as THREE from 'three';
import { smoothstep } from '../lib/math.js';

const BEND_LENGTH = .8;          // the neck curves into the head over this length before its end (world units)
const SOCKET_LENGTH = .35;       // over this last length the rings take on the skull's cross-section
// Folds on the inside of the bend: depth per radian of turn from rest (world units), folds over the bend, and how
// tightly they keep to the inside (power of the cosine away from it).
const FOLDS = { depth: .028, count: 3, tightness: 2 };
const STRAIGHT = 1e-4;           // turns from rest below this (radians) make no folds

const _basis = new THREE.Matrix4(), _neck = new THREE.Quaternion(), _restTurn = new THREE.Quaternion();
const _relative = new THREE.Quaternion(), _identity = new THREE.Quaternion();
const _offset = new THREE.Vector3(), _inside = new THREE.Vector3(), _S = new THREE.Vector3(), _U = new THREE.Vector3();

// Orientation of ring i's frame (S, U, T as x, y, z).
const frameQuaternion = (F, i, out) => out.setFromRotationMatrix(_basis.makeBasis(F.S[i], F.U[i], F.T[i]));

// current: { points, F } of the body's build; ringArc: arc length of each ring from the tail tip at rest;
// radial: vertices around a ring.
export function createNeckJoint(current, ringArc, radial) {
  const rings = ringArc.length, end = ringArc[rings - 1], last = rings - 1;
  // Per ring: how far along the bend it lies (0..1), how much of the turn into the head it takes, and how much of
  // the skull's cross-section.
  const along = Float32Array.from(ringArc, s => Math.max(0, 1 - (end - s) / BEND_LENGTH));
  const share = along.map(a => smoothstep(0, 1, a));
  const socketShare = Float32Array.from(ringArc, s => smoothstep(end - SOCKET_LENGTH, end, s));
  const first = share.findIndex(w => w > 0);
  // The skull's cross-section where the neck joins it: offset (x, y) of each vertex around the ring, head coordinates.
  const socket = new Float32Array((radial + 1) * 2);
  const head = new THREE.Quaternion(), restHead = new THREE.Quaternion(), restNeck = new THREE.Quaternion();
  const turn = new THREE.Quaternion(), ringTurn = Array.from({ length: rings }, () => new THREE.Quaternion());
  const axis = new THREE.Vector3();
  let joined = false, rested = false, foldAngle = 0;

  // socketAt(j, out): offset (x, y) of the skull's cross-section at vertex j around the ring. Until the head is
  // joined (and aimed) the neck keeps its plain shape, as the skin is painted for.
  function join(socketAt) {
    const out = [0, 0];
    for (let j = 0; j <= radial; j++) { socketAt(j, out); socket[j * 2] = out[0]; socket[j * 2 + 1] = out[1]; }
    joined = true;
  }

  // The head's orientation now and at rest (dragon coordinates), for the next build.
  function aim(headNow, headRest) { head.copy(headNow); restHead.copy(headRest); }

  // Called per build, after the frames: the turn from the end of the neck into the skull, shared out along the bend.
  function prepare() {
    const { F } = current;
    frameQuaternion(F, last, _neck);
    if (!rested) { restNeck.copy(_neck); rested = true; }
    if (!joined) return;
    turn.copy(_neck).invert().premultiply(head);
    for (let i = first; i < rings; i++) ringTurn[i].slerpQuaternions(_identity, turn, share[i]);
    // How far the head is turned from its rest pose, for the folds.
    _restTurn.copy(restNeck).invert().premultiply(restHead);
    _relative.copy(_restTurn).invert().premultiply(turn);
    if (_relative.w < 0) _relative.set(-_relative.x, -_relative.y, -_relative.z, -_relative.w);
    foldAngle = 2 * Math.acos(Math.min(1, _relative.w));
    if (foldAngle > STRAIGHT) {
      axis.set(_relative.x, _relative.y, _relative.z).normalize();
      _inside.crossVectors(axis, F.T[last]).normalize();
    }
  }

  // Moves vertex q of ring i (dragon coordinates, changed in place) into the curve of the joint.
  function warp(i, j, q) {
    if (!joined || i < first) return;
    const { points, F } = current, centre = points[i], pivot = points[last];
    _offset.subVectors(q, centre);
    let x = _offset.dot(F.S[i]), y = _offset.dot(F.U[i]);
    const r = Math.hypot(x, y);
    if (foldAngle > STRAIGHT && r > 1e-6) {
      const inside = Math.max(0, (x * _inside.dot(F.S[i]) + y * _inside.dot(F.U[i])) / r) ** FOLDS.tightness;
      const fold = 1 + FOLDS.depth * foldAngle * inside * Math.sin(Math.PI * along[i]) * Math.sin(Math.PI * FOLDS.count * along[i]) ** 2 / r;
      x *= fold; y *= fold;
    }
    const m = socketShare[i];
    x += (socket[j * 2] - x) * m; y += (socket[j * 2 + 1] - y) * m;
    const t = ringTurn[i];
    _S.copy(F.S[i]).applyQuaternion(t); _U.copy(F.U[i]).applyQuaternion(t);
    q.subVectors(centre, pivot).applyQuaternion(t).add(pivot).addScaledVector(_S, x).addScaledVector(_U, y);
  }

  // Called once the surface is placed: turns the frames and centres of the bent rings as their skin was turned, so
  // what stands on the neck (the dorsal spines) follows its curve.
  function settle() {
    if (!joined) return;
    const { points, F } = current, pivot = points[last];
    for (let i = first; i < last; i++) {
      const t = ringTurn[i];
      points[i].sub(pivot).applyQuaternion(t).add(pivot);
      F.S[i].applyQuaternion(t); F.U[i].applyQuaternion(t); F.T[i].applyQuaternion(t);
    }
    F.S[last].applyQuaternion(ringTurn[last]); F.U[last].applyQuaternion(ringTurn[last]); F.T[last].applyQuaternion(ringTurn[last]);
  }

  return { join, aim, prepare, warp, settle };
}
