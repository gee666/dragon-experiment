// Body: one continuous surface from tail tip to the back of the skull (tail, torso and neck).
import * as THREE from 'three';
import { TAU, V3, fbm, gauss, spline1 } from '../lib/math.js';
import { sweep } from '../lib/sweep.js';

export const bodyCtrl=[ // x, y, z, half-width, half-depth  (tail tip first, neck end last)
  [2.95,.24,-.75,.03,.028],[3.25,.24,-1.9,.085,.075],[2.7,.27,-3.3,.155,.14],[1.45,.38,-4.05,.235,.215],
  [.3,.74,-3.65,.335,.315],[-.05,1.3,-2.65,.46,.45],[0,1.76,-1.6,.64,.6],[0,1.94,-.55,.72,.76],
  [0,2.06,.45,.64,.8],[0,2.62,1.08,.42,.48],[0,3.3,1.32,.3,.33],[0,3.86,1.3,.26,.28],[0,4.16,1.46,.24,.26]
];
export const NC=bodyCtrl.length,RINGS=230;

export function createBody(dragon, M) {
  const bodyW=bodyCtrl.map(c=>c[3]),bodyH=bodyCtrl.map(c=>c[4]);
  const ringT=new Float32Array(RINGS),ringW=new Float32Array(RINGS),ringH=new Float32Array(RINGS);
  // Live control points; the animation moves these, then calls bodyPath() + body.userData.build().
  const ctrlNow=bodyCtrl.map(c=>V3(c[0],c[1],c[2]));
  function bodyPath(breath=0){
    const curve=new THREE.CatmullRomCurve3(ctrlNow,false,'centripetal'),pts=[];
    for(let i=0;i<RINGS;i++){
      const tp=curve.getUtoTmapping(i/(RINGS-1)),ti=tp*(NC-1),chest=1+breath*gauss(ti,7.6,1.1),tip=Math.min(1,Math.sqrt(i/4));
      ringT[i]=ti;ringW[i]=spline1(bodyW,ti)*chest*tip;ringH[i]=spline1(bodyH,ti)*chest*tip;pts.push(curve.getPoint(tp));
    }
    return pts;
  }
  const bodyShape=(i,t,a)=>{
    const w=ringW[i],h=ringH[i],ti=ringT[i],s=Math.sin(a),c=Math.cos(a),aa=Math.abs(a>Math.PI?a-TAU:a);
    const x=Math.sign(s)*Math.pow(Math.abs(s),.86)*w;
    let y=Math.sign(c)*Math.pow(Math.abs(c),.92)*h*(c<0?.94:1);
    const r=1+.024*fbm(c*1.6,s*1.6,ti*2.2)
      +.1*gauss(ti,6.05,.5)*gauss(aa,1.5,.5)
      +.08*gauss(ti,8.05,.45)*gauss(aa,1.15,.45)
      +.022*gauss(ti,7.1,.9)*gauss(aa,1.85,.5)*Math.sin(ti*15);
    y+=h*.07*gauss(aa,0,.2);
    return [x*r,y*r];
  };
  const bodyTint=(t,a,i)=>{
    const ti=ringT[i],c=Math.cos(a),s=Math.sin(a),m=.86+.2*fbm(c*1.2+3,s*1.2,ti*1.3)-.1*Math.max(0,c),hue=.05*fbm(c+9,s,ti*.8);
    return [m*(1+hue),m,m*(1-hue)];
  };
  const body=sweep(dragon,{pts:bodyPath(0),radial:60,shape:bodyShape,material:M.bodySkin,tint:bodyTint});
  return { body, ctrlNow, bodyPath, ringH };
}
