'use strict';
// The local rig stays in centimetres, including its shadow camera and fire volume.
// Only the flight frame moves. All navigation, scenery and wake history use metres.
const duration=165, loopStart=43, loopEnd=51;
const waterHits=[24,36.92,74.25,76.63,83,100.29];
const course=[
 [-4,10,-5],[0,7,0],[2.78,4.8,2],[3.47,6.04,1.8],[4.26,5.42,1.6],[5.05,6.84,.94],[6,6,0],[8,4.1,-1],[10,6,0],[13,9,8],[16,13,15],[19,8,7],
 [21.3,5,1],[22.55,7,-1],[23.4,4.6,-2],[24,0,-2.4],[24.55,-3.36,-2.6],[26.85,-8.63,0],[29,-11,4],[31,-10,8],[33,-11,10],[34.8,-9,9],[36,-5.94,6],[36.92,.35,4],
 [37.22,1.32,3],[37.44,1.38,2],[37.99,5.8,0],[38.35,5.55,-1],[39.25,10.38,-2],[40,10,-3],[42.5,6,-7],[43,5.8,-8],[51,5.8,-8],
 [51.33,5.42,-8],[52.21,9.94,-8],[54,13,-6],[57,7,6],[60,4.3,9],[62.65,14.1,1],[64.04,10,-3],[65.44,4.8,-5],[66,5,-5.9],[66.92,12,-5],[69,17,-2],
 [72,11,10],[73.55,5,13],[74.25,0,14],[74.72,-2.65,14],[75.4,-3.45,13],[76.63,0,9],
 [76.98,.83,8],[77.16,.87,7.6],[77.85,5.75,6],[78.14,5.55,5],[79,8,3],[80.44,11,0],[81.4,10,-2],[83,0,-5],
 [83.61,-4.13,-5.36],[86.3,-12.87,-3.68],[90,-18,7],[93,-13,16],[96,-15,9],[98,-13,0],
 [99.38,-7,-3],[100.29,.41,-6],[100.61,1.41,-6.7],[100.85,1.45,-7],[101.42,6.81,-8],[101.77,6.51,-8.5],[102.64,12.34,-9],[104,15,-10],[107,9,-7],
 [111,5,6],[113.8,5.46,10],[115,9,9],[117,14,4],[119.3,17,-3],[120.26,14,-6],[121.25,19,-9],[122.35,18,-13],[124,9,-20],[127,5,-8],[130,4,3],[133,8,9],[136,5,0],
 [139,7,-7],[142,15,-4],[146,20,11],[149.5,10,6],[151.45,6.8,4],[152.3,6.12,3],[153.07,11.1,2],[153.6,10.58,1],[154.44,14.35,-2],[155,13.9,-5],[156,17,-11],[160,18,-51],[165,21,-108],[167,20,-132]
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
 return TAU*(smooth(15,18.35,s)-smooth(68,71.8,s)+smooth(116.94,119.18,s)-smooth(121.46,123.27,s)-smooth(142,146,s));
}
function loopAngle(t){
 const a=clamp(t-loopStart,0,8)*PI/4;
 return a+.061*sin(a)-.027*sin(2*a);
}
function route(t){
 let [y,z]=track(course,t);
 const a=loopAngle(t),R=32/PI;
 let x=-8*(t-clamp(t-loopStart,0,8))-R*sin(a);
 for(let i=0;i<6;i+=2){
  const start=waterHits[i],end=waterHits[i+1];
  // Build speed falling, lose most of it to the first half metre of water.
  x-=2.2*smooth(start-1.4,start,t);
  x+=4.8*clamp(t-start,0,end-start);
  if(t>start&&t<end){
   const u=t-start;
   // Blade sweep peaks at a quarter cycle, then the body shoots ahead.
   const scull=u*3.76;
   x+=.68*sin(scull-.11)*envelope(start,end,t,.6);
   y+=.22*cos(scull-.4)*envelope(start,end,t,1.1);
  }
  // The loaded stroke stalls forward travel as well as climb. Release
  // the stored energy only after the leading edge has pushed against water.
  x-=2.4*smooth(end-1.03,end-.02,t);
  x+=2.31*smooth(end-.05,end+.61,t)-2.31*smooth(end+.63,end+1.69,t);
  y-=.56*envelope(end+.06,end+.78,t,.26);
 }
 for(const strike of [29.37,34,78.91,90.31,96.55])x-=3.4*smooth(strike-.51,strike+.13,t);
 // An ascending corkscrew, then a snap roll out of the dive in the
 // opposite direction. The second turn travels sideways, not up.
 if(t>116.94&&t<123.27){
  const r=rollAt(t);
  if(t<120){ y+=3.1*(1-cos(r));z-=3.4*sin(r); }
  else { y-=1.95*(1-cos(r));z+=2.65*(1-cos(r)); }
 }
 if(t>155){
  const u=t-155;
  x+=1.03*u*u;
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
 return {yaw,heel:heel-.98*wreck,age,damage:strike?max(0,age):0};
}
function shipAt(i,t){
 const [when,offset,speed]=fleet[i],p=route(when);
 const dt=t-when;
 const pass=attacks.find(a=>a[1]===i);
 const age=when+dt-alarm[i];
 p.x-=speed*dt+(pass?pass[3]:0);
 p.z+=offset+.39*sin(dt*.71+i);
 // The rudder is lost for a few seconds, leaving a hook in the wake.
 p.z+=Math.sign(offset)*speed*(1.79*smooth(0,5.6,age)+.15*max(0,age-4));
 p.y=.02+swellHeight(p.x,p.z,U.clock.value)*.83;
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
const drives=[0,2.65,4.18,8.45,10.71,12.3,18.95,21.54,36.92,38.12,42.67,43.99,45.39,47.31,49.77,51.19,55.4,59.95,61.21,65.65,67.02,71.46,76.63,77.84,100.29,101.49,103.03,110,113.64,115.22,116.54,120.15,123.44,126,130,133,136,138.4,141.6,146.3,149.4,152.14,153.49,154.91,157.25,160.4,165];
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
   if(waterHits.some(h=>abs(t-h)<.001)){
    keys.push([t+.27,phase+1.83],[t+.51,phase+2.09],[t+.76,phase+3.38],[t+.977,phase+4.93]);
   }else if([38.12,77.84,101.49].some(h=>abs(h-t)<.01)){
    keys.push([t+.39,phase+1.86],[t+.84,phase+3.45],[t+len*.79,phase+4.94]);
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
const hunts=[29.37,34,78.91,90.31,96.55];
function navigate(t){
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
 const plunge=max(...[24,74.25,83].map(h=>envelope(h-1.45,h+1.3,s,.82)));
 const paddle=max(...[24,74.25,83].map((a,i)=>envelope(a+.13,waterHits[2*i+1]-.28,s,.77)));
 const wet=max(...[36.92,76.63,100.29].map(a=>envelope(a-.61,a+.91,s,.39)));
 const scull=3.76*(s-(s<60?24:s<80?74.25:83));
 U.drive.value.set(paddle,scull,wet,envelope(121.21,123.36,s,.42));
 const fold=max(swim,plunge,.38*envelope(48,49.43,s,.6))*(1-power);
 let glide=max(fold,...[[1.04,2.46],[9,11],[15,19.6],[21,24],[41,42.62],[46,49],[58,62],[67,73],[81,84],[107,113],[117,119.75],[121.2,123.6],[128,132],[141,147],[157,170]].map(([a,b])=>envelope(a,b,s,1.2)));
 glide*=1-power;
 const pull=envelope(48.97,51.37,s,.84);
 // Low incidence in pursuit. Don't snap the nose up with each speed ripple.
 tilt=mix(tilt,.04,aerial*.48)+.24*pull;
 if(!looping){
  tilt=mix(tilt,Math.atan2(slope.y,7.6),.84*paddle);
  tilt=mix(tilt,.46,.82*wet)-.1*(1.-swim);
  tilt=mix(tilt,.24*pull,loopLoad);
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
 U.beat.value=b;
 U.rise.value=(1-glide)*(27.+16*power)*cos(b-.99)+3*sin(t*1.12)-4;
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
 let hit=-10;for(const event of waterHits)if(s>=event-1.03)hit=event;
 const impact=route(hit);U.impact.value.set(impact.x,impact.z,s-hit,route(hit+.1).y>impact.y?1:-1);
 updateWorld(s,p);
 return {s,p,heading,pose};
}
// Cut on action. The sea camera is already set up outside the water when
// the snout arrives, and stays on the entry until the splash folds over.
function submerged(s){
 return waterHits.some((start,i)=>i%2===0&&s>start+.54&&s<waterHits[i+1]-.76);
}
function coverage(s,p,eye,look){
 function setup(x,y,z,dx,dy,dz){
  look.set(x,y,z);eye.copy(look).add(new T.Vector3(dx,dy,dz));
 }
 const event=waterHits.find(h=>s>=h-(h===74.25?1.7:2.02)&&s<h+(h===74.25?1.56:h===76.63?1.53:2.32));
 if(event){
  const u=s-event,out=waterHits.indexOf(event)%2===1;
  if((out&&u>=-.76)||(!out&&u<=.54)){
   const high=event===83,sign=event===24?-1:1;
   const coast=out?clamp(2.9-u*2.3,-2,2):clamp(-u*2,-2,3);
   // A low, steady camera lets the first two strokes travel up the frame.
   const lift=out?1.18+max(0,p.y-1.45)*.77:max(.9,p.y-1.);
   setup(coast,lift-p.y,0,out?-4:3.4,(out?3.6:high?6:4.5)-lift,sign*(out?16.9:17.6));
   if(out&&u>1.4)eye.y+=smooth(1.4,2.3,u)*2;
   if(event===100.29){look.x+=2.2;eye.x+=2.6;}
   return;
  }
 }
 if(submerged(s)){
  const second=s>80;
  let attack=0;
  for(const bite of hunts)attack=max(attack,envelope(bite-2.25,bite+2.12,s,.98));
  if(s>94.23&&s<99.54){
   const angle=Math.atan2(-route(s+.14).z+route(s-.14).z,route(s-.14).x-route(s+.14).x);
   const k=envelope(94.23,99.19,s,1.14);
   const a=-angle-.31;
   const d=mix(15.4,7.84,k);
   setup(-3.84*cos(angle),.61,-3.84*sin(angle),d*sin(a),.25,d*cos(a));return;
  }
  const left=s>30.92&&s<36.92;
  const entry=max(envelope(24.08,28.44,s,.96),envelope(83.01,87.73,s,1.25));
  const az=(left||second?0:PI)+(1-attack)*mix(.42*cos(s*1.15),second?.95:-.57,entry);
  const range=mix(17.5,10.7,attack);
  setup(-3.87+2.1*entry,attack*.71,0,range*sin(az),-2.77+attack*2.56+5.34*entry,range*cos(az));
  eye.y=min(-2.45-p.y,eye.y);
  if(s>74&&s<77)setup(-2,0,0,2,-2.8,13);
  return;
 }
 // Stay on the quarry through the failed leap and the decision to dive again.
 if(s>=78.16&&s<81.1){
  const dive=smooth(79.2,80.63,s);
  setup(-4.2,-.5-4.2*dive,0,1.9,1.85+3.26*dive,15.1+4.2*dive);return;
 }
 // Attack and reverse angle. Light the sail on screen before cutting in to
 // the crew, then hold on the damage as the attacker passes out of shot.
 for(const cue of attacks){
  const [at,i,hit]=cue,u=s-at;
  if(u< (i===1?-2.36:-1.48)||u>(i===2?2.75:i===10?2.61:3.65))continue;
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
   if(u<1.33)setup(center.x,center.y,center.z,-11.1,2.78,22.);
   else setup(q.x,q.y+3.9,q.z,5.,1.92,18.+5.*smooth(1.44,2.55,u));
   return;
  }
  if(!hit){
   // Water hits read best along the line of the ship, with clear sea
   // between the jet and the bow. Never put the steam on top of a sail.
   const d=22.3+wide*.63+max(0,p.y-8)*.79;
   const z=target.z*.44;
   if(i===9)setup(center.x,center.y,z,-.49*d,.76*d,.66*d);
   else setup(center.x,center.y+.39,z,-.79*d,.41*d,.65*d);
   return;
  }
  setup(center.x,center.y-.42,center.z,3.5,5.7,18+wide);
  if(u>1.22){
   const ship=shipAt(i,s).sub(p);
   setup(ship.x,ship.y+1.12,ship.z+1.7,-6.45,4.1,12.6);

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
  const follow=smooth(157.3,164,s);
  look.lerp(new T.Vector3(8.,-2.,0.),follow);
  eye.y+=4.8*follow;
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
