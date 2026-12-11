import {procedural,settingsFor} from './procedural.mjs';
import {saveVolume} from './native-volume.mjs';
import {multiOps,multiSettings} from './multi-texture.mjs';
import {mapFilters,mapSettings} from './map-filters.mjs';
import {nativeLayerAsset} from './layer-native.mjs';
import {encode} from 'fast-png';
import {tex,mesh,importNative} from './native-project.mjs';
import {fieldMap,filterFields,blendModes,fingerprint} from './native-fields.mjs';
import {renderTexture} from './texture.mjs';
import {assetGeometry,meshArrays} from './combine.mjs';
import {knot} from './spline.mjs';

const id=prefix=>prefix+crypto.randomUUID().replaceAll('-','');
const base64=bytes=>{let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(raw);};
const reverse=(map,value)=>Object.keys(map).find(k=>map[k]===value&&!['normal','flowmap','fluid','liquid'].includes(k));
const textureOptions=s=>({width:s.size,height:s.outputHeight||s.size,supersample:s.aa,padding:s.padding,compression:s.advanced.image.dds,mips:s.advanced.image.mips});
function flipbook(s){const cols=Math.min(s.frames,s.columns||Math.ceil(Math.sqrt(s.frames)));return {includeEnd:!!s.includeEnd,frames:s.frames,cols,rows:Math.ceil(s.frames/cols),fps:s.frames/s.seconds};}
function link(from,to,input){return {id:id('l'),from,to,input};}
export function addMesh(root,s){
  const g=assetGeometry(s);let arrays;try{arrays=meshArrays(g);}finally{g.dispose();}
  const {pos,uv,color}=arrays,n=pos.length/3,buffer=new ArrayBuffer(16+(color?28:24)*n),view=new DataView(buffer);
  view.setUint32(0,0x4d564d31);view.setUint32(4,n,true);view.setUint32(8,n,true);
  if(color)view.setUint32(12,1,true);
  let p=16;for(const attr of [pos,uv])for(const v of attr){view.setFloat32(p,v,true);p+=4;}
  if(color)for(const c of color)view.setUint8(p++,Math.max(0,Math.min(255,Math.round(255*c))));
  for(let i=0;i<n;i++,p+=4)view.setUint32(p,i,true);
  const data=base64(new Uint8Array(buffer)),key='msh_'+fingerprint(data);(root.meshes??={})[key]={name:'Mesh',data};return key;
}
function imageId(root,uri,w,h){
  const [prefix,data]=uri.split(','),mime=prefix.slice(5,prefix.indexOf(';')),key='img_'+fingerprint(data);
  (root.images??={})[key]={name:'Image',mime,width:w,height:h,data};return key;
}
function splineGraph(s){
  const n=id('n'),body=id('n'),out=id('n'),points=s.points.map((p,i)=>{
    const h=s.handles?.[i]||knot(s.points,i,s.form==='lathe'?'c':'s');return [...p,h.type,...(['b','k'].includes(h.type)?[...h.i,...h.o]:[])];
  });
  return {nodes:[{id:n,op:'m.line',x:0,y:0,params:{spline:JSON.stringify([[Number(s.closed),points]]),plane:'xy',steps:s.segments}},{id:body,op:s.form==='lathe'?'m.lathe':'m.renderable',x:240,y:0,params:{segments:s.segments,thickness:2*s.radius}},{id:out,op:'m.output',x:480,y:0,params:{}}],links:[link(n,body,'in'),link(body,out,'in')]};
}
function storedTrack(target,key,track){
  return {id:id('t'),target,key,mute:!!track.muted,keys:track.keys.map(([t,v,ease])=>({t,v,ease:ease||track.interpolation||'linear'}))};
}
function textureAsset(root,s,raw){
  const nodes=[],links=[],tracks=[],owned=new Set(),ids=s.nodes.map(n=>n.nativeId||id('n'));
  function track(target,key,tr){if(!key)return;owned.add(target+'/'+key);if(tr?.keys?.length)tracks.push(storedTrack(target,key,tr));}
  for(const [i,entry] of s.nodes.entries()){
    const key=entry.op,prior=raw?.graph?.nodes?.find(n=>n.id===ids[i]),filter=filterFields[key],mode=blendModes.indexOf(key);
    const node={...prior,id:ids[i],x:entry.xy?.[0]??prior?.x??(i%4)*180,y:entry.xy?.[1]??prior?.y??Math.floor(i/4)*90,params:{...prior?.params}};
    const p=node.params,target='node:'+node.id;
    if(key==='output'){node.op='output';links.push(link(ids[entry.a],node.id,'in'));}
    else if(Object.hasOwn(multiOps,key)){
      node.op=key==='maskedBlend'?'blend':key;Object.assign(p,multiSettings(key,entry.multiSettings));
      for(const [port,idx] of Object.entries(entry.inputs||{}))links.push(link(ids[idx],node.id,port));
    }else if(filter){
      node.op=filter[0];if(Object.hasOwn(mapFilters,key))Object.assign(p,mapSettings(key,entry.mapSettings));if(filter[2])p.b_type=filter[2];if(filter[1])p[filter[1]]=key==='invert'?true:key==='extract'?'rgba'[Math.min(3,Math.round(entry.value))]:entry.value;
      links.push(link(ids[entry.a],node.id,'in'));
    }else if(mode>=0||key==='dissolve'){
      node.op=key==='dissolve'?'dissolve':'blend';p.mode=String(mode);p.opacity=entry.layerDisabled?0:entry.value;if(key==='distortRG')p.distort=entry.distort??.05;if(key==='dissolve')p.dis_amount=entry.value;
      links.push(link(ids[entry.a],node.id,key==='dissolve'?'in':'a'),link(ids[entry.b],node.id,key==='dissolve'?'erosion':'b'));
    }else{
      const native=prior?.gen&&tex[prior.gen.split('.')[1]]===key?prior.gen.split('.')[1]:reverse(tex,key);
      node.op='gen';node.gen='tex.'+(native||'image');p.seed=s.seed;p.out_colorB=entry.tint||s.color;if(entry.tintTrack)track(target,'out_colorB',entry.tintTrack);
      if(native==='image'&&(entry.imageUri||s.inputImage)){
        const pixels=entry.imageUri?s.graphPixels?.get(entry.imageUri):s.imagePixels;
        p.image=imageId(root,entry.imageUri||s.inputImage,pixels?.width||s.size,pixels?.height||s.size);
      }
      if(!native){const w=s.size,h=s.outputHeight||w,pixels=renderTexture({...s,nodes:[entry],imagePixels:s.imagePixels},w,0,h);
        p.image=imageId(root,'data:image/png;base64,'+base64(encode({width:w,height:h,channels:4,data:new Uint8Array(pixels.buffer)})),w,h);p.out_color='original';
      }
      if(procedural(key))Object.assign(p,settingsFor(key,entry.materialParams));
      if(native)p[fieldMap(key).value]=entry.value;
    }
    for(const [k,tr] of Object.entries(entry.effectTracks||{}))track(target,k,tr);
    const mapping=fieldMap(key);track(target,mapping.value,entry);
    for(const [field,tr] of Object.entries(entry.tracks||{})){if(!mapping[field])continue;p[mapping[field]]=tr.value;track(target,mapping[field],tr);}
    nodes.push(node);
  }
  if(nodes.at(-1).op!=='output'){const last=nodes.at(-1),out={id:id('n'),op:'output',x:last.x+180,y:last.y,params:{suffix:''}};nodes.push(out);links.push(link(last.id,out.id,'in'));}
  const source=nodes.find(n=>n.op==='gen');if(source&&s.colorTrack)track('node:'+source.id,'out_colorB',s.colorTrack);
  const remaining=(raw?.anim?.tracks||[]).filter(t=>!owned.has(t.target+'/'+t.key));
  return {generator:'graph.texture',kind:'texture',graph:{nodes,links},params:{},anim:{...raw?.anim,tracks:[...remaining,...tracks]}};
}
// Patch supported fields on the original nodes to retain unrelated layers, parameters and tracks.
function patchTexture(record,s,old){
  if(!old||s.nodes.length!==old.nodes.length||s.nodes.some((n,i)=>{const p=old.nodes[i];return n.imageUri!==p.imageUri||n.op!==p.op||n.a!==p.a||n.b!==p.b||n.nativeId!==p.nativeId||fingerprint(n.inputs??{})!==fingerprint(p.inputs??{});}))return false;
  const graph=record.graph?structuredClone(record.graph):null;
  if(record.layers)record.layers=structuredClone(record.layers);if(record.grade)record.grade=structuredClone(record.grade);if(record.dissolve)record.dissolve=structuredClone(record.dissolve);
  const anim=structuredClone(record.anim||{tracks:[]});anim.tracks??=[];
  function updateTrack(target,key,next,before){
    if(!key||fingerprint(next??null)===fingerprint(before??null))return;
    const i=anim.tracks.findIndex(t=>t.target===target&&t.key===key);
    if(next?.keys?.length){
      const t=storedTrack(target,key,next);if(i<0)anim.tracks.push(t);else anim.tracks[i]={...anim.tracks[i],...t,id:anim.tracks[i].id||t.id};
    }else if(i>=0)anim.tracks.splice(i,1);
  }
  for(const [i,n] of s.nodes.entries()){
    const before=old.nodes[i],rawNode=n.nativeId?graph?.nodes?.find(v=>v.id===n.nativeId):null;
    if(n.nativeId&&!rawNode)return false;
    const target=n.nativeTarget||(rawNode?'node:'+n.nativeId:'base'),layer=target.startsWith('layer:')||target.startsWith('blend:')?record.layers?.find(l=>l.id===target.slice(6)):null;
    if(target.startsWith('blend:')){if(layer)layer.opacity=n.value;continue;}
    const holder=rawNode||layer||(target==='grade'?record.grade:target==='dissolve'?record.dissolve:record);
    if(!holder)return false;const params={...holder.params},mapping=fieldMap(n.op);
    if(procedural(n.op)&&fingerprint(n.materialParams??null)!==fingerprint(before.materialParams??null)){
      Object.assign(params,settingsFor(n.op,n.materialParams));params[mapping.value]=n.value;
    }
    if(Object.hasOwn(multiOps,n.op))Object.assign(params,multiSettings(n.op,n.multiSettings));
    if(Object.hasOwn(mapFilters,n.op))Object.assign(params,mapSettings(n.op,n.mapSettings));
    if(n.value!==before.value&&n.op!=='equalize')params[mapping.value]=n.value;
    if(s.seed!==old.seed)params.seed=s.seed;
    if(s.color!==old.color)params.out_colorB=s.color;
    if(n.tint!==before.tint&&n.tint)params.out_colorB=n.tint;if(n.tintTrack||before.tintTrack)updateTrack(target,'out_colorB',n.tintTrack,before.tintTrack);
    if(i===0)updateTrack(target,'out_colorB',s.colorTrack,old.colorTrack);
    for(const k of new Set([...Object.keys(n.effectTracks||{}),...Object.keys(before.effectTracks||{})]))updateTrack(target,k,n.effectTracks?.[k],before.effectTracks?.[k]);
    updateTrack(target,mapping.value,n,before);
    for(const field of new Set([...Object.keys(n.tracks||{}),...Object.keys(before.tracks||{})])){
      const key=mapping[field],tr=n.tracks?.[field],was=before.tracks?.[field];if(!key)continue;
      if(tr&&tr.value!==was?.value)params[key]=tr.value;updateTrack(target,key,tr,was);
    }
    holder.params=params;if(rawNode&&n.xy&&fingerprint(n.xy)!==fingerprint(before.xy)){rawNode.x=(rawNode.x||0)+n.xy[0]-(before.xy?.[0]||0);rawNode.y=(rawNode.y||0)+n.xy[1]-(before.xy?.[1]||0);}
  }
  if(graph)record.graph=graph;record.anim=anim;return true;
}
function projectAsset(root,a,raw,prior){
  const s=a.state,orig=prior?.state;
  const record={...(raw||{}),id:raw?.id||id('a'),name:a.name};delete record.emberWorkspace;
  if(orig&&fingerprint(s)===fingerprint(orig)&&a.view===prior.view){
    if(a.name===prior.name)return raw;
    const renamed={...raw,name:a.name};if(renamed.emberWorkspace){delete renamed.emberWorkspace;renamed.emberWorkspace={...raw.emberWorkspace,signature:fingerprint(renamed)};}return renamed;
  }
  const same=(...keys)=>orig&&keys.every(k=>fingerprint(s[k]??null)===fingerprint(orig[k]??null));
  const view=a.view||'texture',isMesh=['mesh','fracture'].includes(view);
  if(view==='volume'){
    const v=s.advanced.volume;record.kind='texture';record.generator=v.type==='liquid'?'tex.liquid':'tex.fluid';
    record.params=saveVolume(v,record.params,s.color);record.params.seed=s.seed;
    if(v.nativeVolume&&v.type!=='liquid'&&v.sources.length)record.params.ex=v.sourceX+v.sources.at(-1).x-1;
    if(v.sources.length)record.params.spread=2*Math.hypot(v.sources[0].x-v.sourceX,v.sources[0].y-v.sourceY);
  }else if(isMesh){
    record.kind='mesh';
    if(!same('form','modifiers','meshOutput','points','handles','closed','radius','segments','advanced','imported','meshNetwork')||!raw){
      const dims=s.advanced.dimensions,plain=!s.modifiers.length&&dims.width===1&&dims.height===1&&dims.depth===1;
      if(plain&&s.meshNetwork){record.generator='graph.mesh';record.graph=structuredClone(s.meshNetwork.graph);record.params={};root.meshes={...root.meshes,...s.meshNetwork.meshes};}
      else if(plain&&['spline','lathe'].includes(s.form)){record.generator='graph.mesh';record.graph=splineGraph(s);record.params={};}
      else{record.generator='mesh.imported';record.params={mesh:addMesh(root,s)};delete record.graph;}
    }
  }else{
    record.kind='texture';
    if(!same('nodes','color','colorTrack','seed','inputImage')||raw?.kind==='mesh'||!raw){
      const layers=a.layerView&&!a.graphView?nativeLayerAsset(s,orig,raw,()=>textureAsset(root,s,raw)):null;
      if(layers){Object.assign(record,layers);delete record.graph;}
      else if(!raw||!same('inputImage')||!patchTexture(record,s,orig))Object.assign(record,textureAsset(root,s,raw));
    }
  }
  if(record.generator==='graph.texture'&&a.layerView&&!a.graphView&&s.nodes.length===1&&record.graph?.nodes.length===2){
    const generator=record.graph.nodes.find(n=>n.op==='gen');
    if(generator){record.generator=generator.gen;record.params={...generator.params};delete record.graph;
      if(record.anim?.tracks)record.anim.tracks=record.anim.tracks.map(tr=>tr.target==='node:'+generator.id?{...tr,target:'base'}:tr);
    }
  }
  if(view==='texture'&&(!same('wrap')||s.wrap)){
    if(record.graph?.nodes)for(const n of record.graph.nodes){if(n.op==='gen')n.params={...n.params,d_wrap:!!s.wrap};}
    else record.params={...record.params,d_wrap:!!s.wrap};
  }
  if(record.kind==='texture'){record.texExport={...raw?.texExport,...textureOptions(s)};record.flipbook={...raw?.flipbook,...flipbook(s)};}
  record.emberWorkspace={signature:fingerprint(record),state:s,view,graphView:!!a.graphView,layerView:!!a.layerView,preferredFormat:a.preferredFormat};
  return record;
}
export function saveNative(project){
  const original=project.nativeBase,root=original?structuredClone(original):{format:'maxvfx-project',version:7,name:'Ember Workbench',assets:[]};
  if(project.name)root.name=project.name;
  function convert(assets,source){
    let old=[];if(source?.assets?.length){try{old=importNative({...source,snapshots:[]}).assets;}catch{}}
    const result=[],handled=new Set();
    for(const [index,raw] of (source?.assets||[]).entries()){
      const was=old.filter(a=>a.nativeRef?.index===index),group=assets.filter(a=>a.nativeRef?.index===index);
      if(!was.length){result.push(raw);continue;}
      if(!group.length)continue;
      if(was.length===1&&group.length===1){result.push(projectAsset(root,group[0],raw,was[0]));handled.add(group[0]);continue;}
      group.forEach(a=>handled.add(a));
      const same=was.length===group.length&&group.every(a=>{
        const p=was.find(e=>e.nativeRef.ordinal===a.nativeRef.ordinal);return p&&p.name===a.name&&fingerprint(p.state)===fingerprint(a.state);
      });
      if(same){result.push(raw);continue;}
      const merged=structuredClone(raw),g=merged.graph;
      const outputs=g.nodes.filter(n=>n.op==='output'),main=outputs.find(n=>!n.params?.suffix)||outputs[0],ordered=[main,...outputs.filter(n=>n!==main)];
      for(const p of was){
        const a=group.find(e=>e.nativeRef.ordinal===p.nativeRef.ordinal),out=ordered[p.nativeRef.ordinal];if(!out)continue;
        if(!a){g.nodes=g.nodes.filter(n=>n!==out);g.links=g.links.filter(l=>l.to!==out.id);continue;}
        if(out===main)merged.name=a.name;
        else if(a.name!==p.name)out.params={...out.params,suffix:a.name.startsWith(merged.name)?a.name.slice(merged.name.length):'_'+a.name};
        if(fingerprint(a.state)===fingerprint(p.state))continue;
        const replacement=textureAsset(root,a.state,raw),branch=replacement.graph,terminal=branch.nodes.at(-1);
        const ids=new Map(branch.nodes.map(n=>[n.id,n===terminal?out.id:id('n')]));
        g.nodes.push(...branch.nodes.filter(n=>n!==terminal).map(n=>({...n,id:ids.get(n.id)})));
        g.links=g.links.filter(l=>l.to!==out.id);g.links.push(...branch.links.map(l=>({...l,id:id('l'),from:ids.get(l.from),to:ids.get(l.to)})));
        merged.anim??={tracks:[]};merged.anim.tracks.push(...replacement.anim.tracks.filter(t=>t.target.startsWith('node:')&&ids.has(t.target.slice(5))).map(t=>({...t,id:id('t'),target:'node:'+ids.get(t.target.slice(5))})));
      }
      result.push(merged);
    }
    for(const a of assets)if(!handled.has(a))result.push(projectAsset(root,a,null,null));return result;
  }
  root.assets=convert(project.assets,original);
  const existing=original?.snapshots||[],current=project.snapshots||[];
  if(current.length){root.snapshots=[...existing];for(const snap of current){
    const match=existing.find(s=>s.name===snap.name);
    if(match)continue;
    root.snapshots.push({id:id('s'),name:snap.name,assets:convert(snap.data.assets,original)});
  }}
  return root;
}
