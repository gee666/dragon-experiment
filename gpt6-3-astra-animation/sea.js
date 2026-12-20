'use strict';
const oceanFrame=`
uniform mat3 basis;
uniform vec3 origin;
uniform vec4 action,impact,boats[11],wakeLine[11],effort,hunt,aim;
uniform vec4 rowing,inertia,recoil,trunk,swimBend,strain,strokeRig;
uniform vec2 runStep;
uniform vec3 goldArc,runner;
uniform mat4 hatchFrame;
uniform sampler2D pressure;
uniform vec2 patchOrigin;
uniform float releaseBeat;
uniform vec2 gaze;
vec3 eye(){return origin+basis*cameraPosition*.01;}
vec3 toRig(vec3 p){return transpose(basis)*(p-origin)*100.;}
vec3 undersea(vec3 d){
 float up=clamp(.51+.51*d.y,0.,1.);
 float beam=pow(max(0.,dot(d,normalize(vec3(.44,.88,-.25)))),5.);
 vec3 c=mix(vec3(.003,.041,.117),vec3(.012,.49,.55),up*up);
 c+=beam*vec3(.11,.34,.27);
 // Broken shafts projected through moving patches of wave shadow.
 vec3 a=eye();float light=0.;
 for(int i=0;i<8;i++){
  vec3 p=a+d*(3.+float(i)*4.);
  vec2 uv=p.xz+vec2(-.42,.27)*p.y;
  float shaft=n(uv*.31+clock*.24)*.7+n(uv*.67-clock*.1)*.3;
  light+=smoothstep(.47,.87,shaft);
 }
 return c+vec3(.28,.87,1.)*light*(.013+.026*up+.051*beam);
}
vec3 immerse(vec3 c,vec3 p,vec3 N){
 float dist=length(p-eye());
 vec2 q=(p.xz+vec2(.38,.72)*p.y)*1.6;
 float a=turbulence(vec3(q,clock*.93));
 float b=turbulence(vec3(q*1.32+1.13*a,clock*1.33));
 float caustic=pow(max(0.,1.-abs(b-.5)*3.6),4.)*(.24+.76*max(0.,N.y));
 c=c*vec3(.83,1.08,1.15)+vec3(.08,.48,.48)*caustic;
 vec3 blue=vec3(.006,.27,.35)+vec3(.01,.09,.11)*N.y;
 return mix(c,blue,1.-exp(-dist*vec3(.039,.017,.014)));
}
`;
const surfaceEffects=`
 if(eye().y<0.){
  vec3 through=normalize(vec3(-V.x,-V.y,-V.z)+N*vec3(.24,0.,.24));
  float sun=pow(max(dot(through,normalize(vec3(.44,.88,-.25))),0.),23.);
  vec3 ceiling=mix(vec3(.009,.22,.28),vec3(.39,.87,.86),smoothstep(.59,.9,dot(-V,N)));
  ceiling+=vec3(.83,.8,.52)*sun*(.48+chop)+vec3(.22,.34,.35)*foam;
  gl_FragColor=vec4(mix(ceiling,undersea(-V),smoothstep(12.,72.,distanceToEye)),1.);return;
 }
 vec2 dw=w.xz-origin.xz;
 float shade=exp(-.059*dot(dw,dw)-.057*abs(origin.y));
 col*=1.-.48*shade;
 vec2 s=(w.xz-patchOrigin)*(3./256.)+.5;
 float wash=texture2D(pressure,s+vec2(chop-.5,speck-.5)*.009).r;
 wash*=1.-smoothstep(.41,.49,max(abs(s.x-.5),abs(s.y-.5)));
 col=mix(col,vec3(.024,.29,.32),wash*.35);
 float surf=wash*(.74+lace*.72);
 for(int i=0;i<11;i++){
  vec2 uv=w.xz-boats[i].xy;
  if(dot(uv,uv)>1700.)continue;
  col*=1.-.64*exp(-dot(uv*vec2(.17,.51),uv*vec2(.17,.51)));
  // Sample the past course at three distances down the wake. The two
  // rails spread and disintegrate, leaving patches of entrained air between.
  vec4 track=wakeLine[i];
  float x=max(.0,uv.x);
  float trail=mix(mix(0.,track.x,clamp(x/6.,0.,1.)),track.y,clamp((x-6.)/8.,0.,1.));
  trail=mix(trail,track.z,clamp((x-14.)/14.,0.,1.));
  float wander=(n(w.xz*.48+clock*.36)-.5)*.92+(chop-.48)*1.86;
  float lateral=uv.y-trail+wander*(.41+.107*x);
  float rail=abs(lateral)-1.11-.16*x;
  float body=1.-smoothstep(.25,1.22+x*.22,abs(lateral));
  float churn=smoothstep(.44,.71,.54*lace+.27*speck+.31*chop+.24*crest);
  float bow=abs(length((uv+vec2(1.,0.))*vec2(.41,1.))-1.5);
  float wash=(.62*body+(1.-smoothstep(.05,.64+.051*x,abs(rail)))*.71)*(.17+.95*churn);
  surf+=max(.91*(1.-smoothstep(.01,.84,bow))*boats[i].w,wash*boats[i].z*smoothstep(-2.,3.,uv.x)*(1.-smoothstep(5.,25.,x)));

 }
 float h=impact.z;
 if(aim.w>.5&&breath>.4&&breath<4.){
  vec3 point=origin+basis*aim.xyz*.01;
  if(point.y<1.){
   float r=distance(point.xz,w.xz);
   surf+=smoothstep(.4,.71,breath)*(1.-smoothstep(2.6,4.,breath))*(1.-smoothstep(1.,3.4,r+chop))*1.64;
  }
 }
 col=mix(col,vec3(.8,.96,.95),clamp(surf*(.25+smoothstep(.31,.67,lace+speck*.38-.18)),0.,.94));
`;

