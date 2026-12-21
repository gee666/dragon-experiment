import * as THREE from 'three';import {BI,V} from './rig.mjs';import {MIR} from './loader.js';import layout from './data/horns.json';
// Curved, tapering keratin: horns, crest blades, claws, teeth. aH = (t along, angle, type, random)
const TYPE={horn:0,crest:1,spike:2,claw:3,tooth:4};
export function hornGeometry(filter=()=>true){
  const P=[],N=[],H=[],BIx=[],BW=[],I=[],L=[];
  for(const h of layout){if(!filter(h))continue;for(const m of h.mid?[1]:[1,-1]){
    const F=v=>[v[0],v[1],v[2]*m],a=F(h.a),b=F(h.b),big=h.type==='horn'||h.type==='claw';const seg=h.len>1?64:h.len>.5?36:big?18:h.type==='tooth'?9:12,rad=h.len>.5?22:h.type==='tooth'?9:14;
    let wt=h.w||[[BI[h.bone],1]];wt=wt.slice().sort((x,y)=>y[1]-x[1]).slice(0,4);const ws=wt.reduce((s,q)=>s+q[1],0);
    let c=F(h.p);const base=P.length/3;let side=V.norm(V.cross(a,b));if(V.len(V.cross(a,b))<1e-3)side=[0,0,1];const rnd=Math.abs(Math.sin(h.p[0]*91.7+h.p[1]*47.3+h.p[2]*13.1+m))%1;
    for(let i=0;i<=seg;i++){const t=i/seg;const T=V.norm(V.mix(a,b,t));if(i)c=V.add(c,V.mul(T,h.len/seg));
      const U=V.cross(side,T);let r;
      if(h.type==='horn'){r=h.r*Math.pow(1-t,.72)*(1-.10*t);r*=1+(.055*(1-t))*Math.pow(.5+.5*Math.sin(t*h.len*36+rnd*6),2.)+.02*Math.sin(t*17+rnd*9);r*=Math.min(1,.5+t/.10*.5)}
      else if(h.type==='claw')r=h.r*Math.pow(1-t,.62)*(1+.18*Math.sin(Math.min(1,t*2.2)*3.1416));
      else if(h.type==='tooth')r=h.r*Math.pow(1-t,.6);
      else r=h.r*Math.pow(1-t,.78);
      if(i===seg)r=h.r*.012;
      for(let k=0;k<=rad;k++){const an=k/rad*Math.PI*2,cu=Math.cos(an),sw=Math.sin(an);const keel=h.type==='claw'&&cu<0?.82:h.type==='crest'?(1+.25*Math.pow(Math.abs(cu),6)):1;
        const o=V.add(V.mul(U,cu*r*keel),V.mul(side,sw*r*h.f));P.push(c[0]+o[0],c[1]+o[1],c[2]+o[2]);
        const n=V.norm(V.add(V.add(V.mul(U,cu),V.mul(side,sw/h.f)),V.mul(T,h.r/h.len)));N.push(...n);H.push(t,an,TYPE[h.type],rnd);
        for(let q=0;q<4;q++){const w=wt[q];BIx.push(w?(m<0?MIR[w[0]]:w[0]):0);BW.push(w?w[1]/ws:0)}L.push(h.len)}}
    const w=rad+1;for(let i=0;i<seg;i++)for(let k=0;k<rad;k++){const p=base+i*w+k;I.push(p,p+1,p+w,p+1,p+w+1,p+w)}
  }}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('aH',new THREE.Float32BufferAttribute(H,4));g.setAttribute('aLen',new THREE.Float32BufferAttribute(L,1));
  g.setAttribute('skinIndex',new THREE.Uint8BufferAttribute(BIx,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(BW,4));g.setIndex(I);
  // fix winding against normals
  const ix=g.index.array,p=g.attributes.position.array,n=g.attributes.normal.array;for(let i=0;i<ix.length;i+=3){const[A,B,C]=[ix[i]*3,ix[i+1]*3,ix[i+2]*3];const u=[p[B]-p[A],p[B+1]-p[A+1],p[B+2]-p[A+2]],v=[p[C]-p[A],p[C+1]-p[A+1],p[C+2]-p[A+2]],c=V.cross(u,v);if(c[0]*(n[A]+n[B])+c[1]*(n[A+1]+n[B+1])+c[2]*(n[A+2]+n[B+2])<0){const t=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=t}}
  return g}
