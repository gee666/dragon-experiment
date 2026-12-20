'use strict';
// Study pages run the same sculpt and vertex rig as the film. Only the
// camera and fragment pass are different. World units here are metres.
const studyName=new URLSearchParams(location.search).get('study');
const studies=Object.create(null);
const loadedStudy=studyName==='takeoff'||studyName==='dive';
studies.swim={label:'Underwater turn',start:78,length:16,width:19.3,center:[0,0,0],view:[0,80,.1],prepare(){streamTail()}};
function makeStage(shot){
 const world=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,.01,300);
 const target=new T.Vector3(...shot.center);
 const overhead=shot===studies.swim;
 function pose(s){
  navigate(s);
  if(shot===studies.takeoff||shot===studies.dive){
   const q=readState(trajectory,s);
   U.coupling.value.set(q.rootX*100,q.hipX*100,1);
   U.swimBend.value.w=q.diveMix*q.reach;
   U.runStep.value.set(1.1+q.reach*PI,q.run);
   if(shot===studies.dive){
    // Pivot about the sternum, not the old whole-animal origin.
    // Otherwise pitching up alone lifts the chest before the catch.
    const rib=new T.Vector3(-1.27,-1.49,0);
    U.origin.value.add(rib).sub(rib.applyMatrix3(U.basis.value));
   }
  }
 }
 lens.position.copy(target).add(new T.Vector3(...shot.view));
 lens.lookAt(target);
 const water=`
 float surface(vec3 w){
   return .049*sin(1.54*w.x-.81*clock)+.033*sin(.84*w.x+clock);
 }
 `;
 const backdrop=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{...U,extent:{value:new T.Vector4()}},depthWrite:false,depthTest:false,
  vertexShader:`varying vec2 uv0;
    void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 uv0;uniform vec4 extent;uniform float clock;
  ${water}
  void main(){
   vec3 w=vec3((uv0-.5)*extent.xy+extent.zw,0.);
   float depth=surface(w)-w.y;
   vec3 sky=mix(vec3(1.,.93,.78),vec3(.76,.82,.86),uv0.y);
   vec3 sea=mix(vec3(.42,.57,.62),vec3(.22,.34,.42),smoothstep(0.,6.,depth));
   gl_FragColor=vec4(${overhead?'sky':'mix(sky,sea,smoothstep(-.012,.012,depth))'},1.);
  }`}));
 backdrop.frustumCulled=false;backdrop.renderOrder=-1;world.add(backdrop);
 function silhouette(obj,ink,part=''){
  const m=obj.material;
  const vertexShader=part?armSolver+rescueSkin+`
   uniform mat4 hatchFrame;
   attribute vec4 rig;
   varying vec3 pos;
   varying float value;
   void main(){
    vec3 point=position;value=0.;
    if(${part==='boat'?'true':'false'}){
     int actor=int(floor(abs(rig.w)/1.8));
     if(rig.x<3.||actor>1){gl_Position=vec4(2.);return;}
     value=actor==0?.76:0.;
     if((rig.x==4.||rig.x==7.||rig.x==6.||rig.x==8.)&&sign(rig.w)*(actor==0?-1.:1.)>0.)value+=.53;
     point=rescuePose(actor,sign(rig.w),rig.x,point);
    }
    pos=(hatchFrame*vec4(point,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
   }`:m.vertexShader.replace('gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);',
   'gl_Position=projectionMatrix*viewMatrix*vec4(origin+basis*pos*.01,1.);');
  const fragmentShader=`uniform float clock;uniform vec3 origin;uniform mat3 basis;
   varying vec3 pos;
   ${part?'varying float value;':''}
   ${water}
   void main(){
    vec3 w=${part?'pos':'origin+basis*pos*.01'};
    vec3 ink=vec3(${ink});
    ${part?'ink+=value*vec3(.148,.18,.202);':''}
    gl_FragColor=vec4(mix(ink,vec3(.205,.32,.39),smoothstep(-.01,${part?'.22':'.76'},surface(w)-w.y)),1.);
    ${overhead?'gl_FragColor=vec4(ink,1.);':''}
   }`;
  const mesh=new T.Mesh(obj.geometry,new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:m.uniforms,side:T.DoubleSide}));
  mesh.frustumCulled=false;world.add(mesh);
 }
 if(shot===studies.rescue){
  silhouette(hatch,'.16,.21,.25','raft');
  silhouette(flotilla[10],'.065,.095,.136','boat');
 }else for(const a of actors){
  // One lighter ink for the receding wing and feet, no lighting.
  const id=a.regular.uniforms.part.value;
  silhouette(a.obj,id<0?'.195,.255,.305':loadedStudy&&id===1?'.123,.17,.215':'.065,.095,.136');
 }
 const controls=document.querySelector('nav');
 for(const id of ['detail','breath'])document.getElementById(id).hidden=true;
 controls.querySelectorAll('[hidden]').forEach(e=>e.style.display='none');
 document.getElementById('home').onclick=()=>{time=0;dirty=true;wake()};
 canvas.style.cursor='pointer';
 canvas.onclick=pause;
 canvas.setAttribute('aria-label',shot.label+' silhouette. Click to pause. Left and right step one frame.');
 window.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight','KeyR'].includes(e.code))return;
  if(!paused)pause();
  time=e.code==='KeyR'?0:clamp(time+(e.code==='ArrowRight'?1:-1)/24,0,shot.length);
  dirty=true;wake();
 });
 document.addEventListener('DOMContentLoaded',()=>{
  const back=document.querySelector('#dragon-back');
  back.href='index.html';back.target='_top';back.textContent='← Film';
 });
 // The comparison runs in a same-origin, paused study frame.
 if(location.search.includes('measure=1')){
  paused=true;
  const probe=shot===studies.rescue?rescueGauge:makeGauge(overhead);
  if(!overhead)window.loadTestData=loadTest(shot);
  window.measurePose=(t,draw)=>{
   if(draw||overhead)renderFrame(t);
   else if(shot===studies.rescue)studyRaft(t);
   else {U.clock.value=shot.start+t*(shot.speed??1);pose(U.clock.value)}
   const pts=probe();
   return pts.map(p=>{
    const ndc=p.clone().project(lens);
    return [(ndc.x+1)/2,(1-ndc.y)/2,p.y,p.z,p.x];
   });
  };
 }
 return t=>{
  const aspect=canvas.width/canvas.height;
  const width=shot.width*max(1,aspect*9/16),height=width/aspect;
  lens.left=-width/2;lens.right=width/2;lens.top=height/2;lens.bottom=-height/2;
  lens.updateProjectionMatrix();
  backdrop.material.uniforms.extent.value.set(width,height,target.x,target.y);
  const s=shot.start+t*(shot.speed??1);
  U.clock.value=s;
  if(shot===studies.rescue)studyRaft(t);else pose(s);
  if(overhead){
   const a=readState(trajectory,s).head;
   lens.up.set(-sin(a),0,-cos(a));
   lens.position.copy(U.origin.value).add(new T.Vector3(0,80,0));
   lens.lookAt(U.origin.value);
  }
  renderer.setRenderTarget(null);renderer.render(world,lens);
 };
}
