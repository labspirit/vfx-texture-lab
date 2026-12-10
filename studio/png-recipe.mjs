import {zlibSync} from 'three/addons/libs/fflate.module.js';
import {saveNative} from './native-save.mjs';
import {fingerprint} from './native-fields.mjs';
import {importNative} from './native-project.mjs';

const keyword='maxVFX-recipe',limit=12*1024*1024,encoder=new TextEncoder();
const signature=[137,80,78,71,13,10,26,10];
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function crc(data){let n=0xffffffff;for(const byte of data)n=crcTable[(n^byte)&255]^(n>>>8);return (n^0xffffffff)>>>0;}
function* chunks(png){
  if(!signature.every((v,i)=>png[i]===v))return;
  const view=new DataView(png.buffer,png.byteOffset,png.byteLength);
  for(let pos=8;pos+12<=png.length;){
    const len=view.getUint32(pos),end=pos+12+len;if(end>png.length)throw Error('PNG 청크가 잘렸습니다.');
    const type=String.fromCharCode(...png.subarray(pos+4,pos+8));
    yield {type,start:pos,end,data:png.subarray(pos+8,end-4),checksum:view.getUint32(end-4)};
    if(type==='IEND')return;pos=end;
  }
  throw Error('PNG 종료 청크가 없습니다.');
}
function ours(c){
  if(!['iTXt','tEXt','zTXt'].includes(c.type)||c.data[keyword.length]!==0)return false;
  return keyword===String.fromCharCode(...c.data.subarray(0,keyword.length));
}
async function inflate(data){
  if(data.length>limit)throw Error('레시피 크기 한도 초과');
  const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate')).getReader(),parts=[];let length=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>limit){await reader.cancel();throw Error('PNG 레시피가 12 MiB를 초과합니다.');}parts.push(value);}}finally{reader.releaseLock();}
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}
export async function readRecipe(png){
  for(const chunk of chunks(png)){
    if(!ours(chunk))continue;
    if(crc(png.subarray(chunk.start+4,chunk.end-4))!==chunk.checksum)throw Error('PNG 레시피 검사값 오류');
    let pos=keyword.length+1,compressed=false;
    if(chunk.type==='iTXt'){
      const flag=chunk.data[pos++],method=chunk.data[pos++];if(flag>1||method!==0)throw Error('PNG 레시피 압축 형식');compressed=flag===1;
      for(let i=0;i<2;i++){pos=chunk.data.indexOf(0,pos)+1;if(!pos)throw Error('잘못된 PNG 텍스트 필드');}
    }else if(chunk.type==='zTXt'){if(chunk.data[pos++]!==0)throw Error('PNG 레시피 압축 형식');compressed=true;}
    if(chunk.data.length-pos>limit)throw Error('PNG 레시피가 12 MiB를 초과합니다.');
    const data=compressed?await inflate(chunk.data.subarray(pos)):chunk.data.subarray(pos);
    const payload=JSON.parse(new TextDecoder(chunk.type==='iTXt'?'utf-8':'latin1').decode(data));
    if(payload.format!=='maxvfx-assets'||!Array.isArray(payload.assets)||!payload.assets.length||payload.assets.length>256)throw Error('지원하지 않는 PNG 레시피입니다.');
    return payload;
  }
  return null;
}
export function embedRecipe(png,recipe){
  const json=encoder.encode(JSON.stringify(recipe));if(json.length>limit)throw Error('PNG 레시피가 12 MiB를 초과합니다. 레시피 포함을 끄거나 .mvfx로 저장하세요.');
  const bytes=zlibSync(json),content=new Uint8Array(keyword.length+5+bytes.length);content.set(encoder.encode(keyword));content[keyword.length+1]=1;content.set(bytes,keyword.length+5);
  const encoded=new Uint8Array(content.length+12),view=new DataView(encoded.buffer);view.setUint32(0,content.length);encoded.set(encoder.encode('iTXt'),4);encoded.set(content,8);view.setUint32(encoded.length-4,crc(encoded.subarray(4,-4)));
  const parts=[png.subarray(0,8)];let complete=false;
  for(const c of chunks(png)){if(c.type==='IEND'){parts.push(encoded);complete=true;}if(!ours(c))parts.push(png.subarray(c.start,c.end));}
  if(!complete)throw Error('레시피 출력에는 PNG가 필요합니다.');
  const result=new Uint8Array(parts.reduce((sum,p)=>sum+p.length,0));let at=0;for(const p of parts){result.set(p,at);at+=p.length;}return result;
}
export function recipeFor(project){
  const selected=project.assets[project.active];if(!selected)throw Error('에셋을 선택하세요.');
  const native=saveNative({...project,snapshots:[]});
  const source=project.nativeBase?.assets[selected.nativeRef?.index];
  const loose=project.assets.filter(a=>!a.nativeRef);
  const root=native.assets.find(a=>source?.id&&a.id===source.id)||(loose.includes(selected)?native.assets.at(-loose.length+loose.indexOf(selected)):null)||native.assets.find(a=>a.name===selected.name);
  if(!root)throw Error('선택한 에셋을 레시피로 변환할 수 없습니다.');
  const byId=new Map(native.assets.map(a=>[a.id,a])),images={},meshes={},seen=new Set(),assets=[];
  function visit(a){
    if(seen.has(a.id))return;seen.add(a.id);
    const {emberWorkspace,...nativeFields}=a;
    JSON.stringify(nativeFields,(key,value)=>{if(typeof value==='string'){
      if(key!=='id'&&byId.has(value))visit(byId.get(value));
      if(Object.hasOwn(native.images||{},value))images[value]=native.images[value];
      if(Object.hasOwn(native.meshes||{},value))meshes[value]=native.meshes[value];
    }return value;});assets.push(a);
  }
  visit(root);return {format:'maxvfx-assets',version:1,roots:[root.id],assets,images,meshes};
}
export function importRecipe(payload){
  const data={...payload,format:'maxvfx-project',version:7};
  const project=importNative(data),roots=new Set(payload.roots||[]);
  return project.assets.sort((a,b)=>Number(roots.has(data.assets[b.nativeRef.index].id))-Number(roots.has(data.assets[a.nativeRef.index].id)));
}

