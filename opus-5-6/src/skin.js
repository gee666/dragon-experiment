import * as THREE from 'three';import noise from './noise.glsl';
// The scales are painted once, on the GPU, into the mesh's own atlas: colour + roughness, and a normal offset + cavity.
const vs=`in vec3 position;in vec3 normal;in vec2 uv;in vec4 aFlow,aMaskA,aMaskB;in vec3 aInfo;out vec3 P,N,F,I;out vec4 A,B;out float ao;
void main(){P=position;N=normal;F=aFlow.xyz;ao=aFlow.w;A=aMaskA;B=aMaskB;I=aInfo;gl_Position=vec4(uv*2.-1.,0,1);}`;
const fs=`precision highp float;precision highp int;in vec3 P,N,F,I;in vec4 A,B;in float ao;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;uniform float uHead;uniform int uN;
${noise}
struct S{float h,edge,id;};
S scales(vec3 p,float sz,vec3 fl,float tilt){vec3 q=p/sz,b=floor(q),f=q-b;float d1=9.,d2=9.;vec3 c1=vec3(0),id=vec3(0);
 for(int k=-uN;k<=uN;k++)for(int j=-uN;j<=uN;j++)for(int i=-uN;i<=uN;i++){vec3 g=vec3(i,j,k),o=.5+.36*(h33(b+g)*2.-1.),r=g+o-f;r-=fl*dot(r,fl)*.28;float d=dot(r,r);if(d<d1){d2=d1;d1=d;c1=r;id=b+g;}else if(d<d2)d2=d;}
 d1=sqrt(d1);d2=sqrt(d2);float e=d2-d1;S s;s.edge=smoothstep(.0,.17,e);s.id=h13(id+3.7);
 float dome=1.-.55*d1*d1;float t=-dot(c1,fl);s.h=s.edge*(dome*.62+tilt*(.5+t*.9)+.14*(s.id-.5));return s;}
struct R{float h,edge,id,plate,big;};
R relief(vec3 p){vec3 n=normalize(N),fl=normalize(F+1e-4);R r;
 vec3 w=p+(vec3(vn(p*9.),vn(p*9.+31.),vn(p*9.+77.))-.5)*.03;
 bool hd=B.x>.5;vec3 hp=vec3(B.y*2.2-.5,B.z-.5,p.z/1.34);
 float dors=smoothstep(.25,.85,-I.y)*A.x;
 float wing=step(.9,A.y),foot=step(.4,A.y)*(1.-wing);
 float szl; // -1 small .. 0 mid .. 1 large
 if(hd){float eyeR=length((hp-vec3(.565,.198,.176))*vec3(1.,1.2,1.));
   szl=-.55+.9*smoothstep(.16,.34,hp.y)*smoothstep(-.2,.2,hp.x)*(1.-smoothstep(.9,1.3,hp.x)*.4)+.35*smoothstep(.2,-.2,hp.x);
   szl-=.8*smoothstep(.26,.13,eyeR);szl-=.5*smoothstep(.02,-.10,hp.y)*smoothstep(.2,.6,hp.x);}
 else szl=-.02+.75*dors-.55*foot-.5*wing+.45*(vn(p*1.7)-.5)-.35*smoothstep(4.,1.,I.x)*A.x;
 szl=clamp(szl,-1.,1.);
 float ws=smoothstep(.0,-.5,szl),wl=smoothstep(.12,.6,szl);S a,b,c,m;a.h=b.h=c.h=a.edge=b.edge=c.edge=a.id=b.id=c.id=0.;m=a;
 // one call site keeps the shader compiler quick
 for(int k=0;k<uN*4;k++){bool go=k==3||(A.z<.99&&(k==0?ws>0.:k==1?(ws<1.&&wl<1.):wl>0.));if(!go)continue;S x=scales(k==3?p:w,k==0?.033:k==1?.056:k==2?.098:.0150,fl,k==0?.42:k==1?.5:k==2?.55:.1);if(k==0)a=x;else if(k==1)b=x;else if(k==2)c=x;else m=x;}
 float micro=ws*smoothstep(-.45,-1.,szl);
 r.h=mix(mix(b.h*.0100,c.h*.0165,wl),a.h*.0058,ws);r.edge=mix(mix(b.edge,c.edge,wl),a.edge,ws);r.id=mix(mix(b.id,c.id,wl),a.id,ws);
 r.h=mix(r.h,m.h*.0026,micro);r.edge=mix(r.edge,m.edge,micro);
 r.h+=m.h*.0009*(1.-micro);r.big=wl;
 // belly plates follow the same period as the sculpted relief
 float s=I.x,per=.155,f=fract(s/per);
 float v=hd?smoothstep(.45,.62,I.y)*smoothstep(.25,-.1,hp.x)*A.x:smoothstep(.40,.58,I.y)*A.x;r.plate=v;
 float pe=smoothstep(0.,.10,f)*smoothstep(1.,.93,f);
 float ph=pe*.010*(1.-.5*f)+.0012*fbm3(p*vec3(60.,18.,18.))+.0008*m.h;
 r.h=mix(r.h,ph,v);r.edge=mix(r.edge,pe,v);r.id=mix(r.id,h11(floor(s/per)),v);
 // mouth lining is smooth and wet
 float mo=A.z;r.h=mix(r.h,.004*fbm3(p*40.)+.004*sin(p.x*38.)*smoothstep(0.,.05,hp.y+.12),mo);r.edge=mix(r.edge,1.,mo);
 r.h+=.0022*fbm3(p*26.)+(1.-mo)*(1.-v)*(.0011*vn(p*210.)+.0010*vn(p*95.+5.));
 return r;}
void main(){vec3 p=P,n=normalize(N);vec3 t=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))),b=cross(n,t);
 float e=uHead>.5?.0016:.0034;R r;float hh[3];for(int k=uN*2;k>=0;k--){r=relief(p+(k==1?t*e:k==2?b*e:vec3(0)));hh[k]=r.h;}float ht=hh[1],hb=hh[2];vec3 g=-(t*(ht-r.h)+b*(hb-r.h))/e;float gl=length(g);g*=min(1.,1.35/max(gl,1e-4));g*=1.15;
 bool hd=B.x>.5;vec3 hp=vec3(B.y*2.2-.5,B.z-.5,p.z/1.34);float wing=step(.9,A.y),foot=step(.4,A.y)*(1.-wing);
 float v=I.y;                                    // -1 back, 1 belly
 float lim=1.-A.x;float up=n.y*.5+.5;
 float vv=mix(v,-up*1.1+.45,lim);if(hd)vv=mix(v,.35-hp.y*2.8,smoothstep(-.3,.1,hp.x));
 float nz=fbm(p*1.6),nz2=fbm(p*5.+9.),nz3=fbm3(p*15.);vv+=(nz-.5)*.75+(nz2-.5)*.45;
 vec3 back=vec3(.012,.040,.036),flank=vec3(.040,.092,.056),low=vec3(.205,.155,.050),belly=vec3(.60,.42,.215);
 vec3 c=mix(back,flank,smoothstep(-.75,.0,vv));c=mix(c,low,smoothstep(.05,.62,vv)*.85);c=mix(c,belly,smoothstep(.55,1.0,vv)*(1.-lim*.55));
 // broken stripes over back, tail and limbs
 float st=sin((A.x>.5?I.x*5.2:(p.x+p.y*1.4)*7.)+nz*7.+nz2*2.5);float band=smoothstep(.25,.85,st)*smoothstep(.75,-.25,vv);c=mix(c,c*.20+vec3(.003,.007,.009),band*.85);
 // copper freckles and flushed areas
 float fr=smoothstep(.60,.72,fbm3(p*7.+40.));c=mix(c,vec3(.27,.075,.022),fr*.45*(1.-smoothstep(.6,1.,vv)));
 float ridge=hd?smoothstep(.20,.36,hp.y)*smoothstep(1.2,.5,hp.x):smoothstep(.72,.97,-v)*A.x;c=mix(c,vec3(.23,.050,.016),ridge*(.45+.4*nz2));
 if(hd){float ey=length((hp-vec3(.565,.198,.176))*vec3(.8,1.2,1.));c=mix(c,vec3(.020,.022,.020),smoothstep(.24,.13,ey)*.85);
   c=mix(c,vec3(.36,.13,.035),smoothstep(.09,.0,abs(hp.y-.03+hp.x*.05-.03*sin(hp.x*9.)))*smoothstep(.0,.3,hp.x)*smoothstep(1.1,.6,hp.x)*.42);
   c=mix(c,vec3(.035,.045,.038),smoothstep(-.015,-.075,hp.y)*smoothstep(.2,.35,hp.x)*.55);
   c=mix(c,vec3(.025,.035,.032),smoothstep(1.05,1.55,hp.x)*.6);}
 c=mix(c,mix(vec3(.022,.042,.036),vec3(.12,.075,.035),nz2),wing*.75);c=mix(c,c*.5+vec3(.02,.022,.016),foot*.75);
 // plates
 c=mix(c,mix(vec3(.62,.43,.21),vec3(.30,.17,.07),smoothstep(.45,1.,1.-r.edge+.35*nz3+.25*smoothstep(.0,1.,fract(I.x*6.)))),r.plate*.55);
 // individual scales
 c*=.80+.40*r.id;c=mix(c,c*vec3(1.35,1.05,.65),smoothstep(.72,1.,r.id)*.35);
 float crest=smoothstep(.0,.010,r.h);c*=mix(.40,1.,r.edge);c=mix(c,c*vec3(1.12,1.02,.80),.5*fbm3(p*2.7+60.));c+=c*crest*.55*r.edge;
 c*=.78+.5*nz3;
 float mo=A.z;c=mix(c,mix(vec3(.30,.055,.045),vec3(.10,.018,.020),nz2),mo);
 float ro=mix(.80,.44,r.edge)+.14*(nz3-.5)-.05*r.big+.10*r.plate;ro=mix(ro,.26,mo);ro+=wing*.08;
 c*=mix(.55,1.,ao);
 o0=vec4(sqrt(clamp(c,0.,1.)),clamp(ro,.05,1.));o1=vec4(clamp(g*.36+.5,0.,1.),1.-r.edge*(1.-mo));}`;
