import {V,BI,BP} from '../rig.mjs';
export const sminK=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
export const smaxK=(a,b,k)=>-sminK(-a,-b,k);
export const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
const cr=(a,b,c,d,t)=>{const t2=t*t,t3=t2*t;return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3)};

// Swept superellipse. pts: [x,y,z,rTop,rBot,rSide]
export class Sweep{
  constructor(pts,{bones=[],up=[0,1,0],p=2,sub=6,k=.08,mask=0,planar=false,xf=null}={}){
    if(xf)pts=pts.map(q=>[...xf(q),...q.slice(3)]);
    pts=pts.map(q=>q.length===4?[q[0],q[1],q[2],q[3],q[3],q[3]]:q);
    this.p=p;this.k=k;this.mask=mask;const n=pts.length,c=[];
    for(let i=0;i<n-1;i++){const P=[pts[Math.max(0,i-1)],pts[i],pts[i+1],pts[Math.min(n-1,i+2)]];
      if(i===0)P[0]=pts[0].map((v,j)=>j<3?2*v-pts[1][j]:v); if(i===n-2)P[3]=pts[n-1].map((v,j)=>j<3?2*v-pts[n-2][j]:v);
      for(let s=0;s<sub;s++)c.push(P[1].map((_,j)=>j<3?cr(P[0][j],P[1][j],P[2][j],P[3][j],s/sub):Math.max(.004,cr(P[0][j],P[1][j],P[2][j],P[3][j],s/sub))));}
    c.push(pts[n-1].slice());
    this.c=c;this.n=c.length;this.S=[0];this.T=[];this.U=[];this.W=[];
    for(let i=0;i<c.length;i++){const a=c[Math.max(0,i-1)],b=c[Math.min(c.length-1,i+1)];const T=V.norm(V.sub(b,a));
      let U=planar?[-T[1],T[0],0]:V.norm(V.sub(up,V.mul(T,V.dot(up,T))));const W=V.cross(T,U);this.T.push(T);this.U.push(U);this.W.push(W);
      if(i)this.S.push(this.S[i-1]+V.len(V.sub(c[i],c[i-1])));}
    this.len=this.S[this.n-1];
    this.sp=[];const G=6;for(let i=0;i<c.length-1;i+=G){const e=Math.min(c.length-1,i+G);const m=c[(i+e)>>1];let r=0;for(let j=i;j<=e;j++)r=Math.max(r,V.len(V.sub(c[j],m)));this.sp.push([i,e,m[0],m[1],m[2],r])}
    let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9],mr=0;for(const q of c){mr=Math.max(mr,q[3],q[4],q[5]);for(let j=0;j<3;j++){mn[j]=Math.min(mn[j],q[j]);mx[j]=Math.max(mx[j],q[j])}}
    this.bc=V.mix(mn,mx,.5);this.br=0;for(const q of c)this.br=Math.max(this.br,V.len(V.sub(q,this.bc))+Math.max(q[3],q[4],q[5]));
    this.bones=bones;this.bj=bones.map(b=>this.near(...BP(b)).s);
  }
  near(x,y,z){let best=1e18,bi=0,bt=0;const c=this.c;
    for(const g of this.sp){const d=Math.hypot(x-g[2],y-g[3],z-g[4])-g[5];if(d>0&&d*d>best)continue;
      for(let i=g[0];i<g[1];i++){const a=c[i],b=c[i+1];const ex=b[0]-a[0],ey=b[1]-a[1],ez=b[2]-a[2],px=x-a[0],py=y-a[1],pz=z-a[2];
        let t=(px*ex+py*ey+pz*ez)/(ex*ex+ey*ey+ez*ez);t=t<0?0:t>1?1:t;const qx=px-ex*t,qy=py-ey*t,qz=pz-ez*t,q=qx*qx+qy*qy+qz*qz;if(q<best){best=q;bi=i;bt=t}}}
    return{i:bi,t:bt,s:this.S[bi]+(this.S[bi+1]-this.S[bi])*bt};}
  full(x,y,z){const r=this.near(x,y,z),{i,t}=r,a=this.c[i],b=this.c[i+1],Ta=this.T[i],Tb=this.T[i+1],Ua=this.U[i],Ub=this.U[i+1],Wa=this.W[i],Wb=this.W[i+1];
    const m=(p,q)=>p+(q-p)*t;const dx=x-m(a[0],b[0]),dy=y-m(a[1],b[1]),dz=z-m(a[2],b[2]);
    const u=dx*m(Ua[0],Ub[0])+dy*m(Ua[1],Ub[1])+dz*m(Ua[2],Ub[2]),w=dx*m(Wa[0],Wb[0])+dy*m(Wa[1],Wb[1])+dz*m(Wa[2],Wb[2]),v=dx*m(Ta[0],Tb[0])+dy*m(Ta[1],Tb[1])+dz*m(Ta[2],Tb[2]);
    const ru=u>0?m(a[3],b[3]):m(a[4],b[4]),rw=m(a[5],b[5]),rv=Math.min(ru,rw);
    const au=Math.abs(u)/ru,aw=Math.abs(w)/rw,av=Math.abs(v)/rv,l=Math.hypot(u,w,v);
    let k0=this.p===2?Math.hypot(au,aw):Math.pow(Math.pow(au,this.p)+Math.pow(aw,this.p),1/this.p);k0=Math.hypot(k0,av);
    r.d=k0<1e-4?-Math.min(ru,rw):l*(1-1/k0); if(l<1e-5)r.d=-Math.min(ru,rw);
    r.u=u;r.w=w;r.vn=l>1e-6?u/l:0;return r;}
  eval(x,y,z){return this.full(x,y,z).d}
  weights(x,y,z,out,g){const B=this.bones;if(!B.length)return;if(B.length===1){out[BI[B[0]]]=(out[BI[B[0]]]||0)+g;return}
    const s=this.near(x,y,z).s,J=this.bj;let left=g;
    // bone i spans joint i .. i+1; blend over a window around each joint
    for(let i=B.length-1;i>0;i--){const w=Math.max(.02,.42*Math.min(Math.abs(J[i]-J[i-1]),i<B.length-1?Math.abs(J[i+1]-J[i]):1e9));const f=J[i]>J[i-1]?ss(J[i]-w,J[i]+w,s):1-ss(J[i]-w,J[i]+w,s);out[BI[B[i]]]=(out[BI[B[i]]]||0)+left*f;left*=1-f}
    out[BI[B[0]]]=(out[BI[B[0]]]||0)+left;}
  flow(x,y,z){const r=this.near(x,y,z);return this.T[r.i]}
}
export class Ell{ // oriented ellipsoid
  constructor(c,r,{x=[1,0,0],y=[0,1,0],bones=[],k=.08,mask=0,xf=null,xfd=null}={}){
    if(xf){c=xf(c);} if(xfd){x=xfd(x);y=xfd(y)}
    this.c=c;this.r=r;this.X=V.norm(x);this.Z=V.norm(V.cross(this.X,y));this.Y=V.cross(this.Z,this.X);this.bones=bones;this.k=k;this.mask=mask;this.bc=c;this.br=Math.max(...r)}
  eval(x,y,z){const d=[x-this.c[0],y-this.c[1],z-this.c[2]],a=V.dot(d,this.X),b=V.dot(d,this.Y),c=V.dot(d,this.Z),r=this.r;
    const k0=Math.hypot(a/r[0],b/r[1],c/r[2]),k1=Math.hypot(a/(r[0]*r[0]),b/(r[1]*r[1]),c/(r[2]*r[2]));return k0<1e-4?-Math.min(...r):k0*(k0-1)/k1}
  weights(x,y,z,out,g){const b=this.bones;for(const n of b)out[BI[n]]=(out[BI[n]]||0)+g/b.length}
  flow(){return this.X}
}
