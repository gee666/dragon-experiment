// Eyes with blinking lids, nostrils, horns and cheek spikes, plus the point fire is breathed from.
import * as THREE from 'three';
import { lerp, TAU, V3 } from '../lib/math.js';
import { withColor } from '../lib/geometry.js';
import { sweep, curvePts } from '../lib/sweep.js';

const hornTint=t=>{const k=Math.pow(t,2);return [lerp(.035,.36,k),lerp(.03,.3,k),lerp(.025,.22,k)];};

export function createHeadDetails(M, { head, jaw }) {
  const eyeGeo=new THREE.SphereGeometry(1,32,24);
  {const p=eyeGeo.attributes.position,uv=eyeGeo.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)*.5+.5,p.getY(i)*.5+.5);}
  const lids=[];
  function hornTube(parent,ctrl,r0,ridged=true){
    return sweep(parent,{pts:curvePts(ctrl,39),up:V3(0,1,0),radial:16,material:M.hornMat,tint:t=>hornTint(t),
      shape:(i,t,a)=>{const r=r0*Math.pow(1-t,.85)+.003,rg=ridged?1+.07*Math.sin(t*46)*(1-t):1;return [Math.sin(a)*r*.85*rg,Math.cos(a)*r*rg];}});
  }
  for(const s of [-1,1]){
    const eye=new THREE.Group();eye.position.set(s*.232,.088,.37);
    const ez=V3(s*.85,.22,.45).normalize(),ex=new THREE.Vector3().crossVectors(V3(0,1,0),ez).normalize(),ey=new THREE.Vector3().crossVectors(ez,ex);
    eye.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex,ey,ez));head.add(eye);
    const ball=new THREE.Mesh(eyeGeo,M.eyeMat);ball.scale.setScalar(.07);eye.add(ball);
    const upperLid=new THREE.Mesh(withColor(new THREE.SphereGeometry(.079,32,16,0,TAU,0,1.2)),M.limbSkin);
    const lowerLid=new THREE.Mesh(withColor(new THREE.SphereGeometry(.077,32,12,0,TAU,Math.PI-1.15,1.15)),M.limbSkin);
    upperLid.castShadow=lowerLid.castShadow=true;eye.add(upperLid,lowerLid);lids.push({upperLid,lowerLid});
    const nostril=new THREE.Mesh(new THREE.SphereGeometry(1,16,10),M.nostrilMat);nostril.position.set(s*.085,.14,1.25);nostril.scale.set(.026,.013,.034);nostril.rotation.y=s*.4;head.add(nostril);
    // Main swept-back horn, lower horn, brow spike, three cheek spikes, jaw spike.
    hornTube(head,[[s*.15,.22,-.1],[s*.25,.36,-.45],[s*.35,.43,-.85],[s*.43,.38,-1.22],[s*.46,.25,-1.5]],.085);
    hornTube(head,[[s*.28,.04,-.1],[s*.4,0,-.4],[s*.5,-.06,-.7]],.055);
    hornTube(head,[[s*.2,.25,.36],[s*.25,.31,.22],[s*.28,.33,.1]],.028,false);
    for(let k=0;k<3;k++)hornTube(head,[[s*.3,-.02-k*.06,.12-k*.08],[s*.4,-.05-k*.065,0-k*.09],[s*.48,-.08-k*.07,-.12-k*.1]],.03,false);
    hornTube(jaw,[[s*.2,-.15,.05],[s*.3,-.22,-.12],[s*.36,-.3,-.25]],.032,false);
  }
  const fireOrigin=new THREE.Object3D();fireOrigin.position.set(0,-.02,1.38);head.add(fireOrigin);
  return { lids, fireOrigin };
}
