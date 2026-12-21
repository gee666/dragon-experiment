import * as THREE from 'three';import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {Dragon} from './dragon.js';import {wingU} from './membrane.js';import {buildWorld,airU} from './world.js';import {Post} from './post.js';import {Fire} from './fire.js';import {Sound} from './audio.js';
const $=s=>document.querySelector(s),P=new URLSearchParams(location.search),clamp=THREE.MathUtils.clamp,ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const ren=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance',stencil:false,depth:false,preserveDrawingBuffer:P.has('shot')});
document.body.prepend(ren.domElement);ren.shadowMap.enabled=true;ren.shadowMap.type=THREE.PCFShadowMap;ren.toneMapping=THREE.NoToneMapping;ren.outputColorSpace=THREE.LinearSRGBColorSpace;ren.info.autoReset=false;
// quality tier
const gl=ren.getContext(),dbg=gl.getExtension('WEBGL_debug_renderer_info'),gpu=dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):'';const small=/Mobi|Android|iPhone|iPad/.test(navigator.userAgent)||Math.min(screen.width,screen.height)<700,weak=/Intel|SwiftShader|Mali|Adreno|Microsoft Basic/i.test(gpu)&&!/Arc/i.test(gpu);
const Qn=P.get('q')||(small?'low':weak?'mid':'high');
const tier={high:{head:3072,body:4096,wing:2048,sky:4096,shadow:4096,msaa:4,fire:2,dof:1,pebbles:2600,grass:5200,grassShadow:true,smoke:240,embers:420,px:1.6},mid:{head:2048,body:2048,wing:2048,sky:2048,shadow:2048,msaa:4,fire:3,dof:1,pebbles:1200,grass:2800,grassShadow:false,smoke:160,embers:260,px:1},low:{head:1536,body:2048,wing:1024,sky:2048,shadow:2048,msaa:2,fire:3,dof:0,pebbles:600,grass:1300,grassShadow:false,smoke:110,embers:160,px:1}}[Qn];
const mt=gl.getParameter(gl.MAX_TEXTURE_SIZE);for(const k of['head','body','wing','sky','shadow'])tier[k]=Math.min(tier[k],mt);
const say=t=>{if(P.has('time')){gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));console.log('fin',performance.now()|0,t)}$('#load span').textContent=t;return new Promise(r=>P.has('shot')?setTimeout(r,0):requestAnimationFrame(()=>setTimeout(r,0)))};
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(30,1,.12,2600);
const VIEWS={hero:{p:[17.6,3.3,15.6],t:[-.9,4.15,0],f:37},face:{p:[7.1,5.6,3.9],t:[3.75,5.55,.1],f:27},wing:{p:[-7.5,5.6,12.5],t:[-.6,4.7,0],f:36},claws:{p:[5.4,1.05,4.1],t:[.9,.95,.35],f:30},abyss:{p:[12.8,11.5,8.6],t:[-1.2,2.0,0],f:42}};
const ctl=new OrbitControls(cam,ren.domElement);ctl.enableDamping=true;ctl.dampingFactor=.06;ctl.minDistance=2.2;ctl.maxDistance=46;ctl.maxPolarAngle=2.25;ctl.rotateSpeed=.55;ctl.zoomSpeed=.7;ctl.zoomToCursor=true;
let fit=1;const setView=(n,quick)=>{const v=VIEWS[n];view=n;const d=new THREE.Vector3(...v.p).sub(new THREE.Vector3(...v.t)).multiplyScalar(n==='face'||n==='claws'?Math.max(1,fit*.8):fit).add(new THREE.Vector3(...v.t));go={p:d,t:new THREE.Vector3(...v.t),f:v.f,k:0,p0:cam.position.clone(),t0:ctl.target.clone(),f0:cam.fov};if(quick){cam.position.copy(go.p);ctl.target.copy(go.t);cam.fov=v.f;cam.updateProjectionMatrix();go=null}document.querySelectorAll('[data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===n))};let view='hero',go=null;
await say('Mixing the sky');const world=await buildWorld(ren,scene,tier,say);
const dragon=new Dragon();await dragon.load(ren,tier,say);scene.add(dragon.group);
const sun=new THREE.DirectionalLight(world.sunC,7.2);sun.position.copy(airU.uSun.value).multiplyScalar(45).add(new THREE.Vector3(-2,2,0));sun.target.position.set(-2,2,0);sun.castShadow=true;sun.shadow.mapSize.setScalar(tier.shadow);Object.assign(sun.shadow.camera,{left:-19,right:17,top:13,bottom:-13,near:4,far:90});sun.shadow.bias=-.00035;sun.shadow.normalBias=.022;sun.shadow.radius=2.2;scene.add(sun,sun.target);scene.environmentIntensity=1.25;
const fire=new Fire(tier);fire.addTo(scene);const post=new Post(ren,tier),snd=new Sound();
const resize=()=>{const w=innerWidth,h=innerHeight,pr=Math.min(devicePixelRatio,tier.px)*scaleR;ren.setPixelRatio(pr);ren.setSize(w,h);cam.aspect=w/h;fit=Math.max(1,Math.pow(1.72/cam.aspect,.85));cam.updateProjectionMatrix();post.size(Math.round(w*pr),Math.round(h*pr))};let scaleR=1;resize();addEventListener('resize',()=>{resize();if(!touched)setView(view,true)});setView(P.get('view')||'hero',true);
let touched=false;ctl.addEventListener('start',()=>{touched=true;go=null;orbit=false;$('#orbit')?.classList.remove('on')});
// ------------ performance: each action is a small timeline of targets
const want={jaw:0,heat:0,neckBack:0,neckFwd:0,flap:0,spread:.12,fold:0,crouch:0,rear:0,roar:0,shake:0,lean:0,blink:0,lookY:0,lookP:0};const rate={jaw:9,heat:3.2,neckBack:3.4,neckFwd:5.5,flap:3.2,spread:2.0,fold:1.7,crouch:3.4,rear:1.9,roar:5,shake:8,lean:3,blink:9,lookY:1.6,lookP:1.6};const vel={};
let acts=[],hold={wings:0},orbit=false;const run=(name,dur,fn,end)=>{acts=acts.filter(a=>{if(a.name===name){a.end?.();return false}return true});acts.push({name,t:0,dur,fn,end});};
const btn=(n,on)=>$('#'+n)?.classList.toggle('on',on);
const doFire=(d=3.6)=>{if(acts.some(a=>a.name==='fire'))return;let lit=false,shut=false;btn('fire',true);run('fire',d+2.0,(t,w)=>{w.neckBack+=ss(0,.75,t)*(1-ss(.85,1.15,t));w.heat+=ss(.1,1.0,t)*(1-ss(d+.8,d+1.9,t));w.crouch+=.45*ss(0,.8,t)*(1-ss(d+.6,d+1.6,t));w.neckFwd+=ss(.9,1.25,t)*(1-ss(d+.7,d+1.5,t));w.jaw+=ss(.82,1.05,t)*(1-ss(d+.9,d+1.5,t));w.shake+=.55*ss(1,1.1,t)*(1-ss(d+.7,d+.95,t));w.roar+=.35*ss(.9,1.1,t)*(1-ss(d+.7,d+1,t));w.spread+=.45*ss(.4,1.2,t)*(1-ss(d+.8,d+1.8,t));w.look*=.0;w.sweep=ss(1.0,1.6,t)*(1-ss(d+.6,d+1.2,t));
   if(!lit&&t>1.04){lit=true;fire.start();snd.fire(d-.2)}if(!shut&&t>d+.85){shut=true;fire.stop()}},()=>{fire.stop();btn('fire',false)})};
const doFlap=(n=5)=>{if(acts.some(a=>a.name==='flap'))return;btn('flap',true);const d=n*2*Math.PI/5.4+.9;run('flap',d,(t,w)=>{w.flap=Math.max(w.flap,ss(0,.6,t)*(1-ss(d-1.0,d-.1,t)));w.fold=0;w.lean+=.5*ss(0,.8,t)*(1-ss(d-1,d,t));w.crouch+=.35*Math.max(0,1-Math.abs(t-.35)/.4)},()=>btn('flap',false))};
const doRoar=()=>{if(acts.some(a=>a.name==='roar'||a.name==='fire'))return;btn('roar',true);let s=false;run('roar',3.5,(t,w)=>{w.neckBack+=.6*ss(0,.5,t)*(1-ss(.55,.8,t));w.roar+=ss(.55,.85,t)*(1-ss(2.6,3.3,t));w.jaw+=1.02*ss(.55,.8,t)*(1-ss(2.5,3.0,t));w.shake+=ss(.7,.8,t)*(1-ss(2.3,2.7,t));w.spread+=.8*ss(.5,1,t)*(1-ss(2.6,3.4,t));w.fold*=1-ss(.3,.8,t);w.heat+=.25*ss(.6,.9,t)*(1-ss(2.2,2.9,t));if(!s&&t>.58){s=true;snd.roar(2.1)}},()=>btn('roar',false))};
const doRear=()=>{if(acts.some(a=>a.name==='rear'))return;btn('rear',true);run('rear',6.0,(t,w)=>{w.crouch+=.8*ss(0,.4,t)*(1-ss(.45,.75,t));w.rear+=ss(.5,1.0,t)*(1-ss(4.4,5.1,t));w.fold=0;w.spread=Math.max(w.spread,ss(.3,1.1,t));w.flap=Math.max(w.flap,.9*ss(.6,1.1,t)*(1-ss(3.9,4.8,t)));w.crouch+=.4*Math.max(0,1-Math.abs(t-5.3)/.35)},()=>btn('rear',false))};
const doShow=()=>{if(acts.some(a=>a.name==='show'))return;hold.wings=0;labelWings();btn('show',true);let i=0;const q=[[.1,doRoar],[3.8,doRear],[10.0,()=>doFlap(3)],[12.6,()=>doFire(4.4)]];run('show',19.5,t=>{while(i<q.length&&t>q[i][0])q[i++][1]()},()=>btn('show',false))};
const labelWings=()=>{$('#wings').textContent=hold.wings?'Open wings':'Fold wings'};
const doWings=()=>{hold.wings=hold.wings?0:1;labelWings()};
$('#fire').onclick=()=>doFire();$('#flap').onclick=()=>doFlap();$('#roar').onclick=doRoar;$('#rear').onclick=doRear;$('#wings').onclick=doWings;$('#show').onclick=doShow;
$('#snd').onclick=e=>{const on=snd.toggle();e.currentTarget.classList.toggle('on',on);e.currentTarget.textContent=on?'Sound on':'Sound off'};$('#orbit').onclick=e=>{orbit=!orbit;e.currentTarget.classList.toggle('on',orbit)};
document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{touched=false;setView(b.dataset.v)});
addEventListener('keydown',e=>{if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.toLowerCase();const m={f:()=>doFire(),w:()=>doFlap(),r:doRoar,e:doRear,s:doWings,' ':doShow,h:()=>document.body.classList.toggle('bare'),1:()=>setView('hero'),2:()=>setView('face'),3:()=>setView('wing'),4:()=>setView('claws'),5:()=>setView('abyss')}[k];if(m){e.preventDefault();if(document.activeElement?.blur)document.activeElement.blur();m()}});
// ------------ frame
let T=0,fade=0,lookT=0,lookAtCam=.6,lastBeat=0,gust=0;const focusV=new THREE.Vector3();
function step(dt){T+=dt;const w={...want,look:1,sweep:0};if(hold.wings){w.fold=1;w.spread=0}
  for(const a of acts.slice()){a.t+=dt;a.fn(a.t,w);if(a.t>a.dur){acts.splice(acts.indexOf(a),1);a.end?.()}}
  lookT-=dt;if(lookT<0){lookT=4+Math.random()*6;lookAtCam=lookAtCam>.5?.12:.95}
  // the head tracks the viewer when that is possible without breaking its neck
  const toC=cam.position.clone().sub(dragon.wp?dragon.pos('n3'):new THREE.Vector3(2,4.5,0));const yaw=Math.atan2(-toC.z,toC.x),pit=Math.atan2(toC.y,Math.hypot(toC.x,toC.z));const can=ss(2.3,1.7,Math.abs(yaw));const la=lookAtCam*can*w.look;w.lookY=clamp(yaw,-1.15,1.15)*la*.74+Math.sin(T*.23)*.07;w.lookP=clamp(pit-.05,-.55,.5)*la*.55;if(w.sweep)w.lookY+=w.sweep*(Math.sin(T*1.5)*.16-.05);
  for(const k in rate){const s=dragon.st;vel[k]??=0;const o=rate[k]*1.9;const x=s[k]-w[k];const a=-o*o*x-2*o*.92*vel[k];vel[k]+=a*dt;s[k]+=vel[k]*dt;if(['flap','fold','heat','rear','spread'].includes(k))s[k]=clamp(s[k],0,1.02)}
  dragon.look.copy(cam.position);dragon.update(dt);
  const s=dragon.st;const beat=Math.floor((dragon.phase+1.2)/(Math.PI*2));if(s.flap>.25&&beat!==lastBeat){snd.whoosh();gust=1}lastBeat=beat;gust*=Math.exp(-dt*3.2);world.windU.uGust.value+=(gust*s.flap-world.windU.uGust.value)*Math.min(1,dt*9);
  airU.uT.value=T;fire.update(dt,dragon,cam)}
function camera(dt){if(go){go.k=Math.min(1,go.k+dt/2.2);const e=ss(0,1,go.k);cam.position.lerpVectors(go.p0,go.p,e);ctl.target.lerpVectors(go.t0,go.t,e);cam.fov=go.f0+(go.f-go.f0)*e;cam.updateProjectionMatrix();if(go.k>=1)go=null}
  ctl.autoRotate=orbit;ctl.autoRotateSpeed=.5;ctl.update(dt);const c=cam.position;let h=-99;for(const[a,b]of[[0,0],[.35,0],[-.35,0],[0,.35],[0,-.35]])h=Math.max(h,world.heightAt(c.x+a,c.z+b)[0]);if(c.y<h+.45){c.y=h+.45;cam.lookAt(ctl.target)}
  const r=c.distanceTo(ctl.target);if(ctl.target.length()>14)ctl.target.setLength(14);cam.updateMatrixWorld()}
function draw(t){const L=airU.uSun.value.clone().transformDirection(cam.matrixWorldInverse);wingU.uSunV.value.copy(L);wingU.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity);const lp=fire.light.position.clone().applyMatrix4(cam.matrixWorldInverse);wingU.uFireV.value.set(lp.x,lp.y,lp.z,fire.light.intensity);
  // focus on whatever part of the dragon is nearest the centre of view
  let best=1e9,fd=14;const f=cam.getWorldDirection(new THREE.Vector3());for(const n of['head','chest','hips','fh','fh_','ww']){const p=dragon.pos(n).sub(cam.position),d=p.dot(f),o=p.clone().addScaledVector(f,-d).length()/Math.max(.1,d);const k=o+(n==='head'?-.05:0);if(d>0&&k<best){best=k;fd=d}}focusD+=(fd-focusD)*focusK;
  fire.view(cam);ren.info.reset();post.render(scene,cam,{sun:airU.uSun.value,focus:focusD,exposure:.92-.16*fire.level,fire,time:t,fade})}
