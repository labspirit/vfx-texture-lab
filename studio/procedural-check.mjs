import {editLayers} from './layer-stack.mjs';
import {seams} from './tiling.mjs';
import assert from 'node:assert/strict';
import {makeAsset} from './templates.mjs';
import {modules,settingsFor,sampler,tiling,primaryKey} from './procedural.mjs';
import {renderTexture} from './texture.mjs';
import {readState} from './state.mjs';
import {saveNative} from './native-save.mjs';
import {importNative} from './native-project.mjs';

const render=(s,t=0)=>renderTexture(s,64,t,40);
for(const op of Object.keys(modules)){
  const asset=makeAsset(op,op),state=asset.state,node=state.nodes[0];
  const p=node.materialParams=settingsFor(op,{...node.materialParams,d_repX:2,d_repY:3,d_offX:-.19,d_rotSafe:'90',out_colorB:'#74beee'});
  state.wrap=true;
  const key=primaryKey(op);p[key]=node.value=op==='checker'?10:5;
  for(const angle of Object.keys(tiling.find(f=>f.key==='d_rotSafe').choices)){
    const sample=sampler(op,{...p,d_rotSafe:angle},19,.37);
    for(let i=0;i<12;i++){
      const x=(i+.36)/14,y=(i+.17)/13;
      for(const [dx,dy] of [[1,0],[0,-1],[1,1]]){
        assert.ok(Math.abs(sample(x,y)-sample(x+dx,y+dy))<1e-8,op+' seam '+angle);
      }
    }
  }
  const a=render(state);
  if(op!=='checker'&&op!=='pyramidGrid')assert.notDeepEqual(a,render({...state,seed:33}),op+' seed');
  if(op==='caustics'){assert.notDeepEqual(a,render(state,.3));assert.deepEqual(a,render(state,1));}
  if(op==='fbm'){p.octaves=1;assert.notDeepEqual(a,render(state));p.octaves=5;}
  for(const depth of [8,16]){
    const band=renderTexture(state,64,0,40,11,17,depth);
    assert.deepEqual(band,renderTexture(state,64,0,40,0,40,depth).slice(11*256,28*256));
  }
  assert.deepEqual(a,render(readState(state)));
  const doc=saveNative({assets:[asset],snapshots:[],active:0}),saved=doc.assets[0];
  delete saved.emberWorkspace;
  assert.ok(saved.generator.startsWith('tex.')&&saved.generator!=='tex.image'&&!doc.images,op);
  assert.equal(saved.params[key],node.value);assert.equal(saved.params.d_wrap,true);
  const project=importNative(doc),next=project.assets[0].state;
  assert.deepEqual(render(next),a,op+' reload');
  next.nodes[0].materialParams.d_repX=4;
  const edited=saveNative(project);delete edited.assets[0].emberWorkspace;
  assert.equal(edited.assets[0].params.d_repX,4);
  assert.deepEqual(render(importNative(edited).assets[0].state),render(next));
  assert.notDeepEqual(a,render(next),op+' repeat edit');
}
const testTile=makeAsset('tile','fbm').state;
testTile.nodes[0].materialParams.warp=.3;
assert.deepEqual(seams(renderTexture(testTile,256,0),256,256),[]);
const ramp=Uint8ClampedArray.from({length:64*64*4},(_,i)=>i%4===3?255:Math.floor(i/4)%64*4);
assert.deepEqual(seams(ramp,64,64),['가로']);
const layered=makeAsset('layered','fbm');
layered.state.nodes=editLayers(layered.state.nodes,'add',0,{op:'cracks',blend:'multiply'});
assert.equal(layered.state.nodes[1].value,6);
layered.state.nodes[1].materialParams.type='crystal';
const layers=saveNative({assets:[layered],active:0,snapshots:[]});delete layers.assets[0].emberWorkspace;
assert.equal(layers.assets[0].layers[0].generator,'tex.cells');
assert.deepEqual(render(importNative(layers).assets[0].state),render(layered.state));
const graph=makeAsset('branches','fbm');graph.graphView=true;graph.layerView=false;
graph.state.nodes.push(makeAsset('cells','voronoi').state.nodes[0],{op:'multiply',a:0,b:1,value:1,keys:[]});
graph.state.nodes[0].effectTracks={warp:{value:0,keys:[[0,0],[1,1]]}};
const native=saveNative({assets:[graph],snapshots:[],active:0});delete native.assets[0].emberWorkspace;
assert.deepEqual(native.assets[0].graph.nodes.slice(0,2).map(n=>n.gen),['tex.perlin','tex.voronoi']);
const back=importNative(native).assets[0].state;
assert.notDeepEqual(render(back),render(back,.5));assert.deepEqual(render(back,.5),render(graph.state,.5));
console.log('PASS periodic generators, rotated rectangular tiles, seed, octaves, loop, animated graph, strip exports, native-only edit and reopen');
