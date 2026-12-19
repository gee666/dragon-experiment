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
// The neck runs into the skull a little inside its surface (fraction of the skull's cross-section there).
const SOCKET_INSET = .97;

export function createHead(dragon, bodyMaterials, { body }) {
  const M = { ...bodyMaterials, ...createHeadSkin() };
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

// The skull's cross-section through the point that sits on the neck, as offsets (x, y) from that point in head
// coordinates: socketAt(j, out) for vertex j of `radial` around the neck (0 on top, a quarter turn on +x).
export function neckSocket(radial) {
  const t = (NECK_ATTACH[2] - skullSurface.z0) / (skullSurface.z1 - skullSurface.z0);
  return (j, out) => {
    const p = skullSurface.evaluate(t, j / radial * 2 * Math.PI);
    out[0] = p[0] * SOCKET_INSET; out[1] = (p[1] - NECK_ATTACH[1]) * SOCKET_INSET;
    return out;
  };
}
