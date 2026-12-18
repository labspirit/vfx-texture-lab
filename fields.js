// Scalar fields use normalized coordinates and seconds. Only the active family runs.
globalThis.EmberFieldMath = `
uniform float P[66], kind, seconds;
uniform vec4 placement;
uniform vec2 periodAxes, loopGrid;
uniform float smoothNoise,lockedGrid;
vec2 tileWarp(vec2 p,float clockTime){
 // Displacements repeat every two local units, even with a moving domain.
 if(gen_twist!=0.){
  vec2 radial=sin(PI*p);
  p+=.1*gen_twist*vec2(-radial.y,radial.x);
 }
 if(gen_warp>0.){
  float cells=max(1.,floor(2.*gen_frequency+.5));
  for(int j=0;j<5;j++){
   if(float(j)>=gen_iterations)break;
   vec2 q=.5*p*cells+clockTime*gen_evolution;
   vec2 a=floor(q),f=fract(q);
   vec2 w=f*f*f*(10.+f*(6.*f-15.));
   vec2 disp=vec2(0.);
   for(int i=0;i<4;i++){
    vec2 offset=vec2(mod(float(i),2.),floor(float(i)*.5));
    vec2 id=mod(a+offset,cells);
    vec2 weight=mix(1.-w,w,offset);
    disp+=weight.x*weight.y*vec2(hash(id,gen_randomSeed),hash(id,gen_randomSeed+3.));
   }
   p+=gen_warp*(disp-.5)*2./(1.+float(j));
  }
 }
 return curlPoint(p,clockTime);
}
vec3 fade5(vec3 f){return f*f*f*(10.+f*(6.*f-15.));}
vec2 gridPeriod=vec2(1.);
vec2 fieldSpan=vec2(0.);
vec2 periodicId(vec2 id){
 return mix(id,mod(id,gridPeriod),periodAxes);
}
uniform float angle, negative;
float hash1(float x){
 float n=fract(.1031*x);
 n*=33.33+n;
 return fract(2.*n*n);
}
float hash1v2(vec2 pt){
 vec3 v=fract(.13*pt.xyx);
 float bias=dot(v,3.333+v.yzx);
 v+=bias;
 return fract(v.z*(v.x+v.y));
}
float lattice(vec2 corner,vec2 delta,bool gradient){
 float random=hash1v2(periodicId(corner));
 if(!gradient)return random;
 float phase=random*6.2831853;
 return dot(delta,vec2(cos(phase),sin(phase)));
}
float interpolateGrid(vec2 point,bool gradient){
 vec2 origin=floor(point), pos=fract(point), w=smoothstep(0.,1.,pos);
 if(smoothNoise>.5||lockedGrid>.5)w=fade5(vec3(pos,0.)).xy;
 vec2 X=vec2(1.,0.),Y=X.yx;
 float lower=mix(lattice(origin,pos,gradient),lattice(origin+X,pos-X,gradient),w.x);
 float upper=mix(lattice(origin+Y,pos-Y,gradient),lattice(origin+1.,pos-1.,gradient),w.x);
 return mix(lower,upper,w.y);
}
float perlin(vec2 q){return .5+.5*interpolateGrid(q,true);}
float valueNoise(vec2 q){return interpolateGrid(q,false);}
// Each XY lattice plane has independent 3D gradients. Wrap Z at the loop period.
float grad3(vec2 cell,float plane,vec3 offset){
 vec2 id=periodicId(cell)+vec2(13.73,37.91)*mod(plane,loopGrid.y);
 float azimuth=6.2831853*hash1v2(id);
 float z=2.*hash1v2(id+vec2(4.7,9.1))-1.;
 vec2 xy=vec2(cos(azimuth),sin(azimuth))*sqrt(max(0.,1.-z*z));
 return dot(vec3(xy,z),offset);
}
float slab(vec2 cell,float plane,vec3 delta,vec2 w){
 vec2 x=vec2(1.,0.),y=x.yx;
 float a=mix(grad3(cell,plane,delta),grad3(cell+x,plane,delta-vec3(x,0.)),w.x);
 float b=mix(grad3(cell+y,plane,delta-vec3(y,0.)),grad3(cell+1.,plane,delta-vec3(1.,1.,0.)),w.x);
 return mix(a,b,w.y);
}
float evolvingNoise(vec2 p,float octaveIndex){
 if(loopGrid.y<1.)return perlin(p);
 float z=loopGrid.x+octaveIndex*7.31;
 vec3 delta=fract(vec3(p,z)),w=fade5(delta);
 float a=slab(floor(p),floor(z),delta,w.xy);
 float b=slab(floor(p),floor(z)+1.,delta-vec3(0.,0.,1.),w.xy);
 return .5+.5*mix(a,b,w.z);
}
// Fade octaves before their periods drop below two preview pixels.
uniform vec2 noiseBudget;
float octaveWeight(vec2 span,float i){
 if(i==0.||noiseBudget.x<=0.)return 1.;
 vec2 cycles=span/noiseBudget;
 return 1.-smoothstep(.25,.5,max(cycles.x,cycles.y));
}
float fractal(vec2 q,float count,float ratio,float gain){
 float result=0.,norm=0.,weight=.5,frequency=1.;
 for(int j=0;j<10;j++){
  if(float(j)>=count)break;
  float span=max(.0001,P[0]*frequency);
  vec2 extent=span*((smoothNoise>.5||lockedGrid>.5)?vec2(gen_scaleX,gen_scaleY):vec2(1.));
  if(lockedGrid>.5&&fieldSpan.x>0.)extent=fieldSpan*frequency;
  gridPeriod=max(vec2(1.),floor(extent+.5));
  float band=octaveWeight(extent,float(j));
  if(band<=0.)break;
  result+=weight*band*evolvingNoise(frequency*q*mix(vec2(1.),gridPeriod/extent,periodAxes),float(j));
  norm+=weight*band;
  frequency*=ratio;
  weight*=gain;
 }
 return smoothNoise>.5?result/max(norm,.00001):result;
}
float octave(vec2 q,float count){return fractal(q,count,2.,.5);}
float perm(float n){return mod(n*(34.*n+10.),289.);}
float cornerWeight(vec2 cell,vec2 v){
 if(lockedGrid>.5)cell=periodicId(cell);
 float index=perm(perm(cell.y)+cell.x);
 float x=2.*fract(index/41.)-1.;
 vec2 g=vec2(x-floor(x+.5),abs(x)-.5);
 float support=max(.5-dot(v,v),0.);
 support*=support;
 return support*support*(1.792842914-.853734721*dot(g,g))*dot(v,g);
}
float simplex(vec2 q){
 const float skew=.366025403784439, unskew=.211324865405187;
 if(lockedGrid>.5){q+=vec2(.317,.213);q-=unskew*(q.x+q.y);}
 vec2 cell=floor(q+skew*(q.x+q.y));
 vec2 d=q-cell+unskew*(cell.x+cell.y);
 vec2 side=d.x>d.y?vec2(1,0):vec2(0,1);
 if(lockedGrid<.5)cell=mod(cell,289.);
 float sum=cornerWeight(cell,d)+cornerWeight(cell+side,d-side+unskew);
 return .5+65.*(sum+cornerWeight(cell+1.,d-.57735026919));
}
vec2 cellDistances(vec2 point,float jitter,bool square){
 vec2 best=vec2(10.);
 float span=max(.0001,P[0]);
 gridPeriod=vec2(max(1.,floor(span+.5)));
 point*=mix(vec2(1.),gridPeriod/span,periodAxes);
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  vec2 offset=vec2(float(i),float(j)),id=periodicId(floor(point)+offset);
  vec2 random=fract(sin(mat2(127.1,269.5,311.7,183.3)*id)*43758.5453);
  vec2 delta=abs(offset-fract(point)+jitter*random);
  float dist=square?max(delta.x,delta.y):length(delta);
  best=vec2(min(best.x,dist),min(best.y,max(best.x,dist)));
 }
 return best;
}
vec2 tilePoint(vec2 q,float freq){
 if(lockedGrid<.5)return q;
 vec2 span=P[0]*freq*vec2(gen_scaleX,gen_scaleY);
 gridPeriod=max(vec2(1.),floor(span+.5));
 return q*mix(vec2(1.),gridPeriod/span,periodAxes);
}
float terrain(vec2 q,float exponent){
 float height=0.;
 for(int j=0;j<5;j++){
  float freq=exp2(float(j));
  height+=pow(max(0.,1.-simplex(q*freq+vec2(3.7,1.3))),exponent)/freq;
 }
 return height/1.9375;
}
vec2 ray(float phase){return vec2(cos(phase),sin(phase));}
`;

