import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';

// Ambient occlusion counts a sample as occluded when the surface in front of it is between these depths (m).
// SSAOPass takes them as fractions of the camera's depth range, so they are converted below.
const AO_KERNEL_RADIUS = 12;
const AO_MIN_DEPTH = .36;
const AO_MAX_DEPTH = 21.6;
// Bloom: the sun, its glow and the brightest sunlit edges bleed softly into their surroundings.
const BLOOM = { strength: .35, radius: .6, threshold: 1 };

export function createComposer(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const ssao = new SSAOPass(scene, camera, innerWidth, innerHeight);
  const depthRange = camera.far - camera.near;
  ssao.kernelRadius = AO_KERNEL_RADIUS;
  ssao.minDistance = AO_MIN_DEPTH / depthRange;
  ssao.maxDistance = AO_MAX_DEPTH / depthRange;
  // Thin double-sided skin (wing membranes) must be in the depth it measures from, seen from either side.
  ssao.normalMaterial.side = THREE.DoubleSide;
  composer.addPass(ssao);
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), BLOOM.strength, BLOOM.radius, BLOOM.threshold);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  return composer;
}