const quadVs=`in vec3 position;void main(){gl_Position=vec4(position.xy,0,1);}`;
const dilFs=`precision highp float;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;uniform sampler2D a,b,m;uniform vec2 px;
void main(){ivec2 c=ivec2(gl_FragCoord.xy);if(texelFetch(m,c,0).r>.5){o0=texelFetch(a,c,0);o1=texelFetch(b,c,0);return;}
 vec4 s0=vec4(0),s1=vec4(0);float w=0.;for(int r=1;r<=10;r++){for(int i=0;i<8;i++){vec2 d=vec2(cos(float(i)*.7854),sin(float(i)*.7854))*float(r);ivec2 q=c+ivec2(round(d));if(texelFetch(m,q,0).r>.5){s0+=texelFetch(a,q,0);s1+=texelFetch(b,q,0);w+=1.;}}if(w>0.)break;}
 if(w>0.){o0=s0/w;o1=s1/w;}else{o0=vec4(.25,.3,.25,.6);o1=vec4(.5,.5,.5,0.);}}`;
const mk=(w,h,mip)=>{const r=new THREE.WebGLRenderTarget(w,h,{count:2,type:THREE.UnsignedByteType,depthBuffer:false,generateMipmaps:mip,minFilter:mip?THREE.LinearMipmapLinearFilter:THREE.NearestFilter,magFilter:mip?THREE.LinearFilter:THREE.NearestFilter});r.textures.forEach(t=>{t.anisotropy=mip?8:1});return r};
export function bakeSkin(ren,geo,size,head){
  const half=geo.clone();half.setDrawRange(0,geo.userData.half);
  const m=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:vs,fragmentShader:fs,side:THREE.DoubleSide,depthTest:false,uniforms:{uHead:{value:head?1:0},uN:{value:1}}});
  const mm=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:vs,fragmentShader:'precision highp float;out vec4 o;void main(){o=vec4(1);}',side:THREE.DoubleSide,depthTest:false});
  const cam=new THREE.Camera(),sc=new THREE.Scene(),me=new THREE.Mesh(half,m);me.frustumCulled=false;sc.add(me);
  const A=mk(size,size,false),mask=new THREE.WebGLRenderTarget(size,size,{format:THREE.RedFormat,depthBuffer:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}),out=mk(size,size,true);
  const old=ren.autoClear;const oc=ren.getClearColor(new THREE.Color()),oa=ren.getClearAlpha();ren.setClearColor(0,0);ren.autoClear=false;
  ren.setRenderTarget(A);ren.clear();const T=4;A.scissorTest=true;for(let y=0;y<T;y++)for(let x=0;x<T;x++){A.scissor.set(x*size/T,y*size/T,size/T,size/T);ren.setRenderTarget(A);ren.render(sc,cam);ren.getContext().flush()}
  me.material=mm;ren.setRenderTarget(mask);ren.clear();ren.render(sc,cam);
  const q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:quadVs,fragmentShader:dilFs,depthTest:false,uniforms:{a:{value:A.textures[0]},b:{value:A.textures[1]},m:{value:mask.texture}}}));q.frustumCulled=false;const s2=new THREE.Scene();s2.add(q);
  ren.setRenderTarget(out);ren.clear();ren.render(s2,cam);ren.setRenderTarget(null);ren.autoClear=old;ren.setClearColor(oc,oa);A.dispose();mask.dispose();m.dispose();
  return out.textures;
}
export const skinU={uHeat:{value:0},uTime:{value:0}};
export function skinMaterial([col,nrm]){
  const m=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:1,metalness:0,specularIntensity:1,ior:1.52,clearcoat:.0});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,{tCol:{value:col},tNrm:{value:nrm},...skinU});
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
attribute vec4 aFlow,aMaskA;attribute vec3 aInfo;varying vec3 vS0,vS1,vS2,vInfo;varying vec2 vU;varying float vAo;varying vec4 vMk;`)
     .replace('#include <skinnormal_vertex>',`#include <skinnormal_vertex>
 mat3 sm=normalMatrix*mat3(bindMatrixInverse*skinMatrix*bindMatrix);vS0=sm[0];vS1=sm[1];vS2=sm[2];vInfo=aInfo;vU=uv;vAo=aFlow.w;vMk=aMaskA;`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vS0,vS1,vS2,vInfo;varying vec2 vU;varying float vAo;varying vec4 vMk;uniform sampler2D tCol,tNrm;uniform float uHeat,uTime;`)
     .replace('#include <map_fragment>',`vec4 sk=texture2D(tCol,vU),sn=texture2D(tNrm,vU);diffuseColor.rgb=sk.rgb*sk.rgb;`)
     .replace('#include <roughnessmap_fragment>',`float roughnessFactor=sk.a;`)
     .replace('#include <normal_fragment_maps>',`vec3 dl=(sn.xyz-.5)/.36;dl.z*=vInfo.z;normal=normalize(normal+vS0*dl.x+vS1*dl.y+vS2*dl.z);
 {float vr=dot(fwidth(normal),fwidth(normal));roughnessFactor=min(1.,sqrt(roughnessFactor*roughnessFactor+min(vr*.35,.18)));}`)
     .replace('#include <aomap_fragment>',`float occ=mix(.18,1.,vAo)*mix(1.,.62,sn.a);reflectedLight.indirectDiffuse*=occ;reflectedLight.indirectSpecular*=occ*occ;reflectedLight.directSpecular*=mix(1.,.5,sn.a);
 {float nv=saturate(dot(normal,normalize(vViewPosition)));float f=pow(1.-nv,3.);reflectedLight.indirectSpecular+=f*occ*vec3(.02,.09,.10)*(1.-vMk.z);}`)
     .replace('#include <emissivemap_fragment>',`{float s=vInfo.x,front=smoothstep(0.,1.2,uHeat*5.2-(s-11.)*.8);float nk=smoothstep(10.6,12.2,s)*smoothstep(-.35,.55,vInfo.y)*vMk.x*front;nk=max(nk,vMk.z*smoothstep(.55,1.,uHeat)*1.3);
 float fl=.75+.25*sin(s*9.-uTime*13.)*sin(uTime*7.3+vInfo.y*4.);totalEmissiveRadiance+=vec3(1.,.21,.03)*(pow(sn.a,1.6)*9.+.22)*nk*uHeat*fl;}`);
  };return m}
