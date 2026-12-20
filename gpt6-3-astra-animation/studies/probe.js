'use strict';
// Read the actual post-skin positions of six vertices, not just the
// controllers. Each point writes xyz to its own pixel in two
// passes (signed 16-bit units of 1/16 cm, high byte then low byte).
function makeGauge(swim){
 const mesh=new T.BufferGeometry(),world=new T.Scene();
 const rest=swim?[[6,170,389,0],[0,351,545,0],[0,439,520,0],[0,556,555,0],[4,681,780,98],[0,417,891,-14]]:
  [[6,211,375,34],[1,402,0,0],[0,380,666,0],[0,551,619,71],[1,775,-645,0],[4,684,835,94]];
 const values={position:[],normal:[],dye:[],metal:[],vaneData:[],part:[]};
 for(const [id,x,y,z] of rest){
  const {geometry:g}=actors.find(a=>a.regular.uniforms.part.value===id).obj;
  const p=g.attributes.position;
  let best=Infinity,index=0;
  for(let i=0;i<p.count;i++){
   const d=(p.getX(i)-x)**2+(p.getY(i)-y)**2+(p.getZ(i)-z)**2;
   if(d<best){best=d;index=i}
  }
  for(const key of Object.keys(values)){
   if(key==='part'){values.part.push(id);continue}
   const a=g.attributes[key];
   for(let k=0;k<a.itemSize;k++)values[key].push(a.array[index*a.itemSize+k]);
  }
 }
 for(const [key,v] of Object.entries(values))mesh.setAttribute(key,new T.Float32BufferAttribute(v,v.length/6));
 const target=new T.WebGLRenderTarget(6,1,{depthBuffer:false});
 const uniforms={...actors[0].regular.uniforms,lowByte:{value:false}};
 delete uniforms.part;
 const material=new T.ShaderMaterial({uniforms,
  vertexShader:actors[0].regular.vertexShader.replace('uniform float part;','attribute float part;')
   .replace('gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);',
    'gl_Position=vec4((float(gl_VertexID)+.5)/3.-1.,0.,0.,1.);gl_PointSize=1.;'),
  fragmentShader:`varying vec3 pos;uniform bool lowByte;
   void main(){
    vec3 bits=floor(pos*16.+32768.5);
    gl_FragColor=vec4((lowByte?mod(bits,256.):floor(bits/256.))/255.,1.);
   }`});
 const points=new T.Points(mesh,material);
 points.frustumCulled=false;world.add(points);
 return ()=>{
  const bytes=[new Uint8Array(24),new Uint8Array(24)];
  renderer.setRenderTarget(target);
  bytes.forEach((b,i)=>{
   uniforms.lowByte.value=i===1;
   renderer.render(world,camera);
   renderer.readRenderTargetPixels(target,0,0,6,1,b);
  });
  renderer.setRenderTarget(null);
  return rest.map((_,i)=>new T.Vector3(...[0,1,2].map(k=>{
   const j=i*4+k;
   return (256*bytes[0][j]+bytes[1][j]-32768)/1600;
  })).applyMatrix3(U.basis.value).add(U.origin.value));
 };
}
// Repeat the solve with the same muscles and initial state, but no
// aerodynamic force (or no deck contacts). Leave the live cache alone.
function loadTest(shot){
 const rescue=shot===studies.rescue;
 const count=Math.round(shot.length*24)+1,rate=shot.speed??1;
 const off=rescue?solveTransfer(0):Array.from({length:Math.ceil(shot.length*Hz*rate)+3},()=>({}));
 if(!rescue){
  const build=shot===studies.takeoff?studyLaunch:studyDive;
  build(off,0,shot.length*rate,{air:0,water:1});
 }
 const rows=Array.from({length:count},(_,i)=>{
  const t=i*rate/24;
  const q=rescue?readState(transferPath,t):readState(trajectory,shot.start+t);
  const unloaded=readState(off,t);
  // Swimmer height is relative to the top plank; dragon height is
  // the mass-weighted displacement datum, not the eye or wing tip.
  return rescue?[q.py-.16,unloaded.py-.16,q.weight,q.torque]:
   [q.comY,unloaded.comY,q.load,q.transmitted/gravity];
 });
 return {rows,rescue};
}
function rescueGauge(){
 const j=U.pairPose.value;
 const joint=(n,d=0)=>new T.Vector3(j[n].x,j[n].y+d*cos(j[n].w),j[n].z+(n?1:-1)*d*sin(j[n].w));
 const head=joint(8,.57);
 head.y+=.14*cos(j[15].x);head.z+=.14*sin(j[15].x);
 const shoulder=joint(0).add(new T.Vector3(0,j[7].z,j[7].w));
 const waist=joint(0).add(new T.Vector3(0,j[1].w,j[2].w));
 return [head,shoulder,waist.lerp(shoulder,.26),joint(0),joint(13),new T.Vector3(0,.16,1.21)]
  .map(p=>p.applyMatrix4(U.hatchFrame.value));
}
