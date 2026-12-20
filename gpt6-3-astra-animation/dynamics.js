'use strict';
// Fixed-step dynamics in metres, seconds and body masses. The cache allows
// arbitrary shutter times, including reverse seeks, without frame-rate drift.
const Hz=96, dt=1/Hz, gravity=9.81;
let trajectory, fleetState;
function readState(frames,t){
 const f=clamp(t*Hz,0,frames.length-1),i=Math.floor(f);
 const a=frames[i],b=frames[min(frames.length-1,i+1)],out={};
 for(const k in a)out[k]=mix(a[k],b[k],f-i);
 return out;
}
function route(t){
 const q=readState(trajectory,t);
 return new T.Vector3(q.x,q.y,q.z);
}
function spring(q,key,target,f,damping=.85){
 const v=key+'Rate';
 q[v]+=dt*(f*f*(target-q[key])-2*f*damping*q[v]);
 q[key]+=dt*q[v];
}
function closeTo(list,t){
 return list.reduce((a,b)=>abs(a-t)<abs(b-t)?a:b);
}
function simulateFlight(){
 trajectory=[];
 const q={x:0,y:7,z:0,v:9,vy:0,vz:0,tilt:0,tiltRate:0,bank:0,bankRate:0,
  angle:.8,angleRate:0,flex:0,flexRate:0,load:1,span:1,wet:0,stroke:0,head:0};
 let loop=false,arc=0,exited=false;
 for(let frame=0;frame<=duration*Hz;frame++){
  const t=frame*dt,a=closeTo(entries,t),end=closeTo(launches,t),u=t-end;
  const inSea=entries.some((start,i)=>t>start-.41&&t<launches[i]-.61);
  const plunge=envelope(-1.67,1.49,t-a,.8);
  const kicking=entries.some((start,i)=>t>start+.65&&t<launches[i]-1.28);
  const [goal,across]=track(course,t+.49);
  const evade=envelope(145.03,147.05,t,.45);
  const phase=stroke(t)[1];
  const surge=end===launches[0]&&u>-.94&&u<3.7;
  const drive=max(0,sin(phase-.14));
  const scull=3.85*(t-a-1.08);
  const paddle=kicking?max(0,sin(scull-.4))**2:0;
  const bite=closeTo(hunts,t);
  const sprint=envelope(bite-.69,bite+.08,t,.31);
  let surface=swellHeight(q.x,q.z,t);
  // The thorax sits below the wing pivots. Drag is quadratic and only
  // acts on the fraction of displaced volume actually below the surface.
  const submerged=smooth(-1.02,1.0,surface+.79-q.y);
  const height=q.y-surface;
  const unfolding=smooth(-.93,.05,u);
  const spread=1-max(plunge,(inSea?1:0)*(1-unfolding));
  const takingOff=u>-.86&&u<3.61;
  const glide=max(...glides.map(([l,r])=>envelope(l,r,t,.91)));
  const pilot=1-glide;
  const feather=1-.53*max(0,-sin(phase));
  const target=mix(.052,.05+.96*cos(phase-.27),pilot);
  // Rotational inertia: the down-going membrane experiences a much
  // greater torque in water. Upstroke feathers, unloading the joints.
  const bladeY=height+4.5*sin(q.angle)-.62;
  const water=spread*smooth(.83,-.45,bladeY);
  const torque=(target-q.angle)*155-q.angleRate*15;
  const resistance=water*q.angleRate*(q.angleRate<0?20:4.4);
  q.angleRate+=dt*(torque-resistance);
  q.angle+=dt*q.angleRate;
  const press=water*clamp(-torque/76);
  const drag=.36*submerged+.026;
  const thrust=2.63+drive*2.3*spread+29*paddle+26*sprint;
  const gravityAlong=-gravity*sin(q.tilt)*(1.-submerged);
  let ax=thrust+gravityAlong-drag*q.v*abs(q.v);
  const ayGuide=clamp(5.21*(goal-q.y)-2.84*q.vy,-11,13);
  const wingArea=spread*feather;
  const dynamic=.067*q.v*q.v*wingArea;
  // Incidence is the controller; gravity is never switched off.
  const aero=min(dynamic*2.7,max(0,gravity+ayGuide-5.34*pilot));
  const flap=spread*pilot*max(0,-q.angleRate)*5.35;
  let lift=aero+flap;
  let az=clamp(3.3*(across-q.z)-2.8*q.vz,-6.8,6.8);
  let ay=lift-gravity-.26*q.vy;
  // Break below the first broadside and sideslip across the next.
  ay=mix(ay,-gravity+.6,evade);
  az+=12.*evade*sin(3.36*(t-144.99));
  if(plunge>.05&&t<a){
   // Shed lift for a ballistic entry, not an interpolation through y=0.
   ay=mix(ay,-gravity-.076*q.vy,plunge);
  }
  if(inSea){
   const steering=clamp(5.9*(goal-q.y)-2.47*q.vy,-13,12);
   const up=clamp((goal-q.y)*.21,-1,1);
   const swim=steering+up*paddle*9.3;
   ay=mix(ay,swim,submerged);
   if(t>a-.41&&t<a+.87)ay=min(ay,-.24);
   if(u> -1.97)ay+=clamp(8.2-q.vy,0,9);
  }
  if(takingOff){
   // A loaded stroke accelerates the mass; between strokes only
   // residual lift and buoyancy oppose gravity. No height keys here.
   const power=max(0,-q.angleRate);
   const effort=clamp(1.-.077*max(0,q.y-5)-.063*max(0,q.vy-5),.18,1.);
   // In deep water the spars brace against the water for one full
   // power stroke. The release is limited by the velocity of the blades.
   const purchase=surge?max(0,1-q.vy/14):0;
   const launchForce=(72*press+2.1*power*water)*purchase;
   lift=(.051*q.v*q.v+(u<1.17?3.55:6.03)*power*spread+19*press)*effort+launchForce;
   ay=lift-gravity+submerged*8.4-.43*q.vy-2.25*max(0,q.angleRate)*clamp(1-q.y/5)*unfolding;
   if(u<.18)ay+=submerged*3.48-.69*q.vy;
   // Wet membrane resists the return stroke. Carrying that water gives
   // the chest a brief negative acceleration before the next catch.
   if(u>.62&&u<1.65)ay-=max(0,q.angleRate)*(surge?3.58:1.52);
   ax=1.4+1.92*power+press*4.3-drag*q.v*q.v;
   if(surge)ax+=.51*launchForce-4.8*water-.51*submerged*q.v*q.v;
  }
  ay-=submerged*.182*abs(q.vy)*q.vy;
  if(kicking)ax-=.9;
  // Roll into the vertical plane with kinetic energy. Integrate tangential
  // speed under gravity and thrust. Speed sets the turn rate, not a spline.
  if(!loop&&!exited&&t>=loopStart){
   loop=true;
   q.v=max(q.v,17.8);
  }
  if(!loop&&t>40.8&&t<loopStart)ax+=6.35;
  let load=lift/gravity;
  if(loop){
   const upper=sin(.5*arc)**2;
   const radius=mix(12.9,7.5,upper);
   const speed=max(6.8,q.v);
   const normal=speed*speed/radius+gravity*cos(arc);
   const motor=arc<PI?3.04+3.61*drive:.22;
   q.v+=dt*(motor-gravity*sin(arc)-.011*speed*speed);
   const cap=arc>PI?mix(7.,42.5,smooth(4.08,5.34,arc)):44;
   const applied=clamp(normal,-3.,cap);
   arc+=dt*(applied-gravity*cos(arc))/speed;
   q.x-=dt*speed*cos(arc);
   q.y+=dt*speed*sin(arc);
   q.vy=speed*sin(arc);
   q.tilt=arc+.099*sin(arc);q.tiltRate=0;
   load=max(0,applied/gravity);
   if(arc>=TAU){
    q.tilt-=TAU;loop=false;exited=true;
   }
  }else{
   q.v=max(.22,q.v+ax*dt);q.vy+=ay*dt;
   q.x-=q.v*dt;q.y+=q.vy*dt;
   let pitch=Math.atan2(q.vy,q.v)-.13;
   if(plunge>0&&t<a)pitch=mix(pitch,-.96,plunge*.87);
   if(inSea)pitch=clamp(pitch,-.89,.8);
   if(t-a>0&&t-a<1.58)pitch=mix(-.92,pitch,smooth(.72,1.57,t-a));
   if(takingOff)pitch=mix(pitch,.44,.64);
   spring(q,'tilt',pitch,7.4);
  }
  q.vz+=az*dt;q.z+=q.vz*dt;
  spring(q,'bank',Math.atan2(az,gravity),5.5);
  spring(q,'flex',clamp((load-1)*.26+.5*press,-.11,.86),11,.5);
  q.span=spread;
  q.stroke=phase;
  q.load=load;
  q.wet=water;
  q.head=Math.atan2(q.vz,max(3,q.v));
  trajectory.push({...q,tilt:q.tilt+(exited?TAU:0),arc,glide,paddle,scull,submerged,press});
 }
}
const glides=[[1.08,2.28],[8.61,11],[15,19.36],[21.97,23.78],[41,42.16],[46.18,48.12],
 [54,57],[58,61],[67,70],[81,84],[107,113],[117,119.75],[121.2,123.6],[128,132],[141,147],[157,160.8],[162.77,176]];

