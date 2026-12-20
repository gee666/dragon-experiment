'use strict';
// Pressure sources are recorded in world space, not parented to the
// actor or camera. Each displaced patch leaves a travelling wave, foam,
// aerated spray and a collapsing hollow. Time is the only playback input.
const impacts=[],bubblePath=[];
const scaleWater=3, patchSize=256;
// Sample the rendered chain rather than a straight line from the hips.
// Mirrors the hinge transforms in the skin shader (bind coordinates, cm).
function tailProbe(i,t,h){
 const [x,y,z]=center[i],s=arc[i],b=h.stroke;
 const point=[x,y,z],w=smooth(478,1027,s),r=(s-510)*.0054;
 function rotate(a,b,ox,oy,angle){
  const x=point[a]-ox,y=point[b]-oy;
  point[a]=x*cos(angle)-y*sin(angle)+ox;
  point[b]=x*sin(angle)+y*cos(angle)+oy;
 }
 const {tuck,fold,pull,roll,paddle}=posture(h,t);
 const stream=.72+.06*cos(t*1.27-r*.56)+.15*h.distalWater+.058*max(fold,tuck,abs(sin(roll)),pull)+.13*tuck;
 rotate(0,1,707,905,-.63*stream*smooth(985,1128,s));
 rotate(0,1,839,891,-1.14*stream*smooth(850,1000,s));
 rotate(0,1,862,781,-1.18*stream*smooth(717,876,s));
 rotate(0,1,753,687,-.56*stream*smooth(543,749,s));
 point[1]+=w*(28*sin(2.08*t-r)+31*sin(b-r*.73));
 point[0]+=w*17*sin(1.35*t-r);
 point[2]+=w*((1-h.distalWater)*101*sin(1.21*t-r)+h.distalWater*19*sin(h.scull-r-1.02)-154*h.bank+.24*(point[1]-786));
 point[0]-=w*clamp(h.tailDrag/12)*42;
 point[1]+=w*(32*pull+64*h.wet+47*h.flex);
 rotate(0,1,604,626,clamp(h.tilt-h.pitchMemory,-.61,.61)*w*(.77-.63*pull)-h.rudder*smooth(514,908,s));
 const chase=smooth(490,1240,s),pelvis=smooth(254,476,s);
 point[1]-=pelvis*(h.hip-h.breast)*100*(1-.43*chase);
 rotate(0,1,481,566,.023*sin(t*1.5)+.016*cos(b-.6)-.06*paddle*sin(h.scull));
 rotate(1,2,550,0,.072*sin(t*.87)+.035*sin(b));
 return [(point[0]-507+22*sin(.79*t))*.01,(517-point[1]-riseAt(h,pull))*.01,point[2]*.01];
}
// Match the wet edge to the bent spar. A simple rigid span would
// penetrate the sea while the membrane was still supported by lift.
function sparProbe(a,t,side,s){
 const {paddle,pull,fold}=posture(a,t);
 const b=a.stroke+.072*side*sin(.76*t),sweep=sin(b-.22);
 const recovery=smooth(.02,.98,-sweep);
 const u=t-closeTo(launches,t);
 const haul=smooth(-.73,-.14,u)*(1.-smooth(.08,.46,u));
 const foot=a.mixRig?0:surfaceStride(u,a.y);
 const k=a.mixRig||0;
 const root=mix(.21+.87*a.angle+side*.09*a.bank-.21*a.bow,-.19+.27*a.flex,pull)+.38*haul+.13*foot;
 const outer=mix(-.23+.96*a.angle-.127*a.angleRate+1.22*a.flex+.28*a.bow,1.13*a.flex+.21*a.bow,pull)+.48*haul+.23*foot;
 const start=mix(root,a.arm,k),end=mix(outer,a.tip,k);
 const bend=.5*(end-start)*s/625,angle=start+2*bend;
 const length=s*(abs(bend)<.001?1.:sin(bend)/bend);
 const x=558+.49*max(0,s-345),f=s/645;
 const depth=-19+.21*(69-116*sin(b-.4-.58*f)+15*recovery-119*haul);
 const tuck=fold*smooth(0,320,s);
 const aft=x+17-28*sweep+41*recovery-507+tuck*s*.64+22*sin(.79*t);
 const localY=502-length*sin(start+bend)+27*sweep+9*sin(b-.8)+21*f*f+depth*cos(angle)
   -(99+95*pull)*a.flex*smooth(0,345,s)+tuck*.11*s-100*a.scapula;
 const span=(54+length*cos(start+bend)+23*sweep-12*recovery+depth*sin(angle)+f*(48+38*sweep-36*recovery))*(1-tuck*.58);
 const bank=.023*sin(t*1.5)+.016*cos(b-.6)-.06*paddle*sin(a.scull);
 const roll=.072*sin(t*.87)+.035*sin(b);
 const up=517-localY-aft*bank+side*span*roll-riseAt(a,pull);
 const dart=.84*a.streamline*(1-paddle);
 const edge=(x-475)*.48;
 const finUp=517-(507-.105*s+.49*edge)-riseAt(a);
 const check=side>0?smooth(79.01,79.24,t)*(1-smooth(79.38,79.89,t)):0;
 const dragged=check*smooth(36,492,s);
 const reach=k*smooth(0,345,s);
 return [.01*(mix(aft,-110+edge+.56*s+22*sin(.79*t),dart)+192*dragged+reach*(186+76*(1-smooth(-.46,.86,a.arm))+16*side)),
         .01*(mix(up,finUp,dart)-side*39*reach-dragged*(112+77*smooth(79.22,79.55,t))),
         side*.01*(1-.25*a.effort*reach)*mix(span,60+s*.218-.21*edge+38*smooth(0,280,s),dart)-.82*dragged];
}
// Dynamic pressure streams the wet tail aft. Use the free tip's
// immersion to load a hinge, then let the stored bend unwind in air.
function streamTail(){
 const hinge={lift:0,liftRate:0};
 const point=new T.Vector3(),frame=new T.Euler();
 for(let i=0;i<trajectory.length;i++){
  const a=trajectory[i],t=i/Hz,u=t-closeTo(launches,t);
  const trailing=max(envelope(1.94,5.08,t,.8),envelope(109.24,113.6,t,.71),envelope(146.84,148.91,t,.44));
  const skim=max(trailing,envelope(.15,5.36,u,.96),envelope(46.71,49.54,t,.45));
  if(a.mixRig===1)continue;
  const solved=a.rudder;
  a.rudder=0;
  if(!skim){hinge.lift=hinge.liftRate=0;continue;}
  frame.set(a.bank+rollAt(t),a.head,-a.tilt,'YZX');
  backbone.solve(t,a);
  point.set(...backbone.probe(tailProbe(124,t,a),arc[124])).applyEuler(frame);
  const depth=swellHeight(a.x+point.x,a.z+point.z,t)-a.y-point.y;
  const length=Math.hypot(point.x-1.1,point.y+1.2);
  const rise=clamp((depth-.36+.31*trailing)/max(3,length),0,.85);
  const peel=smooth(2.98,3.5,u)*smooth(2.4,5.8,a.vy)*(1-trailing);
  const load=(Math.asin(rise)+.27*peel)*smooth(2,11,a.v)*skim;
  spring(hinge,'lift',load,load>hinge.lift?24:7,.91);
  a.rudder=mix(hinge.lift*skim,solved||0,a.mixRig);
 }
}
function recordContacts(){
 streamTail();
 const previous=new Map();
 function sample(t,id,p,r,m,extra=0,skirt=false){
  const old=previous.get(id);
  previous.set(id,{p,t});
  if(!old||t-old.t>.1)return;
  const v=1/(t-old.t);
  const before=old.p;
  const vx=(p.x-before.x)*v,vy=(p.y-before.y)*v,vz=(p.z-before.z)*v;
  const h=swellHeight(p.x,p.z,t),depth=h-p.y;
  const fraction=clamp(.5+.5*depth/r);
  const past=clamp(.5+.5*(swellHeight(before.x,before.z,old.t)-before.y)/r);
  const change=abs(fraction-past)*v;
  const cutting=4*fraction*(1.-fraction);
  const slip=Math.hypot(vx,vz);
  // A blade coming out of the water pulls a low sheet, not the
  // high impact plume of an entering spar. The broad chest carries
  // a thicker bow wave through the first reach.
  const exit=smooth(.2,2.,vy);
  const displaced=skirt?1-.56*exit:id<2?1+1.06*exit:id>=100?.68:1.;
  const energy=m*(r*change+(.21*slip+extra)*cutting)*displaced;
  // A large volume moving just below the surface pushes up a bow wave.
  const swell=m*max(0,vy)*exp(-max(0,depth)*.75)*smooth(-r,0,depth);
  if(energy<.075&&swell<.35)return;
  impacts.push({t,x:p.x,y:h,z:p.z,vx,vz,vy,r,energy,swell,skirt,tail:id>=40&&id<=50});
 }
 const M=new T.Matrix4(),q=new T.Vector3();
 for(let n=1;n<=duration*32;n++){
  const t=n/32;
  const a=trajectory[n*3];
  const swimming=a.y<0;
  if(abs(a.y)<12||swimming){
   backbone.solve(t,a);
   M.makeRotationFromEuler(new T.Euler(a.bank+rollAt(t),a.head,-a.tilt,'YZX'));
   const point=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(M).add(q.set(a.x,a.y,a.z));
   if(swimming){
    // Deposit bubbles along the actual path of the hips, not a
    // horizontal line extending behind the current pose.
    bubblePath[n]=point(...backbone.probe(tailProbe(52,t,a),arc[52]));
   }
   // The leading radii are small. The breast, back and hips displace
   // the bulk of the water. The dragging tail releases it progressively.
   sample(t,0,point(...backbone.probe([-3.75,.62+a.eyeLift,.13],0)),.56,1.32);
   sample(t,1,point(...backbone.probe([-2.42,.19+mix(a.eyeLift,a.breast,.52),0],165)),.77,1.48);
   // Use the actual cross sections here. Oversized spheres made
   // spray under the sternum even when it cleared the crest.
   for(const [id,j,mass] of [[2,35,3.95],[3,46,3.72],[4,56,1.52]]){
    const rib=tailProbe(j,t,a);
    rib[1]-=.14*a.tailWet*(j<=35? smooth(244,368,arc[j]):1.-smooth(368,497,arc[j]));
    sample(t,id,point(...backbone.probe(rib,arc[j])),center[j][3]*.01,mass);
   }
   for(let j=0;j<11;j++){
    const tail=tailProbe(60+j*7,t,a);
    sample(t,40+j,point(...backbone.probe(tail,arc[60+j*7])),.51-.029*j,.61,1.22);
   }
   for(let j=0;j<2;j++){
    const side=2*j-1;
    // Plant on alternate sides and throw a narrow rooster tail on push-off.
    const u=t-closeTo(launches,t);
    const run=a.mixRig?(a.diveMix?0:.71*(1-smooth(4.29,6.74,a.y))):surfaceStride(u,a.y);
    const step=(a.mixRig?1.1+a.reach*PI+.59*sin((t+3)*4):runStride(u,a.v))+PI*(1-j);
    const plant=max(0,sin(step));
    const toe=point(...backbone.probe([1.19-run*1.52*cos(step),-1.87+a.hip-run*(1.07*sin(step)+.18),side*1.15],440));
    sample(t,12+j,toe,.42,.81,5.61*run*plant);
    if(plant*run>.7&&toe.y<swellHeight(toe.x,toe.z,t)+.3){
     impacts.push({t,x:toe.x,y:swellHeight(toe.x,toe.z,t),z:toe.z,r:.31,
      energy:6.4*run*plant,swell:0,vx:7,vy:-3.31,vz:side*5.64});
    }
    // Match the integral of the spar angle used in the vertex shader.
    for(let k=0;k<6;k++){
     const span=128+k*92;
     sample(t,14+j*6+k,point(...backbone.probe(sparProbe(a,t,side,span),280)),.35,.41+.42*a.span,9.2*a.press,true);
    }
   }
  }
  // The sailor falls short of the crest feet first. Carry his
  // horizontal speed into the splash instead of spawning it later.
  if(t>=8.68&&t<=9.93){
   const age=t-8.68,k=clamp(age/1.19);
   const point=localDeck(0,8.68,-2.1,1.71,.78);
   point.x-=(4.47+fleet[0][2])*1.19*k;
   point.z+=5.46*k;
   const h=swellHeight(point.x,point.z,t);
   point.y=mix(point.y,h*.83-.76,k)+4.905*1.19*1.19*k*(1-k);
   sample(t,91,point,.32,.91,1.3);
   point.y-=.5;
   sample(t,92,point,.17,.48);
  }
  // Break up the surface along the moving burn. Only the
  // unarmoured boat gets a water strike.
  if(t>13.03&&t<14.86){
   const hit=strikePoint(attacks[0],t);
   const strength=envelope(13.03,14.86,t,.27);
   impacts.push({t,x:hit.x,y:swellHeight(hit.x,hit.z,t),z:hit.z,
    energy:5.65*strength,swell:2.2*strength,r:1.03,vx:-5.8,vy:-7,vz:1.3});
  }
  if(t>152.8&&t<160.65){
   // Slap at the leading corners, followed by the opposite edge as
   // the hatch rights itself. Keep the contacts as the men climb.
   const frame=floatHatch(t);
   for(let j=0;j<6;j++){
    const x=j<3?-.91:.91,z=(j%3-1)*1.13;
    sample(t,80+j,new T.Vector3(x,.02,z).applyMatrix4(frame),.19,t<154?.97:.21);
   }
  }
  for(let i=0;i<fleet.length;i++){
   if(abs(t-alarm[i])>11)continue;
   const h=helm(i,t),flag=i===10;
   M.makeRotationFromEuler(new T.Euler(h.heel,h.yaw,h.pitch,'YZX'));
   function deck(x,y,z){
    return new T.Vector3(x,y,z).multiplyScalar(flag?1.27:1).applyMatrix4(M).add(q.set(h.x,h.y,h.z));
   }
   const base=100+i*64;
   for(let j=0;j<5;j++){
    const x=(j-2)*1.83;
    for(let k=0;k<2;k++){
     const z=(2*k-1)*(.92-.027*x*x);
     sample(t,base+j*2+k,deck(x,.05,z),.83,flag?1.32:.45,flag?h.flood*2:0);
     if(flag)sample(t,base+12+j*2+k,deck(x,1.43,z),.96,1.46,h.flood*2.4);
    }
   }
   if(i===4&&h.slap>0&&t-h.slap<.34){
    // The yard's angular momentum is arrested across the wet face
    // of the canvas. The same impulse kicks the hull in hullRun().
    const slap=helm(4,h.slap-.05);
    for(let j=0;j<14;j++){
     const y=2.6+j*.36;
     const tip=deck(-2.24+rand()*3.37,1.39+y*cos(h.spar),-y*sin(h.spar));
     const impulse=y*abs(slap.spin)*exp(-5.8*(t-h.slap));
     impacts.push({t,x:tip.x,y:swellHeight(tip.x,tip.z,t),z:tip.z,r:.64,energy:impulse*.86,swell:0,vx:-.63,vy:-impulse,vz:-impulse*.52});
    }
   }
   if(i===4||flag)for(let j=0;j<10;j++){
    const span=.69*j+.63;
    sample(t,base+27+j,deck(-.78,1.39+span*cos(h.spar),-span*sin(h.spar)),.88,1.34,3.);
   }
  }
 }
}

