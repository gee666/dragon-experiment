import * as THREE from 'three';import {airU,airGLSL} from './world.js';
// Turbulent jet. Every sample along the flame knows when it left the mouth, so the front races out and the tail burns away.
function noise3D(){const n=48,d=new Uint8Array(n*n*n*2);const mk=(fr,seed)=>{const g=new Float32Array(fr**3);let s=seed;for(let i=0;i<g.length;i++){s=Math.imul(s^s>>>15,2246822519)+0x9E3779B9|0;g[i]=((s^s>>>14)>>>0)/4294967296}return(x,y,z)=>{const X=x*fr,Y=y*fr,Z=z*fr,i=X|0,j=Y|0,k=Z|0;let a=X-i,b=Y-j,c=Z-k;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);const G=(p,q,r)=>g[(p%fr)+fr*((q%fr)+fr*(r%fr))];const L=(p,q,t)=>p+(q-p)*t;return L(L(L(G(i,j,k),G(i+1,j,k),a),L(G(i,j+1,k),G(i+1,j+1,k),a),b),L(L(G(i,j,k+1),G(i+1,j,k+1),a),L(G(i,j+1,k+1),G(i+1,j+1,k+1),a),b),c)}};
  const A=[mk(6,3),mk(12,5),mk(24,7)],B=[mk(6,13),mk(12,15),mk(24,17)];for(let z=0,i=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){const p=[x/n,y/n,z/n];d[i++]=255*(A[0](...p)*.55+A[1](...p)*.29+A[2](...p)*.16);d[i++]=255*(B[0](...p)*.55+B[1](...p)*.29+B[2](...p)*.16)}
  const t=new THREE.Data3DTexture(d,n,n,n);t.format=THREE.RGFormat;t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;return t}