// World-space geometry has its own metre-scale projection and atmospheric falloff.
const stageVertex=armSolver+rescueSkin+`
varying vec3 tint,at;
attribute vec3 pigment;
attribute vec4 rig;
uniform vec3 anchor;
uniform float kind,capAge,rail,vessel;
uniform vec3 landing[3],eject;
uniform vec4 launch[3];
uniform vec4 rudder;
uniform float mast;
varying vec3 cloth;
mat2 spin(float x){return mat2(cos(x),sin(x),-sin(x),cos(x));}
void main(){
 vec3 p=position;tint=pigment;
 cloth=vec3(position.xy,rig.x==1.?1.:0.);
 if(kind==1.){
  float age=rudder.z;
  float panic=smoothstep(-1.14,-.11,age)*(1.-smoothstep(3.5,7.5,age));
  if(rig.x==1.){
   float billow=sin(9.*clock-3.8*p.x+1.1*p.y)+.41*cos(14.*clock-p.y*5.);
   p.z+=sin(3.*clock+p.y*.9+p.x*1.3)*rig.y+panic*billow*.39*clamp((7.45-p.y)*.29,.0,1.);
   p.y+=panic*.19*billow;
  }
  if(vessel==10.&&rig.x==2.)p.y-=smoothstep(1.21,1.7,age)*6.;
  if(rig.x==2.)p.z+= (1.-smoothstep(1.,2.,age)*step(9.,vessel))*rig.y*clamp((p.x+.81)*.42,0.,1.)*(.56*sin(6.*clock-p.x*2.)+.19*cos(9.*clock-p.x*3.));
${deckCrew}
  if(vessel==4.&&(rig.x==1.||rig.x==2.||rig.x<0.)){
   float broken=smoothstep(.14,1.64,mast);
   // One whole spar with cloth still lashed to it falls over the lee side.
   float fold=broken*smoothstep(1.22,2.65,age);
   if(rig.x==1.){
    p.x=mix(p.x,-.82+(p.x+.82)*.48,fold);
    p.z=mix(p.z,.32*sin(8.*p.x+position.y),fold);
    tint*=1.-.62*broken;
   }
   p.yz=spin(-mast)*(p.yz-vec2(1.39,0.))+vec2(1.39,0.);
   p.y-=fold*.47;
  }
  if(vessel==0.&&p.y<.77)p.y-=.48*(1.-smoothstep(-.66,.77,p.y));
  if(vessel==10.){
   float tear=smoothstep(1.19,1.81,age);
   if(rig.x== -2.&&clock>=143.43)cloth=vec3(position.xz,-1.);
   if(rig.x== -1.||rig.x==1.||rig.x==2.){
    // The failed rig stays laid outboard as the hull rolls. Counter
    // the list at the hinge, then fold charred canvas onto the spar.
    float burn=smoothstep(.31,2.3,age);
    if(rig.x==1.){
     p.x=mix(p.x,-.82+.19*(p.x+.82),burn);
     p.z=mix(p.z,.19*sin(13.*p.x+p.y),burn);
    }
    // Break above the partners. The heel of the spar clears the
    // rail before it falls below deck, even during the hull's kick.
    float outboard=smoothstep(1.4,1.97,age);
    float sink=smoothstep(1.97,2.54,age);
    p.y=max(p.y,1.17);
    p.yz=spin((1.43-.32*rudder.x)*tear)*(p.yz-vec2(1.51,0.))+vec2(1.51,0.);
    p.z+=outboard*2.51;
    p.y+=.71*tear-2.93*sink;
    p.y-=.12*max(0.,p.z-2.51)*sink;
    // The slack shrouds sink with the spar rather than trailing
    // rigidly across the foreground as the hatch floats away.
    if(rig.x<0.&&rig.y>.5)p.y-=3.4*smoothstep(152.29,153.99,clock);
    tint*=1.-tear*.81;
   }
   p*=vec3(1.34,1.16,1.26);
  }
${overboard}
  p.yz=spin(rudder.x)*p.yz;
  p.xy=spin(rudder.w)*p.xy;
  p.xz=spin(-rudder.y)*p.xz;
 }
 at=kind==4.?(hatchFrame*vec4(p,1.)).xyz:p+anchor;
 // A broken spar cannot lever back into the air with the keel.
 if(vessel==10.&&(rig.x== -1.||rig.x==1.||rig.x==2.)){
  at.y-=14.*smoothstep(153.03,156.13,clock);
 }
 gl_Position=projectionMatrix*viewMatrix*vec4(toRig(at),1.);
}`;
const stageFragment=`
varying vec3 tint,at;
uniform float kind,damage;
varying vec3 cloth;
void main(){
 vec3 N=normalize(cross(dFdx(at),dFdy(at)));
 vec3 V=normalize(eye()-at);
 float dist=length(eye()-at);
 if(dot(N,V)<0.)N=-N;
 float rim=pow(1.-max(dot(N,V),0.),3.);
 float key=max(0.,dot(N,normalize(vec3(-.56,.77,.45))));
 vec3 lit=tint*(vec3(.56,.61,.68)+.16*N.y+key*vec3(.57,.47,.31));
 if(kind==2.){
  vec2 face=vec2(at.x+at.z*.75,at.y);
  float rock=fb(face*vec2(.76,.35)+fb(face*.68)*1.8);
  float seam=n(vec2(at.y*3.+rock*4.,at.z*.64));
  lit*=.26+.43*seam+.82*rock;
  float moss=fb(face*vec2(3.4,2.1)+rock*4.6);
  lit+=vec3(.12,.2,.067)*smoothstep(.38,.74,moss)*smoothstep(.19,.84,rock+N.y*.26);
  lit*=.54+.63*moss;
  lit=mix(lit,vec3(.53,.73,.73),.6*(1.-smoothstep(.1,.75,at.y+seam*.5)));
 }else if(kind==1.){
  if(tint.g>.7&&tint.b<.21)lit+=tint*.57;
  float spill=smoothstep(.0,.44,damage)*(1.-smoothstep(2.67,6.68,damage));
  lit+=vec3(.58,.18,.027)*spill*(.78+.22*cos(clock*18.+at.y))*(.5+.5*abs(N.y));
  lit+=.075*rim+.043*(hash(gl_FragCoord.xy)-.5);
  lit*=.62+.38*smoothstep(-.15,.89,at.y);
 }else if(kind==4.){
  lit+=.13*rim+.14*vec3(1.,.45,.11)*smoothstep(150.42,151.76,clock)*(1.-smoothstep(152.41,153.6,clock));
 }else{
  lit+=vec3(.8,.91,.99)*(.38*rim+pow(max(0.,dot(reflect(-V,N),normalize(vec3(.34,.89,.28)))),16.)*.92);
 }
 if(kind==1.&&cloth.z<-.5&&abs(cloth.x*1.34+2.51)<.96&&abs(cloth.y)<.91)discard;
 if(kind==1.&&damage>0.&&cloth.z>.5){
  float fire=fb(cloth.xy*3.1)+.31*n(cloth.xy*15.);
  float edge=length((cloth.xy-vec2(.18,4.84))*vec2(1.,.78))-.93*fire;
  float r=min(2.62,damage*.63);
  if(edge<r-.69)discard;
  lit*=1.-.89*(1.-smoothstep(r-.31,r+.29,edge));
  lit+=vec3(1.45,.34,.01)*(1.-smoothstep(.0,.39,abs(edge-r+.52)))*(1.-smoothstep(4.,9.,damage));
 }
 if(eye().y<0.)lit=immerse(lit,at,N);
 else lit=mix(lit,vec3(.128,.218,.27)+.21*pow(max(dot(-V,sunDirection()),.0),4.),1.-exp(-max(0.,dist-17.)*.009));
 gl_FragColor=vec4(lit,kind==2.?1.-smoothstep(147.,211.,dist):1.);
}`;
// Small batched meshes. A fourth vertex channel identifies sailcloth, pennants or joints.
function boatyard(){
 const points=[],paint=[],rigging=[];
 let id=[0,0,0,0];
 function tri(a,b,c,color){points.push(...a,...b,...c);const k=rgb(color);paint.push(...k,...k,...k);rigging.push(...id,...id,...id)}
 function quad(a,b,c,d,col){tri(a,b,c,col);tri(c,d,a,col)}
 function sheet(n,m,fn,col){
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
   const u=i/n,v=j/m,x=(i+1)/n,y=(j+1)/m;
   quad(fn(u,v),fn(x,v),fn(x,y),fn(u,y),typeof col==='function'?col(i,j):col);
  }
 }
 function orb(p,x,y,z,col,n=10){sheet(n,7,(u,v)=>add(p,[x*cos(u*TAU)*sin(v*PI),y*cos(v*PI),z*sin(u*TAU)*sin(v*PI)]),col)}
 function rod(a,b,r,col,end=r,n=7){
  const f=unit(sub(b,a)),s=unit(cross(f,abs(f[1])>.85?Z:[0,1,0])),t=cross(f,s);
  sheet(n,1,(u,v)=>add(v?b:a,mul(add(mul(s,cos(TAU*u)),mul(t,sin(TAU*u))),v?end:r)),col);
 }
 function finish(kind){
  const g=new T.BufferGeometry();
  for(const [name,a,n] of [['position',points,3],['pigment',paint,3],['rig',rigging,4]])g.setAttribute(name,new T.Float32BufferAttribute(a,n));
  return layer(g,stageVertex,stageFragment,0,false,{kind:{value:kind},anchor:{value:new T.Vector3()},scare:{value:0},capAge:{value:-1},rudder:{value:new T.Vector4()},damage:{value:0},rail:{value:1},vessel:{value:-1},launch:{value:Array.from({length:3},()=>new T.Vector4())},mast:{value:0},landing:{value:Array.from({length:3},()=>new T.Vector3())},eject:{value:new T.Vector3()}});
 }
 return {tri,quad,sheet,orb,rod,finish,bind(...args){id=args.length?args:[0,0,0,0]}};
}
function cutter(index){
 const {quad,rod,sheet,orb,finish,bind}=boatyard();
 const [,off,,style]=fleet[index],side=index===8?-1:1;
 const stripe=['bb3023','167685','df7427','edb143'][style],dark='3b2220',rim='e4ad58',rope='866044',pine='90502c',canvas=style===3?'891d24':'fff0bf';
 const beam=u=>1.57*pow(max(0,sin(PI*u)),.59)*(.8+.33*u);
 const sheer=u=>1.06+.59*pow(abs(2*u-1),3);
 function hull(u,v,s){return [(u-.5)*(8.1+1.36*v),mix(-1.32,sheer(u),v),s*beam(u)*(.11+.89*pow(v,.46))]}
 for(const s of [-1,1]){
  sheet(36,14,(u,v)=>hull(u,v,s),(i,j)=>j===13?rim:j===12||j===9?stripe:j===10||j===11?'153844':shade(pine,.58+.39*rand()));
  if(index===10)bind(-2,0,0,0);
  sheet(30,1,(u,v)=>[(u-.5)*9.24,sheer(u)-.11,s*v*beam(u)*.97],(i)=>shade('bb8050',i%2?.94:.84));
  bind();
  for(let i=1;i<24;i++){
   const edge=u=>add(hull(u/24,1,s),[0,.26,0]);
   if(i%2===1)rod(hull(i/24,1,s),edge(i),.036,dark);
   rod(edge(i),edge(i+1),.038,rim);
  }
  bind(-1,1,0,0);
  for(const x of [-3.65,3.5])rod([x,1.32,s*.77],[-.83,7.53,0],.018,rope);
  bind();for(let j=0;j<8;j++)orb(hull(.21+j*.083,.79,s),.044,.044,.047,rim,5);
 }
 rod([-4.55,1.32,0],[-5.9,2.07,0],.099,pine,.058);
 bind(-1,1,0,0);
 rod([-5.88,2.06,0],[-.82,7.85,0],.021,rope);
 bind(-1,0,0,0);
 rod([-.82,.83,0],[-.82,8.36,0],.13,dark,.056);
 rod([-1.21,7.81,0],[2.86,3.47,0],.062,pine);
 for(let j=0;j<7;j++)rod([-.82,1.84+j*.76,0],[-.82,1.95+j*.76,0],.135,rim);
 // Cross-cut panels on a broad, bowed lateen sail and a small foresail.
 for(const jib of [false,true]){
  const sail=(u,v)=>[jib?mix(-1.06,-4.81,(1-v)*u):mix(-.7,2.92,(1-v)*u),mix(jib?2.27:3.38,7.38,v)+.17*u*(1-v),(.11+.74*sin(PI*u))*(1-v)*side+.05*side];
  bind(1,.064,0,0);
  sheet(24,32,sail,(i,j)=>{
   const col=i<1||i>22||j<2?stripe:(j%8===0?'d4b388':(j>19&&j<24||j>4&&j<8)&&!jib?stripe:canvas);
   return shade(col,.93+.068*sin(i*.7));
  });bind();
 }
 bind(2,.43,0,0);sheet(14,3,(u,v)=>[-.81+2.53*u,8.26-v*.62*(1-u)-.14*u,.03+u*.21],(i)=>i<2?rim:stripe);bind();
 if(style===3){
  // Raised quarterdeck, second mast and a black mizzen identify the flagship.
  bind(-1,0,0,0);rod([3.23,1.,0],[3.23,6.47,0],.113,dark,.061);
  bind(1,.09,0,0);
  sheet(14,18,(u,v)=>[3.23+u*(1.-v)*2.63,2.33+v*3.87,.47*sin(u*PI)*(1.-v)],(i,j)=>j<2||i==0?'eeb558':'212132');
  bind();
  // Dark hold below the framed opening, visible through the gap.
  quad([-2.65,.82,-.99],[-2.65,.82,.99],[-1.12,.82,.99],[-1.12,.82,-.99],'20171b');
  for(const x of [-2.66,-1.08])rod([x,1.01,-1.],[x,1.01,1.],.052,dark);
  for(let x of [-3.76,-2.92,-2.06,1.2,2.06,2.92,3.76]){
   for(let s of [-1,1]){
    const a=[x,1.28,beam(.5+x/9.4)*s];
    rod(a,add(a,[0,.1,.58*s]),.128,'24232a',.094);
    orb(add(a,[0,.1,.49*s]),.11,.11,.1,rim);
   }
  }
 }
 // Coiled cargo, stave hoops, stern lamp.
 for(const x of [3.22,index===10?-3.24:-2.83]){
  rod([x,1,0],[x,1.73,0],.36,pine,.36,12);orb([x,1.73,0],.36,.04,.36,'b48750');
  for(let y of [1.22,1.58])rod([x,y,0],[x,y+.058,0],.375,dark,.375,12);
 }
 rod([-4.39,1.28,0],[-4.39,2.31,0],.049,dark);orb([-4.39,2.39,0],.115,.175,.115,'ffcf29');
 rod([-4.39,2.51,0],[-4.39,2.63,0],.17,dark,.026);
 for(const [j,x] of [-2.1,.42,2.05].entries()){
  const y=1.04,z=(j===1?-.68:.78)*(index===0&&j===2?-1:side),shirt=[canvas,stripe,'518990'][j],skin=['e8ab73','b97550','edb27a'][j],phase=j*1.8+.58;
  const point=(a,b,c=0)=>[x+a,y+b,z+c*(index===0?-1:side)];
  bind(3,0,0,phase);
  for(const s of [-1,1]){
   bind(6,0,side,s*phase);
   rod(point(.13*s,.34),point(.108*s,.7),.105,'293140',.126);
   bind(8,0,side,s*phase);
   rod(point(.17*s,0),point(.13*s,.34),.077,'39232a',.098);
   orb(point(.13*s,.34),.101,.113,.108,'293140',8);
   orb(point(.17*s,0,.054),.106,.083,.178,dark);
  }
  bind(3,0,side,phase);
  // Bloused linen, waist sash, rolled cuffs, kerchief and loose ties.
  sheet(14,10,(u,v)=>{
   const radius=.189+.045*sin(v*PI)+.023*v+.009*sin(u*TAU*6+v*2);
   return point(radius*cos(TAU*u),.57+.64*v,.75*radius*sin(TAU*u));
  },(i,j)=>shade(shirt,.94+.09*sin(2.8*i)+.037*sin(j*2)));
  rod(point(0,.56),point(0,.676),.213,dark,.205,14);
  rod(point(0,.66),point(0,.68),.217,rim,.213,14);
  orb(point(0,1.14),.238,.115,.187,shirt);
  const scarf=j===1?'ffd488':'a9201b';
  rod(point(0,1.18),point(0,1.26),.203,scarf,.15,14);
  rod(point(.048,1.23,-.168),point(.131,1.01,-.188),.061,scarf,.013);
  rod(point(.037,1.23,-.168),point(-.012,1.066,-.191),.044,scarf,.008);
  for(const s of [-1,1]){
   orb(point(.157*s,1.385),.033,.062,.044,skin);
   orb(point(.115*s,1.41,-.097),.064,.115,.064,dark);
  }
  bind(9,0,0,phase);
  orb(point(0,1.39),.162,.214,.17,skin,16);orb(point(0,1.496,-.034),.166,.126,.165,dark);
  if(index===0&&j===2)bind(5,x,z,phase);
  orb(point(0,1.54),.192,.132,.19,j===1?dark:stripe);
  orb(point(0,1.49),.214,.041,.232,j===1?dark:rim);bind(9,0,0,phase);orb(point(0,1.37,.158),.044,.055,.056,skin);
  orb(point(0,1.305,.149),.045,.029,.016,'3a2120');
  for(const s of [-1,1]){
   bind(9,0,0,phase);
   orb(point(.07*s,1.414,.146),.022,.03,.022,'301b1c',8);
   rod(point(.036*s,1.447,.159),point(.103*s,1.458,.126),.014,dark);
   orb(point(.095*s,1.314,-.069),.071,.094,.068,dark,8);
   const shoulder=point(.19*s,1.13),elbow=point(.35*s,.88),hand=point(.46*s,.65,.155);
   bind(4,shoulder[0],shoulder[1],s*phase);
   rod(shoulder,elbow,.115,shirt,.084);orb(shoulder,.115,.108,.111,shirt,9);
   orb(elbow,.09,.09,.093,shade(shirt,1.22),9);
   bind(7,elbow[0],elbow[1],s*phase);
   rod(elbow,hand,.076,skin,.051);orb(hand,.066,.094,.068,skin,9);
   orb(add(hand,[-.05*s,-.012,.043]),.036,.051,.038,skin,7);
  }bind();
 }
 return finish(1);
}

