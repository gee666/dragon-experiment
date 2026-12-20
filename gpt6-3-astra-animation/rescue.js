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
 // The pair of bolted straps stays with the panel from the blast
 // to the last shot. Leave the broken ends of the boards exposed.
 for(const z of [-.84,.77]){
  plank(0,z,.91,.04,.17,'583325');
  for(const x of [-.8,-.27,.27,.8])orb([x,.177,z],.035,.021,.035,'c08a47',6);
 }
 for(const z of [-.94,.93])plank(0,z,1.06,.088,.008,'473125');
 hatch=finish(4);
}
// The hatch actually starts in the foredeck opening. The inboard
// fasteners part first. The outboard edge carries the load until
// the coaming tears away from the rolling hull.
const releaseHatch=152.37;
function boltedHatch(t){
 const h=helm(10,t);
 const lift=smooth(151.51,151.95,t);
 const tear=smooth(151.94,releaseHatch,t);
 const theta=lift*.92-.23*envelope(151.97,152.33,t,.17)+.47*tear;
 const rail=1.25;
 const frame=new T.Matrix4().makeRotationFromEuler(new T.Euler(h.heel,h.yaw,h.pitch,'YZX'));
 frame.setPosition(h.x,h.y,h.z);
 return frame.multiply(new T.Matrix4().makeTranslation(-2.51,1.21+.46*tear,rail+.76*tear))
  .multiply(new T.Matrix4().makeRotationX(theta))
  .multiply(new T.Matrix4().makeTranslation(0,0,-rail));
}
function floatHatch(t){
 if(t<=releaseHatch)return boltedHatch(t);
 const launch=shipAt(10,151.44);
 const u=clamp(t-151.44,0,12.5);
 const free=t-releaseHatch;
 const start=boltedHatch(releaseHatch);
 const pivot=new T.Vector3().setFromMatrixPosition(start);
 const slide=1-(1-min(1,free/1.84))**2;
 const x=mix(pivot.x,launch.x-8.15-.16*u,slide),z=mix(pivot.z,launch.z-8.1+.23*u,slide);
 const h=(a,b)=>swellHeight(x+a,z+b,t);
 const angle=Math.atan2(h(.86,0)-h(-.86,0),1.72)*.68;
 const tilt=Math.atan2(h(0,-1)-h(0,1),2)*.66;
 const sea=(h(.79,.98)+h(.79,-.98)+h(-.79,.98)+h(-.79,-.98))*.25;
 const ballistic=pivot.y+1.34*free-4.905*free*free;
 const settled=smooth(.84,1.17,free);
 const y=mix(ballistic,sea+.15+.14*smooth(159.3,161.,t),settled)
   +.33*exp(-max(0,free-1.04)*2.61)*sin(9.6*(free-1.04))*settled;
 // The two swimmers load different edges. The deck rolls back past
 // level once each pelvis moves inboard, then settles on the swell.
 const press=envelope(154.16,156.43,t,.66);
 const righting=.092*envelope(155.98,157.18,t,.56);
 const dip=.302*smooth(158.19,158.99,t)*(1.-smooth(159.26,159.93,t))
    -.13*envelope(159.62,160.64,t,.47);
 const support=smooth(156.91,157.4,t)*(1-smooth(160.63,161.38,t));
 const reaction=raftPath&&support?readState(raftPath,rescueTime(t)):null;
 const pitch=reaction?tilt*.44+reaction.pitch:tilt*(.86-.49*envelope(158.17,160.,t,.53))+dip;
 const attitude=reaction?mix(tilt*.86+dip,pitch,support):pitch;
 const pose=new T.Quaternion().setFromEuler(new T.Euler(attitude,.13*sin(u),angle-.24*press+righting,'YZX'));
 const peeling=new T.Quaternion().setFromRotationMatrix(start);
 peeling.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),.61*free));
 // The split corner slaps the wave first and rocks back once.
 const slap=envelope(.52,1.29,free,.31)-.46*envelope(1.07,1.68,free,.28);
 peeling.slerp(pose,smooth(.15,1.52,free));
 peeling.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),.3*slap));
 const settle=reaction?support*(reaction.heave-.12-.11*smooth(159.3,161.,t)):0;
 return new T.Matrix4().makeRotationFromQuaternion(peeling).setPosition(x,y+settle,z);
}
function setLifeline(t){
 hatch.visible=t>=143.43;
 if(!hatch.visible)return;
 if(raftPath&&t>156.71)posePair(rescueTime(t),U.pairPose.value);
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
  float strain=smoothstep(158.39,158.94,clock);
  float heave=smoothstep(158.57,159.1,clock);
  float hook=smoothstep(159.,159.46,clock);
  float pull=smoothstep(159.32,159.93,clock);
  float push=smoothstep(159.65,160.04,clock);
  float breathe=smoothstep(159.95,160.43,clock);
  // Yellow shifts back first. Red bears on the edge with his
  // forearm, then turns about one planted knee as the other leg trails.
  vec3 base=saved?vec3(-.09,.61+.08*strain-.16*heave+.03*breathe,.01+.34*reach-.15*strain-.45*pull):
    vec3(-.01-.17*hook+.23*pull,-.22+.3*strain+.25*heave+.1*hook+.19*push-.07*breathe,1.79-.28*strain-.2*heave-.17*hook-.36*pull-.06*breathe);
  vec3 root=(hatchFrame*vec4(base,1.)).xyz;
  vec3 delta=position-vec3(actor==0?-2.1:.42,1.71,actor==0?.78:-.68);
  float phase=clock*6.7+1.57*sg;
  float swimming=1.-smoothstep(.55,.97,enter);
  float lean=saved?.31+.9*reach-.69*strain-.91*heave+.36*pull+.26*breathe:.43+.49*swimming+.42*strain+.11*hook-.4*pull-.34*push+.08*breathe;
  float slump=smoothstep(160.04,160.43,clock)*(1.-smoothstep(160.54,161.06,clock));
  lean+=(saved?.075:.52)*slump;
  float rest=smoothstep(160.38,161.47,clock);
  lean+=rest*(saved?.06:.11)*sin(4.07*clock+(saved?.0:1.8));
  if(rig.x==6.||rig.x==8.){
   // The near knee plants while the other leg is still kicking.
   float lead=step(0.,sg);
   float kneeOver=saved?1.:mix(smoothstep(159.44,159.99,clock),hook,lead);
   float footOver=saved?1.:mix(smoothstep(159.55,160.08,clock),smoothstep(159.31,159.84,clock),lead);
   vec3 thigh=vec3(sg*.108,.03,0.),shin=vec3(sg*.13,-.33,0.),boot=vec3(sg*.17,-.67,0.);
   float signZ=saved?1.:-1.;
   vec3 hipJoint=thigh*vec3(signZ,1.,1.)+base;
   vec3 knee=hipJoint+vec3(sg*.09,-.29,-.13+.1*sin(phase));
   vec3 toe=knee+vec3(sg*.04,-.24,.28+.08*cos(phase));
   vec3 support=vec3(hipJoint.x+signZ*sg*.11,.284,base.z+signZ*.18);
   if(saved)support.z=.19-.05*heave-.19*pull;
   else support.z=lead>.5?.86-.18*breathe:.51;
   if(!saved&&lead>.5)support.x=-.27;
   if(!saved&&lead>.5)support.y+=.19*sin(pi*hook);
   knee=mix(knee,support,kneeOver);
   vec3 plant=vec3(knee.x+.06*sg*signZ,.284,knee.z-signZ*.34);
   if(!saved)plant.z=min(1.1,plant.z);
   toe=mix(toe,plant,footOver);
   if(!saved){
    // Sweep around the outer edge, not through the planks.
    knee.z=max(knee.z,1.52*(1.-kneeOver));
    toe.z=max(toe.z,1.45*(1.-smoothstep(.23,.92,footOver)));
    // The trailing boot kicks clear before swinging over the lip.
    float kick=(1.-lead)*smoothstep(159.29,159.56,clock)*(1.-smoothstep(159.56,159.81,clock));
    toe.y+=.19*sin(pi*footOver)+.48*kick;
    toe.z+=.27*kick;
    knee.z+=.13*kick;
    toe=knee+(toe-knee)*min(1.,.407/max(.01,distance(knee,toe)));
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
   vec3 hand=vec3(-.04+(saved?sg:-sg)*.27,.45+.22*strain+.19*heave+.07*pull-.12*breathe,1.03-.19*strain-.28*heave-.11*hook-.1*pull);
   float haul=strain*(1.-pull);
   if((saved?sg:-sg)<0.){
    hand.x-=.14*haul;
    hand.y-=.104*haul;
   }
   hand.z+=(saved?-.028:.028)-.26*slump;
   hand.y-=.15*slump;
   // Red takes the pull on the camera side. His far hand
   // stays planted on the broken edge until the second boot clears.
   float support=smoothstep(158.23,158.73,clock)*(1.-smoothstep(159.47,159.96,clock));
   if(!saved&&sg<0.)hand=mix(hand,vec3(.43,.24,.84),support);
   if(saved&&sg>0.)hand=mix(hand,vec3(.36,.57,.58),support);
   vec3 between=hand-start;
   vec3 direction=normalize(between);
   vec3 outboard=vec3((saved?sg:-sg)*.5,-1.,.1);
   vec3 pivot=.5*(start+hand)+normalize(outboard-dot(outboard,direction)*direction)*
    sqrt(max(.002,.106-dot(between,between)*.25));
   float brace=smoothstep(158.19,158.61,clock)*(1.-smoothstep(159.17,159.55,clock));
   if(!saved&&sg<0.)pivot=mix(pivot,vec3(.37,.31,1.14),brace);
   vec3 held=rig.x==4.?limbPoint(arm,shoulder,elbow,start,pivot):limbPoint(arm,elbow,wrist,pivot,hand);
   delta=mix(delta,held-base,smoothstep(157.32,158.41,clock));
  }
  if(saved&&clock<157.19){
   // Approach the long rail from starboard. The forearms stop on
   // the timber before the chest rotates over them.
   float hookArm=smoothstep(154.16,154.72,clock);
   float dragIn=smoothstep(154.64,155.29,clock);
   float rollUp=smoothstep(155.21,155.75,clock);
   float over=smoothstep(155.66,156.44,clock);
   float turn=smoothstep(156.23,157.17,clock);
   float yaw=1.571;
   float bend=.58+.41*hookArm+.38*dragIn-.5*rollUp+.24*over-.8*turn;
   vec3 seat=vec3(1.72-.28*hookArm-.43*dragIn-.22*rollUp-.53*over-.35*turn,
     -.24+.34*hookArm+.26*dragIn+.26*rollUp-.12*over+.11*turn,-.26+.27*turn);
   vec3 v=position-vec3(.42,1.71,-.68);
   if(rig.x==4.||rig.x==7.){
    vec3 shoulder=vec3(sg*.19,.46,0.),elbow=vec3(sg*.35,.21,0.),wrist=vec3(sg*.46,-.02,.155);
    vec3 start=shoulder;
    start.yz=spin(bend)*start.yz;start.xz=spin(yaw)*start.xz;start+=seat;
    float plant=smoothstep(154.05,154.57,clock-.12*sg);
    float advance=smoothstep(155.39,156.13,clock-.17*sg);
    vec3 grip=mix(start+vec3(-.31,.09+.17*cos(phase),.18*sg),vec3(.61,.245,seat.z+.33*sg),plant);
    grip.x-=advance*.78;
    grip.y+=.18*sin(advance*pi);
    vec3 joint=mix(start+vec3(-.19,-.13,.11*sg),vec3(.91,.292,seat.z+.35*sg),plant);
    vec3 fore=grip-start;
    vec3 axis=normalize(fore),outward=vec3(.68,-.46,sg*.59);
    vec3 pivot=.5*(grip+start)+normalize(outward-axis*dot(outward,axis))*sqrt(max(.002,.1-dot(fore,fore)*.25));
    joint=mix(joint,pivot,smoothstep(154.94,155.4,clock));
    joint.y=max(.275*plant-.4*(1.-plant),joint.y);
    v=rig.x==4.?limbPoint(v,shoulder,elbow,start,joint):limbPoint(v,elbow,wrist,joint,grip);
   }else if(rig.x==6.||rig.x==8.){
    vec3 thigh=vec3(sg*.108,.03,0.),shin=vec3(sg*.13,-.33,0.),boot=vec3(sg*.17,-.67,0.);
    vec3 hip=seat+vec3(0.,.03,sg*.108);
    float near=step(0.,sg);
    float up=near>.5?smoothstep(155.04,155.59,clock):smoothstep(155.65,156.24,clock);
    float heel=near>.5?smoothstep(155.38,155.9,clock):smoothstep(155.76,156.42,clock);
    vec3 knee=mix(hip+vec3(.21,-.28+.09*sin(phase),sg*.08),vec3(mix(.16,.59,near),.292,seat.z+.22*sg),up);
    knee.x+=.19*sin(pi*up);
    knee.y+=.21*sin(pi*up);
    vec3 foot=mix(knee+vec3(.24,-.23+.1*sin(phase),sg*.04),knee+vec3(.32,.015,sg*.07),heel);
    foot.x=max(foot.x,1.24*(1.-smoothstep(.41,.93,heel)));
    foot.y+=.16*sin(pi*heel);
    foot=knee+(foot-knee)*min(1.,.419/max(.01,distance(knee,foot)));
    v=rig.x==6.?limbPoint(v,thigh,shin,hip,knee):limbPoint(v,shin,boot,knee,foot);
    v.y=max(v.y,mix(-1.5,.19,1.-smoothstep(1.03,1.22,v.x)));
   }else{
    if(rig.x==5.||rig.x==9.)v.yz=spin(-.63*bend)*(v.yz-vec2(.57,0.))+vec2(.57,0.);
    v.yz=spin(bend)*v.yz;
    v.xz=spin(yaw)*v.xz;
    v+=seat;
   }
   delta=mix(v-seat,delta,turn);
   base=seat;
   root=(hatchFrame*vec4(base,1.)).xyz;
  }
  float notice=smoothstep(160.54+(saved?.0:.19),161.49,clock);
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
  float approach=saved?smoothstep(153.11,154.42,clock):enter;
  vec3 drift=mix(landing[actor],root,approach);
  drift.y=mix(landing[actor].y+.41+.075*sin(clock*6.7),root.y,smoothstep(.87,1.,approach));
  at=mix(at,drift+mate,smoothstep(153.11,154.34,clock));
  float shared=smoothstep(156.87,157.51,clock)*(1.-smoothstep(160.61,161.34,clock));
  if(shared>0.){
   vec3 planted=rescuePose(actor,sg,rig.x,position);
   at=mix(at,(hatchFrame*vec4(planted,1.)).xyz,shared);
  }
 }
`;
