import * as THREE from 'three';
import { skinMat, hornMat } from './materials.js';
import { V, blob, bodyTube } from './helpers.js';
import { buildHead } from './head.js';

/* ============================================================
   NECK — one smooth, muscular tube that flares out of the
   shoulders, swells at the throat and tapers into the head.
   Returns { group, head } where head is the handle from buildHead()
============================================================ */

export function buildNeck() {
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.95, 1.3);   // root sits at the top of the chest, between the shoulders

  // rises out of the TOP-FRONT of the body: first point sunk deep inside
  // the upper chest, then arching up between the shoulder tops and
  // forward into the head, leaving the chest clear below
  // an S-curve: throat bows forward at the base, leans back mid-length,
  // then sweeps forward again so the head is carried high and proud
  const neckCurve = new THREE.CatmullRomCurve3([
    V(0, -0.75, -0.55), V(0, -0.1, -0.15), V(0, 0.55, 0.3),
    V(0, 1.15, 0.38), V(0, 1.7, 0.12), V(0, 2.15, 0.3), V(0, 2.4, 0.62)
  ]);
  const radii = [0.64, 0.52, 0.42, 0.35, 0.31, 0.27, 0.25];
  const neck = bodyTube(neckCurve, radii, skinMat, {
    widthAt: t => 1 + 0.16 * Math.exp(-(t * t) / 0.05),   // gently broad base merging into the shoulders
    throatAt: t => 0.5 * Math.sin(Math.PI * THREE.MathUtils.clamp((t - 0.05) / 0.85, 0, 1)),
    bellyDir: V(0, 0, 1),                                  // the throat faces forward
    uvScaleAt: a => 1.1 + 0.5 * Math.sin(a)                // bigger plates on the back of the neck, fine at the throat
  });
  neckGroup.add(neck);

  const right = new THREE.Vector3(1, 0, 0);
  const tangent = new THREE.Vector3(), side = new THREE.Vector3();

  // ridge spines along the back of the neck, feeding into the body's spine row
  for (let i = 0; i < 8; i++) {
    const t = 0.22 + i * 0.1;
    const P = neckCurve.getPoint(t);
    neckCurve.getTangent(t, tangent);
    side.crossVectors(right, tangent).normalize().negate();  // back of the neck
    const r = neck.userData.radiusAt(t) - 0.02;
    const sp = new THREE.Mesh(
      new THREE.ConeGeometry(0.08 - i * 0.007, 0.34 - i * 0.03, 6), hornMat);
    sp.position.set(P.x + side.x * r, P.y + side.y * r, P.z + side.z * r);
    sp.rotation.x = -0.55;
    sp.castShadow = true;
    neckGroup.add(sp);
  }

  // subtle throat plates in matching skin tone so the throat reads as one
  // continuous surface instead of a pale bib; they start above the chest
  // junction so no plate lands on the body flank
  for (let i = 0; i < 5; i++) {
    const t = 0.32 + i * 0.12;
    const P = neckCurve.getPoint(t);
    neckCurve.getTangent(t, tangent);
    side.crossVectors(right, tangent).normalize();           // front/throat side
    const r = neck.userData.radiusAt(t) * 0.85;
    const p = blob(0.14 + i * 0.032, 1.6, 0.35, 1.6, skinMat);
    p.position.set(P.x, P.y + side.y * r, P.z + side.z * r);
    p.rotation.x = -Math.atan2(tangent.y, tangent.z);        // lie along the neck
    neckGroup.add(p);
  }

  const head = buildHead();
  head.group.position.copy(neckCurve.getPoint(1));
  head.group.scale.setScalar(1.18);   // bigger head to suit the large body
  neckGroup.add(head.group);

  return { group: neckGroup, head };
}