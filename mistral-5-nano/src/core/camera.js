import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export const homeCamera = new THREE.Vector3(7.6, 4.3, 10.2);
export const homeTarget = new THREE.Vector3(.6, 2.7, -.4);
const MIN_ORBIT_RADIUS = .3;   // close-ups of eyes, teeth and claws; cameraRig keeps the camera out of surfaces
const MAX_ORBIT_RADIUS = 29;
const FAR_PLANE = 12000;      // the sky dome and the most distant mountains lie within this

export function createCamera() {
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, FAR_PLANE);
  camera.position.copy(homeCamera);
  return camera;
}

export function createControls(camera, renderer) {
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(homeTarget);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  controls.minDistance = MIN_ORBIT_RADIUS;
  controls.maxDistance = MAX_ORBIT_RADIUS;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = Math.PI * 0.54;
  controls.update();
  return controls;
}

export function resetView(camera, controls) {
  camera.position.copy(homeCamera); controls.target.copy(homeTarget); controls.update();
}