// A school has a shared course but individual steering and tail beats.
// Fish shear away from the snout and rejoin behind the tail.
function shoal(bird=false,hero=false){
 const {tri,orb,sheet,finish}=boatyard();
 if(!bird){
  sheet(28,18,(u,v)=>{
   const r=pow(max(.00001,sin(PI*u)),.56)*(1.56-1.29*u);
   return [u-.54,.186*cos(TAU*v)*r,.101*sin(TAU*v)*r];
  },(i,j)=>j<3||j>=15?'147d99':j===4||j===13?'ffcd56':j>5&&j<12?'ffedbc':'8de6ed');
  for(const s of [-1,1]){
   orb([-.372,.034,s*.089],.041,.045,.017,'182339',8);
   tri([.34,0,0],[.68,s*.224,0],[.565,0,0],'ffa51d');
   tri([-.22,.019,s*.104],[.081,-.134,s*.225],[-.072,-.01,s*.1],'ffbd2a');
  }
  tri([-.145,.182,0],[.093,.275,0],[.19,.104,0],'ffb22c');
 }else{
  orb([0,0,0],.37,.1,.127,'ece7cd');orb([-.28,.05,0],.133,.12,.113,'fff8e5');
  tri([-.38,.08,0],[-.56,.01,0],[-.37,.01,0],'f7a029');
  for(const s of [-1,1]){
   tri([.23,.03,0],[.58,.09,.21*s],[.55,.06,0],'e4e1d2');
   tri([-.21,.04,0],[-.12,.22,s*.6],[.19,.041,0],'faf6ed');
   tri([.19,.041,0],[-.12,.22,s*.6],[.192,.189,.6*s],'dfd9cb');
   tri([-.12,.22,s*.6],[.192,.189,.6*s],[.29,.137,s*1.1],'364255');
  }
 }
 const base=finish(0),g=new T.InstancedBufferGeometry();
 if(hero)return quarry(base);
 g.attributes={...base.geometry.attributes};g.instanceCount=bird?10:72;
 g.setAttribute('shoal',new T.InstancedBufferAttribute(motes(g.instanceCount).attributes.position.array,3));
 base.geometry=g;
 base.material.vertexShader=glBase.replace('gl_FragCoord.xy','position.xy')+`
 varying vec3 tint,at,cloth;
 attribute vec3 pigment,shoal;
 uniform vec3 anchor;
 uniform float kind,scare;
 void main(){
  tint=pigment;cloth=vec3(0.);
  vec3 p=position;
  float id=shoal.x*413.;
  float phase=id+clock*(6.+shoal.z*4.);
  vec3 drift=(shoal-.5)*vec3(18.,5.,10.);
  if(kind==3.){
   p.y+=abs(p.z)*(.32*sin(phase*.61-abs(p.z))+.17);
   drift*=vec3(1.27,1.,1.6);
   drift.y+=1.6*sin(clock*.94+id);
   vec3 delta=anchor+drift-origin;
   float flee=1.-smoothstep(2.,11.,length(delta));
   drift.y+=flee*(3.+shoal.z*4.);
   drift.z+=flee*sign(delta.z)*4.;
   p.yz=mat2(cos(flee),-sin(flee),sin(flee),cos(flee))*p.yz;
   float race=smoothstep(108.,111.,clock)*(1.-smoothstep(116.,118.,clock));
   drift=mix(drift,vec3(drift.x*.51,drift.y*.55-1.15,drift.z*.68),race);
   float dodge=race*smoothstep(110.6+shoal.x*3.4,111.66+shoal.x*3.4,clock);
   float turnSide=sign(shoal.z-.5);
   drift.z+=dodge*turnSide*(3.+11.*shoal.y);
   drift.y+=dodge*(1.5+8.*fract(id*7.));
   drift.x+=dodge*(3.-9.*shoal.z);
   float tilt=-.61*turnSide*dodge;
   p.y+=abs(p.z)*.38*sin(phase*1.31+id)*dodge;
   float climb=.69*dodge*(.78+.19*turnSide);
   p.xy=mat2(cos(climb),-sin(climb),sin(climb),cos(climb))*p.xy;
   p.yz=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*p.yz;
   drift.y+=race*pow(abs(shoal.x-.5)*2.,2.)*6.*smoothstep(113.,116.,clock);
   p*=(.48+shoal.x*.27+race*.5)*smoothstep(6.,16.,distance(eye(),anchor+drift));
  }else{
   drift.y+=.72*sin(id+clock*2.);
   drift.z+=1.36*sin(clock*1.45+shoal.y*5.);
   vec3 delta=anchor+drift-origin;
   float parting=1.-smoothstep(.0,8.,length(delta+vec3(3.,0.,0.)));
   drift.zy+=normalize(shoal.zy-.5)*parting*4.;
   float leap=mod(clock*1.23+id,4.21)-.77;
   float pitch=.33*cos(clock*2.+id);
   if(scare>0.){
    drift.y=2.18*max(-.7,1.-leap*leap*3.6)+shoal.y*.77;
    pitch=-leap*2.52*(1.-smoothstep(.49,.71,abs(leap)));
   }
   p.z+=.155*smoothstep(-.2,.65,p.x)*sin(phase*1.87-p.x*6.);
   p.xy=mat2(cos(pitch),-sin(pitch),sin(pitch),cos(pitch))*p.xy;
   float turn=.29*cos(clock*1.45+shoal.y*5.)+sign(shoal.z-.5)*parting*.67;
   p.xz=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*p.xz;
   p*=.54+.74*fract(id*3.34);
   if(fract(id*4.)<.31)tint*=vec3(1.13,.71,.41);
   float isolate=(1.-smoothstep(1.36,2.61,abs(hunt.z)))*(1.-smoothstep(5.,12.,length(delta+vec3(4.,0.,0.))));
   drift.y+=sign(shoal.y-.5)*4.72*isolate;
   // Steer the entire leap below the keel in the swept footprint of
   // every hull. A safety margin includes the bowsprit and the fish's length.
   for(int k=0;k<11;k++){
    vec2 sep=anchor.xz+drift.xz-boats[k].xy;
    float keep=smoothstep(6.85,10.,length(sep));
    drift.y=mix(min(drift.y,-3.9-anchor.y),drift.y,keep);
   }
   p*=smoothstep(3.,9.,distance(eye(),anchor+drift))*(1.-.8*isolate);
  }
  at=anchor+drift+p;
  gl_Position=projectionMatrix*viewMatrix*vec4(toRig(at),1.);
 }`;
 base.material.uniforms.kind.value=bird?3:0;return base;
}
function reef(){
 const {sheet,orb,finish}=boatyard();
 for(let k=0;k<14;k++){
  const r=4+rand()*7,h=k<3?12+rand()*18:2+rand()*9;
  const x=k<3?k*6:rand()*36-18,z=rand()*12-6;
  const lobes=Array.from({length:16},()=>.67+.48*rand());
  sheet(32,18,(u,v)=>{
   const a=TAU*u,width=lobes[Math.round(u*16)%16]*r*(1.3-.92*v+.082*sin(19*v+k)+.067*cos(7*a+v*24));
   return [x+width*cos(a)+v*3,-2+h*v*(1+.12*sin(3*a+k)),z+width*sin(a)];
  },(i,j)=>shade(j>13?'324d34':'374750',.61+.54*rand()));
  orb([x+3,h-2,z],r*.41,h*.068,r*.45,'325741',14);
  for(let j=0;j<10;j++)orb([x+3+r*(rand()-.5)*.78,h-1+rand()*1.66,z+r*(rand()-.5)*.68],1.29,.4+rand()*1.4,1.25,'2e4b2c',6);
 }
 const stack=finish(2);
 stack.material.transparent=true;
 stack.material.depthWrite=true;
 return stack;
}
// The spray and the sheets use the same wing surface as the rig,
 // sampled at the time each parcel of water left the trailing edge.
