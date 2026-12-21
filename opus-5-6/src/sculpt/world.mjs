// Cliff sculpt (signed distance) and eroded mountain heightfield.
import fs from 'node:fs';import zlib from 'node:zlib';import {isMainThread} from 'node:worker_threads';
import {sminK,smaxK,ss} from './field.mjs';import {V} from '../rig.mjs';
const h3=(x,y,z)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,2147483647-1274126177)|0;n=Math.imul(n^n>>>13,1274126177);n^=n>>>16;return(n>>>0)/4294967296};
export const vn=(x,y,z)=>{const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);let a=x-i,b=y-j,c=z-k;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);const L=(p,q,t)=>p+(q-p)*t;
  return L(L(L(h3(i,j,k),h3(i+1,j,k),a),L(h3(i,j+1,k),h3(i+1,j+1,k),a),b),L(L(h3(i,j,k+1),h3(i+1,j,k+1),a),L(h3(i,j+1,k+1),h3(i+1,j+1,k+1),a),b),c)};
export const fbm=(x,y,z,o=4)=>{let a=.5,s=0,n=0;for(let i=0;i<o;i++){s+=a*vn(x,y,z);n+=a;x=x*2.03+17.1;y=y*2.03+9.2;z=z*2.03+5.7;a*=.5}return s/n};
const cell=(x,y,z)=>{const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);let d1=9,d2=9,id=0,cx=0,cy=0,cz=0;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let c=-1;c<2;c++){const p=i+a,q=j+b,r=k+c;const ox=p+.1+.8*h3(p,q,r)-x,oy=q+.1+.8*h3(p+91,q,r)-y,oz=r+.1+.8*h3(p,q+57,r)-z,d=ox*ox+oy*oy+oz*oz;if(d<d1){d2=d1;d1=d;id=h3(p+7,q+3,r+11);cx=ox;cy=oy;cz=oz}else if(d<d2)d2=d}return{e:Math.sqrt(d2)-Math.sqrt(d1),id,cx,cy,cz}};
const feet=[[1.35,.95],[1.0,-.95],[-1.2,1.08],[-1.7,-1.02]];
export function top(x,z){
  const flat=ss(1.0,1.8,Math.hypot((x+2.5)/6.2,z/3.2));
  let h=-.02+(fbm(x*.35+4,0,z*.35)-.5)*1.1*flat+(fbm(x*1.3,3,z*1.3)-.5)*.16*(.35+flat);
  h+=ss(-9,-24,x+z*.10)*9*(.55+.9*fbm(x*.16+9,1,z*.16))+ss(4.5,11,z)*ss(-3,-13,x)*2.6+ss(-5,-11,z)*ss(-2,-12,x)*1.2;
  for(const[a,b]of feet){const d=Math.hypot(x-a,z-b);h*=ss(.35,1.0,d)}return h}
const cell2=(x,z,k)=>{const i=Math.floor(x),j=Math.floor(z);let d1=9,d2=9,id=0;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const p=i+a,q=j+b;const ox=p+.12+.76*h3(p,k,q)-x,oz=q+.12+.76*h3(p+57,k,q+9)-z,d=ox*ox+oz*oz;if(d<d1){d2=d1;d1=d;id=h3(p+7,k+3,q+11)}else if(d<d2)d2=d}return{e:Math.sqrt(d2)-Math.sqrt(d1),id}};
// bedded rock: warped beds, each broken by vertical joints into blocks that stand proud or have fallen away
function blocks(x,y,z){const w1=fbm(x*.35,y*.35,z*.35,3)-.5,w2=fbm(x*.35+30,y*.35,z*.35+9,3)-.5;const wy=y+(fbm(x*.10,5,z*.10,2)-.5)*3.6+x*.11+w1*.5;const X=x+w1*1.1,Z=z+w2*1.1;
  const b=wy/1.25+.42*Math.sin(wy*1.25),ib=Math.floor(b),fb=b-ib;const c=cell2(X*.46+ib*.37,Z*.46+ib*.71,ib);
  const b2=wy/.40+.3*Math.sin(wy*4.1),jb=Math.floor(b2),f2=b2-jb;const c2=cell2(X*1.25+jb*.13,Z*1.25,jb+400);
  let o=(c.id-.45)*1.05+(h3(ib,3,1)-.5)*1.0+(c2.id-.5)*.34+(h3(jb,9,4)-.5)*.16;
  o-=.24*(1-ss(0,.07,c.e))+.16*(1-ss(0,.09,Math.min(fb,1-fb)))+.07*(1-ss(0,.07,c2.e))+.05*(1-ss(0,.14,Math.min(f2,1-f2)));return o}
