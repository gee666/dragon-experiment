'use strict';
const oceanFrame=`
uniform mat3 basis;
uniform vec3 origin;
uniform vec4 action,impact,boats[11];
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
 for(int i=0;i<11;i++){
  vec2 uv=w.xz-boats[i].xy;
  if(dot(uv,uv)>1700.)continue;
  col*=1.-.64*exp(-dot(uv*vec2(.17,.51),uv*vec2(.17,.51)));
  float wake=abs(uv.y)-1.17-max(uv.x,0.)*.196;
  float Vee=abs(wake+chop*.64-.26);
  float bow=abs(length((uv+vec2(1.,0.))*vec2(.41,1.))-1.5);
  surf+=max((1.-smoothstep(.08,.95,bow)),(1.-smoothstep(.17,1.2+.041*uv.x,Vee))*smoothstep(-4.,1.,uv.x)*(1.-smoothstep(3.,32.,uv.x)));
 }
 float h=impact.z;
 if(h>0.&&h<6.){
  float r=distance(w.xz,impact.xy);
  float arc=abs(r-1.1-h*2.65+chop*.9);
  surf+=((1.-smoothstep(.18,1.65,arc))+(1.-smoothstep(1.,4.+2.*h,r))*.86)*(1.-smoothstep(1.1,6.,h));
 }
 float drag=abs(abs(dw.y)-1.15-max(0.,dw.x)*.26);
 surf+=smoothstep(5.1,3.15,origin.y)*smoothstep(-2.,2.,origin.y)*smoothstep(-2.,2.,dw.x)*(1.-smoothstep(1.,16.,dw.x))*(1.-smoothstep(.05,1.26,drag));
 col=mix(col,vec3(.8,.96,.95),clamp(surf*(.25+smoothstep(.31,.67,lace+speck*.38-.18)),0.,.94));
`;