let changeMap,airborne,drain;
function buildWater(){
 recordContacts();
 for(let i=0;i<8;i++){
  const p=U.goldArc.value;
  const t=78.16+sqrt(p.y/4.905)+.022*i,age=t-78.16;
  impacts.push({t,x:p.x-8.17*age,y:0,z:p.z+1.31*age,energy:7.7-i*.5,r:.36,swell:0,vx:-8.17,vy:-12,vz:1.31});
 }
 drain=drainage();
 broadside();
 wreckage();
 impacts.sort((a,b)=>a.t-b.t);
 fans();
 const N=patchSize;
 changeMap=new T.DataTexture(new Uint8Array(N*N*4),N,N);
 changeMap.magFilter=changeMap.minFilter=T.LinearFilter;
 changeMap.generateMipmaps=false;
 U.pressure.value=changeMap;
 const launch=[],velocity=[],look=[];
 for(const e of impacts){
  const {t,x,y,z,vx,vz,vy,r,energy,skirt}=e;
  const force=16.8*(1-exp(-energy/12));
  const count=Math.floor((e.skirt?.6:1)*(3.7*force+2.38*pow(force,1.69)));
  for(let k=0;k<count;k++){
   const a=rand()*TAU,dirX=cos(a),dirZ=sin(a);
   const spread=r*(.81+.64*rand());
   const speed=sqrt(force)*(.45+rand()*.8);
   const high=(.52+rand()**2)*speed*(skirt?(vy>0?.96:1.46):2.11);
   const lateral=skirt?1.46:1.5;
   launch.push(x+spread*dirX,y+rand()*.24-.11,z+spread*dirZ,t);
   // Water picked up on the travelling edge still has some of
   // the tail's velocity. Leave the taller spray behind in the wake.
   const carry=e.tail&&k%3!==0?.73:.23;
   velocity.push(vx*carry+speed*dirX,high,vz*carry+speed*dirZ*lateral);
   look.push(rand(),rand(),sqrt(force)*.26);
  }
 }
 const g=new T.BufferGeometry();
 for(const [key,arr,size] of [['position',velocity,3],['birth',launch,4],['grit',look,3]]){
  g.setAttribute(key,new T.Float32BufferAttribute(arr,size));
 }
 airborne=layer(g,`
 attribute vec4 birth;attribute vec3 grit;
 varying vec4 color;
 void main(){
  float t=clock-birth.w;
  vec3 p=birth.xyz+position*(t/(1.+.24*t));
  p.y-=4.905*t*t;
  float mist=step(.81,grit.x);
  float size=mix(.019+grit.y*.069,.08+grit.y*.19+t*.15,mist)*(.78+.54*grit.z);
  float life=smoothstep(.0,.042,t)*smoothstep(-.3,.16,p.y-birth.y)*(1.-smoothstep(.64,2.,t));
  float bright=clamp(.51+.46*grit.y+.12*p.y,.0,1.);
  color=vec4(mix(vec3(.19,.53,.65),vec3(.97,.99,1.),bright),life*mix(.81,.19,mist));
  if(eye().y<0.||life<.001){gl_Position=vec4(2.);return;}
  gl_Position=projectionMatrix*viewMatrix*vec4(toRig(p),1.);
  gl_PointSize=clamp(50.*size*projectionMatrix[1][1]*frame.y/gl_Position.w,1.,90.);
 }`,`
 varying vec4 color;
 void main(){
  float r=length(gl_PointCoord-.5);
  float a=color.a*(1.-smoothstep(.12,.5,r));
  gl_FragColor=vec4(color.rgb,a);
 }`,2,true,{},true);
}
function firstTime(array,at,stride=1,index=0){
 let lo=0,hi=array.length/stride;
 while(lo<hi){
  const mid=(lo+hi)>>1;
  if((stride===1?array[mid].t:array[mid*stride+index])<at)lo=mid+1;else hi=mid;
 }
 return lo;
}
const foamField=new Float32Array(patchSize*patchSize),heaveField=foamField.slice();
function updateWater(t,p){
 drain(t);
 if(p.y<0){
  U.bubbleTrack.value.forEach((v,i)=>{
   const sample=t*32-i*3;
   const j=Math.floor(sample);
   const start=bubblePath[j]||p;
   v.copy(start).lerp(bubblePath[j+1]||start,sample-j);
  });
 }
 const N=patchSize,center=U.patchOrigin.value;
 const origin=p.clone();
 if(t>150)origin.lerp(shipAt(10,t),smooth(150,152,t));
 if(t>64&&t<69)origin.lerp(shipAt(4,t),envelope(64,69,t,.77));
 center.set(Math.round(origin.x*scaleWater),Math.round(origin.z*scaleWater));
 foamField.fill(0);heaveField.fill(0);
 const births=airborne.geometry.attributes.birth.array;
 const l=firstTime(births,t-2.1,4,3),r=firstTime(births,t+.06,4,3);
 airborne.geometry.setDrawRange(l,max(0,r-l));
 for(let i=firstTime(impacts,t-5);i<impacts.length;i++){
  const e=impacts[i],u=t-e.t;
  if(u<0)break;
  let x=e.x*scaleWater-center.x+N/2-.5,z=e.z*scaleWater-center.y+N/2-.5;
  const radius=scaleWater*(e.r+.41+u*1.03);
  if(x<-radius||z<-radius||x>N+radius||z>N+radius)continue;
  const power=(1-exp(-u*12))*exp(-1.14*u)*e.energy;
  const froth=.115*power,wave=.024*power;
  const mound=.065*e.swell*exp(-u*6.);
  for(let v=max(0,Math.floor(z-radius));v<=min(N-1,z+radius);v++){
   const dz=(v-z)/radius;
   for(let j=max(0,Math.floor(x-radius));j<=min(N-1,x+radius);j++){
    const dx=(j-x)/radius,d2=dx*dx+dz*dz;
    if(d2>1)continue;
    const k=v*N+j,w=(1-d2)**2;
    foamField[k]+=froth*w;
    heaveField[k]+=w*(wave*(d2*5-1.)+mound);
   }
  }
 }
 const data=changeMap.image.data;
 for(let i=0;i<foamField.length;i++){
  data[4*i]=clamp(foamField[i])*255;
  data[4*i+1]=128+clamp(heaveField[i],-1,1)*123;
 }
 center.multiplyScalar(1/scaleWater);changeMap.needsUpdate=true;
}