const VS='in vec3 position;out vec2 q;void main(){q=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
export class Fire{
  constructor(tier){this.t=0;this.on=-99;this.off=-98;this.active=false;this.burn=false;this.o=new THREE.Vector3();this.d=new THREE.Vector3(1,0,0);
    this.mat=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,depthTest:false,depthWrite:false,vertexShader:VS,uniforms:{tD:{value:null},tN:{value:noise3D()},iv:{value:new THREE.Matrix4()},ro:{value:new THREE.Vector3()},o0:{value:this.o},dir:{value:this.d},T:{value:new THREE.Vector4()},pw:{value:1}},
     fragmentShader:`precision highp float;precision highp sampler3D;in vec2 q;out vec4 o;uniform sampler2D tD;uniform sampler3D tN;uniform mat4 iv;uniform vec3 ro,o0,dir;uniform vec4 T;uniform float pw;
const float LM=6.2,V0=25.,SM=15.5;
float age(float s){return LM/V0*(exp(s/LM)-1.);}
float R(float s){return .10+.175*s+.10*smoothstep(3.,12.,s)*s*.35;}
vec3 ax(float s){return o0+dir*s+vec3(0,1,0)*(.0052*s*s)+vec3(0,-1,0)*.0;}
vec3 ramp(float t){ // hot core to dying red
 vec3 c=mix(vec3(.0),vec3(.55,.035,.003),smoothstep(.02,.22,t));c=mix(c,vec3(2.3,.42,.022),smoothstep(.18,.45,t));c=mix(c,vec3(4.8,1.65,.17),smoothstep(.42,.72,t));c=mix(c,vec3(8.5,5.0,1.5),smoothstep(.70,1.,t));return c;}
void main(){float z=texture(tD,q).r;vec4 h=iv*vec4(q*2.-1.,z*2.-1.,1.);vec3 wp=h.xyz/h.w;vec3 rd=wp-ro;float tm=length(rd);rd/=tm;
 // bound by a cone around the jet, solved as a capsule of growing radius
 vec3 c0=o0+dir*SM*.5+vec3(0,.5,0);vec3 oc=ro-c0;float al=dot(oc,dir),be=dot(rd,dir);vec3 op=oc-dir*al,rp=rd-dir*be;float RR=R(SM)*1.02;float A=dot(rp,rp)+1e-6,B=dot(op,rp),C=dot(op,op)-RR*RR;float D=B*B-A*C;if(D<0.){o=vec4(0,0,0,1);return;}D=sqrt(D);float t0=(-B-D)/A,t1=(-B+D)/A;float s0=(-SM*.52-al)/be,s1=(SM*.52-al)/be;t0=max(t0,min(s0,s1));t1=min(t1,max(s0,s1));t0=max(t0,.02);t1=min(t1,tm);if(t1<=t0){o=vec4(0,0,0,1);return;}
 const int N=110;float dt=.05;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+T.x*7.);float t=t0+.10*j;vec3 L=vec3(0);float tr=1.;
 for(int i=0;i<N;i++){if(t>t1||tr<.03)break;vec3 p=ro+rd*t;float s=dot(p-o0,dir);if(s<0.||s>SM){t+=max(.06,s<0.?-s*.8:(s-SM)*.8);continue;}vec3 a=ax(s);vec3 r=p-a;r-=dir*dot(r,dir);float rr=length(r),rad=R(s);if(rr>rad*1.25){t+=max(.02,(rr-rad*1.2)*.80);continue;}dt=max(.018,rad*.085);t+=dt;
  float ag=age(s),te=T.x-ag;float al2=smoothstep(T.y-.02,T.y+.10+.05*s,te)*(1.-smoothstep(T.z-.10-.05*s,T.z+.05,te));if(al2<=0.)continue;
  vec3 m=vec3(r/rad*.33);m=vec3(dot(m,vec3(0,1,0)),dot(m,cross(dir,vec3(0,1,0))),0.);float sc=.42/(1.+s*.05);
  vec3 u=vec3(m.xy,te*2.9);vec3 wv=texture(tN,u*vec3(.9,.9,.45)+vec3(0,-ag*.22,0)).rgr-.5;u+=wv*.20*(1.+s*.12);
  float n=texture(tN,u*vec3(1.5,1.5,.62)+vec3(.1,-ag*.5,.3)).r*.62+texture(tN,u*vec3(2.9,2.9,1.5)+vec3(0.,-ag*.9,.7)).g*.38+(texture(tN,u*vec3(6.5,6.5,3.6)+vec3(.4,-ag*1.4,.1)).r-.5)*.24;
  float ed=1.-rr/rad;float k=ed*1.15+(n-.5)*(1.9+1.5*smoothstep(0.,8.,s))+.02+.18*smoothstep(3.,.3,s)-.36*smoothstep(6.,SM,s);
  float den=smoothstep(.02,.42,k)*al2;if(den<=.001)continue;
  float cool=smoothstep(0.,1.45,ag);float hot=smoothstep(.30,.72,n);float tp=clamp(k*.42+hot*.50*(1.1-.6*cool)+.12-.30*cool+.35*smoothstep(1.6,.0,s),0.,1.);tp*=smoothstep(.0,.45,al2)*.35+.65;
  float dns=den*(5.2/(1.+s*.42));vec3 em=ramp(tp)*dns*pw;em*=1.+.9*smoothstep(3.,.2,s);
  float soot=den*smoothstep(.40,.08,tp)*(.5+cool)*1.5;float ex=dns*.60+soot;float at=exp(-ex*dt);L+=tr*(em+vec3(.020,.017,.016)*soot)*(1.-at)/max(ex,1e-3);tr*=at;}
 o=vec4(L,tr);}`});
    this.light=new THREE.PointLight(0xff8c3c,0,26,1.7);this.light2=new THREE.PointLight(0xff8a3a,0,34,1.6);this.level=0;
    // smoke
    const N=this.N=tier.smoke;this.P=[];for(let i=0;i<N;i++)this.P.push({a:9,l:1,p:new THREE.Vector3(0,-999,0),v:new THREE.Vector3(),s:1,g:1,o:0,h:0,r:0});this.next=0;
    const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);this.iA=new THREE.InstancedBufferAttribute(new Float32Array(N*4),4);this.iB=new THREE.InstancedBufferAttribute(new Float32Array(N*4),4);this.iA.setUsage(THREE.DynamicDrawUsage);this.iB.setUsage(THREE.DynamicDrawUsage);g.setAttribute('iA',this.iA);g.setAttribute('iB',this.iB);g.instanceCount=N;
    this.smoke=new THREE.Mesh(g,new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,transparent:true,depthWrite:false,uniforms:{...airU,tN:this.mat.uniforms.tN,uF:{value:new THREE.Vector4()}},vertexShader:'in vec4 iA,iB;out vec2 u;out vec4 b;out vec3 wp;void main(){u=position.xy;b=iB;float c=cos(iB.z),s=sin(iB.z);vec2 r=mat2(c,s,-s,c)*position.xy*iA.w;vec4 v=viewMatrix*vec4(iA.xyz,1.);v.xy+=r;wp=iA.xyz;gl_Position=projectionMatrix*v;}',
      fragmentShader:'precision highp sampler3D;out vec4 o;in vec2 u;in vec4 b;in vec3 wp;uniform sampler3D tN;uniform vec4 uF;'+airGLSL+`void main(){float r=length(u);if(r>1.)discard;vec3 q=vec3(u*.23+b.w*7.,b.w*3.+b.x*.22);float n=texture(tN,q).r*.6+texture(tN,q*2.6).g*.4;float a=smoothstep(1.,.15,r+ (n-.5)*1.5)*smoothstep(.25,.62,n+.35*(1.-r));a*=b.y;float lit=.5+.5*dot(normalize(vec3(u,.6)),normalize((viewMatrix*vec4(uSun,0.)).xyz));vec3 c=vec3(.62,.61,.62)*(uSunCol*.24*(.40+lit*lit)*(.6+.8*(n-.3))+skyAt(vec3(0,1,0),6.)*1.0+uSeaC*.10);vec3 fd=uF.xyz-wp;c+=vec3(1.,.30,.06)*uF.w/(1.5+dot(fd,fd))*.12*(.4+n);o=vec4(c,a);}`}));this.smoke.frustumCulled=false;this.smoke.renderOrder=20;
    // embers
    const E=this.E=tier.embers;this.e=[];for(let i=0;i<E;i++)this.e.push({a:9,l:1,p:new THREE.Vector3(0,-999,0),v:new THREE.Vector3()});this.en=0;const eg=new THREE.BufferGeometry();this.ep=new THREE.BufferAttribute(new Float32Array(E*6),3);this.ec=new THREE.BufferAttribute(new Float32Array(E*6),3);this.ep.setUsage(THREE.DynamicDrawUsage);this.ec.setUsage(THREE.DynamicDrawUsage);eg.setAttribute('position',this.ep);eg.setAttribute('color',this.ec);
    this.embers=new THREE.LineSegments(eg,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));this.embers.frustumCulled=false;this.embers.renderOrder=21;}
  addTo(s){s.add(this.light,this.light2,this.smoke,this.embers)}
  start(){this.on=this.t;this.off=1e6;this.burn=true}
  stop(){if(this.burn){this.off=this.t;this.burn=false}}
  puff(p,v,s,g,l,o){const q=this.P[this.next++%this.N];q.a=0;q.l=l;q.p.copy(p);q.v.copy(v);q.s=s;q.g=g;q.o=o;q.h=Math.random();q.r=Math.random()*6.28;q.w=(Math.random()-.5)*.7}
  spark(p,v,l){const q=this.e[this.en++%this.E];q.a=0;q.l=l;q.p.copy(p);q.v.copy(v)}
  update(dt,dragon,cam){this.t+=dt;const t=this.t,R=()=>Math.random()-.5;
    if(this.burn||t-this.off<.3){const k=this.burn?1:.05;this.o.lerp(dragon.mouth,k);this.d.lerp(dragon.fireDir,k).normalize()}
    this.active=t-this.on<900&&t<this.off+2.2&&this.on>-50;const target=this.burn?smooth(0,.18,t-this.on):Math.max(0,1-(t-this.off)/.5);this.level+=(target-this.level)*Math.min(1,dt*14);
    const fl=this.level*(.82+.18*Math.sin(t*31)*Math.sin(t*17.3)+.12*Math.sin(t*53));this.light.position.copy(this.o).addScaledVector(this.d,1.0);this.light.position.y+=.12;this.light.intensity=fl*70;this.light2.position.copy(this.o).addScaledVector(this.d,5.5);this.light2.intensity=fl*105;
    if(this.burn){const v=new THREE.Vector3();for(let i=0;i<Math.ceil(dt*95);i++){const s=Math.random()**.7*9;v.copy(this.d).multiplyScalar(14-s+R()*5).add(new THREE.Vector3(R()*4,R()*4+1,R()*4));this.spark(this.o.clone().addScaledVector(this.d,s*.6).add(new THREE.Vector3(R(),R(),R()).multiplyScalar(.10*s+.1)),v,.7+Math.random()*1.7)}
      if(t-this.on>.6&&Math.random()<dt*20){const s=8.5+Math.random()*6;this.puff(this.o.clone().addScaledVector(this.d,s).add(new THREE.Vector3(R()*2.2,1.1+R()*1.6+s*.06,R()*2.2)),new THREE.Vector3(1.6+R(),1.5+Math.random(),R()).addScaledVector(this.d,3),.8,1.5,3.4,.40)}}
    else{ // breath from the nostrils, thicker after a blast
      const since=t-this.off;const am=since<7?1-since/7:0;const out=Math.max(0,Math.sin(dragon.time*1.25+2.2));if(Math.random()<dt*(3+am*16)*(.15+out)){const p=dragon.nostril[Math.random()<.5?0:1];const v=dragon.fwd.clone().multiplyScalar(.75+.5*out).add(new THREE.Vector3(R()*.2,.10+.25*am,R()*.3));this.puff(p,v,.045,.34+am*.25,1.8+am,.17+am*.28)}
      if(am>.2&&Math.random()<dt*18*am)this.puff(dragon.mouth.clone().add(new THREE.Vector3(R()*.4,.05,R()*.25)),new THREE.Vector3(.4+R()*.3,.55+Math.random()*.4,R()*.3),.10,.55,2.4,.30*am)}
    const a=this.iA.array,b=this.iB.array;const L=this.P.filter(p=>p.a<p.l);const cp=cam.position;L.sort((x,y)=>y.p.distanceToSquared(cp)-x.p.distanceToSquared(cp));let i=0;for(const q of L){q.a+=dt;const k=q.a/q.l;q.v.multiplyScalar(Math.exp(-dt*.9));q.v.x-=dt*.35;q.v.y+=dt*.12;q.p.addScaledVector(q.v,dt);q.r+=q.w*dt;a[i*4]=q.p.x;a[i*4+1]=q.p.y;a[i*4+2]=q.p.z;a[i*4+3]=q.s+q.g*Math.sqrt(Math.max(0,k))*(1+k);b[i*4]=q.a;b[i*4+1]=q.o*Math.min(1,k*6)*Math.pow(Math.max(0,1-k),1.4);b[i*4+2]=q.r;b[i*4+3]=q.h;i++}
    this.smoke.geometry.instanceCount=i;this.iA.needsUpdate=this.iB.needsUpdate=true;this.smoke.material.uniforms.uF.value.set(this.light.position.x,this.light.position.y,this.light.position.z,fl*260);
    const ep=this.ep.array,ec=this.ec.array;this.e.forEach((q,i)=>{q.a+=dt;const k=Math.max(0,1-q.a/q.l);q.v.multiplyScalar(Math.exp(-dt*1.3));q.v.y+=dt*(1.2+1.5*Math.sin(q.l*40+q.a*5));q.v.x+=dt*2*Math.sin(q.a*7+i);q.v.z+=dt*3*Math.cos(q.a*6+i*2);q.p.addScaledVector(q.v,dt);const h=i*6;for(let c=0;c<3;c++){const x='xyz'[c];ep[h+c]=q.p[x];ep[h+3+c]=q.p[x]-q.v[x]*.018-(c===1?.008:0)}const f=k*k*(.7+.3*Math.sin(q.a*30+i));ec[h]=9*f;ec[h+1]=2.6*f*k;ec[h+2]=.35*f*k;ec[h+3]=ec[h+4]=ec[h+5]=0});this.ep.needsUpdate=this.ec.needsUpdate=true;
    this.mat.uniforms.T.value.set(t,this.on,this.off,0)}
  view(cam){const u=this.mat.uniforms;u.ro.value.copy(cam.position);u.iv.value.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse)}
}
const smooth=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
