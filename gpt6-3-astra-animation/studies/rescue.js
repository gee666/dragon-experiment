'use strict';
studies.rescue={label:'Rescue',start:157.25,length:8.25,width:4.85,
 center:[0,.59,.62],view:[-9,1.38,-1.98],prepare(){prepareStudyRescue()}};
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
// Playback seconds, hip height, distance outboard, trunk pitch, head pitch.
// The chest meets the lip first. Keep the pelvis outside on the kick,
// then roll it across the gunwale before straightening the supporting arm.
const swimmer=[
 [0,-.44,1.87,.7,-.3],[.64,-.29,1.7,.55,-.16],[.94,-.19,1.59,.47,.05],
 [1.21,-.122,1.56,.55,.03],[1.49,.095,1.47,.65,.08],[1.67,.056,1.5,.69,.24],[1.886,-.22,1.663,.442,.063],
 [2.23,-.235,1.69,.52,.28],[2.62,-.104,1.58,.48,.07],[2.91,-.055,1.55,.41,.2],
 [3.25,.139,1.42,.75,.55],[3.46,.117,1.42,.82,.83],[3.795,.155,1.352,.852,.613],[3.944,.152,1.342,.961,.741],
 [4.19,.257,1.274,1.33,1.64],[4.49,.272,1.27,1.32,1.39],[4.78,.291,1.21,1.24,1.15],
 [5.12,.402,1.068,1.28,1.29],[5.38,.355,1.01,1.49,1.74],[5.62,.341,.99,1.42,1.64],
 [5.93,.423,.974,1.105,1.23],[6.26,.471,.929,.994,1.073],[6.52,.48,.927,.851,.953],
 [6.83,.392,.903,1.36,1.823],[7.11,.403,.926,1.189,1.82],[7.51,.45,.878,1.04,1.59],
 [7.92,.526,.926,.71,1.31],[8.34,.561,.96,.49,.55]
];
const helper=[
 [0,.58,-.06,.66,.62],[.59,.621,.223,1.21,1.07],[.94,.617,.265,1.14,1.14],
 [1.27,.606,.135,.47,.35],[1.59,.596,.138,.42,.56],[2.01,.61,.318,1.49,1.32],
 [2.17,.605,.304,1.39,1.24],[2.52,.64,.235,.86,.81],[2.83,.645,.15,.54,.47],
 [3.13,.61,.074,.045,.25],[3.47,.607,.08,.14,.39],[3.703,.526,.002,-.381,-.16],[3.868,.538,.018,-.16,.01],
 [4.06,.594,.093,.69,.67],[4.54,.593,.139,.84,.85],[4.81,.588,.088,.54,.51],[5.018,.56,.082,.492,.59],
 [5.15,.499,-.021,.1,.22],[5.41,.51,-.022,-.084,.12],[5.8,.489,-.053,.06,.19],
 [6.28,.446,-.087,-.122,.07],[6.59,.448,-.089,-.12,.045],[6.92,.396,-.136,-.437,-.18],[7.256,.412,-.134,-.31,-.01],
 [7.41,.436,-.115,-.19,.165],[7.89,.462,-.085,-.08,.118],[8.32,.497,-.05,.08,.16]
];
function studyPair(t,j){
 let [y,z,a,n]=track(swimmer,t),[u,v,b,m]=track(helper,t);
 // An elbow gives; the helper is dragged forward a fraction later.
 const slip=envelope(3.09,3.82,t,.295);
 const dragged=envelope(3.22,3.87,t,.239);
 y-=.17*slip;z+=.074*slip;a-=.135*slip;
 b+=.41*dragged;v+=.079*dragged;
 // Hip lodges on the corner then drops onto the deck. The first
 // press-up fails without dislodging the newly planted hand.
 const jam=envelope(4.55,5.225,t,.231),drop=envelope(5.18,5.66,t,.166);
 y-=.052*jam+.05*drop;z+=.078*jam;a+=.098*drop;
 const fold=envelope(5.941,6.376,t,.15);
 y-=.085*fold;a+=.32*fold;n+=.46*envelope(5.93,6.53,t,.23);
 b+=.179*envelope(6.44,6.88,t,.14);
 const reach=smooth(.03,.69,t),grip=smooth(.28,.79,t);
 const first=envelope(.96,1.82,t,.3),haul=smooth(2.29,3.66,t);
 const shake=.021*(first+envelope(2.59,4.05,t,.39)+envelope(4.54,5.4,t,.27))*sin(32*t);
 const hook=smooth(4.49,5.266,t),kick=smooth(5.77,6.56,t);
 const slump=smooth(6.54,6.94,t);
 j[8].set(-.076,u,v,b+shake);
 j[15].set(m,-.13-.39*slump,0,0);
 j[0].set(-.036-.122*hook+.221*kick,y,z,a-.54*shake);
 j[7].set(n,.06+.44*slump,0,0);
 // Foot steps out while the opposite knee stays on the board.
 const step=smooth(1.94,2.61,t)-smooth(5.34,5.97,t);
 j[9].set(-.28,.284+step*(.31-.112*haul),.214+step*(v+.065),0);
 j[10].set(-.338,.278+.14*sin(PI*step),-.124+.492*step,0);
 j[11].set(.129,.279,.104,0);j[12].set(.162,.277,-.237,0);
 // A short, unsuccessful kick. Then the nearer knee hooks the lip.
 // The far shin still hangs aft as the weight rolls onto the first knee.
 const beat=.076*sin(12*t)*(.32+.68*envelope(2.1,5.1,t,.38));
 const drive=envelope(4.27,5.49,t,.33);
 const sole=smooth(4.84,5.51,t),boot=smooth(6.18,6.72,t);
 j[1].set(-.231-.152*hook,mix(y-.24,.282,hook)+.26*sin(PI*hook),
  mix(z+.112,.807,hook),0);
 j[2].set(-.401,mix(j[1].y-.26,.294,sole)+.226*sin(PI*sole),mix(j[1].z+.22,1.14,sole),0);
 j[3].set(.171,mix(y-.253+beat+.039*drive,.282,kick)+.126*sin(PI*kick),
  mix(z+.21+.11*drive,.683,kick),0);
 j[4].set(.253,mix(j[3].y-.229+beat+.04*drive,.289,boot)+.176*sin(PI*boot),
  mix(j[3].z+.251,.99,boot),0);
 for(const id of [1,2,3,4]){
  const limit=.282-1.41*smooth(1.226,1.61,j[id].z);
  j[id].y=max(limit,j[id].y);
 }
 const sy=y+.46*cos(a),sz=z-.46*sin(a),hy=u+.46*cos(b),hz=v+.46*sin(b);
 const gripY=.5*(sy+hy)-.099+.073*haul,gripZ=.5*(sz+hz);
 const release=smooth(4.08,4.59,t);
 j[13].set(-.318,mix(.86,gripY,reach),mix(.52,gripZ,reach),0);
 j[5].set(-.318,mix(y+.59,gripY,grip),mix(z-.57,gripZ+.035,grip),0);
 // Change from a hand grip to supporting the upper arm. The swimmer
 // gets a palm down, then drives against that fixed point.
 j[13].lerp(new T.Vector4(j[0].x-.19,sy-.045,sz-.068,0),release);
 j[13].lerp(new T.Vector4(-.342,.255,.254,0),smooth(6.31,6.8,t));
 j[5].lerp(new T.Vector4(-.427,.24,.409,0),release);
 j[5].y+=.043*envelope(4.23,4.56,t,.14);
 j[6].set(.241,mix(y+.5,.25,grip),mix(z-.65,1.051,grip),envelope(2.76,3.93,t,.25));
 const plant=smooth(3.77,4.24,t);
 j[6].z-=.462*plant;j[6].y+=.11*sin(PI*plant);
 j[14].set(.16,.27+.3*(1-reach),.658,0);
 j[14].lerp(new T.Vector4(.139,gripY-.031,gripZ+.029,0),max(first,envelope(2.16,3.93,t,.31)));
 j[14].lerp(new T.Vector4(.124,.248,.283,0),smooth(4.04,4.8,t));
 // Hands leave the deck once the arms reach full extension.
 // Carry the shared hold along the line connecting the shoulders.
 for(const root of [0,8]){
  for(const side of [-1,1]){
   const h=j[root+(side>0?6:5)],near=root===0;
   const x=j[root].x+.19*side;
   const dy=h.y-(near?sy:hy),dz=h.z-(near?sz:hz),dx=h.x-x;
   const over=max(0,1-.641/Math.hypot(dx,dy,dz));
   h.x-=dx*over;h.y-=dy*over;h.z-=dz*over;
   if(root&&side<0&&t>.8&&t<4.08)j[5].copy(h);
  }
 }
 return {load:grip*(.19+.45*first+.41*haul+.21*hook+.31*envelope(3.79,5.06,t,.28)),haul,kick};
}
function prepareStudyRescue(){
 const q={pitch:0,pitchRate:0,heave:.1,heaveRate:0},j=makePair();
 raftPath=[];
 for(let n=0;n<Hz*9;n++){
  const t=n/Hz,{load,haul,kick}=studyPair(t,j);
  const moment=j[8].z+.31*sin(j[8].w)+load*min(j[0].z,1.05);
  spring(q,'pitch',.145*moment-.048*haul-.085*kick+.049*envelope(3.84,4.51,t,.28)-.034*envelope(6.81,7.4,t,.27),8.1,.45);
  spring(q,'heave',.19-.105*load-.086*envelope(3.96,4.44,t,.2)-.145*envelope(5.29,5.66,t,.145),.84*10,.61);
  raftPath.push({...q});
 }
}
function studyRaft(t){
 const h=readState(raftPath,t);
 studyPair(t,U.pairPose.value);
 U.hatchFrame.value.makeRotationX(h.pitch).setPosition(0,h.heave+.039*sin(4.11*t),-.14*h.pitch);
}