function wetWing(phase){
 return 'float '+phase+';\n'+anim.slice(0,anim.indexOf('void main()')).replace('float phase=beat+','float phase='+phase+'+');
}
function spray(){
 const wing=wetWing('previousBeat').replace('inertia.x','(inertia.x-inertia.z*(beat-previousBeat)*.155)');
 layer(motes(12400),wing+`
 uniform vec3 bubbleTrack[22];
 varying float alpha,type;
 void main(){
  float id=position.x*3131.,a=position.y*6.283185;
  float size=.008+.049*pow(fract(id),4.);
  vec3 p=origin;
  alpha=0.; type=0.;
  if(id>850.){
   float age=fract(clock*1.31+position.z);
   float side=position.y>.5?1.:-1.;
   float span=fract(position.y*2.);
   float fall=age*.87;
   previousBeat=mix(beat,releaseBeat,fall/.51);
   vec3 v=flap(vec3(562.+span*253.,-116.-span*464.,.0),side);
   vec3 N=vec3(0.);
   vec3 q=fly(v,N,0.)*.01;
   if(id>2610.)q=vec3(1.62+3.1*span,-1.43-.89*span,sin(clock*1.21-span*2.4)*.64);
   else if(id>2020.)q=vec3(-1.8+span*2.71,-1.51+.23*sin(span*4.),.29*side);
   p=origin+basis*q+vec3(fall*3.8,-5.1*fall*fall-3.9*fall,side*fall);
   p+=vec3(sin(id*32.),cos(id*33.),sin(id*12.))*(.018+.26*age);
   alpha=smoothstep(-.25,.11,impact.z-fall)*(1.-smoothstep(1.55,4.72,impact.z))*(1.-age)*.83;
   if(impact.w<0.)alpha=0.;
   size*=1.19;
  }
  if(eye().y<0.){
   float age=fract(position.z+clock*.43);
   type=1.;
   int j=int(age*21.);
   vec3 stern=mix(bubbleTrack[j],bubbleTrack[j+1],fract(age*21.));
   float expand=.45+1.08*age;
   p=stern+vec3(sin(id)*expand,age*age*3.9+cos(a*31.)*expand,sin(a)*(1.+age)+cos(id)*expand);
   size*=1.32;
   alpha=sin(3.14159*age)*.52*(1.-smoothstep(-.65,0.,p.y));
   if(impact.w<0.)alpha*=smoothstep(.0,.31,impact.z-age*1.97);
   if(id<2000.){
    p=eye()+mod(position*42.+vec3(0.,clock*.48,0.)-eye(),42.)-21.;
    size*=.68;alpha=.46*(1.-smoothstep(13.,21.,distance(p,eye())));
   }
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(toRig(p),1.);
  gl_PointSize=clamp(size*100.*projectionMatrix[1][1]*frame.y/gl_Position.w,1.,72.);
  if(alpha<.01)gl_Position=vec4(2.,2.,2.,1.);
 }`,`
 varying float alpha,type;
 void main(){
  vec2 v=gl_PointCoord-.5;float r=length(v)*2.;
  float k=type>.5?.09+.76*smoothstep(.55,.89,r)+.72*(1.-smoothstep(.0,.19,length(v+.185))):.68;
  gl_FragColor=vec4(mix(vec3(.74,.92,.99),vec3(1.),.5-v.y),alpha*k*(1.-smoothstep(.72,1.,r)));
 }`,2,true,{},true);
}
const flotilla=[],rocks=[],schools=[],fires=[],rescues=[];
// Each flying fish throws a tiny fan at takeoff and again on re-entry.
function fishFans(school){
 const count=school.geometry.instanceCount,samples=30;
 const g=motes(count*samples);
 const seed=school.geometry.attributes.shoal.array;
 const a=new Float32Array(samples*seed.length);
 for(let i=0;i<samples;i++)a.set(seed,i*seed.length);
 g.setAttribute('fish',new T.BufferAttribute(a,3));
 const fans=layer(g,`
 attribute vec3 fish;uniform vec3 anchor;
 varying float opacity;
 void main(){
  float id=fish.x*413.;
  float leap=mod(clock*1.23+id,4.21)-.77;
  float age=leap-(leap<.18?-.43:.43)-position.x*.12;
  vec3 p=anchor+(fish-.5)*vec3(18.,0.,10.);
  p.z+=1.36*sin(clock*1.45+fish.y*5.);
  p.y+=1.08+age*(3.6*position.z-5.6*age);
  float a=position.y*6.283185;
  p.xz+=age*(vec2(2.7,.0)+1.3*vec2(cos(a),sin(a)));
  opacity=.69*smoothstep(.0,.07,age)*(1.-smoothstep(.14,.58,age))*smoothstep(-1.,0.,p.y);
  for(int k=0;k<11;k++)opacity*=smoothstep(6.85,10.,distance(p.xz,boats[k].xy));
  gl_Position=projectionMatrix*viewMatrix*vec4(toRig(p),1.);
  gl_PointSize=clamp(2.7*projectionMatrix[1][1]*frame.y/gl_Position.w,1.,8.);
 }`,`
 varying float opacity;
 void main(){
  gl_FragColor=vec4(.77,.96,1.,opacity*(1.-smoothstep(.18,.5,length(gl_PointCoord-.5))));
 }`,2,true,{anchor:school.material.uniforms.anchor},true);
 school.add(fans);
}
function makeWorld(){
 makeHatch();
 for(let k=0;k<fleet.length;k++)flotilla.push(cutter(k));
 for(let k=0;k<6;k++)rocks.push(reef());
 for(let i=0;i<4;i++)schools.push(shoal(i===3));
 fishFans(schools[0]);spray();crown();shoal(false,true);
 for(const cue of attacks)fires.push(aftermath());
 powderFlash();
 for(const boat of fleet)rescues.push([manOverboard(),manOverboard(),manOverboard()]);
}
function place(o,p){o.material.uniforms.anchor.value.copy(p)}
function updateWorld(t,origin){
 setLifeline(t);
 for(const [i,cue] of attacks.entries()){
  const [at,k,hit]=cue,age=t-at-.46/fireRate(k),o=fires[i];
  o.visible=age>0&&age<(hit?17:4.4)&&!submerged(t);
  if(!o.visible)continue;
  const where=k===4?localDeck(4,t,-.8,1.4+2.33*cos(helm(4,t).spar),-2.33*sin(helm(4,t).spar)):strikePoint(cue,t);
  if(k===10)where.y=max(where.y,.65);
  place(o,where);
  o.material.uniforms.effect.value.set(age,hit,k===4?-1:k===10?-2:hit?0:2.1);
 }
 for(const [i,o] of flotilla.entries()){
  // The red flagship travels in formation behind her escort. Show
  // the convoy from the lee side of the falling yard before cutting in.
  const p=shipAt(i,t);
  if(i===10&&t>61&&t<69){
   p.copy(route(63.6)).add(new T.Vector3(-.5-(t-63)*3.6,0,11));
   p.y=swellHeight(p.x,p.z,t)-.18;
  }
  const d=(!manual&&t>157.26?U.cast.value:origin).distanceTo(p);
  o.visible=d<245&&!submerged(t);place(o,p);
  const {yaw,heel,age,damage}=helm(i,t);
  const uniforms=o.material.uniforms;
  uniforms.capAge.value=i===0?t-7.63:-1;
  uniforms.rail.value=i===8?-1:1;
  const physical=helm(i,t);
  uniforms.rudder.value.set(heel,yaw,age,physical.pitch);
  uniforms.mast.value=physical.spar;
  uniforms.damage.value=damage;
  uniforms.vessel.value=i;
  // The flagship's bow lookout jumps first. The port and aft hands
  // are pitched out in different directions by the magazine blast.
  const jumps=i===10?[.34,1.23,1.38]:i===0?[.16,0,0]:[0,0,0];
  uniforms.eject.value.fromArray(jumps);
  for(let j=0;j<3;j++){
   const rescue=rescues[i][j],jump=i===10||((i===0||i===2)&&j===0);
   const h=age-jumps[j];
   rescue.visible=o.visible&&jump&&h>.8&&h<2.68;
   if(!jump)continue;
   // The magazine kicks the midships hand up over the listing rail,
   // to the stern side of the falling hatch, not through the hull.
   const midships=i===10&&j===1;
   const when=alarm[i]+jumps[j],d=i===0?1.19:midships?1.69:i===10?1.26+.09*j:1.12;
   const scale=i===10?1.3:1;
   const start=localDeck(i,when,[-2.1,.42,2.05][j]*scale,1.71*scale,(j===1?-.68:.78)*scale);
   uniforms.launch.value[j].set(start.x,start.y,start.z,d);
   const landing=uniforms.landing.value[j].copy(start);
   landing.x+=([i===0?-4.47:-2.22,midships?.41:1.2,2.11][j]-fleet[i][2])*d;
   landing.z+=(j===1?-1:1)*(i===10?(midships?4.15:j===0?5.15:7.23):i===2?5.4:5.46);
   landing.y=swellHeight(landing.x,landing.z,max(t,when+d))*.83-.76;
   if(i===10&&j<2&&t>153.11){
    // Keep the swimmer on the local swell all the way to the hatch.
    const approach=smooth(153.11,j===1?154.42:158.4,t);
    const edge=(j===1?new T.Vector3(1.72,0,-.26):new T.Vector3(-.01,0,1.79)).applyMatrix4(U.hatchFrame.value);
    const at=landing.clone().lerp(edge,approach);
    landing.y=mix(landing.y,swellHeight(at.x,at.z,t)-.88,smooth(153.11,153.84,t));
   }
   if(rescue.visible){
    place(rescue,landing.clone().add(new T.Vector3(0,.81,0)));
    rescue.material.uniforms.age.value=h-d+(i===0?.09:.16);
   }
  }
  const past=x=>i===10&&t<69?0:shipAt(i,t-x/fleet[i][2]).z-p.z;
  U.wakeLine.value[i].set(past(6),past(14),past(28),100);
  const way=clamp(physical.v/fleet[i][2])**2;
  U.boats.value[i].set(p.x,p.z,way,i===10?1.-smooth(2.,9.,age):.44+.56*way);
 }
 const sites=[[1,-51],[16,59],[22,-64],[42,63],[55,-50],[69,64],[79,-53],[104,64],[115,-56],[125,52],[139,-58],[150,64]];
 const nearest=sites.map(([at,z],i)=>{
  const p=route(at);p.y=0;p.z=z;
  return {p,i,d:(!manual&&t>157.26?U.cast.value:origin).distanceTo(p)};
 }).sort((a,b)=>a.d-b.d);
 for(const o of rocks)o.visible=false;
 for(const {p,d,i} of nearest.slice(0,6)){
  if(d>255||submerged(t))continue;
  // The fragment shader fades the distant stacks without moving them.
  const o=rocks[i%6];if(o.visible)continue;o.visible=true;place(o,p);
 }
 const diving=submerged(t);
 for(let i=0;i<4;i++){
  const o=schools[i],bird=i===3;
  const times=bird?[3,17,54,71,113,134,146]:i===0?[21,76,129]:i===1?[29,89]:[34,96];
  const when=times.reduce((a,b)=>abs(a-t)<abs(b-t)?a:b),dt=t-when;
  o.visible=bird?!diving&&abs(dt)<7:i===0?abs(dt)<5:diving&&abs(dt)<13;
  if(!o.visible)continue;
  const p=route(when);p.x-=(bird?5.1:2.9)*dt+(bird?6:4.5);
  p.z+=sin(dt*1.18)*3+(bird?-10:0);
  if(bird){
   p.y+=3.+smooth(1.6,4.6,abs(dt))*43;p.z+=45*Math.sign(dt)*smooth(4,9,abs(dt));
   if(when===113){
    // The near birds scatter as the dragon draws level.
    p.copy(origin);
    const scatter=smooth(-1.69,.25,dt);
    p.x-=7.54-2.45*dt-6.22*scatter;
    p.y+=.47*dt+5.8*scatter;
    p.z+=1.7*dt+4.4*scatter;
   }
  }
  if(!bird)p.y=i===0?-1.08-4*smooth(3.3,5,abs(dt)):p.y+1.6*sin(dt*1.35);
  o.material.uniforms.scare.value=i===0?1:0;place(o,p);
 }
}

