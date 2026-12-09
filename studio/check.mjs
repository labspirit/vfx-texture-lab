import assert from 'node:assert/strict';
import * as T from 'three';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {defaults,readState} from './state.mjs';
import {geometry,splitMesh,bake,pose} from './geometry.mjs';
import {meshFile} from './exports.mjs';
import {renderTexture,encodeImage} from './texture.mjs';
const state=defaults();
assert.deepEqual(readState(JSON.parse(JSON.stringify(state))),state);
assert.throws(()=>readState({...state,frames:NaN}));
for(const form of ['lathe','loft','spline','box']){
  const g=geometry({...state,form});assert.ok(g.attributes.position.count>=8);
  assert.ok(g.attributes.position.array.every(Number.isFinite));
}
const pieces=splitMesh(geometry({...state,form:'box'}),6,23);
assert.equal(pieces.length,6);
for(const p of pieces){p.animated=true;p.geometry.computeBoundingBox();}
bake(pieces,2,23);assert.ok(pose(pieces[0],1).q.angleTo(new T.Quaternion())>.01);
const fbx=await meshFile(pieces,new T.MeshStandardMaterial(),'fbx',8,2);
const encoded=new TextEncoder().encode(fbx);
const reloaded=new FBXLoader().parse(encoded.buffer,'');
assert.equal(reloaded.children.filter(x=>x.isMesh).length,6);
assert.equal(reloaded.animations.length,1);assert.equal(reloaded.animations[0].tracks.length,12);
assert.ok(reloaded.animations[0].duration>1.99);
for(const mesh of reloaded.children.filter(x=>x.isMesh)){assert.ok(mesh.geometry.attributes.uv);assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));}
const image=renderTexture(state,64,0);assert.ok(image.some((v,i)=>i%4===3&&v>0));
assert.equal((await encodeImage(image,64,'tga')).length,18+64*64*4);
assert.equal((await encodeImage(image,64,'dds')).length,128+64*64*4);
assert.equal(new DataView((await encodeImage(image,64,'exr')).buffer).getUint32(0,true),20000630);
console.log('PASS geometry, split, FBX animation and UV roundtrip, project validation, texture and file headers');

