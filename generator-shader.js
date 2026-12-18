// Shared layer processing. Generate named scalar uniforms only for active shader inputs.
(() => {
 const G=EmberGenerators;
 const keys=Object.keys(G.controls);
 const uniforms=keys.map(key=>'uniform float gen_'+key+';').join('\n');
 function upload(gl,program,layer){
  for(const key of keys){
   const location=program.loc('gen_'+key);
   if(location!==null)gl.uniform1f(location,layer.mods?.[key]??G.initial[key]);
  }
 }
 const common=uniforms+EmberAquatic.curlMath+`
 uniform float shapePixel;
 float sdfFeather(float width){
  return max(max(.000001,width),.6*shapePixel);
 }
 float sdfFill(float d,float width){
  float f=sdfFeather(width);
  return 1.-smoothstep(-f,f,d);
 }
 float sdfStroke(float d,float width){
  float w=sdfFeather(width);
  return min(1.,width/w)*(1.-smoothstep(0.,w,abs(d)));
 }
 float sdfGlow(float d,float falloff){
  return exp(-falloff*max(d,0.));
 }
 float shapeMask(float distanceToEdge,float softness,float exponent){
  float d=distanceToEdge;
  if(gen_fill==2.)d=abs(d)-gen_stroke*.5;
  if(gen_fill==3.)d-=gen_stroke*.5;
  return pow(sdfFill(d,softness),max(.001,exponent));
 }
 vec2 curlPoint(vec2 point,float clockTime){
  if(gen_flowAmount>0.){
   vec2 drift=vec2(1.,-.73)*clockTime*gen_flowSpeed+mod(gen_randomSeed,6.2831853);
   point+=.45*gen_flowAmount/gen_flowCells*streamCurl(.5*point,gen_flowCells,drift,gen_flowRough);
  }
  return point;
 }
 vec2 modifyPoint(vec2 point,float clockTime){
  if(gen_twist!=0.){
   float theta=length(point)*gen_twist;
   point=mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*point;
  }
  if(gen_warp>0.){
   for(int j=0;j<5;j++){
    if(float(j)>=gen_iterations)break;
    vec2 q=point*gen_frequency+clockTime*gen_evolution;
    vec2 displacement=vec2(noise(q,gen_randomSeed),noise(q+17.,gen_randomSeed+3.));
    point+=gen_warp*(displacement-.5)*2./(1.+float(j));
   }
  }
  return curlPoint(point,clockTime);
 }
 float adjustOutput(float value){
  if(gen_brightness==1.&&gen_contrast==1.&&gen_gamma==1.)return value;
  float level=clamp((value-.5)*gen_contrast+.5,0.,1.);
  return gen_brightness*pow(level,gen_gamma);
 }
 `;
 const noiseField=`
 vec2 coord=.5*(p+1.)*P[0];
 float sum=0.,norm=0.,weight=.5;
 vec2 span=P[0]*vec2(gen_scaleX,gen_scaleY);
 float algorithm=gen_algorithm==0.?1.:gen_algorithm;
 for(int i=0;i<10;i++){
  if(float(i)>=gen_octaves)break;
  float band=octaveWeight(span,float(i));
  if(band<=0.)break;
  vec2 point=coord+.1*t;
  if(smoothNoise>.5||lockedGrid>.5){
   gridPeriod=max(vec2(1.),floor(span+.5));
   point*=mix(vec2(1.),gridPeriod/max(span,vec2(.0001)),periodAxes);
   span*=gen_lacunarity;
  }
  float n=algorithm==1.?evolvingNoise(point,float(i)):algorithm==2.?simplex(point):valueNoise(point);
  if(gen_fractal==1.)return n;
  float ridge=abs(2.*n-1.);
  if(gen_fractal==3.)n=(1.-ridge)*(1.-ridge);
  if(gen_fractal==4.)n=ridge;
  if(gen_fractal==5.)n=ridge*2.-.5;
  sum+=weight*band*n;norm+=weight*band;
  weight*=gen_gain;
  coord*=gen_lacunarity;
 }
 return smoothNoise>.5?sum/max(norm,.00001):sum;`;
 const voronoi=`
 vec2 position=(p+1.)*.5*scale+t*.1;
 vec2 best=vec2(100.);
 float idValue=0.;
 gridPeriod=vec2(max(1.,floor(scale+.5)));
 position*=mix(vec2(1.),gridPeriod/scale,periodAxes);
 for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
  vec2 cell=floor(position)+vec2(float(i),float(j));
  vec2 id=periodicId(cell)+gen_randomSeed;
  vec2 random=vec2(hash1v2(id),hash1v2(id+13.));
  vec2 delta=abs(cell+.5+(random-.5)*gen_jitter-position);
  float d=gen_metric==0.?length(delta):gen_metric==1.?delta.x+delta.y:max(delta.x,delta.y);
  if(d<best.x)idValue=hash1v2(id+37.);
  best=vec2(min(best.x,d),min(best.y,max(d,best.x)));
 }
 if(gen_output==1.)return best.x;
 if(gen_output==2.)return best.y;
 if(gen_output==3.)return best.y-best.x;
 if(gen_output==4.)return idValue;
 return 1.-smoothstep(gen_edge,gen_edge+gen_smooth,best.y-best.x);`;
 const burst=`
 float phase=(atan(p.y,p.x)+gen_spin*t)*gen_rays/(2.*PI);
 float index=mod(floor(phase+.5),gen_rays);
 float len=gen_length*(1.-gen_lengthVar*hash(vec2(index,1.),gen_randomSeed));
 float spread=gen_rayWidth*(1.-gen_widthVar*hash(vec2(index,2.),gen_randomSeed));
 float shift=gen_angleVar*(hash(vec2(index,3.),gen_randomSeed)-.5);
 float r=length(p);
 float beam=1.-smoothstep(0.,max(.001,spread*.5),abs(fract(phase+.5)-.5-shift));
 beam*=1.-smoothstep(.7*len,len,r);
 beam*=smoothstep(gen_center,gen_center+.02,r);
 value=mix(value,beam,gen_rayMix);`;
 function modifier(name){
  const id=EmberModel.materials.findIndex(item=>item[0]===name);
  const family=G.familyOf(id);
  const raw='field'+name;
  const call=raw+'(p,length(p),atan(p.y,p.x),t)';
  let before='',after='';
  if(family==='Ring'){
   before=`
    float theta=atan(p.y,p.x);
    float phase=theta*gen_cycles+t*gen_waveSpeed;
    float d=length(p);
    if(gen_wave>0.){
     float wave=sin(phase);
     if(gen_wave==2.)wave=sign(wave);
     if(gen_wave==3.)wave=2.*noise(ray(theta)*gen_cycles+t*gen_waveSpeed,gen_randomSeed)-1.;
     if(gen_wave==4.)wave=2.*asin(wave)/PI;
     d-=wave*gen_amplitude;
    }
    float radius=P[0]*${['EnergyRing','AuraRing'].includes(name)?'2.':'1.'};
    float glow=0.;
    if(gen_count>1.){
     float slot=clamp(floor((d-radius)/gen_spacing+.5),0.,gen_count-1.);
     d-=slot*gen_spacing;
     attenuation=slot<.5?1.:pow(gen_decay,slot);
    }
    if(gen_wave>0.||gen_count>1.)p=ray(theta)*max(.00001,d);
    glow=(d<radius?gen_inner:gen_outer)*sdfGlow(abs(d-radius),12.);`;
   after='value=(value+glow)*attenuation;';
  }
  if(family==='Noise'){
   before='p=p*vec2(gen_scaleX,gen_scaleY)+vec2(.17,.33)*gen_randomSeed; if(gen_algorithm>0.||gen_fractal>0.){'+noiseField+'}';
  }
  if(family==='Voronoi'){
   before='if(gen_output>0.){float scale='+(name==='Cell'?'P[1]':'P[0]')+';'+voronoi+'}';
  }
  if(family==='Radial Burst')after='if(gen_rayMix>0.){'+burst+'}';
  if(family==='Grid')after=`
   if(gen_duty<1.){
    vec2 cells=(p+1.)*.5*P[0];
    vec2 dist=abs(fract(cells)-.5);
    float along=dist.x<dist.y?cells.y:cells.x;
    value*=1.-step(gen_duty,fract(along*gen_dash));
   }`;
  if(family==='Dots')before=`
   if(gen_density<1.||gen_sizeVar>0.){
    vec2 grid=vec2(P[0],${name==='DotMatrix'?'P[2]':'P[0]'});
    vec2 cell=.5*(p+1.)*grid;
    if(hash(floor(cell),gen_randomSeed)>=gen_density)return 0.;
    vec2 part=(fract(cell)-.5)/max(.01,1.-gen_sizeVar*hash(floor(cell),gen_randomSeed+1.));
    if(max(abs(part.x),abs(part.y))>.5)return 0.;
    p=2.*(floor(cell)+.5+part)/grid-1.;
   }`;
  if(family==='Checker')after='value=mix(value,value*fract(.5*(p.y+1.)*P[1]),gen_blend);';
  return 'float generate'+name+'(vec2 p,float t){float attenuation=1.;'+before+'float value='+call+';'+after+'return value;}';
 }
 globalThis.EmberGeneratorShader={common,upload,modifier};
})();