function crown(){
  // Entrained air remains with the shoulders across the underwater cut.
 layer(motes(9200),`
  varying vec3 mist;
  void main(){
   float t=impact.z;
   if(impact.w>0.||t<0.||t>3.55||eye().y>0.){gl_Position=vec4(2.);return;}
   float id=position.x*1347.,a=position.z*6.283185;
   float r=(.61+sqrt(position.y)*1.6)*(.67+.39*t);
   vec3 p=mix(origin+basis*vec3(mix(-3.95,5.,position.x),-.58,.0),vec3(impact.x,-1.35,impact.y),smoothstep(.75,3.46,t));
   p+=vec3(t*sin(a*21.)*.53,r*cos(a)+.81*t*t*position.y,r*sin(a));
   p+=vec3(sin(3.*t+id),cos(5.*t-id),sin(a*17.+t))*.41;
   float fluff=step(.82,fract(id));
   float k=1.-smoothstep(.33+position.x*.81,1.77+.72*position.y+.41*position.x,t);
   float size=mix(.014+.066*fract(id*3.),.42+.39*position.z,fluff);
   mist=vec3(k*smoothstep(.0,.83,-p.y),fluff,id);
   gl_Position=projectionMatrix*viewMatrix*vec4(toRig(p),1.);
   gl_PointSize=clamp(size*50.*projectionMatrix[1][1]*frame.y/gl_Position.w,1.,100.);
  }`,`
  varying vec3 mist;
  void main(){
   float r=2.*length(gl_PointCoord-.5);
   float k=mix(.38+.57*smoothstep(.55,.85,r),.104,mist.y)*(1.-smoothstep(.1+.68*(1.-mist.y),1.,r));
   gl_FragColor=vec4(.71,.95,1.,mist.x*k);
  }`,2,true,{},true);
}

