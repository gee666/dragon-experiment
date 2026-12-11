import * as THREE from 'three';
import { skinTex, clawMat } from './materials.js';
import { V, blob, taperedTube } from './helpers.js';

/* ============================================================
   LEGS — the feet and shin armour of the four legs. The leg
   tubes themselves belong to the fused torso surface (see
   torso.js), so each leg grows out of the body as one skin;
   this module plants the feet on the rock and adds the shin
   plates, positioned from the ankle anchors the body surface
   tapers into. Returns { group }
============================================================ */

// Ankle points in dragon-root space, where the fused leg surface
// tapers into the foot (torso.js builds its leg chains to land here)
const FRONT_ANKLE = V(1.08, 0.27, 1.02);
const HIND_ANKLE = V(0.84, 0.29, -1.72);

// shin armour plate spots riding the fused shin surface (front forearm
// angles forward-down, hind shin angles back-down to the hock)
const FRONT_SHIN = [V(1.06, 1.05, 0.96), V(1.07, 0.78, 1.04)];
const HIND_SHIN = [V(0.835, 1.12, -1.32), V(0.84, 0.9, -1.45)];

// legs get the same scaly skin but with finer scales than the torso
const LEG_TEX_REPEAT = 3;
const legSkinMat = (() => {
  const map = skinTex.map.clone(); map.repeat.set(LEG_TEX_REPEAT, LEG_TEX_REPEAT); map.needsUpdate = true;
  const normalMap = skinTex.normalMap.clone(); normalMap.repeat.set(LEG_TEX_REPEAT, LEG_TEX_REPEAT); normalMap.needsUpdate = true;
  const roughnessMap = skinTex.roughnessMap.clone(); roughnessMap.repeat.set(LEG_TEX_REPEAT, LEG_TEX_REPEAT); roughnessMap.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    map, normalMap, roughnessMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughness: 1.0, metalness: 0.05, vertexColors: true, side: THREE.DoubleSide
  });
})();

const CLAW_GEO = new THREE.ConeGeometry(0.062, 0.32, 8);

/** One toe + curved dark claw, yawed around the ankle point. */
function addToe(leg, ankle, yaw) {
  const toe = new THREE.Group();
  toe.position.copy(ankle);
  toe.rotation.y = yaw;
  const base = V(0, -0.08, 0.02), mid = V(0, -0.07, 0.26), tip = V(0, -0.14, 0.46);
  toe.add(taperedTube([base, mid, tip], [0.11, 0.085, 0.055], legSkinMat, { segments: 8, radial: 8 }));
  const claw = new THREE.Mesh(CLAW_GEO, clawMat);
  claw.position.set(0, -0.2, 0.54);
  claw.rotation.x = Math.PI / 2 + 0.7;   // points forward-down, tip digs into the rock
  claw.castShadow = true;
  toe.add(claw);
  leg.add(toe);
}

/** Broad foot: pad, armour plates on top, four front toes and one back toe. */
function addFoot(leg, ankle) {
  const pad = blob(0.2, 1.7, 0.6, 1.8, legSkinMat);
  pad.position.copy(ankle).add(V(0, -0.09, 0.1));
  leg.add(pad);
  for (const s of [-0.09, 0.09]) {
    const plate = blob(0.11, 1.1, 0.55, 1.5, legSkinMat);
    plate.position.copy(ankle).add(V(s, 0.02, 0.08));
    leg.add(plate);
  }
  for (const yaw of [-0.55, -0.18, 0.18, 0.55]) addToe(leg, ankle, yaw);
  addToe(leg, ankle, Math.PI);           // single back toe
}

/** One foot planted at an ankle, with its shin armour plates. */
function buildFoot(ankle, shinSpots, side) {
  const leg = new THREE.Group();
  leg.position.copy(ankle);
  leg.rotation.z = side * 0.06;          // feet planted wide apart
  for (const spot of shinSpots) {
    const plate = blob(0.13, 1, 1.35, 0.55, legSkinMat);
    plate.position.copy(spot).sub(ankle);
    leg.add(plate);
  }
  addFoot(leg, V(0, 0, 0));
  return leg;
}

export function buildLegs() {
  const group = new THREE.Group();
  for (const s of [1, -1]) {
    const front = buildFoot(V(s * FRONT_ANKLE.x, FRONT_ANKLE.y, FRONT_ANKLE.z), FRONT_SHIN, s);
    group.add(front);
    const hind = buildFoot(V(s * HIND_ANKLE.x, HIND_ANKLE.y, HIND_ANKLE.z), HIND_SHIN, s);
    group.add(hind);
  }
  return { group };
}