let focusD=16,focusK=.08;
for(let i=0;i<90;i++)step(1/60);
if(P.has('shot')){$('#load').remove();if(!P.has('ui'))document.body.classList.add('bare')}
let last=0,acc=0,fr=0,manual=P.has('shot');
function loop(ms){if(manual)return;requestAnimationFrame(loop);const dt=Math.min(.05,(ms-last)/1000||.016);last=ms;if(document.hidden)return;fade=Math.min(1,fade+dt/1.6);step(dt);camera(dt);draw(ms/1000);
  // drop resolution if the machine cannot keep up
  acc+=dt;fr++;if(acc>2.5){const fps=fr/acc;acc=0;fr=0;if(ms>6000&&fps<34&&scaleR>.55){scaleR*=.84;resize()}}}
camera(0);focusK=1;draw(0);focusK=.08;$('#load')?.classList.add('gone');
window.app={dragon,fire,cam,ctl,ren,post,world,sun,scene,airU,doFire,doFlap,doRoar,doRear,doWings,doShow,setView,VIEWS,
 adv(sec,fps=60){fade=1;for(let i=0;i<Math.round(sec*fps);i++){step(1/fps);camera(1/fps)}focusK=1;draw(T);gl.finish()},look(p,t,f){fade=1;go=null;ctl.minDistance=0;cam.position.set(...p);ctl.target.set(...t);if(f){cam.fov=f;cam.updateProjectionMatrix()}camera(0);focusK=1;draw(T);gl.finish()}};
if(!manual)requestAnimationFrame(loop);window.ready=1;
