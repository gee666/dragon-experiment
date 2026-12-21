import * as THREE from 'three';import {decode} from './loader.js';import noise from './noise.glsl';
import cv from './data/cliff.vtx';import ci from './data/cliff.idx';import cm from './data/cliff.json';import tb from './data/terrain.bin';import tm from './data/terrain.json';
const RAW={glslVersion:THREE.GLSL3,depthTest:false,depthWrite:false};
const FSQ='in vec3 position;out vec2 q;void main(){q=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
export function blit(ren,rt,fs,uniforms,tiles=1){const m=new THREE.RawShaderMaterial({...RAW,vertexShader:FSQ,fragmentShader:'precision highp float;precision highp sampler3D;in vec2 q;out vec4 o;\n'+fs,uniforms});const s=new THREE.Scene(),me=new THREE.Mesh(new THREE.PlaneGeometry(2,2),m);me.frustumCulled=false;s.add(me);const cam=new THREE.Camera(),ac=ren.autoClear;ren.autoClear=false;const w=rt.width,h=rt.height,g=rt.texture.generateMipmaps;
  rt.scissorTest=tiles>1;for(let i=0;i<tiles;i++){if(tiles>1)rt.scissor.set(0,Math.floor(i*h/tiles),w,Math.ceil(h/tiles));rt.texture.generateMipmaps=g&&i===tiles-1;ren.setRenderTarget(rt);ren.render(s,cam);ren.setRenderTarget(null);ren.getContext().flush()}rt.scissorTest=false;ren.autoClear=ac;m.dispose()}
const mkRT=(w,h,o={})=>new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,...o});
export const FOGY=-30;
// shared by everything that sits in the air: distance haze plus the cloud sea
export const airU={uSun:{value:new THREE.Vector3(.74,.31,-.60).normalize()},uSunCol:{value:new THREE.Color()},uHaze:{value:new THREE.Color()},uHazeSun:{value:new THREE.Color()},uSeaC:{value:new THREE.Color()},uT:{value:0},tSky:{value:null},tBil:{value:null},tHaz:{value:null}};
export const airGLSL=`uniform vec3 uSun,uSunCol,uHaze,uHazeSun,uSeaC;uniform float uT;uniform sampler2D tSky,tBil,tHaz;
vec3 skyAt(vec3 d,float l){return textureLod(tSky,vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5),l).rgb;}
vec3 hazeCol(vec3 rd){return textureLod(tHaz,vec2(atan(rd.z,rd.x)*.15915494+.5,clamp(rd.y*.7+.15,.02,.98)),0.).rgb*vec3(1.0,1.06,1.14);}
float seaTop(vec2 p){return ${FOGY.toFixed(1)}+(texture(tBil,p*.0030+uT*vec2(.0011,.0005)).r-.5)*30.+(texture(tBil,p*.0125-uT*vec2(.0016,.0009)).r-.5)*8.;}
vec3 air(vec3 c,vec3 wp,vec3 cam){vec3 v=wp-cam;float d=length(v);vec3 rd=v/d;vec3 h=hazeCol(rd);
 float f=1.-exp(-max(0.,d-25.)*.00046);
 float low=smoothstep(12.,-9.,wp.y-seaTop(wp.xz)+(texture(tBil,wp.xz*.021+wp.y*vec2(.021,.013)+vec2(uT*.004,0.)).r-.5)*15.);
 vec3 sc=mix(uSeaC*1.05,h,.30+.5*f);c=mix(c,sc,low*low*step(30.,d));if(d<=30.)c=mix(c,sc,low*low);
 return mix(c,h,f);}`;
