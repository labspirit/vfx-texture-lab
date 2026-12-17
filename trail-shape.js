// Shared trail surface. The first 32 slots are the original path parameters.
// Slots 32..61 are neutral on old layers. All distances are in texture UV.
globalThis.EmberTrailShape=(()=>{
 const unit=(title,value=0)=>[title,0,1,.01,value];
 const controls=[
  unit('좌표 왜곡'),unit('늘어짐'),unit('접힘'),unit('조임'),unit('난류'),['방향 (°)',-180,180,1,0],
  ['파임 개수',0,12,1,0],unit('파임 깊이',.42),unit('파임 폭',.48),unit('둥글기',.63),
  unit('파임 랜덤',.6),unit('내부 구멍'),unit('찢어짐'),unit('경계 부드러움',.25),['파임 위치',0,4,1,0],
  unit('면 불투명도',1),['경계 밝기',0,2,.01,0],['경계 폭',.001,.12,.001,.016],
  unit('안쪽 그림자'),unit('접힘 하이라이트'),unit('방향 번짐'),
  unit('가로 빛결'),['빛결 수',1,4,1,2],unit('꺾임 폭',.65),unit('번짐 길이',.67),
  unit('미세 결',.55),unit('빛결 위치',.5),unit('빛결 간격',.5),
  unit('면 채움'),unit('끝 늘림')
 ];
 const regions=['시작점','꼬리','내부','외곽','전체'];
 const sections={32:'Distortion · 형태 변형',38:'Erosion · 파임과 찢어짐',47:'Shading · 면과 경계',53:'Streaks · 가로 빛결'};
 const curves={
  Straight:[[0,0],[1,0]],
  Scoop:[[0,.007],[.05,.028],[.21,.054],[.39,.046],[.54,.004],[.6,.032],[.78,.15],[1,.21]],
  Scallop:[[0,.008],[.1,.055],[.24,.062],[.33,.018],[.39,.044],[.49,.038],[.6,.114],[.76,.065],[1,.019]],
  Torn:[[0,0],[.14,.036],[.21,.019],[.47,.12],[.57,.095],[.6,.02],[.77,.047],[1,.008]],
  Sweep:[[0,1],[.16,.86],[.32,.57],[.48,.49],[.61,.29],[.8,.22],[1,.05]],
  Split:[[0,1],[.12,.91],[.28,.62],[.39,.86],[.58,.39],[.65,.53],[.8,.17],[1,.07]]
 };
 // Append after all older materials (including bolts). Never reorder saved IDs.
 const presets=[
  ['Soft Sweep','부드러운 부채꼴','Straight','Sweep',12,{
   27:.41,47:.79,48:.42,49:.009,60:1,33:.56,51:.06,34:.06,52:.21
  }],
  ['Curved Sweep','안으로 파인 검광','Scoop','Sweep',14,{
   27:.34,32:.014,33:.54,34:.32,35:.28,38:2,39:.52,40:.71,41:.91,42:.69,43:.44,45:.77,46:2,
   47:.74,48:.35,49:.008,50:.21,51:.39,52:.19,60:1,61:.24
  }],
  ['Organic Sweep','불규칙한 잔상','Scallop','Split',4,{
   27:.36,32:.067,33:.72,34:.73,35:.34,36:.19,38:3,39:.035,40:.44,41:.95,42:.77,43:0,44:.05,45:.32,
   47:.52,48:.65,49:.014,50:.41,51:.62,52:.25,60:.97,61:.28
  }],
  ['Torn Sheet','찢어진 빛막','Torn','Split',6,{
   2:.92,27:.35,28:.012,29:.53,32:.07,33:.67,34:.68,35:.74,36:.07,38:4,39:.58,40:.41,41:.81,42:.97,
   43:1,44:.39,45:.12,46:2,47:.79,48:.62,49:.009,50:.32,51:.44,60:1,61:.48
  }],
  ['Energy Blade','발광 검광','Scallop','Split',81,{
   27:1.27,28:.017,32:.19,33:.76,34:.63,35:.24,38:4,39:.21,40:.28,41:.28,43:.38,
   44:.59,45:.27,47:.55,48:.95,49:.015,51:.48,53:.38,54:3,55:.55,56:.48,57:.79,60:.84,61:.83
  }],
  ['Razor Echo','가로로 번지는 빛결','Straight','Flat',1,{
   0:1,1:1,2:.5,3:.5,4:.5,5:.69,13:86,19:.46,53:1,54:2,55:.73,56:.64,57:.64,58:.51,59:.51
  }]
 ];
 function register(insert,byName){
  for(const [name,label,head,length,seed,changes] of presets){
   const v=[5,1,.972,.95,.03,.58,seed,0,4,1,0,0,.55,25,.96,0,.04,0,0,.48];
   insert('trail',name,label,'Gaussian','Flat',changes[0]===1?'Flat':'Tail',v);
   const spec=EmberParameters[name];
   const settings={27:.58,28:.012,29:.94,...changes};
   for(const [index,value] of Object.entries(settings))spec[index][4]=value;
   Object.assign(byName.get(name),{head,length});
  }
 }
 const shader=`
 // A row-wise displacement field, with a sharp advancing front and a much
 // longer falloff on the other side. All detail is indexed by height.
 float echoLight(vec2 pos,vec2 t){
  float y=pos.y,seed=P[6],result=0.;
  float fine=.58*pathNoise(y,P[13],seed+93.,t,.91)+.42*pathNoise(y,P[13]*2.4,seed+77.,t,.98);
  for(int i=0;i<4;i++){
   float k=float(i);if(k>=P[54])break;
   float id=seed+k*49.;
   float a=pathNoise(y,5.,id,t,.81);
   float b=pathNoise(y,11.,id+19.,t,.96);
   float c=pathNoise(y,23.,id+51.,t,.88);
   float d=pathNoise(y,43.,id+67.,t,.84);
   float peaks=.181*a+.129*b+.061*c+.043*d;
   float front=P[58]+P[59]*(k-.5*(P[54]-1.))+P[55]*(peaks+.076*fine*P[57]);
   float s=pos.x-front;
   float tail=.012+.31*P[56]*(.83+.27*b);
   float tip=.005+.114*(1.-P[5]);
   float distanceAlong=s/(s>0.?tip:tail);
   float intensity=exp(-abs(distanceAlong))*profileAt(.5+.085*clamp(distanceAlong,-5.,5.));
   float sheen=.32+.35*a+.23*c+.25*P[57]*fine;
   sheen+=.23*pathNoise(y,7.,id+17.,t,.5);
   result+=intensity*(.26+1.19*max(0.,sheen))*(.65+.35*exp(-abs(s)/.052));
  }
  return result;
 }
 // Head and Length run from the top of the image to the bottom.
 // Inverse mapping keeps the interior texture attached to the changing edge.
 float surfaceAt(vec2 xy,float secondsLocal,vec2 t){
  float seed=P[6];
  vec2 p=xy;
  vec2 dir=vec2(cos(radians(P[37])),sin(radians(P[37])));
  float a=dot(p,dir),b=dot(p,vec2(-dir.y,dir.x));
  float fold=0.,fibre=0.;
  if(P[32]+P[33]+P[34]+P[35]+P[36]+P[44]+P[51]+P[61]>0.){
   float stretch=1.-.88*P[33];
   float n=pathNoise(b+stretch*.23*a,5.,seed+47.,t,.12);
   fibre=pathNoise(b+.13*a*stretch,17.,seed+9.,t,.26);
   float noise=pathNoise(b+.4*a*stretch,41.,seed+99.,t,.42);
   fold=b+P[34]*(.101*n+.029*fibre)+.026*P[36]*noise;
   float pinch=sin(18.*fold+3.*a+t.y+seed)*(.5+.5*n);
   p+=dir*(P[32]*(.13*n+.05*fibre)+P[44]*(.039*fibre+.012*noise)
      +.061*P[35]*pinch-.14*P[61]*max(0.,n)*a);
   p+=vec2(-dir.y,dir.x)*(.029*P[34]*n+.015*P[35]*pinch+.006*P[36]*noise);
  }
  vec2 shape=texture2D(lengthMap,vec2((clamp(p.y,0.,1.)*255.+.5)/256.,.5)).ba;
  float front=shape.x,back=front+(1.-front)*shape.y;
  float sdf=1.;
  float count=P[38],depth=P[39],roundness=P[41];
  float random=P[42],soft=P[45]*.041+.0008;
  float holes=P[43];
  if(P[46]==2.||P[46]==4.)holes=max(holes,step(1.,count)*.38);
  float openings=count>0.?count:(holes>0.?2.:0.);
  for(int i=0;i<12;i++){
   float k=float(i);if(k>=openings)break;
   float j=pathRand(k+5.,seed)-.5;
   float h=pathRand(k+29.,seed)-.5;
   float cy=(k+.5+.67*j*random)/openings;
   float radius=(.018+.24*P[40])*(1.+random*h);
   float z=abs((p.y-cy)/radius);
   float cut=mix(max(0.,1.-z),sqrt(max(0.,1.-z*z)),roundness)*depth*(.28+.34*h*random);
   if(k<count){
    if(P[46]==0.||P[46]==4.)front+=cut;
    if(P[46]==1.||P[46]==4.)back-=cut;
    if(P[46]==3.||P[46]==4.){
     float side=mod(k,2.)==0.?p.y:1.-p.y;
     float rim=abs(p.x-cy)/radius;
     sdf=min(sdf,side-depth*.3*mix(max(0.,1.-rim),sqrt(max(0.,1.-rim*rim)),roundness));
    }
   }
   if(holes>0.){
    float y=(k+.5+.44*j*random)/openings;
    float cx=.29+h*.39*random;
    vec2 r=vec2(.048+.29*depth,.016+.137*P[40])*(1.+random*j*.71);
    vec2 q=(p-vec2(cx,y))/r;
    // Unequal curvature above and below the opening. A sheared pointed
    // end can fold back over the neighbouring sheet.
    float bend=sin(3.1*q.x+seed+11.*k+t.x*.7);
    q.y+=P[35]*(.65*bend+1.03*h*q.x)+P[44]*(.19*fibre+.54*j);
    q.x+=q.y*random*h*.75;
    q.y*=max(.37,1.+P[44]*(.79*q.x+.58*sin(3.7*q.x+k))+.45*random*j);
    float gap=mix(abs(q.x)+abs(q.y),length(q),roundness);
    sdf=min(sdf,(gap-.92)*r.y);
   }
  }
  if(back<=front)return 0.;
  float local=(p.x-front)/max(.0001,back-front);
  float lead=p.x-front;
  float hollow=(P[46]==3.||P[46]==4.)?1.:holes;
  float mask=mix(1.,smoothstep(-soft,soft,sdf),hollow);
  if(front>0.||P[32]+P[44]+P[48]>0.)mask*=smoothstep(-soft,soft,lead);
  if(back<1.||P[32]+P[44]>0.)mask*=1.-smoothstep(-soft,soft,p.x-back);
  if(mask<=0.)return 0.;
  float u=clamp(local,0.,1.);
  u-=.57*P[33]*u*(1.-u);
  float base=0.;
  if(P[53]<1.)base=trailCore(vec2(u,1.-p.y),secondsLocal);
  float rim=abs(lead);
  float inner=abs(sdf);
  float shade=1.-P[50]*.86*exp(-abs(rim-P[49]*3.)/(P[49]*2.));
  float line=P[48]*exp(-rim/P[49]);
  shade*=1.-P[50]*hollow*.58*exp(-inner/(P[49]*3.));
  float glint=pow(.5+.5*cos(37.*fold+1.9*t.x+2.*a),9.);
  // Swept folds start at different heights and contract into thin lips.
  float lips=0.;
  if(P[51]>0.){
   for(int k=0;k<6;k++){
    float i=float(k);
    float c=pathRand(i,seed+72.);
    float h=(i+.55+.72*(c-.5))/6.;
    float progress=(a-.45*pathRand(i,seed+63.))/.62;
    float f=h-P[34]*.16*sin(4.8*progress+5.*c+t.y)*(.4+c);
    float dist=abs(b-f);
    float reach=1.-smoothstep(.05,.82,abs(progress-.2));
    float lip=exp(-dist/(.003+.018*reach*reach));
    lips+=reach*(lip-.43*exp(-dist/.049));
   }
  }
  float gleam=P[51]*(.47*glint*(.55+.42*fibre)+.23*hollow*exp(-abs(sdf-.014)/.019)+1.18*lips);
  line+=P[48]*hollow*.61*exp(-inner/P[49]);
  float surface=base*max(0.,shade*P[47]+line+gleam);
  if(P[53]>0.){
   vec2 wf=lengthAt(u);
   float across=abs(1.-p.y-P[2])*(P[0]==5.?.53:1.)/max(.001,P[1]*wf.x);
   float band=(1.-smoothstep(.48,.53,across))*smoothstep(0.,.002,wf.x);
   float echo=echoLight(vec2(u,p.y),t)*wf.y*band;
   surface=mix(surface,echo,P[53]);
  }
  return mask*surface;
 }
 float energyWave(vec2 pos,float secondsLocal){
  vec2 p=vec2(.5+.5*pos.x,.5-.5*pos.y);
  p=mix(p,1.-p,vec2(P[17],P[18]));
  vec2 t=orbit(secondsLocal,P[19]);
  float blade=0.;
  if(P[0]==5.){
   float s=p.x/P[29];
   float y=1.-p.y-P[2]-4.*P[22]*s*(1.-s);
   float radius=P[28]*max(0.,1.-s*s);
   float px=.65/pathSize.y;
   float dist=abs(y)/max(px,radius);
   blade=P[27]*(exp(-dist*dist)+.24*exp(-dist*.47))*min(1.,radius/px)*(1.-smoothstep(.5,1.,s));
  }
  float light=0.;
  vec2 direction=vec2(cos(radians(P[37])),sin(radians(P[37])));
  float taps=P[52]>0.?5.:1.;
  for(int j=0;j<5;j++){
   if(float(j)>=taps)break;
   vec2 uv=p+direction*P[52]*.016*(float(j)-2.);
   light+=surfaceAt(uv,secondsLocal,t);
  }
  return (blade+light/taps*(P[0]==5.?P[30]:1.))*border(p.y,periodAxes.y)*border(p.x,periodAxes.x);
 }`;
 return {controls,regions,sections,curves,register,shader};
})();
