// Longitudinal profiles use normalized distance from the head to the tail.
globalThis.EmberPaths=(()=>{
 const modes={
  trail:['Beam','Beam Trail','Ghost Trail','Slash Trail','Stinger Trail','Sword Trail'],
  bolt:['Lightning','Fork Lightning','Arc','Arc Cluster','Electric Web','Electric Ring','Radial Lightning','Stylized']
 };
 const curves={
  ...EmberTrailShape.curves,
  Flat:[[0,1],[1,1]],Taper:[[0,1],[.3,.8],[.72,.27],[1,0]],
  Tail:[[0,1],[.22,.95],[.66,.36],[1,0]], Diamond:[[0,0],[.5,1],[1,0]],
  Lens:[[0,0],[.12,.64],[.4,.98],[.6,.98],[.88,.64],[1,0]],
  Capsule:[[0,0],[.03,.8],[.1,1],[.83,1],[.97,.6],[1,0]],
  Needle:[[0,1],[.13,.6],[.5,.16],[1,0]]
 };
 const unit=label=>[label,0,1,.01],count=(label,n,min=0)=>[label,min,n,1],seed=count('시드',9999),speed=['속도',-4,4,.01];
 const trail=[
  count('모드',5),['두께',.005,1,.005],unit('날 위치'),unit('안쪽 번짐'),unit('바깥 번짐'),unit('선명도'),seed,
  unit('굴곡'),count('주파수',24,1),count('겹 수',12,1),unit('겹 간격'),unit('부식'),unit('꼬리 집중'),count('결 밀도',160,1),unit('결 길이'),
  unit('머리 감쇠'),unit('발광'),count('좌우 반전',1),count('상하 반전',1),speed,
  ['꼬리 길이',.05,1,.01],['폭 감쇠',.15,4,.01],['휘어짐',-.5,.5,.01],unit('막 불투명도'),
  count('갈래 수',12,1),unit('형태 랜덤'),unit('구불거림'),
  ['칼날 밝기',0,2,.01],['칼날 폭',.001,.15,.001],['칼날 길이',.01,1,.01],unit('잔상 밝기'),['분기 시작',0,.9,.01]
 ];
 // mode, cross section, seed, displacement, streaks, edge, direction, speed
 const trails=[
  ['Soft Light','부드러운 빔','Gaussian','Capsule','Lens',[0,.72,.5,.48,.48,.25,3, 0,3,1,0,0,0,8,.7, .13,.35,0,0,.3]],
  ['Diamond Beam','마름모 빔','Plateau','Diamond','Lens',[0,.75,.5,.55,.55,.44,4, 0,4,1,0,0,0,10,.6, .03,.3,0,0,.4]],
  ['Focused Light','집중광','Sharp','Lens','Capsule',[0,.57,.5,.3,.3,.75,1, .01,3,1,0,.05,.4,4,.7, .05,.44,0,0,.4]],
  ['Thin Energy','얇은 에너지','Sharp','Capsule','Lens',[1,.33,.5,.3,.3,.72,7, .07,5,2,.16,.37,.12,19,.69, .05,.6,0,0,.65]],
  ['Magic Streak','마법 궤적','Gaussian','Lens','Lens',[1,.21,.5,.46,.46,.6,28, .19,7,4,.42,.68,.15,24,.76, .06,.65,0,0,.57]],
  ['Silk Ribbon','비단 리본','Gaussian','Capsule','Capsule',[2,.41,.5,.56,.52,.32,23, .59,2,5,.51,.09,.25,62,.94, .08,.15,0,0,.58]],
  ['Ghost Ribbon','유령 궤적','Gaussian','Lens','Capsule',[2,.48,.51,.56,.49,.29,64, .64,2,3,.48,.14,.48,45,.93, .14,.09,0,0,.48]],
  ['Spirit Tail','영혼 잔상','Gaussian','Taper','Tail',[2,.59,.51,.58,.48,.4,38, .46,3,6,.57,.18,.54,49,.88, .04,.23,0,0,.57]],
  ['Sharp Slash','날카로운 검기','Plateau','Diamond','Capsule',[3,.54,.5,.19,.93,.92,19, 0,3,1,.19,.28,.07,67,.62, .02,.04,0,0,.54]],
  ['Double Slash','이중 검기','Double','Lens','Lens',[3,.39,.5,.13,.65,.95,29, 0,2,2,.24,.22,.18,112,.42, .02,.08,0,0,.44]],
  ['Energy Slash','에너지 검기','Gaussian','Diamond','Lens',[3,.62,.5,.31,.94,.73,76, .015,3,1,.28,.39,.21,69,.84, .04,.22,0,0,.72]],
  ['Bullet Trail','탄환 잔상','Plateau','Taper','Tail',[4,.69,.5,.67,.67,.56,42, 0,3,1,0,.26,.83,23,.97, 0,.18,0,0,.5]],
  ['Comet Tail','혜성 꼬리','Double','Needle','Tail',[4,.83,.5,.52,.52,.28,73, .03,4,3,.27,.35,.62,27,.92, 0,.36,0,0,.7]],
  ['Clean Blade','매끈한 칼날','Gaussian','Taper','Tail',[5,.89,.94,.89,.04,.73,21, 0,4,1,0,.19,.72,21,.91, 0,.24,0,0,.5]],
  ['Torn Blade','찢긴 검기','Plateau','Taper','Tail',[5,.92,.93,.85,.03,.75,48, .13,4,2,.18,.79,.69,13,.8, 0,.12,0,0,.74]],
  ['Phantom Blade','환영 검기','Gaussian','Needle','Tail',[5,.91,.9,.98,.09,.69,37, .16,3,3,.24,.68,.5,26,.88, 0,.22,0,0,.63]]
 ];
 // Strand count, seeded variation, meander, blade intensity, width, reach,
 // trail opacity and point along the length where the strands separate.
 const textureSettings={
  'Magic Streak':[2,.52,.19],
  'Silk Ribbon':[1,.74,.34],
  'Ghost Ribbon':[1,.94,.48],
  'Spirit Tail':[1,.82,.44],
  'Sharp Slash':[7,.48,0,.72,.016,.9,1,0],
  'Double Slash':[4,.84,0,.72,.016,.9,1,.14],
  'Energy Slash':[5,.72,.02,.72,.016,.9,1,.08],
  'Comet Tail':[2,.46,.15],
  'Clean Blade':[1,.12,.02,.85,.018,.95,1,.22],
  'Torn Blade':[5,.84,.42,.78,.013,.74,.94,.05],
  'Phantom Blade':[3,.72,.54,.49,.026,.88,.9,.08]
 };
 const bolt=[
  count('모드',7),['굴곡 폭',0,.5,.001],count('굴곡 빈도',16,1),count('지그재그 디테일',8,1),['거칠기',.3,.8,.01],seed,
  ['두께',.001,.1,.0005],unit('글로우'),['발광 감쇠',5,200,.1],unit('양끝 감쇠'),unit('곡률 · 반경'),
  count('가지 수',16),unit('가지 길이'),unit('벌어짐'),unit('길이 편차'),count('분기 깊이',3,1),
  speed,count('재점화 횟수',12),unit('깜빡임'),unit('성장'),unit('맥동'),
  ...['시작 X','시작 Y','끝 X','끝 Y'].map(label=>[label,0,1,.001])
 ];
 const bolts=[
  ['Lightning Bolt','번개',[0,.15,3,6,.55,42, .012,.5,40,0,.2, 2,.31,.15,.6,1, .68,0,.12,0,0]],
  ['Forked Bolt','갈래 번개',[1,.21,4,7,.53,16, .017,.6,32,.36,.18, 7,.36,.29,.84,2, .8,0,.27,0,0]],
  ['Arc','전기 호',[2,.064,5,5,.56,58, .016,.6,39,.36,.66, 2,.24,.12,.42,1, .69,0,.1,0,.31]],
  ['Arc Bundle','전기 다발',[3,.14,5,6,.56,31, .012,.47,40,.27,.42, 3,.24,.16,.62,1, .73,0,.2,0,.26]],
  ['Electric Web','전기 그물',[4,.18,4,5,.51,12, .01,.35,42,0,.28, 0,.21,.24,.4,1, .48,0,.16,0,0]],
  ['Voltage Ring','전기 고리',[5,.065,9,6,.55,27, .013,.62,48,0,.64, 5,.14,.12,.6,1, .48,0,.08,0,.15]],
  ['Radial Lightning','방사 번개',[6,.14,3,6,.48,51, .014,.5,36,.84,.31, 9,.36,.18,.68,1, .68,0,.27,0,0]],
  ['Stylized','셀 번개',[7,.22,4,4,.61,86, .043,.48,65,.85,.3, 4,.32,.22,.68,2, .62,4,.09,0,0]]
 ];
 // Only Slash has slots 62..65. Old projects select the original ribbon formula.
 const slashDefaults={
  'Sharp Slash':[0,1.19,.51],
  'Double Slash':[0,1.2,.46],
  'Energy Slash':[0,1.1,.98]
 };
 function register(add,byName){
  function insert(kernel,name,label,profile,width,fade,values){
   const isTrail=kernel==='trail';
   const spec=isTrail?trail:bolt;
   const sections=isTrail?{...EmberTrailShape.sections,7:'경로 · 겹침',11:'부식 · 결',15:'감쇠 · 방향 · 속도',27:'칼날'}:{6:'빛줄기',11:'분기',16:'움직임',21:'시작점 · 끝점'};
   values=values.concat(isTrail?[1,1,0,.39]:[0,.5,1,.5]);
   if(isTrail){
    const settings=[1,0,0,.72,.016,.9,1,.18];
    Object.assign(settings,textureSettings[name]);
    values.push(...settings);
   }
   const params=spec.map((row,i)=>[...row,values[i]]).concat(isTrail?EmberTrailShape.controls.map(row=>row.slice()):[]);
   if(slashDefaults[name]){
    const [slope,edge,fibers]=slashDefaults[name];
    params.push(['검기 기울기',-1,1,.01,slope],['날 밝기',0,2,.01,edge],['빛결 강도',0,1,.01,fibers],['이전 검기 사용',0,1,1,0]);
   }
   add(isTrail?'Trail':'Electric',kernel,name,label,params,sections,profile);
   Object.assign(byName.get(name),{width,fade,title:isTrail?name:modes.bolt[values[0]]});
  }
  for(const args of trails)insert('trail',...args);
  for(const [name,label,v] of bolts)insert('bolt',name==='Stylized'?'Stylized Bolt':name,label,'Gaussian','Flat','Flat',v);
  EmberTrailShape.register(insert,byName);
 }
 const helpers=`
 uniform vec2 pathSize;
 uniform float pathPhase;
 float pathRand(float id,float seed){return rndCell(vec2(id,1.),7.,seed);}
 float pathNoise(float u,float freq,float seed,vec2 t,float angular){
  float z=u*freq;
  float i=floor(z),a=fract(z);
  a=mix(a*a*(3.-2.*a),a,angular);
  float l=mod(i,freq),r=mod(i+1.,freq);
  vec2 phase=TAU*vec2(pathRand(l,seed),pathRand(r,seed));
  vec2 value=sin(phase+t.x+cos(phase*2.+t.y));
  return mix(value.x,value.y,a);
 }
 float transverse(float y,float halfWidth){
  float d=y/max(.00001,halfWidth);
  return profileAt(.5+.5*d)*(1.-smoothstep(.96,1.02,abs(d)));
 }
 float border(float x,float axis){
  return axis>.5?smoothstep(0.,.025,min(x,1.-x)):1.;
 }`;
 const trailHelpers=`
 // Separate a continuous section into tapered strands without multiplying
 // the sheet loop by the strand count. Noise vanishes on strand boundaries.
 float strandMask(float z,float u,float id,float wave){
  if(P[24]<1.5)return 1.;
  float progress=smoothstep(P[31],min(1.,P[31]+.21),u);
  float q=clamp(z,0.,1.);
  q+=q*(1.-q)*(.36*P[26]*wave+.24*P[25]*sin(TAU*q+id+u*6.));
  float lane=q*P[24];
  float n=min(P[24]-1.,floor(lane));
  float h=pathRand(n+41.,id);
  float edge=abs(lane-n-.5);
  float radius=.365+P[25]*(h-.5)*.16;
  float mask=1.-smoothstep(radius-.14,min(.5,radius+.05),edge);
  float tip=1.-P[25]*.56*pathRand(n+151.,id);
  mask*=1.-smoothstep(tip-.16,tip+.08,u);
  return mix(1.,mask,progress);
 }
 // Evaluate coverage in vertical UV distance, including the x footprint on a slope.
 float slashStrip(float d,float radius,float px){
  return (1.-smoothstep(max(0.,radius-px),radius+px,abs(d)))*min(1.,radius/px);
 }
 float slashField(vec2 x,vec2 t){
  float light=0.;
  float px=.66*length(vec2(P[62],1.)/pathSize);
  for(int i=0;i<12;i++){
   float k=float(i);
   if(k>=P[9])break;
   float id=P[6]+17.*k;
   float lane=(k+.5)/P[9]-.5;
   float span=.92-.48*abs(lane);
   float u=.5+(x.x-.5)/span;
   if(u<=0.||u>=1.)continue;
   vec2 wf=lengthAt(u);
   float tent=1.-abs(2.*u-1.);
   float bend=P[7]*.24*pathNoise(u,P[8],id,t,0.);
   float curl=P[26]*.09*pathNoise(u,P[8]+3.,id+33.,t,0.);
   float d=x.y-P[2]+(x.x-.5)*P[62]-lane*P[10]-(bend+curl)*tent;
   // Offset the two edges independently. The shoulder is forward of the
   // midpoint, while the thin trailing point stays on the blade axis.
   float scale=.093*P[1]*span/.92;
   float width=scale*wf.x;
   float lower=width*mix(1.44,.42,smoothstep(.27,.51,u));
   float upper=width*mix(.8,.42,smoothstep(.45,.72,u));
   float aa=px+width*(1.-P[5])*.4;
   float center=.5*(upper-lower);
   float halfWidth=.5*(upper+lower);
   float core=slashStrip(d-center,halfWidth,aa);
   float edge=transverse(d-center,max(halfWidth,px));
   float steel=core*mix(.85+.22*edge,1.,P[60]);
   // Each facet has three stations along the blade, with a free tip and
   // an off-axis shoulder. They extend the silhouette without cutting the spine.
   for(int j=1;j<12;j++){
    float n=float(j);
    if(n>=P[24])break;
    vec3 stops,offsets;
    float radius;
    if(j==1){
     stops=vec3(.34,.55,.855); offsets=vec3(.48,.96,1.49); radius=.57;
    }else if(j==2){
     stops=vec3(.145,.269,.36); offsets=vec3(-1.34,-1.12,-.68); radius=.29;
    }else if(j==3){
     stops=vec3(.28,.375,.51); offsets=vec3(-.7,-1.04,-.91); radius=.29;
    }else if(j==4){
     stops=vec3(.47,.61,.755); offsets=vec3(.59,.97,.75); radius=.29;
    }else if(j==5){
     stops=vec3(.55,.68,.79); offsets=vec3(-.3,-.57,-.42); radius=.099;
    }else if(j==6){
     stops=vec3(.065,.16,.24); offsets=vec3(.28,.58,.62); radius=.062;
    }else{
     float start=.05+.66*pathRand(n,id+33.);
     stops=start+vec3(0.,.1,.23);
     offsets=(mod(n,2.)*2.-1.)*vec3(.87,1.08,1.19);
     radius=.078;
    }
    float a=(pathRand(n,id+51.)-.5)*P[25];
    float b=(pathRand(n,id+82.)-.5)*P[25];
    stops=clamp(stops+vec3(.1*a,.08*b,.16*a),0.,1.);
    stops=P[31]+(1.-P[31])*stops;
    if(u<=stops.x||u>=stops.z)continue;
    bool left=u<stops.y;
    float r=left?(stops.y-u)/(stops.y-stops.x):(u-stops.y)/(stops.z-stops.y);
    float off=mix(offsets.y,left?offsets.x:offsets.z,r);
    off*=.9+.36*P[11]+.32*b;
    float unit=scale*min(1.,wf.x/max(.001,tent));
    float shard=slashStrip(d-unit*off,unit*radius*(1.-r)*(1.+.45*a),aa);
    steel=max(steel,shard*(.99+.08*a));
   }
   float fade=wf.y*(1.-P[12]*u);
   if(P[15]>0.)fade*=smoothstep(0.,P[15]*.45,u);
   float glow=P[16]*min(1.,width/px)*exp(-abs(d)/max(px,width*1.25));
   // d is constant along the blade. Vary the source and falloff across d,
   // then stretch the light along u so the fibers follow the same slope.
   float plume=0.;
   if(P[64]>0.){
    float across=d/max(.008,scale*4.);
    float freq=max(1.,floor(P[13]*.37));
    float grain=pathNoise(across,freq,id+191.,t,0.);
    float fine=pathNoise(across,2.*freq+1.,id+311.,t,0.);
    float clusters=pathNoise(across,max(2.,floor(.19*freq)),id+97.,t,0.);
    float n=clamp(.5+.22*grain+.12*fine+.24*clusters,0.,1.);
    float source=.37+.104*clusters+.043*grain+.019*fine;
    float z=u-source;
    float falloff=z>0.?P[4]:P[3];
    float reach=.008+falloff*P[14]*(.15+.74*n*n);
    float ray=exp(-abs(z)/reach);
    float base=exp(-abs(z)/(.035+.24*reach));
    float spread=scale*(.68+1.22*P[14])*(.26+.74*sqrt(tent));
    float halo=exp(-abs(d)/max(px,spread));
    plume=P[64]*sqrt(wf.x)*halo*(.55*base+(.28+1.31*n)*ray);
    // Keep the cuts visible through the softer light.
    plume*=1.-.72*core;
   }
   light+=fade*(P[63]*steel+glow+plume);
  }
  return light;
 }`;
 const trailBody=`
 float mode=P[0],seed=P[6];
 vec2 t=orbit(secondsLocal,P[19]);
 if(mode==3.&&P[65]<.5)return slashField(x,t);
 float u=x.x,v=x.y;
 if(mode==5.){u/=P[20];if(u>1.)return 0.;}
 vec2 wf=lengthAt(u);
 float w=P[1]*(mode==5.?pow(wf.x,P[21]):wf.x);
 float light=0.;
 float head=P[15]>0.?smoothstep(0.,P[15]*.45,u):1.;
 float grain=latticeAt(vec2(u*(1.03-P[14])+.08*t.x,v),P[13],seed+9.);
 float broad=latticeAt(vec2(u*.27+.11*t.y,v),max(3.,floor(P[13]*.35)),seed);
 float wear=P[11]*mix(1.,u,P[12]);
 float erosion=clamp(1.+wear*(2.3*grain+1.9*broad-3.3),0.,1.);
 for(int i=0;i<12;i++){
  float k=float(i);if(k>=P[9])break;
  float id=seed+17.*k;
  float offset=(k-.5*(P[9]-1.))/P[9];
  float wave=pathNoise(u,P[8],id,t,0.);
  float jitter=P[25];
  float skew=pathRand(k+32.,seed)-.5;
  float curl=pathNoise(u,P[8]+2.,id+93.,t,0.);
  float detail=pathNoise(u,P[8]*2.+3.,id+187.,t,0.);
  float ripple=P[26]*(.102*curl+.036*detail);
  float drift=.34*P[7]*wave+ripple*smoothstep(0.,.28,u)+jitter*(.09*skew+.042*wave)*u;
  float center=P[2]+P[10]*offset*w+drift;
  float width=w*(.5-.22*abs(offset))*(1.+jitter*(.49*skew+.26*wave+.12*detail));
  float d=v-center;
  if(mode==1.)width*=mix(.33+.95*broad,1.64,P[60]);
  if(mode==2.){
   // Project a twisting sheet. The fold gets narrower and brighter as it turns.
   float phase=TAU*pathRand(k,seed);
   float a=TAU*u*P[8]*.5+phase+t.x+.39*sin(TAU*u-phase+t.y);
   // Each sheet has a different phase velocity, pinch and illuminated rim.
   a+=jitter*(2.7*skew*u+.74*wave+.36*curl)+P[26]*.27*detail;
   float fold=sin(a+phase*.68+.42*sin(2.*a+phase));
   float facing=length(vec2(fold,.18));
   float middle=P[2]+P[7]*(.30*sin(a)+.077*sin(1.9*a+t.y))+offset*w*P[10];
   float crease=pathNoise(u,3.*P[8]+5.,id+21.,t,0.);
   middle+=ripple*.75+jitter*(.056*wave+.11*skew*(u-.5)+.016*crease);
   middle=mix(middle,clamp(middle,.21,.79),.75*jitter);
   float y=v-middle;
   float radius=w*(.03+.54*facing)*(.52+(y<0.?P[3]:P[4]));
   radius*=1.+jitter*(.4*skew+.31*curl+.17*detail+.1*crease-.09);
   radius=mix(radius,min(radius,.98*min(middle,1.-middle)),jitter*.88);
   float z=y/max(radius,1.5/pathSize.y);
   float rim=exp(-length(vec2(abs(z)-.76,.023))*mix(4.,14.,P[5]));
   float body=transverse(y,radius*1.32);
   float shading=.65+.35*cos(2.7*z+phase+t.x);
   float coverage=(body*shading*(.58+.42*P[60])+rim*.64+P[16]*exp(-z*z))*(1.46-.62*facing);
   float veil=.34+.89*smoothstep(-.92,.86,.57*wave+.62*curl+.34*sin(2.4*z+phase+u*9.)+.25);
   coverage*=mix(1.,veil,jitter)*strandMask(.5+.5*z,u,id,curl);
   float alpha=clamp(coverage*P[23]*mix(1.,.55+.7*grain,P[11]),0.,1.);
   light+=(1.-light)*alpha;
   continue;
  }
  if(mode==5.)d-=4.*P[22]*u*(1.-u);
  if(mode==3.)d+=.18*w*(grain-.5)*P[11];
  if(mode==4.){
   float rad=.5*P[1]*pathSize.y/pathSize.x;
   float cap=clamp(u/max(.001,rad),0.,1.);
   width*=sqrt(max(0.,cap*(2.-cap)));
  }
  float side=d<0.?P[3]:P[4];
  width*=mode==5.?2.2*side:.42+1.16*side;
  float core=transverse(d,width);
  float wing=exp(-abs(d)*2.6/max(.0001,width));
  float line=pow(max(0.,core),.58+1.8*P[5]);
  if(P[60]>0.){
   float z=abs(d)/max(.0001,width);
   float sheet=pow(max(0.,profileAt(.5+.5*sign(d)*pow(z,mode==1.?1.:.6))),.63)*max(0.,1.-.38*z)*(1.-smoothstep(.92,1.,z));
   line=mix(line,sheet,P[60]);
  }
  if(mode==0.)line*=.94+.06*cos(TAU*u-4.*t.x);
  float across=.5+.5*d/max(.0001,width);
  float streak=mix(1.,.38+1.06*grain,P[11]);
  if(mode!=5.)streak*=strandMask(across,u,id,curl);
  streak*=1.+jitter*(.36*skew+.23*curl);
  light+=(line+P[16]*wing)*streak/(1.+.38*k);
 }
 if(mode==2.)return light*head*wf.y*smoothstep(0.,.003,w);
 float cut=head;
 if(mode==5.){
  // A single set of gaps crosses every overlapping sheet, so added layers
  // never fill in the cuts. The blade stays smooth above the flowing tail.
  float top=P[2]+4.*P[22]*u*(1.-u);
  float curl=pathNoise(u,P[8]+2.,seed+93.,t,0.);
  float sweep=P[26]*(.12*curl+.05*pathNoise(u,P[8]*2.+3.,seed+187.,t,0.));
  float across=1.+(v-top-sweep*smoothstep(0.,.28,u))/max(.001,w*P[3]*.94);
  float strands=strandMask(across,u,seed,curl);
  cut*=smoothstep(-.004,.014,u-P[11]*.18*(1.-broad)*(1.-v));
  light=mix(light,min(1.12,light)*strands,smoothstep(1.,2.,P[24]));
 }
 return light*erosion*wf.y*cut*smoothstep(0.,.003,w);`;
 const boltHelpers=`
 float boltPath(float u,float seed,vec2 time){
  float sum=0.,amp=.63,frequency=P[2];
  for(int i=0;i<8;i++){
   if(float(i)>=P[3])break;
   sum+=amp*pathNoise(u,frequency,seed+float(i)*19.,time,P[0]==7.?1.:.73);
   frequency*=2.;amp*=P[4];time*=1.52;
  }
  return sum*P[1];
 }
 float zap(float d,float width,float glow){
  float px=1./pathSize.y;
  float filtered=length(vec2(1.42*width,2.1*px));
  float core=transverse(d,filtered)*min(1.,2.5*width/filtered);
  if(P[0]==7.)core=smoothstep(.13,.34,core);
  return max(core,glow*exp(-abs(d)*P[8]));
 }`;
 const boltBody=`
 float mode=P[0],u=x.x,v=x.y-.5;
 bool segment=mode<4.||mode==7.;
 float pin=1.,endCap=1.,spanScale=1.;
 if(segment){
  // Project onto the segment in pixel space, including rectangular outputs.
  vec2 start=vec2(P[21],P[22]),end=vec2(P[23],P[24]);
  vec2 delta=(end-start)*pathSize;
  float len=length(delta);
  if(len<.001)return 0.;
  vec2 axis=delta/len;
  vec2 pos=(x-start)*pathSize;
  float along=dot(pos,axis);
  u=clamp(along/len,0.,1.);
  v=dot(pos,vec2(-axis.y,axis.x))/pathSize.y;
  pin=smoothstep(0.,.105,min(u,1.-u));
  spanScale=min(1.,len/pathSize.y);
  endCap=1.-smoothstep(0.,1.,max(-along,along-len));
 }
 float clockValue=loopGrid.y>0.?pathPhase:secondsLocal;
 vec2 t=orbit(secondsLocal,P[16]);
 float strike=floor(clockValue*P[17]);
 float seed=P[5]+strike*31.;
 if(P[17]>0.)t*=.17;
 float r=length(x-.5),theta=atan(v,x.x-.5+1.e-7)/TAU+.5;
 if(mode==5.){u=theta;v=r-.5*P[10];}
 if(mode==6.)u=2.*r;
 vec2 wf=lengthAt(u);
 float taper=mix(1.,max(0.,sin(PI*clamp(u,0.,1.))),P[9]);
 float w=P[6]*wf.x*taper;
 float result;
 if(mode==4.){
  float ridge=0.,amp=1.;
  vec2 q=x+t*.06;
  for(int i=0;i<8;i++){
   if(float(i)>=P[3])break;
   ridge+=amp*(latticeAt(q,P[2]*exp2(float(i)),seed+float(i))-.5);
   amp*=P[4];
  }
  result=zap(ridge*(.3+P[1]*2.),w,P[7]*taper);
 }else if(mode==6.){
  float count=max(2.,P[11]);
  float ray=floor(theta*count+.5);
  float delta=(theta*count-ray)/count;
  float bend=boltPath(u,seed+mod(ray,count)*13.,t)*.25;
  result=zap((delta-bend)*max(.06,r)*TAU,w,P[7]*taper)*(1.-smoothstep(.81,1.,u));
 }else {
  float b=boltPath(u,seed,t)*pin*spanScale;
  if(mode==2.)b+=spanScale*P[10]*1.6*u*(1.-u);
  float d=v-b;
  result=zap(d,w,P[7]*taper);
  if(mode==3.){
   for(int j=1;j<=4;j++){
    float k=float(j);
    float shift=boltPath(u,seed+k*7.,t)+P[10]*(k-2.5)*.22;
    result=max(result,.79*zap(v-shift*pin*spanScale,w*.76,P[7]*taper));
   }
  }
  // Each child starts at its parent's local offset. Use a periodic distance
  // from the root so a branch can continue across the U boundary.
  for(int j=0;j<16;j++){
   float k=float(j);if(k>=P[11]||P[12]==0.)break;
   float id=seed+13.*k;
   float lengthU=max(.001,P[12]*(1.-P[14]*.78*pathRand(k,seed+48.)));
   float s=fract(u-pathRand(k,seed+15.))/lengthU;
   if(s>=1.)continue;
   float dir=pathRand(k,seed+6.)>.5?1.:-1.;
   float q=d,scale=1.;
   for(int level=0;level<3;level++){
    if(float(level)>=P[15])break;
    q-=pin*spanScale*s*scale*(dir*P[13]+.67*boltPath(u,id+71.,t));
    float fade=1.-smoothstep(.52,1.,s);
    result=max(result,fade*zap(q,w*scale*(.72-.55*s),P[7]*taper*.62*scale));
    s=(s-.38)/.62;if(s<0.)break;
    scale*=.56;dir*=-1.;id+=27.;
   }
  }
 }
 float pulse=1.-P[20]*.85*(.5+.5*cos(TAU*u-t.x*4.));
 float flicker=1.-P[18]*abs(sin(t.x*19.+seed)*cos(t.y*27.));
 float grow=fract(clockValue);
 float reach=mix(1.,(1.-smoothstep(grow,grow+.035,u))*(1.-smoothstep(.86,1.,grow)),P[19]);
 float edge=mode==4.?1.:border(x.y,periodAxes.y);
 if(segment){
  edge*=endCap;
  if(P[21]!=0.||P[23]!=1.||P[22]!=P[24])edge*=border(x.x,periodAxes.x);
 }
 if(mode==6.||mode==5.)edge*=smoothstep(0.,.03,min(min(x.x,1.-x.x),min(x.y,1.-x.y)));
 if(periodAxes.x>.5&&mode!=5.&&mode!=6.){
  // Edited envelopes and growing tips may have unequal endpoint values.
  vec2 mismatch=abs(lengthAt(0.)-lengthAt(1.));
  if(mismatch.x+mismatch.y>.001||P[19]>0.)edge*=border(x.x,1.);
 }
 return result*wf.y*edge*pulse*flicker*reach*smoothstep(0.,.001,w);`;
 function shader(kernel){
  if(kernel==='trail')return helpers+trailHelpers+'float trailCore(vec2 x,float secondsLocal){'+trailBody+'}'+EmberTrailShape.shader;
  return helpers+boltHelpers+'float energyWave(vec2 p,float secondsLocal){vec2 x=.5*(p+1.);'+boltBody+'}';
 }
 function hasEndpoints(layer){
  return EmberModel.fluid(layer)?.kernel==='bolt'&&[0,1,2,3,7].includes(layer.values?.[0]);
 }
 return {register,shader,modes,curves,hasEndpoints};
})();
