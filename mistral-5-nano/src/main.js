// Emberwing: entry point. Builds the world in a fixed order and starts the loop.
//
// IMPORTANT: textures and props draw from one seeded random sequence (lib/random.js).
// Changing the order of the create* calls below, or adding random() calls before
// existing ones, changes how everything after it looks.
import { createScene, createRenderer, applyEnvironmentMap } from './core/renderer.js';
import { createCamera, createControls } from './core/camera.js';
import { createCameraRig } from './core/cameraRig.js';
import { collectColliders } from './core/cameraCollision.js';
import { createComposer } from './core/postprocessing.js';
import { createLights } from './core/lighting.js';
import { createSceneTextures } from './materials/sceneTextures.js';
import { createNoiseTexture } from './materials/noiseTexture.js';
import { createDragonMaterials } from './materials/dragonMaterials.js';
import { createSky } from './environment/sky.js';
import { createMountains } from './environment/mountains.js';
import { createCliff } from './environment/crag/index.js';
import { createVegetation } from './environment/vegetation/index.js';
import { createDragonGroup, createDragon } from './dragon/index.js';
import { createFireBreath } from './effects/fireBreath.js';
import { createFireLight } from './effects/fireLight.js';
import { createDust } from './effects/dust.js';
import { setGust } from './environment/vegetation/plantMaterials.js';
import { createActions } from './animation/actions.js';
import { startLoop } from './animation/loop.js';
import { skipRandom } from './lib/random.js';
import { createStatus } from './ui/status.js';
import { bindControls, hideLoader } from './ui/controls.js';

const OLD_MOUNTAIN_AND_CLOUD_DRAWS = 333;
const OLD_CLIFF_AND_PLANT_DRAWS = 6492;

// Renderer, camera, post-processing, lights
const scene = createScene();
const renderer = createRenderer();
const camera = createCamera();
const controls = createControls(camera, renderer);
const composer = createComposer(renderer, scene, camera);
const lights = createLights(scene);

// Environment. The sky, clouds, mountains, crag and plants use their own random sequences; the sprite clouds,
// mountain strips, cliff and plants they replaced drew numbers from the shared one here, which are skipped so the
// dragon stays put.
const textures = createSceneTextures(renderer);
const noiseTexture = createNoiseTexture();
const sky = createSky(scene, noiseTexture);
applyEnvironmentMap(scene, renderer, sky.environmentScene);
createMountains(scene, noiseTexture);
skipRandom(OLD_MOUNTAIN_AND_CLOUD_DRAWS);
const crag = createCliff(scene, noiseTexture);
createVegetation(scene, crag);
skipRandom(OLD_CLIFF_AND_PLANT_DRAWS);

// Dragon
const dragonGroup = createDragonGroup(scene);
const materials = createDragonMaterials(renderer, scene.environment);
const dragon = createDragon(dragonGroup, materials);
const fireBreath = createFireBreath(scene, { ...textures, noiseTexture }, dragon);
const fireLight = createFireLight(scene);
const dust = createDust(scene, { ...textures, noiseTexture }, crag);

// UI and animation
const status = createStatus();
const actions = createActions(status.say);
const cameraRig = createCameraRig({ camera, controls, colliders: collectColliders(scene, dragonGroup) });
bindControls(actions, () => { cameraRig.reset(); status.say('Back to the cliff'); });

startLoop({ renderer, cameraRig, camera, composer, lights, dragon, fireBreath, fireLight, dust, setGust, sky, actions, status, onFirstFrame: hideLoader });

addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);
  if(innerWidth<700)camera.position.set(10,6.5,18);
});
import { dragonLightUniforms } from "./materials/dragonLight.js";
window.__dbg = { scene, lights, renderer, materials, camera, controls, dragon, composer, dragonLightUniforms };
