// Fire breath: particle breath in two passes (additive flame and soft smoke) plus the flickering mouth light.
import * as THREE from 'three';
import { random } from '../lib/random.js';
import { clamp } from '../lib/math.js';

export function createBreath(scene, { glowTexture, smokeTexture }, { head, fireOrigin }) {
  const fireLight=new THREE.PointLight(0xff6b21,0,7,2);scene.add(fireLight);

  const fireCount=180,smokeCount=150;
  const firePos=new Float32Array(fireCount*3),fireColor=new Float32Array(fireCount*3),fireSize=new Float32Array(fireCount),fireAlpha=new Float32Array(fireCount);
  const smokePos=new Float32Array(smokeCount*3),smokeSize=new Float32Array(smokeCount),smokeAlpha=new Float32Array(smokeCount);
  const fireParticles=[],smokeParticles=[];
  for(let i=0;i<fireCount;i++){fireParticles.push({life:0,max:1,vel:new THREE.Vector3()});firePos[i*3+1]=-100;}
  for(let i=0;i<smokeCount;i++){smokeParticles.push({life:0,max:1,vel:new THREE.Vector3()});smokePos[i*3+1]=-100;}
  const fireGeo=new THREE.BufferGeometry();fireGeo.setAttribute('position',new THREE.BufferAttribute(firePos,3));fireGeo.setAttribute('color',new THREE.BufferAttribute(fireColor,3));fireGeo.setAttribute('aSize',new THREE.BufferAttribute(fireSize,1));fireGeo.setAttribute('aAlpha',new THREE.BufferAttribute(fireAlpha,1));
  const fireMat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexColors:true,
    uniforms:{map:{value:glowTexture}},
    vertexShader:`attribute float aSize;attribute float aAlpha;varying vec3 vColor;varying float vAlpha;void main(){vColor=color;vAlpha=aAlpha;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=aSize*(300./-mv.z);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform sampler2D map;varying vec3 vColor;varying float vAlpha;void main(){vec4 t=texture2D(map,gl_PointCoord);gl_FragColor=vec4(vColor,t.a*vAlpha);}`
  });
  const firePoints=new THREE.Points(fireGeo,fireMat);firePoints.frustumCulled=false;scene.add(firePoints);
  const smokeGeo=new THREE.BufferGeometry();smokeGeo.setAttribute('position',new THREE.BufferAttribute(smokePos,3));smokeGeo.setAttribute('aSize',new THREE.BufferAttribute(smokeSize,1));smokeGeo.setAttribute('aAlpha',new THREE.BufferAttribute(smokeAlpha,1));
  const smokeMat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{map:{value:smokeTexture},tint:{value:new THREE.Color(0x59615e)}},
    vertexShader:`attribute float aSize;attribute float aAlpha;varying float vAlpha;void main(){vAlpha=aAlpha;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=aSize*(300./-mv.z);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform sampler2D map;uniform vec3 tint;varying float vAlpha;void main(){vec4 t=texture2D(map,gl_PointCoord);gl_FragColor=vec4(tint,t.a*vAlpha);}`
  });
  const smokePoints=new THREE.Points(smokeGeo,smokeMat);smokePoints.frustumCulled=false;scene.add(smokePoints);
  let fireCursor=0,smokeCursor=0,fireAccumulator=0,smokeAccumulator=0;
  const mouthWorld=new THREE.Vector3(),mouthDir=new THREE.Vector3();
  function emitFire(dt) {
    fireAccumulator+=dt;fireOrigin.getWorldPosition(mouthWorld);mouthDir.set(0,0,1).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion())).normalize();
    while(fireAccumulator>.012) {
      fireAccumulator-=.012;const i=fireCursor++%fireCount,p=fireParticles[i],spread=.13;
      p.life=p.max=.55+random()*.65;p.vel.copy(mouthDir).multiplyScalar(4.2+random()*2.2);
      p.vel.x+=(random()-.5)*spread;p.vel.y+=(random()-.5)*spread+.25;p.vel.z+=(random()-.5)*spread;
      firePos[i*3]=mouthWorld.x+(random()-.5)*.09;firePos[i*3+1]=mouthWorld.y+(random()-.5)*.07;firePos[i*3+2]=mouthWorld.z+(random()-.5)*.09;
      const heat=random();fireColor[i*3]=1;fireColor[i*3+1]=.25+heat*.55;fireColor[i*3+2]=.035+heat*.12;fireSize[i]=.22+random()*.28;fireAlpha[i]=1;
    }
  }
  function stopFire(){fireAccumulator=0;}
  function emitSmoke(dt,amount=1) {
    smokeAccumulator+=dt*amount;fireOrigin.getWorldPosition(mouthWorld);mouthDir.set(0,0,1).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion())).normalize();
    while(smokeAccumulator>.07) {
      smokeAccumulator-=.07;const i=smokeCursor++%smokeCount,p=smokeParticles[i];p.life=p.max=1.8+random()*1.8;
      p.vel.copy(mouthDir).multiplyScalar(.35+random()*.45);p.vel.x+=(random()-.5)*.25;p.vel.y=.25+random()*.35;p.vel.z+=(random()-.5)*.25;
      smokePos[i*3]=mouthWorld.x+(random()-.5)*.12;smokePos[i*3+1]=mouthWorld.y+(random()-.5)*.1;smokePos[i*3+2]=mouthWorld.z+(random()-.5)*.12;
      smokeSize[i]=.3+random()*.35;smokeAlpha[i]=.45;
    }
  }
  function updateParticles(dt) {
    for(let i=0;i<fireCount;i++) {
      const p=fireParticles[i];if(p.life<=0){fireAlpha[i]=0;continue;}p.life-=dt;
      firePos[i*3]+=p.vel.x*dt;firePos[i*3+1]+=p.vel.y*dt;firePos[i*3+2]+=p.vel.z*dt;
      p.vel.multiplyScalar(1-dt*.7);p.vel.y+=dt*.45;const t=clamp(p.life/p.max,0,1);
      fireAlpha[i]=Math.sin(t*Math.PI)*.85;fireSize[i]+=.18*dt;
      fireColor[i*3]=1;fireColor[i*3+1]=.18+t*.55;fireColor[i*3+2]=.02+t*.12;
    }
    for(let i=0;i<smokeCount;i++) {
      const p=smokeParticles[i];if(p.life<=0){smokeAlpha[i]=0;continue;}p.life-=dt;
      smokePos[i*3]+=p.vel.x*dt;smokePos[i*3+1]+=p.vel.y*dt;smokePos[i*3+2]+=p.vel.z*dt;
      p.vel.x+=dt*.08;p.vel.y+=dt*.1;p.vel.z-=dt*.05;const t=clamp(p.life/p.max,0,1);
      smokeAlpha[i]=Math.sin(t*Math.PI)*.32;smokeSize[i]+=.32*dt;
    }
    fireGeo.attributes.position.needsUpdate=true;fireGeo.attributes.color.needsUpdate=true;fireGeo.attributes.aSize.needsUpdate=true;fireGeo.attributes.aAlpha.needsUpdate=true;
    smokeGeo.attributes.position.needsUpdate=true;smokeGeo.attributes.aSize.needsUpdate=true;smokeGeo.attributes.aAlpha.needsUpdate=true;
  }
  function updateFireLight(t,fireActive,roaring){
    fireOrigin.getWorldPosition(mouthWorld);fireLight.position.copy(mouthWorld).add(new THREE.Vector3(0,.1,.35));
    fireLight.intensity=fireActive?18+Math.sin(t*23)*5:roaring?5:0;
  }
  return { emitFire, stopFire, emitSmoke, updateParticles, updateFireLight, fireLight };
}
