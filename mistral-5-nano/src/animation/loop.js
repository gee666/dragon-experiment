// The render loop: advances time, poses the dragon, runs effects and renders through the composer.
import { V3 } from '../lib/math.js';
import { actionPhase } from './actions.js';
import { poseDragon } from './dragonPose.js';
import { updateClouds } from '../environment/clouds.js';

export function startLoop({ clock, cameraRig, camera, composer, lights, dragon, breath, clouds, actions, status, onFirstFrame }) {
  let elapsed=0,firstFrame=true;
  const _lv=V3(0,0,0);
  function animate() {
    requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);elapsed+=dt;const t=elapsed;
    cameraRig.update(dt);
    const phase=actionPhase(actions.state,t);
    poseDragon(dragon,t,phase);
    if(phase.fireActive)breath.emitFire(dt);else breath.stopFire();
    breath.emitSmoke(dt,phase.fireActive?2.2:.28);
    breath.updateParticles(dt);
    breath.updateFireLight(t,phase.fireActive,phase.roaring);
    dragon.membraneUniforms.uLight1.value.copy(_lv.copy(lights.sun.position).normalize().transformDirection(camera.matrixWorldInverse));
    dragon.membraneUniforms.uLight2.value.copy(_lv.copy(lights.rim.position).normalize().transformDirection(camera.matrixWorldInverse));
    updateClouds(clouds,dt);
    status.update(dt,phase.fireActive);
    composer.render();
    if(firstFrame){firstFrame=false;onFirstFrame();}
  }
  animate();
}
