'use strict';
// The local rig stays in centimetres, including its shadow camera and fire volume.
// Only the flight frame moves. All navigation, scenery and wake history use metres.
const duration=170, loopStart=43, loopEnd=51;
const entries=[24,71.72,83.48], launches=[36.48,76.22,100.12];
const waterHits=entries.flatMap((a,i)=>[a,launches[i]]);
// The shoulders hang in the wash, then heave and fall on each drive.
function haul(h,z,k){
 return [[-1.52,-6.25],[-.91,-3.13],[-.56,-1.12],[-.21,-.04],[.11,.77],
 [.37,.72],[.96,4.15],[1.43,2.11],[1.61,2.14],[2.14,6.36],[2.52,5.13],
 [2.7,5.22],[3.29,10.14]].map(([u,y])=>[h+u,y<0?y:y*k,z-u*.91]);
}
const course=[
 [-4,10,-5],[0,7,0],[2.78,4.8,2],[3.47,6.04,1.8],[4.26,5.42,1.6],[5.05,6.84,.94],[6,6,0],[8,4.1,-1],[10,6,0],[13,9,8],[16,13,15],[19,8,7],
 [21.3,5,1],[22.63,8,-1.4],[23.48,4.52,-2],[24,0,-2.4],[24.49,-2.56,-2.5],[25.2,-3.17,-2.6],[26.9,-8.73,0],
 [29,-11,4],[31,-10,8],[33,-11,10],[34.25,-9.88,9],...haul(launches[0],4,1),
 [40.21,10.42,-2],[42.5,6,-7],[43,5.8,-8],[51,5.8,-8],
 [51.33,5.42,-8],[52.21,9.94,-8],[54,13,-6],[57,7,6],[60,4.3,9],[62.65,14.1,1],[64.04,10,-3],[65.44,4.8,-5],[66,5,-5.9],[66.92,12,-5],[68.3,15,-2],
 [70.16,8.39,11],[70.95,5.83,13],[71.72,0,14],[72.29,-3.31,14],[72.99,-5.35,13],[73.94,-7.03,12],
 ...haul(launches[1],10,.85),[80.52,10.24,2],[81.94,10.1,-2],[83.48,0,-5],
 [84.02,-3.1,-5.36],[84.68,-3.77,-5.18],[86.55,-11,-4],[90,-18,7],[93,-13,16],[96,-15,9],[97.73,-12,0],
 ...haul(launches[2],-6,1.1),[104,13.55,-10],[107,9,-7],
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
function smooth(a,b,t){const u=clamp((t-a)/(b-a));return u*u*(3-2*u)}
function envelope(a,b,t,r=1){return smooth(a,a+r,t)*smooth(b,b-r,t)}
// Integrate drag and sculling as distance, not as an offset to the camera.
function rollAt(s){
 return TAU*(smooth(15,18.35,s)-smooth(67.11,69.77,s)+smooth(116.94,119.18,s)-smooth(121.46,123.27,s)-smooth(142,146,s));
}
function loopAngle(t){
 const a=clamp(t-loopStart,0,8)*PI/4;
 return a+.061*sin(a)-.027*sin(2*a);
}
// Integral of a smoothly changing speed.
function gained(t,a,b){
 const u=clamp((t-a)/(b-a));
 return (b-a)*u*u*u*(1-.5*u)+max(0,t-b);
}
function route(t){
 let [y,z]=track(course,t);
 const a=loopAngle(t),R=32/PI;
 let x=-8*(t-clamp(t-loopStart,0,8))-R*sin(a);
 for(let i=0;i<6;i+=2){
  const start=waterHits[i],end=waterHits[i+1];
  // Build speed falling, lose most of it to the first half metre of water.
  x-=2.8*smooth(start-1.6,start,t);
  // Impact, dead water and the propulsive stroke. Keep integrated distance.
  x+=6.97*gained(t,start-.06,start+.23)-2.74*gained(t,start+.94,start+1.44);
  if(t>start&&t<end){
   const scull=(t-start-1.08)*3.85;
   x+=.88*sin(scull-.31)*envelope(start+.84,end-1.21,t,.6);
   y+=.31*cos(scull-.64)*envelope(start+.81,end-1.22,t,.6);
  }
  x+=2.72*gained(t,end-1.18,end-.62)
     -2.45*gained(t,end+.36,end+.83)
     +1.93*gained(t,end+1.01,end+1.39)
     -3.15*gained(t,end+1.58,end+2.1)
     -3.28*gained(t,end+2.62,end+3.31);
 }
 // Overshoot the bottom tangent under load, then spring up.
 y-=2.66*envelope(49.78,51.96,t,1.01);
 for(const strike of hunts)x-=(strike===96.55?5.53:3.42)*smooth(strike-.55,strike+.12,t);
 // An ascending corkscrew, then a snap roll out of the dive in the
 // opposite direction. The second turn travels sideways, not up.
 if(t>116.94&&t<123.27){
  const r=rollAt(t);
  if(t<120){ y+=3.1*(1-cos(r));z-=3.4*sin(r); }
  else { y-=1.95*(1-cos(r));z+=2.65*(1-cos(r)); }
 }
 if(t>155){
  const u=t-155;
  x+=1.48*u*u-.99*max(0,u-9)**2-.44*max(0,u-7)**2;
 }
 return new T.Vector3(x,y+R*(1-cos(a)),z);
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
const fleet=[[8,9,3.65,0],[12.7,-8,3.2,2],[40.2,-8,3.3,1],[61,10,2.9,0],[63.6,-10,3.1,2],
 [96.28,-22,2.4,1],[106,-8,3,0],[127,12.6,3.8,2],[131,-11,3.2,0],[138.4,-9,3,1],[149.7,-10,3.6,3]];
const attacks=[
 // cue, boat, hit (0 means the jet hits water), metres ahead
 [12.7,1,0,18],[40.2,2,1,18],[63.6,4,1,18],[106,6,0,17],[138.4,9,0,18],[149.7,10,1,18]
];
const alarm=[8.52,13.25,40.72,59.76,64.1,100.52,106.52,126.27,129.11,138.93,150.23];
function helm(i,t){
 const age=t-alarm[i],side=Math.sign(fleet[i][1]);
 const strike=attacks.some(a=>a[1]===i&&a[2]);
 const kick=smooth(0,.46,age),fall=kick*exp(-max(0,age-.46)*.71);
 const yaw=side*(smooth(0,1.9,age)*.68-smooth(1.9,5,age)*.53);
 const heel=.055*sin(2*t+i*3)-side*(strike?.53:.39)*fall*cos(3.4*(age-.45));
 const wreck=i===10?smooth(2,10,age):0;
 return {yaw,heel:heel-1.29*wreck,age,damage:strike?max(0,age):0};
}
function shipAt(i,t){
 const [when,offset,speed]=fleet[i],p=route(when);
 const dt=t-when,age=t-alarm[i];
 const pass=attacks.find(a=>a[1]===i);
 const braking=i===4?.96*gained(age,.65,3.4):i===10?gained(age,1.15,4.7):0;
 p.x-=speed*(dt-braking)+(pass?pass[3]:0);
 p.z+=offset+.39*sin(dt*.71+i);
 // The rudder is lost for a few seconds, leaving a hook in the wake.
 p.z+=Math.sign(offset)*speed*(1.79*smooth(0,5.6,age)+.15*max(0,age-braking-4));
 p.y=-.16+swellHeight(p.x,p.z,U.clock.value)*.86;
 if(i===10)p.y-=3.2*smooth(2,12,age);

 return p;
}
function localDeck(i,t,x,y,z){
 const {yaw,heel}=helm(i,t);
 return new T.Vector3(x,y,z).applyEuler(new T.Euler(heel,yaw,.032*sin(1.56*t+i),'YZX')).add(shipAt(i,t));
}
function strikePoint(cue,s){
 const [,i,hit]=cue;
 if(i===4)return localDeck(i,s,-.82,3.24,0);
 if(i===10)return localDeck(i,s,1.42,2.18,.09);
 if(hit)return localDeck(i,s,.18,4.84,.44);
 const p=shipAt(i,s);p.z+=i===9?5.7:6.9;p.x+=i===9?1.6:-.14;p.y=0;return p;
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
 36.48,37.81,38.93,40.19,42.67,43.99,45.22,46.4,47.77,49.38,50.97,52.27,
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
const hunts=[29.37,34,79.58,90.31,96.55];
function navigate(t){
 // The action has a finite score. The ocean, weather and flight rig
 // continue on the real clock in the closing shot until the viewer pauses.
 const s=clamp(t,0,duration),p=route(s),before=route(s-.37),after=route(s+.37);
 const slope=after.clone().sub(before).multiplyScalar(1/.74);
 const looping=s>=loopStart&&s<=loopEnd;
 const loopLoad=envelope(loopStart-.61,loopEnd+.65,s,.66);
 const aerial=envelope(116,124.85,s,.95);
 const heading=mix(Math.atan2(slope.z,looping?8:-slope.x),-.31,aerial*.85);
 let tilt=looping?loopAngle(s):Math.atan2(slope.y,Math.hypot(slope.x,slope.z));
 const bank=clamp((route(s+1.13).z+route(s-.87).z-2*route(s+.13).z)*.17,-.78,.78)*(1-aerial);
 const roll=rollAt(s),swim=smooth(.8,-2.5,p.y);
 const [power,b]=stroke(s);
 const plunge=max(...entries.map(h=>envelope(h-1.64,h+1.58,s,.77)));
 const paddle=max(...entries.map((a,i)=>envelope(a+.42,launches[i]-1.24,s,.55)));
 const dive=s<60?0:s<81?1:2;
 const u=s-launches[dive],wet=envelope(-.98,1.56,u,.52);
 const scull=3.85*(s-entries[dive]-1.08);
 const tuck=max(envelope(117.12,119.26,s,.52)*.61,envelope(121.21,123.36,s,.42),envelope(142.11,145.32,s,.82)*.72);
 U.drive.value.set(paddle,scull,wet,tuck);
 if(t>duration){
  const out=t-duration;
  p.y+=.77*sin(.58*out);
  p.x+=3.*sin(.32*out);
 }
 const fold=max(swim,plunge,.77*envelope(47.73,50.02,s,.51),envelope(-1.4,.06,u,.51))*(1-power);
 let glide=max(fold,...[[1.04,2.46],[9,11],[15,19.6],[21,24],[41,42.62],[46,49],[58,62],[67,73],[81,84],[107,113],[117,119.75],[121.2,123.6],[128,132],[141,147],[157,176]].map(([a,b])=>envelope(a,b,s,1.2)));
 glide*=1-power;
 const pull=envelope(49.48,51.43,s,.39);
 // Low incidence in pursuit. Don't snap the nose up with each speed ripple.
 tilt=mix(tilt,.04,aerial*.48)+.31*pull;
 if(!looping){
  tilt=mix(tilt,Math.atan2(slope.y,7.6),.84*paddle);
  tilt-=.1*(1.-swim);
  tilt=mix(tilt,.31*pull,loopLoad);
  const lift=track([[-1.4,.66],[-.73,.58],[-.23,.38],[.27,.24],[.77,.47],[1.44,.14],[2.03,.39],[2.53,.09],[3.29,.31]],u)[0];
  tilt=mix(tilt,lift,envelope(-1.49,3.83,u,.67));
  tilt=mix(tilt,-.83,plunge*envelope(-1.46,.73,s-entries[dive],.6)*.74);
 }
 const pose=new T.Quaternion().setFromEuler(new T.Euler(bank+roll,heading,-tilt,'YZX'));
 U.origin.value.copy(p);U.basis.value.setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(pose));
 const glance=fleet.reduce((a,[at,off])=>a+Math.sign(off)*envelope(at-3,at+1.1,s,1.4),0);
 U.action.value.set(glide,fold,swim,bank);
 const nearest=hunts.reduce((a,x)=>abs(x-s)<abs(a-s)?x:a);
 const dt=s-nearest,catching=nearest===96.55;
 const bite=envelope(-.72,.16,dt,.23)*smooth(.16,-.04,dt);
 const thrust=envelope(-.44,.51,dt,.34);
 const gulp=catching?envelope(.77,1.83,dt,.39):0;
 U.snap.value=max(bite,catching?.46*envelope(-.3,1.51,dt,.21):0,gulp*.66);
 U.hunt.value.set(thrust,catching?gulp:-envelope(.17,.96,dt,.35),dt,catching?1:0);
 U.load.value.set(power,pull,roll-rollAt(s-.45),max(aerial,fold,abs(sin(roll)),loopLoad));
 U.gaze.value.set(glance+.18*swim*sin(2.2*s),.3*swim+.74*abs(glance)+.9*envelope(20,24,s)+envelope(79.32,82.5,s));
 U.beat.value=b+max(0,t-duration)*1.57;
 U.releaseBeat.value=track(beats,max(0,s-.51))[0];
 U.rise.value=(1-wet)*(1-glide)*(27.+16*power)*cos(b-.99)+3*sin(t*1.12)-4;
 const cue=attacks.filter(a=>s>a[0]-.84).at(-1);
 const rate=cue&&cue[1]===4?1.71:cue&&cue[1]===10?1.42:1;
 const directed=cue?(s-cue[0])*rate:100;
 const timed=cue&&directed<t-ignition&&directed<4.55;
 U.breath.value=timed?directed:t-ignition;
 U.aim.value.set(0,0,0,0);
 if(timed){
  const q=strikePoint(cue,s).sub(p).applyQuaternion(pose.clone().invert());
  const aim=envelope(-1.03,3.22,directed,.73);
  U.gaze.value.lerp(new T.Vector2(clamp(Math.atan2(q.z,-q.x)*2,-1.9,1.9),clamp((.49+Math.atan2(q.y-1,-q.x))/.34,-1.1,1.32)),aim);
  U.aim.value.set(q.x*100,q.y*100,q.z*100,1);
 }
 let hit=-10;for(const event of waterHits)if(s>=event-1.63)hit=event;
 const impact=route(hit);U.impact.value.set(impact.x,impact.z,s-hit,route(hit+.1).y>impact.y?1:-1);
 updateWorld(s,p);
 return {s,p,heading,pose};
}
// Cut on action. The sea camera is already set up outside the water when
// the snout arrives, and stays on the entry until the splash folds over.
function submerged(s){
 return waterHits.some((start,i)=>i%2===0&&s>start+.8&&s<waterHits[i+1]-1.44);
}
function coverage(s,p,eye,look){
 function setup(x,y,z,dx,dy,dz){
  look.set(x,y,z);eye.copy(look).add(new T.Vector3(dx,dy,dz));
 }
 const event=waterHits.find((h,i)=>i%2?s>=h-1.44&&s<h+(i===1?3.44:i===3?2.94:3.79):s>=h-1.86&&s<=h+.8);
 if(event){
  const u=s-event,out=launches.includes(event);
  if(out){
   // Lock the horizon through the heave and the fall.
   const lift=2.15+max(0.,p.y-3.92)*.74;
   const side=event===76.22?1:0;
   const lag=1.18*sin(u*2.48)-1.54*smooth(1.,3.2,u);
   const back=event===100.12?1.35:0;
   setup(lag+back,lift-p.y,0,-8.86+side*14.+3.25*smooth(1.35,3.18,u),4.51+2.7*smooth(1.21,3.28,u)-lift,14.18+side+2.*smooth(1.35,3.,u));
   if(event===100.12){eye.x+=10.2;eye.z+=1.8;}
  }else{
   const sign=event===24?-1:1,lift=max(1.25,p.y-.9);
   setup(clamp(-u*2,-2,3),lift-p.y,0,3.4,(event===83.48?6:4.8)-lift,sign*18.6);
  }
  return;
 }
 if(submerged(s)){
  const second=s>80;
  let attack=0;
  for(const bite of hunts)attack=max(attack,envelope(bite-2.25,bite+2.12,s,.98));
  if(s>94.23&&s<98.68){
   const angle=.48+.12*cos((s-95.)*1.83);
   const k=envelope(94.23,98.64,s,.78);
   const a=-angle-.31;
   const lead=3.84+2.38*(1-smooth(95.99,96.35,s))-.53*envelope(96.05,96.89,s,.235);
   const d=mix(17.,8.1,k)+2.72*(1-smooth(96.03,96.84,s));
   setup(-lead*cos(angle),.62,-lead*sin(angle),d*sin(a),.28,d*cos(a));return;
  }
  const entry=max(envelope(24.08,28.44,s,.96),envelope(83.01,87.73,s,1.25));
  const az=(second?0:PI)+(1-attack)*mix(.31*cos(s*1.15),second?.48:-.57,entry);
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
 if(s>=79.16&&s<81.62){
  const dive=smooth(79.82,81.16,s);
  setup(-4.2,-.5-4.2*dive,0,1.9,1.85+3.26*dive,15.1+4.2*dive);return;
 }
 // Attack and reverse angle. Light the sail on screen before cutting in to
 // the crew, then hold on the damage as the attacker passes out of shot.
 for(const cue of attacks){
  const [at,i,hit]=cue,u=s-at;
  if(u< (i===1?-2.36:i===6?-2.1:-1.48)||u>(i===2?2.75:i===10?2.61:3.65))continue;
  const target=strikePoint(cue,s).sub(p);
  const wide=clamp((Math.hypot(target.x,target.z)-8)*.49,0,6);
  const center=target.clone().multiplyScalar(.48);
  if(i===4){
   // Look down the dive. The dragon flies through the top of the shot
   // and we stay with the cutter as its spar falls across the waves.
   const q=shipAt(i,s).sub(p);
   if(u<1.18)setup(center.x,center.y,center.z,10.,15.3,12.8);
   else setup(q.x-.36,q.y+2.38,q.z-1.35,-11.6,4.46,-7.84);
   return;
  }
  if(i===10){
   // End-on approach, then see the whole ship from the gunwale side
   // before the delayed powder flash.
   const q=shipAt(i,s).sub(p);
   if(u<1.01)setup(center.x,center.y,center.z,-11.1,2.78,22.);
   else setup(q.x,q.y+2.6,q.z,4.,2.18,15.7+5.*smooth(1.41,2.55,u));
   return;
  }
  if(!hit){
   // Water hits read best along the line of the ship, with clear sea
   // between the jet and the bow. Never put the steam on top of a sail.
   const d=22.3+wide*.63+max(0,p.y-8)*.79;
   const z=target.z*.44;
   if(i===9){
    // Run along the keel at wave height. A low warning shot across the bow.
    const crane=smooth(139.04,141.76,s);
    setup(center.x,center.y+.15+3.29*crane,z,-5.2,1.66+4.05*crane,21.+wide*.76+7.82*crane);
   }else if(i===6){
    // Head-on, past the bow: the jet lands between us and the attacker.
    const k=smooth(105,108,s);
    setup(center.x,center.y+.1,z,-26+2*k,1.4+3.6*k,-4-4*k);
   }else setup(center.x,center.y+.39,z,-.79*d,.41*d,.65*d);
   return;
  }
  setup(center.x,center.y-.42,center.z,3.5,5.7,18+wide);
  if(u>1.22){
   const ship=shipAt(i,s).sub(p);
   const lift=smooth(1.21,1.92,u);
   setup(ship.x+lift*2.6,ship.y+1.71+2.75*lift,ship.z+2.12,-5.61,3.71-lift*2.7,13.17);

  }
  return;
 }
 if(s>=8.57&&s<10.35){
  const q=shipAt(0,s).sub(p);
  setup(q.x-1.44,q.y+1.06,q.z,-6.3,3.42,7.86);return;
 }
 if(s>109.65&&s<116.38){
  // Follow the birds peeling away from the red cutter.
  const k=smooth(109.65,116.38,s);
  setup(-2.8,-.65,0,-4.2+9*k,3.6-5*k,16.9);
  return;
 }
 if(s>=49.06&&s<=52.84){
  // Keep the sea in frame. Don't follow the pilot down into the compression.
  const k=smooth(49.1,50.78,s),rise=smooth(51.22,52.84,s);
  const high=10.3*(1.-smooth(49.08,50.74,s));
  setup(-.58,5.14+high-p.y+3.9*rise,0,16.-7.*rise,5.-1.52*k,13.6+4.*rise);
  return;
 }
 if(s>=116.38&&s<124.32){
  const u=s-116.38;
  const aimY=16.41+2.33*sin(.56*u)-3.7*smooth(122.44,124.32,s);
  setup(-1,aimY-p.y,4-2.48*u-p.z,6.9*cos(u*.55),1.85*cos(u*.78),27.3);return;
 }
 if(s>142.05&&s<148.22){
  const k=smooth(142.05,148.22,s);
  setup(-1.,-1.,0,-8.+9.*k,6.-9.*k,21.);return;
 }
 if(s>=127.88&&s<130.64){
  const q=shipAt(8,s).sub(p);
  setup(q.x-.71,q.y+1.11,q.z-1.51,2.33,2.77,-10.59);return;
 }
 if(s>=152.31){
  const wreck=shipAt(10,s).sub(p),k=smooth(154,163,s);
  look.copy(wreck).multiplyScalar(.48+.345*k);
  look.y+=1.5+2.28*envelope(152.3,157.3,s,1.6)+8.1*k;
  eye.copy(wreck).add(new T.Vector3(-6.-18.*k,10.-3.*k,28.+6.*k));
  // As the wreck settles, rack in on the departing silhouette.
  const follow=smooth(157.3,165,s);
  look.lerp(new T.Vector3(8.,-4.,0.),follow);
  eye.y+=11.6*follow;
 }
}
function direct(t,w,h){
 const {s,p,heading,pose}=navigate(t);
 const [az,el,range,lead,aim]=track(shots,s);
 const deck=!manual&&s>=6.62&&s<8.57;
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
 // Let the dragon cross the frame in the loop instead of pivoting on screen.
 if(!manual&&s>42&&s<52){
  const center=route(43);center.y+=32/PI;
  const lock=center.sub(p).multiplyScalar(.72*envelope(42,51.1,s,2.75));
  focus.add(lock);offset.add(lock);
 }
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
 if(!manual&&!deck)coverage(s,p,offset,focus);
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
 camera.zoom=U.lens.value.x*(manual?1:1+2.14*smooth(158.3,165,s));
 const correction=manual?clamp((1.56-w/h)*2)*94*cos(u)*min(1,1/camera.zoom):0;
 camera.setViewOffset(w,h,(-U.lens.value.y+correction)*mag,(-U.lens.value.z+11)*mag,w,h);
 camera.updateMatrixWorld();
 U.unproject.value.extractRotation(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
}