// The gold runner is part of the same school, but gets its own blocking.
// Sample the very same jaw transform as the teeth. On the last strike the
// fish stays pointed away from the jaws all the way through the snap.
function quarry(o){
 o.material.vertexShader=glBase.replace('gl_FragCoord.xy','position.xy')+flight+`
 varying vec3 tint,at,cloth;
 attribute vec3 pigment;
 void main(){
  float dt=hunt.z;
  if((abs(dt)>3.26&&!(clock>91.13&&clock<96.35))||(clock>=31.21&&clock<60.)){gl_Position=vec4(2.,2.,2.,1.);return;}
  float caught=hunt.w;
  float miss=(1.-caught)*smoothstep(-.49,.15,dt);
  float swallow=(.24*smoothstep(.88,1.07,dt)+.76*smoothstep(1.13,1.31,dt))*caught;
  vec3 N=vec3(0.);
  vec3 mouth=fly(vec3(134.,423.,0.),N,1.)*.01;
  vec3 p=position;
  float wag=sin(19.*clock-p.x*5.);
  float flyby=1.-smoothstep(.6,2.,abs(clock-79.58));
  p.z+=.15*smoothstep(-.17,.6,p.x)*wag;
  p.xy=rot(-.47*miss+.18*wag+flyby*(dt+.14))*p.xy;
  p*=1.54*smoothstep(-3.24,-2.68,dt)*(1.-smoothstep(2.09,3.2,dt));
  // Keep a full fish length ahead of the nose even as the jaws lunge.
  // The escape cuts laterally before the dragon snaps, not through the lip.
  float clearance=1.71+.86*dt*dt;
  vec3 lead=vec3(-clearance,.14*sin(dt*4.),.22*cos(dt*3.));
  lead+=vec3(-.51*max(dt,0.),2.16,-1.01)*miss;

  // Hold the same screen direction and quarry across the first pursuit.
  if(clock>29.6&&clock<33.61){
   float run=clock-29.6;
   vec3 cruising=vec3(-3.4-.61*sin(run*2.),1.14+.71*cos(run*2.37),-.48+.31*sin(run*3.));
   lead=mix(lead,cruising,smoothstep(29.6,30.69,clock)*(1.-smoothstep(32.42,33.61,clock)));
  }
  vec3 rigPos=mouth+lead+p;
  if(abs(clock-78.42)<3.26){
   float elapsed=clock-78.16;
   // A single ballistic leap. Keep the prey independent of the muzzle
   // even if the dragon changes speed or checks its head.
   vec3 body=1.48*position;
   body.z+=.21*wag*smoothstep(-.05,.63,position.x);
   body.xy=rot(atan(9.81*elapsed,8.17))*body.xy;
   vec3 worldFish=goldArc+body+vec3(-8.17*elapsed,-4.905*elapsed*elapsed,1.31*elapsed);
   rigPos=toRig(worldFish)*.01;
  }
  if(caught>.5){
   // The fish keeps swimming away. The jaws overtake its tail.
   float take=smoothstep(-.245,-.104,dt);
   float x=min(205.,109.+position.x*125.+swallow*208.);
   float free=1.-smoothstep(94.,142.,x);
   float mid=420.+(.43*gape())*max(0.,251.-x)-.17*max(0.,x-136.);
   float y=mid-position.y*mix(89.,117.,free)+free*(6.+12.*wag);
   vec3 meal=fly(vec3(x,y,position.z*119.+free*18.*sin(20.*clock+position.x*4.)),N,1.)*.01;
   // The quarry swims independently in world space until the tail
   // is caught. Its longitudinal velocity never reverses.
   vec3 freeFish=runner+(dt+.16)*vec3(-2.45,.16,-1.08);
   freeFish.y+=.29*sin((dt+.16)*5.);
   vec3 flee=toRig(freeFish)*.01;
   rigPos=mix(flee+p,meal,take);
   if(dt>1.32){gl_Position=vec4(2.,2.,2.,1.);return;}
  }
   // Hold the same fish through the feint and the searching turn.
   if(clock>91.13&&clock<96.31){
    float turn=smoothstep(90.76,91.13,clock);
    float x=clock-91.9;
    vec3 pass=runner+vec3(23.16-6.86*x,3.12+.79*cos(x*2.)-1.47*x,13.47-3.76*x);
    vec3 race=runner+(clock-96.39)*vec3(-2.45,.16,-1.08);
    race.y+=.29*sin((clock-96.39)*5.);
    vec3 path=mix(pass,race,smoothstep(94.,95.28,clock));
    vec3 fin=position*1.54;
    fin.z+=.19*wag*smoothstep(-.1,.6,position.x);
    fin.xz=rot(mix(.5,.415,smoothstep(94.,95.28,clock)))*fin.xz;
    fin.xy=rot(.17*wag)*fin.xy;
    rigPos=mix(rigPos,.01*toRig(path+fin),turn*(1.-smoothstep(95.64,96.3,clock)));
   }
  tint=mix(vec3(1.45,.67,.013),vec3(1.62,1.18,.39),smoothstep(-.06,.19,-position.y));
  if(pigment.r<.15&&pigment.g<.19)tint=vec3(.07,.04,.03);
  if(pigment.r>.91&&pigment.b<.28)tint=vec3(1.72,.42,.015);
  cloth=vec3(0.);at=origin+basis*rigPos;
  gl_Position=projectionMatrix*viewMatrix*vec4(100.*rigPos,1.);
 }`;
 return o;
}