// Short-lived stretched packets bridge the scales between a foamy wave and
// individual ballistic beads. They fan out perpendicular to the impact.
function fans(){
 const centers=[],vectors=[],vars=[];
 for(const e of impacts){
  if(e.energy<2.5)continue;
  const count=Math.floor(e.energy*1.12);
  for(let j=0;j<count;j++){
   const theta=rand()*TAU,c=cos(theta),s=sin(theta);
   const speed=sqrt(min(18,e.energy))*(.55+.74*rand());
   const width=.18+rand()*.63;
   centers.push(e.x+c*e.r*.83,e.y,e.z+s*e.r*.83,e.t);
   vectors.push(c*speed+e.vx*.17,speed*(e.skirt&&e.vy>0?.87:1.93),s*speed+e.vz*.17,width);
   vars.push(rand()*127.,rand(),rand());
  }
 }
 const g=new T.InstancedBufferGeometry(),face=new T.PlaneGeometry(1,1,3,7);
 g.attributes={...face.attributes};g.index=face.index;
 for(const [name,array,n] of [['root',centers,4],['speed',vectors,4],['form',vars,3]])
  g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(array),n));
 g.instanceCount=vars.length/3;
 return layer(g,`
 attribute vec4 root,speed;
 attribute vec3 form;
 varying vec2 paperUV;
 varying float strength,grain;
 void main(){
  float t=clock-root.w;
  if(t<=0.||t>1.6||eye().y<0.){gl_Position=vec4(2.);return;}
  float u=uv.x*2.-1.,v=uv.y;
  float age=t*(.32+.68*v);
  vec3 p=root.xyz+speed.xyz*age;
  p.y-=4.91*age*age+.52*(1.-v);
  p.xz+=normalize(speed.zx*vec2(1.,-1.))*u*speed.w*(.49+age);
  p.x+=.14*sin(form.x+v*4.+2.*u+t*6.);
  p.y+=.18*cos(form.x+u*2.+v*7.);
  strength=.57*smoothstep(0.,.113,t)*(1.-smoothstep(.25,.73+.36*form.z,t))*smoothstep(-.25,.13,p.y-root.y);
  paperUV=vec2(u,v);grain=form.x;
  gl_Position=projectionMatrix*viewMatrix*vec4(toRig(p),1.);
 }`,`
 varying vec2 paperUV;varying float strength,grain;
 void main(){
  vec2 uv=paperUV;
  float d=length(vec2(uv.x,uv.y*2.-1.));
  float mass=turbulence(vec3(uv*vec2(3.,4.),grain));
  float lace=turbulence(vec3(uv*vec2(17.,8.),grain+3.));
  float alpha=(1.-smoothstep(.28,1.,d))*smoothstep(.08,.73,mass+.46*lace-.32*uv.y);
  vec3 color=mix(vec3(.09,.42,.51),vec3(.94,1.,.97),.66*lace+.54*mass);
  gl_FragColor=vec4(color,strength*alpha);
 }`,2,true);
}