export async function buildWorld(ren,scene,tier,progress){
  const U=airU,sun=U.uSun.value;
  // --- sky: single scattering with a cloud layer, painted once into a panorama
  const sky=mkRT(tier.sky,tier.sky/2,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});sky.texture.wrapS=THREE.RepeatWrapping;sky.texture.mapping=THREE.EquirectangularReflectionMapping;
  const scat=`uniform vec3 uSun;const float PI=3.14159265,Re=6371e3,Ra=6471e3;const vec3 bR=vec3(5.8e-6,13.5e-6,33.1e-6);const float bM=4.0e-6;const vec3 bO=vec3(1.5e-6,4.4e-6,.2e-6);
vec2 rs(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return vec2(1e9,-1e9);h=sqrt(h);return vec2(-b-h,-b+h);}
vec3 atmo(vec3 rd,out vec3 T){vec3 o=vec3(0,Re+2400.,0);float tm=rs(o,rd,Ra).y;vec2 g=rs(o,rd,Re);if(g.x>0.)tm=min(tm,g.x);tm=min(tm,520e3);float mu=dot(rd,uSun),pR=3./(16.*PI)*(1.+mu*mu),gg=.80,pM=3./(8.*PI)*((1.-gg*gg)*(1.+mu*mu))/((2.+gg*gg)*pow(1.+gg*gg-2.*gg*mu,1.5));
 float oR=0.,oM=0.;vec3 sR=vec3(0),sM=vec3(0);float tp=0.;for(int i=0;i<28;i++){float a=(float(i)+1.)/28.;float te=tm*a*a;float ds=te-tp,t=(te+tp)*.5;tp=te;vec3 p=o+rd*t;float h=length(p)-Re;float hR=exp(-h/8000.)*ds,hM=exp(-h/1300.)*ds;oR+=hR;oM+=hM;float tl=rs(p,uSun,Ra).y,lR=0.,lM=0.;for(int j=0;j<8;j++){float hl=length(p+uSun*tl*(float(j)+.5)/8.)-Re;lR+=exp(-max(hl,0.)/8000.)*tl/8.;lM+=exp(-max(hl,0.)/1300.)*tl/8.;}
  vec3 at=exp(-(bR*(oR+lR)+bM*1.1*(oM+lM)+bO*(oR+lR)));sR+=at*hR;sM+=at*hM;}T=exp(-((bR+bO)*oR+bM*1.1*oM));return 21.*(sR*bR*pR+sM*bM*pM)+ (sR*bR)*.55;}
vec3 sunT(){vec3 o=vec3(0,Re+2400.,0);float tl=rs(o,uSun,Ra).y,lR=0.,lM=0.;for(int j=0;j<32;j++){float hl=length(o+uSun*tl*(float(j)+.5)/32.)-Re;lR+=exp(-hl/8000.)*tl/32.;lM+=exp(-hl/1300.)*tl/32.;}return exp(-((bR+bO)*lR+bM*1.1*lM));}`;
  blit(ren,sky,noise+scat+`
float dens(vec3 p,float d){float h=(p.y-1500.)/1500.;if(h<0.||h>1.)return 0.;vec3 q=p*.00030;float cov=fbm3(vec3(q.x*.42+3.1,0.,q.z*.42+1.7));float b=fbm(q*vec3(1.,1.6,1.)+vec3(0,7.,0));float s=smoothstep(.0,.18,h)*smoothstep(1.,.35,h);return clamp((b+ (cov-.5)*1.25-.56+ .10*s)*s*4.2-(1.-s)*.4,0.,1.);}
void main(){float az=(q.x-.5)*6.2831853,el=(q.y-.5)*PI;vec3 rd=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az));vec3 T;vec3 rs0=rd;rs0.y=max(rs0.y,.0);rs0=normalize(rs0);vec3 c=atmo(rs0,T)*vec3(1.55,1.62,1.72);vec3 S=sunT()*21.*.075;
 float ph=dot(rd,uSun);
 if(rd.y>.012){ // cirrus, stretched by the wind
  vec2 u=rd.xz/(rd.y+.10);vec2 w=vec2(u.x*.8+u.y*.6,u.y*.8-u.x*.6);float n=fbm(vec3(w*vec2(1.0,4.2)+fbm3(vec3(w*1.3,2.))*1.6,4.));float ci=smoothstep(.50,.86,n)*smoothstep(.35,.62,fbm3(vec3(u*.55,9.)));ci*=smoothstep(.012,.16,rd.y);c=mix(c,c*.6+S*(.62+1.2*pow(max(ph,0.),6.)),ci*.62);
  // cumulus
  float t0=1500./rd.y,t1=min(3000./rd.y,42000.);if(t0<42000.){float tr=1.,dt=(t1-t0)/54.;vec3 L=vec3(0);float t=t0+dt*h13(vec3(gl_FragCoord.xy,1.));for(int i=0;i<54;i++){vec3 p=rd*t;float d=dens(p,t);if(d>.01){float sh=0.;for(int j=1;j<=5;j++)sh+=dens(p+uSun*float(j*j)*52.,t)*float(2*j-1)*52.;float be=exp(-sh*.0042)*.85+exp(-sh*.0010)*.24;float pw=1.-exp(-d*3.);float ex=exp(-d*dt*.0052);float fp=.55+1.9*pow(max(ph,0.),10.)+.5*pow(max(ph,0.),2.);vec3 am=c*.30+vec3(.10,.15,.24)*.55*(.4+.6*(p.y-1500.)/1500.);L+=tr*(1.-ex)*(S*be*pw*fp*1.5+am);tr*=ex;if(tr<.02)break;}t+=dt;}
   float fade=exp(-t0/19000.)*smoothstep(.012,.07,rd.y);c=mix(c,c*tr+L,fade);}}
 if(rd.y<0.){vec3 sea=S*(.34*max(uSun.y,.1)*3.+.16)*1.5+vec3(.20,.26,.36);c=mix(c,sea,smoothstep(0.,-.12,rd.y));}
 o=vec4(max(c,0.),1.);}`,{uSun:U.uSun},16);
  U.tSky.value=sky.texture;const haz=mkRT(256,16,{wrapS:THREE.RepeatWrapping});blit(ren,haz,`uniform sampler2D s;void main(){vec3 c=vec3(0);float w=0.;for(int i=-24;i<=24;i++)for(int j=0;j<7;j++){float x=float(i)/24.;float k=exp(-x*x*3.);c+=textureLod(s,vec2(q.x+x*.06,.512+q.y*.06+float(j)*.006),2.).rgb*k;w+=k;}o=vec4(c/w,1.);}`,{s:{value:sky.texture}});U.tHaz.value=haz.texture;await progress('Raising mountains');
  const one=mkRT(4,4,{type:THREE.FloatType});blit(ren,one,scat+`uniform sampler2D s;void main(){int i=int(gl_FragCoord.x);if(i==0)o=vec4(sunT(),1.);else if(i==1)o=textureLod(s,vec2(.5,.98),7.);else o=textureLod(s,vec2(q.x,.52),6.);}`,{uSun:U.uSun,s:{value:sky.texture}});
  const px=new Float32Array(64);ren.readRenderTargetPixels(one,0,0,4,4,px);const sunC=new THREE.Color(px[0],px[1],px[2]);one.dispose();
  sunC.lerp(new THREE.Color(1,1,1).multiplyScalar((sunC.r+sunC.g+sunC.b)/3),.30);U.uSunCol.value.copy(sunC).multiplyScalar(7.2);U.uSeaC.value.setRGB(sunC.r*.95+.15,sunC.g*.95+.21,sunC.b*.95+.30).multiplyScalar(.92);
  // --- tiling noise sheets
  const per=`float ph3(vec3 p,float n){p=mod(p,n);return h13(p+.5);}float pvn(vec3 p,float n){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0,1);return mix(mix(mix(ph3(i,n),ph3(i+e.yxx,n),f.x),mix(ph3(i+e.xyx,n),ph3(i+e.yyx,n),f.x),f.y),mix(mix(ph3(i+e.xxy,n),ph3(i+e.yxy,n),f.x),mix(ph3(i+e.xyy,n),ph3(i+1.,n),f.x),f.y),f.z);}
float pf(vec2 p,float n,int k){float a=.5,s=0.,w=0.;for(int i=0;i<k;i++){s+=a*pvn(vec3(p*n,float(i)*3.),n);w+=a;n*=2.;a*=.5;}return s/w;}
vec3 pw(vec2 p,float n){p*=n;vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 c=mod(i+g,n);vec2 r=g+vec2(h13(vec3(c,1.)),h13(vec3(c,7.)))-f;float d=dot(r,r);if(d<a){b=a;a=d;id=h13(vec3(c,3.));}else if(d<b)b=d;}return vec3(sqrt(a),sqrt(b)-sqrt(a),id);}`;
  const bil=mkRT(1024,1024,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping});
  blit(ren,bil,noise+per+`void main(){float s=0.,a=.5,n=4.,w=0.;vec2 wv=(vec2(pf(q,4.,3),pf(q+.37,4.,3))-.5)*.16;for(int i=0;i<6;i++){vec3 c=pw(q+wv,n);s+=a*(1.-c.x*c.x*1.1);w+=a;a*=.50;n*=2.;}s/=w;s=mix(s,pf(q,4.,5),.40);o=vec4(s,pf(q,8.,5),pf(q+.5,16.,4),1.);}`,{});U.tBil.value=bil.texture;
  const rock=mkRT(1024,1024,{type:THREE.UnsignedByteType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping});rock.texture.anisotropy=8;
  blit(ren,rock,noise+per+`float H(vec2 p){vec2 w=(vec2(pf(p,5.,4),pf(p+.31,5.,4))-.5)*.14;vec3 a=pw(p+w,6.),b=pw(p*1.+w*1.7+.13,17.);float h=pf(p,4.,8)*.95;h+=a.z*.16+b.z*.09;h-=.20*(1.-smoothstep(0.,.05,a.y))+.09*(1.-smoothstep(0.,.07,b.y));float r=1.-abs(pf(p+w,9.,5)*2.-1.);h-=pow(r,14.)*.22;h+=.10*pf(p,64.,3);return h;}
void main(){float e=1./1024.;float h=H(q),x=H(q+vec2(e,0)),y=H(q+vec2(0,e));o=vec4(clamp(vec2(h-x,h-y)*9.+.5,0.,1.),h*.75,pf(q,32.,4));}`,{});
  // --- mountains
  const bytes=new Uint8Array(await new Response(new Blob([tb]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());const N=tm.N,HF=new Float32Array(N*N*4);{const q=new Int32Array(N*N);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i,z=bytes[k]<<8|bytes[N*N+k];const d=(z>>>1)^-(z&1);const up=j?q[k-N]:0,lf=i?q[k-1]:0,ul=i&&j?q[k-N-1]:0;q[k]=(d+up+lf-ul)&0xffff;HF[k*4]=tm.mn+q[k]/8191*(tm.mx-tm.mn)}}
  const hT=new THREE.DataTexture(HF,N,N,THREE.RGBAFormat,THREE.FloatType);hT.minFilter=hT.magFilter=THREE.NearestFilter;hT.needsUpdate=true;
  const bic=`uniform sampler2D tH;uniform float W,N;float hh(ivec2 i){return texelFetch(tH,clamp(i,ivec2(0),ivec2(int(N)-1)),0).r;}
float Hb(vec2 p){vec2 u=(p/W+.5)*N-.0;vec2 i=floor(u),f=u-i;vec2 f2=f*f,f3=f2*f;vec4 wx=vec4((1.-3.*f.x+3.*f2.x-f3.x),(4.-6.*f2.x+3.*f3.x),(1.+3.*f.x+3.*f2.x-3.*f3.x),f3.x)/6.,wy=vec4((1.-3.*f.y+3.*f2.y-f3.y),(4.-6.*f2.y+3.*f3.y),(1.+3.*f.y+3.*f2.y-3.*f3.y),f3.y)/6.;float s=0.;for(int y=0;y<4;y++)for(int x=0;x<4;x++)s+=hh(ivec2(i)+ivec2(x-1,y-1))*wx[x]*wy[y];return s;}`;
  const tU={tH:{value:hT},W:{value:tm.W},N:{value:N},uSun:U.uSun};
  const tn=mkRT(2048,2048,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});tn.texture.anisotropy=8; // normal xz, sun visibility, occlusion
  blit(ren,tn,noise+`uniform vec3 uSun;`+bic+`float D(vec2 p){float h=Hb(p);vec3 q=vec3(p*.05,h*.05);float r=1.-abs(2.*vn(q+3.)-1.);float r2=1.-abs(2.*vn(q*2.3+9.)-1.);return h+(r*r*2.4+r2*r2*1.0+fbm3(q*4.)*.5);}
void main(){vec2 p=(q-.5)*W;float e=1.;float h=D(p);vec2 g=vec2(D(p+vec2(e,0))-D(p-vec2(e,0)),D(p+vec2(0,e))-D(p-vec2(0,e)))/(2.*e);vec3 n=normalize(vec3(-g.x,1.,-g.y));float sh=1.;float t=3.;for(int i=0;i<60;i++){vec3 s=vec3(p.x,h+.8,p.y)+uSun*t;float k=(s.y-Hb(s.xz))/t;sh=min(sh,.5+k*16.);if(sh<0.)break;t*=1.085;t+=1.5;}
 float c=0.;for(int i=0;i<8;i++){float a=float(i)*.785;c+=Hb(p+vec2(cos(a),sin(a))*18.);}c=c/8.-Hb(p);o=vec4(n.x,n.z,clamp(sh,0.,1.),clamp(.72-c*.030,.15,1.));}`,tU,12);
  const RN=tier.dof?260:130,TN=tier.dof?1000:600,pp=[],ix=[];for(let i=0;i<=RN;i++){const r=95*Math.pow(10.2,i/RN);for(let k=0;k<=TN;k++){const a=k/TN*Math.PI*2;pp.push(Math.cos(a)*r,0,Math.sin(a)*r)}}for(let i=0;i<RN;i++)for(let k=0;k<TN;k++){const a=i*(TN+1)+k;ix.push(a,a+1,a+TN+1,a+1,a+TN+2,a+TN+1)}
  const mg=new THREE.BufferGeometry();mg.setAttribute('position',new THREE.Float32BufferAttribute(pp,3));mg.setIndex(ix);
  const mm=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,uniforms:{...tU,...U,tN:{value:tn.texture},tR:{value:rock.texture}},vertexShader:'precision highp float;'+bic+`out vec3 wp;void main(){vec3 p=position;p.y=Hb(p.xz);float r=length(p.xz);p.y-=smoothstep(900.,1000.,r)*160.;wp=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
   fragmentShader:'out vec4 o;in vec3 wp;uniform sampler2D tN,tR;uniform float W;'+noise+airGLSL+`void main(){vec4 t=texture(tN,wp.xz/W+.5);vec3 n=normalize(vec3(t.x,sqrt(max(.02,1.-t.x*t.x-t.y*t.y)),t.y));
 vec3 bw=abs(n);bw=pow(bw,vec3(4.));bw/=bw.x+bw.y+bw.z;vec4 r1=texture(tR,wp.zy*.021)*bw.x+texture(tR,wp.xz*.021)*bw.y+texture(tR,wp.xy*.021)*bw.z;n=normalize(n+vec3(r1.x-.5,0.,r1.y-.5)*.8);
 float big=fbm(wp*.012);float str=vn(vec3(big*3.,wp.y*.16,2.));vec3 rk=mix(vec3(.105,.094,.092),vec3(.215,.185,.160),str*.6+r1.b*.5);rk=mix(rk,vec3(.20,.12,.085),smoothstep(.5,.75,big)*.35);
 vec3 veg=mix(vec3(.040,.056,.026),vec3(.11,.095,.035),r1.a);rk=mix(rk,veg,smoothstep(.70,.86,n.y)*smoothstep(75.,20.,wp.y+big*60.-20.));
 float sn=smoothstep(.50,.72,n.y+(r1.b-.4)*.34+(wp.y-70.)*.0034)*smoothstep(12.,58.,wp.y+(big-.5)*70.);vec3 al=mix(rk,vec3(.80,.84,.90),sn);
 float nl=max(0.,dot(n,uSun));vec3 amb=skyAt(vec3(.0,1.,.0),6.)*1.0*(.5+.5*n.y)+hazeCol(vec3(n.x,.1,n.z))*.32*(1.-.4*n.y);vec3 c=al*(uSunCol*.318*nl*t.z+amb*t.w);c+=sn*uSunCol*.02*t.z;
 o=vec4(air(c,wp,cameraPosition),1.);}`});
  const mount=new THREE.Mesh(mg,mm);mount.frustumCulled=false;scene.add(mount);
  // --- cloud sea
  await progress('Pouring clouds');
  const sp=[],si=[];const SR=150,ST=420;for(let i=0;i<=SR;i++){const r=9*Math.pow(190,i/SR)-8.9;for(let k=0;k<=ST;k++){const a=k/ST*Math.PI*2;sp.push(Math.cos(a)*r,0,Math.sin(a)*r)}}for(let i=0;i<SR;i++)for(let k=0;k<ST;k++){const a=i*(ST+1)+k;si.push(a,a+1,a+ST+1,a+1,a+ST+2,a+ST+1)}const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));sg.setIndex(si);
  const sea=new THREE.Mesh(sg,new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,uniforms:{...U},vertexShader:'out vec3 wp;'+airGLSL+'void main(){vec3 p=position;p.y=seaTop(p.xz)-2.;wp=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
   fragmentShader:'out vec4 o;in vec3 wp;'+airGLSL+`float H(vec2 p){float a=texture(tBil,p*.0030+uT*vec2(.0011,.0005)).r*30.+texture(tBil,p*.0125-uT*vec2(.0016,.0009)).r*8.;return a+texture(tBil,p*.040+uT*vec2(.003,.001)).r*2.3+texture(tBil,p*.13-uT*vec2(.004,.003)).r*.45;}
