'use strict';
const oceanFrame=`
uniform mat3 basis;
uniform vec3 origin;
uniform vec4 action,impact,boats[11],wakeLine[11],effort,hunt,aim;
uniform vec4 rowing;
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
 float surf=0.;
 float dome=exp(-dot((dw+vec2(2.3,0.))*vec2(.27,.41),(dw+vec2(2.3,0.))*vec2(.27,.41)));
 if(impact.w>0.)col*=1.-.81*dome*smoothstep(-1.54,-1.,impact.z)*(1.-smoothstep(-.73,-.17,impact.z));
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
 if(impact.w>0.&&h>-.96&&h<3.2){
  vec2 local=(transpose(basis)*vec3(dw.x,0.,dw.y)).xz;
  float broad=smoothstep(.1,.43,h)*(1.-smoothstep(.82,1.38,h));
  float wash=length(vec2(local.x-1.-h*2.,.78*(abs(local.y)-3.7)));
  surf+=broad*1.39*(1.-smoothstep(.46,2.72,wash+chop));
  float bow=distance(local,vec2(-2.7,0.));
  surf+=smoothstep(-.95,-.61,h)*(1.-smoothstep(.0,.41,h))*(1.-smoothstep(.22,1.9,bow));
  float track=abs(local.y+.5*sin(clock*3.2-local.x));
  float churned=smoothstep(.15,.52,h)*(1.-smoothstep(1.87,3.17,h));
  surf+=churned*smoothstep(.4,2.1,local.x)*(1.-smoothstep(4.,9.,local.x))*(1.-smoothstep(.08,.84,abs(track-.63+chop*.35)));
 
 }
 if(h>0.&&h<6.){
  float r=distance(w.xz,impact.xy);
  float arc=abs(r-1.1-h*2.65+chop*.9);
  surf+=smoothstep(.0,.26,h)*((1.-smoothstep(.18,1.65,arc))+(1.-smoothstep(1.,4.+2.*h,r))*.86)*(1.-smoothstep(1.1,6.,h));
 }
 // No anticipatory streaks. Only an actual low tail pass grazes the water.
 float graze=smoothstep(126.,128.,clock)*(1.-smoothstep(130.,132.,clock));
 surf+=graze*smoothstep(3.,6.,dw.x)*(1.-smoothstep(6.,14.,dw.x))*(1.-smoothstep(.1,1.3,abs(dw.y+chop-.4)));
 col=mix(col,vec3(.8,.96,.95),clamp(surf*(.25+smoothstep(.31,.67,lace+speck*.38-.18)),0.,.94));
`;