globalThis.EmberFields = {
 Grain: 'return mix(.5,hash1v2(q+.1*floor(10.*t*P[1])),P[0]);',
 PerlinNoise: 'return P[3]*fractal(q*P[0]+.1*t,P[1],2.,P[2]);',
 FbmNoise: 'return fractal(q*P[0]+.1*t,P[1],P[2],P[3]);',
 DistortionWave: `
  fieldSpan=vec2(P[2]);
  q.x+=P[1]*sin(P[0]*q.y+2.*t);
  q.y+=P[1]*cos(P[0]*q.x+2.*t);
  return octave(q*P[2],5.);`,
 StripeNoise: `
  vec2 axis=ray(radians(P[2]));
  vec2 coord=mat2(axis,vec2(-axis.y,axis.x))*q*vec2(P[0],P[1]);
  if(lockedGrid>.5){
   // Each unit translation advances by an integer number of lattice periods.
   float den=max(.001,min(P[0],P[1]));
   vec2 dir=floor(axis*clamp(den,1.,5.)+.5);
   fieldSpan=vec2(P[0],P[1])/max(1.,length(dir));
   coord=mat2(dir,vec2(-dir.y,dir.x))*q*fieldSpan;
  }
  return .5+P[3]*(octave(coord+.1*t,4.)-.5);`,
 ToxicCloud: `
  q*=P[0];
  float phase=t*P[1];
  vec2 offset=vec2(octave(q+vec2(1.7,9.2),P[2]),octave(q+vec2(8.3,2.8),P[2]));
  vec2 base=q+4.*offset;
  vec2 warp=vec2(octave(base+vec2(0.,phase*.5),P[2]),octave(base+vec2(5.2,phase*.3),P[2]));
  float density=octave(q+3.*warp+vec2(.2*phase,0.),P[2]);
  return pow(smoothstep(.2,.9,density),1./P[3]);`,
 GeoRelief: `
  q*=P[0];
  float h=terrain(q,P[2]);
  float slope=terrain(q+vec2(.01,0.),P[2])-h;
  return pow(h*P[1],P[3])+clamp(2.4*slope,-.3,.3);`,
 Smoke: 'return 10.*P[2]*pow(octave(q*P[0]+.2*t,6.),P[1]);',
 WaterTurbulence: `
  q*=P[0];
  vec2 flow=vec2(cos(.21*t),sin(.24*t));
  return P[1]*(octave(q+.5*ray(.3*t).yx,5.)+.5*octave(2.1*q+.3*flow,4.));`,
 Electric: 'return pow(1.-smoothstep(0.,.05,abs(octave(q*P[1]*P[0]+.5*t,4.)-.5)),P[2]);',
 SimplexNoise: `
  float sum=0.;
  for(int j=0;j<8;j++){
   if(float(j)>=P[1])break;
   float freq=exp2(float(j));
   float band=octaveWeight(vec2(P[0]*freq),float(j));
   if(band<=0.)break;
   sum+=band*simplex(tilePoint(q*(P[0]*freq)+.05*t,freq))*(.5/freq);
  }
  return sum;`,
 Lava: 'return pow(smoothstep(-.05,.05,octave(q*P[0]+.05*t,6.)-P[1]),P[2]);',
 Wrinkle: `
  float level=1.,weight=1.;
  q*=P[0];
  for(int j=0;j<10;j++){
   if(float(j)>=P[1])break;
   level-=weight*abs(2.*perlin(tilePoint(q,exp2(float(j))))-1.);
   q*=2.;
   weight*=P[2];
  }
  return level;`,
 Crystal: `
  float intensity=0.;
  for(int j=0;j<5;j++){
   if(float(j)>=P[2])break;
   float freq=exp2(float(j));
   intensity+=cellDistances(q*P[0]*freq,P[1],true).x/freq;
  }
  return intensity;`,
 AbsNoise: `
  float sum=0.;
  for(int j=0;j<8;j++){
   if(float(j)>=P[2])break;
   float freq=exp2(float(j));
   sum+=abs(simplex(tilePoint((q*P[0]+.5*t)*freq,freq)))/freq;
  }
  return pow(sum,P[1]);`,
 FractalCamo: `
  float band=P[1]*octave(q*P[0],6.);
  return (floor(band)+smoothstep(0.,max(.00001,P[2]),fract(band)))/P[1];`,
 PlasmaV2: `
  float sum=0.;
  q*=P[0];
  for(int j=0;j<5;j++){
   if(float(j)>=P[2])break;
   vec2 waves=sin(q+t*P[1]+float(j));
   sum+=waves.x+waves.y;
   q=q*vec2(.8,1.2)+sum;
  }
  return .5+.5*sin(sum*PI);`,
 Squiggles: 'return 1.-smoothstep(.4,.5,abs(sin(2.*PI*P[2]*octave(q*P[1]*P[0]+.1*t,4.))));',
 Grunge: `
  q*=P[0];
  return 1.-smoothstep(0.,.1*P[1],P[2]*abs(octave(q,8.)-octave(q*1.7+5.3,8.)));`,
 GrungeV2: `
  q*=P[0];
  float lineMask=smoothstep(1.-max(P[1],.00001),1.,abs(simplex(q*vec2(10.,.5))));
  return max(lineMask,smoothstep(1.-max(P[2],.00001),1.,octave(q*5.,6.)));`,
 CellularEdge: `
  vec2 d=cellDistances(q*P[0],P[1],false);
  return 1.-smoothstep(0.,.05,d.y-d.x-P[2]);`,
 Twirl: `
  float phase=a+P[0]*max(0.,1.-r*.5/P[1]);
  return octave((.5+.5*r*ray(phase))*P[2]+.5*t,4.);`,
 CosmicPortal: `
  vec2 vortex=.5*r*P[0]*ray(a+P[1]*exp(-2.*r));
  float phase=P[2]*t;
  float total=4.*octave(vortex*2.+vec2(.3,.7)+.3*phase,4.);
  total+=2.*octave(vortex*3.5+vec2(1.1,2.3)-.2*phase,4.);
  total+=octave(vortex*7.+vec2(3.7,.9)+.1*phase,4.);
  return pow(total/7.,1./P[3])-.5*(1.-smoothstep(0.,.2,r));`,
 Wormhole: `
  vec2 tunnel=vec2(P[0]/(.5*r+.01),2.*a+1./(r+.1))-t*P[1]*vec2(2.,1.);
  return pow(octave(tunnel,4.),P[3])*smoothstep(-.1,.1,.5*r-P[2]);`,
 Plasma: `
  vec2 wave=sin(q*P[0]+.5*t);
  float phase=wave.x+wave.y+sin((q.x+q.y)*P[0]*.7+.65*t)+sin(.5*(r*P[0]+t));
  return .5+.5*sin(PI*phase+P[1]);`,
 MarbleNoise: 'return .5+.5*sin(PI*(q.x*P[1]+P[2]*octave(q*P[0]+.05*t,6.)));',
 Fire: `
  vec2 flow=vec2(.5*p.x*P[3]/P[4],q.y)*3.-vec2(0.,2.*t);
  return pow(max(0.,(1.-q.y)*P[0]*P[1]*octave(flow,6.)),P[2]);`,
 Cloud: `
  fieldSpan=3./vec2(P[0],P[1]);
  vec2 cloud=p*1.5/vec2(P[0],P[1])+.05*t;
  return P[3]+P[2]*smoothstep(1.-P[4],1.,octave(cloud,6.));`,
 Caustics: `
  q*=P[0];
  float phase=P[1]*t;
  float combined=simplex(q+phase*vec2(.7,.3))*simplex(q*1.3+phase*vec2(-.4,.6))*simplex(q*.8+phase*vec2(.2,-.5));
  return combined*combined*combined;`,
 Aurora: `
  float light=0.,phase=t*P[3];
  for(int j=0;j<6;j++){
   float band=float(j);
   if(band>=P[0])break;
   float wave=simplex(vec2(3.*q.x+band*1.7+phase,2.*band));
   float center=P[1]+.12*band-.06+.3*P[4]*wave;
   float pulse=1.+sin(q.x*8.+2.3*band+.7*phase);
   float veil=1.+simplex(vec2(q.x*4.,band+.3*t));
   light=max(light,.25*pulse*veil*(1.-smoothstep(0.,.12*P[2],abs(q.y-center))));
  }
  return light;`,
 Flame: `
  vec2 stretched=p/vec2(P[1],1.);
  return P[0]*max(0.,1.-length(stretched))*octave(stretched*(.5*P[2])-vec2(0.,1.5*t),4.);`
};
