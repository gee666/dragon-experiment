'use strict';
// The local rig stays in centimetres, including its shadow camera and fire volume.
// Only the flight frame moves. All navigation, scenery and wake history use metres.
const duration=170,loopStart=43;
// Source time is shared by the simulation and shaders. The cut list
// changes only the exposed frames; no simulation is restarted at a cut.
// The hunt now plays as one continuous pursuit, with the two sides
// of the blue cutter coverage joined at the top of the last breach.
const reels=[[0,30.65],[74.79,85.43],[91.14,99.12],[31.29,49.41],
 [109.68,112.84],[61.99,67.86],[143.43,163.05]];
// A short high-frame-rate insert on the takeoff and the turn. Integrate
// shutter duration against source seconds so entry and exit have no cut.
const edit=[];
for(const [a,b] of reels){
 let elapsed=0;
 const samples=[];
 for(let i=0;i<=Math.round((b-a)*100);i++){
  const s=a+i*.01;
  samples.push(elapsed);
  elapsed+=.01*(1-.18*envelope(31.62,35.74,s,.48)+.22*envelope(46.59,48.91,s,.49)
    -.07*envelope(42.9,43.91,s,.39)+.36*envelope(44.29,45.91,s,.48)-.29*envelope(45.88,47.19,s,.41)
    +.47*envelope(151.5,153.49,s,.36)+.25*envelope(154.29,156.51,s,.4)+.86*envelope(157.16,161.15,s,.36));
 }
 edit.push({a,b,samples,length:samples.at(-1)});
}
const runningTime=edit.reduce((t,e)=>t+e.length,0);
function sourceTime(time){
 for(const {a,b,samples,length} of edit){
  if(time<length){
   let lo=0,hi=samples.length-1;
   while(hi-lo>1){const i=(lo+hi)>>1;if(samples[i]>time)hi=i;else lo=i;}
   return min(b,a+.01*(lo+(time-samples[lo])/(samples[hi]-samples[lo])));
  }
  time-=length;
 }
 return reels.at(-1)[1]+time;
}
const entries=[24,71.72,83.48], launches=[34.9,76.22,100.12];
const waterHits=entries.flatMap((a,i)=>[a,launches[i]]);
// Navigation marks for the pilot's altitude and lateral steering. The
// actual path, including launch, is integrated in dynamics.js.
const course=[
 [-4,10,-5],[0,7,0],[2.78,4.8,2],[3.47,6.04,1.8],[4.26,5.42,1.6],[5.05,6.84,.94],[6,6,0],[8,4.1,-1],[10,6,0],[13,9,8],[16,13,15],[19,8,7],
 [21.3,5,1],[22.63,8,-1.4],[23.48,4.52,-2],[24,0,-2.4],[24.49,-2.56,-2.5],[25.2,-3.17,-2.6],[26.9,-8.73,0],
 [29,-11,4],[31,-10,8],[32.47,-9.62,7],[33.54,-6.27,6],[34.9,1,5],[37.5,2.5,3],[39.68,8,0],
 [40.21,10.42,-2],[42.5,6,-7],[43,5.8,-8],[51,5.8,-8],
 [51.33,5.42,-8],[52.21,9.94,-8],[54,13,-6],[57,7,6],[60,4.3,9],[62.65,14.1,1],[64.04,10,-3],[65.44,4.8,-5],[66,5,-5.9],[66.92,12,-5],[68.3,15,-2],
 [70.16,8.39,11],[70.95,5.83,13],[71.72,0,14],[72.29,-3.31,14],[72.99,-5.35,13],[73.94,-7.03,12],
 [74.8,-6.25,11],[76.22,1,10],[79.44,8.4,6],[80.52,10.24,2],[81.94,10.1,-2],[83.48,0,-5],
 [84.02,-3.1,-5.36],[84.68,-3.77,-5.18],[86.55,-11,-4],[90,-18,7],[93,-13,16],[96,-15,9],[97.73,-12,0],
 [98.61,-6.25,-5],[100.12,1,-6],[103.42,10,-9],[104,13.55,-10],[107,9,-7],
 [111,5,6],[113.8,5.46,10],[115,9,9],[117,14,4],[119.3,17,-3],[120.26,14,-6],[121.25,19,-9],[122.35,18,-13],[124,9,-20],[127,5,-8],[130,4,3],[133,8,9],[136,5,0],
 [139,7,-7],[142,15,-4],[146,20,11],[149.5,10,6],[151.45,6.8,4],[152.3,6.12,3],[153.07,11.1,2],[153.6,10.58,1],[154.44,14.35,-2],[155,13.9,-5],[156,17,-11],[160,23,-51],[165,33,-108],[170,39,-166],[172,40,-188]
];
// Hermite interpolation with extrema flattened, so a low pass can't overshoot.
function track(keys,t){
 let i=0;while(i<keys.length-2&&keys[i+1][0]<t)i++;
 const a=keys[max(i-1,0)],b=keys[i],c=keys[i+1],d=keys[min(i+2,keys.length-1)];
 const span=c[0]-b[0],u=clamp((t-b[0])/span);
 return b.slice(1).map((v,j)=>{
  j++;const s=(v-a[j])*(c[j]-v)>0?(c[j]-a[j])/(c[0]-a[0]):0;
  const e=(d[j]-c[j])*(c[j]-v)>0?(d[j]-v)/(d[0]-b[0]):0;
  return mix(v,c[j],u*u*(3-2*u))+span*u*(1-u)*((1-u)*s-u*e);
 });
}
function smooth(a,b,t){const u=Math.min(1,Math.max(0,(t-a)/(b-a)));return u*u*(3-2*u)}
function envelope(a,b,t,r=1){return smooth(a,a+r,t)*smooth(b,b-r,t)}
// Integrate drag and sculling as distance, not as an offset to the camera.
function rollAt(s){
 return TAU*(smooth(16.78,19.36,s)-smooth(67.11,69.77,s)+smooth(116.94,119.18,s)-smooth(121.46,123.27,s)-smooth(145.61,147.12,s));
}
// Sample the four dominant terms of the ocean shader at the keel.
const waveTrain=[[.36,-.933,19.4,.49,1],[.71,-.704,12.7,.287,4.7],[-.16,-.987,8.3,.183,2],[.52,-.854,5.45,.112,5.1]];
function swellHeight(x,z,t){
 let h=0;
 for(const [dx,dz,len,amp,phase] of waveTrain){
  const k=TAU/len;
  h+=amp*sin((x*dx+z*dz)*k-sqrt(9.81*k)*t+phase);
 }
 return h;
}
// Meeting time, beam offset, sailing speed, livery. Sailors face the passing dragon.
// Index, time and sign of each pass also drive the deck choreography.
const fleet=[[8,9,3.65,0],[12.7,-8,3.2,2],[40.2,-11.6,3.3,1],[61,10,2.9,0],[63.6,-14,3.1,2],
 [96.28,59,2.4,2],[107.45,48,3,1],[127,12.6,3.8,2],[131,-11,3.2,0],[138.4,-9,3,1],[149.7,-14.7,3.6,3]];
