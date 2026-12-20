'use strict';
studies.dive={label:'Dive recovery',start:46,length:5,width:46,center:[-13.14,10.14,0],view:[-39,0,86],speed:.75,
 prepare(){buildDive(trajectory,46,3.75);}
};
// Integrate speed along the tangent and rotate it only as fast as
// the spread wings can supply normal acceleration. No altitude target.
function diveMotion(t,body){
 const {v,a}=body,open=smooth(.94,1.3,t);
 const pressure=.254*v*v*open;
 const catchAir=1-smooth(1.39,1.85,t);
 const beat=envelope(2.38,2.92,t,.21);
 const support=pressure*catchAir+open*(1-catchAir)*(4.17+beat*27.8);
 const brake=.026*v*v*open+.268*support*catchAir+envelope(1.68,2.32,t,.24)*.118*v*v;
 const rate=(support-gravity*cos(a))/v;
 body.a+=rate*dt;
 body.v+=(.73+beat*13.8-gravity*sin(a)-brake)*dt;
 body.x-=body.v*cos(body.a)*dt;
 body.y+=body.v*sin(body.a)*dt;
 return {support,open,beat,rate};
}

function buildDive(frames,start,length){
 const path={x:0,y:16.66,a:-.41,v:8.3};
 const rig={keel:0,keelRate:0,hind:0,hindRate:0,neck:0,neckRate:0,
  pitch:path.a,pitchRate:0,wrist:.1,wristRate:0};
 const first=Math.round(start*Hz);
 // Continue the dive backwards for the spine's short pose history.
 for(let j=1;j<Hz;j++){
  frames[first-j].tilt=TAU+path.a+.64*j/Hz;
  frames[first-j].bank=-.16;
  frames[first-j].head=0;
 }
 const key=[[0,.08],[.69,.09],[1.03,.63],[1.41,.92],[1.76,-.28],[2.1,-.24],[2.51,1.23],[2.63,.61],[2.95,-.37],[3.15,-.29],[3.56,.84],[3.82,.28]];
 for(let j=0;j<=Math.ceil(Hz*length)+1;j++){
  const i=first+j,t=j/Hz,q=frames[i];
  const {support,open,beat,rate}=diveMotion(t,path);
  const g=support/gravity,heavy=max(0,g-1);
  const arm=track(key,t)[0],speed=(arm-track(key,t-dt)[0])/dt;
  spring(rig,'wrist',arm+.07*heavy-.052*speed,15,.68);
  spring(rig,'keel',-.45*heavy+1.31*beat,9,.46);
  spring(rig,'hind',.55*rig.keel-.17*rate-1.12*beat,7.8,.55);
  spring(rig,'pitch',path.a+.23*rate-.29*beat,12,.78);
  spring(rig,'neck',rig.keel-.105*heavy,7,.49);
  const slam=envelope(1.29,1.79,t,.19);
  const buckle=envelope(1.51,2.15,t,.29);
  const recoil=envelope(1.62,2.42,t,.35);
  const braced=envelope(2.23,2.77,t,.24);
  const tuck=1-smooth(.59,1.14,t);
  const dip=envelope(1.4,2.38,t,.33);
  Object.assign(q,{x:path.x,y:path.y,z:0,v:path.v,vy:path.v*sin(path.a),tilt:TAU+rig.pitch-.15*buckle+.14*recoil,
   head:0,bank:-.16+.18*open+.34*buckle-.39*recoil+.08*beat,stroke:3.38*t,
   span:1-tuck,submerged:0,wet:0,angle:arm,angleRate:speed,load:g,flex:.04*heavy,
   breast:rig.keel+.19*recoil-.7*braced-.37*slam-.43*envelope(3.23,3.89,t,.31),hip:rig.hind-1.14*buckle,scapula:.24*heavy-.76*beat+.58*slam+.36*braced,eyeLift:rig.neck+.27*rate-.16*dip+.35*recoil,
   gazePitch:.22*rate-.49*dip,bow:0,distalWater:.95,streamline:0,
   tailWet:0,tailDrag:0,rudder:.28+.14*envelope(.25,1.81,t,.62)-.36*envelope(1.49,2.29,t,.3)+.06*smooth(2.68,3.48,t),
   glide:1-beat,pitchMemory:TAU+rig.pitch,arm:arm-.04*heavy,tip:rig.wrist-.05*heavy,effort:0,reach:0,
   mixRig:1,diveMix:1,diveLoad:heavy,flightFold:tuck});
 }
}
