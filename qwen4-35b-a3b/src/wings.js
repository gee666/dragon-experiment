import * as THREE from 'three';
import { skinTex, clawMat, membraneMat } from './materials.js';
import { V, blob, taperedTube } from './helpers.js';

/* ============================================================
   WINGS — a bat-like wing: muscular scaly arm from the shoulder,
   elbow, forearm, wrist with a hooked thumb claw, four tapering
   fingers with knuckle bumps, and sagging scalloped membrane
   panels that attach along the body side down to the hip.
   Attach the returned group to the torso.
   Returns { group, left, right, rigs } — the animation module needs
   the individual wings for flapping and each wing's elbow/wrist rig
   for the folding upstroke.
============================================================ */

// wing skin: the same scales but tight and nearly smooth, so the long
// fingers read as bony digits rather than scaly caterpillars
const wingSkinMat = (() => {
  const map = skinTex.map.clone(); map.repeat.set(4.5, 4.5); map.needsUpdate = true;
  const normalMap = skinTex.normalMap.clone(); normalMap.repeat.set(4.5, 4.5); normalMap.needsUpdate = true;
  const roughnessMap = skinTex.roughnessMap.clone(); roughnessMap.repeat.set(4.5, 4.5); roughnessMap.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    map, normalMap, roughnessMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 1.0, metalness: 0.05, vertexColors: true, side: THREE.DoubleSide
  });
})();

// wing membrane copy with vertex colours: skin darkens toward the finger
// bones and lightens in the translucent middle of each panel
const wingMembraneMat = membraneMat.clone();
wingMembraneMat.vertexColors = true;

/* skeleton landmarks, right wing in local space (shoulder near origin) */
const SHOULDER = V(0, 0.1, -0.2);
const ELBOW    = V(1.8, 0.8, -0.75);
const WRIST    = V(3.6, 0.55, -1.2);
const FINGER_TIPS = [
  V(5.45, 0.25, -2.0),     // leading finger
  V(4.9, -1.05, -2.1),
  V(3.5, -2.05, -1.8),
  V(2.0, -2.5, -1.3)     // little finger
];
/* membrane attachment points on the body side, down to the hip */
const HIP_LOW = V(-0.2, -1.0, -1.0);   // tucked inside the torso so the hind membrane never gaps

/* knuckle-bumped finger profile: alternate thicker/thinner rings */
const FINGER_RADII = [0.11, 0.14, 0.085, 0.105, 0.075, 0.09, 0.055, 0.062, 0.014];

/** Curved ray of N+1 points from WRIST to a finger tip, bowed backwards
 *  and sagging slightly, like a real wing digit under membrane weight. */
function fingerRay(tip, bow = 0.26) {
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const p = new THREE.Vector3().lerpVectors(WRIST, tip, t);
    p.z -= Math.sin(t * Math.PI) * bow;
    p.y -= Math.sin(t * Math.PI) * bow * 0.35;
    pts.push(p);
  }
  return pts;
}

/** Straight ray between two landmarks with a slight backward bow. */
function straightRay(a, b, bow = 0.05) {
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const p = new THREE.Vector3().lerpVectors(a, b, t);
    p.z -= Math.sin(t * Math.PI) * bow;
    pts.push(p);
  }
  return pts;
}