// The first tenth of a second is the flash, then a sustained burn on
// canvas or an expanding steam plume over a boiling patch of water.
function aftermath(){
 return layer(motes(1800),`
 uniform vec3 anchor,effect;
 varying vec4 pigment;
 varying float id;
 void main(){
  id=position.x*79.;
  float now=effect.x;
  bool hit=effect.y>.5;
  float a=position.y*6.283185;
  float seed=fract(id*51.);
  float life=.72+seed*.62;
  float t=fract(position.z+now/life);
  float start=now-t*life;
  float spread=.34+.68*min(now,1.85);
  float size=.25+.62*seed;
  float alpha=smoothstep(.0,.08,t)*(1.-smoothstep(.43,.96,t));
  vec3 p=anchor,c;
  vec2 r=vec2(cos(a),sin(a))*sqrt(position.x);
  if(hit){
   float flame=1.-smoothstep(5.,11.,now);
   float smoke=step(.57,position.x);
   float h=t*(2.74+1.75*seed+smoke*5.7)*spread;
   p+=vec3(r.x*spread*1.32+.38*h*h/(1.+h),h-.96*spread,r.y*spread*.68);
   p.xz+=.24*vec2(sin(14.*now+h*4.+a),cos(7.*now-h*4.));
   size*=1.+smoke*(1.7+2.2*t);
   c=mix(vec3(1.,.95,.29),vec3(.97,.095,.003),smoothstep(.01,.67,t+.21*seed));
   c=mix(c,vec3(.058,.049,.054)+seed*.129,smoke);
   alpha*=mix(.79*flame,.193,smoke)*(1.-smoothstep(10.,17.,now));
   if(seed<.093){c=vec3(1.,.65,.08);size=.056;p.y+=4.*t;alpha*=3.;}
   if(effect.z== -1.){
    alpha*=mix(1.-smoothstep(.82,2.71,now),.37*(1.-smoothstep(1.6,6.21,now)),smoke);
    p.y=anchor.y+(p.y-anchor.y)*.45;
    p.x-=.55*smoke*max(.0,now-1.);
   }
   if(effect.z== -2.){
    p.x-=1.37*min(1.,now);
    p.z+=3.33*smoothstep(1.21,2.43,now);
    p.xz+=r*min(2.,now);
    alpha*=1.-smoothstep(4.7,6.9,now);
   }
  }else{
   // The core flashes white and shears downwind.
   float spent=max(.0,now-1.66);
   float alive=t*life+spent;
   float drift=alive*(2.2+seed*5.44);
   vec2 wind=vec2(drift+sin(4.*start)*.22,drift*.39);
   p.xz+=wind+r*(.6+alive*4.7);
   p.y+=alive*(2.1+6.47*seed)-alive*alive*.88+.26*sin(14.*start);
   size*=1.08+1.92*alive;
   c=mix(vec3(1.,.91,.77),vec3(.6,.78,.85),seed);
   alpha*=.058*(1.-smoothstep(.48,1.39,alive))*(1.-smoothstep(1.54,1.71,start));
   if(seed<.34){size=.056+seed*.17;p.y-=3.3*alive*alive;alpha*=3.;}
  }
  alpha*=step(0.,start);
  pigment=vec4(c,alpha);
  gl_Position=projectionMatrix*viewMatrix*vec4(toRig(p),1.);
  gl_PointSize=clamp(size*50.*projectionMatrix[1][1]*frame.y/gl_Position.w,1.,250.);
 }`,`
 varying vec4 pigment;varying float id;
 void main(){
  float d=length(gl_PointCoord-.5);
  float ragged=.73+.45*turbulence(vec3(gl_PointCoord*6.,id));
  gl_FragColor=vec4(pigment.rgb,pigment.a*(1.-smoothstep(.02,.5,d*ragged)));
 }`,4,true,{anchor:{value:new T.Vector3()},effect:{value:new T.Vector3()}},true);
}
function manOverboard(){
 return layer(motes(830),`
 uniform vec3 anchor;uniform float age;
 varying float alpha;
 void main(){
  float u=age-position.z*.37+.123;
  float h=u*(2.41+position.x*4.38-7.46*u);
  float a=position.y*6.283185,r=.14+u*(.88+3.08*fract(position.x*77.14))+.42*position.x*position.z;
  vec3 p=anchor+vec3(r*cos(a)+u*.36,h,r*sin(a));
  alpha=smoothstep(0.,.08,u)*(1.-smoothstep(.33,1.08,u))*.36;
  gl_Position=projectionMatrix*viewMatrix*vec4(toRig(p),1.);
  gl_PointSize=clamp((1.3+position.z*4.9)*projectionMatrix[1][1]*frame.y/gl_Position.w,1.,22.);
 }`,`varying float alpha;void main(){
  gl_FragColor=vec4(.78,.95,1.,alpha*(1.-smoothstep(.11,.5,length(gl_PointCoord-.5))));
 }`,2,true,{anchor:{value:new T.Vector3()},age:{value:0}},true);
}

