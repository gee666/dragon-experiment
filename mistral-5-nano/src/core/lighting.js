import * as THREE from 'three';
import { SUN_COLOR, SUN_INTENSITY, keyLightDirection } from '../environment/sun.js';

// Golden hour: a strong warm key light from the low sun, which throws long shadows across the cliff top and
// rims every edge that faces it; cool blue sky light fills the shadows (with the sky reflections, renderer.js).
// sun and rim are returned because the wing membranes use their directions for translucency.
const SUN_DISTANCE = 30;                 // the shadow camera sits this far toward the sun from the cliff
const SHADOW = { size: 2048, halfWidth: 9, near: 12, far: 52, bias: -.0004, normalBias: .04 };
const SKY_FILL = { sky: 0x7d9fd6, ground: 0x4a3a2c, intensity: 2.4 };
// Cool light from the open sky opposite the sun, so the dragon's shadowed side stays readable and blue.
const RIM = { color: 0x8fb0e8, intensity: 4.2, position: [9, 7, 6] };
// Warm light bounced up from the sunlit rock below.
const BOUNCE = { color: 0xc08a5c, intensity: .35, position: [2, -6, 5] };

export function createLights(scene) {
  const hemi = new THREE.HemisphereLight(SKY_FILL.sky, SKY_FILL.ground, SKY_FILL.intensity);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(SUN_COLOR, SUN_INTENSITY);
  sun.position.copy(keyLightDirection).multiplyScalar(SUN_DISTANCE);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW.size, SHADOW.size);
  sun.shadow.camera.left = -SHADOW.halfWidth; sun.shadow.camera.right = SHADOW.halfWidth;
  sun.shadow.camera.top = SHADOW.halfWidth; sun.shadow.camera.bottom = -SHADOW.halfWidth;
  sun.shadow.camera.near = SHADOW.near; sun.shadow.camera.far = SHADOW.far;
  sun.shadow.bias = SHADOW.bias;
  sun.shadow.normalBias = SHADOW.normalBias;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(RIM.color, RIM.intensity);
  rim.position.set(...RIM.position);
  scene.add(rim);
  const bounce = new THREE.DirectionalLight(BOUNCE.color, BOUNCE.intensity);
  bounce.position.set(...BOUNCE.position);
  scene.add(bounce);
  return { hemi, sun, rim, bounce };
}
