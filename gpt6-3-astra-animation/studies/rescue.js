'use strict';
studies.rescue={label:'Rescue',start:157.25,length:8.25,width:4.85,
 center:[0,.59,.62],view:[-9,0,1.1],prepare(){prepareRescue()}};
// Each four-vector is a handle on the rocking deck, in metres.
// Order: pelvis and lean, knee and ankle on each side, hands, head.
function makePair(){
 return Array.from({length:16},()=>new T.Vector4());
}
const rescueSkin=`
uniform vec4 pairPose[16];
vec3 rescuePose(int actor,float side,float bone,vec3 point){
 int root=actor*8;
 float face=actor==0?-1.:1.;
 vec4 hips=pairPose[root],head=pairPose[root+7];
 float sg=side*face;
 int farSide=sg>0.?1:0;
 vec3 v=point-vec3(actor==0?-2.1:.42,1.71,actor==0?.78:-.68);
 if(bone==6.||bone==8.){
  vec3 a=vec3(.108*side,.03,0.),b=vec3(.13*side,-.33,0.),c=vec3(.17*side,-.67,0.);
  vec3 socket=hips.xyz+vec3(.108*sg,.03,0.);
  vec3 knee=pairPose[root+1+2*farSide].xyz;
  vec3 ankle=pairPose[root+2+2*farSide].xyz;
  return bone==6.?limbPoint(v,a,b,socket,knee):limbPoint(v,b,c,knee,ankle);
 }
 mat2 lean=mat2(cos(hips.w),sin(hips.w),-sin(hips.w),cos(hips.w));
 if(bone==4.||bone==7.){
  vec3 a=vec3(.19*side,.46,0.),b=vec3(.35*side,.21,0.),c=vec3(.46*side,-.02,.155);
  vec3 start=a;start.yz=lean*start.yz;start.xz*=face;start+=hips.xyz;
  vec4 hold=pairPose[root+5+farSide];
  vec3 diff=hold.xyz-start,axis=normalize(diff);
  vec3 pole=vec3(sg*.62,-1.,-face*.34);
  vec3 elbow=.5*(hold.xyz+start)+normalize(pole-dot(pole,axis)*axis)*sqrt(max(.001,.102-dot(diff,diff)*.25));
  if(hold.w>0.)elbow=mix(elbow,vec3(.28,.28,1.16),hold.w);
  return bone==4.?limbPoint(v,a,b,start,elbow):limbPoint(v,b,c,elbow,hold.xyz);
 }
 if(bone==9.||bone==5.){
  float pitch=head.x-hips.w;
  v.yz=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch))*(v.yz-vec2(.57,0.))+vec2(.57,0.);
  v.xz=mat2(cos(head.y),sin(head.y),-sin(head.y),cos(head.y))*v.xz;
 }
 v.yz=lean*v.yz;
 v.xz*=face;
 return hips.xyz+v;
}
`;
let raftPath;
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
function studyRaft(t){
 const h=readState(raftPath,t);
 posePair(t,U.pairPose.value);
 U.hatchFrame.value.makeRotationX(h.pitch).setPosition(0,h.heave+.039*sin(4.11*t),-.14*h.pitch);
}