// Floats are separated fore/aft and port/starboard. Their displaced volumes
// supply righting moments. A shattered hull takes on water through the low
// side until its maximum displacement can no longer support the load.
const blastTime=151.44;
const guns=[
 // The cutter shoots across the water. In the reverse shot the dragon
 // fires back, giving the chase a cause rather than another flyby.
 {boat:2,fire:38.58,flight:1.18,miss:2.8,kick:1},
 {boat:4,fire:62.36,flight:1.05,miss:-1.91,kick:1},
 {fire:144.51,flight:1.49,miss:8.7,kick:1},
 {fire:144.83,flight:1.54,miss:-10.8,kick:-1},
 {fire:145.4,flight:1.44,miss:9.8,kick:1},
 {fire:146.47,flight:1.64,miss:-4.9,kick:-1},
 {fire:146.79,flight:1.45,miss:3.4,kick:1}
];
function hullRun(i){
 const [when,beam,speed]=fleet[i],pass=attacks.find(a=>a[1]===i);
 const {x,z}=readState(trajectory,when);
 const base=x-(pass?pass[3]:0);
 const out=[],first=max(0,Math.floor(when-35)),last=min(duration,Math.ceil(when+39));
 const ship={x:base+(when-first)*speed,z:z+beam,y:-.19,v:speed,vy:0,vz:0,
  yaw:0,yawRate:0,heel:0,heelRate:0,pitch:0,pitchRate:0,
  spar:0,spin:0,flood:0,slap:0,damage:0,age:0};
 const f=ship,flag=i===10;
 const keel=flag?1.27:1;
 let broken=false,ruptured=false,slapped=false;
 for(let n=0;n<=(last-first)*Hz;n++){
  const t=first+n*dt,age=t-alarm[i];
  f.age=age;
  f.damage=pass?.[2]?max(0,age):0;
  if(i===4&&age>.71&&!broken){broken=true;f.spin=.71;}
  for(const salvo of guns){
   if(i!==(salvo.boat??10))continue;
   if(t>=salvo.fire&&t-dt<salvo.fire){
    f.v-=.32;f.heelRate+=salvo.kick*.42;f.pitchRate-=.15;
   }
  }
  if(flag&&t>=blastTime&&!ruptured){
   ruptured=true;
   // Impulse below the aft hatch: kick, upward recoil and a list.
   f.vy+=5.7;f.v-=2.88;f.vz-=4.9;
   f.heelRate-=3.96;f.pitchRate+=1.62;f.yawRate-=.83;
  }
  const h=swellHeight(f.x,f.z,t);
  const lowSide=f.y-1.43*abs(sin(f.heel));
  if(ruptured)f.flood+=dt*.24*sqrt(max(.03,h+.36-lowSide));
  let buoy=0,right=0,trim=0;
  for(const a of [-1,1])for(const b of [-1,1]){
   const dx=a*2.94*keel,dz=b*1.29*keel;
   const sea=swellHeight(f.x+dx,f.z+dz,t);
   const y=f.y+dx*sin(f.pitch)-dz*sin(f.heel);
   const rate=f.vy+dx*f.pitchRate-dz*f.heelRate;
   const immersion=clamp((sea-y+.66)/.93,0,1.89);
   const force=max(0,gravity*immersion-2.88*rate*min(1,immersion))*.25;
   buoy+=force;right-=dz*force;trim+=dx*force;
  }
  const hazard=smooth(-.52,.4,age)*exp(-max(0,age-.4)*.64);
  const side=Math.sign(beam);
  const loss=broken?smooth(.26,1.41,f.spar):ruptured?1:smooth(0,6,f.damage)*.73;
  const thrust=.177*speed*speed*(1.-loss);
  f.v+=dt*(thrust-(.177+.39*loss)*abs(f.v)*f.v);
  f.vz+=dt*((f.v*sin(f.yaw)-f.vz)*.96);
  f.yawRate+=dt*(side*hazard*1.54-1.56*f.yawRate-.58*f.yaw);
  f.yaw+=dt*f.yawRate;
  f.x-=f.v*cos(f.yaw)*dt;f.z+=f.vz*dt;
  // A spar is a massive pendulum. The upper yard hits first, drags
  // under, kicks the boat and floats back up against the shroud.
  if(broken){
   const tip=f.y+1.35+6.71*cos(f.spar-f.heel);
   const wet=smooth(.72,-.44,tip-h);
   f.spin+=dt*(2.43*sin(f.spar+.2)-.48*f.spin-wet*(3.92+2.48*f.spin));
   f.spar+=f.spin*dt;
   if(!slapped&&wet>.25){
    slapped=true;f.slap=t;
    f.heelRate+=1.44*f.spin;f.vy-=2.31;
    f.vz-=2.04;f.yawRate+=.78;f.spin*=.31;
   }
   right-=3.25*sin(f.spar);
  }
  const vanishing=clamp(f.flood*.91);
  const mass=1+f.flood;
  const rollTorque=right*.72-side*hazard*4.45-2.36*f.heelRate
         -2.59*f.heel*(1-vanishing)-13.1*vanishing;
  f.heelRate+=dt*rollTorque/(1.61*mass);
  f.pitchRate+=dt*(trim*.127-1.13*f.pitchRate-2.8*f.pitch-3.17*vanishing)/mass;
  f.vy+=dt*((buoy+.13*(h-f.y))/mass-gravity-.49*f.vy);
  f.y+=dt*f.vy;f.pitch+=dt*f.pitchRate;f.heel+=dt*f.heelRate;
  f.heel=clamp(f.heel,-1.67,1.67);
  f.pitch=clamp(f.pitch,-.76,.76);
  out.push({...ship});
 }
 return {out,first};
}
function helm(i,t){
 const {out,first}=fleetState[i];
 return readState(out,t-first);
}
function shipAt(i,t){
 const h=helm(i,t);
 return new T.Vector3(h.x,h.y,h.z);
}
function localDeck(i,t,x,y,z){
 const h=helm(i,t);
 return new T.Vector3(x,y,z).applyEuler(new T.Euler(h.heel,h.yaw,h.pitch,'YZX')).add(new T.Vector3(h.x,h.y,h.z));
}
function bakeWorld(){
 simulateFlight();
 fleetState=fleet.map((_,i)=>hullRun(i));
}

