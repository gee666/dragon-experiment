'use strict';
// The midships hand rides a section of the hatch coaming. The red coat in
// the water is the bow hand thrown off before the magazine goes up.
let hatch;
function makeHatch(){
 const {quad,orb,rod,finish}=boatyard();
 const plank=(x,z,w,d,h,c)=>{
  const a=[x-w,h,z-d],b=[x+w,h,z-d],c1=[x+w,h,z+d],d1=[x-w,h,z+d];
  quad(a,b,c1,d1,c);
  const rim=[a,b,c1,d1];
  for(let k=0;k<4;k++){
   const A=rim[k],B=rim[(k+1)%4];
   quad(A,B,add(B,[0,-.19,0]),add(A,[0,-.19,0]),shade(c,.64));
  }
 };
 for(let k=-3;k<=3;k++){
  const x=k*.271;
  plank(x,0,.133,1.21+.12*sin(k*7.61),.16,k%2?'b27644':'99603a');
  for(const z of [-.91,.91])orb([x,.159,z],.026,.014,.026,'30272a',6);
 }
 for(const x of [-.96,.96]){
  plank(x,0,.078,1.35,.19,'721924');
  rod([x,.19,-1.35],[x,.19,1.35],.032,'d5913d');
  for(let k=0;k<4;k++)rod([x,.06,.57+k*.06],[x,.23,.57+k*.06],.052,'cea671');
 }
 for(const z of [-.94,.93])plank(0,z,1.06,.088,.008,'473125');
 hatch=finish(4);
}
function floatHatch(t){
 const launch=shipAt(10,151.44);
 const u=clamp(t-151.44,0,12.5);
 const travel=1-exp(-u*1.37);
 const x=launch.x-6.69*travel-.16*u,z=launch.z-5.7*travel+.23*u;
 const h=(a,b)=>swellHeight(x+a,z+b,t);
 const angle=Math.atan2(h(.86,0)-h(-.86,0),1.72)*.68;
 const tilt=Math.atan2(h(0,-1)-h(0,1),2)*.66;
 const sea=(h(.79,.98)+h(-.79,.98)+h(.79,-.98)+h(-.79,-.98))*.25;
 const ballistic=2.26+7.3*u-4.905*u*u;
 const settled=smooth(1.67,1.93,u);
 const y=mix(ballistic,sea+.15+.14*smooth(159.3,161.,t),settled)+.24*exp(-max(0,u-1.93)*2)*sin(11*(u-1.93))*settled;
 const dip=.22*smooth(158.22,158.81,t)*(1.-smooth(158.81,159.62,t));
 const pitch=mix(4.7*u-TAU,tilt*.86+dip,settled);
 return new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,.13*sin(u),angle,'YZX')).setPosition(x,y,z);
}
function setLifeline(t){
 hatch.visible=t>=151.44;
 if(!hatch.visible)return;
 const deck=floatHatch(U.clock.value);
 U.hatchFrame.value.copy(deck);
 U.cast.value.setFromMatrixPosition(deck);
}
// Map the bind axes onto the solved upper arm and forearm. Both hands
// share a grip point even as the hatch pitches under the second sailor.
const armSolver=`
vec3 limbPoint(vec3 p,vec3 a,vec3 b,vec3 start,vec3 end){
 vec3 v=b-a,axis=normalize(v),dir=normalize(end-start);
 vec3 radial=p-a-axis*dot(p-a,axis);
 vec3 c=cross(axis,dir);
 vec3 rotated=radial+cross(c,radial)+cross(c,cross(c,radial))/max(.02,1.+dot(axis,dir));
 return mix(start,end,dot(p-a,v)/dot(v,v))+rotated;
}
`;
const helpingHand=`
 // Recovery is played in the rocking frame of the planks, not in
 // the rolling frame of the sinking vessel.
 if(vessel==10.&&actor<=1&&clock>153.11){
  bool saved=actor==1;
  float enter=smoothstep(153.11,saved?156.02:158.4,clock);
  float reach=smoothstep(157.12,158.24,clock);
  float strain=smoothstep(158.39,158.86,clock);
  float pull=smoothstep(158.74,159.54,clock);
  float breathe=smoothstep(159.46,160.21,clock);
  float vault=smoothstep(154.69,155.42,clock);
  float scramble=smoothstep(155.19,156.11,clock);
  vec3 base=saved?vec3(-.09+1.53*(1.-scramble),-.21+.82*vault+.15*strain-.18*pull,.01+.4*reach-.56*pull):
    vec3(.01,-.24+.29*strain+.61*pull-.24*breathe,1.74-.31*strain-.66*pull-.12*breathe);
  vec3 root=(hatchFrame*vec4(base,1.)).xyz;
  vec3 delta=position-vec3(actor==0?-2.1:.42,1.71,actor==0?.78:-.68);
  float phase=clock*6.7+1.57*sg;
  float swimming=1.-smoothstep(.55,.97,enter);
  float lean=saved?.31+.82*reach-.51*strain-.59*pull+.17*breathe:.44+.64*swimming+.14*strain-.17*pull+.39*breathe;
  if(rig.x==6.||rig.x==8.){
   float kneel=saved?scramble:smoothstep(158.89+(sg>0.?.21:0.),159.94,clock);
   float flex=.45+swimming*.88+.28*sin(phase)*(1.-kneel);
   delta.yz=spin(flex)*delta.yz;
   delta.x+=sg*.11;
   // Raise one knee, then tuck both shins and boots under the hips.
   vec3 knee=vec3(sg*.16,-.33,.06);
   vec3 calf=position-vec3(actor==0?-2.1:.42,1.71,actor==0?.78:-.68);
   if(rig.x==8.)calf.yz=spin(1.47)*(calf.yz-vec2(-.33,0.))+knee.yz;
   calf.y=max(calf.y,-.31);
   delta=mix(delta,calf,kneel);
  }else{
   if(rig.x==4.||rig.x==7.){
    vec3 shoulder=vec3(sg*.19,.46,0.);
    vec3 elbow=vec3(sg*.35,.21,0.);
    float bend=.77-.67*reach+.73*pull;
    float stretch=.56+.42*reach-.54*pull;
    if(!saved){
     stretch=mix(1.51,1.85+sin(phase)*1.53,swimming);
     stretch+=.29*reach-.92*pull;
    }
    if(rig.x==7.)delta.yz=spin(-bend)*(delta.yz-elbow.yz)+elbow.yz;
    delta.xy=spin(-sg*.24)*(delta.xy-shoulder.xy)+shoulder.xy;
    delta.yz=spin(-stretch)*(delta.yz-shoulder.yz)+shoulder.yz;
   }
   if(rig.x==9.||rig.x==5.){
    vec2 neck=vec2(.57,0.);
    delta.yz=spin(-.41*lean-.32*pull)*(delta.yz-neck)+neck;
    delta.xz=spin(.14*sin(clock*3.)+pull*.29)*delta.xz;
   }
   delta.yz=spin(lean)*delta.yz;
  }
  if(!saved)delta.xz=-delta.xz;
  if((rig.x==4.||rig.x==7.)&&clock>157.3){
   vec3 shoulder=vec3(.19*sg,.46,0.),elbow=vec3(.35*sg,.21,0.),wrist=vec3(.46*sg,-.02,.155);
   vec3 arm=position-vec3(actor==0?-2.1:.42,1.71,actor==0?.78:-.68);
   vec3 start=shoulder;
   start.yz=spin(lean)*start.yz;
   if(!saved)start.xz=-start.xz;
   start+=base;
   vec3 hand=vec3(-.04+(saved?sg:-sg)*.27,.43+.27*strain+.21*pull-.13*breathe,1.03-.18*strain-.37*pull);
   hand.z+=saved?-.028:.028;
   vec3 between=hand-start;
   vec3 direction=normalize(between);
   vec3 outboard=vec3((saved?sg:-sg)*.5,-1.,.1);
   vec3 pivot=.5*(start+hand)+normalize(outboard-dot(outboard,direction)*direction)*
    sqrt(max(.002,.106-dot(between,between)*.25));
   vec3 held=rig.x==4.?limbPoint(arm,shoulder,elbow,start,pivot):limbPoint(arm,elbow,wrist,pivot,hand);
   delta=mix(delta,held-base,smoothstep(157.32,158.41,clock));
  }
  if(saved){
   delta.xy=spin((.86-.61*vault)*(1.-scramble))*delta.xy;
   if(clock<156.11)delta.y=max(delta.y,-.31-.41*(1.-vault));
  }
  float notice=smoothstep(159.97+(saved?.0:.22),161.22,clock);
  // Break the grip only once both knees are supported. Pivot the
  // entire upper body; the skull turns about the base of the neck.
  if(rig.x==9.||rig.x==5.){
   vec2 neck=vec2(.57*cos(lean),(saved?1.:-1.)*.57*sin(lean));
   delta.yz=spin((saved?-.52:.37)*notice)*(delta.yz-neck)+neck;
  }
  if(rig.x==4.||rig.x==7.){
   vec3 lower=position-vec3(actor==0?-2.1:.42,1.71,actor==0?.78:-.68);
   lower.x*=.84;
   lower.z+=.14;
   lower.y+=.13;
   if(!saved)lower.xz=-lower.xz;
   delta=mix(delta,lower,notice);
  }
  delta.xz=spin((saved?-1.89:.75)*notice)*delta.xz;
  delta.y+=.08*notice*smoothstep(-.14,.51,delta.y);
  vec3 mate=mat3(hatchFrame)*delta;
  float approach=saved?smoothstep(153.11,154.8,clock):enter;
  vec3 drift=mix(landing[actor],root,approach);
  drift.y=mix(landing[actor].y+.41+.075*sin(clock*6.7),root.y,smoothstep(.74,1.,approach));
  at=mix(at,drift+mate,smoothstep(153.11,154.34,clock));
 }
`;
