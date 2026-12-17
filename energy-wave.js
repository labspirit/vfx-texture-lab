// One shader for all eight modes. Positions and lengths are fractions of a tile.
(() => {
'use strict';
const modes=[
 ['Energy Wave','에너지 웨이브',[0,3,.42,.29,5,.035,.11,35,  .71,.39,.68,.88, .42,.29,.15,.24]],
 ['Spectrum','스펙트럼',[90,1,.5,.26,72,.016,1,8, .4,.56,.16,.23, .38,.25,.1,.15]],
 ['Light Curtain','빛 장막',[90,1,.25,.17,7,.032,.03,11, .51,.32,.4,.18, .78,.44,.08,.18]],
 ['Energy Flame','에너지 불꽃',[90,1,.08,.31,14,.055,.12,14, .65,.49,.31,.1, .35,.22,.11,.27]],
 ['Wave Pulse','맥동',[90,1,.5,.24,5,.024,1,19, .4,.65,.14,.25, .45,.4,.12,.16]],
 ['Streak','빛줄기',[0,1,.5,.36,65,.024,.35,26, .77,.62,.2,.67, .33,.49,.31,.18]],
 ['Lightning Wave','번개 파형',[90,1,.5,.25,8,.009,.72,27, .8,.42,.12,.07, .1,.52,.2,.19]],
 ['Energy Band','에너지 띠',[90,1,.5,.15,10,.045,.9,23, .51,.45,.27,.23, .25,.26,.12,.21]]
];
const specs=[
 ['방향 (°)',0,360,1],['파형 개수',1,16,1],['위치',0,1,.01],['진폭',0,1,.01],
 ['주파수',1,160,1],['두께',.002,.25,.001],['대칭',0,1,.01],['시드',0,9999,1],
 ['거칠기',0,1,.01],['피크 선명도',0,1,.01],['꼬리 길이',0,1,.01],['끊김',0,1,.01],
 ['미세 선',0,1,.01],['발광',0,1,.01],['흐름 속도',-2,2,.01],['형태 변화',0,2,.01]
];
for(const [name,,values] of modes)EmberParameters[name]=specs.map((row,i)=>[...row,values[i]]);
const profiles={
 Linear:[[0,0],[1,1]],
 Gaussian:[[0,0],[.21,.055],[.36,.54],[.5,1],[.64,.54],[.79,.055],[1,0]],
 Sharp:[[0,0],[.36,.06],[.47,.48],[.5,1],[.53,.48],[.64,.06],[1,0]],
 Asymmetric:[[0,0],[.22,.08],[.39,.38],[.5,1],[.57,.23],[.69,.02],[1,0]],
 Double:[[0,0],[.25,.12],[.36,1],[.5,.19],[.64,1],[.75,.12],[1,0]],
 Plateau:[[0,0],[.19,.08],[.35,1],[.65,1],[.81,.08],[1,0]]
};
function validate(points){
 if(!Array.isArray(points)||points.length<2||points.length>16)throw Error('커브는 2~16점이어야 합니다.');
 return points.map((p,i)=>{
  if(!Array.isArray(p)||p.length!==2||!p.every(n=>Number.isFinite(n)&&n>=0&&n<=1)||
   (i===0?p[0]!==0:p[0]-points[i-1][0]<.001)||(i===points.length-1&&p[0]!==1))throw Error('잘못된 커브 좌표입니다.');
  return p.slice();
 });
}
// Shape-preserving Hermite interpolation shared by the graph and GPU lookup.
function curve(points){
 const slope=points.slice(1).map(([x,y],i)=>(y-points[i][1])/(x-points[i][0]));
 const tangent=points.map((_,i)=>{
  const a=slope[i-1],b=slope[i];
  return i===0?b:i===slope.length?a:a*b<=0?0:2*a*b/(a+b);
 });
 const samples=new Uint8Array(256);
 for(let i=0,j=0;i<256;i++){
  const x=i/255;
  while(x>points[j+1][0])j++;
  const [x0,y0]=points[j],[x1,y1]=points[j+1],h=x1-x0,t=(x-x0)/h;
  const y=y0+(y1-y0)*t*t*(3-2*t)+h*t*(1-t)*((1-t)*tangent[j]-t*tangent[j+1]);
  samples[i]=Math.round(255*Math.min(1,Math.max(0,y)));
 }
 return samples;
}
const shader=`
float waveRandom(float i,float period,float seed){
 return hash1v2(vec2(mod(i,period)+.71,mod(seed,127.)+floor(seed/127.)*.137));
}
float waveNoise(float u,float freq,float seed,float phase,float sharp){
 float x=fract(u)*freq,i=floor(x),f=fract(x);
 float a=waveRandom(i,freq,seed),b=waveRandom(i+1.,freq,seed);
 float v=mix(a,b,mix(f*f*(3.-2.*f),f,sharp));
 float w=mix(waveRandom(i,freq,seed+7.),waveRandom(i+1.,freq,seed+7.),f);
 return .5+(v-.5)*cos(phase)+(w-.5)*sin(phase);
}
float waveBand(float x,float y,float seed,float t){
 float u=y+P[14]*t,phase=t*P[15]*3.;
 float n=0.,gain=1.,norm=0.,freq=P[4];
 for(int j=0;j<6;j++){
  float f=waveNoise(u,freq,seed+float(j)*17.,phase,P[9]);
  n+=(f-.5)*gain;
  norm+=gain;
  gain*=.26+.47*P[8];freq*=2.;
 }
 n/=norm;
 float fine=waveNoise(u,237.,seed+5.,phase,.9);
 float grain=waveNoise(u,509.,seed+23.,phase,.8);
 float mask=waveNoise(u,max(2.,floor(.67*P[4])),seed+12.,phase,.55);
 float opacity=mix(1.,smoothstep(.03,.62,mask),P[11]);
 float offset=0.,size=P[5],amp=P[3],rays=P[12];
 float peak=pow(clamp(.5+1.65*n,0.,1.),.55+2.*P[9]);
 if(kind<.5){
  // Narrow tips, wide diffuse trailing edges and broken horizontal filaments.
  float cell=fract(u)*P[4],id=floor(cell);
  float height=.04+1.03*waveRandom(id,P[4],seed+41.);
  float center=.27+.46*waveRandom(id,P[4],seed+3.);
  float spike=pow(max(0.,1.-abs(fract(cell)-center)*3.8),.75+2.2*P[9])*height;
  offset=amp*(2.18*n+.9*spike+rays*.12*(fine-.5));
  size*=.41+peak*1.22+spike*1.65;
  opacity*=.09+1.25*peak+1.42*spike;
 }else if(kind<1.5){
  size+=amp*peak*(.55+rays*fine);
 }else if(kind<2.5){
  offset=amp*n;
  size+=amp*(.05+.4*peak+rays*fine*fine*.85);
 }else if(kind<3.5){
  offset=amp*.15*n;
  size+=amp*(.09+.54*peak+fine*rays*.13);
 }else if(kind<4.5){
  float pulse=pow(.5+.5*cos(2.*PI*P[4]*u+phase),1.+P[9]*4.);
  size+=amp*pulse*(.55+rays*fine);
 }else if(kind<5.5){
  offset=amp*n;
  size+=amp*(.09+mask*.73);
  opacity*=pow(clamp(fine,0.,1.),1.+2.*rays);
 }else if(kind<6.5){
  offset=amp*(3.4*n+.09*rays*(fine-.5));
 }else{
  offset=amp*n*.42;
  size+=amp*(.38+n+.32*rays*fine);
 }
 float d=x-offset;
 if(waveWrap>.5)d-=floor(d+.5);
 float leading=kind>=1.5&&kind<3.5?1.:-1.;
 float side=step(0.,leading*d);
 float spread=mix(.16,1.,mix(side,1.,P[6]));
 float width=max(.001,size*(.32+spread*(.68+P[10]*2.)));
 float q=d/width;
 float core=profileAt(.5+.23*q)*(1.-smoothstep(1.95,2.18,abs(q)));
 float halo=exp(-abs(q)*.74)*P[13];
 float detail=max(0.,1.+rays*(.76*(fine-.5)+.24*(grain-.5)));
 if(kind>=.5)detail*=.76;
 float fade=waveWrap>.5?1.-smoothstep(.39,.5,abs(d)):1.;
 return fade*opacity*detail*(core+halo);
}
float energyWave(vec2 p,float t){
 float a=radians(P[0]);
 vec2 axis=vec2(cos(a),sin(a));
 if(lockedGrid>.5)axis=floor(axis+.5);
 vec2 pos=.5*vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x)))+.5;
 float total=0.;
 for(int i=0;i<16;i++){
  if(float(i)>=P[1])break;
  float center=P[2]+(float(i)-.5*(P[1]-1.))/P[1];
  float seed=P[7]+float(i)*47.;
  total+=waveBand(pos.x-center,pos.y+float(i)*.197,seed,t);
 }
 return total;
}
`;
globalThis.EmberWave={modes,profiles,curve,validate,shader,index:name=>modes.findIndex(m=>m[0]===name)};
})();