// Sparks, pieces of dark hull and a rolling cloud from the magazine.
// Hot clumps expand faster than the smoke above the rolling hull.
function powderFlash(){
 layer(motes(2900),`
 varying vec4 ash;
 void main(){
  float t=clock-151.44-.31*position.x;
  if(t<0.||t>4.){gl_Position=vec4(2.);return;}
  float a=position.y*6.28318;
  vec3 dir=vec3(cos(a),position.z*1.63,sin(a));
  float seed=fract(position.z*113.);
  vec3 p=vec3(boats[10].x,2.48,boats[10].y+2.26);
  float size=.14;
  if(position.x<.39){
   float r=(1.-exp(-t*4.18))*(1.57+seed*3.98)*(.81+.34*sin(a*6.+position.z*3.1));
   p+=r*dir+vec3(t*1.71,t*2.9,0.);
   p.x+=2.72*pow(sin(3.*a+position.z),3.)*min(t*2.,1.);
   float cool=smoothstep(.05,1.42,t+seed*.49);
   ash=vec4(mix(vec3(1.71,1.24-.94*cool,.21),vec3(.095,.079,.079)+.13*seed,cool),.17*(1.-smoothstep(.87,2.88,t)));
   size=1.75+.98*seed+1.29*t;
  }else{
   p+=dir*(3.31+8.3*seed)*t;
   p.y-=6.1*t*t;
   size=.086+.24*pow(seed,5.);
   ash=vec4(seed>.81?vec3(.12,.06,.034):vec3(1.2,.57,.023),1.-smoothstep(.34,1.8,t));
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(toRig(p),1.);
  gl_PointSize=clamp(size*50.*projectionMatrix[1][1]*frame.y/gl_Position.w,1.,210.);
 }`,`varying vec4 ash;void main(){
  float n=turbulence(vec3(gl_PointCoord*5.,clock*4.));
  gl_FragColor=vec4(ash.rgb*(.74+.54*n),ash.a*(1.-smoothstep(.02,.49,length(gl_PointCoord-.5)*(.65+.7*n))));
 }`,5,true,{},true);
}
