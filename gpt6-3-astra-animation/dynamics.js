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
// Alternating foot plants use one stride clock in the forces, rig and spray.
// angle 0 = forward extension, pi/2 = deepest point, pi = kick spent.
function surfaceStride(u,height){
 return envelope(-.4,3.9,u,.41)*smooth(4.86,2.86,height-1.21*envelope(1.62,2.95,u,.55));
}
function runStride(u,v){
 return u*(7.35+.11*min(14,v))+.12;
}
function feathering(q){return smooth(-.2,2.57,q.angleRate)}
function launchRun(q,u,submerged,water,press,spread,short){
 const power=max(0,-q.angleRate),up=max(0,q.angleRate);
 const speed=q.v;
 const support=smooth(3.38,1.82,q.y)*smooth(-.83,.42,q.y);
 const strike=abs(sin(runStride(u,speed)));
 const contact=support*smooth(.13,.97,strike);
 // Water pushes back on each foot; it can't kick when the toes are clear.
 // At planing speed the wet cross section of the breast falls sharply.
 const hull=1.-smooth(.45,1.98,q.y);
 const drag=.034+.118*submerged*hull+.029*support;
 const shove=(3.8+press*11+2.14*power)*spread;
 const plow=water*(1-feathering(q))*min(.026*speed*speed,10.);
 let ax=shove+contact*11.2-drag*speed*speed-plow;
 // The first drives are shallow thrust strokes. Only a fully extended wing
 // with enough relative airspeed can carry the entire weight.
 const plane=clamp(speed/11.6);
 const release=smooth(11.5,15.4,speed);
 const waterLift=9.6*submerged+5.42*contact+press*10.1+2.47*support*plane;
 const air=plane*plane*(2.11+5.2*release)*spread;
 const strokeLift=(.64+4.56*release)*power*spread;
 const effort=clamp(1.-.095*max(0,q.y-(short?3.6:6))-.067*max(0,q.vy-4),.16,1.);
 let lift=waterLift+(air+strokeLift)*effort;
 // On the chase the swimmer punches up from depth. On the long
 // run the spread feet and dragging hips absorb forward momentum
 // until the last committed reach converts speed into climb.
 if(short){
  lift+=12.4*envelope(-.52,.13,u,.19)+1.4*envelope(.78,1.94,u,.28);
 }else{
  const braking=surfaceStride(u,q.y)*smooth(1.68,2.17,u);
  ax-=braking*.02*q.v*q.v;
  lift-=braking*.2;
  const finalDrive=envelope(2.55,3.61,u,.26)*power;
  lift+=finalDrive*2.73-2.93*envelope(3.4,4.68,u,.32);
  ax+=finalDrive*1.83;
 }
 const ay=lift-gravity-(.32+.83*support)*q.vy-1.56*up*support;
 return {ax,ay,lift};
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
  const short=end===launches[1];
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
  const takingOff=u>-.68&&u<(short?3.8:4.69);
  const glide=max(...glides.map(([l,r])=>envelope(l,r,t,.91)));
  const pilot=1-glide;
  const feather=1-.53*max(0,-sin(phase));
  const target=mix(.052,.05+.96*cos(phase-.27),pilot);
  const reach=takingOff?mix(.32,.0,smooth(7.,13.,q.v)):0;
  // Rotational inertia: the down-going membrane experiences a much
  // greater torque in water. Upstroke feathers, unloading the joints.
  const bladeY=height+4.5*sin(q.angle)-.62;
  const water=spread*smooth(.83,-.45,bladeY);
  const torque=(target+reach-q.angle)*155-q.angleRate*15;
  const resistance=water*q.angleRate*(q.angleRate<0?29:4.4);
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
   const run=launchRun(q,u,submerged,water,press,spread,short);
   lift=run.lift;ay=run.ay;ax=run.ax;
  }
  // Overreach after the aerial miss. One wing stalls. Gravity
  // wins until the next drive, and the low spar brakes in the sea.
  const stumble=envelope(78.39,79.34,t,.18);
  const splash=envelope(79.04,79.79,t,.21)*smooth(.8,-.8,bladeY-5*sin(q.bank));
  if(t>78.39&&t<82.4){
   const kick=envelope(79.16,80.,t,.2);
   const arrest=kick*(14.1+5.94*max(0,-q.angleRate));
   lift=lift*(1-.9*stumble)+arrest;
   ay=mix(ay,-gravity-.31*q.vy,stumble)+arrest;
   ax-=.142*splash*q.v*q.v;
   ax+=4.14*envelope(79.65,81.,t,.27);
   az+=stumble*5.4-splash*12.1;
   // Skim back up only far enough to turn after the fish.
   const check=envelope(80.,82.26,t,.25);
   ay=mix(ay,clamp((7.93-3.62*smooth(80.65,81.96,t)-q.y)*3.-1.85*q.vy,-9.81,8.2),check);
   ax+=check*2.54;
  }
  ay-=submerged*.182*abs(q.vy)*q.vy;
  if(kicking)ax-=.9;
  // Roll into the vertical plane with kinetic energy. Integrate tangential
  // speed under gravity and thrust. Speed sets the turn rate, not a spline.
  if(!loop&&!exited&&t>=loopStart){
   loop=true;
   q.v=max(q.v,17.8);
  }
  if(!loop&&t>40.8&&t<loopStart)ax+=5.63;
  // A submerged tail is a brake. Estimate its swept area from the
  // downward reach and the local swell, and remove kinetic energy from
  // both phases of the manoeuvre, not just the straight exit.
  const hauling=loop||exited&&t<49.54;
  const reachDown=4.6+1.1*q.flex+1.42*sin(q.tilt);
  const tailWet=hauling&&arc>4.7?smooth(-.2,2.32,reachDown+swellHeight(q.x+4,q.z,t)-q.y):0;
  const tailDrag=tailWet*.046*q.v*q.v;
  ax-=tailDrag;
  let load=lift/gravity;
  if(loop){
   const upper=sin(.5*arc)**2;
   const radius=mix(12.9,7.5,upper);
   const speed=max(6.8,q.v);
   const normal=speed*speed/radius+gravity*cos(arc);
   const motor=arc<PI?3.04+3.61*drive:.22;
   q.v+=dt*(motor-gravity*sin(arc)-.011*speed*speed-tailDrag);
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
   if(t>a&&t-a<1.92)pitch=mix(-.87,pitch,smooth(.56,1.92,t-a));
   if(takingOff)pitch=mix(.25,clamp(Math.atan2(q.vy,q.v),-.11,.36),smooth(-.22,1.,u));
   spring(q,'tilt',pitch,7.4);
  }
  q.vz+=az*dt;q.z+=q.vz*dt;
  const drop=.94*envelope(78.36,79.48,t,.34)-.41*envelope(79.42,80.48,t,.42);
  spring(q,'bank',Math.atan2(az,gravity)+drop,t>78.36&&t<80.48?7.8:5.5);
  spring(q,'flex',clamp((load-1)*.26+.5*press,-.11,.86),11,.5);
  q.span=spread;
  q.stroke=phase;
  q.load=load;
  q.wet=water;
  q.head=Math.atan2(q.vz,max(3,q.v));
  trajectory.push({...q,tailWet,tailDrag,tilt:q.tilt+(exited?TAU:0),arc,glide,paddle,scull,submerged,press});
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
 {boat:4,fire:62.01,flight:1.02,miss:3.42,kick:1},
 {fire:144.51,flight:1.49,miss:6.04,kick:1},
 {fire:144.83,flight:1.54,miss:-6.21,kick:-1},
 {fire:145.4,flight:1.44,miss:8.74,kick:1},
 {fire:146.47,flight:1.64,miss:-4.9,kick:-1},
 {fire:146.79,flight:1.45,miss:3.4,kick:1},
 // This round crosses under the muzzle during the last drive.
 {boat:2,fire:36.83,flight:1.39,miss:-3.29,kick:.66,warning:true}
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
   if(salvo.boat===4||i!==(salvo.boat??10))continue;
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
  const hazard=smooth(-.52,.4,age)*exp(-max(0,age-.4)*.64)*(i===1?1.28:i===0?.73:1);
  if(i===1){
   const slam=envelope(13.66,14.18,t,.19);
   f.heelRate+=dt*(2.83*slam-2.47*envelope(14.15,14.83,t,.29));
   f.vz-=dt*3.8*slam;
  }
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
  // A short fishing hull follows the local trough; cap overshoot by
  // its remaining draft. Unlike the flagship it has no explosive recoil.
  if(i===0){
   const maxHeight=.38*h+.62*swellHeight(f.x-2.72,f.z+.9,t)-.47-.55*max(0,-f.heel);
   if(f.y>maxHeight)f.y=mix(f.y,maxHeight,.58);
   f.y-=dt*.27;
  }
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
// A shallow barrel, not an axial spin. Ease up into the bank and
// carry the lifted mass sideways before returning to the dive line.
function barrel(q,t){
 if(t<=16.26||t>=20.12)return;
 const phase=TAU*(t-16.26)/3.86;
 const lift=1-cos(phase);
 q.y+=.88*lift;
 q.z+=1.57*lift*sin(phase);
 const vy=.88*sin(phase)*TAU/3.86;
 const vz=1.57*(sin(phase)**2+lift*cos(phase))*TAU/3.86;
 q.vy+=vy;q.vz+=vz;
 q.head+=Math.atan2(vz,q.v)*.71;
 q.tilt+=Math.atan2(vy,q.v)*.65;
}
// Carry the attack pitch into the loop. The tangent of the integrated
// arc starts level, but the body is still nose down as we enter it.
// A jump here would propagate once per vertebra as each samples it.
function easeIntoLoop(){
 const i=loopStart*Hz-32,j=i+48;
 const a=trajectory[i].tilt,b=trajectory[j].tilt;
 const m=(a-trajectory[i-1].tilt)*(j-i);
 const n=(trajectory[j+1].tilt-b)*(j-i);
 for(let k=i+1;k<j;k++){
  const u=(k-i)/(j-i);
  trajectory[k].tilt=mix(a,b,u*u*(3-2*u))+u*(1-u)*((1-u)*m-u*n);
 }
}
// The full ascent carries momentum through the cut. Use velocity
// constraints on the breach rather than switching straight from
// swimming thrust to planing at the first exposed rib.
function loadedLaunch(){
 const first=34*Hz,last=Math.round(38.62*Hz);
 const before=trajectory[first],after=trajectory[last];
 const keys=[
  [34,before.y,before.vy,before.x,-before.v],
  [34.66,1.46,8.53,-366.36,-4.65],
  [35.25,4.28,.59,-370.77,-10.6],
  [35.8,3.04,-4.81,-377.57,-12.8],
  [36.16,1.34,-1.95,-381.35,-7.1],
  [36.43,1.47,2.17,-383.18,-8.63],
  [37.12,3.64,1.46,-391.83,-13.26],
  [37.65,3.03,-2.31,-397.44,-10.74],
  [38.06,4.45,7.86,-403.65,-17.08],
  [last/Hz,after.y,after.vy,after.x,-after.v]
 ];
 let j=1;
 for(let i=first+1;i<last;i++){
  const t=i/Hz,q=trajectory[i];
  while(t>keys[j][0])j++;
  const a=keys[j-1],b=keys[j],span=b[0]-a[0],u=(t-a[0])/span;
  for(const k of [1,3]){
   const m=a[k+1],n=b[k+1],d=(b[k]-a[k])/span;
   const c=3*d-2*m-n,e=m+n-2*d;
   const position=a[k]+span*u*(m+u*(c+e*u)),rate=m+u*(2*c+3*e*u);
   if(k===1){q.y=position;q.vy=rate;}
   else{q.x=position;q.v=-rate;}
  }
  // A soaked wrist feathers out over the whole recovery, instead
  // of snapping up at the offshore (dry) angular speed.
  const recover=s=>-.66+1.43*smooth(35.94,36.36,s);
  const feather=envelope(35.8,36.52,t,.13);
  q.angle=mix(q.angle,recover(t),feather);
  q.angleRate=mix(q.angleRate,(recover(t+dt)-recover(t-dt))/(2*dt),feather);
  q.angle-=.31*envelope(34.64,35.36,t,.29);
  q.tilt+=.45*envelope(34.19,35.47,t,.54)-.24*envelope(35.31,36.48,t,.41)+.18*envelope(36.29,37.15,t,.38);
  const depth=swellHeight(q.x,q.z,t)-q.y;
  q.submerged=smooth(-1.02,1,depth+.79);
  q.angleRate-=.31*(envelope(34.64,35.36,t+dt,.29)-envelope(34.64,35.36,t-dt,.29))/(2*dt);
  q.wet=q.span*smooth(-.83,.45,depth-4.5*sin(q.angle)+.62);
 }
}
// The first stroke catches the upward turn. The second spends
// the last of the speed. Stop beating at the top; fall over the nose.
function powerLoop(){
 const keys=[[42.51,1],[42.99,1.08],[43.47,-1.04],[43.59,-1.08],
  [43.98,.98],[44.14,1.11],[44.62,-.95],[44.88,-.57],
  [45.25,-.18],[45.68,.19],[46.13,.11],[46.52,.07]];
 for(let i=Math.floor(42.52*Hz);i<46.52*Hz;i++){
  const q=trajectory[i],s=i/Hz,k=envelope(42.52,46.52,s,.35);
  const a=track(keys,s)[0];
  const rate=(track(keys,s+dt)[0]-track(keys,s-dt)[0])/(2*dt);
  q.angle=mix(q.angle,a,k);
  q.angleRate=mix(q.angleRate,rate,k);
  q.flex*=1-.54*k;
  q.glide=max(q.glide,envelope(44.86,46.46,s,.46));
 }
}
function bakeWorld(){
 simulateFlight();
 loadedLaunch();
 easeIntoLoop();
 powerLoop();
 trajectory.forEach((q,i)=>{
  const t=i/Hz;
  barrel(q,t);
  // Keep the final circling bank in the same history as every other
  // turn. Otherwise the spine keeps following the straight outtake.
  if(t>154.16){
   const u=t-154.16,k=smooth(0,.62,u);
   q.head=mix(q.head,-min(PI,.7*u)+.44*smooth(3.78,5.3,u),k);
   q.bank=mix(q.bank,-.71*envelope(0,4.94,u,.99),k);
   q.tilt=mix(q.tilt,TAU-.05+.16*sin(1.3*u)*exp(-.19*u),k);
  }
 });
 solveBody();
 fleetState=fleet.map((_,i)=>hullRun(i));
}
// The centre of mass is not a rigid parent for the whole animal.
// Compute the reaction of the sternum and of the pelvis to the back
// stroke separately. Store every sample so seeking has no warm-up.
function solveBody(){
 const rig={rib:0,ribRate:0,hip:0,hipRate:0,brace:0,braceRate:0,compression:0,compressionRate:0};
 const memory=.39*Hz,delay=Math.floor(memory);
 const at=(i,delay)=>trajectory[clamp(i+Math.round(delay*Hz),0,trajectory.length-1)];
 for(let i=0;i<trajectory.length;i++){
  const t=i/Hz,q=trajectory[i];
  const {paddle,pull,fold}=posture(q,t);
  const u=t-closeTo(launches,t);
  const hauling=envelope(-.41,3.83,u,.45);
  const level=(1-fold)*(1-paddle);
  // Force reaches the wrist before the breastbone. Compress at the
  // beginning of a stroke, then let inertia carry the keel up past it.
  const force=clamp((q.load-.64)*.61-.085*q.angleRate,0,1.36);
  spring(rig,'brace',force*level,19,.77);
  const arch=rig.brace;
  const impulse=-(.93*q.angle+.21*arch+.21*max(0,-q.angleRate)*.2);
  const mass=level*mix(1,.69,hauling);
  spring(rig,'rib',impulse*mass,11.6,.73);
  spring(rig,'hip',rig.rib,7.3,.86);
  const extension=smooth(.4,1.28,u)*(1-smooth(2.74,3.76,u));
  // Load changes abruptly as we leave the arc. Let the thorax
  // unload over several frames rather than snapping on that sample.
  spring(rig,'compression',clamp((q.load-1.26)/2.1),22,.86);
  const highG=rig.compression*pull;
  const recent=at(i,-.28),ahead=at(i,.31);
  const pitchLead=clamp(ahead.tilt-q.tilt,-.4,.65);
  const pitchLag=clamp(q.tilt-recent.tilt,-.4,.62);
  // Hold the wings out against the descent. Load builds before
  // the rib cage reaches its lowest point; release on the rebound.
  const dip=highG*(.16+.22*arch)+pull*arch*(.25*q.tailWet-.18*at(i,-.16).tailWet);
  const settling=hauling*envelope(1.28,3.22,u,.39)*smooth(.09,.94,q.angle);
  q.breast=rig.rib*(1-.61*pull)-dip-.32*settling;
  // The shoulder girdle leads the stroke. At high G the spars carry
  // the load while the keel continues down between them.
  q.scapula=level*(.29*q.angle+.073*q.angleRate-.12*arch)+.48*highG;
  const hanging=extension*(.34+.084*clamp(q.vy,0,6));
  const drag=clamp(q.tailDrag*.054);
  q.hip=clamp(.74*rig.hip-.095*q.vy*level-hanging-.84*settling-.85*drag-1.44*pitchLag*pull,
    q.breast-1.27,q.breast+.98);
  // While the head rounds the turn the pelvis is still high on the
  // descending path. The sternum bottoms first; the mass behind it
  // keeps falling until the lumbar chain catches it.
  const lagged=at(i,-.24);
  const plunge=clamp((lagged.y-q.y)*.35,-.48,1.17);
  q.hip=mix(q.hip,plunge-.48*highG-.72*drag-.53*pitchLag,pull);
  // Level the gaze on the mean flight line rather than counteranimating
  // the jaw. Ignore deliberate target changes, rolls and entry pitch.
  const stable=(1-paddle)*(1-fold)*(1-pull)*(1-.71*hauling)*(1-smooth(.12,.7,abs(q.tilt-Math.round(q.tilt/TAU)*TAU)));
  let spineY=0,angle=0;
  for(let k=-6;k<=6;k++){
   const n=at(i,k*.094);
   spineY+=n.y/13;angle+=n.tilt/13;
  }
  q.gazePitch=stable*clamp(angle-q.tilt,-.18,.18)+.67*pull*pitchLead;
  q.eyeLift=stable*clamp(spineY-q.y+2.08*(angle-q.tilt),-.73,.73)
    +pull*(1.53*pitchLead+.22*highG);
  q.eyeLift=clamp(q.eyeLift,q.breast-.76,q.breast+.87+.38*pull);
  // Flare before the trough. At full span the spars hold while
  // the breast continues down; unload into the next drive.
  const catchAir=smooth(46.84,47.21,t)*(1-smooth(47.26,47.58,t));
  const crush=smooth(47.24,47.54,t)*(1-smooth(47.54,47.99,t));
  const rebound=smooth(47.61,47.92,t)*(1-smooth(47.93,48.33,t));
  const sag=smooth(47.25,47.63,t)*(1-smooth(47.75,48.24,t));
  const spread=envelope(46.77,47.49,t,.24);
  const tension=smooth(47.16,47.55,t)*(1-smooth(47.55,47.81,t));
  q.breast+=1.28*catchAir+.1*spread-.62*crush+.19*rebound;
  q.hip+=.52*catchAir-.49*sag;
  q.scapula+=.85*crush+.33*catchAir-.32*rebound+.26*tension-.34*spread;
  q.eyeLift+=.38*catchAir-1.08*sag+.15*rebound-.29*envelope(47.45,48.05,t,.22);
  q.gazePitch+=-.36*sag+.21*smooth(47.82,48.15,t)*(1-smooth(48.19,48.56,t));
  q.flex+=.23*crush-.18*catchAir+.19*envelope(47.14,47.69,t,.22)+.13*tension-.22*spread;
  // Take a bite of air on the way down, not after levelling out.
  const drive=smooth(47.28,47.59,t)*(1-smooth(47.7,48.04,t));
  const heave=envelope(47.3,47.94,t,.25);
  q.flex+=.094*envelope(47.02,47.64,t,.22)-.28*heave-.19*drive;
  q.scapula-=.39*heave+.3*drive;
  q.eyeLift-=.25*envelope(47.46,47.94,t,.21);
  q.hip-=.31*envelope(47.57,48.12,t,.22);
  const recoil=envelope(38.12,38.89,t,.27);
  q.eyeLift+=.68*recoil;
  q.gazePitch+=.19*recoil;
  q.scapula+=.18*recoil;
  q.bow=arch;
  q.pitchMemory=mix(trajectory[max(0,i-delay)].tilt,trajectory[max(0,i-delay-1)].tilt,memory-delay);
  q.steer=paddle*clamp(at(i,.14).head-at(i,-.27).head,-.86,.86);
  // The shoulders cross first. Don't uncoil a dry tail when only
  // the breast is below water, or flick it straight on emergence.
  q.distalWater=(at(i,-.19).submerged+2*at(i,-.39).submerged+at(i,-.59).submerged)*.25;
  const entry=t-closeTo(entries,t);
  q.streamline=envelope(-1.21,1.45,entry,.83);
 }
}
