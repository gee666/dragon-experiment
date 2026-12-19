// All dragon materials (skin, mouth, horn, claws, teeth, eyes, wing membrane) and their textures.
import * as THREE from 'three';
import { random } from '../lib/random.js';
import { TAU } from '../lib/math.js';
import { canvasTexture } from './canvasTexture.js';
import { makeScaleMaps } from './scaleMaps.js';

export function createDragonMaterials(renderer) {
  const bodyMaps=makeScaleMaps(renderer,true),limbMaps=makeScaleMaps(renderer,false);
  const skinMaterial=m=>new THREE.MeshPhysicalMaterial({map:m.color,bumpMap:m.height,bumpScale:2.4,roughnessMap:m.rough,roughness:1,metalness:0,vertexColors:true,clearcoat:.28,clearcoatRoughness:.42});
  const bodySkin=skinMaterial(bodyMaps),limbSkin=skinMaterial(limbMaps);
  const mouthMat=new THREE.MeshPhysicalMaterial({color:0x5b1d1a,roughness:.38,clearcoat:.5,side:THREE.DoubleSide});
  const tongueMat=new THREE.MeshPhysicalMaterial({color:0x7d3330,roughness:.35,clearcoat:.6});
  const throatMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,side:THREE.BackSide});
  const mouthLiningMat=new THREE.MeshPhysicalMaterial({color:0x4a1715,roughness:.42,clearcoat:.4,side:THREE.BackSide});
  const hornMat=new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.5,metalness:0,clearcoat:.2,clearcoatRoughness:.45});
  const clawMat=new THREE.MeshPhysicalMaterial({color:0x17130f,roughness:.25,clearcoat:.8,clearcoatRoughness:.2});
  const toothMat=new THREE.MeshPhysicalMaterial({color:0xe6dcc0,vertexColors:true,roughness:.32,clearcoat:.5});
  const nostrilMat=new THREE.MeshStandardMaterial({color:0x080605,roughness:.9});

  const eyeTexture=canvasTexture(renderer,256,(ctx,s)=>{
    const g=ctx.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);
    g.addColorStop(0,'#fff2a6');g.addColorStop(.22,'#f2b632');g.addColorStop(.58,'#cf6912');g.addColorStop(.84,'#6a2806');g.addColorStop(1,'#120502');
    ctx.fillStyle=g;ctx.fillRect(0,0,s,s);
    for(let i=0;i<420;i++){const a=random()*TAU,r0=s*(.08+random()*.1),r1=s*(.3+random()*.18);
      ctx.beginPath();ctx.moveTo(s/2+Math.cos(a)*r0,s/2+Math.sin(a)*r0);ctx.lineTo(s/2+Math.cos(a+.05)*r1,s/2+Math.sin(a+.05)*r1);
      ctx.strokeStyle=random()<.5?'rgba(255,226,130,.16)':'rgba(70,24,0,.2)';ctx.lineWidth=1+random();ctx.stroke();}
    ctx.shadowColor='rgba(0,0,0,.9)';ctx.shadowBlur=10;ctx.fillStyle='#040202';
    ctx.beginPath();ctx.ellipse(s/2,s/2,s*.05,s*.38,0,0,TAU);ctx.fill();
  });
  const eyeMat=new THREE.MeshPhysicalMaterial({map:eyeTexture,emissiveMap:eyeTexture,emissive:0xffffff,emissiveIntensity:.35,roughness:.08,clearcoat:1,clearcoatRoughness:.03});

  const membraneTexture=canvasTexture(renderer,1024,(ctx,s)=>{
    ctx.fillStyle='#4a3c31';ctx.fillRect(0,0,s,s);
    for(let i=0;i<500;i++){const l=random()<.5;ctx.fillStyle=l?'rgba(150,120,90,.05)':'rgba(20,12,8,.07)';
      ctx.beginPath();ctx.ellipse(random()*s,random()*s,10+random()*70,6+random()*40,random()*TAU,0,TAU);ctx.fill();}
    for(let i=0;i<2600;i++){const x=random()*s,y=random()*s,w=8+random()*26;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+w*.5,y+(random()-.5)*5,x+w,y+(random()-.5)*3);
      ctx.strokeStyle=random()<.5?'rgba(190,160,120,.06)':'rgba(15,8,5,.09)';ctx.lineWidth=.8+random();ctx.stroke();}
    const vein=(x,y,w,depth)=>{ctx.beginPath();ctx.moveTo(x,y);let cx=x,cy=y;
      while(cy>0&&w>.4){const nx=cx+(random()-.5)*26,ny=cy-14-random()*18;ctx.lineTo(nx,ny);cx=nx;cy=ny;w*=.985;
        if(depth<3&&random()<.07){ctx.strokeStyle='rgba(42,18,14,.5)';ctx.lineWidth=w;ctx.stroke();vein(cx,cy,w*.6,depth+1);ctx.beginPath();ctx.moveTo(cx,cy);}}
      ctx.strokeStyle='rgba(42,18,14,.5)';ctx.lineWidth=w;ctx.stroke();};
    for(let i=0;i<14;i++)vein(random()*s,s+10,2.5+random()*2,0);
  });
  const membraneMat=new THREE.MeshStandardMaterial({map:membraneTexture,color:0xa39484,roughness:.72,metalness:0,side:THREE.DoubleSide,bumpMap:membraneTexture,bumpScale:.6});
  // Light shining through the membrane: view-space directions of sun and rim, updated each frame.
  const membraneUniforms={uLight1:{value:new THREE.Vector3()},uLight2:{value:new THREE.Vector3()}};
  membraneMat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,membraneUniforms);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uLight1;uniform vec3 uLight2;')
      .replace('#include <opaque_fragment>',`
        float b1=max(0.,-dot(normal,uLight1)),b2=max(0.,-dot(normal,uLight2));
        vec3 thru=diffuseColor.rgb*vec3(1.,.62,.42);
        outgoingLight+=thru*(b1*1.3*vec3(1.,.82,.6)+b2*.35*vec3(.55,.68,.8));
        #include <opaque_fragment>`);
  };

  return { bodySkin, limbSkin, mouthMat, tongueMat, throatMat, mouthLiningMat, hornMat, clawMat, toothMat, nostrilMat, eyeMat, membraneMat, membraneUniforms };
}