// Trajectories of the flagship volley. Sample the gunwale at the instant of
// firing. The shot, smoke and plunging splash then move independently.
function broadside(){
 for(const [i,shot] of guns.entries()){
  const start=shot.boat?localDeck(shot.boat,shot.fire,2.5,1.81,.84):localDeck(10,shot.fire,4.85-(i-2)*.28,1.91,1.15);
  const end=route(shot.fire+shot.flight);
  if(shot.boat===4)continue;
  if(shot.warning){
   end.x-=4.48;
   end.y+=shot.miss-1.68;
   end.z+=.3;
  }else if(shot.boat===2){
   end.x-=7.48;end.y=0.;end.z+=.91*shot.miss+1.12;
  }else{
   end.x-=i<5?1.1:5.;
   end.y=i<5?end.y+shot.miss:0.;
  }
  const v=end.clone().sub(start).multiplyScalar(1/shot.flight);
  v.y+=.5*gravity*shot.flight;
  // Ballistic intersection with the moving wave field.
  for(let j=4;j<360;j++){
   const t=j/60,p=v.clone().multiplyScalar(t).add(start);
   p.y-=.5*gravity*t*t;
   const h=swellHeight(p.x,p.z,shot.fire+t);
   if(p.y>h)continue;
   for(let k=0;k<17;k++){
    impacts.push({t:shot.fire+t+k*.014,x:p.x+v.x*k*.004,y:h,z:p.z,r:.51,
     energy:17-k*.63,swell:0,vx:v.x*.32,vy:v.y-gravity*t,vz:v.z*.33});
   }
   break;
  }
  layer(motes(2100),`
   uniform vec3 port,velocity;
   uniform float fireTime;
   varying vec4 flare;
   void main(){
    float age=clock-fireTime;
    if(age<0.||age>3.){gl_Position=vec4(2.);return;}
    float t=max(0.,age-.34*position.y*position.y);
    vec3 p=port+velocity*t;
    p.y-=4.905*t*t;
    float a=position.x*6.283185;
    float b=position.z;
    float r=(age-t)*(.3+3.*b);
    p.yz+=r*vec2(cos(a),sin(a));
    float width=.053+.32*b;
    vec3 c=mix(vec3(1.45,.87,.28),vec3(.29,.2,.15),smoothstep(0.,.29,age-t));
    float alpha=(1.-smoothstep(.02,.48,age-t))*.24;
    if(b<.43){
     float life=age-.15*position.y;
     p=port+normalize(velocity)*(.28+life*(1.+b*13.));
     p.yz+=vec2(sin(a),cos(a))*life*(2.7+5.5*b);
     p.y+=1.7*life*position.y;
     p.y+=life*life*1.81;
     width=.43+1.96*b+life*1.14;
     c=mix(vec3(1.71,.73,.055),vec3(.29,.29,.31)+b*.67,smoothstep(.036,.29,life));
     alpha=.074*smoothstep(.0,.035,life)*(1.-smoothstep(.12,1.03,life));
    }else if(b>.97){
     width=.51;
     alpha=.87;
     p=port+velocity*age; p.y-=4.905*age*age;
     c=vec3(1.55,.61,.075);
    }
    gl_Position=projectionMatrix*viewMatrix*vec4(toRig(p),1.);
    gl_PointSize=clamp(width*50.*frame.y*projectionMatrix[1][1]/gl_Position.w,1.,186.);
    flare=vec4(c,alpha*smoothstep(.11,1.35,p.y));
   }`,`varying vec4 flare;void main(){
    float v=turbulence(vec3(gl_PointCoord*6.3,clock*.83));
    gl_FragColor=vec4(flare.rgb*(.7+.64*v),flare.a*(1.-smoothstep(.02,.38+.119*v,length(gl_PointCoord-.5))));
   }`,4,true,{port:{value:start},velocity:{value:v},fireTime:{value:shot.fire}},true);
 }
}

