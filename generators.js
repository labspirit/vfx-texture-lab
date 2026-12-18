// Family membership uses stable preset names. Numeric IDs in saved files stay intact.
(() => {
 const M=EmberModel;
 const families=[
  ['Shape','Circle Rectangle Polygon Star Crescent'],
  ['Ring','Ring EnergyRing AuraRing Halo WaveRingSine WaveRingNoisy WaveRingSquare WaveRingDouble'],
  ['Noise','PerlinNoise FbmNoise SimplexNoise Wrinkle AbsNoise'],
  ['Voronoi','VoronoiNoise VoronoiCell CellularEdge Cell Crystal VoronoiFluid'],
  ['Radial Burst','RayBurst Burst ImpactLines RadialLines StarBurst Glare'],
  ['Gradient','GradationLinear GradationReflect GradationRepeat SweepGradient'],
  ['Grid','SquareGrid CrossGrid SquareGridDash TriGrid HexGridRadial'],
  ['Dots','Dots SquareGridPolka DotMatrix PolarDots Halftone'],
  ['Checker','Checker GradientChecker RoundChecker DiamondChecker'],
  ['Glow','Vignette LensFlare Sun SolarGlow Flash'],
  ['Ripple','Ripple Concentric Pulse'],
  ['Spark','Spark Flare Cross StarFlare'],
  ['Spiral','Spiral SpiralV2 Swirl'],
  ['Beams',''],['Beam Strip',''],['Trail',''],
  ['Petals','Flower'],
  ['Tiles','RandomTiles PyramidPattern Bricks Mosaic'],
  ['Lines','Zigzag Crosshatch Scanline FlowLines Stripe'],
  ['Fabric','Fabric Weave'],
  ['Clouds','Cloud Smoke ToxicCloud'],
  ['Flow',''],
  ['Portal','CosmicPortal Wormhole'],
  ['Water',''],
  ['Glitch','AnalogGlitch CyberBlock GlitchBlock'],
  ['Grunge','Grunge GrungeV2'],
  ['Electric',''],
  ['Symmetry','Kaleido SymmetricNoise']
 ];
 // A mode keeps its shader and parameter family when its library card is merged.
 const mergedInto={
  Beams:'Light Rays',
  Glow:'Gradient',Grid:'Pattern',Dots:'Pattern',Checker:'Pattern',Tiles:'Pattern',
  Lines:'Pattern',Symmetry:'Pattern',Grunge:'Noise',Ripple:'Ring',Portal:'Spiral',
  Petals:'Radial Burst',Spark:'Radial Burst',Fabric:'Grid',
  PixelNoise:'Noise',StripeNoise:'Noise',GeoRelief:'Noise',FractalCamo:'Noise',MarbleNoise:'Flow',
  Clouds:'Noise',Lava:'Noise',Squiggles:'Grunge',Wood:'Ripple',Aurora:'Energy Wave',
  Twirl:'Portal',DistortionWave:'Flow'
 };
 const groups=[],byType=new Map(),sourceByType=new Map();
 const familyOf=id=>sourceByType.get(id)??byType.get(id).title;
 function register(title,names){
  const types=names.map(name=>M.materials.findIndex(m=>m[0]===name));
  let target=title;
  while(mergedInto[target])target=mergedInto[target];
  let group=groups.find(g=>g.title===target);
  if(!group){
   group={title:target,types:[],primary:types[0]};
   groups.push(group);
  }
  group.types.push(...types);
  for(const id of types){
   if(id<0||byType.has(id))throw Error('잘못된 소재 그룹 '+title);
   sourceByType.set(id,title);
   byType.set(id,group);
  }
  return group;
 }
 register('Energy Wave',EmberWave.modes.map(m=>m[0]));
 for(const [title,names] of families){
  const modes=title==='Electric'?[]:(EmberEffects.families[title]||[]).map(m=>m[0]);
  // The spotlight shader has its own batch, but shares the Light Rays menu.
  if(title==='Beams'){
   modes.push(...modes.splice(0,3));
   modes.unshift(...EmberEffects.families.Spotlight.map(m=>m[0]));
  }
  const added=EmberAquatic.entries.filter(e=>{
   if(e.kernel==='trail')return title===(EmberParameters[e.name][0][4]<2?'Beam Strip':'Trail');
   return e.group===title;
  }).map(e=>e.name);
  const existing=[...modes,...names.split(' ').filter(Boolean)];
  if(title==='Flow')added.sort((a,b)=>Number(EmberAquatic.byName.get(b).kernel==='filaments')-Number(EmberAquatic.byName.get(a).kernel==='filaments'));
  if(title==='Water')added.sort((a,b)=>Number(EmberAquatic.byName.get(b).kernel==='sheet')-Number(EmberAquatic.byName.get(a).kernel==='sheet'));
  const group=register(title,['Water','Electric'].includes(title)?[...added,...existing]:[...existing,...added]);
  for(const id of group.types){
   const entry=M.fluid({type:id});
   if(entry)sourceByType.set(id,entry.width?entry.kernel==="bolt"?"Lightning · 8 modes":EmberPaths.modes.trail[EmberParameters[entry.name][0][4]]:entry.kernel==="filaments"?"Flow":EmberAquatic.waterFamilies[entry.kernel]||entry.name);
  }
 }
 for(const id of M.materialOrder)if(!byType.has(id)){
  const name=M.materials[id][0];
  register(name,[name]);
 }

 // Sort the library by construction method, keeping every saved material ID.
 const order=['Shape','Gradient','Pattern','Noise','Voronoi','Flow','Water','Ring','Spiral','Radial Burst','Light Rays','Beam Strip','Trail','Energy Wave','Electric','Glitch'];
 groups.sort((a,b)=>order.indexOf(a.title)-order.indexOf(b.title));
 for(const [id,[name]] of M.materials.entries())if(!byType.has(id))byType.set(id,{title:name,primary:id,types:[id]});

 // Group only variants of the same mode. Indexed kernels can also occur in
 // older projects with an edited mode that doesn't match the preset's ID.
 function indexedModes(kernel){
  return kernel==='filaments'?EmberFlow.modes:EmberPaths.modes[kernel];
 }
 // Menus only. Keep each preset's field, controls and saved type intact.
 const variants=new Map();
 for(const [mode,names] of [
  ['Base Noise','PerlinNoise FbmNoise SimplexNoise'],
  ['Grunge','Grunge GrungeV2 Squiggles'],
  ['Clouds','Cloud Smoke ToxicCloud'],
  ['Ridge','Wrinkle AbsNoise Lava'],
  ['Cells','VoronoiNoise VoronoiCell Cell'],
  ['Cell Edge','CellularEdge Crystal'],
  ['Marble','MarbleNoise'],
  ['Ring','Ring EnergyRing AuraRing Halo'],
  ['Wave Ring','WaveRingSine WaveRingNoisy WaveRingSquare WaveRingDouble'],
  ['Ripple','Ripple Concentric Pulse'],
  ['Burst','RayBurst Burst ImpactLines RadialLines StarBurst Glare'],
  ['Spiral','Spiral SpiralV2 Swirl'],
  ['Portal','CosmicPortal Wormhole Twirl']
 ])for(const name of names.split(' '))variants.set(name,mode);
 const uses=[
  ['형태 · 마스크',['Shape','Gradient','Pattern']],
  ['노이즈 · 디졸브',['Noise','Voronoi']],
  ['흐름 · 왜곡',['Flow','Water','Spiral']],
  ['타격 · 폭발',['Ring','Radial Burst']],
  ['광선 · 궤적',['Light Rays','Beam Strip','Trail','Energy Wave']],
  ['전기 · 글리치',['Electric','Glitch']]
 ];
 for(const [label,names] of uses)for(const title of names)groups.find(g=>g.title===title).usage=label;
 function modeName(layer){
  const {type}=layer,entry=M.fluid(layer),name=M.materials[type][0];
  const labels=indexedModes(entry?.kernel);
  if(labels)return labels[layer.values?.[0]??EmberParameters[name][0][4]];
  if(entry?.kernel==='pyro')return 'Clouds';
  if(['curl','advect'].includes(entry?.kernel)||name==='DistortionWave')return 'Distortion';
  if(entry?.group==='Water')return ['web','liquid'].includes(entry.kernel)?'Stylized Caustics':EmberAquatic.waterFamilies[entry.kernel];
  if(M.isEffect(layer)){
   const {kernel}=EmberEffects.entries[type-M.firstEffect];
   if(kernel==='Ring')return 'Energy Ring';
   if(kernel==='Radial Burst')return 'Energy Burst';
   if(kernel==='Beams')return EmberEffects.families.Beams.slice(0,3).some(([n])=>n===name)?'Light Shafts':'Volume Beam';
   if(kernel==='Spotlight')return 'Spotlight';
   if(kernel==='Ripple')return 'Wave Front';
   if(kernel==='Spiral')return 'Energy Spiral';
  }
  const group=byType.get(type),family=familyOf(type);
  if(group.title==='Pattern'||group.title==='Gradient'||family==='Spark')return family;
  return variants.get(name)??name;
 }
 for(const group of new Set(byType.values())){
  const modes=new Map();
  for(const type of group.types){
   const name=modeName({type});
   if(!modes.has(name))modes.set(name,{name,types:[]});
   modes.get(name).types.push(type);
  }
  group.modes=[...modes.values()];
  const labels=indexedModes(M.fluid({type:group.primary})?.kernel);
  if(labels){
   const rank=m=>labels.includes(m.name)?labels.indexOf(m.name):labels.length;
   group.modes.sort((a,b)=>rank(a)-rank(b));
  }
 }
 // Old files could switch the shader mode without changing the preset ID.
 function groupFor(layer){
  if(M.fluid(layer)?.kernel==='trail'&&layer.values)
   return groups.find(g=>g.title===(layer.values[0]<2?'Beam Strip':'Trail'));
  return byType.get(layer.type);
 }
 function carrySettings(current,next){
  if(!current.values||!next.values)return;
  const from=EmberParameters[M.materials[current.type][0]];
  const to=EmberParameters[M.materials[next.type][0]];
  for(const [i,[label,min,max,step]] of to.entries()){
   if(i===0&&indexedModes(M.fluid(next)?.kernel))continue;
   const j=from.findIndex(row=>row[0]===label);
   if(j<0)continue;
   const value=current.values[j];
   next.values[i]=Math.max(min,Math.min(max,step===1?Math.round(value):value));
  }
  if(M.hasSection(current)&&M.hasSection(next)){
   next.profile=M.clone(current.profile??EmberWave.profiles[M.defaultProfile(current)]);
  }
  if(M.lengthCurves(current)&&M.lengthCurves(next)){
   for(const key of ['widthCurve','fadeCurve'])next[key]=M.clone(M.lengthPoints(current,key));
   if(M.fluid(current)?.kernel==='trail'&&M.fluid(next)?.kernel==='trail'){
    for(const key of ['headCurve','lengthCurve'])next[key]=M.clone(M.lengthPoints(current,key));
   }
   if(current.rayProfile&&to.length===27)next.rayProfile=M.clone(current.rayProfile);
  }
 }

 // Numeric descriptors: caption, min, max, step, default. Mode lists use integer IDs.
 const controls={
  flowAmount:['흐름 강도',0,2,.01,0],flowCells:['흐름 반복',1,16,1,3],flowSpeed:['흐름 속도',-4,4,.01,.65],flowRough:['난류',0,1,.01,.35],
  pivotX:['피벗 X',-.5,.5,.01,0],pivotY:['피벗 Y',-.5,.5,.01,0],
  warp:['왜곡 강도',0,1,.01,0],frequency:['주파수',.1,30,.1,4],iterations:['반복 단계',1,5,1,1],
  twist:['비틀기',-10,10,.01,0],randomSeed:['시드',0,9999,1,0],
  rate:['재생 배속',-5,5,.05,1],phase:['시작 시간',-10,10,.01,0],evolution:['노이즈 속도',-4,4,.01,0],
  brightness:['밝기',0,3,.01,1],contrast:['대비',0,4,.01,1],gamma:['감쇠',.1,5,.01,1],
  wave:['파형',['끔','Sine','Square','Noise','Triangle']],
  amplitude:['진폭',0,.5,.005,.05],cycles:['파동 수',1,64,1,8],waveSpeed:['파동 속도',-8,8,.05,1],
  count:['링 개수',1,10,1,1],spacing:['간격',.01,.8,.01,.12],decay:['강도 감쇠',0,1,.01,.85],
  inner:['내부 발광',0,2,.01,0],outer:['외부 발광',0,2,.01,0],
  fill:['채우기',['기본','Fill','Outline','Both']],stroke:['윤곽 두께',.001,.3,.001,.04],
  algorithm:['알고리즘',['기본','Perlin','Simplex','Value']],
  fractal:['프랙탈',['기본','None','FBM','Ridged','Turbulence','Billow']],
  link:['XY 연결',['끔','켬']],scaleX:['주파수 X',.1,10,.05,1],scaleY:['주파수 Y',.1,10,.05,1],
  octaves:['옥타브',1,10,1,5],lacunarity:['주파수 배율',1,4,.05,2],gain:['게인',.05,1,.01,.5],
  metric:['거리',['Euclidean','Manhattan','Chebyshev']],
  output:['출력',['기본','F1','F2','F2 − F1','Cell ID','Edge']],
  jitter:['불규칙성',0,1,.01,1],edge:['경계 폭',.001,.5,.001,.05],smooth:['부드러움',.001,.5,.001,.03],
  rays:['광선 수',2,128,1,32],rayWidth:['폭',.005,1,.005,.2],length:['길이',.01,2,.01,.8],
  lengthVar:['길이 편차',0,1,.01,0],angleVar:['각도 편차',0,1,.01,0],widthVar:['폭 편차',0,1,.01,0],
  center:['중심 비우기',0,1,.01,0],spin:['회전 속도',-5,5,.01,0],rayMix:['추가 광선',0,1,.01,0],
  dash:['점선 반복',1,20,1,1],duty:['선 비율',.01,1,.01,1],
  density:['밀도',0,1,.01,1],sizeVar:['크기 편차',0,1,.01,0],blend:['그라데이션 혼합',0,1,.01,0]
 };
 const special={
  Ring:[['Wave','wave amplitude cycles waveSpeed'],['Multi Ring','count spacing decay'],['Glow','inner outer']],
  Shape:[['Shape','fill stroke']],
  Noise:[['Fractal','algorithm fractal link scaleX scaleY octaves lacunarity gain']],
  Voronoi:[['Cell','output metric jitter edge smooth']],
  'Radial Burst':[['Rays','rayMix rays rayWidth length center spin'],['Random','lengthVar widthVar angleVar']],
  Grid:[['Dash','dash duty']],Dots:[['Scatter','density sizeVar']],Checker:[['Gradient','blend']]
 };
 const common=[['Pivot','pivotX pivotY'],['Domain Warp','warp frequency iterations twist randomSeed'],['Flow / Curl','flowAmount flowCells flowSpeed flowRough'],['Animation','rate phase evolution'],['Output','brightness contrast gamma']];
 const initial=Object.fromEntries(Object.entries(controls).map(([key,row])=>[key,row[4]??0]));
 function sections(layer){
  return [...(layer.values&&!M.isEffect(layer)?special[familyOf(layer.type)]||[]:[]),...common];
 }
 function validate(raw,layer){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('생성기 설정 오류');
  const result={};
  for(const [,keys] of sections(layer))for(const key of keys.split(' ')){
   if(!Object.hasOwn(raw,key))continue;
   const value=raw[key], [,min,max,step]=controls[key];
   const mode=Array.isArray(min);
   if(!Number.isFinite(value)||value<(mode?0:min)||value>(mode?min.length-1:max)||
      ((mode||step===1)&&!Number.isInteger(value)))throw Error('잘못된 생성기 값: '+key);
   result[key]=value;
  }
  return result;
 }
 globalThis.EmberGenerators={groups,byType,groupFor,familyOf,modeName,indexedModes,carrySettings,controls,initial,sections,validate};
})();
