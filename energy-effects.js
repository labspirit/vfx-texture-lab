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
  ['Laser Core','레이저 코어','Sharp',[3,.022,.16,.04,.12,.011,90,26, .31,.59,.16,9,.12, .22,.35,.44,.4,.29]],
  ['Veil Rays','장막 광선','Plateau',[24,.023,1.88,.16,.68,.049,0,41, .81,.81,.82,5,.19, .4,.57,.11,.38,.17]]
 ]
};
const unit=label=>[label,0,1,.01],count=(name,n,lo=1)=>[name,lo,n,1];
const width=['두께',.003,.24,.001];
const shape={
 Ring:[['반경',.05,1.4,.01],width,unit('진폭'),count('파동 수',120),count('링 개수',6),['링 간격',0,.5,.001]],
 'Radial Burst':[count('광선 수',180,3),['길이',.05,1.5,.01],['폭',.02,1,.01],unit('중심 비우기'),unit('길이 편차'),unit('각도 편차')],
 Electric:[unit('진폭'),width,count('굴곡 수',48),count('가지 수',10,0),unit('분기 길이'),unit('분기 폭')],
 Beams:[count('광선 수',48),width,['전체 폭',.01,2.8,.01],['확산',-.8,1,.01],unit('길이 감쇠'),['휘어짐',0,.5,.001]]
};
const entries=[];
for(const [family,rows] of Object.entries(families)){
 const ring=family==='Ring';
 const specs=[...shape[family],['방향 (°)',0,360,1],count('시드',9999,0),
  unit('불규칙성'),unit('두께 편차'),unit('끊김'),count('끊김 빈도',64),['경계 부드러움',.01,.5,.01],
  unit(ring?'안쪽 번짐':'왼쪽 번짐'),unit(ring?'바깥 번짐':'오른쪽 번짐'),unit('잔광'),unit('미세 결'),['흐름 속도',-2,2,.01]];
 for(const [name,label,profile,values] of rows){
  EmberParameters[name]=specs.map((s,i)=>[...s,values[i]]);
  entries.push({family,name,label,profile});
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
const bodies={
 Ring:`
 float r=length(p),a=atan(p.y,p.x)/(2.*PI);
 float u=a-time;
 float n=rough(u,P[3],0.,time*3.);
 float g=signalAt(u,317.,32.,time);
 float v=signalAt(u,P[3]*2.,5.,time);
 float m=breaksAt(u,27.,time);
 float w=P[1],base=P[0],outward=0.;
 float amp=P[2];
 if(kind==2.){ // Expanding front fades before wrapping.
  float age=fract(time+.55);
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
 float r=length(p),a=atan(p.y,p.x)/(2.*PI)-time;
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
 Beams:`
 float y=.5-.5*p.y,u=y-time;
 float span=P[2]*(1.+P[3]*(y-.5)*1.65);
 float total=0.;
 for(int j=0;j<48;j++){
  float i=float(j);if(i>=P[0])break;
  float pos=(i+.5+P[8]*(rnd(i,27.)-.5))/P[0]-.5;
  float d=p.x-span*pos;
  if(abs(d)>P[1]*55.+P[5]*1.6)continue;
  d-=P[5]*rough(u,3.,i*7.,time);
  float v=rnd(i,14.),g=signalAt(u,113.,i,time);
  float decay=1.-smoothstep(1.-P[4],1.01,y+P[4]*rnd(i,35.)*.46);
  total+=sectionAt(d,P[1],v,g)*decay*breaksAt(u+i*.17,i+4.,time)*mix(1.,.09+1.06*rnd(i,8.),P[8]);
 }
 return total/(1.+.33*total);`
};
function shader(family){
 return EmberWave.noise+common+`
 float energyWave(vec2 p,float secondsLocal){
  float angle=radians(P[6]),time=secondsLocal*P[17];
  p=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*p;
  ${bodies[family]}
 }`;
}
globalThis.EmberEffects={families,entries,shader};
})();