export function mergeRecipe(base,payload){
  const next=base||{format:'maxvfx-project',version:7,assets:[]};
  const rename=new Map(),existing=new Set(next.assets.map(a=>a.id)),resourceNames=new Map();
  for(const a of payload.assets)if(existing.has(a.id))rename.set(a.id,'a'+crypto.randomUUID());
  for(const kind of ['images','meshes']){
    const stored=next[kind]||{};
    for(const [id,data] of Object.entries(payload[kind]||{}))if(Object.hasOwn(stored,id)&&JSON.stringify(stored[id])!==JSON.stringify(data)){
      const key=kind+'-'+crypto.randomUUID();rename.set(id,key);resourceNames.set(id,key);
    }
  }
  function remap(item,key){
    if(typeof item==='string')return ['name','label','suffix'].includes(key)?item:rename.get(item)||item;
    if(Array.isArray(item))return item.map(v=>remap(v,''));
    if(item&&typeof item==='object')return Object.fromEntries(Object.entries(item).map(([k,v])=>[resourceNames.get(k)||k,remap(v,k)]));
    return item;
  }
  const raw=payload.assets.map(record=>{
    if(!rename.size)return record;
    const {emberWorkspace,...body}=record,newBody=remap(body,'');
    if(emberWorkspace?.signature===fingerprint(body))newBody.emberWorkspace={...remap(emberWorkspace,''),signature:fingerprint(newBody)};
    return newBody;
  });
  const imported={...payload,assets:raw,roots:(payload.roots||[]).map(id=>rename.get(id)||id)};
  for(const key of ['images','meshes'])imported[key]=Object.fromEntries(Object.entries(payload[key]||{}).map(([id,data])=>[resourceNames.get(id)||id,data]));
  const items=importRecipe(imported);
  for(const a of items)a.nativeRef={...a.nativeRef,index:a.nativeRef.index+next.assets.length};
  return {items,base:{...next,assets:[...next.assets,...raw],images:{...next.images,...imported.images},meshes:{...next.meshes,...imported.meshes}}};
}
