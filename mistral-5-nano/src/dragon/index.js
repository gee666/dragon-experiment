// Assembles the dragon. Build order matters (scene graph order), keep it as is.
import * as THREE from 'three';
import { createBody, bodyCtrl, NC, HIPS, RINGS, RADIAL, ringRestT } from './body.js';
import { createSpines } from './spines.js';
import { createTailTip } from './tailTip.js';
import { createLegs } from './legs/index.js';
import { createWings } from './wings/index.js';
import { createHead, createHeadDetails, neckSocket } from './head/index.js';
import { createBodySkin } from '../materials/bodySkin.js';

export function createDragonGroup(scene) {
  const dragon=new THREE.Group();dragon.position.set(0,.12,.15);scene.add(dragon);
  return dragon;
}

export function createDragon(dragon, M) {
  const bodyParts=createBody(dragon);
  const { updateSpikes }=createSpines(dragon, M, bodyParts);
  const { updateTailTip }=createTailTip(dragon, M, bodyParts);
  const legStubs=createLegs(dragon, bodyParts);
  const { wingParts, updateWingMembranes }=createWings(dragon, bodyParts.probe);
  // Weld the body around the limb roots, then paint its skin for the finished surface.
  for(const stub of [...legStubs,...wingParts.map(w=>w.shoulder)])bodyParts.addJoint(stub);
  bodyParts.body.userData.build(bodyParts.bodyPath(0));
  const bodySkin=createBodySkin({ body:bodyParts.body, RINGS, RADIAL, ringRestT, folds:bodyParts.folds, jointDistance:bodyParts.jointDistance });
  bodyParts.body.material=bodySkin;
  const { head, jaw, placeHead, updateHead }=createHead(dragon, { ...M, bodySkin }, bodyParts);
  bodyParts.joinHead(neckSocket(RADIAL));
  const { blinkEyes, fireOrigin }=createHeadDetails(M, { head, jaw });
  return {
    group:dragon, bodyCtrl, NC, HIPS, ...bodyParts, updateSpikes, updateTailTip,
    wingParts, updateWingMembranes, head, jaw, placeHead, updateHead, blinkEyes, fireOrigin,
    membraneUniforms:M.membraneUniforms,
  };
}
