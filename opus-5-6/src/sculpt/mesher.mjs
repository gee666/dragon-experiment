// Block-sparse marching cubes over worker threads.
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {edgeTable,triTable} from 'three/examples/jsm/objects/MarchingCubes.js';
import os from 'node:os';import {fileURLToPath} from 'node:url';
const N=16;
export function runPool(module,fn,jobs,common){return new Promise((res,rej)=>{const W=Math.min(18,os.cpus().length-2,jobs.length)||1,out=new Array(jobs.length);let next=0,done=0;
  for(let i=0;i<W;i++){const w=new Worker(fileURLToPath(import.meta.url),{workerData:{module,fn,common}});
    const give=()=>{if(next<jobs.length)w.postMessage({i:next,job:jobs[next++]});else w.postMessage(null)};
    w.on('message',m=>{if(m.ready)return give();out[m.i]=m.out;if(++done===jobs.length)res(out);give()});w.on('error',rej)}})}
if(!isMainThread&&workerData?.module){const mod=await import(workerData.module);const f=workerData.fn==='mc'?(j)=>blockMC(mod[workerData.common.field],j,workerData.common):(j)=>mod[workerData.fn](j,workerData.common);
  parentPort.on('message',m=>{if(!m)process.exit(0);parentPort.postMessage({i:m.i,out:f(m.job)})});parentPort.postMessage({ready:1})}
// corner order of the three.js tables
const C=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
const Eg=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
function blockMC(field,[bx,by,bz],{org,h,dim,lip=1.6}){
  const ox=org[0]+bx*N*h,oy=org[1]+by*N*h,oz=org[2]+bz*N*h,half=N*h/2,R=half*1.7321;
  const dc=field(ox+half,oy+half,Math.max(0,oz+half));if(Math.abs(dc)>R*lip)return null;
  const n=N+1,g=new Float32Array(n*n*n);let neg=0,pos=0;
  for(let k=0;k<n;k++)for(let j=0;j<n;j++)for(let i=0;i<n;i++){const v=field(ox+i*h,oy+j*h,oz+k*h);g[i+n*(j+n*k)]=v;v<0?neg++:pos++}
  if(!neg||!pos)return null;
  const P=[],K=[],T=[],map=new Map();
  for(let k=0;k<N;k++)for(let j=0;j<N;j++)for(let i=0;i<N;i++){let ci=0;const v=[];for(let c=0;c<8;c++){const q=g[i+C[c][0]+n*(j+C[c][1]+n*(k+C[c][2]))];v.push(q);if(q<0)ci|=1<<c}
    if(!edgeTable[ci])continue;const id=[];
    for(let t=ci*16;triTable[t]!==-1;t++){const e=triTable[t];if(id[e]===undefined){const[a,b]=Eg[e],A=C[a],B=C[b];const lo=[Math.min(A[0],B[0])+i,Math.min(A[1],B[1])+j,Math.min(A[2],B[2])+k],ax=A[0]!==B[0]?0:A[1]!==B[1]?1:2;
        const key=(((bz*N+lo[2])*(dim[1]*N+1)+by*N+lo[1])*(dim[0]*N+1)+bx*N+lo[0])*3+ax;
        let idx=map.get(key);if(idx===undefined){let f=v[a]/(v[a]-v[b]);f=Math.min(.995,Math.max(.005,f));idx=K.length;map.set(key,idx);K.push(key);P.push(ox+(i+A[0]+(B[0]-A[0])*f)*h,oy+(j+A[1]+(B[1]-A[1])*f)*h,oz+(k+A[2]+(B[2]-A[2])*f)*h)}
        id[e]=idx}T.push(id[e])}}
  return{P:new Float32Array(P),K:new Float64Array(K),T:new Uint32Array(T)};
}
export async function mesh(module,field,min,max,h,opt={}){
  const dim=[0,1,2].map(i=>Math.ceil((max[i]-min[i])/(N*h)));const jobs=[];for(let z=0;z<dim[2];z++)for(let y=0;y<dim[1];y++)for(let x=0;x<dim[0];x++)jobs.push([x,y,z]);
  const out=await runPool(module,'mc',jobs,{field,org:min,h,dim,...opt});
  const map=new Map(),P=[],T=[];for(const b of out){if(!b)continue;const m=new Uint32Array(b.K.length);for(let i=0;i<b.K.length;i++){let q=map.get(b.K[i]);if(q===undefined){q=P.length/3;map.set(b.K[i],q);P.push(b.P[i*3],b.P[i*3+1],b.P[i*3+2])}m[i]=q}
    for(let i=0;i<b.T.length;i+=3){const a=m[b.T[i]],c=m[b.T[i+1]],d=m[b.T[i+2]];if(a!==c&&c!==d&&a!==d)T.push(a,c,d)}}
  return{P:new Float32Array(P),T:new Uint32Array(T)};
}
export function keepLargest(m,minFrac=.02){const n=m.P.length/3,p=new Int32Array(n).map((_,i)=>i);const f=a=>{while(p[a]!==a){p[a]=p[p[a]];a=p[a]}return a};
  for(let i=0;i<m.T.length;i+=3){const a=f(m.T[i]);p[f(m.T[i+1])]=a;p[f(m.T[i+2])]=a}const c={};for(let i=0;i<n;i++){const r=f(i);c[r]=(c[r]||0)+1}const mx=Math.max(...Object.values(c));
  const T=[];for(let i=0;i<m.T.length;i+=3)if(c[f(m.T[i])]>mx*minFrac)T.push(m.T[i],m.T[i+1],m.T[i+2]);console.log('  components',Object.values(c).sort((a,b)=>b-a).slice(0,8).join(' '));return compact({P:m.P,T:new Uint32Array(T)})}
export function compact(m){const map=new Int32Array(m.P.length/3).fill(-1),P=[];const T=m.T.map(i=>{if(map[i]<0){map[i]=P.length/3;P.push(m.P[i*3],m.P[i*3+1],m.P[i*3+2])}return map[i]});return{P:new Float32Array(P),T}}
