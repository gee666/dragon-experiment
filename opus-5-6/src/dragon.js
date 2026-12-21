import * as THREE from 'three';import {BONES,BP,FINGERS,V as VV,HEAD_SCALE,HEAD_PITCH,headToBody,jawToHead,SPINE} from './rig.mjs';
import {RB,RI,MIR,decode,skinGeometry} from './loader.js';import {bakeSkin,skinMaterial,skinU} from './skin.js';import {hornGeometry} from './horns.js';import {Wing,wingTextures,wingMaterial,wingU} from './membrane.js';import noise from './noise.glsl';
import hv from './data/head.vtx';import hi from './data/head.idx';import hm from './data/head.json';import bv from './data/body.vtx';import bi from './data/body.idx';import bm from './data/body.json';
const V3=THREE.Vector3,Q=THREE.Quaternion,M4=THREE.Matrix4;const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t;
const X=new V3(1,0,0),Y=new V3(0,1,0),Z=new V3(0,0,1);
const N=a=>new V3(...a).normalize();
// wing poses for the right wing: humerus, forearm, four fingers, plane normal, curl
const POSE={
  fold:{h:[-.78,.42,.46],f:[.70,.70,.12],d:[[-.80,-.58,.10],[-.86,-.50,.07],[-.91,-.41,.05],[-.95,-.30,.03]],n:[.10,.10,1],c:[.10,.05]},
  ready:{h:[-.52,.62,.60],f:[.42,.72,.56],d:[[-.02,.80,.62],[-.48,.62,.68],[-.80,.25,.62],[-.92,-.26,.42]],n:[.42,-.34,.84],c:[-.13,.05]},
  spread:{h:[-.30,.44,.86],f:[.30,.42,.86],d:[[.06,.34,.94],[-.42,.28,.90],[-.78,.12,.66],[-.95,-.10,.36]],n:[.10,-.94,.32],c:[-.15,.07]},
};
const PK=o=>({h:N(o.h),f:N(o.f),d:o.d.map(N),n:N(o.n),c:o.c.slice()});for(const k in POSE)POSE[k]=PK(POSE[k]);
const blendPose=(a,b,t)=>({h:a.h.clone().lerp(b.h,t).normalize(),f:a.f.clone().lerp(b.f,t).normalize(),d:a.d.map((v,i)=>v.clone().lerp(b.d[i],t).normalize()),n:a.n.clone().lerp(b.n,t).normalize(),c:[mix(a.c[0],b.c[0],t),mix(a.c[1],b.c[1],t)]});
const basis=(d,n)=>{const x=d.clone(),z=n.clone().addScaledVector(d,-n.dot(d)).normalize(),y=z.clone().cross(x);return new Q().setFromRotationMatrix(new M4().makeBasis(x,y,z))};
export class Dragon{
  constructor(){this.group=new THREE.Group();this.time=0;this.rest=RB.map(b=>new V3(...b.pos));this.parent=RB.map((b,i)=>b.parent===null?-1:(b.s<0&&BONES[RI[b.parent]]?.side?MIR[RI[b.parent]]:RI[b.parent]));
    this.world=RB.map(()=>new M4());this.q=RB.map(()=>new Q());this.wq=RB.map(()=>new Q());this.wp=RB.map(()=>new V3());this.scale=RB.map(()=>new V3(1,1,1));
    this.st={heat:0,jaw:0,flap:0,spread:0,fold:0,crouch:0,rear:0,neckBack:0,neckFwd:0,roar:0,lookY:0,lookP:0,shake:0,lean:0,blink:0,tail:1};this.phase=0;
    this.look=new V3(9,4,9);this.fire=0;this.wn=[new V3(),new V3()];
    this.restBasis={h:basis(new V3(...VV.sub(BP('wf'),BP('wh'))).normalize(),N([.1,-.5,.85])),};this.jx=0;this.eyeT=new V3();this.nextBlink=2;}
  async load(ren,tier,progress){
    const H=await decode(hv,hi,hm),B=await decode(bv,bi,bm);const hg=skinGeometry(H),bg=skinGeometry(B);await progress('Painting scales');
    const ht=bakeSkin(ren,hg,tier.head,true);await progress('Painting scales');const bt=bakeSkin(ren,bg,tier.body,false);await progress('Stretching wings');
    this.bones=RB.map(()=>{const b=new THREE.Bone();b.matrixAutoUpdate=false;b.matrixWorldAutoUpdate=false;return b});
    this.skel=new THREE.Skeleton(this.bones,this.rest.map(p=>new M4().makeTranslation(-p.x,-p.y,-p.z)));
    const mk=(g,m)=>{const s=new THREE.SkinnedMesh(g,m);s.bind(this.skel,new M4());s.frustumCulled=false;s.castShadow=s.receiveShadow=true;this.group.add(s);return s};
    this.head=mk(hg,skinMaterial(ht));this.body=mk(bg,skinMaterial(bt));this.horns=mk(hornGeometry(),hornMaterial());
    const wt=wingTextures(ren,tier.wing),wm=wingMaterial(wt);this.wings=[1,-1].map(s=>{const w=new Wing(s,wm);this.group.add(w.mesh);return w});
    this.buildEyes();this.buildTongue();
    this.restF=FINGERS.map(f=>N(f.d));this.restN=this.restF[0].clone().cross(this.restF[3]).normalize();if(this.restN.x<0&&this.restN.y>0)this.restN.negate();
    this.update(1/60);
  }
  buildEyes(){const R=.094*HEAD_SCALE;const mat=new THREE.MeshPhysicalMaterial({roughness:.04,clearcoat:1,clearcoatRoughness:.02,specularIntensity:1});this.eyeU={uPupil:{value:.25},uGlow:{value:.0},uCam:{value:new V3()}};
    mat.onBeforeCompile=s=>{Object.assign(s.uniforms,this.eyeU);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>','#include <begin_vertex>\nvL=normalize(position);');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vL;uniform float uPupil,uGlow;${noise}`).replace('#include <color_fragment>',`
 vec3 L=normalize(vL);float r=acos(clamp(L.z,-1.,1.));float an=atan(L.y,L.x);float R=.98;float k=r/R;vec2 p=L.xy;
 float slit=length(vec2(p.x/(.035+uPupil*.30),p.y/.72));float fib=vn(vec3(an*17.,k*3.5,1.))*.55+vn(vec3(an*46.,k*7.,5.))*.45;
 vec3 iris=mix(vec3(.95,.42,.02),vec3(.60,.07,.005),smoothstep(.25,.95,k+.25*(fib-.5)));iris=mix(iris,vec3(1.,.66,.08),smoothstep(1.55,1.02,slit)*.8);iris*=.42+1.05*fib;iris*=smoothstep(1.02,.86,k);
 vec3 scl=vec3(.055,.028,.016)*(.5+vn(L*22.));vec3 c=mix(iris,scl,smoothstep(.94,1.05,k));c*=smoothstep(.90,1.08,slit);c*=mix(.16,1.,smoothstep(.52,.02,L.y))*mix(.45,1.,smoothstep(-.6,-.2,L.y));diffuseColor.rgb=c;`)
       .replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=diffuseColor.rgb*(.05+uGlow*1.8);`)};
    this.eyes=[1,-1].map(s=>{const m=new THREE.Mesh(new THREE.SphereGeometry(R,48,32),mat);m.matrixAutoUpdate=false;m.receiveShadow=true;m.userData={s,rest:new V3(...headToBody([.565,.198,.176*s]))};this.group.add(m);return m});
    const lm=new THREE.MeshStandardMaterial({color:new THREE.Color(.022,.026,.022),roughness:.42,side:THREE.DoubleSide});
    this.lids=[];for(const s of[1,-1])for(const up of[1,-1]){const g=new THREE.SphereGeometry(R*1.035,32,14,0,Math.PI*2,0,Math.PI*.5);const m=new THREE.Mesh(g,lm);m.matrixAutoUpdate=false;m.userData={s,up,rest:new V3(...headToBody([.565,.198,.176*s]))};this.group.add(m);this.lids.push(m)}}
  buildTongue(){const pts=[[.18,-.20],[.4,-.185],[.65,-.165],[.9,-.150],[1.08,-.150],[1.20,-.165],[1.27,-.18]],wd=[.10,.115,.108,.092,.072,.046,.012],P=[],I=[],n=16,SI=[],SW=[];
    const cv=new THREE.CatmullRomCurve3(pts.map(p=>new V3(p[0],p[1],0)));const S=30;for(let i=0;i<=S;i++){const t=i/S,c=cv.getPoint(t),T=cv.getTangent(t),k=t*(wd.length-1),a=Math.min(wd.length-2,k|0),w=mix(wd[a],wd[a+1],k-a);for(let j=0;j<=n;j++){const g=j/n*Math.PI*2,x=Math.cos(g),y=Math.sin(g);let h=y*.030*Math.sqrt(w/.1);if(y>0)h-=.018*Math.exp(-x*x*22);const q=headToBody(jawToHead([c.x-T.y*h,c.y+T.x*h,x*w]));P.push(...q);SI.push(RI.jaw,0,0,0);SW.push(1,0,0,0)}}
    for(let i=0;i<S;i++)for(let j=0;j<n;j++){const a=i*(n+1)+j;I.push(a,a+1,a+n+1,a+1,a+n+2,a+n+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('skinIndex',new THREE.Uint8BufferAttribute(SI,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(SW,4));g.setIndex(I);g.computeVertexNormals();
    const m=new THREE.SkinnedMesh(g,new THREE.MeshPhysicalMaterial({color:new THREE.Color(.27,.05,.035),roughness:.38,clearcoat:.35,clearcoatRoughness:.25,side:THREE.DoubleSide}));m.bind(this.skel,new M4());m.frustumCulled=false;m.receiveShadow=true;this.group.add(m);this.tongue=m}
  pos(n){return this.wp[RI[n]].clone()}
  mat(i){this.world[i].compose(this.wp[i],this.wq[i],new V3(1,1,1))}
  // forward kinematics for one bone from its local rotation
  fk(i){const p=this.parent[i];if(p<0)return;this.wq[i].copy(this.wq[p]).multiply(this.q[i]);this.wp[i].copy(this.rest[i]).sub(this.rest[p]).applyQuaternion(this.wq[p]).add(this.wp[p])}
  ik(up,lo,end,target,pole){ // two-bone solve, rotations relative to rest directions
    const A=this.wp[up],l1=this.rest[lo].distanceTo(this.rest[up]),l2=this.rest[end].distanceTo(this.rest[lo]);const d=target.clone().sub(A);const L=clamp(d.length(),Math.abs(l1-l2)+.02,(l1+l2)*.999);d.normalize();
    const a=Math.acos(clamp((l1*l1+L*L-l2*l2)/(2*l1*L),-1,1));const pl=pole.clone().addScaledVector(d,-pole.dot(d)).normalize();const knee=A.clone().addScaledVector(d,Math.cos(a)*l1).addScaledVector(pl,Math.sin(a)*l1),fin=A.clone().addScaledVector(d,L);
    const rd1=this.rest[lo].clone().sub(this.rest[up]).normalize(),rd2=this.rest[end].clone().sub(this.rest[lo]).normalize(),rp=this.rest[lo].clone().sub(this.rest[up].clone().add(this.rest[end]).multiplyScalar(.5));
    const nrm=(d,p)=>p.clone().addScaledVector(d,-p.dot(d)).normalize();
    const d1=knee.clone().sub(A).normalize(),d2=fin.clone().sub(knee).normalize();
    this.wq[up].copy(basis(d1,nrm(d1,pl))).multiply(basis(rd1,nrm(rd1,rp)).invert());this.wq[lo].copy(basis(d2,nrm(d2,pl))).multiply(basis(rd2,nrm(rd2,rp)).invert());this.wp[lo].copy(knee);this.wp[end].copy(fin)}
  update(dt){
    this.time+=dt;const t=this.time,s=this.st,q=this.q;const br=Math.sin(t*1.25),br2=Math.sin(t*1.25-.6);
    const E=(n,x,y,z)=>q[RI[n]].setFromEuler(new THREE.Euler(x,y,z,'YZX'));
    // ---- flap driving
    this.phase+=dt*(5.4)*Math.min(1,s.flap*1.4);const ph=this.phase,fa=s.flap;const stroke=Math.sin(ph),lift=fa*(-Math.cos(ph-.5));
    // ---- root
    const r=RI.hips;const by=-s.crouch*.42+br*.014+lift*.10-s.rear*.05;this.wp[r].set(-1.6-s.crouch*.12-s.rear*.22+s.lean*.25,2.55+by,0);
    this.wq[r].setFromEuler(new THREE.Euler(.012*Math.sin(t*.6),.02*Math.sin(t*.37),s.rear*.50-s.crouch*.03+lift*.025+s.lean*-.05));
    E('sp1',0,.012*Math.sin(t*.45),.02*br+s.rear*.07);E('sp2',0,.012*Math.sin(t*.45),.012*br+s.rear*.05-s.crouch*.02);E('chest',.01*Math.sin(t*.5),0,.02*br2+s.roar*.05-lift*.03);
    for(const n of['sp1','sp2','chest'])this.fk(RI[n]);
    // ---- neck: rest curve + look + action
    const ch=RI.chest,sway=(k)=>Math.sin(t*.52+k)*.022+Math.sin(t*.23+k*1.7)*.03;
    const yaw=s.lookY,pit=s.lookP;const jt=(s.shake)*(Math.sin(t*47)*.5+Math.sin(t*31+1)*.5);
    const back=[.16,.20,.16,.02,-.14,-.22],fwd=[-.20,-.24,-.20,-.02,.22,.32],rise=[-.13,-.10,-.05,0,.04,.06];
    for(let i=0;i<6;i++){const w=[.10,.12,.15,.17,.18,.14][i];E('n'+i,0,yaw*w*1.1+sway(i*.5)*.8,pit*w*.7+back[i]*s.neckBack+fwd[i]*s.neckFwd-rise[i]*s.roar*1.2+.012*br2*(i-2)-s.rear*.085+jt*.008+(s.crouch*.02));this.fk(RI['n'+i])}
    E('head',yaw*.10+.05*Math.sin(t*.31)+jt*.018*s.roar,yaw*.26+jt*.012,pit*.45-s.neckBack*.12+s.neckFwd*.16+s.roar*.22-s.rear*.10+.02*Math.sin(t*.71)+jt*.014);this.fk(RI.head);
    const jaw=-.215+s.jaw*.52+.014*br;E('jaw',0,0,-jaw-.02*jt*s.roar);this.fk(RI.jaw);
    // ---- tail
    for(let i=0;i<12;i++){const k=i/11;const wv=Math.sin(t*.85-i*.42)*(.022+.05*k)*s.tail+Math.sin(t*.37-i*.25)*.035;const curl=.05+.10*ss(.25,1,k);
      E('t'+i,0,-(curl+wv)*1-.03*fa*Math.sin(ph-i*.35),(i<3?.030:-.006)*1+.012*Math.sin(t*.7-i*.5)*s.tail-lift*.03*(1-k)-s.rear*(i<4?-.115:.0)+(i>7?-.045*(1+.6*Math.sin(t*.9-i*.6)):0)+s.crouch*(i<4?.03:0));this.fk(RI['t'+i])}
    // ---- legs
    const foot=[['fu','fl','fh','ft'],['hu','hl','hh','ht']];
    for(const m of[1,-1]){const sf=m<0?'_':'';
      for(let k=0;k<2;k++){const[u,l,h,o]=foot[k].map(n=>RI[n+sf]);const pr=k?r:ch;this.q[u].identity();this.wq[u].copy(this.wq[pr]);this.fk(u);
        // feet are staggered so the stance is not mirror perfect
        const off=k?new V3(m>0?.10:-.42,0,.06*m):new V3(m>0?.20:-.26,0,.04*m);const yw=(k?-.14:-.10)*m+(m<0&&!k?.0:0);let lift_=0,fl=0;
        if(!k&&s.rear>0){const g=s.rear;off.x+=g*.10;lift_=g*(2.05+.22*Math.sin(t*2.6+m));off.z+=m*g*.05;fl=g}
        const ball=this.rest[o].clone().add(off);ball.y+=lift_;const fq=new Q().setFromEuler(new THREE.Euler(0,yw,-fl*1.15+(k?0:0)));
        const tilt=k?(-s.crouch*.12+s.rear*.10):(-s.crouch*.16+s.lean*-.1);const mq=new Q().setFromEuler(new THREE.Euler(0,yw,tilt+fl*-.55));
        const ank=this.rest[h].clone().sub(this.rest[o]).applyQuaternion(mq).add(ball);
        const pole=k?new V3(1,.18,.32*m):new V3(-1,.0,.22*m);this.ik(u,l,h,ank,pole);this.wq[h].copy(mq);this.wq[o].copy(fq);this.wp[o].copy(this.rest[o]).sub(this.rest[h]).applyQuaternion(mq).add(this.wp[h])}
    }
    // ---- wings
    let P=blendPose(POSE.ready,POSE.spread,s.spread);if(s.fold>0)P=blendPose(P,POSE.fold,s.fold);if(fa>.001){P=blendPose(P,POSE.spread,fa*.92)}
    const rec=Math.max(0,Math.cos(ph))*fa; // upstroke: wing partly closes
    if(rec>0){const F=blendPose(P,POSE.fold,rec*.26);P.f=F.f;P.d=F.d}
    const cq=this.wq[ch];const idle=Math.sin(t*.9)*.02+Math.sin(t*2.3)*.006*(1-s.fold);
    for(const m of[1,-1]){const sf=m<0?'_':'';const mir=v=>{const o=v.clone();o.z*=m;return o};
      const amp=fa;const roll=(lag,g)=>-(Math.sin(ph-lag)*g*amp+.10*amp)-idle*(1+lag*2)-s.roar*.10; // about body axis, negative lifts the right wing
      const RX=(v,a)=>v.clone().applyAxisAngle(X,a);
      const h=RX(P.h,roll(0,.62)),f=RX(P.f,roll(.28,.78)),nF=RX(P.n,roll(.28,.78)),nD=RX(P.n,roll(.6,.92));
      const set=(n,dir,nor,rd,rn)=>{const i=RI[n+sf];const tq=basis(dir,nor).multiply(basis(rd,rn).invert());if(m<0){tq.x*=-1;tq.y*=-1}this.wq[i].copy(cq).multiply(tq);const p=this.parent[i];this.wp[i].copy(this.rest[i]).sub(this.rest[p]).applyQuaternion(this.wq[p]).add(this.wp[p])};
      const rh=new V3(...VV.sub(BP('wf'),BP('wh'))).normalize(),rf=new V3(...VV.sub(BP('ww'),BP('wf'))).normalize();
      set('wh',h,RX(P.n,roll(0,.62)),rh,this.restN);set('wf',f,nF,rf,this.restN);set('ww',P.d[0].clone().add(P.f).normalize().applyAxisAngle(X,roll(.45,.85)),nD,this.restF[0].clone().add(rf).normalize(),this.restN);
      for(let i=0;i<4;i++){let d=RX(P.d[i],roll(.6+i*.05,.92));let nn=nD.clone();const load=Math.cos(ph-.5)*fa; // tips bend against the air
        for(let j=0;j<3;j++){if(j){const ax=nn.clone();d=d.clone().applyAxisAngle(ax,(P.c[0]*(1-.35*i))*(1));const bx=d.clone().cross(nn).normalize();const a=P.c[1]*.8+load*.13;d.applyAxisAngle(bx,a);nn.applyAxisAngle(bx,a)}set(`f${i}${j}`,d,nn,this.restF[i],this.restN)}}
      this.wn[m>0?0:1].copy(mir(nD)).applyQuaternion(cq)}
    for(let i=0;i<RB.length;i++)this.mat(i);
    // breathing swells the rib cage without moving its children
    const S=new M4();for(let i=0;i<RB.length;i++){const b=this.bones[i];b.matrixWorld.copy(this.world[i]);if(i===RI.sp2||i===RI.chest||i===RI.sp1){const e=1+.012*br+.03*s.neckBack;S.makeScale(1,e,1+.018*br+.04*s.neckBack);b.matrixWorld.multiply(S)}}
    const wind=1+fa*1.6;const st={time:t,normal:this.wn,billow:mix(-.55,-.18,s.fold)-fa*Math.cos(ph-.35)*-.0-(fa>0?fa*Math.cos(ph-.2)*1.05:0)-.10*Math.sin(t*1.3),wind};for(const w of this.wings)w.update(this,st);
    // ---- eyes
    this.nextBlink-=dt;if(this.nextBlink<0){this.nextBlink=2.5+Math.random()*4.5;this.blinkT=0}if(this.blinkT!==undefined){this.blinkT+=dt/.26;if(this.blinkT>1)this.blinkT=undefined}
    const blink=Math.max(s.blink,this.blinkT!==undefined?Math.sin(Math.min(1,this.blinkT)*Math.PI):0);const HM=this.world[RI.head],hq=this.wq[RI.head];
    for(const e of this.eyes){const m=e.userData.s;const p=e.userData.rest.clone().sub(this.rest[RI.head]).applyMatrix4(HM);const out=new V3(.34,.02,m).normalize();const loc=this.look.clone().sub(p).applyQuaternion(hq.clone().invert()).normalize();const g=out.clone().lerp(loc,out.dot(loc)>.35?.55:.12).normalize();
      const q=new Q().setFromUnitVectors(Z,g);const zr=new Q().setFromAxisAngle(Z,-.12*m);e.matrix.compose(p,hq.clone().multiply(q).multiply(zr),new V3(1,1,1))}
    const squint=.24+.22*s.roar+.12*s.heat;
    for(const l of this.lids){const{s:m,up,rest}=l.userData;const p=rest.clone().sub(this.rest[RI.head]).applyMatrix4(HM);const c=clamp(blink+squint*(1-blink)*.55,0,1);
      // hemisphere pole turns from the back of the socket toward the front
      const ang=mix(up>0?.62:.75,up>0?.0+.06:.02,c);const ax=N([.95,-.29,-.22*m*0]);const pole=new V3(.0,up,0).applyAxisAngle(ax,0);const outv=new V3(.10,0,m).normalize();const d=pole.multiplyScalar(Math.cos(ang*1.35)).addScaledVector(outv,-Math.sin(ang*1.35)).normalize();
      l.matrix.compose(p,hq.clone().multiply(new Q().setFromUnitVectors(Y,d)),new V3(1,1,1))}
    skinU.uHeat.value=s.heat;skinU.uTime.value=t;this.eyeU.uGlow.value=.25*s.roar+s.heat*.8;this.eyeU.uPupil.value=mix(.22,.05,Math.max(s.heat,s.roar));
    // mouth and nostril anchors
    const toW=(h,b)=>new V3(...h).sub(this.rest[b]).applyMatrix4(this.world[b]);this.mouth=toW(headToBody([.56,-.215,0]),RI.head);this.throat=toW(headToBody([.55,-.20,0]),RI.head);this.fireDir=new V3(Math.cos(HEAD_PITCH-.25),Math.sin(HEAD_PITCH-.25),0).applyQuaternion(hq);
    this.nostril=[1,-1].map(m=>toW(headToBody([1.47,.10,.17*m]),RI.head));this.fwd=X.clone().applyQuaternion(hq);
  }
}
function hornMaterial(){const m=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.4,clearcoat:.25,clearcoatRoughness:.35});
  m.onBeforeCompile=s=>{s.uniforms.uHeat=skinU.uHeat;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aH;attribute float aLen;varying vec4 vH;varying float vLn;varying vec3 vPp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvH=aH;vLn=aLen;vPp=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec4 vH;varying float vLn;varying vec3 vPp;${noise}\nfloat hgt;`).replace('#include <color_fragment>',`
 float t=vH.x,ty=vH.z;vec2 cs=vec2(cos(vH.y),sin(vH.y));float nn=fbm(vPp*14.+vH.w*9.);float st=vn(vec3(cs*7.,t*vLn*5.+vH.w*7.));float fi=vn(vec3(cs*26.,t*vLn*9.));
 vec3 c;if(ty>3.5){c=mix(vec3(.42,.27,.12),vec3(.80,.70,.50),smoothstep(.12,.55,t+.2*(st-.5)));c*=.75+.35*fi;c=mix(c,vec3(.16,.05,.025),smoothstep(.20,.02,t));}
 else{float dark=ty<.5?smoothstep(.05,.75,t+.25*(nn-.5)):ty>2.5?smoothstep(.0,.5,t+.3*(nn-.5)):smoothstep(.0,.8,t);vec3 ba=ty<.5?vec3(.30,.205,.115):vec3(.20,.105,.045);vec3 ti=ty<.5?vec3(.030,.024,.020):vec3(.022,.017,.015);c=mix(ba,ti,dark);c*=.55+.9*st*.6+.45*fi;c*=.75+.5*nn;
  if(ty<.5)c*=.55+.45*smoothstep(.0,.5,.5+.5*sin(t*vLn*36.+vH.w*6.+st*1.5));c=mix(c*.35,c,smoothstep(.0,.09,t));if(ty>.5&&ty<2.5)c=mix(c,vec3(.33,.12,.04),smoothstep(.45,.1,t)*.45);}
 diffuseColor.rgb=c;hgt=st*.5+fi*.4+(ty<.5?.6*sin(t*vLn*36.+vH.w*6.+st*1.5):0.);`)
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=ty>3.5?.22:mix(.55,.28,smoothstep(.2,1.,t))+.25*(fi-.5);')
     .replace('#include <normal_fragment_maps>',`{vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);float hx=dFdx(hgt),hy=dFdy(hgt);float am=ty>3.5?.0008:.0015;vec3 r1=cross(dy,normal),r2=cross(normal,dx);float de=dot(dx,r1);vec3 g=sign(de)*(hx*r1+hy*r2)*am;normal=normalize(abs(de)*normal-g*min(1.,1.));}`)
  };return m}
