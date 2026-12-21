import * as THREE from 'three';
const VS='in vec3 position;out vec2 q;void main(){q=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const H='precision highp float;precision highp sampler3D;in vec2 q;out vec4 o;\n';
export class Post{
  constructor(ren,tier){this.ren=ren;this.tier=tier;this.sc=new THREE.Scene();this.cam=new THREE.Camera();this.me=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.me.frustumCulled=false;this.sc.add(this.me);
    const M=(fs,u,o={})=>new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:VS,fragmentShader:H+fs,uniforms:u,depthTest:false,depthWrite:false,...o});this.M=M;
    this.down=M(`uniform sampler2D t;uniform vec2 px;uniform float first;vec3 s(vec2 d){vec3 c=texture(t,q+d*px).rgb;if(first>.5){c=min(c,vec3(60.));float l=max(c.r,max(c.g,c.b));c/=1.+l*.06;}return c;}void main(){vec3 c=s(vec2(0))*.125;c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625;c+=(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125;o=vec4(c,1.);}`,{t:{value:null},px:{value:new THREE.Vector2()},first:{value:0}});
    this.up=M(`uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 c=texture(t,q).rgb*4.;for(int i=0;i<4;i++){vec2 d=vec2(i==0?-1.:i==1?1.:0.,i==2?-1.:i==3?1.:0.);c+=texture(t,q+d*px).rgb*2.;}for(int i=0;i<4;i++){vec2 d=vec2(i<2?-1.:1.,(i&1)==0?-1.:1.);c+=texture(t,q+d*px).rgb;}o=vec4(texture(b,q).rgb+c/16.*k,1.);}`,{t:{value:null},b:{value:null},px:{value:new THREE.Vector2()},k:{value:1}});
    this.rays=M(`uniform sampler2D t,d;uniform vec2 s;uniform float a;void main(){vec2 v=(s-q)/36.;float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));vec2 p=q+v*j;vec3 c=vec3(0);float w=1.;for(int i=0;i<36;i++){float z=texture(d,p).r;if(z>=.99999)c+=min(texture(t,p).rgb,vec3(6.))*w;w*=.965;p+=v;}o=vec4(c/36.*a,1.);}`,{t:{value:null},d:{value:null},s:{value:new THREE.Vector2()},a:{value:0}});
    // lens: depth of field gather
    this.dof=M(`uniform sampler2D t,d;uniform vec2 px,nf;uniform float focus,ap,asp;float lz(vec2 p){float z=texture(d,p).r;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}float coc(float z){float c=(z-focus)/z;c=c>0.?max(0.,c-.12):min(0.,c+.45)*.6;return clamp(c*ap,-9.,9.);}
void main(){float z0=lz(q),c0=coc(z0);vec3 s=min(texture(t,q).rgb,vec3(30.));float w=1.;float R=max(abs(c0),${'2.5'});float a0=6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));for(int i=1;i<${'28'};i++){float r=sqrt(float(i)/28.)*9.;float a=a0+float(i)*2.39996;vec2 p=q+vec2(cos(a),sin(a))*r*px;float z=lz(p),c=abs(coc(z));if(z>z0)c=min(c,abs(c0)*1.4);float k=smoothstep(r-1.2,r+.6,c);s+=min(texture(t,p).rgb,vec3(30.))*k;w+=k;}o=vec4(s/w,1.);}`,{t:{value:null},d:{value:null},px:{value:new THREE.Vector2()},nf:{value:new THREE.Vector2()},focus:{value:15},ap:{value:6},asp:{value:1}});
    this.fin=M(`uniform sampler2D t,bl,ry,fx;uniform vec2 res;uniform float time,ex,fade,fxOn;
vec3 agx(vec3 v){v=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*v;v=clamp((log2(max(v,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);vec3 x2=v*v,x4=x2*x2;v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
 float l=dot(v,vec3(.2126,.7152,.0722));vec3 sl=vec3(1.085,1.055,1.01),pw=vec3(1.40);v=pow(max(v*sl,0.),pw);v=l*0.+mix(vec3(dot(v,vec3(.2126,.7152,.0722))),v,1.30);
 v=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*v;return clamp(v,0.,1.);}
float h(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
void main(){vec2 c=q-.5;vec2 u=q;if(fxOn>.5){vec4 f=texture(fx,q);float m=clamp((1.-f.a)+dot(f.rgb,vec3(.1)),0.,1.);u+=m*.0022*vec2(sin(q.y*90.+time*23.),cos(q.x*80.-time*27.));}
 float ca=dot(c,c)*.0016;vec3 x=vec3(texture(t,u+c*ca).r,texture(t,u).g,texture(t,u-c*ca).b);
 if(fxOn>.5){vec4 f=texture(fx,q);x=x*f.a+f.rgb;}
 x=mix(x,texture(bl,q).rgb*.16,.05)+texture(bl,q).rgb*.007;x+=texture(ry,q).rgb;
 x*=vec3(.965,1.0,1.075)*ex*(1.-.62*pow(dot(c*vec2(1.,.92),c*vec2(1.,.92))*2.,1.25));x=agx(x);
 float g=h(gl_FragCoord.xy+fract(time)*917.)-.5;float l=dot(x,vec3(.3,.6,.1));x+=g*.022*(1.-l)*(.35+l);
 o=vec4(x*fade,1.);}`,{t:{value:null},bl:{value:null},ry:{value:null},fx:{value:null},res:{value:new THREE.Vector2()},time:{value:0},ex:{value:1},fade:{value:0},fxOn:{value:0}});
  }
  size(w,h){const T=(W,H2,o={})=>new THREE.WebGLRenderTarget(Math.max(1,W|0),Math.max(1,H2|0),{type:THREE.HalfFloatType,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,...o});this.all?.forEach(r=>{r.depthTexture?.dispose();r.dispose()});
    this.main=T(w,h,{depthBuffer:true,samples:this.tier.msaa});this.main.depthTexture=new THREE.DepthTexture(w,h,THREE.UnsignedIntType);this.blur=T(w,h);this.fxT=T(w/this.tier.fire,h/this.tier.fire);this.ray=T(w/3,h/3);this.mip=[];let a=w,b=h;for(let i=0;i<7;i++){a=Math.max(2,a>>1);b=Math.max(2,b>>1);this.mip.push([T(a,b),T(a,b)])}this.all=[this.main,this.blur,this.fxT,this.ray,...this.mip.flat()];this.w=w;this.h=h}
  pass(m,rt){this.me.material=m;this.ren.setRenderTarget(rt);this.ren.render(this.sc,this.cam)}
  render(scene,cam,{sun,focus,exposure,fire,time,fade,dof=true}){const r=this.ren;r.setRenderTarget(this.main);r.clear();r.render(scene,cam);r.autoClear=false;
    let src=this.main.texture;const dt=this.main.depthTexture;
    if(dof&&this.tier.dof){const u=this.dof.uniforms;u.t.value=src;u.d.value=dt;u.px.value.set(1/this.w,1/this.h).multiplyScalar(this.h/1000);u.nf.value.set(cam.near,cam.far);u.focus.value=focus;u.ap.value=Math.min(9,3.2+34/focus);this.pass(this.dof,this.blur);src=this.blur.texture}
    let on=0;if(fire&&fire.active){on=1;fire.mat.uniforms.tD.value=dt;this.pass(fire.mat,this.fxT)}
    const s=sun.clone().multiplyScalar(1000).add(cam.position).project(cam),front=sun.dot(cam.getWorldDirection(new THREE.Vector3()));const u=this.rays.uniforms;u.t.value=this.main.texture;u.d.value=dt;u.s.value.set(s.x*.5+.5,s.y*.5+.5);u.a.value=Math.max(0,front-.35)*.34;this.pass(this.rays,this.ray);
    // the fire has to bloom too
    let prev=src;const d=this.down.uniforms;let pw=this.w,ph=this.h;for(let i=0;i<7;i++){const t=this.mip[i][0];d.t.value=prev;d.px.value.set(1/pw,1/ph);d.first.value=i?0:1;this.pass(this.down,t);if(i===0&&on){this.addM??=this.M('uniform sampler2D f;void main(){o=texture(f,q);}',{f:{value:null}},{transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.SrcAlphaFactor});this.addM.uniforms.f.value=this.fxT.texture;this.pass(this.addM,t)}prev=t.texture;pw=t.width;ph=t.height}
    let acc=this.mip[6][0].texture;const p=this.up.uniforms;for(let i=5;i>=0;i--){const t=this.mip[i][1];p.t.value=acc;p.b.value=this.mip[i][0].texture;p.px.value.set(1/this.mip[i+1][0].width,1/this.mip[i+1][0].height);p.k.value=.92;this.pass(this.up,t);acc=t.texture}
    const f=this.fin.uniforms;f.t.value=src;f.bl.value=acc;f.ry.value=this.ray.texture;f.fx.value=this.fxT.texture;f.fxOn.value=on;f.time.value=time;f.ex.value=exposure;f.fade.value=fade;this.pass(this.fin,null);r.autoClear=true}
}