function buildWing() {
  const wing = new THREE.Group();

  /* --- articulation: the elbow lifts the forearm, the wrist curls the
         fingers. Folding on the upstroke relaxes the membrane, spreading
         again on the downstroke catches air. Both joints sit at the
         natural bone bends so the same geometry folds without seams. --- */
  const elbow = new THREE.Group();
  elbow.position.copy(ELBOW);
  const wrist = new THREE.Group();
  wrist.position.copy(WRIST).sub(ELBOW);
  wing.add(elbow);
  elbow.add(wrist);
  const toElbow = ELBOW.clone().negate();
  const toWrist = WRIST.clone().negate();

  /* --- arm: thick muscular upper arm with a bicep swell, bony sinewy
         forearm, knuckle joints and a hooked thumb claw at the wrist --- */
  wing.add(taperedTube(
    [SHOULDER, V(0.6, 0.3, -0.32), V(1.15, 0.55, -0.55), V(1.55, 0.72, -0.68), ELBOW],
    [0.32, 0.46, 0.36, 0.24, 0.17], wingSkinMat, { segments: 14, radial: 12 }));

  const elbowKnuckle = blob(0.19, 1, 1, 1, wingSkinMat);
  elbowKnuckle.position.copy(ELBOW);
  wing.add(elbowKnuckle);

  const foreArm = taperedTube(
    [ELBOW, V(2.2, 0.68, -0.9), V(2.9, 0.62, -1.05), WRIST],
    [0.16, 0.125, 0.1, 0.075], wingSkinMat, { segments: 12, radial: 10 });
  foreArm.position.copy(toElbow);
  elbow.add(foreArm);

  const wristKnuckle = blob(0.12, 1, 1, 1, wingSkinMat);
  wristKnuckle.position.copy(WRIST).sub(ELBOW);
  elbow.add(wristKnuckle);

  // hooked thumb claw at the wrist
  const thumb = taperedTube(
    [WRIST, V(3.92, 0.34, -1.02), V(4.02, 0.1, -0.82)],
    [0.065, 0.036, 0.01], clawMat, { segments: 8, radial: 8 });
  thumb.position.copy(toWrist);
  wrist.add(thumb);

  /* --- fingers: tapering, knuckle-bumped, pointed with small claws --- */
  const fingerRays = FINGER_TIPS.map(tip => fingerRay(tip));
  const up = new THREE.Vector3(0, 1, 0);
  FINGER_TIPS.forEach((tip, i) => {
    const pts = fingerRays[i];
    const bone = taperedTube(pts, FINGER_RADII, wingSkinMat, { segments: 18, radial: 8 });
    bone.position.copy(toWrist);
    wrist.add(bone);
    const dir = new THREE.Vector3().subVectors(tip, pts[7]).normalize();
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.26, 8), clawMat);
    claw.position.copy(tip).addScaledVector(dir, 0.11).add(toWrist);
    claw.quaternion.setFromUnitVectors(up, dir);
    claw.castShadow = true;
    wrist.add(claw);
  });

  /* --- membrane: sagging panels with scalloped trailing edges --- */

  /** Membrane panel between two rays from the wrist. The outer edge is a
   *  quadratic bezier between the fingertips, control pulled toward the
   *  wrist — soft concave scallops, not straight lines. Panels billow
   *  backwards like loose leather between the fingers. */
  function membranePanel(rayA, rayB, scallop, sag) {
    const N = rayA.length - 1, M = 10;
    const a = rayA[N], b = rayB[N];
    const ctrl = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5).lerp(WRIST, scallop);
    const pos = [], uvs = [], col = [], idx = [];
    const base = new THREE.Vector3(), edge = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      for (let j = 0; j <= M; j++) {
        const v = j / M;
        base.lerpVectors(rayA[i], rayB[i], v);
        const w0 = (1 - v) * (1 - v), w1 = 2 * (1 - v) * v, w2 = v * v;
        edge.set(
          a.x * w0 + ctrl.x * w1 + b.x * w2,
          a.y * w0 + ctrl.y * w1 + b.y * w2,
          a.z * w0 + ctrl.z * w1 + b.z * w2);
        p.lerpVectors(base, edge, Math.pow(u, 1.6));
        // soft billow plus gentle leather wrinkles across the panel
        p.z -= Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * sag;
        p.z += Math.sin(u * 9 + v * 4) * Math.sin(v * Math.PI) * 0.035 * (0.4 + u);
        pos.push(p.x, p.y, p.z);
        uvs.push(u, v);
        const shade = 0.68 + 0.32 * Math.sin(v * Math.PI);
        col.push(shade, shade * 0.97, shade * 0.94);
      }
    }
    for (let i = 0; i < N; i++)
      for (let j = 0; j < M; j++) {
        const q = i * (M + 1) + j, r = q + M + 1;
        idx.push(q, r, q + 1, r, r + 1, q + 1);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, wingMembraneMat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  // leading-edge panel bounded by the arm bones instead of a single ray
  const armRay = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    armRay.push(t < 0.5
      ? new THREE.Vector3().lerpVectors(SHOULDER, ELBOW, t * 2)
      : new THREE.Vector3().lerpVectors(ELBOW, WRIST, (t - 0.5) * 2));
  }
  const hipRay = straightRay(WRIST, HIP_LOW, 0.06);

  // leading-edge membrane split at the elbow. The inner half is fully
  // static (upper arm against a shoulder-to-wrist line) so the fold can
  // never tear it off the body; the outer half spans forearm to finger
  // and overlaps the big finger panel a little so the wrist curl never
  // opens a seam along the shared edge.
  const chestRay = straightRay(SHOULDER, WRIST, 0.05);
  const leadInner = membranePanel(armRay.slice(0, 6), chestRay.slice(0, 6), 0.10, 0.10);
  wing.add(leadInner);
  const leadOuterB = fingerRays[0].slice(0, 6)
    .map((p, i) => p.clone().lerp(fingerRays[1][i], 0.14));
  const leadOuter = membranePanel(armRay.slice(5), leadOuterB, 0.10, 0.10);
  leadOuter.position.copy(toElbow);
  elbow.add(leadOuter);

  // finger and hind panels ride the wrist so they curl with the fingers
  const fingerPanels = [
    membranePanel(fingerRays[0], fingerRays[1], 0.52, 0.24),  // big
    membranePanel(fingerRays[1], fingerRays[2], 0.50, 0.26),  // outer
    membranePanel(fingerRays[2], fingerRays[3], 0.46, 0.22),  // panels
    membranePanel(fingerRays[3], hipRay, 0.38, 0.16)          // hind, to the hip
  ];
  for (const panel of fingerPanels) {
    panel.position.copy(toWrist);
    wrist.add(panel);
  }

  return { wing, elbow, wrist };
}

export function buildWings() {
  const group = new THREE.Group();

  const { wing: rightWing, elbow: rightElbow, wrist: rightWrist } = buildWing();
  rightWing.position.set(0.6, 0.65, 0.1);
  rightWing.rotation.set(0.05, 0.55, 0.6);   // raised, swept back over the shoulders
  group.add(rightWing);

  const { wing: leftWing, elbow: leftElbow, wrist: leftWrist } = buildWing();
  leftWing.scale.x = -1;
  leftWing.position.set(-0.6, 0.65, 0.1);
  leftWing.rotation.set(0.05, -0.55, -0.6);
  group.add(leftWing);

  const rigs = {
    right: { elbow: rightElbow, wrist: rightWrist },
    left: { elbow: leftElbow, wrist: leftWrist }
  };
  return { group, left: leftWing, right: rightWing, rigs };
}