export function cliff(x,y,z){
  // outline: a prow that points along +X
  const nz=fbm(x*.22+3,y*.10,z*.22+8,3)-.5,az=z+.8*Math.sin(x*.21);
  const hw=3.25+Math.pow(Math.max(0,1.2-x),1.02)*.56;                       // half width grows backwards
  const side=(Math.abs(az)-hw)*.86,front=x-2.5+Math.pow(Math.abs(z)/3.1,2)*1.15;
  let o=smaxK(side,front,2.0)+nz*1.4;const dp=Math.max(0,-y);
  const face=ss(.15,1.2,dp),B=blocks(x,y,z);
  // buttresses and gullies running down the wall
  const gul=fbm(x*.30+4,y*.035,z*.30,3)-.5;
  o+=face*(gul*3.6+.55*ss(.5,2.0,dp)*ss(6.5,2.6,dp))-face*B*.92;
  o-=dp*.07+ss(12,42,dp)*8*(.6+fbm(x*.1,y*.08,z*.1,2));
  let t=y-top(x,z);
  const flat=Math.min(1,Math.min(...feet.map(f=>ss(.35,.9,Math.hypot(x-f[0],z-f[1])))));
  const c3=cell(x*.55+20,y*.3,z*.55);t+=flat*((c3.id-.5)*.13+.10*(1-ss(0,.09,c3.e)));
  const crag=Math.max(ss(-9.5,-14,x),ss(.6,2.2,top(x,z)));t-=crag*(B*.62+.2);
  let d=smaxK(t,o,.16);
  // boulders resting on the shelf
  for(const b of BOULDERS){const dx=x-b[0],dy=y-b[1],dz=z-b[2];if(dx*dx+dy*dy+dz*dz>b[3]*b[3]*6)continue;const q=cell(x/b[3]*.8+b[0],y/b[3]*.8,z/b[3]*.8+b[2]);const e=Math.hypot(dx,dy*1.35,dz*1.1)-b[3]*(.86+.36*q.id+(q.cx*Math.sin(q.id*90)+q.cy*Math.cos(q.id*70)+q.cz*Math.sin(q.id*50))*.45)+.12*b[3]*(1-ss(0,.1,q.e));d=sminK(d,e,.09)}
  d+=(fbm(x*2.1,y*2.1,z*2.1,4)-.5)*.10*(.25+.75*Math.max(face,flat));
  return d*.72}
const BOULDERS=[[-3.4,.15,4.1,.62],[-4.6,.12,4.6,.42],[-2.5,-.02,4.5,.30],[.4,.0,3.05,.30],[-6.8,.3,-4.4,.95],[-5.2,.05,-3.9,.45],[-.3,.02,-3.2,.42],[.5,-.05,-2.7,.24],[-10.5,.6,4.9,1.15],[-11.8,.9,-3.8,1.4],[-8.7,.15,5.6,.6],[-13.4,1.6,2.2,1.5]];
export {aoCliff};import {aoAt,normalAt} from './attrs.mjs';
function aoCliff(list){const o=[];for(let i=0;i<list.length;i+=3){const p=[list[i],list[i+1],list[i+2]];const n=normalAt(cliff,...p,.05);o.push([...n,aoAt(cliff,p,n,4.5)])}return o}

