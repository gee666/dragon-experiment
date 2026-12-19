// The three triggered actions. Each one stores its start time; the animation loop reads them.
export function createActions(clock, say) {
  const state={flapStart:-10,fireStart:-10,roarStart:-10};
  function flap(){state.flapStart=clock.getElapsedTime();say('Wings unfurling');}
  function fire(){state.fireStart=clock.getElapsedTime();say('Ember breath');}
  function roar(){state.roarStart=clock.getElapsedTime();state.fireStart=clock.getElapsedTime()+.18;say('A low, rolling roar');}
  return { state, flap, fire, roar };
}

// Durations and envelopes of the actions at time t.
export function actionPhase(state, t) {
  const fireT=t-state.fireStart,fireActive=fireT>=0&&fireT<3.1;
  const roarT=t-state.roarStart,roaring=roarT>=0&&roarT<1.8;
  const flapT=t-state.flapStart;let flapA=0,env=0;
  if(flapT>=0&&flapT<2.8){const p=flapT/2.8;env=Math.sin(p*Math.PI);flapA=Math.sin(p*Math.PI*4)*.6*env;}
  const lunge=fireActive?Math.min(1,fireT*3)*Math.min(1,(3.1-fireT)*3):0,rear=roaring?Math.sin(Math.min(1,roarT/1.8)*Math.PI):0;
  return { fireActive, roaring, roarT, flapA, env, lunge, rear };
}