// Thin, short rivulets. Each row of the mesh represents a different
// release time; after leaving the skin it retains its velocity and falls.
function drainage(){
 // Release drops in bursts, not continuous ribbons. Each particle
 // samples the pose that shed it, then falls on its own clock.
 const g=motes(4700);
 g.setAttribute('strand',motes(4700).attributes.position);
 const wing=wetWing('phaseAtRelease').replaceAll('inertia.x','drainAngle');
 const history=Array.from({length:15},()=>new T.Vector4());
 const poses=Array.from({length:15},()=>new T.Matrix4());
 const film=layer(g,'float drainAngle;\n'+wing+`
 attribute vec3 strand;
 uniform vec4 history[15];
 uniform mat4 poses[15];
 varying vec2 flow;
 varying float intensity;
 void main(){
  float life=fract(clock*(1.43+.41*position.y)+position.z);
  int i=int(life*14.+.5);
  vec4 record=history[i];
  float u=strand.x,side=strand.z>.5?1.:-1.,age=life*.49;
  phaseAtRelease=record.y;drainAngle=record.x;
  vec3 N=vec3(0.),q;
  if(strand.y<.62){
   vec3 point=vec3(605.+174.*u,-126.-u*467.,0.);
   q=fly(flap(point,side),N,0.)*.01;
  }else if(strand.y<.84){
   q=vec3(-1.82+u*3.17,-1.47+.13*sin(5.*u),side*.33);
  }else{
   q=vec3(1.31+3.05*u,-1.52-u*1.29,.34*sin(1.21*(clock-age)-u*4.));
  }
  vec3 p=(poses[i]*vec4(q,1.)).xyz;
  float id=strand.z*460.;
  p.x+=(position.x-.5)*(.2+.35*life);
  p.z+=.076*sin(id+life*12.);
  p.x+=.065*sin(id+age*24.)+.17*uv.y;
  float discharge=sin(id+9.*(clock-age))*.5+.5;
  intensity=smoothstep(-.14,.41,p.y)*smoothstep(.1,.71,discharge);
  p+=vec3(-.46*record.z*age,age*(.36*record.w-2.48-4.91*age),age*side*.8);
  float wet=1.-smoothstep(1.62,4.18,impact.z);
  if(strand.y<.62)wet*=smoothstep(.22,.82,fract(id))*(1.-smoothstep(.1,.36,age));
  intensity*=smoothstep(-.5,.22,impact.z-age)*wet*(1.-smoothstep(.12,.87,life))*smoothstep(.05,.66,sin(id+age*31.)*.5+.5);
  flow=position.xy;
  gl_Position=projectionMatrix*viewMatrix*vec4(toRig(p),1.);
  gl_PointSize=clamp((1.12+5.23*position.x)*50.*projectionMatrix[1][1]*frame.y/(100.*gl_Position.w),1.,12.);
 }`,`varying vec2 flow;varying float intensity;
 void main(){
  gl_FragColor=vec4(.76,.94,1.,intensity*.88*(1.-smoothstep(.12,.5,length(gl_PointCoord-.5))));
 }`,2,true,{history:{value:history},poses:{value:poses}},true);
 return t=>{
  film.visible=U.impact.value.w>0&&U.impact.value.z<4.2&&U.impact.value.z>-.51;
  if(!film.visible)return;
  for(let i=0;i<15;i++){
   const time=t-i*.49/14,h=readState(trajectory,time);
   history[i].set(h.angle,h.stroke,h.v,h.vy);
   poses[i].makeRotationFromEuler(new T.Euler(h.bank+rollAt(time),h.head,-h.tilt,'YZX')).setPosition(h.x,h.y,h.z);
  }
 };
}

