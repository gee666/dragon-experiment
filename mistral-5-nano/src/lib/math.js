import * as THREE from 'three';

export const lerp = THREE.MathUtils.lerp;
export const clamp = THREE.MathUtils.clamp;
export const TAU = Math.PI * 2;
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// Small value-noise helpers for organic surface detail.
export function hash3(x,y,z){const h=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return h-Math.floor(h);}
export function vnoise(x,y,z){
  const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),xf=x-xi,yf=y-yi,zf=z-zi;
  const u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf),w=zf*zf*(3-2*zf);let r=0;
  for(let dz=0;dz<2;dz++)for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++)
    r+=hash3(xi+dx,yi+dy,zi+dz)*(dx?u:1-u)*(dy?v:1-v)*(dz?w:1-w);
  return r*2-1;
}
export const fbm=(x,y,z)=>vnoise(x,y,z)*.55+vnoise(x*2.1+5.2,y*2.1,z*2.1)*.28+vnoise(x*4.3,y*4.3+1.7,z*4.3)*.17;
export const gauss=(x,c,w)=>{const q=(x-c)/w;return Math.exp(-q*q);};
export const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const smoothstep=(e0,e1,x)=>{const t=clamp((x-e0)/(e1-e0),0,1);return t*t*(3-2*t);};
// Critically damped follow of `target` (stable for any dt). state: { value, velocity }, changed in place; smoothTime is
// roughly the time to reach the target. Returns the new value.
export function smoothDamp(state,target,smoothTime,dt){
  const omega=2/Math.max(1e-4,smoothTime),x=omega*dt,decay=1/(1+x+.48*x*x+.235*x*x*x);
  const change=state.value-target,temp=(state.velocity+omega*change)*dt;
  state.velocity=(state.velocity-omega*temp)*decay;
  state.value=target+(change+temp)*decay;
  return state.value;
}
// Point at s (0..1) on the 2D cubic Bezier p0..p3 (each [x, y]).
export function bezier2(p0,p1,p2,p3,s){
  const r=1-s,a=r*r*r,b=3*r*r*s,c=3*r*s*s,d=s*s*s;
  return [a*p0[0]+b*p1[0]+c*p2[0]+d*p3[0],a*p0[1]+b*p1[1]+c*p2[1]+d*p3[1]];
}

// Catmull-Rom through evenly spaced values; t runs 0..vals.length-1.
export function spline1(vals,t){
  const n=vals.length-1,x=clamp(t,0,n),i=Math.min(n-1,Math.floor(x)),f=x-i;
  const p0=vals[Math.max(0,i-1)],p1=vals[i],p2=vals[i+1],p3=vals[Math.min(n,i+2)];
  return .5*((2*p1)+(-p0+p2)*f+(2*p0-5*p1+4*p2-p3)*f*f+(-p0+3*p1-3*p2+p3)*f*f*f);
}
// Smooth interpolation through [t, value] keys.
export function keyed(keys,t){
  if(t<=keys[0][0])return keys[0][1];
  for(let i=0;i<keys.length-1;i++){
    const [t0,v1]=keys[i],[t1,v2]=keys[i+1];
    if(t<=t1){
      const f=(t-t0)/(t1-t0),v0=i>0?keys[i-1][1]:v1,v3=i+2<keys.length?keys[i+2][1]:v2;
      const s=f*f*(3-2*f);
      return lerp(v1,v2,s)*.5+.5*(.5*((2*v1)+(-v0+v2)*f+(2*v0-5*v1+4*v2-v3)*f*f+(-v0+3*v1-3*v2+v3)*f*f*f));
    }
  }
  return keys[keys.length-1][1];
}
