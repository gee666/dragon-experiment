// Eyes in the sockets the skull wraps around them: glossy eyeball and blinking lids.
// When open the lids hide under the skin of the socket; a blink rolls them out over the ball.
import * as THREE from 'three';
import { lerp } from '../../lib/math.js';
import { withColor } from '../../lib/geometry.js';
import { EYE_POSITION, EYE_RADIUS, LID_WRAP, eyeBasis } from './eyeSocket.js';

const LID_RADIUS = (EYE_RADIUS + LID_WRAP) / 2;
// Each lid is a cap around the top or bottom of the eye that rolls about the eye's horizontal axis.
// cover: polar angle of the cap; open/shut: roll angle with the eye open (hidden under the skin) and shut.
const UPPER_LID = { cover: 1.25, open: -.35, shut: .9 };
const LOWER_LID = { cover: 1.0, open: .25, shut: -.45 };
const LID_SIDE_OVERLAP = .35;     // lids reach this far past the eye corners, under the skin

// Front part of a spherical cap: the back half would only ever sit inside the head.
function lid(material, thetaStart, thetaLength) {
  const shell = new THREE.Mesh(withColor(new THREE.SphereGeometry(LID_RADIUS, 28, 12, -LID_SIDE_OVERLAP, Math.PI + 2 * LID_SIDE_OVERLAP, thetaStart, thetaLength)), material);
  shell.castShadow = true;
  return shell;
}

export function createEyes(head, M) {
  const lids = [];
  const ballGeometry = new THREE.SphereGeometry(1, 32, 24);
  {
    // Planar UVs facing +z so the iris texture looks straight out of the socket.
    const p = ballGeometry.attributes.position, uv = ballGeometry.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * .5 + .5, p.getY(i) * .5 + .5);
  }
  for (const side of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.set(side * EYE_POSITION[0], EYE_POSITION[1], EYE_POSITION[2]);
    const { ex, ey, ez } = eyeBasis(side);
    eye.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex, ey, ez)); head.add(eye);
    const ball = new THREE.Mesh(ballGeometry, M.eyeMat); ball.scale.setScalar(EYE_RADIUS);
    const upperLid = lid(M.limbSkin, 0, UPPER_LID.cover), lowerLid = lid(M.limbSkin, Math.PI - LOWER_LID.cover, LOWER_LID.cover);
    eye.add(ball, upperLid, lowerLid);
    lids.push({ upperLid, lowerLid });
  }
  // amount: 0 = open, 1 = shut.
  function blinkEyes(amount) {
    for (const { upperLid, lowerLid } of lids) {
      upperLid.rotation.x = lerp(UPPER_LID.open, UPPER_LID.shut, amount);
      lowerLid.rotation.x = lerp(LOWER_LID.open, LOWER_LID.shut, amount);
    }
  }
  blinkEyes(0);
  return blinkEyes;
}