// World-space geometry has its own metre-scale projection and atmospheric falloff.
const stageVertex=`
varying vec3 tint,at;
attribute vec3 pigment;
attribute vec4 rig;
uniform vec3 anchor;
uniform float kind,scare,capAge;
mat2 spin(float x){return mat2(cos(x),sin(x),-sin(x),cos(x));}
void main(){
 vec3 p=position;tint=pigment;
 if(kind==1.){
  float nervous=scare*(.72+.28*sin(clock*10.+abs(rig.w)));
  if(rig.x==1.)p.z+=sin(3.*clock+p.y*.9+p.x*1.3)*rig.y;
  if(rig.x==2.)p.z+=rig.y*clamp((p.x+.81)*.42,0.,1.)*(.56*sin(6.*clock-p.x*2.)+.19*cos(9.*clock-p.x*3.));
  if(rig.x>=3.){
   if(rig.x==4.){
    vec2 pivot=rig.yz;
    p.xy=spin(sign(rig.w)*(.06+.19*sin(clock*2.+abs(rig.w))+scare*(1.94+.48*sin(10.*clock+abs(rig.w)))))*(p.xy-pivot)+pivot;
   }
   float duck=scare*max(0.,sin(4.3*clock+abs(rig.w)));
   p.y-=.48*duck*smoothstep(.98,1.84,p.y);
   p.x+=.135*scare*sin(clock*10.+abs(rig.w))*smoothstep(1.,2.4,p.y);
   p.y+=.13*nervous*smoothstep(1.,2.4,p.y);
  }
  if(rig.x==5.&&capAge>0.){
   float h=capAge;
   vec3 center=vec3(rig.y,2.58,rig.z);
   p-=center;
   p.xy=spin(h*5.1)*p.xy;p.yz=spin(h*3.4)*p.yz;
   p+=center+vec3(h*2.43,4.63*h-3.2*h*h,-1.23*h);
   if(h>2.)p.y=-10.;
  }
  p.yz=spin(.072*sin(2.*clock+anchor.z)+.13*scare*sin(4.3*clock)) *p.yz;
  p.xy=spin(.041*sin(1.56*clock+anchor.z))*p.xy;
 }
 at=p+anchor;
 gl_Position=projectionMatrix*viewMatrix*vec4(toRig(at),1.);
}`;
const stageFragment=`
varying vec3 tint,at;
uniform float kind;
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
  return layer(g,stageVertex,stageFragment,0,false,{kind:{value:kind},anchor:{value:new T.Vector3()},scare:{value:0},capAge:{value:-1}});
 }
 return {tri,quad,sheet,orb,rod,finish,bind(...args){id=args.length?args:[0,0,0,0]}};
}
function cutter(index){
 const {quad,rod,sheet,orb,finish,bind}=boatyard();
 const [,off,,style]=fleet[index],side=-Math.sign(off);
 const stripe=['bb3023','167685','df7427'][style],dark='3b2220',rim='e4ad58',rope='866044',pine='90502c',canvas='fff0bf';
 const beam=u=>1.57*pow(max(0,sin(PI*u)),.59)*(.8+.33*u);
 const sheer=u=>1.06+.59*pow(abs(2*u-1),3);
 function hull(u,v,s){return [(u-.5)*(8.1+1.36*v),mix(-.84,sheer(u),v),s*beam(u)*(.11+.89*pow(v,.46))]}
 for(const s of [-1,1]){
  sheet(36,14,(u,v)=>hull(u,v,s),(i,j)=>j===13?rim:j===12||j===9?stripe:j===10||j===11?'153844':shade(pine,.58+.39*rand()));
  sheet(30,1,(u,v)=>[(u-.5)*9.24,sheer(u)-.11,s*v*beam(u)*.97],(i)=>shade('bb8050',i%2?.94:.84));
  for(let i=1;i<24;i++){
   const edge=u=>add(hull(u/24,1,s),[0,.26,0]);
   if(i%2===1)rod(hull(i/24,1,s),edge(i),.036,dark);
   rod(edge(i),edge(i+1),.038,rim);
  }
  for(const x of [-3.65,3.5])rod([x,1.32,s*.77],[-.83,7.53,0],.018,rope);
  for(let j=0;j<8;j++)orb(hull(.21+j*.083,.79,s),.044,.044,.047,rim,5);
 }
 rod([-4.55,1.32,0],[-5.9,2.07,0],.099,pine,.058);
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
 // Coiled cargo, stave hoops, stern lamp.
 for(const x of [3.22,-2.83]){
  rod([x,1,0],[x,1.73,0],.36,pine,.36,12);orb([x,1.73,0],.36,.04,.36,'b48750');
  for(let y of [1.22,1.58])rod([x,y,0],[x,y+.058,0],.375,dark,.375,12);
 }
 rod([-4.39,1.28,0],[-4.39,2.31,0],.049,dark);orb([-4.39,2.39,0],.115,.175,.115,'ffcf29');
 rod([-4.39,2.51,0],[-4.39,2.63,0],.17,dark,.026);
 for(const [j,x] of [-2.1,.42,2.05].entries()){
  const y=1.04,z=(j===1?-.68:.78)*side,shirt=[canvas,stripe,'518990'][j],skin=['e8ab73','b97550','edb27a'][j],phase=j*1.8+.58;
  const point=(a,b,c=0)=>[x+a,y+b,z+c*side];
  bind(3,0,0,phase);
  for(const s of [-1,1]){
   rod(point(.17*s,0),point(.108*s,.7),.085,'293140',.126);orb(point(.17*s,0,.054),.11,.071,.17,dark);
  }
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
   rod(elbow,hand,.076,skin,.055);orb(hand,.081,.09,.079,skin,7);
  }bind();
 }
 return finish(1);
}

// A school has a shared course but individual steering and tail beats.
// Fish shear away from the snout and rejoin behind the tail.
function shoal(bird=false){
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
 g.attributes={...base.geometry.attributes};g.instanceCount=bird?16:92;
 g.setAttribute('shoal',new T.InstancedBufferAttribute(motes(g.instanceCount).attributes.position.array,3));
 base.geometry=g;
 base.material.vertexShader=glBase.replace('gl_FragCoord.xy','position.xy')+`
 varying vec3 tint,at;
 attribute vec3 pigment,shoal;
 uniform vec3 anchor;
 uniform float kind,scare;
 void main(){
  tint=pigment;
  vec3 p=position;
  float id=shoal.x*413.;
  float phase=id+clock*(6.+shoal.z*4.);
  vec3 drift=(shoal-.5)*vec3(18.,5.,10.);
  if(kind==3.){
   p.y+=abs(p.z)*(.32*sin(phase*.61-abs(p.z))+.17);
   drift*=vec3(1.67,1.,2.);
   drift.y+=1.6*sin(clock*.94+id);
   vec3 delta=anchor+drift-origin;
   float flee=1.-smoothstep(2.,11.,length(delta));
   drift.y+=flee*(1.+shoal.z*3.);
   drift.z+=flee*sign(delta.z)*4.;
   p.yz=mat2(cos(flee),-sin(flee),sin(flee),cos(flee))*p.yz;
   p*=.63+shoal.x*.47;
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
function spray(){
 layer(motes(10100),`
 varying float alpha,type;
 void main(){
  float id=position.x*3131.,a=position.y*6.283185;
  float t=impact.z-position.z*.82+.32;
  float burst=impact.w>0.?1.:.71;
  float size=.008+.049*pow(fract(id),4.);
  float power=(.36+.42*fract(id*3.7)+.32*pow(abs(sin(a*5.+position.z)),6.))*burst;
  float h=max(t,0.);
  float r=.55+position.z*1.37+(1.22+power*3.4)*h;
  vec3 p=vec3(impact.x,0.,impact.y)+vec3(r*cos(a)-h*2.9,h*(power*13.-5.9*h),r*sin(a));
  alpha=smoothstep(-.12,.03,t)*(1.-smoothstep(1.,2.5,t))*smoothstep(-.32,.25,p.y);
  type=0.;
  if(id>1790.){
   // Water dragged up in filaments, and small bow waves where the claws skim.
   float age=fract(clock*.99+position.z);
   p=origin+vec3(9.*age-1.,-2.53-4.*age*age,sin(a)*1.34+cos(a)*age*2.);
   alpha=smoothstep(4.97,3.2,origin.y)*smoothstep(0.,2.85,origin.y);
   if(impact.w>0.&&impact.z<3.1){
    p.y+=(2.1+sin(a)*2.)-4.*age;
    alpha=1.-smoothstep(.85,3.1,impact.z);
   }else{
    p.y=.24+sin(age*3.14)*(1.+cos(91.*a))*.65;
    p.z+=sign(p.z)*age*2.;
   }
   size*=.54;alpha*=sin(3.14159*age);
  }
  if(eye().y<0.){
   float age=fract(position.z+clock*.43);
   type=1.;
   p=origin+vec3(age*15.-2.,age*age*5.-1.,sin(a)*(1.+2.*age))+vec3(sin(id),sin(a*31.),cos(id))*(.56+age);
   size*=1.47;alpha=sin(3.14159*age)*.72;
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
const flotilla=[],rocks=[],schools=[];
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
 fishFans(schools[0]);spray();crown();
}
function place(o,p){o.material.uniforms.anchor.value.copy(p)}
function updateWorld(t,origin){
 for(const [i,o] of flotilla.entries()){
  const p=shipAt(i,t),d=origin.distanceTo(p);
  o.visible=d<245&&origin.y>-4;place(o,p);
  o.material.uniforms.scare.value=smooth(23,11,d);
  o.material.uniforms.capAge.value=t-7.17;
  U.boats.value[i].set(p.x,p.z,0,0);
 }
 const sites=[[1,-51],[16,59],[22,-64],[42,63],[55,-50],[69,64],[79,-53],[104,64],[115,-56],[125,52],[139,-58],[150,64]];
 const nearest=sites.map(([at,z],i)=>{
  const p=route(at);p.y=0;p.z=z;p.x+=Math.round((origin.x-p.x)/passage)*passage;
  return {p,i,d:origin.distanceTo(p)};
 }).sort((a,b)=>a.d-b.d);
 for(const o of rocks)o.visible=false;
 for(const {p,d,i} of nearest.slice(0,6)){
  if(d>255||origin.y< -3)continue;
  p.y-=36*smooth(158,255,d);
  const o=rocks[i%6];if(o.visible)continue;o.visible=true;place(o,p);
 }
 const diving=origin.y<0;
 for(let i=0;i<4;i++){
  const o=schools[i],bird=i===3;
  const times=bird?[3,18,54,72,110,133,148]:i===0?[21,76,129]:i===1?[29,89]:[34,96];
  const when=times.reduce((a,b)=>abs(a-t)<abs(b-t)?a:b),dt=t-when;
  o.visible=bird?!diving&&abs(dt)<10:i===0?abs(dt)<5:diving&&abs(dt)<13;
  if(!o.visible)continue;
  const p=route(when);p.x-=(bird?5.1:4.2)*dt+(bird?6:4.5);
  p.z+=sin(dt*1.18)*3+(bird?-6:0);
  if(bird){p.y+=smooth(3,8,abs(dt))*38; p.z+=45*Math.sign(dt)*smooth(4,9,abs(dt));}
  if(!bird)p.y=i===0?-1.08-4*smooth(3.3,5,abs(dt)):p.y+1.6*sin(dt*1.35);
  o.material.uniforms.scare.value=i===0?1:0;place(o,p);
 }
}

// Two ragged sheets peel back from the impact. The lip stretches into jets;
// noise in sheet space tears holes in the thinning upper edge.
function crown(){
 for(let i=0;i<2;i++){
  layer(new T.PlaneGeometry(1,1,240,38),`
  uniform float shell;
  varying vec3 mist;varying vec2 sheet;
  void main(){
   float t=impact.z+.18-shell*.21;
   if(t<0.||t>2.35||eye().y<0.){gl_Position=vec4(2.,2.,2.,1.);return;}
   float a=uv.x*6.283185+shell*1.9;
   vec2 radial=vec2(cos(a),sin(a));
   float lobes=fb(radial*6.+shell*4.);
   float jet=.45+.31*lobes+.35*pow(abs(sin(5.*a+lobes)),6.);
   float force=(impact.w>0.?1.:.75)*(1.-.26*shell);
   float h=max(0.,t*(10.7*jet*force-6.48*t));
   float v=uv.y;
   float r=.78+shell*.49+t*(2.4+lobes)+v*v*t*(1.+2.3*lobes)+.11*sin(a*23.+v*9.);
   vec2 xz=impact.xy+radial*r-vec2(t*2.85,0.);
   vec3 p=vec3(xz.x,mix(-.86,h,v),xz.y);
   sheet=vec2(uv.x*62.,uv.y*4.5);
   mist=vec3(v,smoothstep(.0,.69,h),t);
   gl_Position=projectionMatrix*viewMatrix*vec4(toRig(p),1.);
  }`,`
  varying vec3 mist;varying vec2 sheet;
  void main(){
   float v=mist.x;
   float film=fb(sheet+vec2(mist.z*.86,-mist.z*3.3));
   float bubbles=fb(sheet*vec2(4.,9.)+film*4.);
   float mass=film+.46*bubbles-.42*v-.16*mist.z;
   float alpha=mist.y*smoothstep(.04,.46,mass)*(1.-smoothstep(.81,1.,v));
   vec3 water=mix(vec3(.071,.36,.43),vec3(.78,.94,.96),smoothstep(.36,1.,film+bubbles*.59));
   gl_FragColor=vec4(water,alpha*.58);
  }`,1,true,{shell:{value:i}});
 }
}
