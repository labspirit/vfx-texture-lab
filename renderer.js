/* Render each layer to an image, transform/composite those images, then apply post effects. */
(() => {
'use strict';
const vertex = `attribute vec2 a; varying vec2 uv; void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
const source = `precision highp float;
uniform sampler2D profileMap,lengthMap;
vec2 lengthAt(float u){return texture2D(lengthMap,vec2((clamp(u,0.,1.)*255.+.5)/256.,.5)).rg;}
uniform float useProfile;
uniform float waveWrap;
float profileAt(float x){if(useProfile<.5)return x;return texture2D(profileMap,vec2((clamp(x,0.,1.)*255.+.5)/256.,.5)).r;}
varying vec2 uv;
uniform vec4 layers[8],params[8],transforms[8],motion[8];
uniform vec2 wrapAxes;
uniform float seeds[8],time,loop,activeLayer;
const float PI=3.14159265359;
float hash(vec2 p,float seed){return fract(sin(dot(p,vec2(127.1,311.7))+seed*7.13)*43758.5453);}
float noise(vec2 p,float seed){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i,seed),hash(i+vec2(1,0),seed),f.x),mix(hash(i+vec2(0,1),seed),hash(i+vec2(1,1),seed),f.x),f.y);}
float fbm(vec2 p,float seed){float v=0.,a=.55;for(int i=0;i<4;i++){v+=noise(p,seed)*a;p=p*2.03+3.7;a*=.49;}return v;}
float ring(float r,float radius,float width){return exp(-pow((r-radius)/width,2.));}
float disk(vec2 p,float radius){return 1.-smoothstep(radius-.015,radius+.015,length(p));}
float line(float x,float width){return 1.-smoothstep(width*.5,width,min(x,1.-x));}
float cells(vec2 q){vec2 g=floor(q),f=fract(q);float d1=10.,d2=10.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 b=vec2(float(x),float(y));vec2 o=vec2(hash(g+b,3.),hash(g+b,7.));float d=length(b+o-f);if(d<d1){d2=d1;d1=d;}else d2=min(d2,d);}return d2-d1;}
${EmberGeneratorShader.common}
float field(float type,float radius,vec2 p,float scale,float warp,float seed,vec4 m){
 float t=time*2.*PI,r=length(p),a=atan(p.y,p.x);vec2 orbit=loop>.5?vec2(cos(t),sin(t)):vec2(time*.8,time*1.3);
 vec2 np=p*scale;
 float n=fbm(np+orbit*.55,seed),fine=fbm(np*3.1-orbit*.8,seed+13.);
 float rr=r+(n-.45)*warp*.3,v=0.;vec2 q=p*scale*2.+orbit*.2,g=floor(q),f=fract(q);
 if(type<.5){float d=abs(rr-radius);v=exp(-d*d/.0007)*(.4+fine*.9)+exp(-d*d/.006)*.14;}
 else if(type<1.5)v=n*.5+fine*.6;
 else if(type<2.5){
  if(scale<0.){
   float edge=max(.002,radius*warp*.47);
   v=pow(1.-smoothstep(radius-1.4*edge,radius+.6*edge,r),-scale);
  }else v=exp(-r*r/(radius*radius*.3))*.65;
 }
 else if(type<3.5){float rays=pow(max(0.,cos(a*41.+sin(a*7.)*2.+t)),18.);v=rays*exp(-pow((r-radius)/.22,2.));}
 else if(type<4.5){float h=(p.y+1.)*.5;float width=max(.015,(1.-h)*radius*.7);float x=p.x+(n-.5)*warp*.8;v=(1.-smoothstep(width*.15,width,abs(x)))*(1.-smoothstep(.6,1.,h))*smoothstep(0.,.08,h)*(.15+pow(max(0.,1.-abs(n-.48)*2.),5.)*.6+fine*.35);}
 else if(type<5.5){float x=sin(p.y*7.+t)*.12+(n-.5)*.25;v=exp(-pow((p.x-x)*80.,2.))*(1.-smoothstep(.65,1.,abs(p.y)));}
 else if(type<6.5)v=pow(.5+.5*sin(p.x*40.+n*warp*12.+t),5.);
 else if(type<7.5){float spiral=sin(a*5.+r*22.-t);v=pow(max(0.,spiral),10.)*exp(-r*r*2.);}
 else if(type<8.5)v=pow(max(0.,n*.7+fine*.4-.2),1.2)*exp(-r*r/(radius*radius))*1.2;
 else if(type<9.5){float thick=.025+.07*max(0.,sin(a));float arc=smoothstep(-.4,.1,a)*(1.-smoothstep(2.6,3.1,a));v=exp(-pow((rr-radius)/thick,2.))*arc;}
 else if(type<10.5){float ray=max(exp(-abs(p.x)*50.)*exp(-p.y*p.y*4.),exp(-abs(p.y)*50.)*exp(-p.x*p.x*4.));v=ray+exp(-r*r*80.)*.6;}
 else if(type<11.5){float rings=sin(rr*40.-t*2.);v=pow(max(0.,rings),8.)*exp(-r*r/(radius*radius));}
 ${EmberModel.materials.slice(12,EmberModel.firstWave).map(([name],i)=>`else if(type<${(i+12.5).toFixed(1)})v=${EmberCatalog.fields[name]};`).join('\n')}
 v=clamp(v,0.,1.);return m.w>.5?1.-v:v;
}
void main(){float total=0.;for(int i=7;i>=0;i--){vec4 l=layers[i];if(l.z>.5&&abs(float(i)-activeLayer)<.1){vec4 param=params[i],tr=transforms[i];vec2 p=(uv-.5)*2.-tr.xy*2.;p-=2.*floor(.5*p+.5)*wrapAxes;vec2 pivot=2.*vec2(gen_pivotX,gen_pivotY);p=(p-pivot)/max(tr.zw,vec2(.05));float c=cos(param.w),s=sin(param.w);p=modifyPoint(mat2(c,-s,s,c)*p+pivot,time);total=field(l.x,param.x,p,param.y,param.z,seeds[i],motion[i]);}}
 gl_FragColor=vec4(vec3(profileAt(adjustOutput(total))),1.);
}`;
const post = globalThis.EmberPostShader;
const imported=source.slice(0,source.indexOf('float field('))+`
 uniform sampler2D bitmap;
 uniform float imageMode,negative;
 uniform vec4 place;
 uniform float turn;
 void main(){
  vec2 pivot=vec2(gen_pivotX,gen_pivotY),p=uv-.5-place.xy-pivot;
  float c=cos(turn),s=sin(turn);
  p=modifyPoint(2.*(mat2(c,-s,s,c)*p/place.zw+pivot),time)*.5+.5;
  p=mix(p,fract(p),wrapAxes);
  if(any(lessThan(p,vec2(0.)))||any(greaterThan(p,vec2(1.)))){gl_FragColor=vec4(0.);return;}
  vec4 sampleColor=texture2D(bitmap,vec2(p.x,1.-p.y));
  vec3 rgb=sampleColor.rgb;
  if(imageMode==0.||imageMode==6.){
   if(negative>.5)rgb=1.-rgb;
   rgb=vec3(profileAt(adjustOutput(rgb.r)),profileAt(adjustOutput(rgb.g)),profileAt(adjustOutput(rgb.b)));
   gl_FragColor=imageMode==6.?vec4(rgb,1.):vec4(rgb*sampleColor.a,sampleColor.a);
  }else{
   float k=imageMode==1.?dot(rgb,vec3(.2126,.7152,.0722))*sampleColor.a:
    imageMode==2.?rgb.r:imageMode==3.?rgb.g:imageMode==4.?rgb.b:sampleColor.a;
   k=profileAt(adjustOutput(negative>.5?1.-k:k));
   gl_FragColor=vec4(vec3(k),1.);
  }
 }`;
const composite = `precision highp float;varying vec2 uv;
uniform sampler2D image0,image1,image2,image3,image4,image5,image6,image7;
uniform vec4 layers[8];uniform float polar[8],resolution;
vec4 sampleImage(sampler2D image,float polarEnabled){vec2 p=uv;float mask=1.;if(polarEnabled>.5){vec2 q=(uv-.5)*2.;float r=length(q);if(r>=1.)return vec4(0.);p=vec2(fract(atan(q.y,q.x)/6.28318530718+.5),r);mask=1.-smoothstep(1.-2./resolution,1.,r);}return texture2D(image,p)*mask;}
vec4 blend(vec4 total,vec4 value,vec4 l){
 float o=l.y;
 if(l.x<0.){
  if(l.w<.5)return total*(1.-value.a*o)+value*o;
 }else value.a=max(value.r,max(value.g,value.b));
 if(l.w<.5)return mix(total,value,o);if(l.w<1.5)return total+value*o;if(l.w<2.5)return total*mix(vec4(1.),value,o);if(l.w<3.5)return 1.-(1.-total)*(1.-value*o);return total*mix(vec4(1.),value,o);}