if(isMainThread&&process.argv[1]?.endsWith('world.mjs')){
 const {mesh,keepLargest,compact,runPool}=await import('./mesher.mjs');const {MeshoptSimplifier,MeshoptEncoder}=await import('meshoptimizer');await MeshoptSimplifier.ready;await MeshoptEncoder.ready;
 const what=process.argv[2]||'all';
 if(what!=='terrain'){console.time('cliff');let m=keepLargest(await mesh(import.meta.url,'cliff',[-30,-44,-24],[7,16,24],.105,{lip:2.6}));console.log('raw',m.T.length/3);
  // drop what no camera can see: far back faces of the block
  const T=[];for(let i=0;i<m.T.length;i+=3){const v=m.T[i]*3;if(m.P[v]>-29.6&&m.P[v+1]>-43.6&&Math.abs(m.P[v+2])<23.6)T.push(m.T[i],m.T[i+1],m.T[i+2])}m=compact({P:m.P,T:new Uint32Array(T)});
  // spend triangles near the dragon: scale space by distance before simplifying
  const n=m.P.length/3;const near=new Float32Array(n*3);const [ix,err]=MeshoptSimplifier.simplifyWithAttributes(m.T,m.P,3,(()=>{const a=new Float32Array(n);for(let i=0;i<n;i++)a[i]=0;return a})(),1,[0],null,165000*3,.004,['LockBorder']);m=compact({P:m.P,T:ix});console.log('simplified',m.P.length/3,m.T.length/3,err);
  const jobs=[];for(let i=0;i<m.P.length;i+=1500)jobs.push(m.P.slice(i,i+1500));const at=(await runPool(import.meta.url,'aoCliff',jobs,{})).flat();
  let nn=m.P.length/3;const S=12,b=new ArrayBuffer(nn*S),dv=new DataView(b),mn=[-30,-44,-24],sz=60;for(let i=0;i<nn;i++){for(let k=0;k<3;k++){dv.setUint16(i*S+k*2,Math.round((m.P[i*3+k]-mn[k])/sz*65535),true);dv.setInt8(i*S+8+k,Math.round(at[i][k]*127))}dv.setUint8(i*S+11,Math.round(Math.min(1,at[i][3])*255))}
  // winding
  let f=0;for(let i=0;i<600;i+=3){const[a,bb,c]=[0,1,2].map(j=>m.T[i+j]*3),P=m.P;const u=V.sub([P[bb],P[bb+1],P[bb+2]],[P[a],P[a+1],P[a+2]]),v=V.sub([P[c],P[c+1],P[c+2]],[P[a],P[a+1],P[a+2]]);f+=Math.sign(V.dot(V.cross(u,v),at[a/3]))}if(f<0)for(let i=0;i<m.T.length;i+=3){const t=m.T[i+1];m.T[i+1]=m.T[i+2];m.T[i+2]=t}
  const [re,un]=MeshoptEncoder.reorderMesh(m.T,true,true);const o=new Uint8Array(un*S),sb=new Uint8Array(b);for(let i=0;i<nn;i++)if(re[i]!==0xffffffff)o.set(sb.subarray(i*S,i*S+S),re[i]*S);
  const ev=MeshoptEncoder.encodeVertexBuffer(o,un,S),ei=MeshoptEncoder.encodeIndexBuffer(new Uint8Array(m.T.buffer),m.T.length,4);fs.writeFileSync('src/data/cliff.vtx',ev);fs.writeFileSync('src/data/cliff.idx',ei);fs.writeFileSync('src/data/cliff.json',JSON.stringify({n:un,i:m.T.length,stride:S,mn,sz}));console.log('cliff bytes',ev.length,ei.length);console.timeEnd('cliff')}
 if(what!=='cliff'){console.time('terrain');const N=768,W=2000;let H=new Float32Array(N*N);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=(i/N-.5)*W,z=(j/N-.5)*W;const wx=x+(fbm(x*.0035,1,z*.0035)-.5)*240,wz=z+(fbm(x*.0035,8,z*.0035)-.5)*240;let a=1,f=.0036,s=0,p=1,nrm=0;for(let o=0;o<7;o++){let n=1-Math.abs(2*vn(wx*f+o*13.7,o*3.1,wz*f+o*5.3)-1);n*=n;s+=n*a*p;nrm+=a;p=Math.min(1,n*1.6);a*=.48;f*=2.07}
    const r=Math.hypot(x*1.0,z);const ring=ss(150,520,r)*(1-.55*ss(720,1000,r));const big=.55+.9*fbm(x*.0021+5,2,z*.0021+1,2);
    // open the view toward the sun, let the massif rise behind the cliff
    const an=Math.atan2(z,x);const gap=.62+.38*Math.cos((an+.15)*1)*-1*.5+.18*Math.cos(an*3+1);
    H[j*N+i]=-70+ring*(s/nrm)*265*big*(.72+.45*gap)}
  // droplet erosion
  const drop=900000;let seed=9;const rnd=()=>{seed=Math.imul(seed^seed>>>15,2246822519)+0x9E3779B9|0;let t=Math.imul(seed^seed>>>13,3266489917);return((t^t>>>16)>>>0)/4294967296};
  const G=(x,y)=>{const i=x|0,j=y|0,u=x-i,v=y-j,k=j*N+i,a=H[k],b=H[k+1],c=H[k+N],d=H[k+N+1];return[(b-a)*(1-v)+(d-c)*v,(c-a)*(1-u)+(d-b)*u,a*(1-u)*(1-v)+b*u*(1-v)+c*(1-u)*v+d*u*v]};
  const add=(x,y,q)=>{const i=x|0,j=y|0,u=x-i,v=y-j,k=j*N+i;H[k]+=q*(1-u)*(1-v);H[k+1]+=q*u*(1-v);H[k+N]+=q*(1-u)*v;H[k+N+1]+=q*u*v};
  for(let n=0;n<drop;n++){let x=2+rnd()*(N-5),y=2+rnd()*(N-5),dx=0,dy=0,v=1,w=1,s=0;for(let l=0;l<70;l++){const g=G(x,y);dx=dx*.12-g[0]*.88;dy=dy*.12-g[1]*.88;const L=Math.hypot(dx,dy);if(L<1e-6)break;dx/=L;dy/=L;const nx=x+dx,ny=y+dy;if(nx<2||ny<2||nx>N-4||ny>N-4)break;const dh=G(nx,ny)[2]-g[2];const cap=Math.max(-dh*.09,.02)*v*w*4.2;
     if(s>cap||dh>0){const q=dh>0?Math.min(dh,s):(s-cap)*.28;s-=q;add(x,y,q)}else{const q=Math.min((cap-s)*.28,-dh*.75);s+=q;for(const[ox,oy,f]of[[0,0,.4],[1,0,.15],[-1,0,.15],[0,1,.15],[0,-1,.15]])add(x+ox,y+oy,-q*f)}v=Math.sqrt(Math.max(.02,v*v-dh*.35));v=Math.min(v,5);w*=.982;x=nx;y=ny}}
  for(let k=0;k<2;k++){const S=H.slice();for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){const c=j*N+i;S[c]=H[c]*.5+(H[c-1]+H[c+1]+H[c-N]+H[c+N])*.095+(H[c-N-1]+H[c-N+1]+H[c+N-1]+H[c+N+1])*.03}H=S}
  let mn=1e9,mx=-1e9;for(const h of H){mn=Math.min(mn,h);mx=Math.max(mx,h)}mn=Math.max(mn,-90);const lo=new Uint8Array(N*N),hi=new Uint8Array(N*N);let prev;for(let j=0;j<N;j++){prev=0;for(let i=0;i<N;i++){const up=j?q(H[(j-1)*N+i]):0,lf=i?q(H[j*N+i-1]):0,ul=i&&j?q(H[(j-1)*N+i-1]):0;const d=(q(H[j*N+i])-(up+lf-ul))&0xffff;const z=(d<<17>>16)^(d<<16>>31);const zz=z&0xffff;lo[j*N+i]=zz&255;hi[j*N+i]=zz>>8}}
  function q(h){return Math.round((Math.max(mn,h)-mn)/(mx-mn)*8191)}
  const z=zlib.deflateRawSync(Buffer.concat([Buffer.from(hi),Buffer.from(lo)]),{level:9});fs.writeFileSync('src/data/terrain.bin',z);fs.writeFileSync('src/data/terrain.json',JSON.stringify({N,W,mn,mx}));console.log('terrain',mn,mx,z.length);console.timeEnd('terrain')}
 process.exit(0)}