// World-space geometry has its own metre-scale projection and atmospheric falloff.
const stageVertex=`
varying vec3 tint,at;
attribute vec3 pigment;
attribute vec4 rig;
uniform vec3 anchor;
uniform float kind,capAge,rail,vessel;
uniform vec3 landing[3],eject;
uniform vec4 rudder;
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
  if(rig.x==2.)p.z+=rig.y*clamp((p.x+.81)*.42,0.,1.)*(.56*sin(6.*clock-p.x*2.)+.19*cos(9.*clock-p.x*3.));
  int actor=int(floor(abs(rig.w)/1.8));
  bool diver=(vessel==0.||vessel==2.)&&actor==0||vessel==10.;
  float hit=age-eject[actor];
  if(rig.x>=3.){
   float role=floor(abs(rig.w)/1.8),sg=sign(rig.w);
   float center=role<.5?-2.1:role<1.5?.42:2.05;
   float run=smoothstep(-.83,-.42,age)*(1.-smoothstep(.59,.99,age));
   float cycle=clamp((age+.77)/1.62,0.,1.)*12.56637;
   float stride=sin(cycle)*run;
   float duck=smoothstep(-.46,.26,age)*(1.-smoothstep(2.9,4.8,age));
   if(diver)duck=.7*smoothstep(-.43,-.1,hit)*(1.-smoothstep(.0,.23,hit));
   if(role==1.)duck=smoothstep(.76,1.23,age)*(1.-smoothstep(3.4,6.3,age));
   if(vessel==4.){
    // The lee stay parts. Everyone drops below the boom.
    duck=smoothstep(.12*role,.44+.12*role,age)*(1.-smoothstep(3.5,4.9,age));
    run=0.;stride=0.;
   }
   if(vessel==10.){
    duck=.61*smoothstep(-.47,-.02,hit)*(1.-smoothstep(.0,.3,hit));
    stride=0.;run=0.;
   }
   if(rig.x==4.||rig.x==7.){
    vec2 pivot=vec2(center+sg*.19,2.17);
    float dive=diver&&vessel==0.?smoothstep(.02,.42,hit):0.;
    float reach=smoothstep(-.22,.04,capAge)*exp(-max(.0,capAge)*2.56);
    float alarm=panic*(.83+.23*sin(7.*clock+sg*2.+center));
    float angle=role==1.?sg*(.16+stride*.96+duck*.71):sg*(.09+.47*alarm);
    if(role==0.)angle+=sg*(.68*duck+1.91*dive);
    if(role==2.)angle+=sg*(1.15*duck+1.41*reach);
    // Fold a forearm over the face, brace the other one against the rail.
    if(rig.x==7.){
     float bend=role==1.?(.94*run-.63*duck):sg*(.16+alarm*(role==0.?.49:.81)+.84*duck+.64*reach);
     p.xy=spin(bend)*(p.xy-rig.yz)+rig.yz;
    }
    p.xy=spin(angle)*(p.xy-pivot)+pivot;
   }
   // Keep planted boots under the hips. Bend knees forward instead
   // of splaying the two legs sideways when the sailor crouches.
   if(rig.x==6.){
    float boot=1.-smoothstep(1.08,1.71,position.y);
    float knee=max(0.,1.-abs(position.y-1.37)*3.1);
    p.z+=rail*duck*knee*.26;
    p.x+=duck*.09*knee;
    if(role==1.){
     p.x+=boot*sg*stride*.245;
     p.y+=boot*.205*max(.0,sg*cos(cycle))*run;
    }
   }
   p.y-=.47*duck*smoothstep(.99,1.72,p.y);
   p.x-=duck*.31*smoothstep(1.33,2.17,p.y);
   if(role==1.&&vessel!=4.&&vessel!=10.){
    p.x-=2.04*clamp((age+.77)/1.62,0.,1.);
    p.y+=run*.064*abs(stride)*smoothstep(1.04,1.73,p.y);
    p.x-=run*.19*smoothstep(1.12,2.41,p.y);
   }
   if(vessel==4.)p.x+=.58*duck*smoothstep(1.,1.7,position.y);
   if(diver){
    float kick=smoothstep(.0,.17,hit)*(1.-smoothstep(.37,.88,hit));
    p.y+=.19*kick*step(5.5,rig.x)*step(sg,0.);
    p.z+=.34*kick*sg*smoothstep(.0,.6,1.7-p.y);
    p.x+=.26*sg*sin(18.*hit)*kick*smoothstep(.0,.8,p.y-1.72);
   }
   if(vessel==8.&&role==0.){
    float stumble=smoothstep(.03,.7,age);
    p.xy=spin(-stumble*1.24)*(p.xy-vec2(-2.1,1.4))+vec2(-2.1,1.4);
    p.x+=stumble*.46;
   }
  }
  if(rig.x==5.&&capAge>0.){
   float h=capAge;
   vec3 center=vec3(rig.y,2.58,rig.z);
   p-=center;
   p.xy=spin(h*5.1)*p.xy;p.yz=spin(h*3.4)*p.yz;
   p+=center+vec3(h*2.16,3.71*h-2.88*h*h,-1.14*h);
   if(h>2.)p.y=-10.;
  }
  if(vessel==4.&&(rig.x==1.||rig.x==2.||rig.x<0.)){
   float broken=smoothstep(.78,2.15,age);
   // One whole spar with cloth still lashed to it falls over the lee side.
   float fold=broken*smoothstep(1.22,2.65,age);
   if(rig.x==1.){
    p.x=mix(p.x,-.82+(p.x+.82)*.48,fold);
    p.z=mix(p.z,.32*sin(8.*p.x+position.y),fold);
    tint*=1.-.62*broken;
   }
   p.yz=spin(-1.86*broken)*(p.yz-vec2(1.39,0.))+vec2(1.39,0.);
   p.y-=fold*.47;
  }
  if(vessel==10.)p*=vec3(1.34,1.16,1.26);
  if(diver&&rig.x>=3.&&hit>0.){
   float side=actor==1?-1.:rail;
   bool jump=vessel==0.;
   float h=clamp(hit/1.2,0.,1.);
   float startX=actor==0?-2.1:actor==1?.42:2.05;
   vec3 hip=vec3(startX,1.67,side*(actor==1?.68:.78));
   if(vessel==10.)hip*=vec3(1.34,1.16,1.26);
   vec3 limb=p-hip;
   float swim=smoothstep(1.44,2.16,hit);
   float rotation=jump?2.65*smoothstep(.09,.83,h):(-1.53-.25*float(actor))*smoothstep(.0,.88,h);
   limb.yz=spin(side*rotation*(1.-swim))*limb.yz;
   if(!jump)limb.xy=spin(sin(h*5.)*.72*(1.-swim))*limb.xy;
   hip.yz=spin(rudder.x)*hip.yz;
   hip.xy=spin(rudder.w)*hip.xy;
   hip.xz=spin(-rudder.y)*hip.xz;
   vec3 point=mix(hip+anchor,landing[actor],1.-pow(1.-h,1.45));
   point.y=mix(hip.y+anchor.y,landing[actor].y,h)+(jump?6.3:9.2)*h*(1.-h);
   point.y+=swim*(.56+.16*sin(4.*clock+float(actor)))-.34*smoothstep(1.17,1.44,hit);
   at=point+limb;
   gl_Position=projectionMatrix*viewMatrix*vec4(toRig(at),1.);
   return;
  }
  p.yz=spin(rudder.x)*p.yz;
  p.xy=spin(rudder.w)*p.xy;
  p.xz=spin(-rudder.y)*p.xz;
 }
 at=p+anchor;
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
  lit+=.075*rim+.037*(hash(gl_FragCoord.xy)-.5);
  lit*=.62+.38*smoothstep(-.15,.89,at.y);
 }else{
  lit+=vec3(.8,.91,.99)*(.38*rim+pow(max(0.,dot(reflect(-V,N),normalize(vec3(.34,.89,.28)))),16.)*.92);
 }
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
 gl_FragColor=vec4(lit,1.);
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
  return layer(g,stageVertex,stageFragment,0,false,{kind:{value:kind},anchor:{value:new T.Vector3()},scare:{value:0},capAge:{value:-1},rudder:{value:new T.Vector4()},damage:{value:0},rail:{value:1},vessel:{value:-1},landing:{value:Array.from({length:3},()=>new T.Vector3())},eject:{value:new T.Vector3()}});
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
  sheet(30,1,(u,v)=>[(u-.5)*9.24,sheer(u)-.11,s*v*beam(u)*.97],(i)=>shade('bb8050',i%2?.94:.84));
  for(let i=1;i<24;i++){
   const edge=u=>add(hull(u/24,1,s),[0,.26,0]);
   if(i%2===1)rod(hull(i/24,1,s),edge(i),.036,dark);
   rod(edge(i),edge(i+1),.038,rim);
  }
  bind(-1,0,0,0);
  for(const x of [-3.65,3.5])rod([x,1.32,s*.77],[-.83,7.53,0],.018,rope);
  bind();for(let j=0;j<8;j++)orb(hull(.21+j*.083,.79,s),.044,.044,.047,rim,5);
 }
 rod([-4.55,1.32,0],[-5.9,2.07,0],.099,pine,.058);
 bind(-1,0,0,0);
 rod([-5.88,2.06,0],[-.82,7.85,0],.021,rope);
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
  rod([3.23,1.,0],[3.23,6.47,0],.113,dark,.061);
  bind(1,.09,0,0);
  sheet(14,18,(u,v)=>[3.23+u*(1.-v)*2.63,2.33+v*3.87,.47*sin(u*PI)*(1.-v)],(i,j)=>j<2||i==0?'eeb558':'212132');
  bind();
  for(let x of [-3.76,-2.92,-2.06,1.2,2.06,2.92,3.76]){
   for(let s of [-1,1]){
    const a=[x,1.28,beam(.5+x/9.4)*s];
    rod(a,add(a,[0,.1,.58*s]),.128,'24232a',.094);
    orb(add(a,[0,.1,.49*s]),.11,.11,.1,rim);
   }
  }
 }
 // Coiled cargo, stave hoops, stern lamp.
 for(const x of [3.22,-2.83]){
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
   rod(point(.17*s,0),point(.13*s,.34),.085,'293140',.099);rod(point(.13*s,.34),point(.108*s,.7),.099,'293140',.126);orb(point(.17*s,0,.054),.11,.071,.17,dark);
  }
  bind(3,0,side,phase);
  rod(point(0,.59),point(0,1.18),.187,shirt,.236,10);
  rod(point(0,.59),point(0,.7),.209,dark);orb(point(0,1.14),.242,.112,.209,shirt);
  orb(point(0,1.39),.162,.214,.17,skin);orb(point(0,1.496,-.034),.166,.126,.165,dark);
  if(index===0&&j===2)bind(5,x,z,phase);
  orb(point(0,1.54),.192,.132,.19,j===1?dark:stripe);
  orb(point(0,1.49),.214,.041,.232,j===1?dark:rim);bind(3,0,0,phase);orb(point(0,1.37,.158),.048,.052,.052,skin);
  for(const s of [-1,1]){
   orb(point(.07*s,1.414,.148),.025,.032,.022,'301b1c',6);
   const shoulder=point(.19*s,1.13),elbow=point(.35*s,.88),hand=point(.46*s,.65,.155);
   bind(4,shoulder[0],shoulder[1],s*phase);
   rod(shoulder,elbow,.112,shirt,.083);orb(shoulder,.106,.11,.105,shirt,7);
   bind(7,elbow[0],elbow[1],s*phase);
   rod(elbow,hand,.076,skin,.055);orb(hand,.081,.09,.079,skin,7);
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
   float tilt=-1.21*turnSide*dodge;
   p.yz=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*p.yz;
   drift.y+=race*pow(abs(shoal.x-.5)*2.,2.)*6.*smoothstep(113.,116.,clock);
   p*=(.48+shoal.x*.27+race*.5)*smoothstep(6.,16.,distance(eye(),anchor+drift));
  }else{
   drift.y+=.72*sin(id+clock*2.);
   drift.z+=1.36*sin(clock*1.45+shoal.y*5.);
   vec3 delta=anchor+drift-origin;
   float parting=1.-smoothstep(.0,8.,length(delta+vec3(3.,0.,0.)));
   drift.zy+=normalize(shoal.zy-.5)*parting*4.;
   float leap=mod(clock*1.06+id,2.91)-.77;
   float pitch=.33*cos(clock*2.+id);
   if(scare>0.){
    drift.y=2.9*max(-.7,1.-leap*leap*2.5)+shoal.y*.93;
    pitch=-leap*1.91*(1.-smoothstep(.6,1.24,abs(leap)));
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
 return finish(2);
}
// The spray and the sheets use the same wing surface as the rig,
 // sampled at the time each parcel of water left the trailing edge.
function wetWing(phase){
 return 'float '+phase+';\n'+anim.slice(0,anim.indexOf('void main()')).replace('float phase=beat+','float phase='+phase+'+');
}
function spray(){
 const wing=wetWing('previousBeat');
 layer(motes(12400),wing+`
 varying float alpha,type;
 void main(){
  float id=position.x*3131.,a=position.y*6.283185;
  float t=impact.z-position.z*.64+(impact.w>0.?.11:.24);
  float shot=clock-impact.z;
  float burst=impact.w>0.?(shot>90.?1.16:shot>70.?.88:1.06):1.31;
  float size=.008+.049*pow(fract(id),4.);
  float power=(.36+.42*fract(id*3.7)+.32*pow(abs(sin(a*5.+position.z)),6.))*burst;
  float h=max(t,0.);
  float r=.55+position.z*1.37+(1.22+power*3.4)*h;
  vec3 p=vec3(impact.x,0.,impact.y)+vec3(r*cos(a)-h*2.9,h*(power*13.-5.9*h),r*sin(a));
  alpha=smoothstep(-.12,.03,t)*(1.-smoothstep(1.,2.5,t))*smoothstep(-.32,.25,p.y);
  type=0.;
  if(impact.w>0.&&id>950.&&id<2140.){
   // Pin the spray to the swept wing, then let the crest lag aft.
   float dt=impact.z-.19-position.z*.24;
   float side=position.x>.39?1.:-1.;
   float span=fract(71.*position.y);
   previousBeat=beat-1.86*max(0.,dt);
   vec3 v=flap(vec3(494.+span*212.,-169.-span*417.,0.),side);
   vec3 N=vec3(0.);
   p=origin+basis*fly(v,N,0.)*.01;
   p.x+=dt*3.4+sin(a)*.35;
   p.z+=side*dt*(4.3+fract(id*5.2)*3.2);
   p.y=dt*(5.7+5.*power-7.85*dt);
   alpha=smoothstep(.0,.1,dt)*(1.-smoothstep(.38,1.11,dt));
   size*=1.16;
  }
  if(id>2140.){
   float age=fract(clock*1.31+position.z);
   float side=position.y>.5?1.:-1.;
   float span=fract(position.y*2.);
   float fall=age*.61;
   previousBeat=mix(beat,releaseBeat,fall/.51);
   vec3 v=flap(vec3(562.+span*253.,-116.-span*464.,.0),side);
   vec3 N=vec3(0.);
   vec3 q=fly(v,N,0.)*.01;
   if(id>2730.)q=vec3(2.6+span,-2.4-.93*span,sin(clock*1.21-span*2.4)*.86);
   p=origin+basis*q+vec3(fall*3.8,-5.1*fall*fall-3.9*fall,side*fall);
   p+=vec3(sin(id*32.),cos(id*33.),sin(id*12.))*(.018+.26*age);
   alpha=smoothstep(-.25,.11,impact.z-fall)*(1.-smoothstep(1.55,4.72,impact.z))*(1.-age)*.83;
   if(impact.w<0.)alpha=0.;
   float graze=smoothstep(126.,128.,clock)*(1.-smoothstep(130.,132.,clock));
   if(graze>0.){
    p=origin+vec3(3.2+age*6.,-origin.y+.24+sin(age*3.14)*span,side*age*1.1);
    alpha=sin(3.14*age)*graze*.46;
   }
   size*=.93;
  }
  // The bow wave is emitted on the neck, not a timer in front of the face.
  if(impact.w>0.&&id<950.){
   vec3 N=vec3(0.);
   float joint=position.z;
   vec3 neck=origin+basis*fly(mix(vec3(164.,409.,0.),vec3(339.,518.,0.),joint),N,1.-smoothstep(.44,1.,joint))*.01;
   float lift=neck.y;
   float dt=clamp(lift/5.,0.,.61);
   p=neck+vec3(cos(a)*(.46+dt*1.5)+2.8*dt,-lift+dt*(5.+3.*fract(id)-7.5*dt),sin(a)*(.46+dt*2.));
   alpha=smoothstep(-.23,.21,lift)*(1.-smoothstep(.52,2.9,lift))*(1.-smoothstep(.34,.93,impact.z));
  }
  float escape=clock-81.16;
  if(escape>-.1&&escape<1.2&&id<322.){
   float dt=escape-position.z*.16;
   p=vec3(origin.x-9.6+8.*escape,0.,origin.z-2.)+vec3(cos(a),0.,sin(a))*(.21+1.27*dt);
   p.y=dt*(3.79+1.84*fract(id)-5.8*dt);
   alpha=smoothstep(.0,.06,dt)*(1.-smoothstep(.45,1.,dt));
  }
  if(eye().y<0.){
   float age=fract(position.z+clock*.43);
   type=1.;
   vec3 stern=origin+basis*vec3(1.5,-.94,0.);
   p=stern+vec3(age*15.,age*age*4.52,sin(a)*(1.1+2.*age))+vec3(sin(id),sin(a*31.),cos(id))*(.46+age);
   size*=1.32;alpha=sin(3.14159*age)*.52;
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
  float leap=mod(clock*1.06+id,2.91)-.77;
  float age=leap-(leap<.18?-.56:.56)-position.x*.12;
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
 for(const [i,cue] of attacks.entries()){
  const [at,k,hit]=cue,age=t-at-.46,o=fires[i];
  o.visible=age>0&&age<(hit?17:4.4)&&!submerged(t);
  if(!o.visible)continue;
  const where=strikePoint(cue,t);
  if(k===10)where.y=max(where.y,.65);
  place(o,where);
  o.material.uniforms.effect.value.set(age,hit,k===4?-1:k===10?-2:hit?0:2.1);
 }
 for(const [i,o] of flotilla.entries()){
  const p=shipAt(i,t),d=origin.distanceTo(p);
  o.visible=d<245&&!submerged(t);place(o,p);
  const {yaw,heel,age,damage}=helm(i,t);
  const uniforms=o.material.uniforms;
  uniforms.capAge.value=i===0?t-7.17:-1;
  uniforms.rail.value=i===8?-1:1;
  uniforms.rudder.value.set(heel,yaw,age,.032*sin(1.56*t+i));
  uniforms.damage.value=damage;
  uniforms.vessel.value=i;
  // The flagship's bow lookout jumps first. The port and aft hands
  // are pitched out in different directions by the magazine blast.
  const jumps=i===10?[.34,1.23,1.38]:[0,0,0];
  uniforms.eject.value.fromArray(jumps);
  for(let j=0;j<3;j++){
   const rescue=rescues[i][j],jump=i===10||((i===0||i===2)&&j===0);
   const h=age-jumps[j];
   rescue.visible=o.visible&&jump&&h>.8&&h<2.68;
   if(!jump)continue;
   const landing=uniforms.landing.value[j].copy(shipAt(i,alarm[i]+jumps[j]));
   landing.x+=[-2.8,.45,3.1][j]-fleet[i][2]*1.1;
   landing.z+=(j===1?-1:1)*(i===10?7.45:4.3);
   landing.y=swellHeight(landing.x,landing.z,t)*.83-.79;
   if(rescue.visible){
    place(rescue,landing.clone().add(new T.Vector3(0,.81,0)));
    rescue.material.uniforms.age.value=h-1.03;
   }
  }
  const past=x=>shipAt(i,t-x/fleet[i][2]).z-p.z;
  U.wakeLine.value[i].set(past(6),past(14),past(28),100);
  const way=i===4?1.-smooth(1,4.8,age):i===10?1.-smooth(1.,5.,age):1.;
  U.boats.value[i].set(p.x,p.z,way,i===10?1.-smooth(2.,9.,age):.44+.56*way);
 }
 const sites=[[1,-51],[16,59],[22,-64],[42,63],[55,-50],[69,64],[79,-53],[104,64],[115,-56],[125,52],[139,-58],[150,64]];
 const nearest=sites.map(([at,z],i)=>{
  const p=route(at);p.y=0;p.z=z;
  return {p,i,d:origin.distanceTo(p)};
 }).sort((a,b)=>a.d-b.d);
 for(const o of rocks)o.visible=false;
 for(const {p,d,i} of nearest.slice(0,6)){
  if(d>255||submerged(t))continue;
  p.y-=36*smooth(158,255,d);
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
    // A low flock races the dragon, then peels up into its first roll.
    p.copy(origin);
    p.x-=7.54-2.45*dt;
    p.y+=.47*dt+5.*smooth(2.,4.2,dt);
    p.z+=1.7*dt;
   }
  }
  if(!bird)p.y=i===0?-1.08-4*smooth(3.3,5,abs(dt)):p.y+1.6*sin(dt*1.35);
  o.material.uniforms.scare.value=i===0?1:0;place(o,p);
 }
}

