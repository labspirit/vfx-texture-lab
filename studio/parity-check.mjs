import assert from 'node:assert/strict';
import {encode} from 'fast-png';
import {silhouette} from './silhouette.mjs';
import {defaults,readState} from './state.mjs';
import {renderTexture,operations,compositeOps,valueAt} from './texture.mjs';
import {connect} from './graph.mjs';
import {encodeDDS} from './dds.mjs';
import {flowMap,cropAlpha} from './fields.mjs';
import {processImage} from './image-lab.mjs';
import {geometry,deform} from './geometry.mjs';
import {primitives,mapUV,lod} from './mesh-tools.mjs';
import {createVolume,projectVolume} from './volume.mjs';
import {importNative} from './native-project.mjs';
const s=defaults();
const base=renderTexture(s,32,0);for(let i=0;i<base.length;i+=4)assert.equal(base[i],base[i+2]);
assert.equal(readState({...s,color:'#127b33'}).color,'#127b33');
for(const op of operations.filter(o=>!compositeOps.has(o)&&o!=='image')){
  const bytes=renderTexture({...s,nodes:[{op,value:3,keys:[],a:0,b:0}]},29,.2);
  assert.ok(bytes.some((n,i)=>i%4===3&&n>0),op);
}
const high=renderTexture(s,32,0,32,0,32,16);assert.ok(high.some(x=>x%257!==0));
const nodes=['noise','ring','add','multiply'].map((op,i)=>({op,value:1,a:0,b:i?1:0,keys:[]}));
connect(nodes,2,3,'a');assert.equal(nodes[3].a,2);assert.throws(()=>connect(nodes,3,2,'b'));
const track={value:4,keys:[[0,1],[1,3]],interpolation:'step'};assert.equal(valueAt(track,.5),1);assert.equal(valueAt({...track,muted:true},.5),4);
const flow=s.advanced.flow,map=flowMap(base,32,32,flow,[]),paint=flowMap(base,32,32,flow,[[.51,.51,-1,0,.2]]);
assert.notDeepEqual(map,paint);
const source={width:2,height:1,data:new Uint8Array([255,0,255,255,18,27,36,255])};
const keyed=processImage(source,{...s.advanced.source,remove:'color',keyColor:'#ff00ff'});
assert.equal(keyed.data[3],0);assert.equal(cropAlpha(keyed.data,2,1,0).w,1);
for(const mode of ['rgba','bc1','bc3','bc7']){
  const d=encodeDDS(base,32,32,mode,true),h=new DataView(d.buffer);assert.equal(h.getUint32(28,true),6);assert.equal(h.getUint32(4,true),124);
  if(mode==='bc7'){assert.equal(h.getUint32(128,true),98);assert.equal(d[148]&127,64);}
}
for(const form of Object.keys(primitives)){const g=geometry({...s,form});assert.ok(g.attributes.position.count>3,form);g.dispose();}
const sphere=geometry({...s,form:'sphere'}),lod1=await lod(sphere,.5);assert.ok(lod1.index.count<sphere.index.count);
const old=sphere.attributes.uv.getX(1);s.advanced.uv.flipU=true;mapUV(sphere,s);assert.ok(Math.abs(old+sphere.attributes.uv.getX(1)-1)<1e-5);
const cut=deform(geometry({...s,form:'box'}),[{type:'cut',amount:.65}]);assert.ok(cut.attributes.position.count>24);
const converted=importNative({format:'maxvfx-project',version:7,assets:[{name:'flow',generator:'tex.smokeWarp',params:{seed:7,flowScale:2.5},texExport:{width:2048,height:1024,compression:'bc7'}},{name:'unknown',generator:'custom'}]});
assert.equal(readState(converted.assets[0].state).size,2048);assert.match(converted.report,/unknown/);
const cutout=silhouette(new Uint8Array([0,0,0,255]),1,64,.15);assert.equal(cutout.pos.length,108);assert.equal(cutout.uv.length,72);
assert.throws(()=>silhouette(new Uint8Array(4),1,0,.2));
const meshBytes=Buffer.alloc(88);meshBytes.write('MVM1');meshBytes.writeUInt32LE(3,4);meshBytes.writeUInt32LE(3,8);
[0,0,0,1,0,0,0,1,0,0,0,1,0,0,1].forEach((v,i)=>meshBytes.writeFloatLE(v,16+i*4));
[0,1,2].forEach((v,i)=>meshBytes.writeUInt32LE(v,76+i*4));
const modelGraph={nodes:[{id:'m',op:'m.gen',gen:'mesh.box'},{id:'x',op:'m.xform',params:{mx:4}},{id:'a',op:'m.merge'},{id:'o',op:'m.output'}],links:[{from:'m',to:'x',input:'in'},{from:'m',to:'a',input:'a'},{from:'x',to:'a',input:'b'},{from:'a',to:'o',input:'in'}]};
const assembled=importNative({format:'maxvfx-project',assets:[{generator:'graph.mesh',graph:modelGraph}]}).assets[0].state.imported;
assert.equal(assembled.pos.length,216);assert.equal(Math.max(...assembled.pos),5);
const fixture=importNative({format:'maxvfx-project',meshes:{test:{data:meshBytes.toString('base64')}},assets:[
  {generator:'mesh.imported',params:{mesh:'test'}},{generator:'mesh.gimmick',params:{shape:'urn'}},{generator:'tex.liquid'},
  {generator:'graph.texture',graph:{nodes:[{id:'a',op:'gen',gen:'tex.ring'},{id:'b',op:'gen',gen:'tex.smoke'},{id:'c',op:'blend',params:{mode:'2'}},{id:'o',op:'output'}],links:[{from:'a',to:'c',input:'a'},{from:'b',to:'c',input:'b'},{from:'c',to:'o',input:'in'}]}}]});
