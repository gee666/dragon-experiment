'use strict';
// Accepted round 15 motion. The comparison studies have separate
// drivers so that changing a study cannot replace a shot in the film.
// Muscles drive the humerus; the forearm yields under load. Integrate
// the reaction on the body, including buoyancy and drag on re-entry.
function buildLaunch(frames,start,length){
 const strokes=[[0,.03],[.37,.29],[.86,1.08],[1.03,1.01],[1.58,-.56],[1.81,-.62],
  [2.14,-.48],[2.68,.37],[2.82,.42],[3.12,-.28],[3.35,-.18],
  [3.68,.13],[4.04,1.26],[4.28,1.23],[4.68,-.85],[4.87,-.88],
  [5.42,1.39],[5.64,1.29],[6,-1.17],[6.13,-1.09],[6.79,1.16],[6.87,1.1],[7.22,-1.05],[7.54,-.96]];
 let y=1.23,vy=0,x=0,v=.54;
 const muscle={wrist:0,wristRate:0,lift:0,liftRate:0,hip:0,hipRate:0,tilt:.06,tiltRate:0};
 const first=Math.round(start*Hz);
 for(let j=0;j<=Math.ceil(length*Hz)+1;j++){
  const i=first+j,t=j/Hz,q=frames[i];
  const angle=track(strokes,t)[0],rate=(angle-track(strokes,t-dt)[0])/dt;
  const power=max(0,-rate),recover=max(0,rate);
  const stroke=smooth(.96,1.72,t)+smooth(4.09,4.78,t)+smooth(5.39,5.88,t);
  const wet=smooth(1.78,.28,y);
  const load=smooth(3,1,y);
  const depth=smooth(.55,-.38,y+4.3*sin(muscle.wrist)-.59);
  spring(muscle,'wrist',angle+.035*power,depth>0?8:13,.83);
  const work=power*(t<2?4.85:t<3.6?.45:t<5?3.94:t<6.4?4.52:4.42);
  spring(muscle,'lift',work,21,.71);
  const buoyant=wet*(gravity+23*max(0,1.-y))-wet*(vy<0?4.2:5)*vy;
  const lift=muscle.lift+min(8.2,.052*v*v);
  const ay=buoyant+lift-gravity-.13*vy-.36*recover*load;
  vy+=ay*dt;y+=vy*dt;
  v+=dt*(power*(t<2?2.33:t<3.56?.21:1.72)-(.016+1.21*wet+.087*depth)*v*v);
  x-=dt*v;
  const hit=envelope(2.71,3.68,t,.36);
  spring(muscle,'tilt',clamp(.055+.04*vy+.008*work,-.23,.43),8,.78);
  spring(muscle,'hip',clamp(-.172*vy-.23*load,-1.23,.58),7.7);
  const drag=(1-smooth(4.87,6.1,t))*smooth(.15,-.43,angle);
  const strain=muscle.lift/21;
  const buckle=envelope(2.76,3.3,t,.22);
  Object.assign(q,{x,y,z:0,v,vy,tilt:muscle.tilt-.15*buckle,head:.24*hit-.18*envelope(3.37,4.5,t,.39),
   bank:.16*sin(t*3.28+1.1)+.52*hit-.24*envelope(3.26,4.8,t,.54)+.24*envelope(5.39,6.3,t,.42),stroke:t*3.28,
   span:1,submerged:0,wet:depth,angle,angleRate:rate,load:lift/gravity,flex:0,
   breast:-.24*strain+.094*vy-.3*buckle-.52*envelope(3.85,4.56,t,.19)-.8*envelope(5.32,5.92,t,.18),hip:muscle.hip+.39*hit-.47*envelope(4.25,5.13,t,.29)-.42*envelope(5.56,6.31,t,.29),
   scapula:-.11*power+.098*recover+.22*strain+.39*buckle+.34*envelope(4.11,4.76,t,.27),eyeLift:-.051*vy-.49*envelope(2.96,3.47,t,.24),
   gazePitch:-.51*muscle.tilt+.35*buckle,bow:0,distalWater:.91,streamline:0,tailWet:0,tailDrag:0,
   rudder:.2-.38*envelope(1.54,3.65,t,.74)+.058*smooth(5.84,7.06,t)-.26*envelope(4.57,6.25,t,.49),glide:0,pitchMemory:muscle.tilt,
   mixRig:1,diveMix:0,arm:angle+.33*drag+.31*envelope(5.6,6.53,t,.31),tip:muscle.wrist+.91*drag+.17*strain+.39*envelope(5.8,6.51,t,.23),effort:load,reach:stroke});
  // Break the recovery into plunge, catch and release. Rotation
  // about the shoulder carries the head and drives the hips opposite.
  const gather=envelope(3.88,4.65,t,.26)+envelope(5.36,5.89,t,.2)+envelope(6.54,7.12,t,.26);
  const punch=envelope(4.51,5.19,t,.21)+envelope(5.83,6.39,t,.21)+envelope(6.98,7.6,t,.22);
  q.tilt+=.134*punch-.083*gather+.087*envelope(3.02,3.93,t,.28)*sin(13*t);
  q.scapula+=.69*gather-.52*punch;
  q.breast+=.39*punch-.31*gather;
  q.eyeLift+=.25*gather-.48*punch;
  q.gazePitch-=.29*punch;
  q.hip-=.41*punch;
  q.arm+=.18*gather-.09*punch;
  q.tip+=.11*gather-.02*punch;
 }
}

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