void main(){vec3 v=wp-cameraPosition;float d=length(v);vec3 rd=v/d;float e=1.2+d*.006;float h=H(wp.xz);vec3 n=normalize(vec3(h-H(wp.xz+vec2(e,0)),e*1.05,h-H(wp.xz+vec2(0,e))));
 // soft self shadowing toward the sun
 float sh=1.;for(int i=1;i<=6;i++){float t=float(i*i)*2.1+1.;float k=(h+uSun.y*t*.85-H(wp.xz+uSun.xz*t));sh=min(sh,1.+k*.15);}sh=clamp(sh,.0,1.);
 float nl=dot(n,uSun);float w=pow(smoothstep(-.30,.95,nl),1.25);float cav=smoothstep(12.,30.,h);float mu=max(0.,dot(rd,uSun));vec3 up=skyAt(vec3(0.,1.,0.),6.);
 vec3 c=uSunCol*.36*(w*(.16+.84*sh)+.20*pow(mu,5.)*(1.-n.y*.5))+up*vec3(.95,1.02,1.12)*(.34+.50*cav)+hazeCol(-uSun)*.07;c*=.66+.36*cav;
 vec3 hz=hazeCol(rd);float f=1.-exp(-d*.00085-max(0.,d-250.)*.0011);c=mix(c,hz,f);o=vec4(c,1.);}`}));sea.frustumCulled=false;scene.add(sea);
  // --- sky dome
  const dome=new THREE.Mesh(new THREE.SphereGeometry(1500,48,24),new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,side:THREE.BackSide,depthWrite:false,uniforms:{...U},vertexShader:'out vec3 d;void main(){d=position;vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position=p.xyww;}',fragmentShader:'out vec4 o;in vec3 d;'+airGLSL+`void main(){vec3 r=normalize(d);vec3 c=texture(tSky,vec2(atan(r.z,r.x)*.15915494+.5,asin(r.y)*.31830989+.5)).rgb;float lx=fract(atan(r.z,r.x)*.15915494+.5);if(lx<.002||lx>.998)c=skyAt(r,0.);float m=dot(r,uSun);c+=uSunCol*(smoothstep(.99988,.99996,m)*60.+pow(max(m,0.),900.)*1.3);o=vec4(c,1.);}`}));dome.frustumCulled=false;dome.renderOrder=5;scene.add(dome);
  const pm=new THREE.PMREMGenerator(ren);scene.environment=pm.fromEquirectangular(sky.texture).texture;pm.dispose();
  // --- cliff
  await progress('Cutting the cliff');
  const C=await decode(cv,ci,cm),n=cm.n,dv=new DataView(C.v.buffer),P=new Float32Array(n*3),NN=new Float32Array(n*3),AO=new Float32Array(n);for(let i=0;i<n;i++){for(let k=0;k<3;k++){P[i*3+k]=cm.mn[k]+dv.getUint16(i*12+k*2,true)/65535*cm.sz;NN[i*3+k]=dv.getInt8(i*12+8+k)/127}AO[i]=dv.getUint8(i*12+11)/255}
  const cg=new THREE.BufferGeometry();cg.setAttribute('position',new THREE.BufferAttribute(P,3));cg.setAttribute('normal',new THREE.BufferAttribute(NN,3));cg.setAttribute('aAo',new THREE.BufferAttribute(AO,1));cg.setIndex(new THREE.BufferAttribute(C.ix,1));
  // height lookup for scattering and camera collisions
  const G={x0:-29,z0:-23,s:.1,nx:360,nz:460};const hg=new Float32Array(G.nx*G.nz).fill(-99),ng=new Float32Array(G.nx*G.nz);for(let t=0;t<C.ix.length;t+=3){const a=C.ix[t]*3,b=C.ix[t+1]*3,c=C.ix[t+2]*3;const ny=(NN[a+1]+NN[b+1]+NN[c+1])/3;if(ny<.25)continue;const x0=Math.ceil((Math.min(P[a],P[b],P[c])-G.x0)/G.s),x1=Math.floor((Math.max(P[a],P[b],P[c])-G.x0)/G.s),z0=Math.ceil((Math.min(P[a+2],P[b+2],P[c+2])-G.z0)/G.s),z1=Math.floor((Math.max(P[a+2],P[b+2],P[c+2])-G.z0)/G.s);const den=(P[b+2]-P[c+2])*(P[a]-P[c])+(P[c]-P[b])*(P[a+2]-P[c+2]);if(Math.abs(den)<1e-9)continue;
    for(let z=Math.max(0,z0);z<=Math.min(G.nz-1,z1);z++)for(let x=Math.max(0,x0);x<=Math.min(G.nx-1,x1);x++){const X=G.x0+x*G.s,Z=G.z0+z*G.s,u=((P[b+2]-P[c+2])*(X-P[c])+(P[c]-P[b])*(Z-P[c+2]))/den,v=((P[c+2]-P[a+2])*(X-P[c])+(P[a]-P[c])*(Z-P[c+2]))/den,w=1-u-v;if(u<-.001||v<-.001||w<-.001)continue;const y=u*P[a+1]+v*P[b+1]+w*P[c+1],k=z*G.nx+x;if(y>hg[k]){hg[k]=y;ng[k]=ny}}}
  const heightAt=(x,z)=>{const i=Math.round((x-G.x0)/G.s),j=Math.round((z-G.z0)/G.s);if(i<0||j<0||i>=G.nx||j>=G.nz)return[-99,0];return[hg[j*G.nx+i],ng[j*G.nx+i]]};
  const cmat=new THREE.MeshStandardMaterial({roughness:.92});
  const airPatch=(s,extraV='')=>{Object.assign(s.uniforms,U,{tR:{value:rock.texture}});s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;'+extraV);s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform sampler2D tR;'+noise+airGLSL).replace('#include <opaque_fragment>','#include <opaque_fragment>\ngl_FragColor.rgb=air(gl_FragColor.rgb,vW,cameraPosition);')};
  cmat.onBeforeCompile=s=>{airPatch(s,'attribute float aAo;varying float vAo;varying vec3 vGn;');s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvW=position;vAo=aAo;vGn=normal;');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vAo;varying vec3 vGn;vec3 rN;float rR;').replace('#include <color_fragment>',`{vec3 g=normalize(vGn);vec3 b=pow(abs(g),vec3(5.));b/=b.x+b.y+b.z;vec3 p=vW;
 #define TP(k) (texture(tR,p.zy*(k))*b.x+texture(tR,p.xz*(k)+.37)*b.y+texture(tR,p.xy*(k)+.71)*b.z)
 #define TX(k,a) (vec3(0.,(a).yx*vec2(1.,1.))*0.)
 vec4 ax=texture(tR,p.zy*.13),ay=texture(tR,p.xz*.13+.37),az=texture(tR,p.xy*.13+.71),dx=texture(tR,p.zy*.61),dy=texture(tR,p.xz*.61+.37),dz=texture(tR,p.xy*.61+.71);
 vec2 X=(ax.xy-.5)+(dx.xy-.5)*.75,Y=(ay.xy-.5)+(dy.xy-.5)*.75,Z=(az.xy-.5)+(dz.xy-.5)*.75;rN=vec3(0.,X.y,X.x)*b.x+vec3(Y.x,0.,Y.y)*b.y+vec3(Z.x,Z.y,0.)*b.z;
 float h=dot(b,vec3(ax.b,ay.b,az.b)),hd=dot(b,vec3(dx.b,dy.b,dz.b)),gr=dot(b,vec3(dx.a,dy.a,dz.a));
 float n1=fbm(p*.35),n2=fbm(p*1.7+7.);float wy=p.y+(n1-.5)*2.6+p.x*.075;float st=vn(vec3(3.,wy*1.7,7.))*.6+vn(vec3(9.,wy*5.1,1.))*.4;
 vec3 c=mix(vec3(.150,.138,.130),vec3(.36,.315,.265),st);c=mix(c,vec3(.30,.165,.09),smoothstep(.55,.78,n2+st*.15)*.45);c*=.45+.75*h+.42*hd;
 float up=g.y+rN.y*.4;float stain=smoothstep(.52,.78,fbm3(vec3(p.x*1.1,p.y*.13,p.z*1.1)))*(1.-smoothstep(.2,.6,up));c*=1.-.55*stain;
 // crustose lichen in rings of grey-green and rust
 float li=smoothstep(.60,.66,fbm(p*2.6+20.))*smoothstep(.38,.55,gr);c=mix(c,vec3(.36,.37,.27),li*.65);float lo=smoothstep(.66,.70,fbm(p*3.3+50.))*smoothstep(.4,.55,gr);c=mix(c,vec3(.44,.20,.035),lo*.7);
 float grass=smoothstep(.55,.80,up)*smoothstep(.50,.60,n1+.22*(n2-.5)+.10*vAo-(h-.4)*.35);vec3 gc=mix(vec3(.050,.052,.020),vec3(.155,.125,.045),gr*.8+.2*n2);c=mix(c,gc,grass);
 float snw=smoothstep(.60,.78,up+(n2-.5)*.5)*smoothstep(.57,.64,fbm(p*.55+31.)+.05*(1.-h))*(1.-grass)*smoothstep(1.6,3.2,length((p.xz-vec2(-1.,0.))*vec2(.42,1.)));c=mix(c,vec3(.80,.84,.90),snw);
 float wet=smoothstep(.62,.72,fbm3(p*.8+70.))*(1.-snw);c*=1.-.25*wet;rN*=1.-.75*snw;rR=mix(mix(.93,.62,wet),.55,snw);c*=mix(.5,1.,vAo);diffuseColor.rgb=c;}`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=rR;').replace('#include <normal_fragment_maps>','normal=normalize(normal+(viewMatrix*vec4(rN,0.)).xyz*2.1);').replace('#include <aomap_fragment>','{float oc=mix(vAo,vAo*vAo,.5);reflectedLight.indirectDiffuse*=oc;reflectedLight.indirectSpecular*=oc;}')};
  const cliff=new THREE.Mesh(cg,cmat);cliff.castShadow=cliff.receiveShadow=true;cliff.frustumCulled=false;scene.add(cliff);
  // --- pebbles
  let sd=5;const rnd=()=>{sd=Math.imul(sd^sd>>>15,2246822519)+0x9E3779B9|0;let t=Math.imul(sd^sd>>>13,3266489917);return((t^t>>>16)>>>0)/4294967296};
  const jsn=(x,z)=>{const f=(x,z)=>{const s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s)};const i=Math.floor(x),j=Math.floor(z);let a=x-i,b=z-j;a=a*a*(3-2*a);b=b*b*(3-2*b);return(f(i,j)*(1-a)+f(i+1,j)*a)*(1-b)+(f(i,j+1)*(1-a)+f(i+1,j+1)*a)*b};
  const pg=new THREE.IcosahedronGeometry(1,2);{const p=pg.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);const k=.72+.5*Math.round(3*(.5+.5*Math.sin(x*2.3+y*3.1)*Math.cos(z*2.7-y)))/3;p.setXYZ(i,x*k,y*k*.62,z*k*.85)}pg.computeVertexNormals();}
  const pmtl=new THREE.MeshStandardMaterial({roughness:.95,flatShading:true});pmtl.onBeforeCompile=s=>{airPatch(s);s.vertexShader=s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvW=(instanceMatrix*vec4(transformed,1.)).xyz;');s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n{vec4 r=texture(tR,vW.xz*1.3+vW.y);diffuseColor.rgb*=.5+r.b;}')};
  const NP=tier.pebbles,peb=new THREE.InstancedMesh(pg,pmtl,NP),D=new THREE.Object3D(),col=new THREE.Color();let c=0;for(let t=0;t<NP*30&&c<NP;t++){const x=-22+rnd()*25,z=-11+rnd()*22,[h,ny]=heightAt(x,z);if(h<-3||ny<.7)continue;const cl=jsn(x*.7+4,z*.7);if(cl<.55+rnd()*.3)continue;const s=.018+.12*Math.pow(rnd(),5)+.02*rnd();D.position.set(x,h+s*.25,z);D.rotation.set(rnd()*.7,rnd()*7,rnd()*.7);D.scale.setScalar(s);D.updateMatrix();peb.setMatrixAt(c,D.matrix);const g=.07+.09*rnd();peb.setColorAt(c,col.setRGB(g*1.12,g,g*.9));c++}peb.count=c;peb.castShadow=peb.receiveShadow=true;peb.frustumCulled=false;scene.add(peb);
  // --- alpine grass and small flowers
  const bl=[],bn=[],bt=[];const blades=9;let gi=[];for(let b=0;b<blades;b++){const a=b/blades*6.283+b*b,ln=.55+.45*Math.sin(b*7.3)**2,le=.25+.5*Math.sin(b*3.7)**2,ca=Math.cos(a),sa=Math.sin(a),w=.020;const base=bl.length/3;for(let i=0;i<=4;i++){const t=i/4,o=le*t*t*.6,y=ln*(t-.18*t*t*le*2),ww=w*(1-t*.92);for(const s of[-1,1]){bl.push(ca*(.03+o)-sa*ww*s,y,sa*(.03+o)+ca*ww*s);bn.push(ca*.3,.9,sa*.3);bt.push(t,b/blades)}}for(let i=0;i<4;i++){const k=base+i*2;gi.push(k,k+1,k+2,k+1,k+3,k+2)}}
  const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.Float32BufferAttribute(bl,3));gg.setAttribute('normal',new THREE.Float32BufferAttribute(bn,3));gg.setAttribute('aB',new THREE.Float32BufferAttribute(bt,2));gg.setIndex(gi);
  const gm=new THREE.MeshStandardMaterial({roughness:.75,side:THREE.DoubleSide});const windU={uWind:{value:0},uGust:{value:0}};const windV=`attribute vec2 aB;uniform float uT,uGust;varying vec2 vB;varying vec3 vW;varying float vR;`,windX=`#include <begin_vertex>
 {vec3 r=vec3(instanceMatrix[3]);float w=sin(uT*2.1+r.x*1.3+r.z*.9)*.5+sin(uT*4.7+r.x*2.9)*.25+.55;float b=aB.x*aB.x;transformed.x-=b*(.16*w+uGust*(.55+.35*sin(uT*17.+r.z*5.)));transformed.y-=b*uGust*.28;vB=aB;vR=fract(r.x*7.13+r.z*3.71);vW=(instanceMatrix*vec4(transformed,1.)).xyz;}`;
  gm.onBeforeCompile=s=>{Object.assign(s.uniforms,U,windU);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+windV).replace('#include <begin_vertex>',windX);s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vB;varying vec3 vW;varying float vR;'+airGLSL).replace('#include <color_fragment>',`float dry=smoothstep(.25,.8,vR+.4*vB.y-.2);diffuseColor.rgb=mix(vec3(.052,.075,.020),vec3(.36,.255,.085),clamp(dry*.75+vB.x*.35,0.,1.))*(.30+.85*vB.x);`)
     .replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;').replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n{float t=pow(max(0.,dot(normalize(vW-cameraPosition),uSun)),3.);reflectedLight.directDiffuse+=diffuseColor.rgb*uSunCol*vB.x*(.05+.30*t);}').replace('#include <opaque_fragment>','#include <opaque_fragment>\ngl_FragColor.rgb=air(gl_FragColor.rgb,vW,cameraPosition);')};
  const NG=tier.grass,gr=new THREE.InstancedMesh(gg,gm,NG);c=0;const feet=[[1.5,1.0],[1.05,-1],[-1.1,1.1],[-1.6,-1.05]];for(let t=0;t<NG*40&&c<NG;t++){const x=-23+rnd()*26,z=-13+rnd()*26,[h,ny]=heightAt(x,z);if(h<-4||ny<.72)continue;const d=jsn(x*.42+11,z*.42+3)*.65+jsn(x*1.5,z*1.5)*.35;if(d<.52+rnd()*.16)continue;if(feet.some(f=>Math.hypot(x-f[0],z-f[1])<.55))continue;const s=(.16+.20*rnd())*(.7+.9*(d-.4));D.position.set(x,h-.015,z);D.rotation.set((rnd()-.5)*.3,rnd()*7,(rnd()-.5)*.3);D.scale.set(s,s*(.8+.7*rnd()),s);D.updateMatrix();gr.setMatrixAt(c++,D.matrix)}gr.count=c;gr.receiveShadow=true;gr.castShadow=tier.grassShadow;gr.frustumCulled=false;scene.add(gr);
  // --- birds, for scale
  const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,.18,0,0,-.25,.55,0,-.05,0,0,-.25,0,0,.18,-.55,0,-.05,.55,0,-.05,0,0,-.18,1.15,0,-.28,-.55,0,-.05,-1.15,0,-.28,0,0,-.18],3));
  const bm=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,side:THREE.DoubleSide,uniforms:{...U},vertexShader:'out vec3 wp;uniform float uT;void main(){vec3 r=vec3(instanceMatrix[3]);float k=fract(r.y*3.17);vec3 p=position;float f=sin(uT*(5.+k*2.)+k*40.);f*=smoothstep(-.4,.3,sin(uT*.35+k*30.));p.y+=abs(p.x)*f*.55+abs(p.x)*.12;p*=.95;float a=uT*(.030+.008*k)+r.x;vec3 c=vec3(cos(a)*r.z,r.y+sin(uT*.2+k*9.)*2.,sin(a)*r.z);vec3 d=vec3(-sin(a),0.,cos(a)),s=vec3(cos(a),0.,sin(a));wp=c+vec3(-70.,0.,-120.)+s*p.x+vec3(0,1,0)*p.y+d*p.z;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}',fragmentShader:'out vec4 o;in vec3 wp;'+airGLSL+'void main(){o=vec4(air(vec3(.025,.026,.03),wp,cameraPosition),1.);}'});
  const birds=new THREE.InstancedMesh(bg,bm,22);for(let i=0;i<22;i++){D.position.set(rnd()*.9+(i%3)*.12,8+rnd()*22,55+rnd()*40);D.rotation.set(0,0,0);D.scale.setScalar(1);D.updateMatrix();birds.setMatrixAt(i,D.matrix)}birds.frustumCulled=false;scene.add(birds);
  return{heightAt,windU,sunC,cliff};
}
