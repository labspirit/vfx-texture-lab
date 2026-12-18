(() => {
'use strict';
const materials=[['Ring','링','shape'],['FbmNoise','노이즈','natural'],['Circle','글로우','shape'],['RayBurst','방사광','shape'],['Fire','불꽃','natural'],['Lightning','번개','natural'],['Stripe','줄무늬','shape'],['Spiral','나선','shape'],['Smoke','연기','natural'],['Slash','베기','shape'],['Star','별빛','shape'],['Ripple','파문','shape']];
const categories=EmberCatalog.groups.map(([id,label])=>[id,label]);
const originalOrder=[];for(const [category,,names]of EmberCatalog.groups)for(const name of names.split(' ')){let index=materials.findIndex(m=>m[0]===name);if(index<0){index=materials.length;materials.push([name,name,category]);}else materials[index][2]=category;originalOrder.push(index);}for(const name of ['Stripe','Slash'])originalOrder.push(materials.findIndex(m=>m[0]===name));
// Old IDs remain readable in layer and project files.
const retired=new Set(['Electric','Lightning','Energy','MetaBalls','Plasma','PlasmaV2','WaterTurbulence','Caustics','BevelSquare','Matrix','Slash','Bokeh','Shimmer','Speckle','SparkBurst','Crack','GodRay','LaserBeam','Grain','Fire','Flame']);
const firstWave=materials.length;
categories.push(['waves','에너지 파형']);
const waveIds=EmberWave.modes.map(([name,label])=>materials.push([name,label,'waves'])-1);
const firstEffect=materials.length;
const effectIds=EmberEffects.entries.map(({name,label,family})=>materials.push([name,label,family==='Electric'?'other':family==='Fire'?'natural':'radial'])-1);
for(const entry of EmberEffects.entries)if(['Fire','Electric'].includes(entry.family))retired.add(entry.name);
const firstFluid=materials.length;
const fluidIds=EmberAquatic.entries.map(({name,label,group})=>materials.push([name,label,group==="Noise"?"noise":"natural"])-1);
const imageType=materials.push(['Image','이미지','image'])-1;
const fluid=l=>EmberAquatic.entries[l.type-firstFluid];
const materialOrder=[...fluidIds,...waveIds,...effectIds,...originalOrder].filter(i=>!retired.has(materials[i][0]));
const isWave=l=>l.type>=firstWave&&l.type<firstEffect;
const isEffect=l=>l.type>=firstEffect&&l.type<firstFluid;
const hasSection=l=>l.type>=firstWave&&l.type!==imageType;
function lengthCurves(l){
 return !!fluid(l)?.width||isWave(l)||isEffect(l)&&EmberEffects.entries[l.type-firstEffect].family==='Beams';
}
function lengthPoints(l,key){
 const name=fluid(l)?.[key.replace('Curve','')]??(key==='headCurve'?'Straight':'Flat');
 return l[key]??EmberPaths.curves[name];
}
function defaultProfile(l){
 if(fluid(l))return fluid(l).profile;
 if(isEffect(l))return EmberEffects.entries[l.type-firstEffect].profile;
 return isWave(l)?['Asymmetric','Sharp','Gaussian','Plateau','Gaussian','Sharp','Sharp','Plateau'][l.type-firstWave]:'Linear';
}
const effects=[['blur','블러',0,8,.1,2],['directional','디렉셔널 블러',0,64,1,16],['bloom','Bloom',0,2,.05,.6],['sharp','샤프니스',0,2,.05,.65],['pixel','픽셀화',1,24,1,6],['rgb','색수차',0,12,.5,3],['vignette','비네트',0,1,.05,.6],['scan','스캔라인',0,1,.05,.4],['kaleido','만화경',2,12,1,6],['mirror','미러 타일',0,1,1,1],['swirl','스월',-3,3,.1,.6],['edge','에지 검출',0,2,.1,1],['toon','Toon 계조',2,8,1,4],['mask','비네트 마스크',0,1,1,1]];
const palettes={Lava:['#200000','#ff3100','#ffee77'],Nature:['#021f0a','#379227','#e7ffab'],Sunset:['#421060','#e54632','#ffd762'],Rainbow:['#f00eff','#2558ff','#00ffca','#fff512','#ff2010'],Water:['#07102d','#2271da','#d2ffff'],Fire:['#290400','#fb5a13','#fff5b1'],Plasma:['#16052e','#9c3bfb','#ffe0ff'],'B/W':['#000000','#969696','#ffffff'],Toxic:['#061e10','#5dbb29','#f4ffb4'],Gold:['#241100','#c98818','#fff8c7'],Ice:['#04132b','#398dca','#f3ffff'],Neon:['#14072d','#c523dd','#e5ffff']};
const bounds={opacity:[0,1],radius:[.15,.85],noise:[1,12],distort:[0,1],rotation:[-180,180],offsetX:[-.5,.5],offsetY:[-.5,.5],scaleX:[.1,3],scaleY:[.1,3],scrollX:[-1,1],scrollY:[-1,1],seed:[0,99999]};
const clone=v=>JSON.parse(JSON.stringify(v));
const tileMethods={
 auto:'Auto',periodic:'Periodic Noise',torus:'4D Torus',uv:'UV Repeat',wrap:'Wrap Around',
 cellular:'Periodic Cellular',mirror:'Mirror',blend:'Offset Blend',beam:'Axis + Fade'
};
function tileMethod(layer){
 if(layer.type===imageType)return 'uv';
 if(layer.tileMethod && layer.tileMethod!=='auto')return layer.tileMethod;
 const [name,,category]=materials[layer.type];
 if(fluid(layer))return 'periodic';
 if(isWave(layer))return 'uv';
 if(isEffect(layer))return ['Electric','Beams'].includes(EmberEffects.entries[layer.type-firstEffect].family)?'beam':'blend';
 if(['Lightning','LaserBeam'].includes(name))return 'beam';
 if(['VoronoiCell','VoronoiNoise','VoronoiFluid','Cell','CellularEdge','Crystal'].includes(name))return 'cellular';
 if(['Smoke','Cloud','Lava','WaterTurbulence','ToxicCloud','CosmicPortal','DistortionWave'].includes(name)||category==='natural')return 'torus';
 if(['Checker','GradientChecker','RoundChecker','DiamondChecker','Stripe','HexGridRadial'].includes(name)||category==='pattern')return 'uv';
 if(category==='radial'||category==='shape'||['SparkBurst','Slash'].includes(name))return 'wrap';
 if(category==='noise'||category==='digital')return 'periodic';
 return 'blend';
}
const periodicFields=new Set((
 'PerlinNoise FbmNoise SimplexNoise Wrinkle AbsNoise Smoke FlowLines FractalCamo Lava Cloud ToxicCloud StripeNoise DistortionWave CyberBlock GlitchBlock Halftone Grain '+
 'VoronoiNoise VoronoiCell Cell CellularEdge Crystal VoronoiFluid '+
 'Checker RoundChecker GradientChecker DiamondChecker SquareGrid CrossGrid SquareGridDash TriGrid '+
 'Dots SquareGridPolka DotMatrix RandomTiles PyramidPattern Bricks Fabric Weave Scanline Zigzag Crosshatch PixelNoise'
).split(' '));
function nativeTile(l,state){
 if(!locked(state)||!l.values||l.polar)return false;
 const name=materials[l.type][0];
 if(fluid(l))return ["auto","periodic","uv"].includes(l.tileMethod);
 if(isWave(l))return ['auto','uv'].includes(l.tileMethod);
 return periodicFields.has(name)&&(['auto','uv'].includes(l.tileMethod)||['periodic','cellular'].includes(l.tileMethod)&&l.tileMethod===tileMethod({...l,tileMethod:'auto'}));
}
// Derive constraints without overwriting free transforms in saved projects.
function locked(state){return state.tiling&&state.tileLock!==false;}
function tileLayer(l,state){
 if(!locked(state))return l;
 const rotation=90*Math.round(l.rotation/90);
 const swap=Math.abs(rotation)===90;
 const axes=swap?[state.tileY,state.tileX]:[state.tileX,state.tileY];
 const snap=v=>1/Math.max(1,Math.round(1/v));
 const out={...l,rotation,scaleX:axes[0]?snap(l.scaleX):l.scaleX,scaleY:axes[1]?snap(l.scaleY):l.scaleY};
 if(!l.values)return out;
 const name=materials[l.type][0],p=out.values=l.values.slice();
 if(isWave(l))p[0]=90*Math.round(p[0]/90);
 const even=i=>p[i]=Math.max(2,2*Math.round(p[i]/2));
 if(name.endsWith('Checker')){
  if(axes[0])even(0);
  if(axes[1])even(1);
 }
 if(name==='Weave'||name==='TriGrid')even(0);
 if(name==='Bricks'&&axes[1])even(1);
 if(name==='DistortionWave'||name==='Scanline'&&axes[1])p[0]=2*Math.PI*Math.max(1,Math.round(p[0]/(2*Math.PI)));
 if(name==='Zigzag')p[1]=90*Math.round(p[1]/90);
 if(name==='FlowLines'||name==='VoronoiFluid')p[0]=Math.round(p[0]);
 return out;
}
const tileDefaults={tileLock:true,temporal:false,tileX:true,tileY:true,repeatX:1,repeatY:1,linkRepeat:true,wrapTransform:true,edgeFade:0};
function layer(type=0){return{tileMethod:'auto',name:materials[type][0],type,opacity:1,radius:.62,noise:4,distort:.3,rotation:0,offsetX:0,offsetY:0,scaleX:1,scaleY:1,scrollX:0,scrollY:0,seed:42,polar:false,invert:false,visible:true,blend:'add'};}
function stops(colors){return colors.map((color,i)=>({position:i/(colors.length-1),color}));}
function dimensions(state,size=state.resolution){
 return state.dimensions?state.dimensions.map(n=>Math.max(2,Math.round(n*size/state.resolution))):[size,size];
}
function defaults(){return{selected:0,layers:[layer(0),{...layer(1),opacity:.58,blend:'multiply'},{...layer(2),opacity:.3,radius:.7}],stops:stops(palettes.Water),gradient:true,effects:Object.fromEntries(effects.map(([key,,min,max,step,value])=>[key,{enabled:key==='bloom',value}])),resolution:512,time:.15,speed:1,duration:2,fps:16,loop:true,...tileDefaults,tiling:false,tileBlend:.2,directionalAngle:0};}
function supportsNoise(type){
 return ['PerlinNoise','FbmNoise','Smoke','Cloud'].includes(materials[type][0]);
}
function procedural(type){
 const spec=EmberParameters[materials[type][0]];
 if(!spec)return layer(type);
 return {...layer(type),...(supportsNoise(type)?{smoothNoise:true}:{}),blend:'normal',values:spec.map(row=>row[4])};
}
function newScene(){
 const scene=defaults();
 scene.layers=[{...procedural(2),name:'Layer 1'}];
 scene.gradient=false;
 scene.stops=stops(['#000000','#ffffff']);
 scene.effects.bloom.enabled=false;
 scene.time=0;
 return scene;
}
function sample(key){const s=defaults();if(key==='fire'){s.layers=[{...layer(4),distort:.55}, {...layer(2),opacity:.2,radius:.4,offsetY:-.3}];s.stops=stops(palettes.Fire);}if(key==='electric'){s.layers=[procedural(materials.findIndex(m=>m[0]==='Lightning Bolt'))];s.resolution=1024;s.dimensions=[1024,256];s.stops=stops(palettes.Ice);s.effects.bloom.value=1.1;}if(key==='slash'){s.layers=[layer(9),{...layer(3),opacity:.1}];s.stops=stops(palettes.Gold);}if(key==='smoke'){s.layers=[{...layer(8),radius:.8,opacity:.8}];s.stops=stops(palettes['B/W']);s.effects.bloom.enabled=false;}return s;}
function validate(input){
 if(!input||typeof input!=='object'||!Array.isArray(input.layers)||input.layers.length<1||input.layers.length>8)throw Error('레이어는 1~8개여야 합니다.');
 const out=defaults();
 const num=(v,min,max,label,integer=false)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max||(integer&&!Number.isInteger(v)))throw Error('유효하지 않은 설정: '+label);return v;};
 const bool=(v,label)=>{if(typeof v!=='boolean')throw Error('유효하지 않은 설정: '+label);return v;};
 out.layers=input.layers.map((l,i)=>{if(!l||typeof l!=='object')throw Error('레이어 설정이 올바르지 않습니다.');const type=num(l.type,0,materials.length-1,'소재',true),v=layer(type);if(typeof l.name!=='string'||l.name.length>32)throw Error('레이어 이름이 너무 깁니다.');v.name=l.name;
 const method=l.tileMethod??(input.tiling===true&&input.tileX===undefined?'blend':'auto');
 if(typeof method!=='string'||!Object.hasOwn(tileMethods,method))throw Error('알 수 없는 타일링 방식입니다.');
 v.tileMethod=method;
 if(type===imageType){
  if(!/^[a-f0-9]{64}$/.test(l.image)||!['rgba','luma','r','g','b','a'].includes(l.imageChannel)||l.values!==undefined)throw Error('이미지 레이어 설정 오류');
  v.image=l.image;v.imageChannel=l.imageChannel;
 }
 if(fluid(l)?.kernel==='trail')for(const k of ['headCurve','lengthCurve'])if(l[k]!==undefined)v[k]=EmberWave.validate(l[k]);
 if(lengthCurves(l))for(const k of ['widthCurve','fadeCurve'])if(l[k]!==undefined)v[k]=EmberWave.validate(l[k]);
 if(l.profile!==undefined)v.profile=EmberWave.validate(l.profile);
 if(hasSection(l)&&!l.values)throw Error('파형 설정이 없습니다.');
 if(l.values!==undefined){
  const spec=EmberParameters[materials[type][0]];
  if(type===firstWave&&Array.isArray(l.values)&&l.values.length===16)l={...l,values:[...l.values,0,0]};
  // Earlier Trail saves predate the shape, strand, surface or Slash controls.
  const kernel=fluid({type})?.kernel;
  const slash=kernel==='trail'&&spec.length===66;
  const legacyTrail=kernel==='trail'&&[20,24,32].includes(l.values?.length);
  if(Array.isArray(l.values)&&(legacyTrail||(slash&&l.values.length===62)||(kernel==='bolt'&&l.values.length===21))){
   const values=[...l.values,...spec.slice(l.values.length).map(r=>r[4])];
   if(kernel==='trail'&&l.values.length<32)values.splice(24,3,1,0,0);
   if(slash)values[65]=1;
   l={...l,values};
  }
  if(spec?.length===27){
   if(l.rayProfile!==undefined)v.rayProfile=EmberWave.validate(l.rayProfile);
   if(Array.isArray(l.values)&&[18,23].includes(l.values.length)){
    const old=l.values.length===18?[...l.values,0,...spec.slice(19,23).map(row=>row[4])]:l.values;
    l={...l,values:[...old,0,...spec.slice(24).map(row=>row[4])]};
   }
  }
  if(!spec||!Array.isArray(l.values)||l.values.length!==spec.length)throw Error('소재 파라미터 개수가 잘못되었습니다.');
  if(hasSection(l))for(const [i,row] of spec.entries())if(row[3]===1&&!Number.isInteger(l.values[i]))throw Error('파형 정수 설정 오류');
  v.values=spec.map(([label,min,max],index)=>num(l.values[index],min,max,label));
 }
 if(l.smoothNoise!==undefined&&supportsNoise(type))v.smoothNoise=bool(l.smoothNoise,'고급 노이즈');
 if(l.softness!==undefined){
  v.softness=num(l.softness,0,1,'부드러움');
  v.power=num(l.power,.1,10,'감쇠');
 }
 for(const [key,[min,max]]of Object.entries(bounds))v[key]=num(l[key],min,max,key,key==='seed');for(const key of ['polar','invert','visible'])v[key]=bool(l[key],key);if(!['normal','add','multiply','screen','mask'].includes(l.blend))throw Error('알 수 없는 합성 모드입니다.');v.blend=l.blend;
 if(l.mods!==undefined)v.mods=EmberGenerators.validate(l.mods,v);
 return v;});
 if(input.game!==undefined)out.game=EmberVFX.validate(input.game,out.layers.length);
 out.selected=num(input.selected,0,out.layers.length-1,'선택 레이어',true);out.resolution=num(input.resolution,64,2048,'해상도',true);if(input.dimensions!==undefined){
  if(!Array.isArray(input.dimensions)||input.dimensions.length!==2||Math.max(...input.dimensions)!==out.resolution)throw Error('잘못된 출력 비율');
  out.dimensions=input.dimensions.map(v=>num(v,16,2048,'출력 크기',true));
 }else if(![64,128,256,512,1024,2048].includes(out.resolution))throw Error('지원하지 않는 해상도입니다.');
 for(const [key,min,max]of [['time',0,1],['speed',.1,3],['duration',.5,8]])out[key]=num(input[key],min,max,key);out.fps=num(input.fps,8,30,'FPS',true);if(![8,16,24,30].includes(out.fps))throw Error('지원하지 않는 FPS입니다.');out.loop=bool(input.loop,'루프');out.gradient=bool(input.gradient,'그라데이션');out.tiling=input.tiling===undefined?false:bool(input.tiling,'심리스 타일링');out.tileBlend=input.tileBlend===undefined?.2:num(input.tileBlend,.05,.5,'타일 경계 블렌드');
 for(const [key,value] of Object.entries(tileDefaults)){
  if(input[key]===undefined)continue;
  if(typeof value==='boolean')out[key]=bool(input[key],key);
  else out[key]=key==='edgeFade'?num(input[key],0,.5,key):num(input[key],1,12,key,true);
 }
 if(!out.tileX&&!out.tileY)throw Error('타일링 축을 선택하세요.');
 if(out.linkRepeat)out.repeatY=out.repeatX;
 if(!Array.isArray(input.stops)||input.stops.length<2||input.stops.length>8)throw Error('색 정지점은 2~8개여야 합니다.');out.stops=input.stops.map(s=>{if(!s||typeof s.color!=='string'||!/^#[0-9a-f]{6}$/i.test(s.color))throw Error('색상이 올바르지 않습니다.');return{position:num(s.position,0,1,'색 위치'),color:s.color};}).sort((a,b)=>a.position-b.position);
 out.directionalAngle=input.directionalAngle===undefined?0:num(input.directionalAngle,-180,180,'디렉셔널 블러 방향');
 for(const [key,,min,max]of effects){if(key==='directional'&&!input.effects?.[key])continue;if(!input.effects?.[key])throw Error('후처리 설정이 누락되었습니다.');out.effects[key]={enabled:bool(input.effects[key].enabled,key),value:num(input.effects[key].value,min,max,key)};}
 return out;
}
function parse(data){
 if(data?.format==='ember-texture-studio'&&data.version===2)return validate(data.state);
 if(data?.format==='ember-texture'&&data.version===1&&data.state){const old=data.state,s=defaults(),map=[4,1,0,3,9,2];if(!Number.isInteger(old.type)||map[old.type]===undefined)throw Error('이전 프리셋의 소재가 올바르지 않습니다.');s.layers=[layer(map[old.type])];const l=s.layers[0];for(const [to,from]of [['noise','scale'],['distort','distortion'],['seed','seed']])if(typeof old[from]==='number')l[to]=old[from];l.scaleX=Math.max(.1,Math.min(3,(old.width||.55)/.55));s.stops=stops(palettes[['Fire','Ice','Plasma','Toxic','B/W'][old.palette]||'Fire']);s.resolution=data.resolution||512;s.time=data.phase||0;return validate(s);}
 throw Error('VKFX 프리셋 JSON 파일을 선택해주세요.');
}
function normalMap(image,strength=3,flipY=false,tileable=false){const{width:w,height:h,data}=image,out=new Uint8ClampedArray(data.length);const coord=(n,size,axis)=>(tileable===true||tileable?.[axis])?(tileable?.tileLock===false?((n%(size-1)+(size-1))%(size-1)):(n+size)%size):Math.min(size-1,Math.max(0,n));const val=(x,y)=>data[(coord(y,h,'tileY')*w+coord(x,w,'tileX'))*4+3]/255;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const dx=(val(x+1,y)-val(x-1,y))*strength,dy=(val(x,y+1)-val(x,y-1))*strength*(flipY?-1:1),length=Math.hypot(dx,dy,1),at=(y*w+x)*4;out[at]=(-dx/length*.5+.5)*255;out[at+1]=(dy/length*.5+.5)*255;out[at+2]=(1/length*.5+.5)*255;out[at+3]=255;}return{data:out,width:w,height:h};}
function pack(image,normal,channels){const result=new Uint8ClampedArray(image.data.length),source={r:0,g:1,b:2,a:3};for(let i=0;i<result.length;i+=4)for(let c=0;c<4;c++){const key=channels[c];result[i+c]=key==='one'?255:key==='zero'?0:key==='nx'?normal.data[i]:key==='ny'?normal.data[i+1]:key==='nz'?normal.data[i+2]:image.data[i+source[key]];}return{data:result,width:image.width,height:image.height};}
globalThis.EmberModel={imageType,lengthCurves,lengthPoints,dimensions,fluid,firstWave,firstEffect,isEffect,hasSection,isWave,defaultProfile,nativeTile,locked,tileLayer,supportsNoise,tileMethods,tileMethod,tileDefaults,materials,materialOrder,categories,effects,palettes,bounds,clone,layer,stops,defaults,procedural,newScene,sample,validate,parse,normalMap,pack};
})();
