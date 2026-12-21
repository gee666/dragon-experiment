import fs from 'node:fs';import {execFileSync} from 'node:child_process';import path from 'node:path';
import {MeshoptSimplifier,MeshoptEncoder} from 'meshoptimizer';
import {mesh,keepLargest,compact,runPool} from './mesher.mjs';
import {spine,hornLayout} from './dragon.mjs';import {BP} from '../rig.mjs';
await MeshoptSimplifier.ready;await MeshoptEncoder.ready;
const D=new URL('./dragon.mjs',import.meta.url).href,A=new URL('./attrs.mjs',import.meta.url).href;
const tmp=path.resolve('../tmp/sculpt');fs.mkdirSync(tmp,{recursive:true});
const quick=process.argv.includes('--quick'),only=process.argv.find(a=>a.startsWith('--only='))?.slice(7);
const PY=process.env.PYTHON||'python'; // needs: pip install xatlas numpy
console.log('spine s:',['t11','t6','t0','hips','chest','n0','n3','n5','head'].map(b=>b+'='+spine.near(...BP(b)).s.toFixed(2)).join(' '),'len',spine.len.toFixed(2));
const CUT=14.22;const isHead=(q,o)=>q[2]<1.2&&(q[0]>3.12&&q[1]>3.9||spine.near(...q).s>CUT+o);
if(!only||only==='horns'){const L=hornLayout();fs.mkdirSync('src/data',{recursive:true});fs.writeFileSync('src/data/horns.json',JSON.stringify(L));console.log('horns',L.length)}
const parts={head:{min:[2.0,4.3,0],max:[5.5,6.9,.8],h:quick?.014:.0068,tris:quick?30000:62000},
 body:{min:[-10.2,-.1,0],max:[4.0,9.9,8.0],h:quick?.03:.0135,tris:quick?50000:110000}};
for(const [name,p] of Object.entries(parts)){if(only&&only!==name)continue;console.time(name);
  let m=await mesh(D,'field',p.min,p.max,p.h);
  const T=[];for(let i=0;i<m.T.length;i+=3){let c=0;const q=[0,0,0];for(let j=0;j<3;j++){const v=m.T[i+j];q[0]+=m.P[v*3]/3;q[1]+=m.P[v*3+1]/3;q[2]+=m.P[v*3+2]/3}
    if(name==='body'?!isHead(q,.03):isHead(q,-.03))T.push(m.T[i],m.T[i+1],m.T[i+2])}
  m=keepLargest(compact({P:m.P,T:new Uint32Array(T)}),name==='head'?.2:.02);console.log(name,'raw verts',m.P.length/3,'tris',m.T.length/3);
  const [ix,err]=MeshoptSimplifier.simplify(m.T,m.P,3,p.tris*3,.002,['LockBorder']);m=compact({P:m.P,T:ix});console.log('  simplified',m.P.length/3,m.T.length/3,'err',err);
  // unwrap
  fs.writeFileSync(`${tmp}/${name}.pos`,Buffer.from(m.P.buffer));fs.writeFileSync(`${tmp}/${name}.idx`,Buffer.from(m.T.buffer));
  console.log(execFileSync(PY,['src/sculpt/unwrap.py',tmp,name]).toString().trim());
  const rd=(f,T)=>{const b=fs.readFileSync(`${tmp}/${name}.${f}`);return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
  const vm=rd('vm',Uint32Array),idx=rd('nidx',Uint32Array),uv=rd('uv',Float32Array);const n=vm.length;
  // attributes on unique verts
  const jobs=[];const C=500;for(let i=0;i<m.P.length/3;i+=C)jobs.push(m.P.slice(i*3,(i+C)*3));
  const at=(await runPool(A,'attrs',jobs,{eps:p.h*.9})).flat();
  // face winding must agree with normals
  let flip=0;for(let i=0;i<300;i+=3){const[a,b,c]=[0,1,2].map(j=>vm[idx[i+j]]*3);const P=m.P;const u=[0,1,2].map(k=>P[b+k]-P[a+k]),v=[0,1,2].map(k=>P[c+k]-P[a+k]);const cr=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const N=at[a/3][0];flip+=Math.sign(cr[0]*N[0]+cr[1]*N[1]+cr[2]*N[2])}
  if(flip<0)for(let i=0;i<idx.length;i+=3){const t=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=t}
  // vertex layout, 36 bytes: pos u16x3 + s u16 | uv u16x2 | normal s8x3 + ao u8 | flow s8x3 + ventral s8 | bones u8x4 | weights u8x4 | masks u8x4 | headpos? (own,limb..) u8x4
  const S=36,buf=new ArrayBuffer(n*S),dv=new DataView(buf);const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let i=0;i<m.P.length;i++){mn[i%3]=Math.min(mn[i%3],m.P[i]);mx[i%3]=Math.max(mx[i%3],m.P[i])}
  const q8=v=>Math.round(Math.max(-1,Math.min(1,v))*127),u8=v=>Math.round(Math.max(0,Math.min(1,v))*255);
  for(let i=0;i<n;i++){const o=i*S,v=vm[i],a=at[v];for(let k=0;k<3;k++)dv.setUint16(o+k*2,Math.round((m.P[v*3+k]-mn[k])/(mx[k]-mn[k])*65535),true);
    dv.setUint16(o+6,Math.round(a[6]/20*65535),true);dv.setUint16(o+8,Math.round(uv[i*2]*65535),true);dv.setUint16(o+10,Math.round(uv[i*2+1]*65535),true);
    for(let k=0;k<3;k++){dv.setInt8(o+12+k,q8(a[0][k]));dv.setInt8(o+16+k,q8(a[3][k]))}dv.setUint8(o+15,u8(a[1]));dv.setInt8(o+19,q8(a[5]));
    let sum=0;const w=[0,0,0,0];for(let k=0;k<4;k++){const e=a[2][k];if(e){dv.setUint8(o+20+k,e[0]);w[k]=Math.round(e[1]*255);sum+=w[k]}}w[0]+=255-sum;for(let k=0;k<4;k++)dv.setUint8(o+24+k,w[k]);
    dv.setUint8(o+28,u8(a[4]));dv.setUint8(o+29,a[7]?255:a[8]?128:0);dv.setUint8(o+30,u8(a[9]));dv.setUint8(o+31,u8(a[10]));
    const h=a[11];dv.setUint8(o+32,h[0]>-1?255:0);dv.setUint8(o+33,u8((h[0]+.5)/2.2));dv.setUint8(o+34,u8(h[1]+.5));dv.setUint8(o+35,0);}
  const [remap,un]=MeshoptEncoder.reorderMesh(idx,true,true);const re=new Uint8Array(un*S),src=new Uint8Array(buf);for(let i=0;i<n;i++)if(remap[i]!==0xffffffff)re.set(src.subarray(i*S,i*S+S),remap[i]*S);
  const ev=MeshoptEncoder.encodeVertexBuffer(re,un,S),ei=MeshoptEncoder.encodeIndexBuffer(new Uint8Array(idx.buffer),idx.length,4);
  fs.mkdirSync('src/data',{recursive:true});fs.writeFileSync(`src/data/${name}.vtx`,ev);fs.writeFileSync(`src/data/${name}.idx`,ei);fs.writeFileSync(`src/data/${name}.json`,JSON.stringify({n:un,i:idx.length,stride:S,mn,mx}));
  console.log('  encoded verts',un,'vtx',ev.length,'idx',ei.length);console.timeEnd(name);
}
process.exit(0);
