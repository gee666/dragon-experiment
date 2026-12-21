import * as THREE from 'three';import {FINGERS,FJ,WR,V,BP} from './rig.mjs';import {RI} from './loader.js';import noise from './noise.glsl';
// Wing skin. Recomputed every frame from the posed arm, fingers and flank.
const A2=3;const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// ---- texture: 4 tiles (3 finger panels + arm panel) in one sheet
export function wingTextures(ren,size){
  const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,size,size);const H=size/2;
  const rnd=mulberry(77);x.lineCap='round';
  const vein=(px,py,a,len,w,depth,cl)=>{ // wandering, forking vessel
    let ax=px,ay=py,ang=a;const st=H/90;const n=len/st|0;for(let i=0;i<n;i++){const f=1-i/n*.55;ang+=(rnd()-.5)*.34;ang+=(a-ang)*.05;const bx=ax+Math.cos(ang)*st,by=ay+Math.sin(ang)*st;
      x.lineWidth=Math.max(.6,w*f);x.strokeStyle=`rgba(255,${Math.min(255,60+w*22)|0},0,${.35+.5*Math.min(1,w/6)})`;x.beginPath();x.moveTo(ax,ay);x.lineTo(bx,by);x.stroke();ax=bx;ay=by;
      if(depth>0&&rnd()<.075+.03*(4-depth))vein(ax,ay,ang+(rnd()<.5?-1:1)*(.45+rnd()*.6),(len-i*st)*(.35+rnd()*.45),w*f*.62,depth-1,cl);
      if(ax<cl[0]-4||ax>cl[0]+H+4||ay<cl[1]-4||ay>cl[1]+H+4)break}};
  for(let t=0;t<4;t++){const ox=(t&1)*H,oy=(t>>1)*H;x.save();x.beginPath();x.rect(ox,oy,H,H);x.clip();const cl=[ox,oy],k=size/2048;
    if(t<3){for(let i=0;i<9;i++){const y=oy+H*(.06+i*.102+rnd()*.03);vein(ox,y,.72+rnd()*.35,H*.75,5.5*k*(1.1-i*.05),4,cl);vein(ox+H,y+H*.04,Math.PI-.72-rnd()*.35,H*.75,5.5*k*(1.1-i*.05),4,cl)}}
    else{for(let i=0;i<10;i++){const u=ox+H*(.05+i*.1);vein(u,oy,Math.PI/2+(rnd()-.5)*.4,H*1.05,7*k,4,cl)}for(let i=0;i<5;i++)vein(ox+H,oy+H*(.15+i*.17),Math.PI*.82,H*.6,5*k,3,cl)}
    x.restore()}
  const vt=new THREE.CanvasTexture(c);vt.anisotropy=8;
  const fs=`precision highp float;in vec2 q;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;uniform sampler2D v;uniform float px;${noise}
  float V(vec2 u){return texture(v,u).r;}
  float ht(vec2 u){vec2 l=fract(u*2.);float ar=step(.5,u.x)*step(.5,1.-u.y); // canvas is flipped
   float w=fbm(vec3(u*vec2(26.,13.),3.));float cr=1.-abs(2.*vn(vec3(l*vec2(9.,46.)+w*5.,floor(u.y*2.)*7.+floor(u.x*2.)))-1.);
   float fine=1.-abs(2.*vn(vec3(u*vec2(210.,330.)+w*9.,1.))-1.);
   return textureLod(v,u,1.5).r*.9+pow(cr,3.)*.42+pow(fine,2.)*.13+w*.5;}
  void main(){vec2 u=q;float e=px*1.2;float h=ht(u),hx=ht(u+vec2(e,0)),hy=ht(u+vec2(0,e));vec2 g=vec2(h-hx,h-hy)*1.5;
   vec2 l=fract(vec2(u.x*2.,(1.-u.y)*2.));float tile=floor(u.x*2.)+2.*floor((1.-u.y)*2.);
   float ve=textureLod(v,u,.5).r,vb=textureLod(v,u,3.5).r;float n=fbm(vec3(u*9.,2.)),n2=fbm(vec3(u*34.,8.)),n3=vn(vec3(u*400.,4.));
   float edge=tile<2.5?min(l.x,1.-l.x):min(l.y*1.3,min(l.x,1.-l.x));float bone=smoothstep(.13,.0,edge);float rim=smoothstep(.965,.995,l.y);
   float thick=clamp(.20+.34*ve+.18*vb+.50*bone+.5*rim+.75*(n-.42)+.22*(n2-.5)+.38*smoothstep(.6,0.,l.y),0.,1.);
   vec3 thin=vec3(.25,.092,.046),dk=vec3(.030,.034,.028);vec3 c=mix(thin,dk,smoothstep(.12,.85,thick));c=mix(c,vec3(.12,.016,.012),ve*.85);c*=.62+.7*n2;c*=mix(.45,1.25,smoothstep(.30,.66,n));c*=.9+.2*n3;
   // small tears and wear holes near the trailing edge
   float al=1.;float d=1.-l.y;float hole=vn(vec3(l*vec2(15.,24.)+tile*13.,5.));if(d<.30)al=smoothstep(.055,.075,hole+.24*d*2.);
   o0=vec4(sqrt(c),al);o1=vec4(g*.5+.5,thick,.5+.5*(n2-.5));}`;
  const rt=new THREE.WebGLRenderTarget(size,size,{count:2,depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});rt.textures.forEach(t=>t.anisotropy=8);
  const m=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:'in vec3 position;out vec2 q;void main(){q=position.xy*.5+.5;gl_Position=vec4(position.xy,0,1);}',fragmentShader:fs,depthTest:false,uniforms:{v:{value:vt},px:{value:1/size}}});
  const s=new THREE.Scene(),me=new THREE.Mesh(new THREE.PlaneGeometry(2,2),m);me.frustumCulled=false;s.add(me);ren.setRenderTarget(rt);ren.render(s,new THREE.Camera());ren.setRenderTarget(null);m.dispose();vt.dispose();return rt.textures}
