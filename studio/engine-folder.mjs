import {localDoc} from './library.mjs';

const links=new Map();
export async function linkedFolder(engine){
  if(!links.has(engine))links.set(engine,await localDoc('engine-folder-'+engine).catch(()=>null)||null);
  return links.get(engine);
}
export async function chooseFolder(engine){
  if(!window.showDirectoryPicker)throw Error('이 브라우저는 폴더 선택을 지원하지 않습니다. 패키지 ZIP을 사용할 수 있습니다.');
  const handle=await window.showDirectoryPicker({id:'vfx-'+engine,mode:'readwrite'});
  links.set(engine,handle);await localDoc('engine-folder-'+engine,handle).catch(()=>{});return handle;
}
export async function forgetFolder(engine){
  await localDoc('engine-folder-'+engine,null);links.set(engine,null);
}
export async function writePackage(engine,files){
  const root=await linkedFolder(engine);if(!root)return false;
  if(await root.queryPermission({mode:'readwrite'})!=='granted'&&await root.requestPermission({mode:'readwrite'})!=='granted')throw Error('연동 폴더 쓰기 권한을 확인하세요.');
  // A fresh package directory keeps earlier engine imports usable if a write is interrupted.
  const workspace=await root.getDirectoryHandle('EmberFX',{create:true}),name='Sheet-'+crypto.randomUUID(),base=await workspace.getDirectoryHandle(name,{create:true});
  const entries=Object.entries(files).sort(([a],[b])=>a.endsWith('.cs')-b.endsWith('.cs'));
  for(const [path,bytes] of entries){
    const sharedImporter=engine==='unity'&&path==='Editor/EmberSheetImporter.cs';
    let dir=sharedImporter?workspace:base;const parts=path.split('/');
    const leaf=parts.pop();if(!leaf||parts.some(p=>!p||p==='..'||p==='.')||leaf==='..')throw Error('잘못된 패키지 경로');
    for(const part of parts)dir=await dir.getDirectoryHandle(part,{create:true});
    const file=await dir.getFileHandle(leaf,{create:true});
    if(sharedImporter){const existing=await file.getFile();if(existing.size){if(await existing.text()!==new TextDecoder().decode(bytes))throw Error('연동 폴더에 다른 버전의 EmberSheetImporter.cs가 있습니다.');continue;}}
    const stream=await file.createWritable();
    try{await stream.write(bytes);await stream.close();}catch(err){await stream.abort().catch(()=>{});throw err;}
  }
  return name;
}