void main(){vec4 v=vec4(0.);
if(layers[7].z>.5)v=blend(v,sampleImage(image7,polar[7]),layers[7]);
if(layers[6].z>.5)v=blend(v,sampleImage(image6,polar[6]),layers[6]);
if(layers[5].z>.5)v=blend(v,sampleImage(image5,polar[5]),layers[5]);
if(layers[4].z>.5)v=blend(v,sampleImage(image4,polar[4]),layers[4]);
if(layers[3].z>.5)v=blend(v,sampleImage(image3,polar[3]),layers[3]);
if(layers[2].z>.5)v=blend(v,sampleImage(image2,polar[2]),layers[2]);
if(layers[1].z>.5)v=blend(v,sampleImage(image1,polar[1]),layers[1]);
if(layers[0].z>.5)v=blend(v,sampleImage(image0,polar[0]),layers[0]);
gl_FragColor=clamp(v,0.,1.);}`;
// Keep the original shader for saved layers that predate material-specific controls.
const kernels={...EmberShapes,...EmberPatterns,...EmberFields};
// Time-independent fields keep their GPU texture across playback frames.
function animated(layer){
 if(!layer.values||EmberModel.hasSection(layer))return true;
 const mods=layer.mods||{};
 if(mods.rate===0)return false;
 const name=EmberModel.materials[layer.type][0];
 return /\bt\b/.test(kernels[name])||!!(mods.flowAmount&&mods.flowSpeed!==0)||!!(mods.warp&&mods.evolution)||
  !!(mods.wave&&mods.waveSpeed!==0)||!!(mods.rayMix&&mods.spin)||
  !!(mods.output||mods.algorithm||mods.fractal);
}
// Only omit the clock from the cache key when every time input is fixed.
// Keep temporal mode and duration in the key even for a frozen layer.
const speedSlot={trail:19,bolt:16,filaments:15,gabor:9,hybrid:7,curl:5,advect:8,pyro:7,refract:18,web:12,liquid:16,sheet:13};
function needsFrame(layer){
 if(layer.image){
  const m=layer.mods||{};
  return m.rate!==0&&!!((m.warp&&m.evolution)||(m.flowAmount&&m.flowSpeed!==0));
 }
 if(!layer.values||!EmberModel.hasSection(layer))return animated(layer);
 const v=layer.values,m=layer.mods||{},kernel=EmberModel.fluid(layer)?.kernel;
 // Strike and growth use the timeline phase independently of drift speed.
 if(kernel==='bolt'&&(v[17]||v[19]))return true;
 if(m.rate===0)return false;
 if((m.flowAmount&&m.flowSpeed!==0)||(m.warp&&m.evolution))return true;
 if(EmberModel.isWave(layer))return v[14]!==0||v[15]!==0;
 return v[EmberModel.isEffect(layer)?17:speedSlot[kernel]]!==0;
}
function fieldProgram(names,sectionShader,fluid,beam=false){
 const helpers=source.slice(0,source.indexOf('float field('));
 const functions=sectionShader?[]:names.map(name=>{
  if(!kernels[name])throw Error('Missing field: '+name);
  const coords=EmberFields[name]?'vec2 q=.5*(p+1.);':'';
  return 'float field'+name+'(vec2 p,float r,float a,float t){'+coords+kernels[name]+'}';
 });
 const dispatch=sectionShader?['value=energyWave(p,seconds);']:names.map((name,i)=>'if(kind=='+i+'.) value=generate'+name+'(p,seconds);');
 return helpers+EmberFieldMath+functions.join('\n')+(sectionShader||names.map(EmberGeneratorShader.modifier).join('\n'))+`
 void main(){
  vec2 local=uv-.5-placement.xy;
  local-=floor(local+.5)*wrapAxes;
  float c=cos(angle),s=sin(angle);
  if(lockedGrid>.5){c=floor(c+.5);s=floor(s+.5);}
  vec2 pivot=vec2(gen_pivotX,gen_pivotY);
  vec2 p=2.*(mat2(c,-s,s,c)*(local-pivot)/placement.zw+pivot);
  ${fluid?.kernel==='bolt'?'vec2 unwarped=p;':''}
  if(lockedGrid>.5){
   p-=2.*floor(.5*p+.5)*periodAxes;
   p=tileWarp(p,seconds);
   p-=2.*floor(.5*p+.5)*periodAxes;
  }else p=modifyPoint(p,seconds);
  ${fluid?.kernel==='bolt'?`
  if(P[0]<4.||P[0]==7.){
   vec2 base=.5*(unwarped+1.);
   vec2 skew=.5*p+.5-base;
   if(lockedGrid>.5){base=mix(base,fract(base),periodAxes);skew-=floor(skew+.5)*periodAxes;}
   float nearest=min(distance(base,vec2(P[21],P[22])),distance(base,vec2(P[23],P[24])));
   p=2.*(base+skew*smoothstep(0.,.13,nearest)) - 1.;
  }`:''}
  ${fluid?.group==='Water'?`
  vec3 bands=energyWave(p,seconds);
  bands=clamp(vec3(adjustOutput(bands.r),adjustOutput(bands.g),adjustOutput(bands.b)),0.,1.);
  if(negative>.5)bands=1.-bands;
  gl_FragColor=vec4(bands,1.);`: `
  float value=0.;
  ${dispatch.join('\n')}
  ${beam?'value*=beamFadeAt(p);':''}
  ${fluid?.kernel==='trail'?'if(trailFilter>.5){gl_FragColor=vec4(trailBands,1.);return;}':''}
  value=clamp(adjustOutput(value),0.,1.);
  ${sectionShader&&(!fluid||fluid.kernel==='filaments'||fluid.width)?'':'value=profileAt(value);'}
  if(negative>.5)value=1.-value;
  gl_FragColor=vec4(vec3(value),1.);`}
 }`;
}
const blends={normal:0,add:1,multiply:2,screen:3,mask:4};
class Renderer {
 constructor(){
  this.canvas=document.createElement('canvas');this.gl=this.canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:true,antialias:false});
  if(!this.gl)throw Error('WebGL을 사용할 수 없습니다. 하드웨어 가속을 지원하는 브라우저로 열어주세요.');
  const gl=this.gl;this.maxSize=Math.min(2048,gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const compile=(type,code)=>{const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  const make=fragment=>{const p=gl.createProgram();gl.attachShader(p,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const locations={};return{p,loc:k=>Object.hasOwn(locations,k)?locations[k]:(locations[k]=gl.getUniformLocation(p,k))};};
  const derivativeSupport=gl.getExtension('OES_standard_derivatives');
  this.programs=new Map();
  this.getField=name=>{
   if(!this.programs.has(name)){
    const fluid=EmberAquatic.byName.get(name);
    if(fluid){
     const prefix=fluid.kernel==='filaments'&&derivativeSupport?'#extension GL_OES_standard_derivatives : enable\n#define FLOW_DERIVATIVES\n':'';
     const program=make(prefix+fieldProgram([],EmberAquatic.shader(fluid.kernel),fluid));
     for(const entry of EmberAquatic.entries)if(entry.kernel===fluid.kernel)this.programs.set(entry.name,{program,index:0});
     return this.programs.get(name);
    }
    const family=EmberEffects.entries.find(e=>e.name===name)?.kernel;
    const modes=family?EmberEffects.families[family]:EmberWave.index(name)>=0?EmberWave.modes:null;
    const names=modes?modes.map(m=>m[0]):Object.keys(kernels);
    const sectionShader=family?EmberEffects.shader(family):modes&&EmberWave.shader;
    const start=Math.floor(names.indexOf(name)/8)*8;
    const batch=names.slice(start,start+8);
    const beam=['Spotlight','Beams'].includes(family);
    const fade=beam?'float beamFadeAt(vec2 p){float a=radians(P[6]);vec2 wf=lengthAt(.5-.5*dot(p,vec2(-sin(a),cos(a))));return wf.y*step(.0001,wf.x);}':'';
    const program=make(fieldProgram(batch,beam?sectionShader+fade:sectionShader,null,beam));
    batch.forEach((key,index)=>this.programs.set(key,{program,index}));
   }
   return this.programs.get(name);
  };
  this.bitmaps=new Map();
  this.imageProgram=()=>this.imported??=make(imported);
  this.tile=make(EmberTileShader);
  this.frames=[this.makeTexture(),this.makeTexture()];
  this.frameSizes=[0,0];
  this.source=make(source);this.composite=make(composite);this.simplePost=make('#define NO_EFFECTS\n'+post);
  let fullPost;
  this.getPost=(state,options)=>{
   if(options.bypass||options.material!==undefined||!Object.values(state.effects).some(fx=>fx.enabled))return this.simplePost;
   return fullPost??=make(post);
  };
  this.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);this.zero=this.makeTexture();gl.bindTexture(gl.TEXTURE_2D,this.zero);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));this.fbo=gl.createFramebuffer();
  // Small library and layer thumbnails must not evict the working textures.
  const bank=()=>({texture:this.makeTexture(),layers:[],keys:[],size:0,composite:null});
  this.profileMaps=new Map();this.lengthMaps=new Map();
  this.main=bank();
  this.thumbs=bank();
  this.stats={layers:0,composites:0,posts:0,curveUploads:0};
 }
 makeTexture(){const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);for(const [k,v]of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t;}
 use(prog){const gl=this.gl;gl.useProgram(prog.p);const a=gl.getAttribLocation(prog.p,'a');gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);}
 // A project can use eight independent profiles plus thumbnail previews.
 // Reuse the least recently bound texture once the cache reaches its limit.
 bindCurve(cache,key,makeBytes){
  const gl=this.gl;
  let texture=cache.get(key);
  if(texture){
   cache.delete(key);
   gl.bindTexture(gl.TEXTURE_2D,texture);
  }else{
   if(cache.size>=16){
    const oldest=cache.keys().next().value;
    texture=cache.get(oldest);
    cache.delete(oldest);
   }else texture=this.makeTexture();
   gl.bindTexture(gl.TEXTURE_2D,texture);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,1,0,gl.RGBA,gl.UNSIGNED_BYTE,makeBytes());
   this.stats.curveUploads++;
  }
  cache.set(key,texture);
 }
 bindProfile(program,layer){
  const gl=this.gl;
  if(program.loc('lengthMap')!==null){
   const curves=['widthCurve','fadeCurve','headCurve','lengthCurve'].map(k=>EmberModel.lengthPoints(layer,k));
   const id=JSON.stringify(curves);
   gl.activeTexture(gl.TEXTURE1);
   this.bindCurve(this.lengthMaps,id,()=>{
    const bytes=new Uint8Array(1024),[width,fade,head,length]=curves.map(p=>EmberWave.curve(p));
    for(let i=0;i<256;i++){bytes[4*i]=width[i];bytes[4*i+1]=fade[i];bytes[4*i+2]=head[i];bytes[4*i+3]=length[i];}
    return bytes;
   });
   gl.uniform1i(program.loc('lengthMap'),1);
  }
  const points=layer.profile??EmberWave.profiles[EmberModel.defaultProfile(layer)];
  const rays=layer.rayProfile??EmberWave.profiles.Sharp;
  const key=JSON.stringify([points,rays]);
  gl.activeTexture(gl.TEXTURE0);
  this.bindCurve(this.profileMaps,key,()=>{
   // Red stores the beam, alpha the filament. Green/blue hold its integrated
   // profile so subpixel shafts can be averaged across each output pixel.
   const data=new Uint8Array(1024),base=EmberWave.curve(points),fine=EmberWave.curve(rays);
   let area=0;
   for(let i=0;i<256;i++){
    if(i)area+=(fine[i-1]+fine[i])*.5;
    const sum=Math.round(area);
    data.set([base[i],sum>>8,sum&255,fine[i]],4*i);
   }
   return data;
  });
  gl.uniform1i(program.loc('profileMap'),0);
  gl.uniform1f(program.loc('useProfile'),layer.profile||EmberModel.hasSection(layer)?1:0);
 }
 drawImageLayer(layer,seconds,axes){
  const gl=this.gl,program=this.imageProgram();
  this.use(program);this.bindProfile(program,layer);
  EmberGeneratorShader.upload(gl,program,layer);
  gl.activeTexture(gl.TEXTURE2);
  let tex=this.bitmaps.get(layer.image);
  if(!tex){
   const asset=VKFXImages.get(layer.image);
   if(!asset)throw Error('이미지를 불러올 수 없습니다. 원본을 라이브러리에 다시 추가하세요.');
   if(this.bitmaps.size>=8){
    const id=this.bitmaps.keys().next().value;
    gl.deleteTexture(this.bitmaps.get(id));this.bitmaps.delete(id);
   }
   tex=this.makeTexture();
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,asset.bitmap);
   this.bitmaps.set(layer.image,tex);
  }else gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.uniform1i(program.loc('bitmap'),2);
  gl.uniform1f(program.loc('imageMode'),['rgba','luma','r','g','b','a','straight'].indexOf(layer.imageChannel));
  gl.uniform1f(program.loc('negative'),Number(layer.invert));
  gl.uniform1f(program.loc('turn'),layer.rotation*Math.PI/180);
  gl.uniform1f(program.loc('time'),seconds*(layer.mods?.rate??1)+(layer.mods?.phase??0));
  gl.uniform2fv(program.loc('wrapAxes'),axes);
  gl.uniform4f(program.loc('place'),layer.offsetX,layer.offsetY,layer.scaleX,layer.scaleY);
  gl.drawArrays(gl.TRIANGLES,0,6);
  gl.activeTexture(gl.TEXTURE0);
 }
 drawField(layer,seconds,wrap,period,loopGrid,locked,size,flowSamples,adaptive,cycle,fastTrail){
  const gl=this.gl;
  const {program,index}=this.getField(EmberModel.materials[layer.type][0]);
  this.use(program);
  this.bindProfile(program,layer);
  gl.uniform1f(program.loc('waveWrap'),locked&&EmberModel.isWave(layer)?period[(layer.values[0]/90)%2]:0);
  gl.uniform2fv(program.loc('wrapAxes'),wrap);
  gl.uniform2fv(program.loc('periodAxes'),period);
  gl.uniform1f(program.loc('lockedGrid'),locked?1:0);
  const swap=Math.abs(Math.sin(layer.rotation*Math.PI/180))>.7071;
  const pixelsX=(swap?this.canvas.height:this.canvas.width)*layer.scaleX;
  const pixelsY=(swap?this.canvas.width:this.canvas.height)*layer.scaleY;
  gl.uniform1f(program.loc('shapePixel'),2/Math.min(pixelsX,pixelsY));
  gl.uniform2f(program.loc('noiseBudget'),adaptive?pixelsX:0,adaptive?pixelsY:0);
  gl.uniform3fv(program.loc('cycleMotion'),cycle||[0,0,0]);
  gl.uniform1f(program.loc('trailFilter'),fastTrail?1:0);
  gl.uniform2f(program.loc('pathSize'),(swap?this.canvas.height:this.canvas.width)*layer.scaleX,(swap?this.canvas.width:this.canvas.height)*layer.scaleY);
  gl.uniform1f(program.loc('pathPhase'),loopGrid?Math.abs(loopGrid[0]):0);
  gl.uniform1f(program.loc('rayPixel'),2/this.canvas.width);
  if(flowSamples){
   gl.uniform1f(program.loc('flowPixel'),1/(size*Math.min(layer.scaleX,layer.scaleY)));
   gl.uniform1f(program.loc('flowSamples'),flowSamples);
  }
  gl.uniform1f(program.loc('sheetPixel'),1/(size*Math.min(layer.scaleX,layer.scaleY)));
  const parameters=new Float32Array(66);
  parameters.set(layer.values);
  EmberGeneratorShader.upload(gl,program,layer);
  gl.uniform1fv(program.loc('P[0]'),parameters);
  gl.uniform1f(program.loc('kind'),index);
  gl.uniform1f(program.loc('smoothNoise'),layer.smoothNoise?1:0);
  gl.uniform2fv(program.loc('loopGrid'),loopGrid||[0,0]);
  gl.uniform1f(program.loc('seconds'),loopGrid?(EmberModel.fluid(layer)?(layer.mods?.phase??0):0):seconds*(layer.mods?.rate??1)+(layer.mods?.phase??0));
  gl.uniform1f(program.loc('angle'),layer.rotation*Math.PI/180);
  gl.uniform1f(program.loc('negative'),Number(layer.invert));
  gl.uniform4f(program.loc('placement'),layer.offsetX,layer.offsetY,layer.scaleX,layer.scaleY);
  gl.drawArrays(gl.TRIANGLES,0,6);
 }
 renderLayer(layer,index,state,time,size,output,flowSamples,adaptive){
  const {width,height}=this.canvas,extent=width*4096+height;
  const gl=this.gl;
  const name=EmberModel.materials[layer.type][0];
  const method=state.tiling?EmberModel.tileMethod(layer):'off';
  const axes=[Number(state.tiling&&state.tileX),Number(state.tiling&&state.tileY)];
  const direct=EmberModel.nativeTile(layer,state);
  const wrap=!direct&&(EmberModel.locked(state)||method==='wrap'&&state.wrapTransform)?axes:[0,0];
  const nativeNoise=method==='periodic'&&['PerlinNoise','FbmNoise'].includes(name);
  const nativeCells=method==='cellular'&&['VoronoiNoise','VoronoiCell','Cell','CellularEdge','Crystal'].includes(name);
  const period=direct?(Math.abs(layer.rotation)===90?axes.slice().reverse():axes):nativeNoise||nativeCells?axes:[0,0];
  const phase=state.temporal?time-Math.floor(time):time;
  const mods=layer.mods||{};
  const moving=animated(layer);
  const fluidLoop=state.temporal&&EmberModel.fluid(layer)&&!(mods.flowAmount&&mods.flowSpeed!==0)&&!(mods.warp&&mods.evolution);
  const periodicTime=fluidLoop||state.temporal&&layer.smoothNoise&&layer.values&&!(mods.flowAmount&&mods.flowSpeed!==0)&&
   !(mods.warp&&mods.evolution)&&!(mods.algorithm>1);
  let loopGrid=null;
  if(fluidLoop){
   const travel=state.duration*(mods.rate??1);
   loopGrid=[phase*Math.sign(travel),Math.max(1e-8,Math.abs(travel)/(2*Math.PI))];
  }else if(periodicTime){
   // Integer lattice periods close exactly. Small rates traverse a smooth arc.
   const travel=state.duration*(mods.rate??1);
   const span=Math.max(2,Math.round(Math.abs(travel)));
   const cycles=Math.abs(travel)<1.5?0:Math.sign(travel)*span;
   const z=cycles===0?travel*(1-Math.cos(2*Math.PI*phase))/Math.PI:
    cycles*phase+(travel-cycles)*Math.sin(2*Math.PI*phase)/(2*Math.PI);
   loopGrid=[z+(mods.phase??0),span];
  }
  // Rotate through whole turns. Detail follows a separate closed path so
  // the field returns with the same position and velocity after one loop.
  const family=EmberModel.isEffect(layer)&&EmberEffects.entries[layer.type-EmberModel.firstEffect].kernel;
  let cycle=null;
  if(state.temporal&&['Ring','Ripple','Spiral','Radial Burst'].includes(family)&&
     !(mods.flowAmount&&mods.flowSpeed!==0)&&!(mods.warp&&mods.evolution)){
   const speed=layer.values[17],start=(mods.phase??0)*speed;
   const turns=state.duration*(mods.rate??1)*speed;
   const angle=phase*2*Math.PI;
   const expanding=family==='Ripple'||family==='Ring'&&name==='Shockwave';
   const whole=Math.sign(turns)*Math.max(expanding?1:0,Math.round(Math.abs(turns)));
   const movement=whole*phase+(turns-whole)*Math.sin(angle)/(2*Math.PI);
   cycle=[1,start+movement,start+turns*(1-Math.cos(angle)+.5*Math.sin(angle))/(2*Math.PI)];
  }
  const fastTrail=EmberModel.fluid(layer)?.kernel==='trail'&&layer.values[52]>0&&
    !mods.warp&&!mods.twist&&!mods.flowAmount;
  const weight=state.temporal&&moving&&!periodicTime&&!cycle?phase*phase*(3-2*phase):0;
  if(layer.image){
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,output,0);
   const clock=state.temporal?(1-Math.cos(phase*2*Math.PI))/Math.PI:phase;
   this.drawImageLayer(layer,clock*state.duration,axes);
   return;
  }
  const resolve=fastTrail||(state.tiling&&!direct)||weight>0;
  for(let pass=0;pass<(weight>0?2:1);pass++){
   let texture=output;
   if(resolve){
    texture=this.frames[pass];
    if(this.frameSizes[pass]!==extent){
     gl.bindTexture(gl.TEXTURE_2D,texture);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
     this.frameSizes[pass]=extent;
    }
   }
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
   if(layer.values)this.drawField(layer,(phase-pass)*state.duration,wrap,period,loopGrid,direct,size,flowSamples,adaptive,cycle,fastTrail);
   else{
    this.use(this.source);
    this.bindProfile(this.source,layer);
    EmberGeneratorShader.upload(gl,this.source,layer);
    gl.uniform1f(this.source.loc('time'),(phase-pass)*(layer.mods?.rate??1)+(layer.mods?.phase??0)/state.duration);
    gl.uniform2fv(this.source.loc('wrapAxes'),wrap);
    gl.uniform1f(this.source.loc('activeLayer'),index);
    gl.drawArrays(gl.TRIANGLES,0,6);
   }
  }
  if(!resolve)return;
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,output,0);
  const program=this.tile;
  this.use(program);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D,weight>0?this.frames[1]:this.zero);
  gl.uniform1i(program.loc('previousFrame'),1);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D,this.frames[0]);
  gl.uniform1i(program.loc('currentFrame'),0);
  const modes={off:0,mirror:1,uv:2,wrap:3,torus:4,periodic:5,cellular:6,blend:7,beam:8};
  const native=layer.values&&(nativeNoise||nativeCells)&&layer.rotation===0&&layer.scaleX===1&&layer.scaleY===1;
  gl.uniform1f(program.loc('method'),direct?0:native?2:modes[method]);
  gl.uniform2fv(program.loc('axes'),axes);
  const beam=method==='beam';
  const horizontal=EmberModel.isEffect(layer)?Math.abs(Math.sin((layer.rotation+layer.values[6])*Math.PI/180))>.7071:name==='LaserBeam';
  gl.uniform2f(program.loc('beamFade'),beam&&!horizontal?1:0,beam&&horizontal?1:0);
  gl.uniform2f(program.loc('pixels'),width,height);
  gl.uniform1f(program.loc('transition'),weight);
  let sx=0,sy=0;
  if(fastTrail){
   const v=layer.values,angle=v[37]*Math.PI/180,rot=layer.rotation*Math.PI/180;
   const dx=Math.cos(angle)*layer.scaleX*(1-2*v[17]),dy=-Math.sin(angle)*layer.scaleY*(1-2*v[18]);
   sx=v[52]*.016*(Math.cos(rot)*dx-Math.sin(rot)*dy);
   sy=v[52]*.016*(Math.sin(rot)*dx+Math.cos(rot)*dy);
   gl.uniform4f(program.loc('trailGrade'),mods.brightness??1,mods.contrast??1,mods.gamma??1,layer.invert?1:0);
  }
  gl.uniform2f(program.loc('trailStep'),sx,sy);
  gl.uniform1f(program.loc('width'),state.tileBlend);
  gl.drawArrays(gl.TRIANGLES,0,6);
 }
 render(target,state,options={}){
  const gl=this.gl,size=options.size||Math.min(state.resolution,512),time=options.time??state.time,channel=options.channel??'rgba';gl.activeTexture(gl.TEXTURE0);
  const [width,height]=options.thumbnail||options.material!==undefined?[size,size]:EmberModel.dimensions(state,size);
  const extent=width*4096+height;
  if(!Number.isInteger(size)||size<16||size>this.maxSize)throw Error('지원하지 않는 출력 크기입니다.');
  if(gl.isContextLost())throw Error('그래픽 연결이 중단되었습니다. 새로고침 후 프리셋을 다시 열어주세요.');
  const bank=options.thumbnail||options.material!==undefined?this.thumbs:this.main;
  if(this.canvas.width!==width||this.canvas.height!==height){
   this.canvas.width=width;
   this.canvas.height=height;
  }
  if(extent!==bank.size){
   gl.bindTexture(gl.TEXTURE_2D,bank.texture);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,bank.texture,0);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('출력 버퍼를 만들지 못했습니다. 해상도를 낮춰주세요.');
   bank.size=extent;
   bank.composite=null;
  }
  gl.viewport(0,0,width,height);gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);
  const sourceLayers=options.material===undefined?state.layers:[EmberModel.procedural(options.material)];
  const layers=sourceLayers.map(l=>EmberModel.tileLayer(l,state));
  // For a single RGBA source read its unassociated color directly, including
  // data underneath A=0. Composites and filters still use premultiplied color.
  const channelId={rgba:0,alpha:1,rgb:2,straight:3,r:4,g:5,b:6}[channel]??0;
  if(channelId>=3&&!state.gradient&&this.getPost(state,options)===this.simplePost){
   const visible=layers.filter(l=>l.visible),l=visible[0];
   if(visible.length===1&&l.imageChannel==='rgba'&&l.opacity===1&&['normal','add','screen'].includes(l.blend))
    layers[layers.indexOf(l)]={...l,imageChannel:'straight'};
  }
  const locked=EmberModel.locked(state)&&options.material===undefined;
  const direct=locked&&layers.every(l=>!l.visible||EmberModel.nativeTile(l,state));
  const a=[],p=[],tr=[],m=[],seeds=[];for(let i=0;i<8;i++){const l=layers[i];a.push(...(l?[l.imageChannel==='rgba'||l.imageChannel==='straight'?-1:l.type,l.opacity,l.visible?1:0,blends[l.blend]]:[0,0,0,0]));const disk=l?.type===2&&l.softness!==undefined;
  p.push(...(l?[l.radius,disk?-l.power:l.noise,disk?l.softness:l.distort,l.rotation*Math.PI/180]:[.6,4,.3,0]));tr.push(...(l?[l.offsetX,l.offsetY,l.scaleX,l.scaleY]:[0,0,1,1]));m.push(...(l?[0,0,l.polar?1:0,l.invert?1:0]:[0,0,0,0]));seeds.push(l?.seed??42);}
  if(layers.some(l=>l.visible&&!l.values&&!l.image)){
   this.use(this.source);
   for(const [key,value]of [['layers',a],['params',p],['transforms',tr],['motion',m]])gl.uniform4fv(this.source.loc(key+'[0]'),new Float32Array(value));gl.uniform1fv(this.source.loc('seeds[0]'),new Float32Array(seeds));gl.uniform1f(this.source.loc('time'),time);gl.uniform1f(this.source.loc('loop'),state.loop?1:0);
  }
  const composition=[];
  for(let i=0;i<layers.length;i++){
   const l=layers[i];
   if(!l.visible)continue;
   const {name,opacity,blend,polar,visible,scrollX,scrollY,...field}=l;
   const flowSamples=EmberModel.fluid(l)?.kernel==='filaments'?(options.finalQuality||size>=512?12:size<=64?4:7):0;
   const adaptive=!options.finalQuality&&size<state.resolution&&
    ['PerlinNoise','FbmNoise','SimplexNoise','Smoke'].includes(EmberModel.materials[l.type][0]);
   const key=JSON.stringify([extent,flowSamples,adaptive,field,state.tiling&&[state.tileLock,state.tileX,state.tileY,state.tileBlend,state.wrapTransform],
    needsFrame(l)?[time,state.temporal,state.duration,state.loop]:[null,state.temporal,state.duration,state.loop]]);
   composition.push([i,key,opacity,blend,polar]);
   if(bank.keys[i]===key)continue;
   const slot=bank.layers[i]??={texture:this.makeTexture(),size:0};
   bank.keys[i]=null;
   if(slot.size!==extent){
    gl.bindTexture(gl.TEXTURE_2D,slot.texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    slot.size=extent;
   }
   this.renderLayer(l,i,state,time,size,slot.texture,flowSamples,adaptive);
   bank.keys[i]=key;
   this.stats.layers++;
  }
  while(bank.layers.length>layers.length){
   const removed=bank.layers.pop();
   if(removed)gl.deleteTexture(removed.texture);
  }
  bank.keys.length=layers.length;
  const compositeKey=JSON.stringify(composition);
  if(bank.composite!==compositeKey){
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,bank.texture,0);this.use(this.composite);gl.uniform4fv(this.composite.loc('layers[0]'),new Float32Array(a));gl.uniform1fv(this.composite.loc('polar[0]'),new Float32Array(Array.from({length:8},(_,i)=>layers[i]?.polar?1:0)));gl.uniform1f(this.composite.loc('resolution'),size);for(let i=0;i<8;i++){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,layers[i]?.visible?bank.layers[i].texture:this.zero);gl.uniform1i(this.composite.loc('image'+i),i);}gl.drawArrays(gl.TRIANGLES,0,6);
   bank.composite=compositeKey;
   this.stats.composites++;
  }
  const postKey=JSON.stringify([locked,direct,extent,compositeKey,state.gradient,state.stops,state.effects,state.directionalAngle,
   state.tiling,state.tileX,state.tileY,state.repeatX,state.repeatY,state.edgeFade,state.tileBlend,
   channel,!!options.opaque,!!options.bypass,options.material!==undefined]);
  if(this.lastTarget===target&&this.lastPost===postKey&&target.width===width&&target.height===height){
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   return;
  }
  this.stats.posts++;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);const output=this.getPost(state,options);this.use(output);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,bank.texture);gl.uniform1i(output.loc('src'),0);
  gl.uniform1f(output.loc('imageAlpha'),layers.some(l=>l.visible&&(l.imageChannel==='rgba'||l.imageChannel==='straight'))?1:0);
  const pot=(width&(width-1))===0&&(height&(height-1))===0;
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,locked&&pot&&state.tileX?gl.REPEAT:gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,locked&&pot&&state.tileY?gl.REPEAT:gl.CLAMP_TO_EDGE);
  const distortPost=!options.bypass&&['swirl','kaleido','pixel','scan','mirror'].some(k=>state.effects[k]?.enabled);
  gl.uniform1f(output.loc('tileLock'),locked?(direct&&!distortPost?2:1):0);
  const stops=[];for(let i=0;i<8;i++){const s=state.stops[Math.min(i,state.stops.length-1)];stops.push(...[1,3,5].map(j=>parseInt(s.color.slice(j,j+2),16)/255),s.position);}gl.uniform4fv(output.loc('stops[0]'),new Float32Array(stops));gl.uniform1f(output.loc('stopCount'),state.stops.length);
  gl.uniform2f(output.loc('resolution'),width,height);
  gl.uniform2f(output.loc('tileAxes'),Number(state.tileX),Number(state.tileY));
  gl.uniform2f(output.loc('repetitions'),state.repeatX,state.repeatY);
  gl.uniform1f(output.loc('edgeFade'),state.edgeFade);
  const ev=k=>state.effects[k]?.enabled?state.effects[k].value:0;gl.uniform4f(output.loc('fx1'),ev('pixel'),ev('rgb'),ev('vignette'),0);gl.uniform4f(output.loc('fx2'),ev('scan'),ev('kaleido'),ev('mirror'),0);gl.uniform4f(output.loc('fx3'),ev('swirl'),ev('edge'),ev('toon'),0);gl.uniform2f(output.loc('directional'),ev('directional'),(state.directionalAngle||0)*Math.PI/180);
  for(const [key,value]of Object.entries({blur:ev('blur'),bloom:ev('bloom'),sharp:ev('sharp'),mask:ev('mask'),gradient:state.gradient?1:0,channel:channelId,bypass:options.bypass||options.material!==undefined?1:0,opaque:options.opaque?1:0,seamless:state.tiling&&options.material===undefined?1:0,blendWidth:state.tileBlend??.2}))gl.uniform1f(output.loc(key),value);
  gl.drawArrays(gl.TRIANGLES,0,6);if(target.width!==width||target.height!==height){target.width=width;target.height=height;}const ctx=target.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('이미지 캔버스를 만들지 못했습니다.');ctx.clearRect(0,0,width,height);ctx.drawImage(this.canvas,0,0);
  this.lastTarget=target;
  this.lastPost=postKey;
 }
}
globalThis.EmberRenderer=Renderer;
})();
