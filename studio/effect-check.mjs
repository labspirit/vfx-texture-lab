import assert from 'node:assert/strict';
import {importNative} from './native-project.mjs';
import {saveNative} from './native-save.mjs';
import {readState} from './state.mjs';
import {renderTexture} from './texture.mjs';
import {effectFields} from './effect-fields.mjs';
import {effectSettings,remapTime,scatterImage,shineImage} from './animated-effects.mjs';
import {defaults} from './state.mjs';
import {fixtureGraph} from './effect-fixture.mjs';
const proj=importNative(fixtureGraph()),s=proj.assets[0].state,nodes=Object.fromEntries(s.nodes.map(n=>[n.op,n]));
for(const op of Object.keys(effectFields))assert.deepEqual(Object.keys(nodes[op].multiSettings),effectFields[op].map(f=>f.key));
assert.equal(nodes.shine.effectTracks.intensity.keys.length,2);nodes.shine.multiSettings.angle=86;nodes.scatter.multiSettings.layout='random';nodes.time.multiSettings.speed=1.75;
const saved=saveNative(proj);delete saved.assets[0].emberWorkspace;
const again=importNative(saved).assets[0].state;readState(again);
for(const depth of [8,16]){
  const frame=renderTexture(s,46,.42,32,0,32,depth);assert.ok(new Set(frame).size>12);
  assert.deepEqual(frame,renderTexture(again,46,.42,32,0,32,depth));
  assert.deepEqual(renderTexture(s,46,.42,32,8,12,depth),frame.slice(8*46*4,20*46*4));
}
for(const [mode,expected] of [['hold',.15],['loop',.65],['once',.65],['pingpong',.7]])assert.ok(Math.abs(remapTime(.5,effectSettings('time',{mode,offset:.15,from:.25,to:.75}))-expected)<1e-6);
const f=defaults();f.nodes=[{op:'rays',value:3,keys:[],a:0,b:0}];
const direct=renderTexture(f,32,.25),held={...f,nodes:[...f.nodes,{op:'time',inputs:{in:0},multiSettings:{mode:'hold',offset:.25},a:0,b:0,value:1,keys:[]}]};
assert.deepEqual(renderTexture(held,32,.9),direct);
const pixel=new Uint8ClampedArray(32*32*4);pixel.fill(255);
for(const layout of ['radial','grid','random']){
  const p=effectSettings('scatter',{layout,size:.10,count:6,cols:3,rows:2});
  const spread=scatterImage(pixel,32,32,p,255);assert.ok(spread.some(x=>x===255)&&spread.some(x=>x===0));
  assert.deepEqual(spread,scatterImage(pixel,32,32,p,255));
}
const shine=p=>shineImage({in:pixel},32,32,effectSettings('shine',p),.5,255);
const white=shine({output:'white'}),add=shine({output:'whiteAdd'});assert.ok(white.every((v,i)=>i%4===3||v===255));assert.ok(add.every((v,i)=>i%4!==3||v===255));assert.notDeepEqual(white,add);
console.log('PASS scatter placements, four shine inputs/settings, time mappings, phase sampling, native numeric keys, output modes and 8/16-bit native-only roundtrip');

const materialNames=['wood','marble','rust','stone','sand','leather','bark','mud','hammered','brushed','terrazzo'];
const identities=new Set();
for(const type of materialNames){
  const project=importNative({format:'maxvfx-project',assets:[{id:'m',name:type,generator:'tex.material',params:{type,scale:4,seed:17}}]});
  const state=project.assets[0].state,frame=renderTexture(state,16,0,16,0,16,16);
  assert.ok(frame.every((v,i)=>i%4!==3||v===65535));identities.add(Buffer.from(frame.buffer).toString('base64'));
  state.nodes[0].materialParams.amount=.21;const doc=saveNative(project);delete doc.assets[0].emberWorkspace;
  assert.equal(doc.assets[0].params.type,type);assert.equal(doc.assets[0].params.amount,.21);
}
assert.equal(identities.size,materialNames.length);
const keyed=importNative({format:'maxvfx-project',assets:[{id:'m',name:'Keyed marble',generator:'tex.material',params:{type:'marble',seed:19},anim:{tracks:[
  {id:'k',target:'base',key:'amount',keys:[{t:0,v:.1,ease:'linear'},{t:1,v:.85,ease:'linear'}]}
]}}]});
const keyedState=readState(keyed.assets[0].state),late=renderTexture(keyedState,24,.8);
assert.notDeepEqual(renderTexture(keyedState,24,.1),late);
const savedMaterial=saveNative(keyed);delete savedMaterial.assets[0].emberWorkspace;
assert.deepEqual(renderTexture(importNative(savedMaterial).assets[0].state,24,.8),late);
const colored=new Uint8ClampedArray(8*8*4).fill(150),normal=new Uint8ClampedArray(colored.length),mask=new Uint8ClampedArray(colored.length);
for(let i=0;i<64;i++){colored[i*4+3]=255;normal.set([185,210,242,255],4*i);mask.fill(i%8<4?0:255,i*4,i*4+4);}
const tilted=format=>shineImage({in:colored,normal,mask},8,8,effectSettings('shine',{normalFormat:format,angle:55,fit:'frame',output:'whiteAdd',halo:0,flash:0,gloss:0}),.52,255);
assert.notDeepEqual(tilted('opengl'),tilted('directx'));
assert.equal(tilted('opengl').filter((_,i)=>i%4!==3&&Math.floor(i/4)%8<4).some(v=>v>0),false);
for(const [generator,params] of [['tex.fluid',{style:'smoke',buoyancy:2.8,amount:9,exposure:.8}],['tex.liquid',{mode:'drop',amount:.17,gravity:5,look:'pool',meshDetail:'4'}]]){
  const project=importNative({format:'maxvfx-project',assets:[{id:'v',name:'Volume',generator,params}]});
  const v=project.assets[0].state.advanced.volume;v.nativeVolume.exposure=1.5;
  const doc=saveNative(project);delete doc.assets[0].emberWorkspace;
  assert.equal(doc.assets[0].params.exposure,1.5);assert.ok(Math.abs(doc.assets[0].params.amount-params.amount)<1e-12);
  const reopened=importNative(doc).assets[0].state;readState(reopened);assert.equal(reopened.advanced.volume.nativeVolume.exposure,1.5);
}
console.log('PASS eleven distinct opaque height materials, native material edits, smoke and liquid units and exposure roundtrip');
