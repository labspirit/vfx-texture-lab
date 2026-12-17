// Flow presets share a parameter layout. The mode is a saved layer value,
// independent of the preset used to initialize the remaining controls.
globalThis.EmberFlow=(()=>{
 const modes=['Filament','Silk','Marble','Wisps','Flow Web','Contour'];
 const spec=[
  ['모드',0,5,1],['흐름 반복',1,12,1],['방향 (°)',-180,180,1],['소용돌이',0,2,.01],
  ['난류',0,1,.01],['시드',0,9999,1],
  ['실선 밀도',2,96,1],['실선 두께',.04,.95,.01],['실선 밝기',0,2,.01],['미세 입자',0,1,.01],
  ['빛막 밝기',0,2,.01],['접힘',0,2,.01],['겹 수',1,4,1],['끊김',0,1,.01],['가장자리 발광',0,2,.01],
  ['흐름 속도',-3,3,.01],['형태 변화',0,2,.01]
 ];
 const presets=[
  ['Silk Smoke','실처럼 가는 연기',[0,1,18,.9,.42,32, 27,.49,.95,.32, 1,1.1,3,.5,1.52, .52,.56]],
  ['Ghost Veil','반투명한 베일',[1,2,-38,.86,.21,9, 21,.33,.44,.06, .94,1.21,3,.43,.5, .39,.45]],
  ['Liquid Marble','액체 대리석',[2,2,30,1.19,.36,48, 8,.58,.91,.08, .88,1.13,2,.13,.31, .41,.45]],
  ['Energy Web','에너지 그물',[4,3,90,.65,.44,19, 15,.28,.86,.17, .46,.9,3,.21,1.27, .82,.89]],
  ['Magnetic Field','자기장 등고선',[5,2,15,.69,.11,62, 9,.53,1.34,.03, .23,.83,1,.05,.31, .34,.46]],
  ['Dark Ink','흩어지는 먹물',[3,2,-42,1.16,.39,81, 12,.62,.76,.12, .68,1.31,2,.69,.37, .47,.66]],
  ['Fiber Storm','섬유 소용돌이',[0,2,-65,1.34,.45,105, 17,.46,1.13,.24, .32,1.42,2,.17,.43, .78,.71]],
  ['Luminous Flow','발광 흐름',[1,3,8,.81,.56,73, 16,.49,.7,.25, .79,.94,3,.48,1.38, .64,.67]]
 ];
 function register(add){
  for(const [name,label,values] of presets){
   add('Flow','filaments',name,label,spec.map((r,i)=>[...r,values[i]]),
    {6:'실선 · 입자',10:'빛막 · 겹침',15:'움직임'},'Gaussian');
  }
 }
 const helpers=`
 uniform float flowPixel,flowSamples;
 // Divergence-free harmonics with integer wave vectors across the tile.
 vec2 velocity(vec2 u,vec2 phase,vec2 axis){
  vec2 a=TAU*u*P[1]+phase;
  vec2 b=TAU*u*(P[1]+1.)+phase.yx;
  vec2 c=cos(vec2(a.x+a.y,b.x-b.y));
  vec2 v=vec2(cos(a.y),-sin(a.x))+.62*vec2(c.x-c.y,-c.x-c.y);
  v+=P[4]*(.64*vec2(cos(2.*b.y+a.y),sin(2.*a.x+b.x))+.36*vec2(sin(3.*a.y),cos(3.*b.x)));
  return .38*axis+.55*P[3]*v;
 }
 float flowFootprint(float v,float estimate){
 #ifdef FLOW_DERIVATIVES
  return max(.00001,length(vec2(dFdx(v),dFdy(v))));
 #else
  return estimate;
 #endif
 }
 `;
 const body=`
  float mode=P[0],f=P[1],seed=P[5];
  vec2 t=orbit(secondsLocal,P[15]);
  vec2 phase=mod(seed*vec2(.417,.931),TAU)+P[16]*t;
  vec2 axis=vec2(cos(radians(P[2])),sin(radians(P[2])));
  vec2 u=x+.09*axis*t.x/f;
  // Backtrace a periodic sheet. Sample fine density along each streamline.
  float h=.48/(f*flowSamples);
  float lic=0.;
  for(int i=0;i<12;i++){
   if(float(i)>=flowSamples)break;
   vec2 mid=u-.5*h*velocity(u,phase,axis);
   lic+=latticeAt(mid,36.*f,seed+23.);
   u-=h*velocity(mid,phase,axis);
  }
  lic/=flowSamples;
  float dust=latticeAt(u,117.*f,seed+12.);
  float energy=0.;
  for(int j=0;j<4;j++){
   float z=float(j);
   if(z>=P[12])break;
   vec2 q=u+z*.037*velocity(u,phase+z,axis)/f;
   vec2 a=TAU*f*q+phase+vec2(.38,-.58)*z;
   vec2 b=TAU*(f+1.)*q+phase.yx+z;
   float s=.48*sin(a.y)+.33*cos(a.x)+.21*sin(b.x+b.y)+.14*cos(b.x-b.y);
   s+=P[4]*.13*sin(2.*b.y+a.x);
   float field=s*(.35+.48*P[11])+.16*z+.06*t.y;
   float d=fract(field+.5)-.5;
   float pixel=max(flowPixel*f*1.25,flowFootprint(field,flowPixel*f*3.));
   float width=.024+.04*P[7];
   float edgeWidth=max(width,pixel*1.65);
   float rim=profileAt(.5+.5*d/edgeWidth)*min(1.,width/edgeWidth);
   float film=exp(-abs(d)*mix(7.,19.,smoothstep(-.03,.03,d)))*(1.-smoothstep(.38,.5,abs(d)));
   float halo=exp(-abs(d)*32.);
   float bands=field*P[6]+.17*sin(13.*field+z)+.1*t.x;
   float footprint=pixel*P[6];
   float spread=min(1.,length(vec2(P[7],footprint*2.4)));
   float thread=profileAt(.5+(fract(bands)-.5)/spread)*P[7]/spread;
   thread=mix(thread,.35*P[7],smoothstep(.13,.52,footprint));
   float gate=latticeAt(q+z*.12,2.*f,seed+4.);
   float mask=1.-P[13]*smoothstep(.14,.78,gate);
   float strands=P[8]*thread;
   float sheet=P[10]*film;
   float edge=P[14]*(rim+.35*halo);
   float v;
   if(mode==0.)v=strands*(.32+1.12*film)+.39*sheet+edge;
   else if(mode==1.)v=.22*strands*film+sheet+.83*edge;
   else if(mode==2.)v=(.12+.88*(.5+.5*sin(field*TAU)))*(.42*P[10]+.88*strands)+.48*edge;
   else if(mode==3.)v=(strands+.66*sheet+.61*edge)*smoothstep(.15,.7,gate);
   else if(mode==4.)v=edge*1.55+.43*sheet+.9*strands*halo;
   else v=strands+.14*sheet+.44*edge;
   energy+=v*mask/(1.+.56*z);
  }
  float detail=mix(1.,clamp(.9+2.6*(lic-.5)+1.35*(dust-.5),.06,2.),P[9]);
  return 1.-exp(-1.64*energy*detail);`;
 return {modes,register,helpers,body};
})();