function posePair(t,j){
 // Reach, grip, first effort, slip. Plant a forearm, take a second
 // purchase and rotate onto the deck around a single fixed knee.
 const time=t;
 t=track([[0,0],[2.45,2.45],[3.4,3.22],[4.28,3.8],[4.95,4.38],[5.67,4.91],[6.3,5.52],[7,6.12],[8.35,7.44]],time)[0];
 const reach=smooth(.06,.88,t),grip=smooth(.35,.92,t);
 const lift=smooth(.94,1.36,t)*(1-.47*smooth(1.26,1.74,t))*(1-smooth(1.72,2.03,t)),slip=envelope(1.73,2.48,t,.29);
 const brace=smooth(2.03,2.66,t),haul=smooth(2.49,3.08,t);
 // The first tug spends itself lifting only the shoulders. They lose
 // a few centimetres, set the elbow and heave a second time.
 const give=.51*smooth(2.76,3.11,t)-.095*smooth(3.07,3.23,t)+.585*smooth(3.27,3.62,t);
 const stop=envelope(3.58,4.17,t,.19);
 const snag=envelope(3.44,4.59,t,.32);
 const stumble=envelope(4.09,4.79,t,.22);
 const thrust=smooth(4.52,4.91,t);
 const swing=envelope(4.99,5.54,t,.22);
 const dip=envelope(4.61,5.28,t,.23),yielding=envelope(5.63,6.96,t,.48);
 const knee=smooth(3.55,4.16,t),roll=smooth(4.14,4.94,t);
 const kick=smooth(4.99,5.61,t),settle=smooth(5.17,5.6,t);
 const slump=smooth(5.47,5.84,t)*(1.-.84*smooth(6.58,7.36,t)),breath=smooth(5.56,6.31,t)*sin(6*t);
 const strain=.022*sin(31*t)*(lift+haul*(1-roll));
 const w=.13*sin(5*t)*(1-grip);
 // Left knee, right knee and both boots of the rescuer do not slide.
 const yLean=.53+.68*reach-.74*lift+.22*slip-.71*brace-.89*haul+.36*snag-.17*give+.51*roll+.34*slump-.39*yielding+.04*dip+.41*stop-.25*stumble+.24*swing;
 const kneeZ=.24;
 const yZ=kneeZ-.29+.32*reach-.12*lift+.05*slip-.085*brace-.12*haul-.065*give+.084*snag-.11*roll-.061*yielding+.057*stop+.041*stumble;
 const rise=smooth(2.35,3.11,t)*(1-smooth(3.47,4.76,t));
 const yY=.262+sqrt(max(.028,.373**2-(yZ-kneeZ)**2))+.074*rise;
 j[8].set(-.07,yY,yZ,yLean+strain);
 // One foot steps forward during the failed pull, drives, then folds.
 const stepIn=smooth(1.89,2.64,t),stepOut=smooth(4.75,5.41,t);
 const plantFoot=stepIn-stepOut;
 j[9].set(-.27,.283+.35*plantFoot,kneeZ+.09*plantFoot-.131*haul*plantFoot,0);
 j[10].set(-.33,.277+.127*sin(PI*plantFoot),-.1+.53*plantFoot,0);
 j[11].set(.15,.281,.1,0);j[12].set(.21,.279,-.24,0);
 j[15].set(.51+.52*reach-.59*lift+.26*slip-.68*give+.24*snag-.47*yielding+.34*stop+.05*breath,-.14,0,0);
 const redY=-.51+w+.27*reach+.36*lift-.04*slip+.3*brace+.36*give+.056*roll+.182*thrust-.074*stumble-.143*slump-.04*swing+.036*breath;
 const redZ=2.06-.38*reach-.23*lift+.09*slip-.14*brace-.22*give-.18*roll-.099*thrust-.15*kick;
 const redLean=.78-.3*reach+.28*lift+.23*brace+.19*give+.12*snag+.19*stop+.13*stumble-.48*thrust-.12*kick+.19*swing+.69*slump+.087*breath;
 j[0].set(-.06-.11*knee+.21*kick,redY,redZ,redLean+strain);
 j[7].set(-.41+.45*grip+.47*give+.54*snag-.62*kick+.54*stumble+.18*swing+1.14*slump+.09*breath,.12+.44*slump,0,0);
 // Lead knee clears the lip, then stays put. The second foot still kicks.
 const beat=.091*sin(11*t)*(.3+.7*envelope(2.3,4.78,t,.39)),plant=smooth(3.83,4.22,t),toe=smooth(5.16,5.74,t);
 j[1].set(-.29,mix(redY-.21,.285,knee)+.258*sin(PI*knee),mix(redZ+.13,.85,knee),0);
 j[2].set(-.38,mix(j[1].y-.198,.295,plant)+.226*sin(PI*plant),mix(j[1].z+.32,1.162,plant),0);
 j[3].set(.18,mix(redY-.21+beat,.285,kick)+.21*sin(PI*kick),mix(redZ+.24,.68,kick),0);
 j[4].set(.29,mix(j[3].y-.27+beat,.28,toe)+.11*envelope(4.14,4.69,t,.19)+.191*sin(PI*toe),mix(j[3].z+.27,.91,toe),0);
 for(const id of [1,2,3,4]){
  const limit=.287-1.4*smooth(1.21,1.53,j[id].z);
  j[id].y=max(limit,j[id].y);
 }
 // Solve both arms to the same grip. The free hands use opposite
 // sides of the hatch so one person can hang from the other.
 const yS=yY+.46*cos(yLean),zS=yZ+.46*sin(yLean);
 const yT=redY+.46*cos(redLean),zT=redZ-.46*sin(redLean);
 const handY=(yS+yT)*.5-.092+.12*haul;
 const handZ=(zS+zT)*.5;
 const letGo=smooth(4.71,5.31,t);
 j[13].set(-.36,mix(.82,handY,reach),mix(.46,handZ,reach),0);
 j[5].set(-.36,mix(redY+.59,handY,grip),mix(redZ-.57,handZ+.04,grip),0);
 j[13].lerp(new T.Vector4(-.27,yT-.092,zT-.084,0),letGo);
 j[5].lerp(new T.Vector4(-.34,max(.244,yT-.46),mix(.56,.28,slump),0),letGo);
 j[14].set(.25,.25+.36*(1-reach),.688,0);
 j[14].lerp(new T.Vector4(.25,handY-.025,handZ+.07,0),max(lift,brace)*(1-slump));
 j[14].lerp(new T.Vector4(.24,.244,.2,0),settle);
 j[6].set(.27,mix(redY+.5,.24,grip),mix(redZ-.65,.89,grip)-.21*haul,brace*(1-roll));
 j[6].lerp(new T.Vector4(.22,max(.24,yT-.54),zT-.18,0),roll);
 const release=smooth(6.85,7.53,t);
 j[13].lerp(new T.Vector4(-.27,.48,.4,0),release);
 return {load:grip*(.21+.4*lift+.16*slip+.39*brace+.4*knee),haul,kick};
}
function prepareRescue(){
 const q={pitch:0,pitchRate:0,heave:.1,heaveRate:0},j=makePair();
 raftPath=[];
 for(let n=0;n<Hz*9;n++){
  const t=n/Hz,{load,haul,kick}=posePair(t,j);
  const moment=j[8].z+.31*sin(j[8].w)+load*min(j[0].z,1.05);
  spring(q,'pitch',.292*moment-.05*haul-.111*kick+.058*envelope(3.84,4.51,t,.28)-.054*envelope(6.57,7.23,t,.28),8.1,.45);
  spring(q,'heave',.159-.111*load-.095*envelope(4.55,5.09,t,.2),.84*10,.61);
  raftPath.push({...q});
 }
}
