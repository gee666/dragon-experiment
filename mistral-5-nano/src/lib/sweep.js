// Swept-surface toolkit used to build the dragon: body, limbs, bones, claws, horns.
import * as THREE from 'three';
import { TAU, V3, fbm, gauss, angleDiff, keyed } from './math.js';
import { organicGeometry, withColor } from './geometry.js';

// Rotation-minimising frames keep a swept cross-section from twisting along a bent path.
export function frames(pts,upHint){
  const n=pts.length,T=[],U=[],S=[];
  for(let i=0;i<n;i++)T.push(pts[Math.min(n-1,i+1)].clone().sub(pts[Math.max(0,i-1)]).normalize());
  const u0=upHint.clone().addScaledVector(T[0],-upHint.dot(T[0]));
  if(u0.lengthSq()<1e-6)u0.set(T[0].y,-T[0].x,0);
  U.push(u0.normalize());
  const v1=new THREE.Vector3(),v2=new THREE.Vector3(),rL=new THREE.Vector3(),tL=new THREE.Vector3();
  for(let i=1;i<n;i++){
    v1.subVectors(pts[i],pts[i-1]);const c1=v1.dot(v1);
    if(c1<1e-12){U.push(U[i-1].clone());continue;}
    rL.copy(U[i-1]).addScaledVector(v1,-2/c1*v1.dot(U[i-1]));
    tL.copy(T[i-1]).addScaledVector(v1,-2/c1*v1.dot(T[i-1]));
    v2.subVectors(T[i],tL);const c2=v2.dot(v2),r=rL.clone();
    if(c2>1e-12)r.addScaledVector(v2,-2/c2*v2.dot(rL));
    U.push(r.normalize());
  }
  for(let i=0;i<n;i++)S.push(new THREE.Vector3().crossVectors(U[i],T[i]).normalize());
  return {T,U,S};
}
// Sweeps a cross-section along a path; shape(i,t,a) returns [side, up] offsets, a=0 on the "up" side.
// uScale sets how many texture repeats along the path fit one perimeter length (keep it equal to vrep for square texels).
// uv(t,a) -> [u,v] replaces that mapping with a custom one (e.g. a texture painted for this one surface).
// Faces for which mouth(t,a) is true get mouthMaterial (second material group).
// orient(points) -> {T,U,S} replaces the rotation-minimising frames (e.g. to pin which side is up).
// warp(i,j,point) may move each placed vertex (a Vector3, changed in place), e.g. to press a sole flat on the ground.
// refine(positions) may adjust the whole vertex array (ring by ring, radial+1 vertices each) once all are placed.
// The returned mesh has userData.build(points) to re-sweep it along a new path (used for animation).
const _warped=new THREE.Vector3();
export function sweep(parent,{pts,up=new THREE.Vector3(0,1,0),radial=32,shape,material,mouth=null,mouthMaterial=null,tint=null,vrep=1,uScale=2,uv:uvMap=null,orient=null,warp=null,refine=null}){
  const rings=pts.length,stride=radial+1,count=rings*stride;
  const pos=new Float32Array(count*3),uv=new Float32Array(count*2),col=new Float32Array(count*3).fill(1);
  const skinIdx=[],mouthIdx=[];
  for(let i=0;i<rings-1;i++)for(let j=0;j<radial;j++){
    const k=i*stride+j;
    (mouth&&mouth((i+.5)/(rings-1),(j+.5)/radial*TAU)?mouthIdx:skinIdx).push(k,k+stride,k+1,k+1,k+stride,k+stride+1);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setAttribute('color',new THREE.BufferAttribute(col,3));
  g.setIndex([...skinIdx,...mouthIdx]);
  if(mouthIdx.length){g.addGroup(0,skinIdx.length,0);g.addGroup(skinIdx.length,mouthIdx.length,1);}
  const mesh=new THREE.Mesh(g,mouthIdx.length?[material,mouthMaterial]:material);
  mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);
  const off=[];
  function build(points,first){
    const F=orient?orient(points):frames(points,up);let along=0;
    for(let i=0;i<rings;i++){
      const t=i/(rings-1),p=points[i];let perim=0;
      for(let j=0;j<=radial;j++){
        const a=j/radial*TAU,o=shape(i,t,a);off[j]=o;
        if(j)perim+=Math.hypot(o[0]-off[j-1][0],o[1]-off[j-1][1]);
        const k=(i*stride+j)*3,S=F.S[i],U=F.U[i];
        pos[k]=p.x+S.x*o[0]+U.x*o[1];pos[k+1]=p.y+S.y*o[0]+U.y*o[1];pos[k+2]=p.z+S.z*o[0]+U.z*o[1];
        if(warp){_warped.fromArray(pos,k);warp(i,j,_warped);_warped.toArray(pos,k);}
      }
      if(first){
        if(i)along+=uScale*points[i].distanceTo(points[i-1])/Math.max(perim,.02);
        for(let j=0;j<=radial;j++){
          const k=i*stride+j;
          if(uvMap){const m=uvMap(t,j/radial*TAU);uv[k*2]=m[0];uv[k*2+1]=m[1];}else{uv[k*2]=along;uv[k*2+1]=j/radial*vrep;}
          if(tint){const c=tint(t,j/radial*TAU,i);col[k*3]=c[0];col[k*3+1]=c[1];col[k*3+2]=c[2];}
        }
      }
    }
    if(refine)refine(pos);
    g.attributes.position.needsUpdate=true;g.computeVertexNormals();
    const nrm=g.attributes.normal.array;
    for(let i=0;i<rings;i++){
      const a=i*stride*3,b=(i*stride+radial)*3;
      for(let c=0;c<3;c++){const m=(nrm[a+c]+nrm[b+c])*.5;nrm[a+c]=nrm[b+c]=m;}
    }
    g.computeBoundingSphere();
    mesh.userData.frames=F;
  }
  build(pts,true);mesh.userData.build=p=>build(p,false);
  return mesh;
}
export function curvePts(ctrl,n){return new THREE.CatmullRomCurve3(ctrl.map(p=>p.isVector3?p:V3(...p)),false,'centripetal').getSpacedPoints(n);}
export const limbTint=(t,a)=>{const m=.88+.16*fbm(Math.cos(a)*1.5,Math.sin(a)*1.5,t*6);return [m*1.02,m,m*.96];};
// A limb or bone: tapered elliptical tube with optional muscle bulges [t, angle, amount, tWidth, aWidth].
export function tube(parent,ctrl,wKeys,hKeys,material,{rings=40,radial=16,up=V3(0,0,1),bumps=[],side=1,noise=.018,tint=limbTint}={}){
  const pts=curvePts(ctrl,rings-1);
  return sweep(parent,{pts,up,radial,material,tint,shape:(i,t,a)=>{
    const sa=a>Math.PI?a-TAU:a;let r=1+noise*fbm(Math.cos(a)*2,Math.sin(a)*2,t*9);
    for(const b of bumps)r+=b[2]*gauss(t,b[0],b[3]||.08)*gauss(angleDiff(sa,b[1]*side),0,b[4]||.7);
    return [Math.sin(a)*keyed(wKeys,t)*r,Math.cos(a)*keyed(hKeys,t)*r];
  }});
}
// Curved, laterally flattened claw growing from base along dir and hooking towards -down.
export function claw(parent,base,dir,down,size,len,mat){
  const pts=[],R=len/1.25;
  for(let k=0;k<=14;k++){const th=k/14*1.25;pts.push(base.clone().addScaledVector(dir,R*Math.sin(th)).addScaledVector(down,R*(1-Math.cos(th))));}
  return sweep(parent,{pts,up:down.clone().negate(),radial:10,material:mat,tint:null,shape:(i,t,a)=>{
    const r=size*Math.pow(1-t,.7)+.002;return [Math.sin(a)*r*.62,Math.cos(a)*r];
  }});
}
export function skinBlob(parent,p,s,mat){
  const g=withColor(organicGeometry(new THREE.SphereGeometry(1,28,18),.03,5));
  const m=new THREE.Mesh(g,mat);m.position.copy(p);m.scale.set(...s);m.castShadow=m.receiveShadow=true;parent.add(m);return m;
}
