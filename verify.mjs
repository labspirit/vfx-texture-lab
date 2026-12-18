import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const root=path.dirname(fileURLToPath(import.meta.url));
await import('./catalog.js');await import('./parameters.js');await import('./energy-wave.js');await import('./energy-effects.js');await import('./flow.js');await import('./trail-shape.js');await import('./paths.js');await import('./aquatic.js');await import('./model.js');await import('./generators.js');await import('./gif.js');await import('./view.js');await import('./layout.js');
import {inflateSync} from 'node:zlib';
await import('./vfx.js');
await import('./flipbook.js');
{
 const F=EmberFlipbook;
 const base={width:256,height:128,frames:16,columns:4,padding:0,expand:true,protect:false};
 const plain=F.layout(base);
 assert.deepEqual([plain.width,plain.height,plain.extrude],[1024,512,0]);
 assert.deepEqual(F.frame(plain,5,2),{index:5,x:256,y:128,time:.625,uvMin:[.25,.25],uvMax:[.5,.5]});
 const padded=F.layout({...base,padding:4,protect:true});
 assert.deepEqual([padded.width,padded.height,padded.extrude],[1056,544,4]);
 assert.equal(F.layout({...base,padding:4,expand:false}).extrude,0);
 for(const [width,height] of [[256,128],[83,177],[64,2],[511,511]]){
  for(const protect of [true,false]){
   const s=F.layout({...base,width,height,frames:8,columns:2,padding:3,protect});
   for(let i=0;i<s.frameCount;i++){
    const f=F.frame(s,i,1);
    assert.equal(f.time,i/8);
    for(const axis of [0,1]){
     const n=axis?s.height:s.width,pos=axis?f.y:f.x,extent=axis?height:width;
     const count=axis?s.rows:s.columns,cell=axis?Math.floor(i/s.columns):i%s.columns;
     const {offset,scale}=s.cellUV;
     assert(Math.abs(f.uvMin[axis]*n-(pos+(protect ? .5 : 0)))<1e-9);
     assert(Math.abs(f.uvMax[axis]*n-(pos+extent-(protect ? .5 : 0)))<1e-9);
     assert(Math.abs((cell+offset[axis])/count-f.uvMin[axis])<1e-9);
     assert(Math.abs((cell+offset[axis]+scale[axis])/count-f.uvMax[axis])<1e-9);
    }
   }
  }
 }
 assert.equal(F.layout({...base,width:1020,padding:2}).width,4096);
 assert.throws(()=>F.layout({...base,width:1020,padding:3}),/4096/);
 assert.throws(()=>F.layout({...base,height:1024,padding:1}),/4096/);
 for(const padding of [-1,.5,NaN,33])assert.throws(()=>F.layout({...base,padding}));
}
const M=globalThis.EmberModel;
{
 const V=EmberVFX,s=M.newScene(),g=s.game=V.validate({pack:['layer0','fx','edge','zero'],source:'layer0'},1);
 assert.deepEqual(M.validate(JSON.parse(JSON.stringify(s))).game,g);
 for(const bad of [{source:'layer1'},{pack:['__proto__','g','r','a']},{limit:2},{blend:'invalid'},{progress:NaN},{timeline:1}])
  assert.throws(()=>V.validate(bad,1));
 const l=s.layers[0],next=[{},l];
 V.remap(g,[l],next);assert.equal(g.pack[0],'layer1');assert.equal(g.source,'layer1');
 V.remap(g,next,next.slice(0,1));assert.equal(g.pack[0],'zero');assert.equal(g.source,'a');
 const shot=M.newScene();
 V.capture(shot,0,'base','rgba',false);
 shot.time=.62;shot.layers[0].invert=true;
 V.capture(shot,1,'base','alpha',true);
 V.capture(shot,2,'solo0','rgba',false);
 V.capture(shot,3,'packedRGB','rgba',false);
 const restored=M.validate(M.clone(shot));
 assert.deepEqual(restored.game.pack,['capture0','capture1','capture2','capture3']);
 assert.notEqual(restored.game.captures.capture0[0].scene.time,shot.time);
 assert.equal(restored.game.captures.capture1[0].mode,'a');
 assert.deepEqual(restored.game.captures.capture2,restored.game.captures.capture0);
 assert.equal(restored.game.captures.capture3.length,2);
 assert.throws(()=>V.validate({pack:['capture0','g','b','a']},1));
 restored.game.captures.capture1[0].scene.game.captures={};
 assert.throws(()=>M.validate(restored));
 const planes=M.newScene();
 for(const [i,key] of V.planes.entries())V.capture(planes,3-i,'base',key,false);
 const slots=M.validate(M.clone(planes)).game.captures;
 assert.deepEqual([0,1,2,3].map(i=>slots['capture'+i][0].mode),['a','b','g','r']);
 V.capture(planes,1,'packedRGB','r',false);
 assert.deepEqual(planes.game.captures.capture1,planes.game.captures.capture0);
 const heights=Uint8Array.of(0,128,255,0,128,255,0,128,255);
 for(const reverse of [false,true]){
  const opts={...g,timeline:true,reverse,soft:0,progress:.9};
  for(const time of [0,1]){
   const bands=V.dissolve(heights,opts,time);
   assert(bands.dissolve.every(v=>v===255*(1-time))&&bands.edge.every(v=>v===0));
  }
  const result=V.dissolve(heights,opts,.5);
  assert.equal(result.edge[1],255);assert.equal(result.dissolve[0],reverse?255:0);
 }
 const vec=(values,settings)=>V.flow(values,3,3,{...g,strength:20,limit:.75,...settings},s);
 const curl=vec(heights),grad=vec(heights,{vector:'gradient'});
 assert.equal(curl.fx[4],128);assert.equal(curl.fy[4],33);
 assert.equal(grad.fx[4],223);assert.equal(grad.fy[4],128);
 assert.equal(vec(heights,{flipY:true}).fy[4],223);
 assert.equal(vec(heights,{limit:0}).fy[4],128);
 assert(vec(new Uint8Array(9)).fx.every(n=>n===128));
 const pixels=Uint8Array.of(255,94,17,0,17,213,11,189);
 const blob=await V.png({width:1,height:2,data:pixels});
 const file=Buffer.from(await blob.arrayBuffer());
 assert.equal(file.readUInt32BE(16),1);assert.equal(file.readUInt32BE(20),2);
 assert.deepEqual([...inflateSync(file.subarray(41,41+file.readUInt32BE(33)))],[0,255,94,17,0,0,17,213,11,189]);
}
assert.equal(EmberCatalog.groups.flatMap(g=>g[2].split(' ')).length,117);
assert.equal(M.materials.length,220);assert.equal(new Set(M.materialOrder).size,191);
for(const [name]of M.materials.slice(12,M.firstWave))assert.equal(typeof EmberCatalog.fields[name],'string',name+' needs a procedural field');
assert.equal(Object.values(EmberParameters).flat().length,3259);
for(const index of M.materialOrder){
 const scene=M.newScene();
 scene.layers[0]=M.procedural(index);
 assert.deepEqual(M.validate(scene),scene);
}
assert.equal(EmberWave.modes.length,8);
for(const [kernel,count,modes] of [['trail',22,6],['bolt',8,8]]){
 const items=EmberAquatic.entries.filter(e=>e.kernel===kernel);
 assert.equal(items.length,count);
 assert.equal(new Set(items.map(e=>EmberParameters[e.name][0][4])).size,modes);
 for(const e of items){
  const scene=M.newScene();
  const layer=M.procedural(M.materials.findIndex(m=>m[0]===e.name));
  scene.layers=[layer];scene.resolution=1024;scene.dimensions=[1024,256];
  assert.deepEqual(M.dimensions(scene,512),[512,128]);
  layer.widthCurve=[[0,.3],[.3,.9],[1,.1]];layer.fadeCurve=[[0,1],[1,.4]];
  assert.deepEqual(M.validate(JSON.parse(JSON.stringify(scene))),scene);
  layer.widthCurve=[[0,0],[0,1]];
  assert.throws(()=>M.validate(scene));
 }
}
assert.throws(()=>M.validate({...M.newScene(),dimensions:[123,0]}));
// Every visible preset has one mode, and keeping common controls must never
// carry the old mode index over the new selection or invalidate saved layers.
for(const group of EmberGenerators.groups){
 assert.deepEqual(group.modes.flatMap(m=>m.types).sort((a,b)=>a-b),[...group.types].sort((a,b)=>a-b));
 for(const mode of group.modes){
  for(const type of mode.types){
   const base=M.procedural(type);
   assert.equal(EmberGenerators.modeName(base),mode.name);
   for(const target of group.modes){
    const scene=M.newScene(),next=M.procedural(target.types[0]);
    EmberGenerators.carrySettings(base,next);
    assert.equal(EmberGenerators.modeName(next),target.name);
    scene.layers=[next];
    assert.deepEqual(M.validate(scene),scene);
   }
  }
 }
}
const usage=new Set(EmberGenerators.groups.map(g=>g.usage));
assert.equal(usage.size,6);
assert.ok(!usage.has(undefined));
for(const [title,count] of Object.entries({Pattern:7,Noise:10,Ring:6,Spiral:3,Gradient:2,'Radial Burst':4})){
 assert.equal(EmberGenerators.groups.find(g=>g.title===title).modes.length,count,title);
}
const trailGroup=EmberGenerators.groups.find(g=>g.title==='Trail');
assert.deepEqual(trailGroup.modes.map(m=>m.types.length),[3,3,2,8]);
const strips=EmberGenerators.groups.find(g=>g.title==='Beam Strip');
assert.deepEqual(strips.types,[189,190,191,192,193,218]);
assert.deepEqual(strips.modes.map(m=>m.name),['Beam','Beam Trail']);
const legacyBeam=M.procedural(189);legacyBeam.values[0]=5;
assert.equal(EmberGenerators.groupFor(legacyBeam),trailGroup);
for(const layer of trailGroup.modes.map(mode=>M.procedural(mode.types[0]))){
 const project=M.newScene();project.layers=[layer];
 layer.headCurve=[[0,.15],[.19,.77],[1,.3]];
 layer.lengthCurve=[[0,.99],[.71,.24],[1,.61]];
 assert.deepEqual(M.validate(M.clone(project)),project);
 const other=M.procedural(216);
 EmberGenerators.carrySettings(layer,other);
 assert.deepEqual(other.headCurve,layer.headCurve);
 assert.deepEqual(other.lengthCurve,layer.lengthCurve);
 for(const key of ['headCurve','lengthCurve']){
  const invalid=M.clone(project);invalid.layers[0][key]=[[0,1],[1,2]];
  assert.throws(()=>M.validate(invalid));
 }
}
assert.equal(M.materials[205][0],'Lightning Bolt');
assert.equal(M.materials[218][0],'Razor Echo');
for(const type of trailGroup.modes[1].types){
 const scene=M.newScene(),slash=M.procedural(type);
 scene.layers=[slash];
 assert.equal(slash.values.length,66);
 assert.ok(slash.values[62]===0&&slash.values[63]>1&&slash.values[64]>0&&slash.values[65]===0);
 assert.deepEqual(M.validate(M.clone(scene)),scene);
 for(const size of [20,24,32,62]){
  const old=M.clone(scene);
  old.layers[0].values.length=size;
  const migrated=M.validate(old);
  assert.equal(migrated.layers[0].values[65],1);
  assert.deepEqual(migrated.layers[0].values.slice(0,size),slash.values.slice(0,size));
  assert.deepEqual(M.validate(M.clone(migrated)),migrated);
 }
}
const razor=M.procedural(218);
assert.deepEqual(M.lengthPoints(razor,'fadeCurve'),EmberTrailShape.curves.Twin);
assert.equal(razor.values.length,62);
razor.values.splice(53,7,.7,3,.24,.44,.78,.62,.31);
razor.fadeCurve=[[0,.6],[.28,1],[1,.2]];
assert.deepEqual(M.validate({...M.newScene(),layers:[razor]}).layers[0],razor);
assert.deepEqual(EmberModel.lengthPoints(M.procedural(216),'headCurve'),EmberTrailShape.curves.Torn);
assert.deepEqual(EmberModel.lengthPoints(M.procedural(213),'lengthCurve'),EmberTrailShape.curves.Sweep);
assert.ok(trailGroup.types.filter(i=>i<=204).every(i=>M.procedural(i).values[53]===0));
const bladeScene=M.newScene(),blade=M.procedural(trailGroup.modes[3].types[1]);
bladeScene.layers=[blade];blade.values.splice(24,8,8,.63,.27,0,.023,.3,1,.15);
assert.deepEqual(M.validate(M.clone(bladeScene)),bladeScene);
blade.values[24]=3.1;assert.throws(()=>M.validate(bladeScene));
const electric=EmberGenerators.groups.find(g=>g.title==='Electric');
assert.equal(electric.types.length,8);
assert.deepEqual(electric.modes.map(m=>m.name),EmberPaths.modes.bolt);
assert.ok(electric.modes.every(m=>m.types.length===1));
assert.ok(electric.types.every(type=>M.fluid({type})?.kernel==='bolt'));
for(const name of ['Electric','Lightning','Energy','Fork Lightning','Arc Cluster','Pulse Arc']){
 const type=M.materials.findIndex(m=>m[0]===name);
 assert.ok(type>=0&&!M.materialOrder.includes(type));
 const old=M.newScene();old.layers=[M.procedural(type)];
 assert.deepEqual(M.validate(old),old);
}
for(const name of ['Silk Ribbon','Clean Blade','Lightning Bolt']){
 const type=M.materials.findIndex(m=>m[0]===name);
 const scene=M.newScene();scene.layers=[M.procedural(type)];
 for(const size of name==='Lightning Bolt'?[21]:[20,24,32]){
  const old=M.clone(scene);old.layers[0].values.length=size;
  const expected=M.clone(scene);
  if(size!==21&&size!==32)expected.layers[0].values.splice(24,3,1,0,0);
  assert.deepEqual(M.validate(old),expected);
 }
}
const boltScene=M.newScene();boltScene.layers=[M.procedural(electric.primary)];
boltScene.layers[0].values.splice(21,4,.15,.25,.81,.48);
assert.deepEqual(M.validate(JSON.parse(JSON.stringify(boltScene))),boltScene);
boltScene.layers[0].values[23]=2;assert.throws(()=>M.validate(boltScene));
const flowGroup=EmberGenerators.groups.find(g=>g.title==='Flow');
assert.equal(M.materials[flowGroup.primary][0],'Silk Smoke');
assert.deepEqual(EmberFlow.modes,['Filament','Silk','Marble','Wisps','Flow Web','Contour']);
const filamentIds=flowGroup.types.filter(type=>M.fluid({type})?.kernel==='filaments');
assert.equal(filamentIds.length,8);
assert.equal(new Set(filamentIds.map(id=>M.procedural(id).values[0])).size,6);
for(const name of ['Curl Noise','Flow Turbulence','MarbleNoise'])assert.ok(flowGroup.types.some(id=>M.materials[id][0]===name));
for(const name of ['MetaBalls','Plasma','PlasmaV2','WaterTurbulence','Caustics']){
 const id=M.materials.findIndex(m=>m[0]===name);
 assert.ok(id>=0&&!M.materialOrder.includes(id));
 const archived=M.newScene();
 archived.layers=[M.procedural(id)];
 assert.deepEqual(M.validate(archived),archived);
}
const smoke=M.newScene();
smoke.layers=[M.procedural(flowGroup.primary)];
for(let i=0;i<6;i++){
 smoke.layers[0].values[0]=i;
 assert.deepEqual(M.validate(JSON.parse(JSON.stringify(smoke))),smoke);
}
smoke.layers[0].values[0]=6;
assert.throws(()=>M.validate(smoke));
assert.equal(EmberAquatic.entries.length,55);
assert.equal(M.materials[EmberGenerators.groups.find(g=>g.title==='Water').primary][0],'Sunlit Pool');
for(const entry of EmberAquatic.entries){
 const type=M.materials.findIndex(([name])=>entry.name===name);
 const layer=M.procedural(type);
 const group=entry.kernel==='trail'&&layer.values[0]<2?'Beam Strip':entry.group==='Clouds'?'Noise':entry.group;
 assert.equal(EmberGenerators.byType.get(type).title,group);
 assert.equal(M.fluid(layer),entry);
 assert.ok(M.nativeTile(layer,{tiling:true,tileLock:true}));
 assert.ok(layer.values.length<=66);
 assert.ok(EmberWave.profiles[M.defaultProfile(layer)]);
}
for(const pts of [...Object.values(EmberWave.profiles),[[0,0],[.001,.45],[.33,.72],[1,1]]]){
 for(const axis of ['x','y']){
  const flipped=EmberWave.validate(EmberWave.flip(pts,axis));
  assert.deepEqual(EmberWave.flip(flipped,axis),pts);
  const a=EmberWave.curve(pts),b=EmberWave.curve(flipped);
  assert.ok(b.every((v,i)=>Math.abs(v-(axis==='x'?a[255-i]:255-a[i]))<=1));
 }
}
assert.deepEqual(Object.values(EmberEffects.families).map(m=>m.length),[8,3,3,7,4,4,4,4]);
for(const [i,entry] of EmberEffects.entries.entries()){
 const type=M.firstEffect+i,l=M.procedural(type);
 if(['Fire','Electric'].includes(entry.family))assert.ok(!M.materialOrder.includes(type));
 else assert.equal(EmberGenerators.byType.get(type).title,({Ripple:'Ring',Beams:'Light Rays'})[entry.family]??entry.family);
 assert.equal(l.values.length,entry.family==='Beams'?27:18);
 if(entry.family==='Beams'){
  const old=M.newScene();old.layers=[{...l,values:l.values.slice(0,18)}];
  const restored=M.validate(old).layers[0].values;
  assert.deepEqual(restored.slice(0,18),old.layers[0].values);
  assert.equal(restored[18],0);assert.equal(restored[23],0);
  old.layers[0].values=l.values.slice(0,23);
  assert.equal(M.validate(old).layers[0].values[23],0);
  old.layers[0].rayProfile=EmberWave.profiles.Double;
  assert.deepEqual(M.validate(old).layers[0].rayProfile,EmberWave.profiles.Double);
 }
 assert.ok(EmberWave.profiles[M.defaultProfile(l)]);
 assert.equal(M.isWave(l),false);
 assert.equal(M.isEffect(l),true);
 assert.equal(M.materials[type][0],entry.name);
}
assert.ok(EmberWave.curve(EmberWave.profiles.Linear).every((v,i)=>v===i));
for(const name of ['BevelSquare','Matrix','Slash','Bokeh','Shimmer','Speckle','SparkBurst','Crack','GodRay','LaserBeam','Grain','Fire','Flame','Wild Flame','Torch','Flame Wall','Ghost Fire']){
 const i=M.materials.findIndex(m=>m[0]===name);
 assert.ok(i>=0&&!M.materialOrder.includes(i));
 const saved=M.newScene();saved.layers=[M.procedural(i)];
 assert.deepEqual(M.validate(saved),saved);
}
const profiled=M.newScene();
profiled.layers=[M.procedural(M.firstWave)];
const legacyWave=M.clone(profiled);
legacyWave.layers[0].values.length=16;
assert.deepEqual(M.validate(legacyWave).layers[0].values.slice(16),[0,0]);
profiled.layers[0].profile=[[0,0],[.4,.9],[1,0]];
assert.deepEqual(M.validate(JSON.parse(JSON.stringify(profiled))),profiled);
profiled.layers[0].profile=[[0,0],[0,1],[1,0]];
assert.throws(()=>M.validate(profiled));
const noiseScene=M.newScene();
noiseScene.layers=[M.procedural(M.materials.findIndex(m=>m[0]==='PerlinNoise'))];
assert.equal(noiseScene.layers[0].smoothNoise,true);
delete noiseScene.layers[0].smoothNoise;
assert.deepEqual(M.validate(noiseScene),noiseScene);
noiseScene.layers[0].smoothNoise='true';
assert.throws(()=>M.validate(noiseScene));
const tiling=M.newScene();
tiling.tiling=true;
assert.equal(tiling.tileLock,true);
const free={...M.procedural(M.materials.findIndex(m=>m[0]==='Checker')),rotation:63,scaleX:.48,scaleY:1.3,values:[7,9]};
const snapped=M.tileLayer(free,tiling);
assert.deepEqual([snapped.rotation,snapped.scaleX,snapped.scaleY,...snapped.values],[90,.5,1,8,10]);
assert.equal(M.tileLayer(free,{...tiling,tileLock:false}),free);
assert.deepEqual(free.values,[7,9]);
assert.equal(M.tileLayer(free,{...tiling,tileY:false}).scaleX,.48);
assert.throws(()=>M.validate({...tiling,tileLock:'on'}));
tiling.temporal=true;
tiling.linkRepeat=false;
tiling.repeatX=3;
tiling.tileY=false;
for(const method of Object.keys(M.tileMethods)){
 tiling.layers[0].tileMethod=method;
 assert.deepEqual(M.validate(tiling),tiling);
}
assert.throws(()=>M.validate({...tiling,repeatX:0}));
assert.throws(()=>M.validate({...tiling,tileX:false}));
const migrated=M.clone(tiling);
for(const key of Object.keys(M.tileDefaults))delete migrated[key];
delete migrated.layers[0].tileMethod;
assert.equal(M.validate(migrated).layers[0].tileMethod,'blend');
assert.equal(M.validate(migrated).temporal,false);
assert.equal(EmberGenerators.byType.size,220);
assert.equal(EmberGenerators.groups.length,16);
assert.equal(EmberGenerators.groups.reduce((n,g)=>n+g.modes.length,0),79);
assert.deepEqual(['Noise','Voronoi','Flow','Water'].map(t=>EmberGenerators.groups.find(g=>g.title===t).modes.length),[10,3,7,3]);
const imageScene=M.newScene();
imageScene.layers=[{...M.layer(M.imageType),image:'f'.repeat(64),imageChannel:'rgba'}];
assert.deepEqual(M.validate(imageScene),imageScene);
imageScene.layers[0].imageChannel='x';
assert.throws(()=>M.validate(imageScene));

