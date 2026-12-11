import * as THREE from 'three';
import { skinMat, hornMat, bellyMat } from './materials.js';
import { V, blob, bodyTube, tintByHeight } from './helpers.js';

/* ============================================================
   TAIL — one continuous tapered tube from the hips to a solid
   spade tip, built as slightly overlapping tube chunks inside a
   chain of nested groups so the idle sway bends it without seams.
   Back spines and belly plates ride inside their segment so they
   follow the curve. Attach to the torso group.
   Returns { group, segs } — the animation module drives `segs`.
============================================================ */

const SEGMENTS = 10;
const OVERLAP = 0.18;        // fraction of a segment each chunk runs past its joint
const SPINE_COUNT = 9;
const PLATE_COUNT = 7;

// half-radius along the tail: matches the body end at the root, swells
// to nearly hip width, then tapers slowly to a thin tip
const RADIUS = [0.34, 0.47, 0.47, 0.44, 0.38, 0.31, 0.24, 0.17, 0.11, 0.06, 0.03];

// gentle S out of the hips, drooping toward the rock, tip curling sideways
const TAIL_CURVE = new THREE.CatmullRomCurve3([
  V(0, 0, 0), V(0, -0.02, -0.58), V(0, -0.1, -1.16), V(0, -0.26, -1.76),
  V(0.04, -0.48, -2.32), V(0.12, -0.72, -2.85), V(0.26, -0.92, -3.35),
  V(0.44, -1.05, -3.78), V(0.64, -1.1, -4.12), V(0.85, -1.06, -4.38)
]);

const WIDTH_AT = t => 1.16 - 0.16 * t;   // broad hips tapering to a narrow tail
const HEIGHT_AT = () => 0.92;
const UV_SCALE_AT = a => 1.1 - 0.45 * Math.sin(a);   // bigger plates on the spine, fine on the flanks

function radiusAt(t) {
  const f = t * (RADIUS.length - 1);
  const i = Math.min(Math.floor(f), RADIUS.length - 2);
  return THREE.MathUtils.lerp(RADIUS[i], RADIUS[i + 1], f - i);
}

/** One tube chunk for segment i, in that segment's local space,
 *  running a little past the next joint so bent tails stay unbroken. */
function chunkMesh(i) {
  const from = i / SEGMENTS;
  const to = Math.min((i + 1 + OVERLAP) / SEGMENTS, 1);
  const origin = TAIL_CURVE.getPoint(from);
  const pts = [];
  for (let k = 0; k <= 6; k++)
    pts.push(TAIL_CURVE.getPoint(from + (to - from) * k / 6).sub(origin));
  return bodyTube(pts, RADIUS.slice(i, i + 2), skinMat, {
    segments: 8, radial: 16,
    widthAt: WIDTH_AT, heightAt: HEIGHT_AT, bellyDir: V(0, -1, 0), uvScaleAt: UV_SCALE_AT
  });
}

/** Sharp spade tip: a flattened four-sided cone (diamond cross-section)
 *  reading as a crisp arrowhead, with two small horn spikes on top.
 *  Points along -z in its group; the wide base flares past the tail. */
function buildSpade() {
  const g = new THREE.Group();
  const geo = new THREE.ConeGeometry(0.27, 1.0, 4);
  geo.scale(1, 1, 0.5);                 // flatten the diamond cross-section
  tintByHeight(geo);
  const blade = new THREE.Mesh(geo, skinMat);
  blade.rotation.x = -Math.PI / 2;      // tip along -z
  blade.castShadow = true;
  g.add(blade);
  for (const s of [-1, 1]) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.15, 6), hornMat);
    spike.position.set(s * 0.07, 0.07, 0.1);
    spike.rotation.x = -Math.PI / 2 + 0.5;   // sweeps back over the blade
    spike.castShadow = true;
    g.add(spike);
  }
  return g;
}

export function buildTail() {
  const tailRoot = new THREE.Group();
  tailRoot.position.set(0, 0.4, -2.35);   // matches the raised tail end of the body curve

  const UP = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3(1, 0, 0);
  const tangent = new THREE.Vector3(), up = new THREE.Vector3();

  // segment chain along the curve; each seg sits where the previous ended
  const origins = [];
  const segs = [];
  let parent = tailRoot;
  for (let i = 0; i < SEGMENTS; i++) {
    const origin = TAIL_CURVE.getPoint(i / SEGMENTS);
    const seg = new THREE.Group();
    seg.position.copy(origin).sub(origins[i - 1] ?? new THREE.Vector3());
    seg.add(chunkMesh(i));
    parent.add(seg);
    parent = seg;
    origins.push(origin);
    segs.push(seg);
  }
  const localOf = (i, u) => TAIL_CURVE.getPoint(u).sub(origins[i]);
  const segIndexOf = u => Math.min(Math.floor(u * SEGMENTS), SEGMENTS - 1);

  // row of back spines shrinking toward the tip, sunk onto the surface
  for (let k = 0; k < SPINE_COUNT; k++) {
    const u = 0.06 + (k / (SPINE_COUNT - 1)) * 0.9;
    const i = segIndexOf(u);
    TAIL_CURVE.getTangent(u, tangent);
    up.crossVectors(right, tangent).normalize();
    const coneH = 0.3 - u * 0.2, coneR = 0.13 - u * 0.09;
    const surf = radiusAt(u) * HEIGHT_AT(u);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(coneR, coneH, 6), hornMat);
    sp.position.copy(localOf(i, u)).addScaledVector(up, surf * 0.92 + coneH * 0.4);
    sp.quaternion.setFromUnitVectors(UP, up);
    sp.rotateX(-0.35);                     // sweep the spine back along the tail
    sp.castShadow = true;
    segs[i].add(sp);
  }

  // lighter belly plates continuing along the underside
  for (let k = 0; k < PLATE_COUNT; k++) {
    const u = 0.08 + (k / (PLATE_COUNT - 1)) * 0.8;
    const i = segIndexOf(u);
    TAIL_CURVE.getTangent(u, tangent);
    up.crossVectors(right, tangent).normalize();
    const surf = radiusAt(u) * HEIGHT_AT(u);
    const shrink = 1 - u * 0.7;
    const plate = blob(0.16 * shrink, 2.4 - u * 0.8, 0.35, 1.5 - u * 0.4, bellyMat);
    const halfH = 0.16 * shrink * 0.35 * 0.5;
    // sink the scute so only a shallow band breaks the tail's surface
    plate.position.copy(localOf(i, u)).addScaledVector(up, -(surf - 0.01 - halfH));
    plate.rotation.x = -Math.atan2(tangent.y, tangent.z);   // lie along the tail
    segs[i].add(plate);
  }

  // spade tip capping the end of the last segment
  const spade = buildSpade();
  TAIL_CURVE.getTangent(1, tangent);
  spade.position.copy(localOf(SEGMENTS - 1, 1)).addScaledVector(tangent, 0.15);
  spade.quaternion.setFromUnitVectors(V(0, 0, -1), tangent);
  segs[SEGMENTS - 1].add(spade);

  return { group: tailRoot, segs };
}