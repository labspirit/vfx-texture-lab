// Preset order is persistent. Each kernel uses its own compact uniform layout.
(()=>{
'use strict';
const entries=[],byName=new Map();
const scale=['크기 · 반복 수',1,32,1,6],speed=['속도',-4,4,.01,.65],seed=['시드',0,9999,1,17];
const unit=(label,v)=>[label,0,1,.01,v];
const angle=label=>[label,-180,180,1,0];
const flow=[['흐름 강도',0,2,.01,.66],['흐름 크기',1,12,1,3],['이류 단계',1,8,1,4],unit('난류',.42)];
function add(group,kernel,name,label,spec,sections={},profile='Linear'){
 const entry={group,kernel,name,label,sections,profile};
 entries.push(entry);
 byName.set(name,entry);
 EmberParameters[name]=spec;
}
add('Noise','gabor','Gabor Directional','방향성 결 노이즈',
 [scale,angle('방향 (°)'),unit('방향 편차',.25),['주파수',.5,10,.05,3.2],unit('늘이기',.65),
 unit('대역폭',.32),['밀도',1,5,1,3],['선명도',.2,4,.01,1.3],seed,speed]);
add('Noise','hybrid','Hybrid Multifractal','복합 프랙탈 노이즈',
 [scale,['옥타브',1,8,1,6],['게인',.05,.95,.01,.62],unit('디테일 연동',.82),
 ['오프셋',-.5,.5,.01,.08],unit('능선',.28),seed,speed]);
add('Noise','curl','Curl Noise','소용돌이 벡터 흐름',
 [scale,angle('투영 방향 (°)'),unit('벡터 크기 혼합',.25),unit('난류',.52),seed,speed]);
add('Clouds','advect','Flow Turbulence','유체 이류 Advection',
 [scale,...flow,unit('디테일',.55),['농도',.2,2,.01,1.1],seed,speed],{1:'흐름 · 이류',5:'밀도 · 움직임'});
add('Clouds','pyro','Pyroclastic Billow','폭발 구름',
 [scale,unit('팽창',.65),unit('접힘',.66),unit('디테일',.55),unit('왜곡',.36),['농도',.2,2,.01,1.02],seed,speed]);
const surface=[scale,unit('불규칙성',.8),unit('파고',.65),angle('파도 방향 (°)'),unit('디테일',.32),['복잡도',3,14,1,9],seed];
const optics=[['굴절 강도',.05,2,.01,1],['수심',.1,3,.01,1],['집광',.1,3,.01,1],unit('색 분산',0),angle('입사각 (°)')];
const light=[['두께',.01,.6,.005,.2],['선명도',.2,4,.01,1],unit('끊김',.12),unit('교차점 강조',.4),unit('발광',.28),['발광 반경',.05,2,.01,.5]];
const motion=[speed,unit('형태 변화',.6)];
const waterFamilies={refract:'Refractive Caustics',web:'Voronoi Caustics',liquid:'Flow Caustics'};
function water(kernel,name,label,profile,values){
 const spec=kernel==='refract'?[...surface,...optics]:[scale,surface[1],surface[2],surface[3],surface[4],seed,...(kernel==='liquid'?flow:[])];
 const sections=kernel==='liquid'?{6:'흐름 · 이류'}:kernel==='refract'?{7:'굴절 · 집광'}:{};
 sections[spec.length]='빛줄기';
 sections[spec.length+light.length]='움직임';
 spec.push(...light,...motion);
 if(spec.length!==values.length)throw Error(name);
 add('Water',kernel,name,label,spec.map((r,i)=>[...r.slice(0,4),values[i]]),sections,profile);
}
water('refract','Swimming Pool','수영장','Gaussian',[5,.85,.7,15,.28,10,37, 1,1,1,0,0, .28,1,.12,.48,.26,.49, .62,.62]);
water('refract','Shallow Water','얕은 물','Sharp',[8,.72,.81,42,.43,12,7, 1.4,.65,.85,0,21, .43,.7,.17,.73,.16,.28, .86,.46]);
water('refract','Deep Ocean','심해','Gaussian',[3,.92,.4,-25,.14,8,52, .73,2.2,.66,0,-38, .28,.69,.49,.23,.22,.82, .28,.48]);
water('refract','Crystal Water','수정빛 물결','Double',[5,.65,.75,68,.22,7,19, 1.13,1.26,1.2,.52,46, .26,1.18,.06,.65,.18,.36, .45,.75]);
water('web','Stylized','스타일라이즈','Plateau',[6,.85,.36,20,.24,12, .15,1,.05,.35,.13,.28, .61,.45]);
water('web','Lava Web','용암 그물','Double',[4,1,.78,-15,.55,39, .27,.8,.38,.81,.49,.52, .33,.74]);
water('liquid','Magic Liquid','마법 액체','Gaussian',[5,.83,.42,15,.37,24, .93,2,6,.31, .23,.84,.13,.54,.38,.36, .58,.8]);
water('liquid','Energy Caustics','에너지 물결','Sharp',[7,.96,.57,58,.46,6, .68,3,4,.54, .29,1.1,.61,.9,.41,.43, 1.2,.83]);
// Analytic perpendicular gradient of a periodic stream function.
const curlMath=`
 vec2 streamCurl(vec2 x,float cells,vec2 drift,float rough){
  vec2 a=x*(6.2831853*cells)+drift;
  vec2 b=vec2(a.x+a.y,a.x-a.y)+drift.yx;
  vec2 c=cos(b);
  return (vec2(cos(a.y),-cos(a.x))+.54*vec2(c.x-c.y,-c.x-c.y)
    +rough*.66*vec2(cos(3.*a.y+b.x)+cos(2.*a.y),-.25*cos(3.*a.y+b.x)-cos(3.*a.x)))*.52;
 }`;
const base=`
 const float TAU=6.283185307;
 vec2 orbit(float t,float speed){
  if(loopGrid.y>0.){
   float a=loopGrid.x*TAU;
   return speed*(vec2(t,-t*.73)+loopGrid.y*vec2(sin(a),1.-cos(a)));
  }
  return speed*t*vec2(1.,-.73);
 }
 float rndCell(vec2 cell,float n,float seed){
  vec3 v=fract(vec3(cell,n+mod(seed,997.))*vec3(.1031,.103,.0973)+floor(seed/997.)*.017);
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
 }
 float latticeAt(vec2 x,float cells,float seed){
  vec2 p=x*cells,i=floor(p),f=fract(p);
  f=f*f*f*(10.+f*(6.*f-15.));
  vec2 a=mod(i,cells),b=mod(i+1.,cells);
  return mix(mix(rndCell(a,1.,seed),rndCell(vec2(b.x,a.y),1.,seed),f.x),
             mix(rndCell(vec2(a.x,b.y),1.,seed),rndCell(b,1.,seed),f.x),f.y);
 }
 vec2 advectUV(vec2 x,vec2 t,float strength,float cells,float steps,float rough){
  float h=.32*strength/(steps*cells);
  for(int j=0;j<8;j++){
   if(float(j)>=steps)break;
   vec2 mid=x-.5*h*streamCurl(x,cells,t,rough);
   x-=h*streamCurl(mid,cells,t,rough);
  }
  return x;
 }`;
const bodies={
 gabor:`
  vec2 q=x*P[0],drift=orbit(secondsLocal,P[9]);
  float sum=0.;
  for(int j=0;j<9;j++){
   vec2 off=vec2(mod(float(j),3.),floor(float(j)/3.))-1.;
   vec2 id=mod(floor(q)+off,P[0]);
   for(int k=0;k<5;k++){
    if(float(k)>=P[6])break;
    float n=5.*float(k);
    vec2 d=fract(q)-off-vec2(rndCell(id,n,P[8]),rndCell(id,n+1.,P[8]));
    if(dot(d,d)>=1.)continue;
    float a=radians(P[1])+PI*P[2]*(rndCell(id,n+2.,P[8])-.5);
    vec2 u=mat2(cos(a),-sin(a),sin(a),cos(a))*d;
    float f=P[3]*(1.+P[5]*(rndCell(id,n+3.,P[8])-.5));
    float phase=TAU*rndCell(id,n+4.,P[8]);
    float envelope=exp(-dot(u*u,vec2(mix(16.,2.,P[4]),16.)))*(1.-smoothstep(.65,1.,length(d)));
    sum+=envelope*cos(TAU*f*u.y+phase+dot(drift,vec2(cos(phase),sin(phase))));
   }
  }
  return pow(clamp(.5+.86*sum/sqrt(P[6]),0.,1.),P[7]);`,
 hybrid:`
  vec2 d=orbit(secondsLocal,P[7]);
  float freq=P[0],amp=1.,weight=1.,v=0.,norm=0.;
  for(int i=0;i<8;i++){
   if(float(i)>=P[1])break;
   float n=latticeAt(x+d*(.48/freq),freq,P[6]+float(i)*13.);
   n=mix(n,1.-abs(2.*n-1.),P[5])+P[4];
   v+=n*amp*weight;
   norm+=amp;
   weight=mix(1.,clamp(weight*n*1.9,0.,1.),P[3]);
   amp*=P[2];freq*=2.;d=d.yx;
  }
  return (v/norm-.39)*1.45+.46;`,
 curl:`
  vec2 t=orbit(secondsLocal,P[5])+mod(P[4]*vec2(.71,.33),TAU);
  vec2 v=vec2(0.);
  // A seeded sum of independent divergence-free waves prevents a regular grid.
  for(int i=0;i<12;i++){
   float n=float(i);
   float theta=n*2.4+rndCell(vec2(n,3.),1.,P[4]);
   vec2 k=floor(.5+P[0]*(.32+.06*n+P[3]*n*.12)*vec2(cos(theta),sin(theta)));
   if(length(k)<.5)continue;
   float phase=dot(k,x)*TAU+dot(t,vec2(cos(n),sin(n)))+TAU*rndCell(vec2(n,1.),7.,P[4]);
   v+=normalize(vec2(k.y,-k.x))*cos(phase)*mix(.55,.16,n/12.);
  }
  float a=radians(P[1]);
  return mix(.5+.49*dot(v,vec2(cos(a),sin(a))),length(v)*.78,P[2]);`,
 advect:`
  vec2 d=orbit(secondsLocal,P[8]);
  x=advectUV(x,d+mod(P[7],TAU),P[1],P[2],P[3],P[4]);
  float v=0.,norm=0.,amp=1.,freq=P[0];
  for(int i=0;i<5;i++){
   v+=amp*latticeAt(x+d*.34/freq,freq,P[7]+float(i));
   norm+=amp;freq*=2.;amp*=P[5]*.84;
  }
  return smoothstep(.18,.88,v/norm*P[6]);`,
 pyro:`
  vec2 d=orbit(secondsLocal,P[7]);
  x+=P[4]*.55/P[0]*streamCurl(x,max(1.,floor(P[0]*.5)),d,.3);
  float freq=P[0],amp=1.,v=0.,norm=0.;
  for(int i=0;i<5;i++){
   float n=latticeAt(x+d*.36/freq,freq,P[6]+float(i));
   float puff=mix(n,abs(2.*n-1.),P[2]);
   v+=amp*sqrt(puff);norm+=amp;
   amp*=.78*P[3];freq*=2.;d=d.yx;
  }
  return smoothstep(.36,.87,v/norm*P[5]+.33*(P[1]-.65));`
};
// Signed distance through each light ridge lets asymmetric profiles change sides.
function waterBody(kernel){
 const refract=kernel==='refract',liquid=kernel==='liquid';
 const idx=refract?12:liquid?10:6;
 const [width,sharp,breakup,junction,glow,radius,rate,evolution]=Array.from({length:8},(_,i)=>'P['+(idx+i)+']');
 return `
  vec2 t=orbit(secondsLocal,${rate});
  float dir=radians(P[3]),freq=P[0];
  vec2 axis=vec2(cos(dir),sin(dir));
  float seed=${refract?'P[6]':'P[5]'};
  vec2 phase=mod(seed*vec2(.21,.37),TAU)+${evolution}*t;
  float dist,crossing;
  ${refract?`
   // A sum of plane waves has a closed-form height Hessian.
   // det(I + depth * curvature) approaches zero along a focusing fold.
   vec3 H=vec3(0.);
   float incidence=radians(P[11]);
   vec2 lightDir=vec2(cos(incidence),sin(incidence));
   x+=.17*P[8]*lightDir/freq;
   for(int j=0;j<14;j++){
    float i=float(j);
    if(i>=P[5])break;
    float r=rndCell(vec2(i,3.),1.,seed);
    float a=dir+i*2.4*(.18+.82*P[1])+.8*r;
    vec2 k=vec2(cos(a),sin(a))*freq*(.62+r*.68+P[4]*i*.11);
    k=floor(k+.5);
    vec2 n=k/max(.1,length(k));
    float theta=TAU*(dot(k,x)+rndCell(vec2(i,5.),2.,seed))
      +dot(t,mix(axis,n,${evolution}))*(.78+r);
    float weight=(1.+.45*dot(n,lightDir))*(1.+P[4]*r)/(1.+.07*i);
    H+=vec3(n.x*n.x,n.y*n.y,n.x*n.y)*cos(theta)*weight;
   }
   H*=2.65*P[2]*P[7]*P[8]/sqrt(P[5]);
   float detJ=(1.+H.x)*(1.+H.y)-H.z*H.z;
   dist=detJ/max(.75,length(H)+.38)*P[9];
   crossing=1.-smoothstep(.15,1.6,abs(2.+H.x+H.y));`:`
   ${liquid?'x=advectUV(x,phase,P[6],P[7],P[8],P[9]);':''}
   x+=.11*axis*t.x/freq;
   x+=.55*P[2]*streamCurl(x,max(1.,floor(freq*.5)),phase,P[4])/freq;
   vec2 q=x*freq,b=floor(q);
   vec3 nearest=vec3(8.);
   vec2 pairId=vec2(0.);
   for(int j=0;j<9;j++){
    vec2 off=vec2(mod(float(j),3.),floor(float(j)/3.))-1.;
    vec2 id=mod(b+off,freq);
    vec2 random=vec2(rndCell(id,2.,seed),rndCell(id,7.,seed));
    vec2 center=.5+.44*P[1]*sin(TAU*random+phase);
    float d=length(fract(q)-off-center);
    float tag=rndCell(id,5.,seed);
    if(d<nearest.x){nearest=vec3(d,nearest.xy);pairId=vec2(tag,pairId.x);}
    else if(d<nearest.y){nearest.zy=vec2(nearest.y,d);pairId.y=tag;}
    else nearest.z=min(nearest.z,d);
   }
   dist=(nearest.y-nearest.x)*(pairId.x<pairId.y?1.:-1.);
   crossing=1.-smoothstep(.0,.26,nearest.z-nearest.x);`}
  float mask=latticeAt(x+.32*t/freq,freq,seed+14.);
  float strength=(1.-${breakup}*smoothstep(.1,.82,mask))*(.88+1.45*${junction}*crossing);
  float spread=${width}*(1.+.5*crossing*${junction});
  float halo=${glow}*exp(-abs(dist)*2./${radius});
  vec3 result=vec3(0.);
  for(int ch=0;ch<3;ch++){
   float offset=${refract?'(float(ch)-1.)*.09*P[10]':'0.'};
   float z=(dist+offset)/spread;
   float line=profileAt(.5+.5*z)*(1.-smoothstep(.96,1.04,abs(z)));
   result[ch]=strength*(pow(max(0.,line),${sharp})+halo);
   ${refract?'if(P[10]==0.)return vec3(result.r);':'return vec3(result.r);'}
  }
  return result;`;
}
function shader(kernel){
 const water=!!waterFamilies[kernel];
 return base+(water?'vec3':'float')+' energyWave(vec2 p,float secondsLocal){vec2 x=.5*(p+1.);'+
  (water?waterBody(kernel):bodies[kernel])+'}';
}
globalThis.EmberAquatic={entries,byName,waterFamilies,shader,curlMath};
})();

