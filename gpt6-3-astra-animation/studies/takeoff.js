'use strict';
studies.takeoff={label:'Water takeoff',start:34,length:7.625,width:35.5,center:[-11.93,5.69,0],view:[-77,0,86],
 prepare(){buildLaunch(trajectory,34,7.625);}
};
// Muscles drive the humerus; the forearm yields under load. Integrate
// the reaction on the body, including buoyancy and drag on re-entry.
function buildLaunch(frames,start,length){
 const strokes=[[0,.03],[.37,.29],[.86,1.08],[1.03,1.01],[1.58,-.56],[1.81,-.62],
  [2.14,-.48],[2.68,.37],[2.82,.42],[3.12,-.28],[3.35,-.18],
  [3.43,-.23],[3.61,.24],[3.97,1.2],[4.12,1.08],[4.58,-.73],[4.83,-.76],
  [5.21,1.24],[5.43,1.19],[5.69,-.08],[6.08,-.63],[6.45,-.53],[6.81,1.19],[6.91,1.12],[7.27,-.74],[7.5,-.78],[7.65,-.56]];
 let y=1.23,vy=0,x=0,v=.54;
 const muscle={wrist:0,wristRate:0,lift:0,liftRate:0,hip:0,hipRate:0,tilt:.06,tiltRate:0};
 const first=Math.round(start*Hz);
 for(let j=0;j<=Math.ceil(length*Hz)+1;j++){
  const i=first+j,t=j/Hz,q=frames[i];
  const angle=track(strokes,t)[0],rate=(angle-track(strokes,t-dt)[0])/dt;
  const power=max(0,-rate),recover=max(0,rate);
  // A pair of footfalls straddles the high wing; the last push
  // finishes as the wrist approaches its lower reversal.
  const stride=(t-4.26)*TAU/.84;
  const plant=(phase)=>max(0,cos(phase))**2;
  const run=envelope(3.59,6.02,t,.27);
  const push=run*(plant(stride)+plant(stride+PI));
  const stroke=(stride-1.1)/PI;
  const wet=smooth(1.78,.28,y);
  const load=smooth(3,1,y);
  const depth=smooth(.55,-.38,y+4.3*sin(muscle.wrist)-.59);
  spring(muscle,'wrist',angle+.035*power,depth>0?8:13,.83);
  const work=power*(t<2?4.85:t<3.6?.45:t<5?3.23:t<6.6?6.15:5.31);
  spring(muscle,'lift',work,t<3.5?21:33,.71);
  const buoyant=wet*(gravity+23*max(0,1.-y))-wet*(vy<0?4.2:5)*vy;
  const lift=muscle.lift+min(8.2,.035*v*v);
  const slam=envelope(2.56,3.13,t,.18);
  const anchored=envelope(4.6,5.91,t,.21);
  const tear=envelope(5.81,6.06,t,.098);
  const ay=buoyant+lift+push*(4.45+.6*anchored)+7.7*tear-gravity
     -.13*vy-.36*recover*load-.97*recover*envelope(6.3,7.15,t,.16)-1.13*max(0,vy)*anchored-3.8*min(0,vy)*slam;
  vy+=ay*dt;y+=vy*dt;
  v+=dt*(power*(t<2?2.33:t<3.56?.21:1.39)+push*4.25+tear*19-(.016+1.21*wet+.087*depth+.075*anchored)*v*v);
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
  q.scapula+=.27*envelope(.26,.9,t,.28)+.37*slam;
  q.eyeLift-=.63*envelope(2.76,3.78,t,.31);
  q.tilt-=.16*envelope(2.72,3.65,t,.23);
  if(t>3.45){
   const w=smooth(3.45,3.93,t),hold=1-smooth(5.65,6.55,t);
   const pull=clamp(muscle.lift/20);
   q.bank=mix(q.bank,.19*sin(stride)*run-.18*hold+.151*sin(5*t),w);
   q.tilt=mix(q.tilt,.052+muscle.tilt*.59-.021*recover,w);
   q.rudder=mix(q.rudder,-.24+.48*smooth(5.81,7.35,t),w);
   q.scapula=mix(q.scapula,.12*recover-.057*power+.23*pull,w);
   q.breast=mix(q.breast,.031*vy-.19*pull+.046*push,w);
   q.eyeLift=mix(q.eyeLift,-.13*pull-.15*vy+.18*hold,w);
   q.hip=mix(q.hip,.39*muscle.hip-.32*push+.13*hold,w);
   q.gazePitch=mix(q.gazePitch,-.86*q.tilt-.12*pull,w);
   q.arm=mix(q.arm,angle+.26*drag+.09*pull,w);
   q.tip=mix(q.tip,muscle.wrist+.61*drag+.37*pull,w);
   q.reach=stroke;
   q.effort=mix(load,.27*hold+.32*drag,w);
   const brace=envelope(5.14,5.76,t,.24)+envelope(6.56,7.27,t,.265);
   const thrust=envelope(4.33,4.88,t,.22)+tear+envelope(7.19,7.77,t,.19);
   q.breast+=.36*thrust-.4*brace;
   q.scapula+=.43*brace-.31*thrust;
   q.tip-=.25*recover/5;
   q.arm-=.21*pull;
   q.rudder-=.34*envelope(5.87,6.71,t,.31);
   q.arm+=.24*envelope(5.68,6.12,t,.165);
   q.tip+=.22*envelope(5.75,6.23,t,.18);
   q.hip-=.61*thrust+.26*envelope(5.91,6.7,t,.34);
   q.eyeLift-=.22*thrust;
   q.tilt+=.107*thrust-.087*brace;
  }
 }
}
