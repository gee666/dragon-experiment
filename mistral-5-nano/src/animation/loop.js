// The render loop. Owns the animation time (the sum of frame steps, capped so a stalled or hidden tab resumes
// smoothly): actions are started, posed and timed in this one timebase. Each frame the idle motion and the running
// actions build the target pose, the smoother eases the dragon toward it, then effects follow and the frame renders.
import * as THREE from 'three';
import { V3, smoothDamp } from '../lib/math.js';
import { createPoseSmoother, clearPose } from './pose.js';
import { createIdle } from './idle.js';
import { poseDragon } from './dragonPose.js';

const MAX_STEP = .04;                 // seconds; longer frames are slowed down rather than skipped through
const GUST_CENTRE = [0, -.6];         // where the wingbeat's wind blows out from (world x, z)
const GUST_RESPONSE = .12;            // seconds the grass takes to catch the wingbeat's wind

export function startLoop({ renderer, cameraRig, camera, composer, lights, dragon, fireBreath, fireLight, dust, setGust, sky, actions, status, onFirstFrame }) {
  const clock = new THREE.Clock(), smoother = createPoseSmoother(), idle = createIdle();
  const cues = { fire: 0, throatGlow: 0, mouthSmoke: 0, gust: 0 }, gust = { value: 0, velocity: 0 };
  const buffer = new THREE.Vector2(), _lv = V3(0, 0, 0);
  let time = 0, firstFrame = true;

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), MAX_STEP);
    time += dt;
    cameraRig.update(dt);

    actions.update(time);
    clearPose(smoother.target);
    for (const k in cues) cues[k] = 0;
    const claim = actions.apply(smoother.target, cues, time);
    idle.apply(smoother.target, time, dt, 1 - claim);
    smoother.update(dt);
    poseDragon(dragon, smoother.current, time, idle.flickAt);

    const halfHeight = renderer.getDrawingBufferSize(buffer).y / 2;
    fireBreath.update(dt, time, cues, halfHeight);
    fireLight.update(time, fireBreath.mouth, fireBreath.aim, cues);
    smoothDamp(gust, cues.gust, GUST_RESPONSE, dt);
    dust.update(dt, time, gust.value, halfHeight);
    setGust(gust.value, GUST_CENTRE[0], GUST_CENTRE[1]);

    dragon.membraneUniforms.uLight1.value.copy(_lv.copy(lights.sun.position).normalize().transformDirection(camera.matrixWorldInverse));
    dragon.membraneUniforms.uLight2.value.copy(_lv.copy(lights.rim.position).normalize().transformDirection(camera.matrixWorldInverse));
    sky.update(dt);
    status.update(dt, cues.fire > 0);
    composer.render();
    if (firstFrame) { firstFrame = false; onFirstFrame(); }
  }
  animate();
}
