import * as THREE from 'three';

// Lighting is a low, warm sun against a cool sky.
// sun and rim are returned because the wing membranes use their directions for translucency.
export function createLights(scene) {
  const hemi = new THREE.HemisphereLight(0xb6cbd1, 0x4a4438, 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd3a0, 3.8);
  sun.position.set(-7, 11, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -10; sun.shadow.camera.right = 10;
  sun.shadow.camera.top = 10; sun.shadow.camera.bottom = -10;
  sun.shadow.camera.near = 0.5; sun.shadow.camera.far = 40;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x7faaca, 1.4);
  rim.position.set(6, 7, -9);
  scene.add(rim);
  const faceFill = new THREE.DirectionalLight(0xe2c6a5, .7);
  faceFill.position.set(3, 4, 10);
  scene.add(faceFill);
  return { hemi, sun, rim, faceFill };
}