const attacks=[[12.7,1,0,25],[40.2,2,1,22],[63.6,4,1,24],[149.7,10,1,33]];
function fireRate(i){return i===4?1.82:i===10?1.61:i===2?1.32:1.42}
const alarm=[8.52,13.25,40.72,59.76,64.1,100.52,106.52,126.27,129.11,138.93,150.23];
function strikePoint(cue,s){
 const [,i,hit]=cue;
 if(i===4)return localDeck(i,s,-.82,3.24,0);
 if(i===10)return localDeck(i,s,1.42,2.18,.09);
 if(hit)return localDeck(i,s,.18,4.84,.44);
 // The swept end nearly catches the stern, then overshoots as
 // the crew heels away. Keep churning the last patch after shutoff.
 const p=shipAt(i,s);
 p.z+=12.37-5.08*envelope(12.84,14.64,s,.83);
 p.x+=1.57-4.8*smooth(13.2,14.49,s);
 p.y=0;
 return p;
}
// Azimuth, elevation, camera range, lead in metres, vertical aim relative to the dragon.
const shots=[
 [0,.38,.15,20,3,-.9],[3,.68,.32,21,4,-1.6],[5.9,1.16,.45,23,4,-1.9],
 [8.55,-.39,.21,20,0,-1],[12,-1.05,.42,25,-2,-3],[15,-.38,.13,20,1,0],[18,.62,-.12,21,1,0],
 [21,1.97,.31,19,3,-1],[23.7,2.69,.24,21,3,-1],[26.7,3.23,-.08,19,3,0],[30,4.32,-.26,16,3,0],
 [33,5.79,-.23,16,2,.3],[36.6,6.37,-.02,21,2,.2],[38.7,6.12,-.24,23,0,-2.7],[42,7.02,.33,24,0,-1],
 [45,6.8,.06,35,0,0],[47,6.55,-.06,38,0,0],[49,6.93,.13,32,0,0],[50.46,7.07,.25,23.5,0,-.75],[52,6.52,.07,19,1,0],
 [56,6.65,.36,23,3,-2],[60,7.75,.46,23,3,-1.6],[62,6.56,.35,22,4,-2],[66,6.75,.23,21,3,-2],
 [70,6.16,-.14,20,1,0],[73,6.0,.19,19,1,-1],[75.6,6.28,0,18,1,0],[78,6.53,-.18,21,0,-1.8],
 [81,6.65,.27,20,2,-1],[83,6.56,.31,21,2,0],[87,14.32,-.04,20,4,0],[91,15.44,-.32,18,3,0],
 [95,16.59,.17,17,2,0],[98,17.63,-.19,18,2,0],[100.5,18.92,.02,23,1,0],[103,18.56,-.32,26,-1,-3],
 [107,18.99,.21,19,1,0],[112,19.53,.13,16,1,0],[116,20.42,.04,18,1,0],[120,21.47,-.17,19,0,0],
 [123,22.53,.51,23,2,-2],[126,23.76,.74,26,4,-2],[130,24.85,.25,18,1,-1],[133,25.74,.28,22,2,-1],
 [137,26.88,.23,21,2,-1],[141,27.98,.05,19,2,0],[145,29.5,-.31,23,0,0],[149,30.9,-.09,20,3,0],
 [153,31.12,.03,20,2,0],[156,10*Math.PI+.38,.15,20,3,-.9]
];
// Key a loaded upstroke, a fast drive and a longer recovery. At a breach
// the shoulders break the surface at full extension. Lift follows the drive.
const drives=[0,2.65,4.18,8.45,10.71,12.3,18.95,21.54,
 34.9,36.11,37.33,38.53,40.19,42.67,43.99,45.22,46.4,47.77,49.38,50.97,52.27,
 55.4,59.95,61.21,65.65,67.02,69.12,76.22,77.55,78.67,79.93,
 100.12,101.45,102.57,103.83,110,113.64,115.22,116.54,120.15,123.44,126,130,133,136,138.4,141.6,146.3,149.4,152.14,153.49,154.91,157.25,160.4,165,170];
