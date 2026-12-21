import * as THREE from 'three';
import {MeshoptDecoder} from 'meshoptimizer/decoder';
import {BONES,BI} from './rig.mjs';
// runtime bone order: every rest bone, then the mirrored copy of each side bone
export const RB=BONES.map(b=>({...b,s:1}));export const MIR=BONES.map((b,i)=>i);
BONES.forEach((b,i)=>{if(b.side){MIR[i]=RB.length;RB.push({...b,name:b.name+'_',pos:[b.pos[0],b.pos[1],-b.pos[2]],s:-1})}});
export const RI=Object.fromEntries(RB.map((b,i)=>[b.name,i]));
export async function decode(vtx,idx,meta){await MeshoptDecoder.ready;const S=meta.stride,v=new Uint8Array(meta.n*S),ix=new Uint8Array(meta.i*4);
  MeshoptDecoder.decodeVertexBuffer(v,meta.n,S,vtx);MeshoptDecoder.decodeIndexBuffer(ix,meta.i,4,idx);return{v,ix:new Uint32Array(ix.buffer),meta}}
export function skinGeometry({v,ix,meta}){ // builds both halves
  const n=meta.n,S=meta.stride,dv=new DataView(v.buffer),N=n*2;
  const pos=new Float32Array(N*3),nor=new Float32Array(N*3),uv=new Float32Array(N*2),flow=new Float32Array(N*4),bi=new Uint8Array(N*4),bw=new Uint8Array(N*4),mA=new Uint8Array(N*4),mB=new Uint8Array(N*4),info=new Float32Array(N*3);
  for(let i=0;i<n;i++){const o=i*S;for(let h=0;h<2;h++){const j=i+h*n,m=h?-1:1;
    for(let k=0;k<3;k++){pos[j*3+k]=(meta.mn[k]+dv.getUint16(o+k*2,true)/65535*(meta.mx[k]-meta.mn[k]))*(k===2?m:1);nor[j*3+k]=dv.getInt8(o+12+k)/127*(k===2?m:1);flow[j*4+k]=dv.getInt8(o+16+k)/127*(k===2?m:1)}
    flow[j*4+3]=dv.getUint8(o+15)/255;uv[j*2]=dv.getUint16(o+8,true)/65535;uv[j*2+1]=dv.getUint16(o+10,true)/65535;
    info[j*3]=dv.getUint16(o+6,true)/65535*20;info[j*3+1]=dv.getInt8(o+19)/127;info[j*3+2]=m;
    for(let k=0;k<4;k++){const b=dv.getUint8(o+20+k);bi[j*4+k]=h?MIR[b]:b;bw[j*4+k]=dv.getUint8(o+24+k);mA[j*4+k]=dv.getUint8(o+28+k);mB[j*4+k]=dv.getUint8(o+32+k)}}}
  const I=new Uint32Array(ix.length*2);I.set(ix);for(let i=0;i<ix.length;i+=3){I[ix.length+i]=ix[i]+n;I[ix.length+i+1]=ix[i+2]+n;I[ix.length+i+2]=ix[i+1]+n}
  const g=new THREE.BufferGeometry();const A=(k,a,s,norm)=>g.setAttribute(k,new THREE.BufferAttribute(a,s,norm));
  A('position',pos,3);A('normal',nor,3);A('uv',uv,2);A('aFlow',flow,4);A('skinIndex',bi,4);A('skinWeight',bw,4,true);A('aMaskA',mA,4,true);A('aMaskB',mB,4,true);A('aInfo',info,3);g.setIndex(new THREE.BufferAttribute(I,1));
  g.userData.half=ix.length;return g}