for(const [title,name] of Object.entries({Ring:'Broken Energy Ring',Spiral:'Energy Spiral','Light Rays':'Spotlight'})){
 const group=EmberGenerators.groups.find(g=>g.title===title);
 assert.equal(M.materials[group.primary][0],name);
}
assert.deepEqual(EmberGenerators.groups.flatMap(g=>g.types).sort((a,b)=>a-b),[...M.materialOrder].sort((a,b)=>a-b));
for(const [name,title] of Object.entries({
 Glow:'Gradient',Dots:'Pattern',Checker:'Pattern',Tiles:'Pattern',Lines:'Pattern',Symmetry:'Pattern',
 Grunge:'Noise',Ripple:'Ring',Portal:'Spiral'
})){
 const ids=M.materialOrder.filter(id=>EmberGenerators.familyOf(id)===name);
 assert.ok(ids.length>0&&ids.every(id=>EmberGenerators.byType.get(id).title===title));
}
for(const [name,title] of Object.entries({Flower:'Radial Burst',Spark:'Radial Burst',
 Fabric:'Pattern',Weave:'Pattern',PixelNoise:'Noise',StripeNoise:'Noise',GeoRelief:'Noise',
 FractalCamo:'Noise',MarbleNoise:'Flow',Lava:'Noise',Squiggles:'Noise',Wood:'Ring',
 Aurora:'Energy Wave',Twirl:'Spiral',DistortionWave:'Flow'})){
 const id=M.materials.findIndex(m=>m[0]===name);
 assert.equal(EmberGenerators.byType.get(id).title,title,name);
 assert.notEqual(EmberGenerators.familyOf(id),title);
}
assert.deepEqual(M.materials.slice(141,144).map(m=>m[0]),['Light Shafts','Laser Core','Veil Rays']);
const custom=M.newScene();
custom.layers[0].mods={stroke:.05,fill:2,warp:.3};
assert.deepEqual(M.validate(custom),custom);
custom.layers[0].mods.fill=100;
assert.throws(()=>M.validate(custom));
for(const type of M.materialOrder){
 for(const layer of [M.layer(type),M.procedural(type)])assert.deepEqual([layer.scrollX,layer.scrollY],[0,0]);
}
const fresh=M.newScene();
assert.deepEqual(M.validate(fresh),fresh);
assert.equal(fresh.layers[0].type,2);
assert.equal(M.validate(M.defaults()).layers[2].softness,undefined);
const sample=M.defaults();
assert.deepEqual(M.parse({format:'ember-texture-studio',version:2,state:sample}),sample);
const old=M.clone(sample);delete old.tiling;delete old.tileBlend;assert.equal(M.validate(old).tiling,false);
delete old.directionalAngle;delete old.effects.directional;assert.equal(M.validate(old).effects.directional.enabled,false);
const view={zoom:.75,x:23,y:-41},point={x:101,y:53};const next=EmberViewport.zoomAt(view,2.5,point);
assert(Math.abs((point.x-view.x)/view.zoom-(point.x-next.x)/next.zoom)<1e-9);
assert(Math.abs((point.y-view.y)/view.zoom-(point.y-next.y)/next.zoom)<1e-9);
assert.equal(EmberViewport.zoomAt(view,100,point).zoom,16);
const camera={view:{zoom:1.25,x:55,y:-19},repeat:false,fitMode:true,paint(){}};const beforeCamera={...camera.view};EmberViewport.prototype.setRepeat.call(camera,true);assert.deepEqual(camera.view,beforeCamera);assert(camera.repeat&&camera.fitMode);EmberViewport.prototype.setRepeat.call(camera,false);assert(!camera.repeat&&camera.fitMode);assert.deepEqual(camera.view,beforeCamera);
for(const width of [721,900,1280,1920])for(const scale of [.8,1,1.4]){const d=EmberLayout.dimensions(width,{scale,left:440,right:460});assert(d.left>=140&&d.right>=170);assert(d.left+d.right+d.rail+12+219<=width);}
for(const mutate of [s=>s.layers[0].opacity=NaN,s=>s.layers[0].type=999,s=>s.stops[0].color='<script>',s=>s.effects.bloom.value=99,s=>s.layers[0].blend='unknown']){const bad=M.clone(sample);mutate(bad);assert.throws(()=>M.validate(bad));}
for(const width of [900,1100,1440,1920]){
 const prefs={scale:1,left:292,right:326};
 const normal=EmberLayout.dimensions(width,prefs);
 const folded=EmberLayout.dimensions(width,{...prefs,collapsed:true});
 assert(width-normal.left-normal.right-20>=300);
 assert(folded.right<normal.left+normal.right);
}
const flat={width:3,height:3,data:new Uint8ClampedArray(36)};
for(let i=0;i<36;i+=4)flat.data[i+3]=128;
const normal=M.normalMap(flat);assert.deepEqual([...normal.data.slice(0,4)],[128,128,255,255]);
const packed=M.pack(flat,normal,['a','nx','nz','one']);assert.deepEqual([...packed.data.slice(0,4)],[128,128,255,255]);
const qa=path.join(root,'.qa');fs.mkdirSync(qa,{recursive:true});
const gif=new EmberGifEncoder(32,32,true,true);
for(let f=0;f<3;f++){const frame=new Uint8ClampedArray(32*32*4);for(let y=0;y<32;y++)for(let x=0;x<32;x++){const i=(y*32+x)*4;frame[i]=f===0?255:x*8;frame[i+1]=f===1?255:y*8;frame[i+2]=f===2?255:0;frame[i+3]=(x<8&&y<8)?0:255;}gif.addFrame(frame,10);}
fs.writeFileSync(path.join(qa,'encoder.gif'),new Uint8Array(await gif.finish().arrayBuffer()));
const bundle=fs.readFileSync(path.join(root,'VKFX.html'),'utf8');
assert.equal(bundle,fs.readFileSync(path.join(root,'Ember.html'),'utf8'));
assert(bundle.includes('<title>VKFX · Texture Studio</title>'));
assert(!bundle.includes('data-prop="2"')&&!bundle.includes('data-page="2"'));
assert(!/<script[^>]+src=|<link[^>]+href=/.test(bundle),'Standalone bundle must have no external files');
const ids=Array.from(bundle.split('<script>')[0].matchAll(/\bid="([^"]+)"/g),m=>m[1]);
assert.equal(ids.length,new Set(ids).size,'duplicate workspace control');
for(const id of ['library','browse-types','collapse-library','layers','stage','timeline','prop-title','anim-mods','pivot-controls','open-export','sheet-padding','sheet-expand','sheet-protect','sheet-preview','fp-canvas','fp-mip','fp-alert','fp-blend','channel-keys','preview-tile','show-boundary','tiling-panel'])assert(ids.includes(id),id);
console.log('Passed: preset roundtrip, invalid inputs, normal map, data PNG, layer routing, dissolve, flow vectors, channel pack, flipbook layout and UVs, standalone bundle. Wrote GIF decoder fixture.');
