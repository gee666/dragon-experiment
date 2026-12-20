'use strict';
studies.rescue={label:'Rescue',start:157.25,length:8.25,width:4.59,
 center:[0,.55,.62],view:[-9,1.67,1.36],prepare(){prepareStudyRescue()}};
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
 ${studyName==='rescue'?`
 // In the study the shoulder and lumbar stations come from the
 // constraint solve. The arm sockets travel with the upper segment.
 vec2 join=actor==0?vec2(pairPose[1].w,-pairPose[2].w):lean*vec2(.23,0.);
 vec2 upper=actor==0?vec2(head.z,-head.w):lean*vec2(.46,0.);
 `:''}
 if(bone==4.||bone==7.){
  vec3 a=vec3(.19*side,.46,0.),b=vec3(.35*side,.21,0.),c=vec3(.46*side,-.02,.155);
  vec3 start=a;start.yz=${studyName==='rescue'?'upper':'lean*start.yz'};start.xz*=face;start+=hips.xyz;
  vec4 hold=pairPose[root+5+farSide];
  vec3 diff=hold.xyz-start,axis=normalize(diff);
  vec3 pole=vec3(sg*.62,-1.,-face*.34);
  vec3 elbow=.5*(hold.xyz+start)+normalize(pole-dot(pole,axis)*axis)*sqrt(max(.001,.102-dot(diff,diff)*.25));
  if(hold.w>0.)elbow=mix(elbow, ${studyName==='rescue'?'vec3(.206,.256,1.132)':'vec3(.28,.28,1.16)'},hold.w);
  return bone==4.?limbPoint(v,a,b,start,elbow):limbPoint(v,b,c,elbow,hold.xyz);
 }
 if(bone==9.||bone==5.){
  float pitch=head.x-hips.w;
  v.yz=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch))*(v.yz-vec2(.57,0.))+vec2(.57,0.);
  v.xz=mat2(cos(head.y),sin(head.y),-sin(head.y),cos(head.y))*v.xz;
 }
 ${studyName==='rescue'?`
 vec2 rib=upper-join;
 mat2 top=mat2(rib.x,rib.y,-rib.y,rib.x)/.23;
 mat2 low=mat2(join.x,join.y,-join.y,join.x)/.23;
 v.yz=mix(low*v.yz,join+top*(v.yz-vec2(.23,0.)),smoothstep(.16,.31,v.y));
 `:'v.yz=lean*v.yz;'}
 v.xz*=face;
 return hips.xyz+v;
}
`;
let raftPath;
function prepareStudyRescue(){transferPath=solveTransfer()}
function studyPair(t,j,h){
 const {cy,cz,by,bz,py,pz,sy,sz,grip,brace,hook,planted}=h;
 const lean=Math.atan2(bz-sz,by-sy),fold=Math.atan2(h.wz-cz,cy-h.wy);
 const tired=envelope(6.81,7.99,t,.32);
 const kick=smooth(5.87,6.69,t),step=envelope(1.88,5.56,t,.56);
 const x=-.04-.106*hook+.161*kick;
 j[0].set(x,py,pz,fold);
 j[8].set(-.08,sy,sz,lean);
 j[7].set(fold-.48+.29*hook+.59*tired,.36*tired,cy-py,cz-pz);
 j[15].set(.8*lean+.21,-.18-.26*tired,0,0);
 j[9].set(-.261,.28,.139,0);j[10].set(-.29,.283,-.215,0);
 j[11].set(.145,.283+.26*step,.162+step*(sz-.031),0);
 j[12].set(.231,.28+.138*sin(PI*step),-.195+.541*step,0);
 for(let side=0;side<2;side++){
  const land=side?kick:hook;
  const shoe=side?smooth(6.56,7.1,t):smooth(5.31,5.83,t);
  const l=side?3:1;
  const beat=(side?-1:1)*(.094*envelope(.96,1.64,t,.21)
   -.135*envelope(1.84,2.23,t,.17)+.14*envelope(2.64,3.17,t,.24)
   -.08*envelope(3.38,4.1,t,.28)+.147*envelope(4.28,4.73,t,.14));
  const z=side?h.lz:mix(pz+.14,.808,land);
  j[l].set(side?.183:-.29,max(.282-.74*smooth(1.21,1.48,z),mix(py-.28+beat,.282,land)+.19*sin(PI*land)),z,0);
  if(side)j[l].y=h.ly;
  j[l+1].set(side?.239:-.36,mix(j[l].y-.183+beat,.28,shoe)+.146*sin(PI*shoe),
   mix(z+.32,side?1:1.135,shoe),0);
 }
 j[1].w=h.wy-py;j[2].w=h.wz-pz;
 // One grip, two arms. The elbow is planted independently of the hand.
 const midY=.5*(by+cy),midZ=.5*(bz+cz);
 const engage=smooth(.16,.71,t);
 j[5].set(-.29,mix(cy+.26,midY,engage),mix(cz-.31,midZ,engage),0);
 j[13].set(-.29,mix(by-.14,midY,engage),mix(bz+.37,midZ+.029,engage),0);
 j[5].lerp(new T.Vector4(-.356,.242,.494,0),planted);
 j[6].set(.206,mix(cy+.17,.24,engage),mix(cz-.28,.817,engage),brace);
 j[6].lerp(new T.Vector4(.221,.239,.492,0),smooth(4.13,4.7,t));
 j[13].lerp(new T.Vector4(x-.19,cy-.06,cz-.11,0),planted);
 j[13].lerp(new T.Vector4(-.312,.25,.265,0),smooth(6.53,7.14,t));
 j[14].set(.163,.29,.308,0);
 j[14].lerp(new T.Vector4(.143,cy-.041,cz-.11,0),envelope(4.15,5.4,t,.38));
 for(const id of [13,14,6]){
  const helper=id>8,y=helper?by:cy,z=helper?bz:cz;
  const a=j[id],dy=a.y-y,dz=a.z-z;
  const over=max(0,1-.625/Math.hypot(dy,dz));
  if(id!==13||planted){a.y-=over*dy;a.z-=over*dz}
 }
}
function studyRaft(t){
 const h=readState(transferPath,t);
 studyPair(t,U.pairPose.value,h);
 U.hatchFrame.value.makeRotationX(h.pitch).setPosition(0,h.heave,-.14*h.pitch);
}
