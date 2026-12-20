'use strict';
// Planar free body, in metres and fractions of body mass. Each node
// tracks the displacement of its station from bind, not a pose goal.
// The paired shoulders receive all aerodynamic force. Neither the
// sternum nor the rear body can feel it except through the two links.
// Drag and lift are reduced-order response curves, not CFD. Feet,
// tail and spars use proxy contact depths. Only the mass centre is
// momentum-constrained; roll, pitch and neck are damped followers.
function loadPath(frames,start,length,drive,initial,source={air:1,water:1}){
 const [height,vx,vy,pitch,dive]=initial;
 const node=m=>({m,x:0,y:height,vx,vy,fx:0,fy:0});
 const roots=node(.18),keel=node(.47),hips=node(.35),nodes=[roots,keel,hips];
 const rig={arm:drive[0][1],armRate:0,wrist:drive[0][1],wristRate:0,
  pitch,pitchRate:0,neck:0,neckRate:0,tail:0,tailRate:0,roll:0,rollRate:0};
 const first=Math.round(start*Hz);
 // Pose history for the delayed lumbar chain at the first shutter.
 for(let j=1;j<Hz&&first>=j;j++){
  Object.assign(frames[first-j],{tilt:(dive?TAU:0)+pitch,head:0,bank:0});
 }
 // Split the shoulder lump into the fixed socket and moving wings.
 // Its centroid integrates only external forces and the rib link;
 // measure the spring extension and wet contact at the socket.
 const wingShare=.142/roots.m;
 let offset=0,offsetSpeed=0;
 const h=dt/4;
 function link(a,b,k,c){
  // Equal and opposite impulses. Rising stiffness limits extension.
  const dx=a.x-b.x,dy=a.y-b.y;
  const stiffness=k*(1+1.67*(dx*dx+dy*dy));
  const x=dx*stiffness+(a.vx-b.vx)*c,y=dy*stiffness+(a.vy-b.vy)*c;
  a.fx-=x;b.fx+=x;a.fy-=y;b.fy+=y;
  return y;
 }
 let pressure=0,load=0,wet=0,tail=0,momentumError=0;
 const total=k=>nodes.reduce((sum,p)=>sum+p.m*p[k],0);
 for(let j=0;j<=Math.ceil(length*Hz)+1;j++){
  const t=j*dt;
  const [intent,spread,incidence,feather]=track(drive,t);
  const stride=(t-2.67)*TAU/.83;
  const run=dive?0:envelope(2.17,4.88,t,.32);
  let strideLoad=0;
  for(let sub=0;sub<4;sub++){
   const x0=total('vx'),y0=total('vy');
   for(const p of nodes){p.fx=0;p.fy=-gravity*p.m}
   // Torque-limited flight muscles. Air pressure opposes the
   // downstroke, bends the wrist and slows the loaded humerus.
   const torque=clamp(242*(intent-rig.arm)-21*rig.armRate,-96,96);
   rig.armRate+=h*(torque+pressure*.68+source.water*max(0,pressure)*wet*(dive?4.53:3.18));
   rig.arm+=h*rig.armRate;
   rig.wristRate+=h*(143*(rig.arm-rig.wrist)-16*rig.wristRate+pressure*1.73);
   rig.wrist+=h*rig.wristRate;
   const speed=Math.hypot(x0,y0),theta=dive?Math.atan2(y0,x0):0;
   const nx=-sin(theta),ny=cos(theta);
   const arm=.68*rig.arm+.32*rig.wrist,rate=.68*rig.armRate+.32*rig.wristRate;
   const old=offset;
   offset=wingShare*2.52*(sin(arm)-sin(drive[0][1]));
   offsetSpeed=(offset-old)/h;
   const span=max(.16,cos(arm))*spread;
   const down=-3.48*rate*max(.38,cos(arm));
   const slip=down-(roots.vx*nx+(roots.vy-offsetSpeed)*ny)*(dive?.24:.49);
   const flight=incidence*speed*speed*span;
   const rowing=(dive?.148:.176)*slip*abs(slip)*spread*(slip<0?feather:1);
   wet=smooth(.43,-.63,roots.y-offset+.29+4.42*sin(arm)*ny);
   const depth=max(0,.24-roots.y+offset-5.34*sin(arm)*ny);
   const water=dive?min(14,depth*8.2+wet*clamp(1.21*down,-7,11))*spread:
    min(23,depth*14+wet*clamp(.95*down,-8,12))*spread;
   const air=source.air*clamp(flight+rowing,-9,53);
   pressure=air+source.water*water;
   const thrust=source.air*max(0,rowing)*.36+source.water*max(0,water)*.48;
   const drag=source.air*(.006*speed*speed+.194*abs(air)*span)*(dive?1:.31);
   roots.fx+=pressure*nx+(thrust-drag)*ny;
   roots.fy+=pressure*ny-(thrust-drag)*nx;
   // Water does work at the actual displacement and velocity of
   // each station. The last kick can only push while a foot is wet.
   function immerse(p,line,area){
    const depth=max(0,line-p.y);
    const fraction=source.water*smooth(0,.85,depth)*area;
    p.fy+=fraction*(gravity+16*max(0,depth-.73)-p.vy*(p.vy<0?3.65:2.5));
    p.fx-=fraction*.68*p.vx*abs(p.vx);
   }
   immerse(keel,1.72,.63);immerse(hips,1.81,.55);
   tail=source.water*(dive?smooth(5.6,3.41,hips.y+2.3*max(0,-rig.pitch)-.42*rig.tail):smooth(3.35,1.29,hips.y+rig.tail));
   hips.fx-=(dive?.038:.039)*tail*hips.vx*abs(hips.vx);
   hips.fy-=.95*tail*hips.vy;
   // A foot only drives while its pad is submerged and pressing
   // water aft. On return the hock folds, reducing frontal area.
   for(const side of [-1,1])if(run){
    const stance=side*cos(stride),swing=side*sin(stride);
    const ankle=hips.y-2.15-.63*stance;
    const area=run*smooth(.05,-.31,ankle)*source.water;
    const slip=1.27*TAU/.83*stance-hips.vx;
    const press=-(hips.vy+.63*TAU/.83*swing);
    const resistance=area*max(0,stance)**2;
    strideLoad+=side*resistance*slip*abs(slip)*.33/4;
    hips.fx+=resistance*slip*abs(slip)*.33;
    hips.fy+=resistance*(.52*max(0,press)**2+.18*max(0,slip)**2);
   }
   const external=k=>nodes.reduce((sum,p)=>sum+p[k],0);
   const px=x0+h*external('fx'),py=y0+h*external('fy');
   roots.y-=offset;roots.vy-=offsetSpeed;
   load=link(roots,keel,dive?37:27,dive?2.08:2.47);
   roots.y+=offset;roots.vy+=offsetSpeed;
   link(keel,hips,11.5,1.74);
   for(const p of nodes){
    p.vx+=h*p.fx/p.m;p.vy+=h*p.fy/p.m;
    p.x+=h*p.vx;p.y+=h*p.vy;
   }
   momentumError=max(momentumError,abs(total('vx')-px),abs(total('vy')-py));
  }
  const a=dive?Math.atan2(total('vy'),total('vx')):.062+.062*total('vy');
  spring(rig,'pitch',a+.005*load,10,.76);
  const n=p=>(p.y-keel.y)*cos(rig.pitch)-(p.x-keel.x)*sin(rig.pitch);
  const along=p=>(keel.x-p.x)*cos(rig.pitch)+(keel.y-p.y)*sin(rig.pitch);
  const shoulder=n(roots)-offset*cos(rig.pitch),rear=n(hips);
  spring(rig,'neck',-.035*keel.fy-.19*rig.pitch,9,.56);
  spring(rig,'tail',.16*hips.vy-.19*rear,6,.65);
  spring(rig,'roll',(.29*run*cos(stride)+.018*strideLoad+wet*.37-.16*shoulder)-dive*(.018*rig.armRate-.038*rig.wristRate),9,.64);
  Object.assign(frames[first+j],{x:-keel.x,y:keel.y,z:0,v:keel.vx,vy:keel.vy,
   tilt:(dive?TAU:0)+rig.pitch,head:0,bank:rig.roll,stroke:t*3.5,
   span:spread,submerged:0,wet,angle:rig.arm,angleRate:rig.armRate,load:pressure/gravity,
   flex:0,breast:0,hip:rear,scapula:shoulder,eyeLift:rig.neck,gazePitch:-.53*rig.pitch,
   bow:0,distalWater:.94,streamline:0,tailWet:0,tailDrag:0,rudder:.09-.035*rig.tail,
   glide:1,pitchMemory:(dive?TAU:0)+rig.pitch,arm:rig.arm,tip:rig.wrist,effort:.41*wet,
   run,strideLoad,reach:dive?0:(stride-1.1)/PI,mixRig:1,diveMix:dive,diveLoad:0,flightFold:1-spread,
   rootX:along(roots)+offset*sin(rig.pitch),hipX:along(hips),transmitted:load,comY:total('y'),comV:total('vy'),comU:total('vx'),momentumError});
 }
}