// Phase is unwrapped and monotonically increasing. A wet wing meets the
// water at phase 2.1, stalls there, then unloads into a quick recovery.
function strokeTrack(){
 const keys=[];
 let phase=0;
 for(let n=0;n<drives.length-1;n++){
  const a=drives[n],b=drives[n+1];
  const beats=max(1,Math.round((b-a)/2.22));
  for(let j=0;j<beats;j++){
   const t=mix(a,b,j/beats),len=(b-a)/beats;
   keys.push([t,phase+.2]);
   if(launches.some(h=>abs(t-h)<.001)){
    keys.push([t+.28,phase+2.02],[t+.49,phase+2.02],[t+.88,phase+3.51],[t+1.16,phase+4.78]);
   }else if(launches.some(h=>t-h>1.2&&t-h<2.56)){
    keys.push([t+.31,phase+1.83],[t+.68,phase+3.41],[t+len*.82,phase+4.93]);
   }else{
    keys.push([t+.27*len,phase+1.85],[t+.51*len,phase+3.45],[t+.81*len,phase+4.92]);
   }
   phase+=TAU;
  }
 }
 keys.push([duration,phase+.2]);return keys;
}
let beats;
function stroke(s){
 beats??=strokeTrack();
 const power=max(...drives.filter(h=>h>0&&h<160).map(h=>envelope(-.51,1.19,s-h,.42)));
 return [power,track(beats,s)[0]];
}
const hunts=[29.37,78.42,90.31,96.55];
function riseAt(state){return -100*state.breast}
function posture(state,s){
 if(state.flightFold!==undefined)return {roll:0,paddle:0,tuck:0,fold:state.flightFold,pull:0};
 const roll=rollAt(s)-.61*envelope(160.17,162.82,s,1.21);
 const dive=s<60?0:s<81?1:2;
 const paddle=envelope(entries[dive]+.46,launches[dive]-1.14,s,.58)*(1-(state.mixRig||0));
 const tuck=max(envelope(17.21,18.29,s,.45)*.42,envelope(145.47,147.19,s,.58)*.92);
 const free=1-(state.diveMix||0);
 const fold=max(1-state.span,.86*free*envelope(45.68,46.91,s,.31));
 return {roll,paddle,tuck,fold,pull:free*envelope(46.56,48.11,s,.42)};
}
function navigate(t){
 // The action has a finite score. The ocean, weather and flight rig
 // continue on the real clock in the closing shot until the viewer pauses.
 const s=clamp(t,0,duration),state=readState(trajectory,s);
 backbone.solve(s,state);
 const p=new T.Vector3(state.x,state.y,state.z);
 const {bank,head:heading,stroke:b,submerged:swim}=state;
 const {roll,paddle,tuck,fold,pull}=posture(state,s);
 const [power]=stroke(s);
 U.rowing.value.set(paddle,state.scull,state.wet,tuck);
 const u=s-closeTo(launches,s);
 U.runStep.value.set(runStride(u,state.v),surfaceStride(u,p.y));
 // Centimetres in the skin shader; positive here means up.
 U.trunk.value.set(100*(state.hip-state.breast),100*state.scapula,
  100*(state.eyeLift-state.breast),state.gazePitch);
 U.swimBend.value.set(state.distalWater,state.streamline,state.steer,0);
 U.strain.value.set(state.bow,state.tailWet,clamp(state.tailDrag/12),state.rudder);
 const glide=max(fold,state.glide);
 U.inertia.value.set(state.angle,state.flex,state.angleRate,state.press);
 // After the wreck the dragon banks in a wide arc behind the survivors.
 if(t>154.16){
  const u=t-154.16,arc=min(PI,.7*u),leave=max(0,u-PI/.7);
  p.copy(route(154.16));
  p.x+=-19*sin(arc)+15*leave;
  p.z+=-19*(1-cos(arc))-7*leave;
  p.y-=.35*min(10,u);
 }
 const pose=new T.Quaternion().setFromEuler(new T.Euler(bank+roll,heading,-state.tilt,'YZX'));
 U.origin.value.copy(p);U.basis.value.setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(pose));
 const glance=fleet.reduce((a,[at,off])=>a+Math.sign(off)*envelope(at-3,at+1.1,s,1.4),0);
 U.action.value.set(glide,fold,swim,bank);
 const nearest=hunts.reduce((a,x)=>abs(x-s)<abs(a-s)?x:a);
 const dt=s-nearest,catching=nearest===96.55;
 const snapTime=nearest===78.42?dt+.02:dt;
 const bite=envelope(-.72,.16,snapTime,.23)*smooth(.16,-.04,snapTime);
 const thrust=catching?smooth(-.38,-.16,dt)*(1-smooth(-.13,.08,dt)):envelope(-.44,.51,snapTime,.34);
 const gulp=catching?envelope(.81,1.64,dt,.28)-.33*envelope(1.6,1.93,dt,.135):0;
 const clampBite=track([[-1,0],[-.49,.21],[-.29,1],[-.206,.97],[-.137,.18],[.41,.21],[.72,.18],[1.04,.63],[1.29,.52],[1.55,.02],[1.89,0]],dt)[0];
 U.snap.value=catching?clampBite:bite;
 U.hunt.value.set(thrust,catching?gulp-.19*envelope(-.15,.23,dt,.13):-envelope(.17,.96,dt,.35),dt,catching?1:0);
 U.effort.value.set(power,pull,roll-rollAt(s-.41),max(fold,tuck,abs(sin(roll)),pull));
 const seek=envelope(90.16,92.46,s,.53);
 U.gaze.value.set(glance+.18*swim*sin(2.2*s)+seek*.97*sin((s-90.7)*3.84),.3*swim+.74*abs(glance)+.9*envelope(20,24,s)+1.57*envelope(78.12,81.41,s,.47)-seek*.36);
 // Attention leads the body. Check the harmless miss, flinch toward
 // the cutter that just fired and glance back on the last wingbeat.
 const lookBack=envelope(14.52,16.43,s,.56);
 const threat=envelope(38.18,39.99,s,.36)+.61*envelope(110.8,113.,s,.61);
 const parting=envelope(159.77,161.71,s,.68);
 U.gaze.value.x-=1.34*lookBack+.93*threat+1.45*parting;
 U.gaze.value.y+=.52*lookBack+.38*parting+.62*threat;
 // Track the warning round down under the wing, then look back
 // along its line to the cutter. The intake precedes the reply.
 const startle=envelope(38.08,38.67,s,.25);
 U.gaze.value.y+=1.88*startle;
 U.gaze.value.x+=.44*startle;
 U.snap.value=max(U.snap.value,.26*envelope(15.24,15.86,s,.27),.59*startle);
 U.beat.value=b+max(0,t-duration)*1.57;
 // The mass is above the nominal shoulder line on recovery, below it
 // on loading. Tail muscles respond later than the breast.
 U.rise.value=riseAt(state,pull);
 U.recoil.value.set(state.tilt-state.pitchMemory,state.vy,state.v,state.load);
 const cue=attacks.filter(a=>s>a[0]-.84).at(-1);
 const rate=cue?fireRate(cue[1]):1;
 const directed=cue?(s-cue[0])*rate:100;
 const manualAge=time-ignition;
 const timed=cue&&directed<manualAge&&directed<4.55;
 U.breath.value=timed?directed:manualAge;
 U.aim.value.set(0,0,0,0);
 if(timed){
  const q=strikePoint(cue,s).sub(p).applyQuaternion(pose.clone().invert());
  const aim=envelope(-1.03,3.22,directed,.73);
  U.gaze.value.lerp(new T.Vector2(clamp(Math.atan2(q.z,-q.x)*2,-1.9,1.9),clamp((.49+Math.atan2(q.y-1,-q.x))/.34,-1.1,1.32)),aim);
  U.aim.value.set(q.x*100,q.y*100,q.z*100,1);
 }
 let hit=-10;for(const event of waterHits)if(s>=event-1.63)hit=event;
 const impact=route(hit);U.impact.value.set(impact.x,impact.z,s-hit,route(hit+.1).y>impact.y?1:-1);
 if(state.mixRig){
  const k=state.mixRig;
  U.strokeRig.value.set(k,state.arm,state.tip,state.effort);
  U.swimBend.value.w=state.diveMix*state.reach;
  const phase=s-(study?34:31);
  U.runStep.value.set(1.1+state.reach*PI,state.diveMix?0:k*envelope(3.96,6.33,phase,.34));
  if(study){
   U.gaze.value.set(0,0);U.aim.value.w=0;U.breath.value=-100;U.snap.value=0;
  }else if(s<40){
   U.impact.value.set(trajectory[31*Hz+40].x,p.z,s-31.41,1);
   U.hunt.value.set(0,0,-8,0);
  }
 }else U.strokeRig.value.set(0,0,0,0);
 updateWorld(s,p);
 return {s,p,heading,pose};
}
// Cut on action. The sea camera is already set up outside the water when
// the snout arrives, and stays on the entry until the splash folds over.
function entryHold(h){return h===entries[2]?.35:.8}
function submerged(s){
 if(s>=31.21&&s<=38.46)return false;
 return waterHits.some((start,i)=>i%2===0&&s>start+entryHold(start)&&s<waterHits[i+1]-(i===4?.85:1.44));
}
function coverage(s,p,eye,look){
 function setup(x,y,z,dx,dy,dz){
  look.set(x,y,z);eye.copy(look).add(new T.Vector3(dx,dy,dz));
 }
 if(s<6.62){
  const k=smooth(.42,6.62,s);
  setup(-2.9,6-p.y,-.65,-20+34*k-5.4*sin(k*PI),2+6*k-4.2*sin(k*PI),11.34+5*sin(k*PI));
  return;
 }
 if(s>=16.72&&s<22.14){
  const k=smooth(16.72,21.88,s),h=envelope(16.72,20.71,s,1.37);
  setup(-1.5+1.17*h,11.2-p.y-6.35*k+1.34*h,0,-3.38-4.21*h+8*k,2.4-.64*h,22.7-4.63*h);
  const dive=smooth(21.05,22.14,s);
  look.lerp(new T.Vector3(3,-.9,0),dive);
  eye.lerp(new T.Vector3(6.4,4.8-p.y,18.6),dive);
  return;
 }
 // Hold the framing on the first splashdown. Pick up the chase
 // again as the wings catch, without leaving the body screen-locked.
 if(s>=31.21&&s<38.46){
  const back=route(34.58).sub(p);
  const shelf=smooth(31.81,32.86,s)*(1-smooth(34.96,37.11,s));
  const clear=smooth(36.19,38.07,s);
  const x=mix(-1.8,back.x*.74,shelf),y=3.21+2.2*clear;
  setup(x,y-p.y,0,-5.92-1.48*shelf,2.44-y+.53*clear,16.75+1.44*shelf+1.66*clear);
  return;
 }
 const event=waterHits.find((h,i)=>i%2?s>=h-(i===5?.85:1.44)&&s<h+(i===1?3.56:i===3?1.37:3.79):s>=h-1.86&&s<=h+entryHold(h));
 if(event){
  const u=s-event,out=launches.includes(event);
  if(out){
   // Lock the horizon through the heave and the fall.
   const lift=1.43+max(0.,p.y-3.24)*.64;
   const side=event===76.22?1:0;
   const lag=1.47*sin(u*2.48)-.76*smooth(1.,3.2,u);
   const back=event===100.12?1.35:0;
   setup(.41*lag+back,lift-p.y,0,-7.35+side*11.+2.18*smooth(1.35,3.18,u),3.28+2.67*smooth(1.21,3.28,u)-lift,12.3+side+2.7*smooth(1.35,3.,u));
   if(event===76.22){
    const rise=smooth(76.12,77.61,s);
    setup(-3.52,1.62-p.y,0,8.+1.9*rise,2.9-1.3*rise,15.33);
    // Come level with the jaw without resetting the distance to the fish.
    const chase=smooth(76.58,77.59,s);
    look.lerp(new T.Vector3(-4.35,2.6-p.y,0),chase);
    eye.lerp(new T.Vector3(-4.97,4.06-p.y,14.4),chase);
   }
  }else{
   const steep=event===entries[2],lift=max(1.25,p.y-.9);
   if(steep){
    const k=smooth(81.62,83.45,s);
    setup(-1.65+4.5*k,1.56+5.63*(1-k)-p.y,0,6.2+7.5*k,1.46+8.5*k,17.6-5.5*k);
    return;
   }
   setup(clamp(-u*2,-2,3),lift-p.y,0,3.4,4.8-lift,18.6);
  }
  return;
 }
 if(s>=38.46&&s<42.95){
  // One take from the muzzle flash through the spray and the answer.
  const q=shipAt(2,s).sub(p);
  const k=smooth(38.47,41.97,s);
  const along=mix(.4,.64,k);
  const y=mix(5.38,6.47,smooth(38.42,39.82,s))-1.74*smooth(41.32,42.71,s);
  setup(q.x*along,y-p.y,q.z*.43,-5.7,4.-2.14*k,17.2+.62*abs(q.x));
  return;
 }
 if(submerged(s)){
  const second=s>80;
  if(s>91.13&&s<99.28){
   const angle=.48+.12*cos((s-95.)*1.83);
   const k=envelope(94.23,98.64,s,.78);
   const a=-angle-.31;
   const lead=4.08+1.88*(1-smooth(96.37,97.12,s));
   const d=mix(17.,8.06,k)+1.83*(1-smooth(96.08,96.61,s));
   setup(-lead*cos(angle),.62,-lead*sin(angle),d*sin(a),.28,d*cos(a));
   const lag=envelope(95.46,97,s,.52)*(s-96.23)*2.9;
   look.x+=lag;eye.x+=lag;
   // Start on the search. The quarry cuts across the foreground
   // while Astra is looking away. Rise with the school to reveal
   // the turn, then come back to the jaw without a cut.
   const wide=smooth(91.18,93.38,s);
   const pos=new T.Vector3(-2.22-.52*wide,.63,2.5-3.88*wide);
   const follow=new T.Vector3(-4.17,2.6,6.3).lerp(new T.Vector3(-3.6,8.5,8.7),wide);
   const shift=1-smooth(94.93,96.34,s);
   look.lerp(pos,shift);
   eye.lerp(pos.add(follow),shift);
   return;
  }
  let attack=0;
  for(const bite of hunts)attack=max(attack,envelope(bite-2.25,bite+2.12,s,.98));
  const entry=max(envelope(24.08,28.44,s,.96),envelope(83.01,87.73,s,1.25));
  const az=(1-attack)*mix(.31*cos(s*1.15),second?.48:-.29,entry);
  const range=mix(17.5-5.1*envelope(26.14,35.9,s,1.43),10.7,attack);
  // Let the body surge across the frame rather than cancelling the
  // impulse with an equal camera displacement.
  const powerLag=entry*sin((s-(second?83.48:24)-1.08)*3.85-.31);
  setup(-3.87+2.1*entry-1.17*powerLag,attack*.71,0,range*sin(az),-2.77+attack*2.56+5.34*entry,range*cos(az));
  eye.y=min(-2.45-p.y,eye.y);
  if(s>72&&s<76)setup(-2,0,0,4.6,-2.8,16.3);
  return;
 }
 // Stay on the quarry through the failed leap and the decision to dive again.
 if(s>=77.59&&s<81.62){
  const dive=smooth(78.3,79.4,s),banking=smooth(79.64,81.62,s);
  setup(-4.35+3.53*dive,2.6-p.y+.57*dive+3.22*banking,0,
        -.62-3.4*dive+12*banking,1.46+1.57*dive,14.4+4.14*dive);
  // Carry the camera past the check instead of matching the braking
  // body, so the sudden loss of speed is visible against the foam.
  const check=smooth(78.86,79.61,s)*(1-smooth(79.8,80.9,s));
  eye.x-=check*2.7;look.x-=check*2.7;eye.y-=check*1.32;
  return;
 }
 // Attack and reverse angle. Light the sail on screen before cutting in to
 // the crew, then hold on the damage as the attacker passes out of shot.
 for(const cue of attacks){
  const [at,i,hit]=cue,u=s-at;
  if(i===10&&s>151.52)continue;
  if(u<(i===1?-2.36:i===4?-1.61:-1.48)||u>(i===2?2.75:i===10?2.61:i===1?4.02:4.46))continue;
  const target=strikePoint(cue,s).sub(p);
  const wide=clamp((Math.hypot(target.x,target.z)-8)*.49,0,6);
  const center=target.clone().multiplyScalar(.48);
  if(i===4){
   // Look down the dive. The dragon flies through the top of the shot
   // and we stay with the cutter as its spar falls across the waves.
   const q=shipAt(i,s).sub(p);
   if(u<1.18)setup(.52*q.x,.52*q.y,.52*q.z,8.,20.8,20.);
   else{
    const k=smooth(66.23,67.88,s);
    look.copy(q).add(new T.Vector3(2.3+5*k,2.14+1.06*k,12*k));
    eye.copy(q).add(new T.Vector3(-10+9*k,6.88-1.1*k,-10.6+11*k));
   }
   return;
  }
  if(i===10){
   // End-on approach, then see the whole ship from the gunwale side
   // before the delayed powder flash.
   const q=shipAt(i,s).sub(p);
   if(u<.45){
    // Hold the bow lookout in the left of frame until the fire reaches us.
    eye.copy(q).add(new T.Vector3(-6.84,2.55,2.81));
    look.set(-.23,-3.13,-1.39);
   }else setup(q.x+1.7,3.28-p.y,q.z,-6.,2.76,18.7);
   return;
  }
  if(!hit){
   // Water hits read best along the line of the ship, with clear sea
   // between the jet and the bow. Never put the steam on top of a sail.
   const d=21.1+wide*.63+max(0,p.y-8)*.79;
   const z=target.z*.44;
   setup(center.x,center.y+.39,z,-.89*d,.41*d,.55*d);
   // Keep the fleeing cutter in view under the roll.
   const swing=smooth(14.71,16.72,s);
   const roll=new T.Vector3(-1.5,11.2-p.y,0);
   look.lerp(roll,swing);eye.lerp(roll.add(new T.Vector3(-3.38,2.4,22.7)),swing);
   return;
  }
  setup(center.x,center.y-.42,center.z,2.5,5.7,20+wide);
  if(u>1.22){
   const ship=shipAt(i,s).sub(p);
   const lift=smooth(1.21,1.92,u);
   setup(ship.x+lift*3.8,3.82-p.y+1.94*lift,ship.z+2.81,-4.3,2.61-lift*2.7,17.61);

  }
  return;
 }
 if(s>=8.54&&s<10.35){
  const ship=shipAt(0,s).sub(p),fall=smooth(8.72,9.89,s);
  const k=smooth(8.63,9.64,s);
  setup(ship.x-2.1-4.16*fall,2.26-2.47*fall-p.y,ship.z+.84+5.86*fall,
    1.24+1.38*k,1.21+1.59*k,5.66+.63*fall);
  return;
 }
 if(s>109.65&&s<116.38){
  // Low approach across the bows of the flock.
  const k=smooth(109.68,113.92,s);
  setup(-3,5.4-p.y,0,-20.1+28.4*k,-3.+5*k,10.+6*k);
  return;
 }
if(s>=42.95&&s<49.73){
  const mark=route(43).sub(p);
  // Keep a fixed line across the sea until the nose has gone over.
  // Let the animal climb across the frame, don't tow it skyward.
  const crest=smooth(42.91,44.7,s),down=smooth(45.97,47.58,s);
  const rise=smooth(47.93,49.55,s);
  const aimY=mix(11.42+8.33*crest,5.05,down)+1.82*rise;
  const off=mix(mark.x*(1-.27*crest)-2,-1.43,down);
  setup(off,aimY-p.y,0,mix(3.8-6.3*crest,-6.31,down)+8.8*rise,
        mix(11.4+2.92*crest,2.48,down)-aimY+1.49*rise,37.-6.48*crest-12.97*down+4.08*rise);
  return;
 }
 if(s>142.8&&s<=148.22){
  const boat=shipAt(10,s).sub(p);
  if(s<145.51){
   setup(boat.x+2.,boat.y+3.,boat.z,-5.7,1.9,-15.5);
  }else{
   const k=smooth(145.58,147.15,s);
   // Stay on the gun side. The high and low shots continue left
   // through the cut and bracket the twisting body.
   setup(-1.64,-.34,0,-7.6+5.2*k,2.21+1.19*k,-22.28+2.36*k);
  }
  return;
 }
 if(s>151.52){
  // Stay with the torn coaming through the blast and the drop.
  if(s<154.18){
   const ship=shipAt(10,s).sub(p),deck=U.cast.value.clone().sub(p);
   const k=smooth(151.92,153.43,s),r=smooth(152.44,154.24,s);
   const part=smooth(151.72,152.55,s);
   look.copy(ship).add(new T.Vector3(0,2.1,-1)).lerp(deck,.46+.48*k);
   eye.copy(look).add(new T.Vector3(-10.68+4.6*r,8.35-.94*part-3.41*r,-4.36+5.35*r));
   return;
  }
  if(s<157.26){
   const grip=U.cast.value.clone().sub(p);
   const k=smooth(155.52,157.26,s);
   look.copy(grip).add(new T.Vector3(1.03-1.03*k,.49,-.16+1.19*k));
   eye.copy(grip).add(new T.Vector3(.99-7.56*k,1.87+1.08*k,3.76-1.2*k));
   return;
  }
  if(s>=157.26){
   const grip=U.cast.value.clone().sub(p);
   const k=smooth(157.33,159.68,s);
   setup(grip.x,grip.y+.5,grip.z+1.03,-6.57+2.4*k,2.45-.68*k,1.53);
   // Stay on the raft. Their eye-line reveals the departing dragon.
   const up=smooth(159.39,161.85,s);
   look.lerp(grip.clone().add(new T.Vector3(.63,1.4,-.26)),up);
   eye.lerp(grip.clone().add(new T.Vector3(-5.22,1.68,4.71)),up);
   const close=smooth(157.31,158.74,s)*(1-smooth(159.61,161.23,s));
   eye.lerp(grip.clone().add(new T.Vector3(-3.65,1.85,1.62)),close);
   look.lerp(grip.add(new T.Vector3(0,.54,.77)),close);
   return;
  }
 }
}
function direct(t,w,h){
 const {s,p,heading,pose}=navigate(t);
 const [az,el,range,lead,aim]=track(shots,s);
 const deck=!manual&&s>=6.62&&s<8.54;
 const b=U.breath.value;
 const targetBlast=manual?0:envelope(-.53,3.41,b,1.03);
 blast=mix(blast,targetBlast,lastShadow<0?1:.106);
 const follow=manual&&portrait;
 autoAz=manual?lockedAz:az-heading;autoEl=manual?lockedEl:el;
 let u=U.turn.value.x+autoAz,v=clamp(U.turn.value.y+autoEl,-1.535,1.535);
 U.orbit.value.set(u,v);
 const d=manual?16.6:range+blast*2.7;
 const mag=min(h*.000861,w*.000624)*(manual?framing(u,v):.79);
 const offset=new T.Vector3(d*sin(u)*cos(v),d*sin(v),d*cos(u)*cos(v));
 const focus=new T.Vector3(manual?0:-lead-2.1*blast,manual?0:aim,0);
 const up=new T.Vector3(0,1,0);
 if(follow){offset.applyQuaternion(pose);up.applyQuaternion(pose)}
 else offset.applyAxisAngle(up,heading);
 if(deck){
  offset.copy(shipAt(0,s)).sub(p).add(new T.Vector3(3.88,2.43,2.03));
  focus.set(-.97,-1.03,0);
 }
 // Stay clear of the waves until the crossing, then plunge with the subject.
 if(!deck){
  const side=p.y<0?-1:1,k=smooth(0,5.5,abs(p.y));
  offset.y=side*(mix(min(1.55,abs(p.y)),max(1.55,side*(p.y+offset.y)),k)-abs(p.y));
  if(manual){
   // Constrain the orbit to the waterline, not the range to the subject.
   const scale=sqrt(max(0,d*d-offset.y*offset.y))/max(.001,Math.hypot(offset.x,offset.z));
   offset.x*=scale;offset.z*=scale;
  }
 }
 if(!manual&&!deck){
  const stable=(route(s-.77).y+route(s+.77).y)*.5;
  const lag=clamp(stable-p.y,-1.83,1.83);
  offset.y+=lag;focus.y+=lag;
  coverage(s,p,offset,focus);
 }
 // A manual orbit can cross the surface before the scripted cut.
 // Don't expose the open bottoms of distant scenery through the ceiling.
 if(manual&&p.y+offset.y<0){
  for(const group of [rocks,flotilla,fires])for(const mesh of group)mesh.visible=false;
 }
 // In manual views the rig can be on the far side of a passing sail.
 // Hide a hull only while it lies between the lens and the subject.
 if(manual)for(const boat of flotilla){
  if(!boat.visible)continue;
  const delta=boat.material.uniforms.anchor.value.clone().sub(p);
  const k=clamp((delta.x*offset.x+delta.z*offset.z)/max(.001,offset.x**2+offset.z**2));
  delta.sub(offset.clone().multiplyScalar(k));
  if(k>.1&&delta.y>-10&&delta.y<2&&Math.hypot(delta.x,delta.z)<4.7)boat.visible=false;
 }
 const inv=pose.clone().invert();
 camera.position.copy(offset).applyQuaternion(inv).multiplyScalar(100);
 camera.up.copy(up).applyQuaternion(inv);
 camera.lookAt(focus.applyQuaternion(inv).multiplyScalar(100));
 camera.aspect=w/h;camera.fov=2*Math.atan(h/(3320*mag)*(deck?1.15:1))*180/PI;
 camera.zoom=U.lens.value.x;
 const correction=manual?clamp((1.56-w/h)*2)*94*cos(u)*min(1,1/camera.zoom):0;
 camera.setViewOffset(w,h,(-U.lens.value.y+correction)*mag,(-U.lens.value.z+11)*mag,w,h);
 camera.updateMatrixWorld();
 U.unproject.value.extractRotation(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
}
