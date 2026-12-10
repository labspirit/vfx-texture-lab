const el=(name,props={})=>Object.assign(document.createElement(name),props);
async function hasRecipe(file){
  const signature=new Uint8Array(await file.slice(0,8).arrayBuffer());
  if(signature[0]!==137||signature[1]!==80)return false;
  for(let pos=8;pos+12<=file.size;){
    const header=new Uint8Array(await file.slice(pos,pos+22).arrayBuffer());
    const size=new DataView(header.buffer).getUint32(0),type=String.fromCharCode(...header.subarray(4,8));
    if(pos+size+12>file.size||type==='IEND')return false;
    if(['iTXt','tEXt','zTXt'].includes(type)&&String.fromCharCode(...header.subarray(8,21))==='maxVFX-recipe')return true;
    pos+=size+12;
  }
  return false;
}
export function gallery(root,openFile,savePreview,onError){
  const filter=el('input',{type:'search',placeholder:'파일 또는 폴더 검색'}),folder=el('input',{type:'file',multiple:true,hidden:true}),single=el('input',{type:'file',accept:'image/png',hidden:true});
  folder.setAttribute('webkitdirectory','');folder.setAttribute('aria-label','PNG 갤러리 폴더');single.setAttribute('aria-label','PNG 레시피 파일');
  const status=el('small'),list=el('div',{className:'recipeCards'});let files=[],generation=0,urls=[];
  const button=(label,fn)=>el('button',{textContent:label,onclick:fn});
  function release(){urls.forEach(u=>URL.revokeObjectURL(u));urls=[];}
  const observer=new MutationObserver(()=>{if(!list.isConnected||!list.closest('dialog')?.open){generation++;release();observer.disconnect();}});
  async function pick(file){try{await openFile(file);}catch(err){status.textContent=err.message;onError(err);}}
  function render(){
    release();list.replaceChildren();
    const visible=files.filter(f=>(f.webkitRelativePath||f.name).toLowerCase().includes(filter.value.toLowerCase()));status.textContent=visible.length+'개의 PNG 레시피';
    for(const file of visible){const title=file.webkitRelativePath||file.name,b=button('',()=>pick(file));b.title=title;
      const url=URL.createObjectURL(file);urls.push(url);b.append(el('img',{src:url,loading:'lazy',alt:''}),el('span',{textContent:title}));list.append(b);}
  }
  folder.onchange=async()=>{const token=++generation;files=[];render();const incoming=Array.from(folder.files).filter(f=>/\.png$/i.test(f.name));
    for(const [i,file] of incoming.entries()){if(token!==generation)return;status.textContent=(i+1)+' / '+incoming.length+' 확인 중';try{if(await hasRecipe(file))files.push(file);}catch{}}
    if(token===generation)render();folder.value='';};
  single.onchange=()=>{const f=single.files[0];single.value='';if(f)pick(f);};
  filter.oninput=render;
  root.append(button('폴더 열기…',()=>folder.click()),button('PNG 레시피 열기…',()=>single.click()),button('현재 에셋을 PNG 레시피로 저장',()=>savePreview().catch(onError)),folder,single,filter,status,list);
  observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
}
