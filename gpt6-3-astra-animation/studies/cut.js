'use strict';
// Bake into the same 96 Hz cache used by the cameras, ship tracks
// and contact probes. Keep the study pages independent of the edit.
function installStudies(){
 prepareRescue();
 const launch=trajectory.map(q=>({...q}));
 const dive=trajectory.map(q=>({...q}));
 buildLaunch(launch,31,7.625);
 buildDive(dive,46,3.75);
 const dock=trajectory[Math.round(38.5*Hz)].x-launch[Math.round(38.5*Hz)].x;
 for(let i=0;i<trajectory.length;i++){
  const s=i/Hz,q=trajectory[i];
  q.rudder=0;q.mixRig=0;q.diveMix=0;q.diveLoad=0;
  q.arm=0;q.tip=0;q.effort=0;q.reach=0;
  const air=s>=46;
  const w=air?smooth(46.06,46.91,s)*(1-smooth(49.42,49.73,s))
             :smooth(31,31.19,s)*(1-smooth(38.27,38.62,s));
  if(!w)continue;
  const src=air?dive[i]:launch[i];
  // Align the low point with the burning cutter. Come off the loop
  // tangent before asking the pressure-limited dive to take over.
  if(air){
   src.x+=-476.9;
   src.z=q.z;
   src.y-=.29;
   const bend=envelope(46.9,47.86,s,.42);
   src.tilt-=.22*bend;
   src.gazePitch+=.23*envelope(47.76,48.6,s,.38)-.36*bend;
   src.eyeLift+=.47*envelope(47.48,48.29,s,.32)-.31*bend;
   src.hip-=.17*envelope(47.51,48.29,s,.33);
   q.diveMix=w;
  }else{
   src.x+=dock+.65*(38.5-s);
   src.z=q.z;
   // The continuous underwater ascent carries the muzzle out before
   // the first spread. The next shot is referenced to the same path.
   const emerge=1-smooth(31.14,31.81,s);
   src.y+=.33-4.47*emerge;
   src.v+=.65;
   src.tilt+=.36*emerge;
   src.eyeLift+=.59*envelope(38.07,38.63,s,.21);
  }
  for(const key of ['x','y','z','v','vy','head','tilt','bank','angle','angleRate','flex','load',
    'span','submerged','wet','scapula','breast','hip','eyeLift','gazePitch','bow','distalWater',
    'streamline','rudder','tailWet','tailDrag','pitchMemory','glide','diveLoad']){
   q[key]=mix(q[key],src[key]??0,w);
  }
  // Stay on the unwrapped phase branch, so a blend cannot add a beat.
  const turns=air?24:15;
  q.stroke=mix(q.stroke,src.stroke+turns*TAU,w);
  q.mixRig=w;q.arm=src.arm;q.tip=src.tip;q.effort=src.effort;q.reach=src.reach;
 }
}
function rescueTime(t){
 return clamp((t-157.23)*2.17,0,8.25);
}