// Broken ribs, deck boards and torn pieces of sail retain the velocity
// of the ship at release. Clamp buoyant fragments to the travelling swells
// after the first ballistic crossing; the heavy fittings go straight under.
function wreckage(){
 const launch=helm(10,blastTime-.012);
 const body=new T.BoxGeometry(1,1,1),g=new T.InstancedBufferGeometry();
 g.index=body.index;g.attributes={...body.attributes};
 g.instanceCount=119;
 g.setAttribute('piece',new T.InstancedBufferAttribute(motes(119).attributes.position.array,3));
 layer(g,`
 attribute vec3 piece;uniform vec3 center;
 varying vec3 shade;
 mat2 roll(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 void main(){
  float t=clock-151.44-.22*piece.x-1.04*smoothstep(.67,.84,piece.x);
  if(t<0.||t>10.){gl_Position=vec4(2.);return;}
  float a=piece.y*6.283185;
  vec2 ray=vec2(cos(a),sin(a));
  float salt=piece.x*71.,speed=(2.6+6.52*fract(salt))*(piece.x>.67?.62:1.);
  vec2 displacement=ray*speed*t/(1.+.41*t)-vec2(1.68*t,.0);
  float heavy=step(.85,piece.x);
  float h=2.17+(5.+11.*piece.z)*(piece.x>.67?.63:1.)*t-4.905*t*t;
  float panel=step(.74,piece.x)*(1.-heavy);
  vec3 q=position*vec3(.23+1.22*piece.z+.89*panel,.08+heavy*.13,.12+.14*piece.z+.46*panel);
  q.y+=panel*.23*position.x;
  q.z+=panel*position.x*(.28+.74*position.z);
  q.x+=position.z*fract(77.*salt)*.42;
  float water=sin(dot(center.xz+displacement,vec2(.117,-.302))-1.78*clock+1.)*.49;
  float bob=(1.-heavy)*(1.-smoothstep(-.2,.43,h));
  q.xy=roll(mix(salt+t*speed,.18*cos(3.*clock+a),bob))*q.xy;
  q.xz=roll(a*7.+min(t,2.)*3.+bob*.51*sin(.97*t+salt))*q.xz;
  vec3 loc=vec3(center.x+displacement.x,mix(h,water+.06,bob),center.z+displacement.y);
  loc.y-=smoothstep(5.38,7.1,t)*2.;
  loc.y-=1.7*(1.-smoothstep(1.75,2.92,distance(loc.xz,hatchFrame[3].xz)));
  shade=mix(vec3(.18,.073,.025),vec3(.67,.35,.12),fract(salt*9.))*(.72+.19*normal.y);
  shade=mix(shade,vec3(.32,.065,.032)+.12*normal.y,panel);
  shade+=vec3(1.,.33,.01)*exp(-2.4*t);
  gl_Position=projectionMatrix*viewMatrix*vec4(toRig(loc+q),1.);
 }`,`varying vec3 shade;void main(){gl_FragColor=vec4(shade,1.);}`,0,false,{center:{value:new T.Vector3(launch.x,0,launch.z)}});
}



