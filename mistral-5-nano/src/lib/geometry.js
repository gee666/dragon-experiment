// Generic mesh helpers shared by the environment and the dragon.
import * as THREE from 'three';
import { lerp, TAU } from './math.js';

export function organicGeometry(geometry, amount=.025, frequency=4) {
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
    const n = Math.sin(x*frequency + y*2.3) * Math.cos(z*frequency - y*1.7) + .35*Math.sin((x+y+z)*frequency*2.1);
    const k = 1 + amount*n; p.setXYZ(i,x*k,y*k,z*k);
  }
  geometry.computeVertexNormals(); return geometry;
}
export function blob(parent, position, scale, material, amount=.025, segments=40) {
  const g = organicGeometry(new THREE.SphereGeometry(1, segments, Math.max(20, segments*.65|0)), amount);
  const m = new THREE.Mesh(g, material); m.position.set(...position); m.scale.set(...scale);
  if(!m.geometry.attributes.uv){const uv=[];for(let i=0;i<g.attributes.position.count;i++)uv.push(g.attributes.position.getX(i)*.5+.5,g.attributes.position.getY(i)*.5+.5);g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));}
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
export function taperedTube(parent, points, radii, material, segments=48, radial=12, ridged=false) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(segments, false);
  const pos=[], uv=[], idx=[];
  for (let i=0; i<=segments; i++) {
    const t=i/segments, p=curve.getPointAt(t), rt=t*(radii.length-1), ri=Math.min(radii.length-2,Math.floor(rt)), f=rt-ri;
    let r=lerp(radii[ri],radii[ri+1],f);
    if (ridged) r *= 1 + .075*Math.sin(t*75);
    for (let j=0; j<=radial; j++) {
      const a=j/radial*TAU, n=frames.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i],Math.sin(a));
      const v=p.clone().addScaledVector(n,r*(1+.025*Math.sin(a*9+t*35))); pos.push(v.x,v.y,v.z); uv.push(j/radial*3,t*8);
      if (i<segments && j<radial) { const k=i*(radial+1)+j; idx.push(k,k+radial+1,k+1,k+1,k+radial+1,k+radial+2); }
    }
  }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx); g.computeVertexNormals();
  const m=new THREE.Mesh(g,material); m.castShadow=true; m.receiveShadow=true; parent.add(m); return m;
}
export function coneBetween(parent, a, b, radius, material, segments=10, radiusEnd=0) {
  const av=new THREE.Vector3(...a), bv=new THREE.Vector3(...b), d=bv.clone().sub(av), len=d.length();
  const g=radiusEnd>0?new THREE.CylinderGeometry(radius,radiusEnd,len,segments,1):new THREE.ConeGeometry(radius,len,segments);
  const m=new THREE.Mesh(g,material);
  m.position.copy(av).add(bv).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  m.castShadow=true; parent.add(m); return m;
}
export function line(parent, points, material, closed=false) {
  const g=new THREE.BufferGeometry().setFromPoints(points.map(p=>new THREE.Vector3(...p)));
  const l=closed?new THREE.LineLoop(g,material):new THREE.Line(g,material); parent.add(l); return l;
}
// Adds an all-white vertex colour attribute (needed by vertexColors materials).
export function withColor(g){g.setAttribute('color',new THREE.Float32BufferAttribute(new Array(g.attributes.position.count*3).fill(1),3));return g;}
