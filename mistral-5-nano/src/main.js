// Emberwing: entry point. Builds the world in a fixed order and starts the loop.
//
// IMPORTANT: textures and props draw from one seeded random sequence (lib/random.js).
// Changing the order of the create* calls below, or adding random() calls before
// existing ones, changes how everything after it looks.
import * as THREE from 'three';
import { createScene, createRenderer, applyEnvironmentMap } from './core/renderer.js';
import { createCamera, createControls } from './core/camera.js';
import { createCameraRig } from './core/cameraRig.js';
import { collectColliders } from './core/cameraCollision.js';
import { createComposer } from './core/postprocessing.js';
import { createLights } from './core/lighting.js';
import { createSceneTextures } from './materials/sceneTextures.js';
import { createDragonMaterials } from './materials/dragonMaterials.js';
import { createSky } from './environment/sky.js';
import { createMountains } from './environment/mountains.js';
import { createClouds } from './environment/clouds.js';
import { createCliff } from './environment/cliff.js';
import { createVegetation } from './environment/vegetation.js';
import { createDragonGroup, createDragon } from './dragon/index.js';
import { createBreath } from './effects/breath.js';
import { createActions } from './animation/actions.js';
import { startLoop } from './animation/loop.js';
import { createStatus } from './ui/status.js';
import { bindControls, hideLoader } from './ui/controls.js';

// Renderer, camera, post-processing, lights
const scene = createScene();
const renderer = createRenderer();
applyEnvironmentMap(scene, renderer);
const camera = createCamera();
const controls = createControls(camera, renderer);
const composer = createComposer(renderer, scene, camera);
const lights = createLights(scene);

// Environment
const textures = createSceneTextures(renderer);
createSky(scene, textures);
createMountains(scene, textures);
const clouds = createClouds(scene, textures);
createCliff(scene, textures);
createVegetation(scene);

// Dragon
const dragonGroup = createDragonGroup(scene);
const materials = createDragonMaterials(renderer);
const dragon = createDragon(dragonGroup, materials);
const breath = createBreath(scene, textures, dragon);

// UI and animation
const clock = new THREE.Clock();
const status = createStatus();
const actions = createActions(clock, status.say);
const cameraRig = createCameraRig({ camera, controls, colliders: collectColliders(scene, dragonGroup) });
bindControls(actions, () => { cameraRig.reset(); status.say('Back to the cliff'); });

startLoop({ clock, cameraRig, camera, composer, lights, dragon, breath, clouds, actions, status, onFirstFrame: hideLoader });

addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);
  if(innerWidth<700)camera.position.set(10,6.5,18);
});

window.__ew={camera,controls,dragon,actions,THREE}; // TEMP-DEBUG
