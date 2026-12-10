import assert from 'node:assert/strict';
import {encode,decode} from 'fast-png';
import {BoxGeometry} from 'three';
import {meshOps} from './mesh-ops.mjs';
import {meshGraph} from './combine.mjs';
import {insertMeshNode} from './network-edit.mjs';
import {layerStack,editLayers} from './layer-stack.mjs';
import {importNative} from './native-project.mjs';
import {saveNative} from './native-save.mjs';
import {readState} from './state.mjs';
import {renderTexture} from './texture.mjs';
import {recipeFor,embedRecipe,readRecipe,importRecipe,mergeRecipe} from './png-recipe.mjs';

const node=(op,id,params={})=>({op,id,params,x:0,y:0});
const link=(from,to,input='in')=>({from,to,input,id:from+'-'+to+'-'+input});
const gen={...node('m.gen','box'),gen:'mesh.box'},out=node('m.output','out');
const base=()=>({nodes:[structuredClone(gen),structuredClone(out)],links:[link('box','out')]});
function evaluate(graph){return meshGraph(graph,n=>{assert.equal(n.op,'m.gen');return new BoxGeometry(n.params.width||2,n.params.height||2,n.params.depth||2,2,2,2);});}
const extent=(arr,axis)=>{let lo=Infinity,hi=-Infinity;for(let i=axis;i<arr.length;i+=3){lo=Math.min(lo,arr[i]);hi=Math.max(hi,arr[i]);}return hi-lo;};
for(const [op,spec] of Object.entries(meshOps)){
  if(['m.gen','m.output'].includes(op))continue;
  const graph=base();const id=insertMeshNode(graph,op);
  if(spec.out==='spline')insertMeshNode(graph,'m.renderable',id);
  if(op==='m.fracture')graph.nodes.find(n=>n.id===id).params={pattern:'slice',count:3,gap:.05};
  const mesh=evaluate(graph);assert.ok(mesh.pos.length>=9&&mesh.pos.every(Number.isFinite),op);
  assert.equal(mesh.pos.length,mesh.normal.length,op);assert.ok(mesh.uv.every(Number.isFinite),op);
  const doc={format:'maxvfx-project',version:7,assets:[{id:'mesh',kind:'mesh',name:op,generator:'graph.mesh',graph}]};
  const imported=importNative(doc);assert.ok(imported.assets.length,op);readState(imported.assets[0].state);
}
const ring={nodes:[node('m.donut','ring',{r1:1,r2:.5,steps:12}),node('m.extrude','body',{amount:.7,segments:2}),out],links:[link('ring','body'),link('body','out')]};
const tube=evaluate(ring);assert.ok(Math.abs(extent(tube.pos,2)-.7)<1e-5);
let area=0;for(let i=0;i<tube.pos.length;i+=9){const [ax,ay,az,bx,by,bz,cx,cy,cz]=tube.pos.slice(i,i+9);if(Math.abs(az)+Math.abs(bz)+Math.abs(cz)<1e-5)area+=Math.abs((bx-ax)*(cy-ay)-(by-ay)*(cx-ax))/2;}
assert.ok(Math.abs(area-.75*Math.PI)<.03,'annular cap retains hole');
const invalid=structuredClone(ring);invalid.links[0].from='body';assert.throws(()=>evaluate(invalid));
const alpha=base();insertMeshNode(alpha,'m.alpha');const colored=evaluate(alpha);assert.ok(colored.color.includes(0)&&colored.color.includes(1));
for(const pattern of ['voronoi','uniform','radial','brick','slice','wood']){
  const graph=base(),id=insertMeshNode(graph,'m.fracture');graph.nodes.find(n=>n.id===id).params={pattern,count:4,rings:1,spokes:4,rows:2,cols:2,layers:1,explode:.3};
  const g=evaluate(graph);assert.ok(g.pos.every(Number.isFinite)&&g.color.length===g.pos.length/3*4,pattern);
}
const baseDoc={format:'maxvfx-project',version:7,name:'Layers',assets:[{id:'asset',kind:'texture',name:'Glow',generator:'tex.perlin',params:{scale:4},layers:[
  {id:'A',name:'Ring',generator:'tex.ring',enabled:false,blend:2,opacity:.6,distort:.1,params:{radius:.75,editorField:71}},
  {id:'B',name:'Noise',generator:'tex.perlin',enabled:true,blend:1,opacity:.3,params:{scale:2}},
  {id:'Q',generator:'future.something',params:{opaque:true}}
]}]};
const proj=importNative(baseDoc),state=proj.assets[0].state;
assert.equal(layerStack(state.nodes).pairs.length,2);assert.equal(state.nodes[2].layerDisabled,true);
function modify(action,index,options){state.nodes=editLayers(state.nodes,action,index,options);}
modify('change',0,{enabled:true,name:'Renamed',blend:'alphaMask',opacity:.45});modify('move',0,{delta:1});modify('duplicate',1);modify('delete',0);
const native=saveNative(proj);assert.equal(native.assets[0].generator,'tex.perlin');
const [a,copy,opaque]=native.assets[0].layers;assert.equal(a.id,'A');assert.equal(a.blend,18);assert.equal(a.opacity,.45);assert.equal(a.enabled,true);assert.equal(a.name,'Renamed');assert.equal(copy.params.editorField,71);assert.notEqual(copy.id,a.id);assert.deepEqual(opaque,baseDoc.assets[0].layers[2]);
const independent=structuredClone(native);delete independent.assets[0].emberWorkspace;
assert.equal(layerStack(importNative(independent).assets[0].state.nodes).pairs.length,2);
const mask=renderTexture(state,32,0);modify('change',0,{blend:'distortRG',distort:.24});assert.notDeepEqual(renderTexture(state,32,0),mask);
const png=encode({width:2,height:2,channels:4,data:new Uint8Array(16).fill(156)}),recipe=recipeFor(proj);
assert.equal(await readRecipe(png),null);const tagged=embedRecipe(png,recipe);
assert.deepEqual(decode(tagged).data,decode(png).data);assert.deepEqual((await readRecipe(embedRecipe(tagged,recipe))).roots,recipe.roots);
const restored=importRecipe(await readRecipe(tagged));assert.deepEqual(renderTexture(restored[0].state,32,0),renderTexture(state,32,0));
const preserved=mergeRecipe(baseDoc,recipe);
assert.notEqual(preserved.base.assets.at(-1).id,baseDoc.assets[0].id);
const mergedDocument=saveNative({nativeBase:preserved.base,assets:[...importNative(baseDoc).assets,...preserved.items]});
assert.equal(mergedDocument.assets.at(-1).layers.find(l=>l.id==='Q').params.opaque,true);
const {multiImage}=await import('./multi-texture.mjs');
const {connect}=await import('./graph.mjs');
const multiDoc={format:'maxvfx-project',version:7,assets:[{id:'channels',name:'Multi',generator:'graph.texture',graph:{nodes:[
  {op:'gen',id:'a',gen:'tex.ring',params:{}},{op:'gen',id:'b',gen:'tex.perlin',params:{}},
  node('stack','st',{op8:.4}),node('mask','cut',{maskCh:'a'}),node('blend','merge',{mode:'2',opacity:.8}),node('channels','rgba',{aConst:.3,gCh:'a'}),
  node('background','bg',{color:'#193040'}),node('output','out')
],links:[link('a','st','l1'),link('b','st','l8'),link('st','cut'),link('b','cut','mask'),link('a','merge','a'),link('st','merge','b'),link('cut','merge','mask'),link('merge','rgba','r'),link('a','rgba','g'),link('b','rgba','b'),link('rgba','bg'),link('bg','out')]}}]};
const multiProject=importNative(multiDoc),mState=multiProject.assets[0].state;
readState(mState);
const byOp=op=>mState.nodes.findIndex(n=>n.op===op);
const channelOp=mState.nodes[byOp('channels')];assert.equal(channelOp.inputs.r,byOp('maskedBlend'));
const originalPixels=renderTexture(mState,32,0);
assert.ok(new Set(originalPixels).size>8);
assert.throws(()=>connect(mState.nodes,byOp('channels'),byOp('stack'),'l4'),/순환/);
connect(mState.nodes,byOp('mask'),byOp('channels'),'a');channelOp.multiSettings.aCh='a';
const rewritten=saveNative(multiProject);delete rewritten.assets[0].emberWorkspace;
const mAgain=importNative(rewritten).assets[0].state;
assert.deepEqual(renderTexture(mAgain,32,0),renderTexture(mState,32,0));
assert.notDeepEqual(originalPixels,renderTexture(mState,32,0));
for(const max of [255,65535]){
  const data=max===255?new Uint8ClampedArray([20,40,70,100]):new Uint16Array([5140,10280,17990,25700]);
  const packed=multiImage('channels',{r:data,g:data},4,1,max,{rCh:'b',gCh:'r',bConst:.25,aConst:1});assert.deepEqual([...packed],[data[2],data[0],Math.round(max*.25),max]);
  const masked=multiImage('mask',{in:data,mask:data},4,1,max,{maskCh:'a',target:'alpha'});assert.equal(masked[0],data[0]);assert.equal(masked[3],Math.round(data[3]**2/max));
}
console.log('PASS eight-input stack, RGBA packing, mask and masked blend branches, background, rewiring, cycle rejection and native-only reload');
const {mapFilters,renderMap}=await import('./map-filters.mjs');
for(const [op,spec] of Object.entries(mapFilters)){
  const doc={format:'maxvfx-project',version:7,assets:[{id:'map',generator:'graph.texture',name:op,graph:{nodes:[
    {id:'source',op:'gen',gen:'tex.ring',params:{}},{id:'detect',op,params:{ch:'a'}},{id:'out',op:'output',params:{}}
  ],links:[link('source','detect'),link('detect','out')]}}]};
  const project=importNative(doc),asset=project.assets[0],s=asset.state;
  assert.equal(s.nodes[1].op,op);assert.equal(s.nodes[1].value,spec.value);
  for(const depth of [8,16]){
    const frame=renderTexture(s,64,.2,90,0,90,depth);
    assert.deepEqual(renderTexture(s,64,.2,90,27,15,depth),frame.slice(64*27*4,64*42*4));
    assert.ok(new Set(frame).size>=3,op);
  }
  s.nodes[1].mapSettings.ch='r';
  const saved=saveNative(project);delete saved.assets[0].emberWorkspace;
  assert.equal(importNative(saved).assets[0].state.nodes[1].mapSettings.ch,'r',op);
}
const pixels=Uint8Array.from({length:7*4},(_,k)=>k%4===3?255:Math.floor(k/4)*30);
const gl=renderMap('normal',pixels,7,1,4,255,{}),inverted=renderMap('normal',pixels,7,1,4,255,{invert:true});
assert.ok(gl[12]<128&&inverted[12]>127&&gl[14]===inverted[14]);
console.log('PASS five native texture map nodes at 8/16 bit, edited native graph reopen and opaque PNG recipe layer preservation');
console.log('PASS',Object.keys(meshOps).length,'mesh node types, annular caps, six fracture patterns, native layer editing, PNG recipe roundtrip');