const multiple=importNative({format:'maxvfx-project',assets:[{name:'빛',generator:'graph.texture',graph:{nodes:[{id:'a',op:'gen',gen:'tex.glow'},{id:'b',op:'gen',gen:'tex.normal'},{id:'o',op:'output'},{id:'n',op:'output',params:{suffix:'_N'}}],links:[{from:'a',to:'o',input:'in'},{from:'b',to:'n',input:'in'}]}}],snapshots:[{name:'이전',assets:[{generator:'mesh.box'}]}]});
assert.equal(multiple.assets[1].name,'빛_N');assert.equal(multiple.assets[1].preferredFormat,'normal');assert.equal(multiple.snapshots[0].data.assets[0].state.form,'box');
const nativeTex='aura auraBeam beam bolt caustics cells digital emitter fire flare flowmap fluid glow glyphs gradient grain image lensflare lightning liquid material normal pathEmitter pattern perlin pyramidGrid rays ring saber shape sigil smoke smokeRamp smokeWarp smokeWisp solid splash streakFlow trail voronoi voronoiFacet vshape warpLines weave'.split(' ');
const nativeMesh='box cross disc fragments gimmick helix imported plane ribbon ring slash sphere sweep torus tube uiBar uiOutline uiPolygon uiRadial uiRect uiRing'.split(' ');
for(const [kind,ids] of [['tex',nativeTex],['mesh',nativeMesh]])for(const id of ids){
  const a=importNative({format:'maxvfx-project',assets:[{generator:kind+'.'+id,params:{image:'test',mesh:'test'}}],images:{test:{mime:'image/png',data:Buffer.from(encode({width:1,height:1,channels:4,data:new Uint8Array([128,128,128,255])})).toString('base64')}},meshes:{test:{data:meshBytes.toString('base64')}}}).assets[0];
  assert.ok(readState(a.state),kind+'.'+id);
}
assert.deepEqual(fixture.assets[0].state.imported.normal,[0,0,1,0,0,1,0,0,1]);assert.equal(fixture.assets[1].state.form,'urn');assert.equal(fixture.assets[2].view,'volume');assert.equal(fixture.assets[3].state.nodes.at(-1).op,'add');
for(const type of ['smoke','fire','liquid']){
  const cfg={...s.advanced.volume,type,grid:'20'},frames=createVolume(cfg,31);
  const first=projectVolume(frames.at(0),0,s.color,true),next=projectVolume(frames.at(.35),15,s.color,true);
  assert.ok(first.out.some((v,i)=>i%4===3&&v>0),type);assert.notDeepEqual(first.out,next.out);
  assert.notDeepEqual(next.planes[0],next.planes[1]);assert.ok(next.planes[2].some((v,i)=>i%4===1&&v!==128));
}
console.log('PASS grayscale, texture generators, 16-bit precision, graph, timeline, flow, chroma key, DDS mips, primitives, UVs, LOD, CSG, .mvfx conversion and 3D bake fields');
