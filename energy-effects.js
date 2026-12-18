// Cross-section effects use local coordinates. Existing material IDs and kernels stay intact.
(()=>{
'use strict';
const families={
 Ring:[
  ['Broken Energy Ring','끊어진 에너지 링','Asymmetric',[.61,.04,.096,9,1,.12,0,35, .85,.72,.94,11,.18, .29,.71,.2,.41,.06]],
  ['Plasma Ring','플라즈마 링','Gaussian',[.59,.018,.14,7,3,.049,0,8, .88,.65,.44,9,.26, .3,.54,.2,.62,.09]],
  ['Shockwave','충격파','Sharp',[.58,.046,.025,13,2,.099,0,4, .58,.6,.31,12,.28, .55,.1,.17,.24,.23]],
  ['Flame Ring','불꽃 링','Gaussian',[.53,.032,.14,24,1,.05,0,21, .76,.66,.73,10,.24, .13,.76,.26,.72,.07]],
  ['Electric Ring','전기 링','Sharp',[.61,.017,.122,13,2,.015,0,17, .94,.52,.31,15,.12, .18,.31,.23,.68,.13]],
  ['Dissolve Ring','소멸 링','Plateau',[.58,.035,.104,19,1,.07,0,11, .79,.65,.76,19,.17, .29,.48,.13,.72,.09]],
  ['Aura Ring','오라 링','Gaussian',[.56,.078,.069,6,1,.09,0,13, .57,.39,.25,5,.34, .32,.78,.33,.15,.05]],
  ['Impact Ring','충돌 링','Asymmetric',[.48,.019,.23,46,1,.09,0,43, .95,.81,.62,20,.16, .13,.58,.22,.64,.06]]
 ],
 'Radial Burst':[
  ['Impact Burst','충격 방사광','Gaussian',[55,.92,.26,.19,.84,.69,0,19, .83,.65,.43,7,.21, .21,.34,.16,.28,.03]],
  ['Solar Rays','태양 광선','Gaussian',[24,.98,.74,.035,.54,.46,0,22, .75,.47,.15,5,.3, .76,.47,.33,.19,.02]],
  ['Speed Burst','속도선','Sharp',[96,.99,.22,.45,.09,.56,0,36, .78,.62,.29,12,.21, .23,.11,.13,.51,-.02]]
 ],
 Electric:[
  ['Fork Lightning','갈래 번개','Sharp',[.25,.022,6,6,.39,.58,0,6, .91,.59,.22,9,.22, .26,.38,.41,.65,.24]],
  ['Arc Cluster','전기 다발','Gaussian',[.13,.016,9,9,.48,.27,0,13, .85,.8,.73,7,.25, .31,.53,.29,.76,.16]],
  ['Pulse Arc','맥동 전류','Double',[.18,.034,4,2,.28,.25,0,32, .42,.54,.85,4,.21, .52,.72,.29,.42,.22]]
 ],
 Beams:[
  ['Light Shafts','빛기둥','Gaussian',[11,.036,1.56,.58,.49,.014,0,37, .78,.84,.56,4,.32, .52,.52,.17,.28,.11]],
  ['Laser Core','레이저 코어','Sharp',[3,.022,.16,.04,.12,0,0,26, .31,.59,.16,9,.12, .22,.35,.44,.4,.29]],
  ['Veil Rays','장막 광선','Plateau',[24,.023,1.88,.16,.68,.049,0,41, .81,.81,.82,5,.19, .4,.57,.11,.38,.17]],
  ['Soft Beam','부드러운 광선','Gaussian',[.077,.285,1.05,0,.14,.09,0,12, .26,.13,.12,3,.31, .37,.39,.21,.06,.14]],
  ['Mist Cone','안개 빛기둥','Plateau',[.047,.56,.98,0,.52,.04,0,42, .64,.25,.28,4,.29, .24,.32,.17,.21,.13]],
  ['Plasma Beam','플라즈마 빔','Sharp',[.082,.04,.98,0,.42,.49,0,7, .83,.52,.31,6,.31, .62,.44,.47,.46,.31]],
  ['Ribbon Beam','리본 빔','Double',[.114,.085,1.06,0,.26,.04,0,18, .53,.31,.44,4,.3, .37,.62,.18,.34,.21]]
 ],
 Fire:[
  ['Wild Flame','갈라지는 불꽃','Gaussian',[.98,.49,5,.32,.87,.79,0,21, .71,.42,.34,6,.2, .28,.33,.19,.32,.44]],
  ['Torch','횃불','Plateau',[.88,.24,3,.29,.63,.93,0,7, .63,.37,.26,4,.26, .38,.41,.28,.31,.47]],
  ['Flame Wall','화염 장벽','Gaussian',[.93,1.54,7,.17,.96,.21,0,37, .77,.39,.46,8,.22, .35,.35,.12,.28,.37]],
  ['Ghost Fire','도깨비불','Double',[.9,.46,4,.48,.53,.74,0,15, .63,.39,.69,5,.29, .31,.32,.32,.27,.29]]
 ],
 Ripple:[
  ['Broken Ripple','끊어진 파문','Asymmetric',[5,.027,.93,.14,.048,.53,0,35, .73,.58,.9,10,.19, .53,.13,.19,.44,.19]],
  ['Water Echo','물결 잔향','Double',[4,.046,.97,.05,.029,.72,0,13, .59,.35,.36,7,.25, .26,.22,.15,.33,.14]],
  ['Pulse Front','맥동 파면','Sharp',[3,.047,.94,.22,.012,.29,0,18, .47,.22,.22,5,.25, .69,.08,.37,.18,.33]],
  ['Rain Rings','빗방울 파문','Gaussian',[7,.014,.98,.06,.063,.63,0,9, .84,.73,.82,13,.22, .36,.23,.12,.61,.16]]
 ],
 Spiral:[
  ['Energy Spiral','에너지 나선','Asymmetric',[3,.087,1.21,.95,.09,.49,0,18, .82,.61,.71,8,.18, .56,.13,.22,.48,.16]],
  ['Vortex','흡입 소용돌이','Gaussian',[5,.12,.76,.98,.04,.88,0,11, .68,.47,.41,6,.29, .38,.41,.2,.29,.21]],
  ['Twin Helix','이중 나선','Double',[2,.091,-1.63,.95,.14,.25,0,8, .37,.23,.26,5,.24, .26,.19,.2,.17,-.13]],
  ['Frayed Spiral','흩어지는 나선','Sharp',[4,.112,1.05,1,.18,.71,0,43, .93,.86,.94,14,.14, .7,.21,.19,.84,.12]]
 ],
 Spotlight:[
  ['Spotlight','스포트라이트','Gaussian',[.038,.093,.95,87,9,.48,0,24, .77,.53,.04,4,.13, .16,.16,.17,.06,.08]],
  ['Fan Rays','부채꼴 광선','Plateau',[.024,.074,.92,68,13,.97,0,27, .86,.71,.09,5,.16, .12,.12,.09,.11,.12]],
  ['Focus Beam','집중광','Gaussian',[.026,.078,.96,32,6,.34,0,14, .46,.31,.05,3,.28, .36,.36,.28,.09,.07]],
  ['Wide Wash','넓은 조명','Plateau',[.068,.084,.86,99,6,.18,0,11, .34,.22,.08,3,.39, .13,.13,.13,.1,.09]]
 ]
};
const unit=label=>[label,0,1,.01],count=(name,n,lo=1)=>[name,lo,n,1];
const width=['두께',.003,.24,.001];
const shape={
 Spotlight:[['광원 반경',.006,.25,.001],['상단 여백',0,.7,.001],['길이',.1,1.5,.01],['확산각 (°)',4,145,1],count('광선 밀도',64),unit('광선 대비')],
 Fire:[['높이',.1,1.5,.01],['밑동 폭',.05,2,.01],count('갈래 밀도',24),unit('휘어짐'),unit('갈라짐'),unit('끝 좁히기')],
 Ripple:[count('파문 수',18),width,['외곽 반경',.1,1.5,.01],unit('중심 비우기'),['굴곡',0,.3,.001],unit('거리 감쇠')],
 Spiral:[count('팔 개수',12),['폭',.006,.35,.001],['회전 수',-5,5,.01],['반경',.1,1.5,.01],unit('중심 비우기'),unit('중심 감김')],
 Volume:[['시작 폭',.003,1,.001],['확산',-.8,1,.01],['길이',.1,1.5,.01],unit('휘어짐'),unit('안개'),unit('중심광')],
 Ring:[['반경',.05,1.4,.01],width,unit('진폭'),count('파동 수',120),count('링 개수',6),['링 간격',0,.5,.001]],
 'Radial Burst':[count('광선 수',180,3),['길이',.05,1.5,.01],['폭',.02,1,.01],unit('중심 비우기'),unit('길이 편차'),unit('각도 편차')],
 Electric:[unit('진폭'),width,count('굴곡 수',48),count('가지 수',10,0),unit('분기 길이'),unit('분기 폭')],
 Beams:[count('광선 수',48),width,['전체 폭',.01,2.8,.01],['확산',-.8,1,.01],unit('길이 감쇠'),['휘어짐',0,.5,.001]]
};
const entries=[];
for(const [family,rows] of Object.entries(families)){
 const ring=family==='Ring'||family==='Ripple';
 for(const [index,[name,label,profile,values]] of rows.entries()){
  const form=family==='Beams'&&index>=3?'Volume':family;
  const specs=[...shape[form],['방향 (°)',0,360,1],count('시드',9999,0),
  unit('불규칙성'),unit('두께 편차'),unit('끊김'),count('끊김 빈도',64),['경계 부드러움',.01,.5,.01],
  unit(ring?'안쪽 번짐':'왼쪽 번짐'),unit(ring?'바깥 번짐':'오른쪽 번짐'),unit('잔광'),unit('미세 결'),['흐름 속도',-2,2,.01]];
  EmberParameters[name]=specs.map((s,i)=>[...s,values[i]]);
  if(family==='Spotlight'||family==='Beams'){
   const amount=family==='Spotlight'?[.78,.88,.48,.34][index]:0;
   const defaults=[amount,.83,.75,.72,.78];
   ['랜덤 강도','간격 편차','굵기 편차','밝기 편차','길이 편차'].forEach((label,i)=>{
    EmberParameters[name].push([...unit(label),defaults[i]]);
   });
  }
  if(family==='Spotlight'||family==='Beams'){
   const controls=[['가는 선 강도',0,3,.01],count('가는 선 수',100),['가는 선 폭',.01,.38,.005],unit('중심 집중')];
   const fine=family==='Spotlight'?[[1.45,31,.265,.96],[1.24,25,.245,.71],[1.06,18,.21,.64],[.62,23,.17,.67]][index]:[0,19,.22,.6];
   controls.forEach((row,i)=>EmberParameters[name].push([...row,fine[i]]));
  }
  entries.push({family:family==='Spotlight'?'Beams':family,kernel:family,name,label,profile});
 }
}
const common=`
float rnd(float i,float k){return waveRandom(i,8192.,P[7]+k);}
float signalAt(float u,float f,float id,float t){
 return waveNoise(u,f,P[7]+id,t,.4);
}
float rough(float u,float f,float id,float t){
 float q=signalAt(u,f,id,t)-.5;
 q+=P[8]*(.58*(signalAt(u,2.*f,id+3.,t)-.5)+.33*(signalAt(u,5.*f,id+6.,t)-.5)+.17*(signalAt(u,13.*f,id+11.,t)-.5));
 return q;
}
float breaksAt(float u,float id,float t){
 float m=.74*signalAt(u,P[11],id,t)+.26*signalAt(u,P[11]*3.,id+19.,t);
 return mix(1.,smoothstep(.44-P[12],.44+P[12],m),P[10]);
}
float sectionAt(float d,float width,float variation,float grain){
 float side=d<0.?P[13]:P[14];
 float w=max(.0002,width*mix(1.,.22+1.66*clamp(variation,0.,1.),P[9]));
 float x=d/w;
 float q=x/(1.+side*1.7);
 float v=profileAt(.5+.22*q)*(1.-smoothstep(1.8,2.3,abs(q)));
 float halo=P[15]*exp(-abs(x)/(.62+side*4.));
 return (v+halo)*max(.0,1.+P[16]*(grain-.5)*1.48);
}
`;
// Signed cone coordinates keep left and right independent. Random values depend
// only on the ray index and seed, so playback never reshuffles the shafts.
const randomRays=`
uniform float rayPixel;
vec4 rayLookup(float x){
 return texture2D(profileMap,vec2((clamp(x,0.,1.)*255.+.5)/256.,.5));
}
float filteredRay(float coord,float span){
 if(coord+.5*span<=0.||coord-.5*span>=1.)return 0.;
 if(span<.008)return rayLookup(coord).a;
 vec2 delta=rayLookup(coord+.5*span).gb-rayLookup(coord-.5*span).gb;
 return max(0.,dot(delta,vec2(256.,1.))/(255.*span));
}
// A logarithmic distribution concentrates independent rays near the optical axis.
float filaments(float lateral,float radius,float depth,float slope){
 if(P[23]<=0.||depth>=1.)return 0.;
 float x=lateral/radius,k=.001+49.*P[26]*P[26];
 float factor=.5*P[24]/log(1.+k);
 float cell=.5*P[24]+sign(x)*factor*log(1.+k*abs(x));
 float pixel=rayPixel*length(vec2(1./placement.z,x*slope/placement.w));
 float footprint=clamp(pixel*factor*k/(radius*(1.+k*abs(x))),.0001,2.);
 float total=0.;
 for(int j=-1;j<=1;j++){
  float i=floor(cell)+float(j);
  if(i<0.||i>=P[24])continue;
  float c=i+.5+1.37*P[18]*P[19]*(rnd(i,167.)-.5);
  float w=min(1.4,3.65*P[25]*mix(1.,.12+2.28*pow(rnd(i,193.),2.),P[18]*P[20]));
  float reach=1.-.89*P[18]*P[22]*rnd(i,201.);
  float lum=mix(1.,.04+2.12*pow(rnd(i,209.),2.),sqrt(P[18]*P[21]));
  float band=filteredRay(.5+(cell-c)/w,footprint/w);
  total+=band*lum*(1.-smoothstep(.08*reach,reach,depth));
 }
 return P[23]*total*exp(-1.72*abs(x));
}
float rayPattern(float x,float depth,float density){
 float cell=.5*(x+1.)*density;
 float value=0.;
 for(int j=-1;j<=1;j++){
  float i=floor(cell)+float(j);
  if(i<0.||i>=density)continue;
  float center=i+.5+P[19]*.96*(rnd(i,61.)-.5);
  float width=.36*mix(1.,.18+1.56*rnd(i,73.),P[20]);
  float brightness=mix(1.,.16+1.83*rnd(i,84.),P[21]);
  float reach=1.-P[22]*.88*rnd(i,109.);
  float d=abs(cell-center)/width;
  float shape=exp(-1.6*d*d)*(1.-smoothstep(1.55,1.94,d));
  value+=shape*brightness*(1.-smoothstep(.28*reach,reach,depth));
 }
 return value;
}
`;
const bodies={
 Spotlight:`
 // Project the cone from a small rounded aperture. The angular texture
 // follows rays from the source and stays aligned as the cone widens.
 float depth=1.-p.y-2.*P[1];
 float z=max(0.,depth),t=z/(2.*P[2]);
 float radius=P[0]+z*tan(.5*radians(P[3]));
 float x=p.x/radius;
 float u=.25*abs(x)+.17;
 float rays=signalAt(u,2.*P[4],3.,time);
 float detail=signalAt(u,5.*P[4],11.,time*.72);
 float streak=clamp(.74*rays+.26*detail,0.,1.);
 float v=mix(.5,streak,P[8]);
 float g=simplex(vec2(p.x*4.,z*3.-time)+rnd(2.,11.)*27.);
 float spread=x<0.?P[13]:P[14];
 float q=x/(1.+.39*spread);
 float cone=profileAt(.5+.48*q);
 float edge=1.-smoothstep(1.-P[12],1.+P[12],abs(q));
 float shafts=mix(1.,.21+2.12*streak*streak,P[5]*smoothstep(.0,.12,z));
 if(P[18]>0.){
  float pattern=rayPattern(x,t,P[4]);
  float factor=mix(1.,.13+2.32*pattern,sqrt(P[5])*smoothstep(.0,.14,z));
  shafts=mix(shafts,factor,P[18]);
 }
 float falloff=pow(max(0.,1.-t),1.85)*exp(-.57*abs(p.x));
 float width=mix(1.,.54+.96*v,P[9]);
 float core=exp(-3.8*q*q/(width*width));
 float volume=(1.41*cone+.46*core)*edge*shafts;
 float halo=P[15]*exp(-1.85*abs(q));
 float light=(volume+halo)*falloff*breaksAt(t,31.,time)*max(.0,1.+P[16]*(g-.5));
 if(P[23]>0.){
  float power=min(1.,P[23]);
  light*=1.-.29*power;
  light+=filaments(p.x,radius,t,tan(.5*radians(P[3])))*smoothstep(0.,.06,z);
 }
 // Soft light along the two boundaries of the cone.
 float rim=exp(-abs(abs(q)-.96)/(.021+.052*t));
 float veil=exp(-abs(abs(q)-.79)/.075);
 light+=P[5]*(.84*rim+.26*veil)*falloff*exp(-2.8*z);
 float aperture=length(vec2(p.x,1.24*min(depth,0.)))/P[0];
 float cap=(1.-smoothstep(.74,1.06,aperture))*exp(-z*13.);
 return light*smoothstep(-.41*P[0],.0,depth)+cap;
 `,

 Ring:`
 float r=length(p),a=atan(p.y,p.x)/(2.*PI);
 float u=a-travel;
 float n=rough(u,P[3],0.,time*3.);
 float g=signalAt(u,317.,32.,time);
 float v=signalAt(u,P[3]*2.,5.,time);
 float m=breaksAt(u,27.,time);
 float w=P[1],base=P[0],outward=0.;
 float amp=P[2];
 if(kind==2.){ // Expanding front fades before wrapping.
  float age=fract(travel+.55);
  base+=amp*n+.56*(age-.55);
  m*=smoothstep(0.,.13,age)*(1.-smoothstep(.8,1.,age));
 }else if(kind==3.||kind==7.){
  float peak=pow(clamp(.5+n,0.,1.),kind==3.?1.6:3.);
  outward=amp*peak*(kind==3.?2.:2.9);
  base+=amp*.13*n;
  if(kind==3.){
   // Curl the tips while keeping the foot of the flame continuous.
   float h=max(0.,r-base);
   float swirl=noise(p*9.-vec2(0.,time*9.),P[7])-.5;
   float tongue=rough(u+h*(.07+.18*swirl),P[3],0.,time*3.);
   outward=amp*1.37*pow(clamp(.51+tongue,0.,1.),1.65);
   m*=1.-smoothstep(.06,.46,h);
  }
 }else if(kind==5.){
  vec2 dust=p*(1.-.13*sin(6.28*time));
  float fragments=.56*noise(dust*53.+time,P[7])+.44*noise(dust*136.,P[7]+3.);
  base+=amp*(n+.38*(fragments-.5));
  m*=smoothstep(.34,.59,fragments+.09*sin(6.28*time));
  w*=1.52;
 }else{
  base+=amp*(1.66*n+.09*P[16]*(g-.5));
 }
 float total=0.;
 for(int j=0;j<6;j++){
  float i=float(j);if(i>=P[4])break;
  float shift=i*P[5];
  if(j>0&&(kind==1.||kind==4.))shift+=amp*rough(u+i*.017,P[3],i*21.,time);
  float d=r-base-shift;
  float local=w+outward*mix(.015,.41,smoothstep(-w,0.,d));
  total+=sectionAt(d,local,v,g)/(1.+.46*i);
 }
 float light=total*m*(.61+.74*v)*smoothstep(0.,max(.02,.73*base),r);
 return light/(1.+.21*light);`,
 'Radial Burst':`
 float r=length(p),a=atan(p.y,p.x)/(2.*PI)-travel;
 float x=a*P[0],total=0.;
 for(int j=-1;j<=1;j++){
  float i=floor(x+.5)+float(j),id=mod(i,P[0]);
  float delta=x-i-P[5]*(rnd(id,2.)-.5);
  float len=P[1]*(1.-P[4]*rnd(id,5.));
  float start=P[3]*mix(1.,.53+.73*rnd(id,9.),P[8]);
  float end=start+len*(1.-P[3]);
  float u=r-time+id*.117;
  float g=signalAt(u,117.,id,time);
  float fade=smoothstep(start,start+.025,r)*(1.-smoothstep(mix(start,end,.46),end+.0001,r));
  float taper=kind==2.?(.18+r):max(.08,1.-.68*r);
  float w=.45*P[2]*taper;
  total+=sectionAt(delta,w,rnd(id,4.),g)*fade*breaksAt(u,id+13.,time)*mix(1.,.23+1.04*rnd(id,1.),P[8]);
 }
 return total;`,
 Electric:`
 float y=.5+.5*p.y,u=y-time;
 float n=rough(u,P[2],0.,time*4.);
 float g=signalAt(u,243.,31.,time);
 float x=p.x-P[0]*(1.7*n+.15*P[8]*(g-.5));
 float v=signalAt(u,P[2]*3.,5.,time);
 float total=sectionAt(x,P[1],v,g)*breaksAt(u,11.,time);
 for(int j=0;j<10;j++){
  float i=float(j);if(i>=P[3])break;
  float root=rnd(i,36.);
  float t=fract(u-root)/max(.0001,P[4]);
  if(t>=1.||P[4]==0.)continue;
  float spread=P[5]*(rnd(i,7.)>.5?1.:-1.);
  float branch=rough(u,2.*P[2],21.+i,time*5.);
  // Anchor each fork to the trunk, then let it follow an independent bend.
  float origin=1.7*P[0]*rough(root,P[2],0.,time*4.);
  float d=mix(x,p.x-origin,smoothstep(0.,.23,t))-spread*(t+.71*branch*smoothstep(0.,.22,t));
  float fade=smoothstep(0.,.035,t)*(1.-smoothstep(.37,1.,t));
  total+=.92*sectionAt(d,P[1]*(.93-.48*t),v,g)*breaksAt(u,i+53.,time)*fade;
 }
 return total;`,
 Fire:`
 // Upward advection with a low frequency bend and a warped, finer fuel field.
 float y=(.5+.5*p.y)/P[0];
 vec2 q=vec2(p.x,y-time)*vec2(1.75,1.4)+rnd(9.,1.)*52.;
 float drift=simplex(q*.79)-.5;
 float x=p.x-P[3]*y*(1.6*drift+.43*sin(time*4.+3.*y));
 vec2 flow=vec2(x*P[2]*.82,(y-time)*P[2]*.44)+rnd(5.,8.)*36.;
 flow+=P[8]*vec2(1.8*drift,simplex(q+7.)-.5);
 float coarse=simplex(flow),fine=simplex(flow*2.24+1.71);
 float grain=simplex(flow*3.9+.33*fine);
 float heat=.68*coarse+.32*fine+P[16]*.34*(grain-.5);
 float v=signalAt(y-time,5.,17.,time);
 float w=P[1]*max(.04,1.-P[5]*y)*(.86+.36*v);
 float contour=y+P[4]*(.5-heat)*(.29+.93*y)+.14*abs(x)/w;
 float burn=1.-smoothstep(.59-.39*P[12],.79+.5*P[12],contour);
 float gaps=breaksAt(x*.46+.11*drift+y*.2,29.,time*3.);
 float glow=sectionAt(x,w,v,mix(.5,grain,.25+.6*y));
 float tips=1.-smoothstep(.82,1.09,y);
 float edge=exp(-abs(contour-.69)*11.)*P[15];
 float light=tips*(burn*glow*(.76+.68*heat)+edge*glow)*gaps;
 return light/(1.+.23*light);`,
 Ripple:`
 // Evaluate each expanding front at its own age. Fade both ends of its lifetime.
 float r=length(p),a=atan(p.y,p.x)/(2.*PI);
 float total=0.;
 for(int j=0;j<18;j++){
  float i=float(j);if(i>=P[0])break;
  float age=fract((i+.46)/P[0]+travel);
  float radius=P[2]*mix(P[3],1.,age);
  float u=a+i*.231+.13*time;
  float d=r-radius-P[4]*rough(u,7.,i*9.,time*2.);
  float v=signalAt(u,13.,31.+i,time);
  float g=signalAt(u,173.,13.+i,time);
  float envelope=smoothstep(0.,.12,age)*(1.-smoothstep(.76,1.,age))*(1.-P[5]*age);
  total+=envelope*sectionAt(d,P[1],v,g)*breaksAt(u,i*8.,time);
 }
 return total*smoothstep(0.,.045,r);`,
 Spiral:`
 // Periodic signed distance to the nearest arm. Evaluate breakup in Cartesian space
 // so that crossing atan's branch cut cannot introduce a radial seam.
 float r=length(p)/P[3],a=atan(p.y,p.x)/(2.*PI);
 float turn=mix(r,log(1.+8.*r)/log(9.),P[5]);
 float spin=travel*2.*PI;
 vec2 q=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*p/P[3]+rnd(3.,4.)*45.;
 float low=simplex(q*3.+time),v=simplex(q*8.+time);
 float grain=simplex(q*61.);
 float shift=P[8]*(.24*(low-.5)+.11*(v-.5)+.019*P[16]*(grain-.5));
 float phase=P[0]*(a+turn*P[2]-travel)+shift;
 float d=fract(phase+.5)-.5;
 float m=.68*simplex(q*P[11]*.59+time)+.32*simplex(q*P[11]*1.3);
 float gate=mix(1.,smoothstep(.41-P[12],.41+P[12],m),P[10]);
 float fade=smoothstep(P[4],P[4]+.08,r)*(1.-smoothstep(.64,1.,r));
 float w=P[1]*max(.1,1.2-.57*r);
 float sum=sectionAt(d,w,v,grain);
 sum+=sectionAt(d-1.,w,v,grain)+sectionAt(d+1.,w,v,grain);
 return sum*gate*fade;`,
 Beams:`
 if(kind>2.5){
  // One soft volume, sampled across a curved axis. Fog has no repeated line spacing.
  float y=(.5-.5*p.y)/P[2];
  float u=y-time;
  float bend=P[3]*(.46*sin(u*6.+P[7])+.67*rough(u,2.,2.,time));
  float x=p.x-bend;
  float width=max(.003,P[0]+P[1]*y);
  vec2 uv=vec2(x*2.65,u*2.1)+rnd(5.,9.)*47.;
  float fog=simplex(uv),grain=simplex(uv*3.3+fog);
  float v=.5+P[8]*(.68*fog+.32*grain-.5);
  float mist=mix(1.,.21+1.36*v,P[4]);
  float soft=sectionAt(x,width,v,grain);
  float core=exp(-abs(x)/(.16*width)) * P[5];
  float falloff=(1.-smoothstep(.16,1.,y))*smoothstep(-.11,.075,y);
  float light=(soft+core)*mist*falloff*breaksAt(u+x*.33,3.,time);
  if(P[18]>0.)light*=mix(1.,.36+1.52*rayPattern(.65*x/width,y,9.),P[18]);
  light+=filaments(x,1.5*width,y,.75*P[1]/P[2])*falloff;
  return light/(1.+.28*light);
 }
 float y=.5-.5*p.y,u=y-time;
 float span=P[2]*(1.+P[3]*(y-.5)*1.65);
 float total=0.;
 for(int j=0;j<48;j++){
  float i=float(j);if(i>=P[0])break;
  float pos=(i+.5+P[8]*(rnd(i,27.)-.5))/P[0]-.5;
  pos+=P[18]*P[19]*(rnd(i,61.)-.5)*.86/P[0];
  float d=p.x-span*pos;
  float width=P[1]*mix(1.,.23+1.56*rnd(i,73.),P[18]*P[20]);
  if(abs(d)>width*55.+P[5]*1.6)continue;
  d-=P[5]*rough(u,3.,i*7.,time);
  float v=rnd(i,14.),g=signalAt(u,113.,i,time);
  float decay=1.-smoothstep(1.-P[4],1.01,y+P[4]*rnd(i,35.)*.46);
  float reach=1.-P[18]*P[22]*.87*rnd(i,109.);
  decay*=mix(1.,.13+1.74*rnd(i,84.),P[18]*P[21]);
  decay*=mix(1.,1.-smoothstep(.3*reach,reach,y),P[18]*P[22]);
  total+=sectionAt(d,width,v,g)*decay*breaksAt(u+i*.17,i+4.,time)*mix(1.,.09+1.06*rnd(i,8.),P[8]);
 }
 total+=filaments(p.x,max(.01,span*.5),y,.4125*P[2]*P[3]);
 return total/(1.+.33*total);`
};
function shader(family){
 return EmberWave.noise+common+(['Spotlight','Beams'].includes(family)?randomRays:'')+`
 uniform vec3 cycleMotion;
 float energyWave(vec2 p,float secondsLocal){
  float angle=radians(P[6]),time=secondsLocal*P[17];
  float travel=cycleMotion.x>.5?cycleMotion.y:time;
  if(cycleMotion.x>.5)time=cycleMotion.z;
  p=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*p;
  ${['Spotlight','Beams'].includes(family)?'vec2 wf=lengthAt(.5-.5*p.y);p.x/=max(.0001,wf.x);':''}
  ${bodies[family]}
 }`;
}
globalThis.EmberEffects={families,entries,shader};
})();
