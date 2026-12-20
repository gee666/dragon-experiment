'use strict';
// Deck coordinates: +z outboard, y up. Two masses for the helper;
// pelvis, abdomen, shoulders and dragging leg for the swimmer.
// Planted contacts are zero-mass pivots.
// Anchor corrections accumulate as impulses on the hatch, including
// the downward reaction when someone pushes away from the deck.
let transferPath;
function solveTransfer(support=1){
 const path=[],raft={pitch:0,pitchRate:0,heave:.17,heaveRate:0};
 const node=(z,y,m)=>({z,y,m,vz:0,vy:0});
 const seat=node(.007,.601,.56),back=node(.285,.968,.44);
 const pelvis=node(1.657,-.32,.276),chest=node(1.391,.061,.342);
 const waist=node(1.524,-.13,.229);
 // The hanging thigh is not supported until it clears the edge.
 const leg=node(1.81,-.603,.153);
 const people=[seat,back,pelvis,waist,chest,leg],knee=node(.139,.28,0);
 const elbow=node(1.132,.256,0),palm=node(.817,.24,0),hand=node(.494,.242,0);
 const shin=node(.808,.282,0);
 let load,moment;
 function reaction(a,z,y){
  load+=y;
  moment+=y*a.z-z*(a.y-.16);
 }
 // Project a fixed-length bone or one-way cable. Split corrections
 // by inverse mass. A pin takes the entire opposing reaction.
 function link(a,b,length,strength=1,rope=false){
  const z=b.z-a.z,y=b.y-a.y,d=Math.hypot(z,y)||1;
  if(rope&&d<=length)return;
  const u=1/a.m,v=b.m?1/b.m:0;
  const limit=strength===1?1:.000117;
  const amount=clamp((d-length)*strength/(u+v),-limit,limit)/d;
  a.z+=z*amount*u;a.y+=y*amount*u;
  if(v){b.z-=z*amount*v;b.y-=y*amount*v}
  else reaction(b,z*amount,y*amount);
 }
 function pivot(a,b,angle,strength){
  const z=b.z-a.z,y=b.y-a.y;
  const along=sin(angle)*z+cos(angle)*y;
  const dz=(along*sin(angle)-z)*strength,dy=(along*cos(angle)-y)*strength;
  const r=a.m?a.m/(a.m+b.m):1;
  b.z+=dz*r;b.y+=dy*r;a.z-=dz*(1-r);a.y-=dy*(1-r);
  // Angular motor is braced against the ground; include the couple.
  if(!a.m)reaction(b,dz*b.m,dy*b.m);
  else if(support)moment+=(dy*z-dz*y)*r*b.m;
 }
 function edge(a){
  const z=max(0,a.z-1.21),y=max(0,a.y-.16),d=Math.hypot(z,y);
  if(d>=.114)return;
  const dz=d?z*(.114/d-1):0,dy=d?y*(.114/d-1):.274-a.y;
  a.z+=dz;a.y+=dy;
  const friction=clamp(a.z0-a.z,-.345*dy,.345*dy);
  a.z+=friction;
  reaction(a,a.m*(dz+friction),a.m*dy);
 }
 // Joint corrections for muscles are capped in mass-metres per
 // iteration. The 14 passes and 96 Hz timestep are part of that tuning.
 // Passive links use strength 1 and have no muscle budget.
 const motor=[
 // seconds, thigh from upright, torso angle, combined arm length
 [0,-.39,.65,1.24],[.72,.34,1.26,1.19],[1.02,.31,1.21,1.08],
 [1.404,-.16,.394,1.18],[1.59,-.105,.35,1.19],[1.88,.37,1.3,1.22],
 [2.08,.45,1.16,1.22],[2.77,.11,.66,1.11],[3.02,-.14,.31,1.09],
 [3.27,-.08,.41,1.14],[3.66,-.44,-.21,1.035],[3.93,-.226,.14,1.19],[4.16,-.47,-.18,.98],
 [4.51,-.14,.693,.885],[4.77,-.085,.78,.73],[4.998,-.39,.14,.653],[5.213,-.45,.075,.61],
 [5.44,-.24,.694,.61],[5.84,-.55,.231,.68],[6.32,-.59,.03,.68],
 [6.82,-.75,-.25,.67],[7.32,-.7,-.17,.68],[8.26,-.54,.13,.68]];
 for(let i=0;i<=Hz*8.5;i++){
  const t=i*dt,[thigh,lean,span]=track(motor,t);
  const grip=smooth(.55,.85,t)*(1-smooth(4.57,5.05,t));
  const brace=smooth(2.36,2.91,t)*(1-smooth(4.55,4.92,t));
  const palmDown=smooth(.48,.85,t)*(1-smooth(2.51,2.87,t));
  const planted=smooth(4.61,5.03,t);
  const hook=smooth(4.96,5.55,t);
  const lock=smooth(5.38,5.89,t);
  const foot=smooth(5.98,6.72,t);
  const push=track([[0,.27],[5.42,.212],[5.93,.472],[6.15,.224],
   [6.31,.267],[6.79,.549],[6.93,.56],[7.16,.315],[7.81,.33],[8.26,.412]],t)[0];
  const angle=track([[0,-.48],[2.32,-.58],[3.26,-.77],[3.95,-1.35],
    [4.86,-1.44],[5.66,-1.46],[5.945,-1.085],[6.222,-1.51],[6.86,-.76],[7.13,-1.38],[7.93,-1.37],[8.22,-1.23]],t)[0];
  const bow=.028*envelope(3.23,5.5,t,.44)+.014*envelope(6.63,7.46,t,.32);
  load=moment=0;
  for(const p of people){
   p.z0=p.z;p.y0=p.y;
   const wet=smooth(.128,-.26,p.y+raft.heave-p.z*raft.pitch);
   p.vz+=dt*(gravity*sin(raft.pitch)-(3+wet*5)*p.vz);
   p.vy+=dt*(gravity*(wet*(p===leg?.76:1.51)-cos(raft.pitch))-(2+wet*5)*p.vy);
   p.z+=dt*p.vz;p.y+=dt*p.vy;
  }
  for(let k=0;k<14;k++){
   pivot(knee,seat,thigh,.031*support);
   pivot(seat,back,lean,.014);
   link(seat,knee,.347,support);
   // The helper pulls on the swimmer, not on a world-space point.
   link(chest,back,span,grip*.32,true);
   link(chest,palm,.604,palmDown*.24*support,true);
   link(chest,elbow,.318,brace*.066*support);
   if(support&&brace>0){
    const up=max(0,elbow.y+.196-chest.y)*.003*brace;
    chest.y+=up;reaction(elbow,0,up*chest.m);
   }
   link(chest,hand,push,planted*.141*support);
   if(support&&planted){
    link(chest,hand,.619,planted,true);
    link(chest,back,.72,envelope(5.16,6.6,t,.37)*.086,true);
   }
   link(pelvis,shin,.335,hook*.14*support,true);
   link(pelvis,shin,.302,lock*support);
   pivot(shin,pelvis,1.29-.98*smooth(6.12,6.87,t),lock*.033*support);
   pivot(pelvis,chest,angle,.004+.007*hook);
   if(support){edge(chest);edge(pelvis);edge(back);edge(seat)}
   // Limit flexion without kinematically joining shoulder and pelvis.
   link(waist,chest,.23);
   link(pelvis,waist,.23);
   link(chest,pelvis,.459-bow,.104);
   if(Math.hypot(chest.y-pelvis.y,chest.z-pelvis.z)<.41)link(chest,pelvis,.41);
   if(support){
    edge(waist);
    // A planted wrist can carry the chest, not turn inside out.
    const stop=max(0,hand.z+.012-chest.z)*planted;
    chest.z+=stop;
    reaction(hand,chest.m*stop,0);
   }
   link(pelvis,leg,.328);
   if(support){
    edge(leg);
    const dz=(.679-leg.z)*foot*.027,dy=(.282-leg.y)*foot*.027;
    leg.z+=dz;leg.y+=dy;
    reaction(leg,leg.m*dz,leg.m*dy);
   }
   link(back,seat,.46);
  }
  for(const p of people){
   p.vz=(p.z-p.z0)/dt;p.vy=(p.y-p.y0)/dt;
  }
  const weight=load/(dt*dt*gravity),torque=moment/(dt*dt*gravity);
  // The springs approximate water restoring the hull. Clip single
  // solver spikes at the buoyancy input only, not in the diagnostic.
  spring(raft,'heave',.276-.087*clamp(weight,-.4,5),7.8,.61);
  spring(raft,'pitch',.106*clamp(torque,-.58,1.65),7.5,.56);
  path.push({...raft,weight,torque,grip,brace,palmDown,planted,hook,
   ly:leg.y,lz:leg.z,wy:waist.y,wz:waist.z,sy:seat.y,sz:seat.z,by:back.y,bz:back.z,py:pelvis.y,pz:pelvis.z,cy:chest.y,cz:chest.z});
 }
 return path;
}
