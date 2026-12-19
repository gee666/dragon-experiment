// Head assembly. createHead builds the skull, jaw, mouth, teeth and nape and keeps the head on the neck;
// createHeadDetails adds eyes, horns, the cheek frill and the point fire is breathed from.
import * as THREE from 'three';
import { V3 } from '../../lib/math.js';
import { createSkull, skullSurface } from './skull.js';
import { createJaw } from './jaw.js';
import { createMouth } from './mouth.js';
import { createNape } from './nape.js';
import { createTeeth } from './teeth.js';
import { createEyes } from './eyes.js';
import { createHorns } from './horns.js';
import { createFrill } from './frill.js';
import { createHeadSkin } from './headScales.js';

const NECK_ATTACH = [0, .03, -.2];         // point of the skull that sits on the end of the neck
const FIRE_ORIGIN = [0, -.02, skullSurface.z1];

export function createHead(dragon, bodyMaterials, { body }) {
  const M = { ...bodyMaterials, ...createHeadSkin(bodyMaterials.limbSkin) };
  const head = new THREE.Group(); head.rotation.order = 'YXZ'; dragon.add(head);
  createSkull(head, M);
  const jaw = createJaw(head, M);
  const updateMouth = createMouth(head, jaw, M);
  createTeeth(head, jaw, M);
  const updateNape = createNape(dragon, M, body);
  // Called every frame after the neck, head and jaw are posed.
  function updateHead() { updateMouth(); updateNape(); }

  const headOffset = V3(...NECK_ATTACH), _offset = V3(0, 0, 0);
  function placeHead(neckEnd) { _offset.copy(headOffset).applyQuaternion(head.quaternion); head.position.copy(neckEnd).sub(_offset); }
  return { head, jaw, placeHead, updateHead };
}

export function createHeadDetails(M, { head, jaw }) {
  const blinkEyes = createEyes(head, M);
  createHorns(head, M);
  createFrill(head, jaw, M);
  const fireOrigin = new THREE.Object3D(); fireOrigin.position.set(...FIRE_ORIGIN); head.add(fireOrigin);
  return { blinkEyes, fireOrigin };
}
