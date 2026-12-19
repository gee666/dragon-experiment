// Wings: the skeleton (skeleton.js) with membrane panels stretched between its bones (membrane.js): three between
// the fingers, one in front of the arm, and one from the last finger back to the flank. The rear panel is
// re-stretched every frame because the flank does not move with the wing. Every panel sags, and billows and
// flutters with the wing's motion through the air.
import * as THREE from 'three';
import { V3 } from '../../lib/math.js';
import { curvePts } from '../../lib/sweep.js';
import { createSkeleton, ROOT, ELBOW, WRIST } from './skeleton.js';
import { createMembranePanel, EDGE } from './membrane.js';
import { createChart } from './chart.js';
import { createWingArmSkin, createWingFingerSkin } from '../../materials/wingSkin.js';
import { createClawMaterial } from '../../materials/toeSkin.js';
import { paintWingMembrane } from '../../materials/wingMembraneMap.js';
import { createWingMembraneMaterial } from '../../materials/wingMembrane.js';

const WING_SCALE = 1.2;
const SHOULDER = [.4, 2.6, .3];                 // wing root, dragon coordinates (+x side)
const ROWS = 40, COLS = 28;                     // membrane grid: along the panels, across them
const REFERENCE_FINGER = 1;                     // the finger skin is painted on this finger
// The front membrane's free edge from the wrist back to the shoulder, and where the rear membrane meets the flank
// (dragon coordinates, +x side).
const LEADING_EDGE = [V3(.8, 1.1, .05), V3(.1, .15, .05)];
const FLANK = [.62, 1.72, -1.55];
// Panel shapes: how far the free end is pulled in towards `toward`, and the sag at rest (wing units).
const FINGER_PANEL = { toward: WRIST, scallop: .34, billow: .1 };
const FRONT_PANEL = { toward: ELBOW, scallop: 0, billow: .03 };
const REAR_PANEL = { toward: ELBOW, scallop: .2, billow: .06 };
// Motion: the skin lags behind the wing, bulging back by `drag` per unit of speed across it, springing back with
// the given stiffness and damping; flutter grows with speed (per unit speed, at most maxFlutter) and dies down over
// `settle` seconds. Below `still` (sag and flutter, wing units) a panel is at rest and is not re-shaped.
const MOTION = { drag: .02, stiffness: 55, damping: 6, maxSag: .14, flutterGain: .006, maxFlutter: .025, settle: .6, still: .002, maxStep: .05 };

const _inverse = new THREE.Matrix4(), _flank = V3(0, 0, 0), _shift = V3(0, 0, 0), _centre = V3(0, 0, 0), _normal = V3(0, 0, 0), _velocity = V3(0, 0, 0);