export const wingU={uSunV:{value:new THREE.Vector3(0,1,0)},uSunC:{value:new THREE.Color(1,1,1)},uFireV:{value:new THREE.Vector4()},uTrans:{value:1}};
export function wingMaterial([col,nrm]){
  const m=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.5,side:THREE.DoubleSide,alphaTest:.5,map:col,ior:1.45});m.shadowSide=THREE.DoubleSide;
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,{tN:{value:nrm},...wingU});
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aT;varying vec3 vT;varying vec2 vU;').replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvT=normalMatrix*aT;vU=uv;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D tN;uniform vec3 uSunV,uSunC;uniform vec4 uFireV;uniform float uTrans;varying vec3 vT;varying vec2 vU;float thick;')
     .replace('#include <map_fragment>','vec4 wc=texture2D(map,vU),wn=texture2D(tN,vU);diffuseColor=vec4(wc.rgb*wc.rgb,wc.a);thick=wn.z;')
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.42,.62,thick)+(wn.a-.5)*.25;')
     .replace('#include <normal_fragment_maps>',`{vec3 T=normalize(vT-normal*dot(vT,normal)),B=cross(normal,T);vec2 g=(wn.xy-.5)*2.;normal=normalize(normal+(T*g.x+B*g.y)*1.15);}`)
     .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
 {vec3 V=normalize(vViewPosition),L=uSunV;float side=-dot(normal,L);float sh=1.;
 #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  sh=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowIntensity,directionalLightShadows[0].shadowBias-.0015,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
 #endif
 vec3 tr=exp(-(thick*2.6+.12)*vec3(.80,2.15,3.7));float ph=.55+1.5*pow(saturate(dot(-V,L)),4.);
 reflectedLight.directDiffuse+=uSunC*tr*smoothstep(-.12,.65,side)*ph*sh*.215*uTrans;
 vec3 fd=uFireV.xyz+vViewPosition;float d2=dot(fd,fd);reflectedLight.directDiffuse+=vec3(1.,.36,.08)*tr*uFireV.w/(d2+2.)*.6;
 reflectedLight.indirectDiffuse+=tr*ambientLightColor*.0+tr*vec3(.10,.12,.15)*.35;}`)
  };return m}
// ---- geometry
const NU=16,NV=34,CU=30,CV=28,PU=16,PV=8;
export class Wing{
  constructor(side,mat){this.s=side;const P=[];const uv=[],I=[];this.panels=[];let base=0;const flip=side<0;
    const grid=(nu,nv,tile,type)=>{for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu,v=j/nv;uv.push(((tile&1)+.004+u*.992)/2,1-((tile>>1)+.004+v*.992)/2);P.push(0,0,0)}
      for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=base+j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1;flip?I.push(a,b,c,b,d,c):I.push(a,c,b,b,c,d)}this.panels.push({base,nu,nv,type});base+=(nu+1)*(nv+1)};
    grid(NU,NV,0,0);grid(NU,NV,1,1);grid(NU,NV,2,2);grid(CU,CV,3,3);grid(PU,PV,3,4);
    const g=this.g=new THREE.BufferGeometry();this.p=new Float32Array(P);this.n=new Float32Array(P.length);this.t=new Float32Array(P.length);
    g.setAttribute('position',new THREE.BufferAttribute(this.p,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('normal',new THREE.BufferAttribute(this.n,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('aT',new THREE.BufferAttribute(this.t,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(I);
    this.mesh=new THREE.Mesh(g,mat);this.mesh.frustumCulled=false;this.mesh.castShadow=this.mesh.receiveShadow=true;
    const sf=side<0?'_':'';this.F=FINGERS.map((_,i)=>[0,1,2].map(j=>RI[`f${i}${j}`+sf]));this.rest=FINGERS.map(f=>f);this.sf=sf;
    // flank attachment, in rest space, bound to torso bones
    this.flank=[[.02,3.42,.42,'chest'],[-.25,3.05,.56,'sp2'],[-.62,2.74,.56,'sp1'],[-1.05,2.62,.50,'sp1'],[-1.55,2.62,.50,'hips'],[-2.05,2.60,.42,'hips']].map(q=>({p:new THREE.Vector3(q[0],q[1],q[2]*side),b:RI[q[3]]}));
    this.neck={p:new THREE.Vector3(.98,3.42,.40*side),b:RI.chest};
  }
  update(sk,st){ // sk.M(i): bone world matrix; sk.R(i): rest position
    const s=this.s,p=this.p,v3=()=>new THREE.Vector3();const T=st.time;
    const bonePt=(b,rest)=>rest.clone().sub(sk.rest[b]).applyMatrix4(sk.world[b]);
    // finger centre lines, sampled at NV+1
    const fin=this.F.map((bs,i)=>{const f=FINGERS[i],d=new THREE.Vector3(f.d[0],f.d[1],f.d[2]*s),w=new THREE.Vector3(WR[0],WR[1],WR[2]*s);const key=[0,.19,.38,.54,.70,.85,1].map(t=>{const b=t<.38?0:t<.70?1:2;return bonePt(bs[b],w.clone().addScaledVector(d,t*f.L))});
      key[2]=key[2];const cv=new THREE.CatmullRomCurve3(key);const o=[];for(let j=0;j<=NV;j++)o.push(cv.getPoint(j/NV));return o});
    const W=fin[0][0],wn=st.normal[s>0?0:1];
    const billow=st.billow;const tmp=v3(),B=v3();
    for(const pn of this.panels){const{base,nu,nv,type}=pn;
      if(type<3){const A=fin[type],C=fin[type+1];const full=[.62,.86,1.02][type]; // spread angle at full extension
        for(let j=0;j<=nv;j++){const v=j/nv;const wd=A[j].distanceTo(C[j]),restW=full*v*5.4;const slack=Math.max(0,restW-wd);
          for(let i=0;i<=nu;i++){const u=i/nu,sc=4*u*(1-u),k=(base+j*(nu+1)+i)*3;
            const cut=1-(.215+.02*Math.sin(u*19+type*2))*Math.pow(sc,.8)*v; const jj=v*cut*NV,j0=Math.min(NV-1,jj|0),f=jj-j0;
            const ax=A[j0].x+(A[j0+1].x-A[j0].x)*f,ay=A[j0].y+(A[j0+1].y-A[j0].y)*f,az=A[j0].z+(A[j0+1].z-A[j0].z)*f,cx=C[j0].x+(C[j0+1].x-C[j0].x)*f,cy=C[j0].y+(C[j0+1].y-C[j0].y)*f,cz=C[j0].z+(C[j0+1].z-C[j0].z)*f;
            const fl=Math.sin(T*6.2+v*9-u*5+type*1.7)*.035*v*v*sc*st.wind;
            const fold=Math.sin(u*Math.PI*4)*slack*.055+Math.sin(u*Math.PI*2+.6)*slack*.05;
            const o=sc*(wd*.13*billow-slack*.20)*Math.min(1,v*2.2)+fl+fold;
            p[k]=ax+(cx-ax)*u+wn.x*o;p[k+1]=ay+(cy-ay)*u+wn.y*o-slack*sc*.05;p[k+2]=az+(cz-az)*u+wn.z*o}}
      }else if(type===3){
        const S=bonePt(this.flank[0].b,this.flank[0].p),E=sk.pos('wf'+this.sf),Wr=sk.pos('ww'+this.sf),Fl=this.flank.map(q=>bonePt(q.b,q.p));
        const side=new THREE.CatmullRomCurve3(Fl),lp=new THREE.CatmullRomCurve3([S,sk.pos('wh'+this.sf).lerp(E,.5),E,E.clone().lerp(Wr,.5),Wr]);
        const tip=fin[3][NV],hip=Fl[5];const top=[],bot=[],lft=[],rgt=[];const mid=hip.clone().add(tip).multiplyScalar(.5);const ctr=E.clone().add(Wr).multiplyScalar(.5);
        for(let i=0;i<=nu;i++){const u=i/nu;top.push(lp.getPoint(u));const b=hip.clone().lerp(tip,u);const sc=4*u*(1-u);b.lerp(ctr,.24*Math.pow(sc,.8));bot.push(b)}
        for(let j=0;j<=nv;j++){lft.push(side.getPoint(j/nv));rgt.push(fin[3][Math.round(j/nv*NV)])}
        const span=hip.distanceTo(tip),slack=Math.max(0,5.9-span);
        for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu,v=j/nv,k=(base+j*(nu+1)+i)*3;const a=top[i],b=bot[i],l=lft[j],r=rgt[j],c=(1-u)*(1-v),d=u*(1-v),e=(1-u)*v,f=u*v;const su=4*u*(1-u),sv=Math.sin(Math.min(1,v*1.0)*Math.PI*.62);
          const fold=(Math.sin(u*Math.PI*6+v*1.5)*.028+Math.sin(u*Math.PI*3)*.05)*slack*v*su;const o=su*sv*(billow*.42-slack*.10)+fold+Math.sin(T*4.6+u*8-v*4)*.03*v*su*st.wind;
          for(let q=0;q<3;q++){const x='xyz'[q];p[k+q]=(1-v)*a[x]+v*b[x]+(1-u)*l[x]+u*r[x]-(c*S[x]+d*Wr[x]+e*hip[x]+f*tip[x])+wn[x]*o}}
      }else{ // propatagium, leading edge
        const N=bonePt(this.neck.b,this.neck.p),E=sk.pos('wf'+this.sf),Wr=sk.pos('ww'+this.sf),Sh=sk.pos('wh'+this.sf);const lp=new THREE.CatmullRomCurve3([Sh,Sh.clone().lerp(E,.5),E,E.clone().lerp(Wr,.5),Wr]);
        for(let i=0;i<=nu;i++){const u=i/nu,a=lp.getPoint(u),b=N.clone().lerp(Wr,u);const sc=4*u*(1-u);b.lerp(E,.30*sc);for(let j=0;j<=nv;j++){const v=j/nv,k=(base+j*(nu+1)+i)*3;const o=billow*.10*sc*Math.sin(v*Math.PI);p[k]=a.x+(b.x-a.x)*v+wn.x*o;p[k+1]=a.y+(b.y-a.y)*v+wn.y*o;p[k+2]=a.z+(b.z-a.z)*v+wn.z*o}}
      }
      // normals and tangents from the grid
      const w=nu+1,n=this.n,t=this.t,sg=s;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const k=(base+j*w+i)*3,a=(base+j*w+Math.max(0,i-1))*3,b=(base+j*w+Math.min(nu,i+1))*3,jj=type<3?Math.max(1,j):j,c=(base+Math.max(0,jj-1)*w+i)*3,d=(base+Math.min(nv,jj+1)*w+i)*3;
        let ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2];const vx=p[d]-p[c],vy=p[d+1]-p[c+1],vz=p[d+2]-p[c+2];
        if(type<3&&j===0){const q=(base+w+0)*3,r=(base+w+nu)*3;ux=p[r]-p[q];uy=p[r+1]-p[q+1];uz=p[r+2]-p[q+2]}
        let nx=(vy*uz-vz*uy)*sg,ny=(vz*ux-vx*uz)*sg,nz=(vx*uy-vy*ux)*sg;const l=Math.hypot(nx,ny,nz)||1;n[k]=nx/l;n[k+1]=ny/l;n[k+2]=nz/l;const m=Math.hypot(ux,uy,uz)||1;t[k]=ux/m;t[k+1]=uy/m;t[k+2]=uz/m}
    }
    const g=this.g.attributes;g.position.needsUpdate=g.normal.needsUpdate=g.aT.needsUpdate=true;
  }
}