// Side curtains follow a fan of ballistic paths instead of scaling a
// circular mesh. Width, height and launch time vary along the impact line.
function crown(){
 const wing=wetWing('drained');
 const fragment=`
 varying vec2 pattern;
 varying vec3 foam;
 void main(){
  vec2 p=pattern;
  float mask=fb(p+vec2(0.,clock*-2.8));
  float holes=fb(p*vec2(2.8,6.2)+mask*3.+clock*.4);
  float edge=foam.x;
  float film=smoothstep(.23,.73,mask+.56*holes-.48*edge);
  float alpha=foam.y*film*(1.-smoothstep(.44,1.,edge));
  vec3 col=mix(vec3(.034,.26,.35),vec3(.72,.91,.94),smoothstep(.34,1.,mask+.54*holes+foam.z));
  gl_FragColor=vec4(col,alpha);
 }`;
 for(const side of [-1,1])for(let i=0;i<3;i++){
  layer(new T.PlaneGeometry(1,1,168,33),`
   varying vec2 pattern;varying vec3 foam;
   uniform float side,shell;
   void main(){
    float u=uv.x,v=uv.y;
    bool exitSea=impact.w>0.;
    float seed=side*31.+shell*72.+floor(clock-impact.z);
    float front=fb(vec2(5.*u,seed));
    float spray=n(vec2(39.*u,seed));
    float delay=exitSea?.12+.08*u:-.19+.35*u;
    float t=impact.z-delay-shell*.095-.09*front;
    if(exitSea)t*=1.19+.64*exp(-3.*max(t,0.));
    if(t<0.||t>2.6||eye().y<0.){gl_Position=vec4(2.);return;}
    float breadth=sin(u*pi);
    float speed=(exitSea?11.22:13.82)*(.57+.58*front+.18*spray)*(.56+.46*breadth)*(1.-.11*shell);
    float height=max(0.,t*(speed-5.93*t));
    float radius=(exitSea?1.75:.49)+t*(1.46+1.87*front)+t*v*(exitSea?6.27:3.36);
    float x=mix(-2.95,exitSea?2.43:4.68,u);
    x+=exitSea?-.72*t:(.52+u)*t;
    x+=.42*sin(12.*u+3.7*v+seed)+shell*.52;
    float z=side*(radius+.64*sin(9.*u+seed)+.78*shell+.54*front);
    float y=mix(-.96,height,v)+.32*sin(13.*u+t*7.+v*5.)+.25*spray;
    vec3 p=vec3(impact.x+x,y,impact.y+z);
    pattern=vec2(u*15.+seed,v*3.+u*4.-t);
    foam=vec3(v,.64*smoothstep(.05,.88,height)*smoothstep(.0,.48,breadth)*(1.-smoothstep(.62,1.18,t)),.06);
    gl_Position=projectionMatrix*viewMatrix*vec4(toRig(p),1.);
   }`,fragment,1,true,{side:{value:side},shell:{value:i}});
 }
 // Films of water tear into strands along the trailing digits, below
 // the keel and along the length of the tail. Gravity separates them.
 for(let band=0;band<4;band++){
  layer(new T.PlaneGeometry(1,1,144,23),wing+`
   uniform float band;
   varying vec2 pattern;varying vec3 foam;
   void main(){
    float t=impact.z;
    if(impact.w<0.||t<-.69||t>4.54||eye().y<0.){gl_Position=vec4(2.);return;}
    float u=uv.x,v=uv.y,side=band<.5?1.:-1.;
    vec3 N=vec3(0.),p;
    float stream=n(vec2(14.*u+band*19.,clock*1.36));
    bool web=band<1.5;
    if(web){
     vec3 site=vec3(651.+u*118.,-136.-u*426.,0.);
     drained=beat;
     vec3 q=flap(site,side);
     p=origin+basis*fly(q,N,0.)*.01;
     drained=mix(beat,releaseBeat,v*.82);
     vec3 shed=origin+basis*fly(flap(site,side),N,0.)*.01;
     p.xz=mix(p.xz,shed.xz,.68);
     p.y=mix(p.y,min(p.y+.41*v,shed.y),.43);
    }else if(band<2.5){
     p=origin+basis*vec3(mix(-1.91,1.34,u),-1.42+.26*cos(u*6.28),.07);
    }else{
     p=origin+basis*vec3(mix(1.26,4.85,u),-1.31-u*1.4,.53*u*sin(1.21*clock-2.*u));
    }
    float wet=(1.-smoothstep(1.79,4.33,t))*smoothstep(-.57,.42,t);
    float lengthV=(.62+stream*2.66)*wet;
    float strength=smoothstep(-.14,.28,p.y)*wet;
    p.y-=lengthV*v;
    p.x+=v*(.28+.46*t)+.073*sin(13.*v+u*29.+clock*10.);
    p.z+=side*v*(.21+.19*stream);
    pattern=vec2(39.*u+band*25.,v*.91);
    foam=vec3(v,.59*strength*smoothstep(.09,.62,stream)*smoothstep(.0,.23,sin(pi*u)),.22);
    gl_Position=projectionMatrix*viewMatrix*vec4(toRig(p),1.);
   }`,fragment,2,true,{band:{value:band}});
 }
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
   float k=1.-smoothstep(.72+position.x*.37,2.38+.8*position.y,t);
   float size=mix(.014+.074*fract(id*3.),.47+.46*position.z,fluff);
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
  if(abs(dt)>3.26||(clock>=35.04&&clock<60.)){gl_Position=vec4(2.,2.,2.,1.);return;}
  float caught=hunt.w;
  float miss=(1.-caught)*smoothstep(-.49,.15,dt);
  float swallow=smoothstep(.94,1.49,dt)*caught;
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
  if(abs(clock-79.58)<3.26)lead.y-=min(23.,5.7*dt*dt);
  lead.x-=flyby*max(0.,dt)*1.56;
  // Hold the same screen direction and quarry across the first pursuit.
  if(clock>29.6&&clock<33.61){
   float run=clock-29.6;
   vec3 cruising=vec3(-3.4-.61*sin(run*2.),1.14+.71*cos(run*2.37),-.48+.31*sin(run*3.));
   lead=mix(lead,cruising,smoothstep(29.6,30.69,clock)*(1.-smoothstep(32.42,33.61,clock)));
  }
  vec3 rigPos=mouth+lead+p;
  if(caught>.5){
   // The fish keeps swimming away. The jaws overtake its tail.
   float take=smoothstep(-.48,.02,dt);
   float x=130.+position.x*109.+swallow*176.;
   float free=1.-smoothstep(94.,142.,x);
   float mid=424.+(.43*gape())*max(0.,251.-x)-.17*max(0.,x-136.);
   float y=mid-position.y*79.+free*(10.+14.*wag);
   vec3 meal=fly(vec3(x,y,position.z*88.+free*18.*sin(20.*clock+position.x*4.)),N,1.)*.01;
   // Keep escaping straight ahead. The body sprint closes the gap,
   // with the final half metre taken up by the neck rather than a U-turn.
   float separation=4.61*(1.-smoothstep(-.62,-.01,dt));
   vec3 runner=vec3(-4.02-separation,.42+.16*sin(dt*7.),.27);
   vec3 pursuit=mix(mouth+lead,runner,smoothstep(-2.66,-1.36,dt));
   rigPos=mix(pursuit+p,meal,take);
   if(dt>1.49){gl_Position=vec4(2.,2.,2.,1.);return;}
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
    alpha*=mix(1.-smoothstep(.82,2.71,now),1.-smoothstep(1.6,6.21,now),smoke);
    p.y=mix(anchor.y,.33,smoothstep(.79,2.12,now))+(p.y-anchor.y)*.51;
    p.z-=smoothstep(.72,2.18,now)*2.36;
   }
   if(effect.z== -2.){
    p.x-=1.37*min(1.,now);
    p.xz+=r*min(2.,now);
    alpha*=1.-smoothstep(5.,10.,now);
   }
  }else{
   vec3 trail=vec3(t*effect.z*1.45,0.,0.);
   float h=t*(4.+seed*4.)-4.8*t*t;
   p+=trail+vec3(r.x*(1.+1.41*t),h*(.54+.32*t),r.y*(1.+t));
   size*=1.08+1.4*t;
   c=mix(vec3(.97,.88,.67),vec3(.57,.78,.85),seed);
   alpha*=.043*(1.-smoothstep(1.9,2.87,now));
   if(seed<.32){size=.047+seed*.15;p.y-=3.*t*t;alpha*=3.5;}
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
  float h=u*(2.65+position.x*5.59-6.94*u);
  float a=position.y*6.283185,r=.11+u*(1.4+2.3*position.z)+.39*position.x*position.z;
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
  float t=clock-151.44-.37*position.x;
  if(t<0.||t>4.){gl_Position=vec4(2.);return;}
  float a=position.y*6.28318;
  vec3 dir=vec3(cos(a),position.z*1.63,sin(a));
  float seed=fract(position.z*113.);
  vec3 p=boats[10].xzy+vec3(0.,2.7,0.);
  float size=.14;
  if(position.x<.39){
   float r=(1.-exp(-t*4.18))*(1.42+seed*3.5)*(.81+.34*sin(a*6.+position.z*3.1));
   p+=r*dir+vec3(t*1.71,t*2.9,0.);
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
