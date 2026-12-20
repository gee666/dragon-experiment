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
 const dip=.29*smooth(158.27,158.98,t)*(1.-smooth(159.09,159.81,t))
    -.085*envelope(159.43,160.51,t,.49);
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
  float strain=smoothstep(158.37,158.89,clock);
  float hook=smoothstep(158.58,159.04,clock);
  float pull=smoothstep(158.99,159.69,clock);
  float push=smoothstep(159.31,159.88,clock);
  float breathe=smoothstep(159.64,160.28,clock);
  float vault=smoothstep(154.69,155.42,clock);
  float scramble=smoothstep(155.19,156.11,clock);
  // Keep the hip outside until the knee and elbow can bear weight.
  vec3 base=saved?vec3(-.09+1.53*(1.-scramble),-.21+.82*vault+.12*strain-.14*pull,.01+.34*reach-.23*strain-.35*pull):
    vec3(-.01-.17*hook+.23*pull,-.22+.49*strain+.12*hook+.34*push-.15*breathe,1.79-.33*strain-.69*pull-.06*breathe);
  vec3 root=(hatchFrame*vec4(base,1.)).xyz;
  vec3 delta=position-vec3(actor==0?-2.1:.42,1.71,actor==0?.78:-.68);
  float phase=clock*6.7+1.57*sg;
  float swimming=1.-smoothstep(.55,.97,enter);
  float lean=saved?.31+.82*reach-.76*strain-.42*pull+.39*breathe:.43+.49*swimming+.22*strain+.14*hook-.28*pull-.45*push+.21*breathe;
  float slump=smoothstep(159.87,160.25,clock)*(1.-smoothstep(160.34,160.94,clock));
  lean+=(saved?.075:.52)*slump;
  float rest=smoothstep(160.38,161.47,clock);
  lean+=rest*(saved?.06:.11)*sin(4.07*clock+(saved?.0:1.8));
  if(rig.x==6.||rig.x==8.){
   // The near knee plants while the other leg is still kicking.
   float lead=step(0.,sg);
   float kneeOver=saved?scramble:mix(smoothstep(159.16,159.71,clock),hook,lead);
   float footOver=saved?scramble:mix(smoothstep(159.35,159.99,clock),smoothstep(159.02,159.64,clock),lead);
   vec3 thigh=vec3(sg*.108,.03,0.),shin=vec3(sg*.13,-.33,0.),boot=vec3(sg*.17,-.67,0.);
   float signZ=saved?1.:-1.;
   vec3 hipJoint=thigh*vec3(signZ,1.,1.)+base;
   vec3 knee=hipJoint+vec3(sg*.09,-.29,-.13+.1*sin(phase));
   vec3 toe=knee+vec3(sg*.04,-.24,.28+.08*cos(phase));
   vec3 support=vec3(hipJoint.x+signZ*sg*.11,.284,base.z+signZ*.18);
   if(!saved)support.z=mix(1.06,.54,lead>.5?pull:breathe);
   if(!saved&&lead>.5)support.y+=.19*sin(pi*hook);
   knee=mix(knee,support,kneeOver);
   vec3 plant=vec3(knee.x+.06*sg*signZ,.284,knee.z-signZ*.34);
   if(!saved)plant.z=min(1.02,plant.z);
   toe=mix(toe,plant,footOver);
   if(!saved){
    // Sweep around the outer edge, not through the planks.
    knee.z=max(knee.z,1.52*(1.-kneeOver));
    toe.z=max(toe.z,1.45*(1.-smoothstep(.23,.92,footOver)));
    toe.y+=.27*sin(pi*footOver);
   }
   vec3 solved=rig.x==6.?limbPoint(delta,thigh,shin,hipJoint,knee):limbPoint(delta,shin,boot,knee,toe);
   float inside=(1.-smoothstep(1.14,1.46,abs(solved.z)))*(1.-smoothstep(.91,1.06,abs(solved.x)));
   solved.y=mix(solved.y,max(solved.y,.189),inside);
   delta=solved-base;
   if(!saved)delta.xz=-delta.xz;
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
  if(rig.x!=6.&&rig.x!=8.)delta.xy=spin((saved?-.15:.21)*slump)*delta.xy;
  if((rig.x==4.||rig.x==7.)&&clock>157.3){
   vec3 shoulder=vec3(.19*sg,.46,0.),elbow=vec3(.35*sg,.21,0.),wrist=vec3(.46*sg,-.02,.155);
   vec3 arm=position-vec3(actor==0?-2.1:.42,1.71,actor==0?.78:-.68);
   vec3 start=shoulder;
   start.yz=spin(lean)*start.yz;
   if(!saved)start.xz=-start.xz;
   start.xy=spin((saved?-.15:.21)*slump)*start.xy;
   start+=base;
   vec3 hand=vec3(-.04+(saved?sg:-sg)*.27,.46+.23*strain+.25*pull-.11*breathe,1.03-.32*strain-.23*pull);
   hand.z+=(saved?-.028:.028)-.26*slump;
   hand.y-=.15*slump;
   // Red takes the pull on the camera side. His far hand
   // stays planted on the broken edge until the second boot clears.
   float support=smoothstep(158.23,158.73,clock)*(1.-smoothstep(159.36,159.84,clock));
   if(!saved&&sg<0.)hand=mix(hand,vec3(.43,.24,.84),support);
   if(saved&&sg>0.)hand=mix(hand,vec3(.36,.57,.58),support);
   vec3 between=hand-start;
   vec3 direction=normalize(between);
   vec3 outboard=vec3((saved?sg:-sg)*.5,-1.,.1);
   vec3 pivot=.5*(start+hand)+normalize(outboard-dot(outboard,direction)*direction)*
    sqrt(max(.002,.106-dot(between,between)*.25));
   float brace=smoothstep(158.19,158.61,clock)*(1.-smoothstep(159.01,159.34,clock));
   if(!saved&&sg<0.)pivot=mix(pivot,vec3(.37,.31,1.14),brace);
   vec3 held=rig.x==4.?limbPoint(arm,shoulder,elbow,start,pivot):limbPoint(arm,elbow,wrist,pivot,hand);
   delta=mix(delta,held-base,smoothstep(157.32,158.41,clock));
  }
  if(saved){
   delta.xy=spin((.86-.61*vault)*(1.-scramble))*delta.xy;
   if(clock<156.11)delta.y=max(delta.y,-.31-.41*(1.-vault));
  }
  float notice=smoothstep(160.26+(saved?.0:.24),161.31,clock);
  // Break the grip only once both knees are supported. Pivot the
  // entire upper body; the skull turns about the base of the neck.
  if(rig.x==9.||rig.x==5.){
   float checkMate=smoothstep(161.43,162.11,clock)*(1.-smoothstep(162.31,163.13,clock));
   float scan=smoothstep(164.,164.56,clock)*(1.-smoothstep(165.57,166.4,clock));
   if(saved)delta.xz=spin((checkMate+scan)*1.24)*delta.xz;
   else delta.xz=spin(-.86*scan)*delta.xz;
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
  float swivel=(rig.x==6.||rig.x==8.)?.18:1.;
  delta.xz=spin((saved?-1.89:.75)*notice*swivel)*delta.xz;
  delta.y+=(.043+.038*sin(clock*4.07+float(actor)))*notice*smoothstep(-.14,.51,delta.y);
  vec3 mate=mat3(hatchFrame)*delta;
  float approach=saved?smoothstep(153.11,154.8,clock):enter;
  vec3 drift=mix(landing[actor],root,approach);
  drift.y=mix(landing[actor].y+.41+.075*sin(clock*6.7),root.y,smoothstep(.74,1.,approach));
  at=mix(at,drift+mate,smoothstep(153.11,154.34,clock));
 }
`;
