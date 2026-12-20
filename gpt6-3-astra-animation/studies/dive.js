'use strict';
studies.dive={label:'Dive recovery',start:46,length:5,width:44.8,center:[-15.4,10.28,0],view:[-138,-1,86],speed:.75,
 prepare(){studyDive(trajectory,46,3.75);}
};
// Integrate speed along the tangent and rotate it only as fast as
// the spread wings can supply normal acceleration. No altitude target.
function studyForces(t,body){
 const {v,a}=body,open=smooth(.74,1.39,t);
 const pressure=.174*v*v*open;
 const catchAir=1-smooth(1.49,2.09,t);
 const beat=envelope(2.39,2.81,t,.184);
 const support=pressure*catchAir+open*(1-catchAir)*(2.2+beat*42.8);
 const brake=.017*v*v*open+.196*support*catchAir+.011*support*support/v;
 const rate=(support-gravity*cos(a))/v;
 body.a+=rate*dt;
 body.v+=(.73+beat*10.2-gravity*sin(a)-brake)*dt;
 body.x-=body.v*cos(body.a)*dt;
 body.y+=body.v*sin(body.a)*dt;
 return {support,open,beat,rate};
}

function studyDive(frames,start,length){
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
 // The leading edge presents early. The digits keep rising under
 // pressure, then pass the elbow on the way down. The next beat
 // begins while the feet are still hanging below the keel.
 const key=[[0,.06],[.59,.06],[.89,.19],[1.19,.03],[1.42,.86],[1.53,.89],[1.84,-.43],[1.97,-.38],[2.32,1.23],[2.42,1.15],[2.78,-.54],[3.09,-.52],[3.57,.92],[3.82,.71]];
 for(let j=0;j<=Math.ceil(Hz*length)+1;j++){
  const i=first+j,t=j/Hz,q=frames[i];
  const {support,open,beat,rate}=studyForces(t,path);
  const g=support/gravity,heavy=max(0,g-1);
  const arm=track(key,t)[0],speed=(arm-track(key,t-dt)[0])/dt;
  spring(rig,'wrist',arm+.19*heavy-.066*speed,17,.69);
  spring(rig,'keel',-.29*heavy+.46*beat,14,.48);
  spring(rig,'hind',.51*rig.keel-.29*rate-.79*beat,7.1,.58);
  spring(rig,'pitch',path.a+.155*rate-.26*beat,9,.63);
  spring(rig,'neck',rig.keel+.064*heavy,9,.73);
  const slam=envelope(1.37,1.83,t,.171);
  const buckle=envelope(1.51,2.15,t,.29);
  const recoil=envelope(1.73,2.42,t,.28);
  const braced=envelope(2.14,2.61,t,.21);
  const tuck=1-smooth(.59,1.14,t);
  const dip=envelope(1.4,2.38,t,.33);
  Object.assign(q,{x:path.x,y:path.y,z:0,v:path.v,vy:path.v*sin(path.a),tilt:TAU+rig.pitch-.23*buckle+.137*recoil,
   head:0,bank:-.16+.18*open+.48*buckle-.26*recoil+.16*beat,stroke:3.38*t,
   span:1-tuck,submerged:0,wet:0,angle:arm,angleRate:speed,load:g,flex:.04*heavy,
   breast:rig.keel+.34*recoil-.58*braced-.74*slam-.47*envelope(3.23,3.89,t,.32),hip:rig.hind-.63*buckle,
   scapula:.23*heavy-.8*beat+.47*slam+.41*braced,
   eyeLift:rig.neck+.22*rate-.47*dip+.34*recoil,
   gazePitch:.18*rate-.25*dip,bow:0,distalWater:.95,streamline:0,
   tailWet:0,tailDrag:0,rudder:.28+.14*envelope(.25,1.81,t,.62)-.22*envelope(1.49,2.29,t,.3)+.06*smooth(2.68,3.48,t),
   glide:1-beat,pitchMemory:TAU+rig.pitch,arm:arm-.047*heavy,tip:rig.wrist,effort:0,reach:envelope(1.38,3.26,t,.58),
   mixRig:1,diveMix:1,diveLoad:heavy,flightFold:tuck});
 }
}
