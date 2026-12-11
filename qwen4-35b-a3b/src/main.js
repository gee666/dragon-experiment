import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildTorso } from './torso.js';
import { buildNeck } from './neck.js';
import { buildWings } from './wings.js';
import { buildLegs } from './legs.js';
import { buildTail } from './tail.js';
import { buildEnvironment } from './environment.js';
import { createFire } from './fire.js';
import { startAnimation } from './animation.js';
import { createPostFX } from './postfx.js';

/* ============================================================
   MAIN — renderer, scene, camera, controls, lights, review
   views, dragon assembly, UI wiring and resize handling.
============================================================ */

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;   // soft, penumbra-scaled sun shadows
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.4;   // postfx grade darkens midtones; lift to match the old look
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const FOG_COLOR = new THREE.Color(0xcf7a50);
scene.fog = new THREE.Fog(FOG_COLOR, 30, 160);

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 400);
camera.position.set(6.8, 2.3, 10.3);  // low and close: the dragon looms over the cliff edge

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 3.5, 0.4);     // aim up so the dragon reads against the glowing sky
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI * 0.55;
controls.minDistance = 4;
controls.maxDistance = 40;
controls.autoRotateSpeed = 0.7;

/* ---- review views: index.html?view=head|side|front|back|top ---- */
const VIEW_PRESETS = {
  head:  { cam: [2.3, 5.5, 5.4],   tgt: [0, 4.8, 1.95], minD: 0.5 },  // 3/4 front close-up
  side:  { cam: [10.5, 3.1, -1.5],  tgt: [0, 2.5, -1.3],  minD: 2 },
  front: { cam: [0, 3.2, 10.5],     tgt: [0, 2.8, -0.4],  minD: 2 },
  back:  { cam: [0, 3.2, -11.5],    tgt: [0, 2.8, -0.5],  minD: 2 },
  top:   { cam: [0, 13.5, -0.6],    tgt: [0, 1.2, -0.6],  minD: 2 }
};
const viewName = new URLSearchParams(location.search).get('view');
const REVIEW = !!(viewName && VIEW_PRESETS[viewName]);
if (REVIEW) {
  const v = VIEW_PRESETS[viewName];
  camera.position.set(v.cam[0], v.cam[1], v.cam[2]);
  controls.target.set(v.tgt[0], v.tgt[1], v.tgt[2]);
  controls.minDistance = v.minD;
  controls.enableDamping = false;   // no camera drift while reviewing
  controls.autoRotate = false;
  controls.update();
}

/* ---- lights: warm key from the sun, cool fill, bright rim ---- */
scene.add(new THREE.HemisphereLight(0x7482c4, 0x5f4536, 0.65));

const sunLight = new THREE.DirectionalLight(0xffb877, 3.0);   // key: matches the sun sprite
sunLight.position.set(-16, 17, -46);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -12; sunLight.shadow.camera.right = 12;
sunLight.shadow.camera.top = 12;  sunLight.shadow.camera.bottom = -12;
sunLight.shadow.camera.far = 80;
sunLight.shadow.bias = -0.0004;
sunLight.shadow.radius = 4;        // VSM blur: crisp near contact, softer farther out
sunLight.shadow.blurSamples = 16;
scene.add(sunLight);

const rimLight = new THREE.DirectionalLight(0x91a7ff, 1.2);   // cool rim from behind-right
rimLight.position.set(14, 9, -12);
scene.add(rimLight);

const fillLight = new THREE.DirectionalLight(0xa8bcee, 1.5);  // cool fill from the front
fillLight.position.set(10, 6, 16);
scene.add(fillLight);

/* ---- environment & fire ---- */
const env = buildEnvironment(scene);
const fire = createFire(scene);
const postfx = createPostFX(renderer, scene, camera, controls);

/* ---- assemble the dragon ---- */
const dragon = new THREE.Group();
scene.add(dragon);

const torso = buildTorso();
dragon.add(torso.group);

const neck = buildNeck();
torso.group.add(neck.group);

const wings = buildWings();
torso.group.add(wings.group);

const tail = buildTail();
torso.group.add(tail.group);

dragon.add(buildLegs().group);

/* ---- animation + UI ---- */
const animation = startAnimation({ scene, camera, controls, renderer, REVIEW, torso, neck, wings, tail, fire, env, render: postfx.render });

document.getElementById('btnFlap').addEventListener('click', () => animation.flap());
document.getElementById('btnFire').addEventListener('click', () => animation.breatheFire());
document.getElementById('btnOrbit').addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  postfx.resize(innerWidth, innerHeight);
});