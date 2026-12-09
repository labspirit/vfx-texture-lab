import assert from 'node:assert/strict';
import {defaults,readState} from './state.mjs';
import {renderTexture} from './texture.mjs';
import {eased,evaluate} from './curves.mjs';
import {knot,moveHandle,splineCurve} from './spline.mjs';
import {createVolume} from './volume.mjs';
import {geometry} from './geometry.mjs';
import {saveNative} from './native-save.mjs';
import {importNative} from './native-project.mjs';
import {filterImage} from './filters.mjs';
import {assetGeometry} from './combine.mjs';
const s=defaults(),doc=assets=>({assets,snapshots:[],active:0});
s.form='spline';s.handles=s.points.map((_,i)=>knot(s.points,i));
const before=splineCurve(s).getPoint(.2);moveHandle(s.handles[0],'o',[.5,1,.25]);assert.ok(before.distanceTo(splineCurve(s).getPoint(.2))>.01);
const a=assetGeometry(s);assert.ok(a.attributes.position.count);a.dispose();
const raw=saveNative(doc([{name:'궤적',view:'mesh',state:s}]));assert.equal(raw.assets[0].generator,'graph.mesh');
delete raw.assets[0].emberWorkspace;const other=importNative(raw).assets[0].state;assert.deepEqual(other.handles,s.handles);assert.deepEqual(other.points,s.points);
const edit=defaults();edit.advanced.volume.sources=[{x:.85,y:.65,z:.5,amount:1,radius:.1,start:0,end:1,mode:'continuous'}];
for(const type of ['smoke','liquid']){
  const cfg={...edit.advanced.volume,type,grid:'20'},add=createVolume(cfg,2).at(0),single=createVolume({...cfg,sources:[]},2).at(0);
  assert.ok(add.d.some((v,i)=>v>single.d[i]+.01),type);
}
assert.equal(eased(.5,'in'),.25);assert.equal(evaluate({keys:[[0,'#ff0000'],[1,'#0000ff']]},.5),'#800080');
const image=new Uint8ClampedArray(9*9*4);image.fill(255,160,164);
for(const name of ['gaussian','boxBlur','motionBlur','dilate','edge','emboss','rgbSplit'])assert.notDeepEqual(filterImage(name,image,9,9,2,255),image,name);
const texture=defaults(),n=texture.nodes[0];texture.nodes.push({op:'gaussian',a:0,b:0,value:2,keys:[]},{op:'output',a:1,b:1,value:1,keys:[]});
const full=renderTexture(texture,20,.2,80),band=renderTexture(texture,20,.2,80,57,17);assert.deepEqual(band,full.slice(57*80,74*80));
const base={format:'maxvfx-project',version:7,name:'연구',opaque:{keep:42},assets:[
  {id:'a1',kind:'texture',name:'링',generator:'tex.ring',params:{radius:.25,out_colorB:'#ff4500',extra:7},anim:{tracks:[{id:'keep',target:'base',key:'radius',keys:[{t:0,v:.2,ease:'in'},{t:1,v:.8,ease:'out'}]}]},layers:[{unknown:true}]},
  {id:'a2',name:'보존',generator:'future.asset',data:[1,3]}]};
const first=importNative(base);assert.deepEqual(saveNative(first),base);const node=first.assets[0].state.nodes[0];
assert.ok(Math.abs(evaluate(node.tracks.radius,.5)-.35)<1e-9);node.tracks.radius.keys[1][1]=.9;node.tracks.radius.value=.37;
const resaved=saveNative(first);assert.equal(resaved.assets[0].generator,'tex.ring');assert.deepEqual(resaved.assets[0].layers,base.assets[0].layers);assert.equal(resaved.assets[0].params.extra,7);assert.equal(resaved.assets[0].params.radius,.37);assert.equal(resaved.assets[0].anim.tracks[0].keys[1].v,.9);assert.deepEqual(resaved.assets[1],base.assets[1]);
resaved.assets[0].params.radius=.48;assert.equal(importNative(resaved).assets[0].state.nodes[0].tracks.radius.value,.48);
const native=saveNative(doc([{name:'필터',view:'texture',state:texture},{name:'액체',view:'volume',state:edit}]));
assert.ok(native.assets[0].graph.nodes.some(n=>n.params.b_type==='gaussian'));assert.equal(native.assets[1].params.count,2);
assert.deepEqual(importNative(native).assets[1].state.advanced.volume.sources,edit.advanced.volume.sources);
delete native.assets[0].emberWorkspace;const filtered=importNative(native).assets[0].state;assert.ok(filtered.nodes.some(n=>n.op==='gaussian'));assert.ok(readState(filtered));
const many={format:'maxvfx-project',version:7,assets:[{id:'multi',kind:'texture',name:'two',generator:'graph.texture',graph:{nodes:[{id:'n',op:'gen',gen:'tex.glow',params:{}},{id:'one',op:'output',params:{}},{id:'two',op:'output',params:{suffix:'_B'}}],links:[{from:'n',to:'one',input:'in'},{from:'n',to:'two',input:'in'}]}}]};
const both=importNative(many);both.assets[1].state.nodes[0].value=12;
const branches=saveNative(both);assert.equal(branches.assets.length,1);assert.equal(branches.assets[0].graph.nodes.filter(n=>n.op==='output').length,2);
const globalState=defaults();globalState.nodes.push({op:'swirl',a:0,b:0,value:4,keys:[]});const whole=renderTexture(globalState,24,.24,70);
assert.deepEqual(renderTexture(globalState,24,.24,70,22,17),whole.slice(22*96,39*96));
console.log('PASS native v7 fields, opaque preservation, externally edited file, editable paths, easing, animated colour, multi-emitter smoke/liquid, filters and band continuity');
