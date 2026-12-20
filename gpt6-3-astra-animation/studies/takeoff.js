'use strict';
studies.takeoff={label:'Water takeoff',start:34,length:7.625,width:35.8,center:[-10.66,6.03,0],view:[-54,0,86],
 prepare(){buildLaunch(trajectory,34,7.625);}
};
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