function createWing(dragon, s, clawMaterial) {
  const wing = new THREE.Group();
  wing.position.set(s * SHOULDER[0], SHOULDER[1], SHOULDER[2]); wing.scale.set(s * WING_SCALE, WING_SCALE, WING_SCALE);
  dragon.add(wing); wing.updateMatrix();
  const skeleton = createSkeleton(wing, ROWS, clawMaterial), edges = skeleton.fingerEdges;
  const flankAt = () => _flank.set(s * FLANK[0], FLANK[1], FLANK[2]).applyMatrix4(_inverse.copy(wing.matrix).invert());

  // The rear panel's held edge runs wrist - elbow - shoulder - flank; only its stretch past the shoulder follows the flank.
  const restFlank = flankAt().clone(), rearEdge = curvePts([WRIST, ELBOW, ROOT, restFlank], ROWS);
  const restRear = rearEdge.map(p => p.clone()), towardRoot = rearEdge.map(p => p.distanceTo(restFlank));
  const pastRoot = ROOT.distanceTo(restFlank), followFlank = towardRoot.map(d => Math.max(0, 1 - d / pastRoot));

  const panel = (edgeKinds, k, A, B, shape) => ({ panel: createMembranePanel(wing, null, { rows: ROWS, cols: COLS, edges: edgeKinds, seed: 31 + k }), A, B, shape,
    sag: 0, sagSpeed: 0, flutter: 0, last: null, still: true, motion: { sag: 0, flutter: 0, time: 0 } });
  const fingerPanel = { a: EDGE.held, b: EDGE.held, end: EDGE.free };
  const panels = [
    ...[0, 1, 2].map(k => panel(fingerPanel, k, edges[k], edges[k + 1], FINGER_PANEL)),
    panel({ a: EDGE.free, b: EDGE.held, end: EDGE.held }, 3, curvePts([WRIST, ...LEADING_EDGE], ROWS), curvePts([WRIST, ELBOW, ROOT], ROWS), FRONT_PANEL),
    panel(fingerPanel, 4, edges[3], rearEdge, REAR_PANEL),
  ];
  for (const p of panels) { p.panel.place(p.A, p.B, p.shape); p.panel.measure(p.A, p.B); p.restCentre = p.panel.centre(); }

  // Called every frame after the wing has been posed.
  function update(t, dt) {
    wing.updateMatrix();
    _shift.subVectors(flankAt(), restFlank);
    rearEdge.forEach((p, i) => p.copy(restRear[i]).addScaledVector(_shift, followFlank[i]));
    for (const p of panels) {
      _centre.copy(p.restCentre).applyMatrix4(wing.matrix);
      if (p.last && dt > 0) {
        _velocity.subVectors(_centre, p.last).divideScalar(dt);
        _normal.copy(p.panel.normal).transformDirection(wing.matrix);
        const target = -MOTION.drag * _velocity.dot(_normal);
        p.sagSpeed += (MOTION.stiffness * (target - p.sag) - MOTION.damping * p.sagSpeed) * dt;
        p.sag = THREE.MathUtils.clamp(p.sag + p.sagSpeed * dt, -MOTION.maxSag, MOTION.maxSag);
        const flutter = Math.min(MOTION.maxFlutter, MOTION.flutterGain * _velocity.length());
        p.flutter += (flutter - p.flutter) * Math.min(1, dt / MOTION.settle);
      }
      p.last = (p.last || V3(0, 0, 0)).copy(_centre);
      // The rear panel follows the flank every frame; the others only while they move (and once more as they stop).
      const still = Math.abs(p.sag) < MOTION.still && Math.abs(p.sagSpeed) < MOTION.still && p.flutter < MOTION.still;
      if (still && p.still && p.B !== rearEdge) continue;
      p.still = still;
      p.motion.sag = still ? 0 : p.sag; p.motion.flutter = still ? 0 : p.flutter; p.motion.time = t;
      p.panel.place(p.A, p.B, p.shape, p.motion);
    }
  }
  return { wing, s, skeleton, panels, update, shoulder: { object: wing, ...skeleton.stub, ra: skeleton.stub.ra * WING_SCALE, rb: skeleton.stub.rb * WING_SCALE } };
}

// Skins and membrane maps are painted once, on one wing at rest; the other wing is its mirror image.
function dressWings(wings) {
  const [reference] = wings, { skeleton } = reference;
  const armSkin = createWingArmSkin(skeleton.arm.surface, skeleton.upper, WING_SCALE);
  const fingerSkin = createWingFingerSkin(skeleton.fingers[REFERENCE_FINGER].surface, WING_SCALE);
  const chart = createChart(reference.panels.flatMap(p => p.panel.outline()), skeleton.upper, skeleton.fingerEdges[0][ROWS].clone().sub(WRIST));
  const toUV = line => line.map(p => chart.toUV(p.x, p.y, p.z));
  const line = (panel, kind) => [[panel.edges.a, panel.column(0)], [panel.edges.b, panel.column(panel.cols)], [panel.edges.end, panel.row(panel.rows)]]
    .filter(([k]) => k === kind).map(([, pts]) => toUV(pts));
  const maps = paintWingMembrane(reference.panels.map(({ panel }) => ({ outline: toUV(panel.outline()), held: line(panel, EDGE.held), free: line(panel, EDGE.free) })), chart.size);
  const membrane = createWingMembraneMaterial(maps, chart.size);
  for (const w of wings) {
    w.skeleton.arm.mesh.material = w.skeleton.thumb.material = armSkin;
    for (const f of w.skeleton.fingers) f.mesh.material = fingerSkin;
    for (const { panel } of w.panels) { panel.mapUV(chart.toUV); panel.mesh.material = membrane; }
  }
}

export function createWings(dragon) {
  const clawMaterial = createClawMaterial();
  const wingParts = [-1, 1].map(s => createWing(dragon, s, clawMaterial));
  dressWings(wingParts);
  let lastTime = null;
  function updateWingMembranes(t) {
    const dt = lastTime === null ? 0 : Math.min(MOTION.maxStep, t - lastTime);
    lastTime = t;
    for (const w of wingParts) w.update(t, dt);
  }
  return { wingParts, updateWingMembranes };
}
