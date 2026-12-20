'use strict';
// The local rig stays in centimetres, including its shadow camera and fire volume.
// Only the flight frame moves. All navigation, scenery and wake history use metres.
const duration=156, loopStart=43, loopEnd=51;
const course=[
 [-4,10,-5],[0,7,0],[3,5,2],[6,6,0],[8,4.1,-1],[10,6,0],[13,14,13],[16,16,16],[19,8,7],[22,4,0],
 [24,1,-2],[26,-8,-1],[29,-12,7],[32,-8,13],[34,-10,11],[36,-5,4],[38,6,-4],[40,12,-8],[43,5.8,-10],[51,5.8,-10],
 [54,11,-6],[57,7,6],[60,4.3,9],[63,6,-3],[66,9,-8],[69,17,-2],[72,11,10],[74,1,13],[75.5,-3,11],[78,6,4],[80,10,0],
 [83,0,-5],[86,-12,-4],[90,-18,7],[93,-13,16],[96,-15,9],[99,-7,-3],[101,4,-8],[104,16,-10],[107,10,-7],
 [111,6,6],[115,9,9],[118,18,2],[121,21,-11],[124,13,-16],[127,5,-8],[130,4,3],[133,8,9],[136,5,0],
 [139,7,-7],[142,15,-4],[146,20,11],[149,14,8],[152,10,-5],[156,7,0],[159,5,2]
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
function route(t){
 const [y,z]=track(course,t),h=clamp(t-loopStart,0,loopEnd-loopStart),angle=h*PI/4,R=32/PI;
 return new T.Vector3(-8*(t-h)-R*sin(angle),y+R*(1-cos(angle)),z);
}
const passage=1184;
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
const fleet=[[8,9,3.65,0],[12,-24,2.8,2],[57,-8,3.4,1],[61,10,2.9,0],[65,-11,3.1,2],
 [99.76,14,2.4,1],[112,-18,3,0],[127,12.6,3.8,2],[131,-11,3.2,0],[135,10,3,1],[150,-26,3.6,2]];
function shipAt(i,t){
 const [when,offset,speed]=fleet[i],p=route(when);
 let dt=t-when;dt-=duration*Math.round(dt/duration);
 p.x+=passage*Math.round((when+dt-t)/duration)-speed*dt;
 p.z+=offset+.55*sin(dt*.71+i);
 p.y=.02+swellHeight(p.x,p.z,U.clock.value)*.83;
 return p;
}
// Azimuth, elevation, camera range, lead in metres, vertical aim relative to the dragon.
const shots=[
 [0,.38,.15,20,3,-.9],[3,.68,.32,21,4,-1.6],[5.9,1.16,.45,23,4,-1.9],
 [8.55,-.39,.21,20,0,-1],[12,-1.05,.42,25,-2,-3],[15,-.38,.13,20,1,0],[18,.62,-.12,17,1,0],
 [21,1.97,.31,19,3,-1],[23.7,2.69,.24,21,3,-1],[26.7,3.23,-.08,19,3,0],[30,4.32,-.26,16,3,0],
 [33,5.79,-.23,16,2,.3],[36.6,6.37,-.02,21,2,.2],[38.7,6.12,-.24,23,0,-2.7],[42,6.67,.39,23,0,-1],
 [45,6.43,.1,37,0,0],[47,6.32,.01,39,0,0],[49,6.29,.09,37,0,0],[52,6.07,.02,20,1,0],
 [56,6.65,.36,23,3,-2],[60,7.75,.46,23,3,-1.6],[63,8.57,.41,22,3,-2],[66,9.29,.23,21,3,-2],
 [70,10.42,-.14,20,1,0],[73,11.94,.19,19,1,-1],[75.6,12.49,0,18,1,0],[78,12.76,-.18,21,0,-1.8],
 [81,13.37,.27,20,2,-1],[83,13.89,.31,21,2,0],[87,14.32,-.04,20,4,0],[91,15.44,-.32,18,3,0],
 [95,16.59,.17,17,2,0],[98,17.63,-.19,18,2,0],[100.5,18.92,.02,23,1,0],[103,18.56,-.32,26,-1,-3],
 [107,18.99,.21,19,1,0],[112,19.53,.13,16,1,0],[116,20.42,.04,18,1,0],[120,21.47,-.17,19,0,0],
 [123,22.53,.51,23,2,-2],[126,23.76,.74,26,4,-2],[130,24.85,.32,22,1,-1],[133,25.74,.28,22,2,-1],
 [137,26.88,.23,21,2,-1],[141,27.98,.05,19,2,0],[145,29.5,-.31,23,0,0],[149,30.9,-.09,20,3,0],
 [153,31.12,.03,20,2,0],[156,10*Math.PI+.38,.15,20,3,-.9]
];
const waterHits=[24.28,36.92,74.25,76.63,83,100.29];
const discharges=[12.7,40.2,63.6,106,138.4,149.7];
function navigate(t){
 const s=t%duration,p=route(s),before=route(s-.07),after=route(s+.07);
 const slope=after.clone().sub(before).multiplyScalar(1/.14);
 const looping=s>=loopStart&&s<=loopEnd;
 const heading=Math.atan2(slope.z,looping?8:-slope.x);
 const tilt=looping?(s-loopStart)*PI/4:Math.atan2(slope.y,Math.hypot(slope.x,slope.z));
 // A longer window for steering than for pitch keeps the bank continuous
 // through each spline knot, and lets the wing lead the turn.
 const bank=clamp((route(s+1.13).z+route(s-.87).z-2*route(s+.13).z)*.19,-.74,.74);
 const roll=TAU*(smooth(15,18.35,s)-smooth(68,71.8,s)+smooth(117,120,s)+smooth(120,123.6,s)-smooth(142,146,s));
 const pose=new T.Quaternion().setFromEuler(new T.Euler(bank+roll,heading,-tilt,'YZX'));
 U.origin.value.copy(p);U.basis.value.setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(pose));
 const swim=smooth(1,-3,p.y),fold=max(swim,...waterHits.map(h=>envelope(h-1.9,h+1.25,s,1.1)));
 const glide=max(fold,...[[1.6,5],[9,11],[15,19.6],[21,24],[41,48],[49,52],[58,62],[67,73],[81,84],[107,114],[116,124],[128,132],[141,147],[151,154]].map(([a,b])=>envelope(a,b,s,1.2)));
 const glance=fleet.reduce((a,[at,off])=>a+Math.sign(off)*envelope(at-3,at+1.1,s,1.4),0);
 U.action.value.set(glide,fold,swim,bank);
 U.gaze.value.set(glance+.44*swim*sin(2.2*s),swim*(.52+.48*sin(3*s))+.74*abs(glance)+.9*envelope(20,24,s));
 U.snap.value=swim*(envelope(28.6,29.74,s,.46)+envelope(33.47,34.41,s,.34)+envelope(89.41,90.7,s,.56)+envelope(96.1,97.27,s,.45));
 let phase=t*2.32+.26+.55*sin(t*1.34)+.4*sin(t*.55);
 U.beat.value=phase-.4*sin(phase);
 U.rise.value=(1-glide)*25*cos(U.beat.value-.49)+10*sin(t*1.12)-4;
 let cue=-10;for(const fire of discharges)if(s>fire-.45)cue=fire;
 U.breath.value=min(t-ignition,s-cue);
 let hit=-10;for(const event of waterHits)if(s>=event-.55)hit=event;
 const impact=route(hit);U.impact.value.set(impact.x,impact.z,s-hit,route(hit+.1).y>impact.y?1:-1);
 updateWorld(s,p);
 return {s,p,heading,pose};
}
function direct(t,w,h){
 const {s,p,heading,pose}=navigate(t);
 const [az,el,range,lead,aim]=track(shots,s);
 const deck=!manual&&s>=6.62&&s<8.56;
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
  const lock=center.sub(p).multiplyScalar(.72*envelope(42,52,s,2.8));
  focus.add(lock);offset.add(lock);
 }
 if(deck){
  offset.copy(shipAt(0,s)).sub(p).add(new T.Vector3(5.1,2.42,1.67));
  focus.set(-.54,-1.15,0);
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
