// Runtime image bank. Preset files embed only referenced originals, once per hash.
globalThis.VKFXImages=(()=>{
 const assets=new Map();
 let db;
 const ready=new Promise(resolve=>{
  try{
   const req=indexedDB.open('vkfx-images-v1',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('images',{keyPath:'id'});
   req.onerror=req.onblocked=()=>resolve();
   req.onsuccess=()=>{
    db=req.result;
    const all=db.transaction('images').objectStore('images').getAll();
    all.onerror=()=>resolve();
    all.onsuccess=()=>{for(const item of all.result)if(!assets.has(item.id))assets.set(item.id,item);resolve();};
   };
  }catch{resolve();}
 });
 function save({id,name,blob}){
  return new Promise(resolve=>{
   if(!db)return resolve(false);
   try{
    const transaction=db.transaction('images','readwrite');
    transaction.oncomplete=()=>resolve(true);
    transaction.onabort=transaction.onerror=()=>resolve(false);
    transaction.objectStore('images').put({id,name,blob});
   }catch{resolve(false);}
  });
 }
 function checkSize(w,h){
  if(!w||!h||w>4096||h>4096)throw Error('이미지는 가로·세로 최대 4096px입니다.');
 }
 // TGA true color and grayscale, uncompressed or RLE. Normalize the origin.
 function decodeTGA(bytes){
  const header=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const type=bytes[2],depth=bytes[16],gray=type===3||type===11;
  if(bytes[1]||![2,3,10,11].includes(type)||(gray?depth!==8:![24,32].includes(depth))||(bytes[17]&192))
   throw Error('지원하는 TGA는 8비트 흑백 또는 24/32비트 컬러입니다.');
  const width=header.getUint16(12,true),height=header.getUint16(14,true);
  checkSize(width,height);
  const count=width*height,data=new Uint8Array(count*4);
  let pos=18+bytes[0],i=0;
  while(i<count){
   const code=type>=10?bytes[pos++]:0,run=1+(code&127);
   if(i+run>count)throw Error('TGA 픽셀 개수 오류');
   for(let j=0;j<run;j++,i++){
    if(pos+depth/8>bytes.length)throw Error('TGA 픽셀 데이터가 부족합니다.');
    let x=i%width,y=Math.floor(i/width);
    if(bytes[17]&16)x=width-1-x;
    if(!(bytes[17]&32))y=height-1-y;
    const p=4*(y*width+x);
    data[p]=bytes[pos+(gray?0:2)];data[p+1]=bytes[pos+(gray?0:1)];
    data[p+2]=bytes[pos];data[p+3]=depth===32?bytes[pos+3]:255;
    if(!(code&128)||j===run-1)pos+=depth/8;
   }
  }
  return {width,height,data};
 }
 async function decode(item){
  if(!item)throw Error('이미지가 없습니다. 원본을 다시 불러오세요.');
  if(!item.bitmap){
   const bitmap=await createImageBitmap(item.blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'});
   checkSize(bitmap.width,bitmap.height);
   item.bitmap=bitmap;
  }
  return item;
 }
 async function register(blob,name,expected){
  if(blob.size>32*1024*1024)throw Error('이미지 한 장은 32MB까지 지원합니다.');
  const bytes=new Uint8Array(await blob.arrayBuffer());
  const magic=String.fromCharCode(...bytes.subarray(0,12));
  const mime=magic.startsWith('\x89PNG')?'png':magic.startsWith('\xff\xd8')?'jpeg':
   magic.startsWith('BM')?'bmp':magic.startsWith('GIF8')?'gif':magic.startsWith('RIFF')&&magic.endsWith('WEBP')?'webp':'';
  if(!mime){
   if(!expected&&/\.tga$/i.test(name))return register(await EmberVFX.png(decodeTGA(bytes)),name);
   throw Error('PNG, JPEG, WebP, BMP, GIF 또는 TGA를 선택하세요.');
  }
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  const id=Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
  if(expected&&expected!==id)throw Error('프리셋 이미지 확인 실패');
  const item=await decode(assets.get(id)??{id,name:String(name).slice(0,90),blob:new Blob([bytes],{type:'image/'+mime})});
  assets.set(id,item);
  item.stored=await save(item);
  return item;
 }
 function used(scene){
  const ids=new Set();
  function visit(s){
   for(const l of s.layers)if(l.image)ids.add(l.image);
   for(const parts of Object.values(s.game?.captures||{}))for(const p of parts)visit(p.scene);
  }
  visit(scene);
  return ids;
 }
 async function restore(scene,images={}){
  await ready;
  for(const id of used(scene)){
   if(!assets.has(id)&&images[id]){
    const {name,data}=images[id];
    const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    await register(new Blob([bytes]),name,id);
   }
   await decode(assets.get(id));
  }
 }
 async function embed(project){
  const ids=used(project.state);
  if(!ids.size)return project;
  const images={};
  for(const id of ids){
   const {blob,name}=assets.get(id);
   const data=await new Promise((resolve,reject)=>{
    const r=new FileReader();r.onerror=()=>reject(r.error);
    r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(blob);
   });
   images[id]={name,data};
  }
  return {...project,images};
 }
 return {ready,decodeTGA,restore,embed,register,decode,assets,get:id=>assets.get(id)};
})();
