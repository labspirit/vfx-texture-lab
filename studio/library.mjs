const dbName='ember-workbench-local';
let connection;
function db(){
  if(!connection)connection=new Promise((ok,fail)=>{
    const req=indexedDB.open(dbName,1);
    req.onupgradeneeded=()=>req.result.createObjectStore('documents');
    req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error);
  });return connection;
}
export async function localDoc(key,value){
  const d=await db();
  return new Promise((ok,fail)=>{
    const read=value===undefined,tx=d.transaction('documents',read?'readonly':'readwrite'),store=tx.objectStore('documents');
    const req=read?store.get(key):store.put(value,key);tx.oncomplete=()=>ok(req.result);tx.onerror=()=>fail(tx.error);tx.onabort=()=>fail(tx.error);
  });
}
export function assetMeta(a){return {layerView:!!a.layerView,graphView:!!a.graphView,nativeRef:Number.isInteger(a.nativeRef?.index)&&Number.isInteger(a.nativeRef?.ordinal)?a.nativeRef:undefined,view:['texture','volume','mesh','fracture','particle','surface'].includes(a.view)?a.view:undefined,preferredFormat:['normal','flow','sourcePng'].includes(a.preferredFormat)?a.preferredFormat:undefined,folder:String(a.folder||'').slice(0,64),tags:String(a.tags||'').slice(0,160),favorite:!!a.favorite};}
export function matchAsset(a,query,onlyFav){
  if(onlyFav&&!a.favorite)return false;const text=[a.name,a.folder,a.tags].join(' ').toLowerCase();
  return query.toLowerCase().trim().split(/\s+/).every(term=>{
    if(term.startsWith('#'))return String(a.tags||'').toLowerCase().split(/[\s,#]+/).some(tag=>tag.includes(term.slice(1)));
    if(term.startsWith('폴더:')||term.startsWith('folder:'))return String(a.folder||'').toLowerCase().includes(term.slice(term.indexOf(':')+1));
    return text.includes(term);
  });
}
