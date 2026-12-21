// Per-vertex data for the skin: normal, bone weights, flow, masks. Runs in workers.
import {field,body,spine,upper,jaw,toHead,throatPrims,EYE} from './dragon.mjs';
import {BI,BONES,V,HEAD_POS,HEAD_PITCH} from '../rig.mjs';
import {ss} from './field.mjs';
const cH=Math.cos(HEAD_PITCH),sH=Math.sin(HEAD_PITCH);
export function normalAt(f,x,y,z,e){const n=[f(x+e,y,z)-f(x-e,y,z),f(x,y+e,z)-f(x,y-e,z),f(x,y,z+e)-f(x,y,z-e)];return V.norm(n)}
const dirs=[];for(let i=0;i<14;i++){const y=1-(i+.5)/14*.92,r=Math.sqrt(1-y*y),a=i*2.39996;dirs.push([r*Math.cos(a),y,r*Math.sin(a)])}
export function aoAt(f,p,n,scale){const t=V.norm(Math.abs(n[1])<.9?V.cross(n,[0,1,0]):V.cross(n,[1,0,0])),b=V.cross(n,t);let o=0,w=0;
  for(const d of dirs){const q=V.add(V.add(V.mul(t,d[0]),V.mul(b,d[2])),V.mul(n,d[1]));let v=1;for(const s of[.04,.1,.22,.45]){const l=s*scale;const c=f(p[0]+q[0]*l+n[0]*.01*scale,p[1]+q[1]*l+n[1]*.01*scale,p[2]+q[2]*l+n[2]*.01*scale);v=Math.min(v,Math.max(0,Math.min(1,.15+1.6*c/l)))}o+=v*d[1];w+=d[1]}return o/w}
export function attrs(list,{eps}){ // list: Float32Array of xyz
  const n=list.length/3,out=[];
  for(let i=0;i<n;i++){const x=list[i*3],y=list[i*3+1],z=Math.max(0,list[i*3+2]);const info={};field(x,y,z,info);
    let h=toHead(x,y,z);h=[h[0]-1.8*Math.max(0,-.42-h[1]),h[1],h[2]];if(h[1]<-1.3||z>1.3)h=[-9,0,0];const inHead=h[0]>-.30;
    const nr=normalAt(field,x,y,z,eps);if(z<1e-4)nr[2]=0;const N=V.norm(nr);
    const ao=aoAt(field,[x,y,z],N,inHead?.55:1.3);
    // weights
    const W={};let fl=[0,0,0];const add=(prims,k,scale=1,force)=>{for(const p of prims){const pp=force?h:[x,y,z];const d=p.eval(...pp)*(force?1.12:1);const g=Math.exp(-Math.max(-.12,d)/k)*scale;if(g<1e-4)continue;if(force)W[BI[force]]=(W[BI[force]]||0)+g;else p.weights(x,y,z,W,g);const f=p.flow(...pp);const dir=force?[-(cH*f[0]-sH*f[1]),-(sH*f[0]+cH*f[1]),-f[2]]:f;fl=V.add(fl,V.mul(dir,g))}};
    const spf=spine.T[info.sp.i];const neckRamp=ss(-.05,-.45,h[0]);
    {const g=Math.exp(-Math.max(-.12,info.sp.d)/.05)*(inHead?Math.max(.05,neckRamp):1);if(g>1e-5){spine.weights(x,y,z,W,g);fl=V.add(fl,V.mul(spf,-g))}}
    if(h[0]<-.1||Math.abs(info.bodyD)<.05&&!inHead)add(body,.035);
    if(h[0]>-.9){const uD=Math.exp(-Math.max(-.05,info.u*1.12)/.03),jD=Math.exp(-Math.max(-.05,info.j*1.12)/.03);const hs=1-neckRamp*.9;
      W[BI.head]=(W[BI.head]||0)+uD*hs;const jm=ss(-.02,.22,h[0]);W[BI.jaw]=(W[BI.jaw]||0)+jD*hs*jm;W[BI.head]+=jD*hs*(1-jm);
      const td=Math.exp(-Math.max(-.12,Math.min(...throatPrims.map(p=>p.eval(x,y,z))))/.03)*.8*hs;const tj=ss(.12,.55,h[0])*.8;W[BI.head]+=td*(1-tj);W[BI.jaw]+=td*tj;
      if(inHead){fl=V.add(V.mul(fl,.15),V.mul([-cH,-sH,0],uD+jD+.2))}}
    let e=Object.entries(W).map(([k,v])=>[+k,v]).sort((a,b)=>b[1]-a[1]).slice(0,4);let s=e.reduce((a,b)=>a+b[1],0);if(!(s>1e-9)){const w={};spine.weights(x,y,z,w,1);e=Object.entries(w).map(([k,v])=>[+k,v]).slice(0,4);s=e.reduce((a,b)=>a+b[1],0)}
    // masks
    const own=ss(.06,.0,info.sp.d-Math.min(info.bodyD,info.sp.d))*ss(.09,.02,info.sp.d);
    let limb=0,wing=0,foot=0;{let best=1e9,bm=0;for(const p of body){const d=p.eval(x,y,z);if(d<best){best=d;bm=p.mask}}if(!inHead&&best<.04){if(bm===2)wing=1;if(bm===1)foot=1;limb=best<info.sp.d?ss(0,.1,info.sp.d-best):0}}
    let ventral=-info.sp.vn*(1-.0*limb),mouth=0,eye=0;
    if(h[0]>-.2){const cav=Math.min(info.pal??1,info.mf??1);mouth=ss(.016,.002,cav)*ss(1.50,1.44,h[0]);eye=ss(.19,.105,Math.hypot(h[0]-EYE[0],(h[1]-EYE[1])*1.3,(h[2]-EYE[2])*.8));}
    fl=V.sub(fl,V.mul(N,V.dot(fl,N)));fl=V.norm(fl);
    out.push([N,ao,e.map(q=>[q[0],q[1]/s]),fl,own,ventral,info.sp.s,wing,foot,mouth,eye,inHead?h:[-1,0,0]]);
  }
  return out;
}
