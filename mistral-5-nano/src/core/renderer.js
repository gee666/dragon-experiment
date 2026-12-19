import * as THREE from 'three';
import { NEAR_FOG } from '../environment/atmosphere.js';

const EXPOSURE = 1.35;
const REFLECTION_STRENGTH = 1.3;      // how much the sky shows in reflections and fills the shadows
const REFLECTION_BLUR = .04;
const REFLECTION_FAR = 20000;         // the sky dome must fit inside the cube camera that captures it

export function createScene() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(NEAR_FOG.color, NEAR_FOG.density);
  return scene;
}

export function createRenderer() {
  const renderer = new THREE.WebGLRenderer({ antialias:true, powerPreference:'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPOSURE;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.body.prepend(renderer.domElement);
  return renderer;
}

// Image-based light from the sky itself: warm toward the sun, blue overhead, dark land below. It fills the
// shadows on the dragon and the cliff and shows in the reflections (clearcoat on scales, claws, eyes).
export function applyEnvironmentMap(scene, renderer, skyScene) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(skyScene, REFLECTION_BLUR, .1, REFLECTION_FAR).texture;
  scene.environmentIntensity = REFLECTION_STRENGTH;
  pmrem.dispose();
}
