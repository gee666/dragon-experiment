// Assembles the dragon. Build order matters (scene graph order), keep it as is.
import * as THREE from 'three';
import { createBody, bodyCtrl, NC } from './body.js';
import { createSpines } from './spines.js';
import { createLegs } from './legs.js';
import { createWings } from './wings.js';
import { createHead, createHeadDetails } from './head/index.js';

export function createDragonGroup(scene) {
  const dragon=new THREE.Group();dragon.position.set(0,.12,.15);scene.add(dragon);
  return dragon;
}

export function createDragon(dragon, M) {
  const bodyParts=createBody(dragon, M);
  const { updateSpikes }=createSpines(dragon, M, bodyParts);
  createLegs(dragon, M);
  const { wingParts, updateWingMembranes }=createWings(dragon, M);
  const { head, jaw, placeHead, updateHead }=createHead(dragon, M, bodyParts);
  const { blinkEyes, fireOrigin }=createHeadDetails(M, { head, jaw });
  return {
    group:dragon, bodyCtrl, NC, ...bodyParts, updateSpikes,
    wingParts, updateWingMembranes, head, jaw, placeHead, updateHead, blinkEyes, fireOrigin,
    membraneUniforms:M.membraneUniforms,
  };
}
