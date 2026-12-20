'use strict';
// Bind ids: 3 coat, 4 upper arm, 5 cap, 6 thigh, 7 forearm,
// 8 boot/shin, 9 head. Rigid features share a single skull transform.
const deckCrew=`
  int actor=int(floor(abs(rig.w)/1.8));
  float role=float(actor),sg=sign(rig.w);
  bool diver=((vessel==0.||vessel==2.)&&actor==0)||vessel==10.;
  float hit=age-eject[actor];
  vec3 hip=vec3(actor==0?-2.1:actor==1?.42:2.05,1.71,actor==1?-.68:.78);
  if(vessel==0.&&actor==2)hip.z=-.78;
  float side=vessel==0.?-1.:1.;
  if(rig.x>=3.){
   vec3 v=p-hip;
   float start=age+.81-.19*role;
   float alert=smoothstep(-1.14,-.46,start);
   float fear=alert*(1.-smoothstep(2.52,5.1,start));
   float look=alert*(1.-smoothstep(.11,1.13,start));
   bool lookout=vessel==10.&&actor==2;
   bool dive=vessel==0.&&actor==0;
   float jump=diver?smoothstep(-.18,.17,hit):0.;
   float recoil=smoothstep(-.23,.11,start)*(1.-smoothstep(.14,.73,start));
   float crouch=smoothstep(-.22,.34,start)*(1.-smoothstep(1.78,4.,start));
   float shield=crouch;
   float volley=0.;
   if(vessel==4.){
    float slap=age-1.83-.22*role;
    crouch=max(.38*crouch,smoothstep(-.24,.07,slap)*(1.-smoothstep(1.,2.14,slap)));
    shield=crouch;
    recoil=smoothstep(-.18,.18,slap)*(1.-smoothstep(.18,.68,slap));
    if(actor==1){recoil=0.;crouch=.38*panic;shield=.33*panic;}
    if(actor==2){crouch=max(crouch,smoothstep(.07,.4,slap));shield=.54*crouch;}
   }
   if(vessel==10.){
    volley=smoothstep(144.23,144.62,clock)*(1.-smoothstep(145.,145.37,clock));
    crouch=max(.67*volley,smoothstep(-.61,-.18,hit)*(1.-jump));
    if(lookout){
     shield=smoothstep(149.03,149.88,clock)*(1.-jump);
     crouch=max(crouch,.85*shield);
     recoil=max(recoil,smoothstep(149.32,149.94,clock)*(1.-jump));
    }
   }
   if(dive){
    crouch=smoothstep(-.59,-.17,hit)*(1.-jump);
    shield=0.;
   }
   float scuttle=actor==1&&vessel!=10.&&vessel!=4.?smoothstep(-.89,.61,age):0.;
   float stride=sin(scuttle*4.*pi);
   float inAir=diver?smoothstep(.01,.19,hit)*(1.-smoothstep(.87,1.25,hit)):0.;
   float lurch=clamp(-.45*rudder.x+.16*sin(clock*2.+role),-.38,.38);
   float lean=.14*sin(clock*1.52+role)+.51*crouch-.44*recoil;
   float yaw=actor==0?-.37:actor==1?.61:-.19;
   yaw+=look*(actor==0?.86:-.58);
   if(lookout){yaw=-1.22+.25*shield;lean=.11+.57*crouch-.17*recoil;}
   if(dive){
    yaw=mix(yaw,-2.35,smoothstep(-.83,-.23,hit))+2.53*smoothstep(.03,.68,hit);
    lean=.91*crouch+.46*jump-.95*inAir;
   }
   if(vessel==4.)lean+=actor==0?.43*recoil:actor==2?.21*recoil:.0;
   bool legs=rig.x==6.||rig.x==8.;
   float kick=inAir*(.48+.48*sin(hit*8.+sg+role));
   if(legs){
    vec3 joint=vec3(.108*sg,.03,0.);
    vec3 knee=vec3(.13*sg,-.33,0.);
    vec3 offset=vec3(-.045*sg,0.,0.);
    float bend=.91*crouch+.33*max(.0,sg*stride)+kick*(dive?1.01:1.14)+inAir*(dive?.09:.21);
    if(dive)bend+=.93*smoothstep(-.05,.123,hit)*(1.-smoothstep(.14,.44,hit));
    if(rig.x==8.)v.yz=spin(2.*side*bend)*(v.yz-knee.yz)+knee.yz;
    v.yz=spin(-side*(bend+.23*inAir))*(v.yz-joint.yz)+joint.yz;
    v.xy=spin(.39*sg*stride+.46*sg*kick)*(v.xy-joint.xy)+joint.xy;
   }else{
    if(rig.x==4.||rig.x==7.){
     vec3 shoulder=vec3(sg*.19,.46,0.);
     vec3 elbow=vec3(sg*.35,.21,0.);
     float brace=shield*(.94+.13*sg);
     float lift=.2*fear+.84*brace+.23*volley+.19*sg*sin(5.*clock+role)*fear;
     float bend=.37+.82*brace+.31*abs(stride)+.4*recoil;
     float outward=.11+(.48+.29*sg)*fear-.29*brace;
     if(dive){
      lift=mix(-.83*crouch,2.46+sg*.27,jump);
      float reachBack=smoothstep(.03,.27,hit)*(1.-smoothstep(.55,.93,hit));
      lift-=reachBack*(sg>0.?1.91:.09);
      outward=mix(outward,.53+.32*sg,jump)+reachBack*(sg>0.?1.31:.24);
      float flail=smoothstep(.12,.47,hit);
      outward=mix(outward,1.45+.76*sin(9.6*hit+sg*2.),flail);
      lift=mix(lift,.59+.73*cos(8.*hit+sg),flail);
      bend*=1.-.69*jump;
     }
     if(vessel==0.&&actor==2){
      float grab=smoothstep(-.28,.03,capAge)*(1.-smoothstep(.07,.58,capAge));
      if(sg>0.){lift+=.67*grab;outward+=1.31*grab;bend+=.68*grab;}
     }
     if(lookout){lift+=(sg>0.?1.35:.54)*shield;outward+=.12*shield;bend+=(sg>0.?.31:.38)*shield;}
     if(vessel==4.){lift+=recoil*sg;outward+=recoil*.71;
      if(actor==1){lift=.93+sg*.51;bend=.58;outward=sg<0.?1.48:.3;}
     }
     if(!dive){lift+=inAir*(.94*sin(8.*hit+2.*sg)+.44);outward+=inAir*(1.18+.61*sg);}
     if(rig.x==7.){
      v.yz=spin(-side*bend)*(v.yz-elbow.yz)+elbow.yz;
      v.xy=spin(sg*(.42*brace+.19*recoil))*(v.xy-elbow.xy)+elbow.xy;
     }
     v.yz=spin(-side*lift)*(v.yz-shoulder.yz)+shoulder.yz;
     v.xy=spin(sg*outward-.5*sg*stride)*(v.xy-shoulder.xy)+shoulder.xy;
    }
    if(rig.x==9.||rig.x==5.){
     vec3 neck=vec3(0.,.57,0.);
     v.yz=spin(-side*(.32*look-.33*shield+.1*sin(2.6*clock+role)))*(v.yz-neck.yz)+neck.yz;
     v.xz=spin((actor==2?-.26:.49)*look+.13*sin(clock*3.1+role))*v.xz;
    }
    v.yz=spin(side*lean)*v.yz;
    v.xy=spin(-.23*stride+lurch+.35*inAir*sin(7.*hit+role))*v.xy;
   }
   v.xz=spin(yaw)*v.xz;
   v.y-=.707*(1.-cos(.91*crouch));
   v.x-=1.38*scuttle;
   if(lookout){v.x-=.72*shield;v.z-=.47*shield;}
   if(vessel==4.){
    v.z+=.27*recoil;
    if(actor==1)v.x-=panic*.68;
    if(actor==2){
     float fall=smoothstep(2.24,2.72,age);
     v.xy=spin(-fall*.93)*v.xy;
     v.y-=.21*fall;v.x-=.6*fall;
    }
   }
   p=hip+v;
   if(rig.x==5.&&capAge>0.){
    float h=capAge;
    vec3 c=vec3(hip.x,2.51,hip.z);
    p.xy=spin(h*6.7)*(p.xy-c.xy)+c.xy;
    p.yz=spin(h*3.4)*(p.yz-c.yz)+c.yz;
    p+=vec3(h*2.86,3.23*h-2.92*h*h,-1.14*h);
   }
  }
`;
const overboard=`
  if(diver&&rig.x>=3.&&hit>0.){
   // Release from the actual deck, then integrate in the inertial frame.
   bool jump=vessel==0.;
   float duration=launch[actor].w;
   float h=clamp(hit/duration,0.,1.);
   vec3 limb=p-hip*(vessel==10.?vec3(1.34,1.16,1.26):vec3(1.));
   float swim=smoothstep(duration+.14,duration+.88,hit);
   float direction=actor==1?-1.:1.;
   // Carry the gunwale's angle through toe-off. The shoulders
   // rotate toward the landing while the legs trail behind.
   if(jump){
    float planted=1.-smoothstep(0.,.22,h);
    limb.yz=spin(planted*rudder.x)*limb.yz;
    limb.xy=spin(planted*rudder.w)*limb.xy;
    limb.xz=spin(-planted*rudder.y)*limb.xz;
   }
   float rotation=jump?.57*sin(5.1*h)-.18*h:(-1.61-.52*role)*h;
   limb.yz=spin(direction*rotation*(1.-swim))*limb.yz;
   if(!jump)limb.xy=spin((role-1.43)*h*3.2*(1.-swim))*limb.xy;
   vec3 point=mix(launch[actor].xyz,landing[actor],h);
   point.y+=4.905*duration*duration*h*(1.-h);
   if(jump){
    limb.xy=spin(.67*sin(6.7*h)*(1.-swim))*limb.xy;
    limb.xz=spin(-.63*smoothstep(.12,.82,h)*(1.-swim))*limb.xz;
    point.y+=.37*smoothstep(.94,1.,h);
   }
   point.y+=swim*(.45+.14*sin(4.*clock+role));
   at=point+limb;
   ${helpingHand}
   gl_Position=projectionMatrix*viewMatrix*vec4(toRig(at),1.);
   return;
  }
`;
