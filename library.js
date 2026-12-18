// Generator browser, built-in variants and browser-local layer presets.
globalThis.createGeneratorLibrary=function({layer,selectType,applyLayer,status,renderer}){
 const M=EmberModel,G=EmberGenerators,$=id=>document.getElementById(id);
 const shelf='ember-layer-presets-v1',prefs='ember-library-v1';
 const favorites=new Set(),recent=[];
 let mode='all',tab='generators',saved=[],lastGroup,lastMode,lastFilteredType;
 const nameOf=id=>{
  const name=M.materials[id][0];
  return M.fluid({type:id})?.title??(['Lightning','Fork Lightning','Arc Cluster'].includes(name)?name+' (Legacy)':name);
 };
 const groupOf=id=>G.byType.get(id);
 function store(key,value){
  try{localStorage.setItem(key,JSON.stringify(value));return true;}
  catch{status('브라우저 저장 공간을 확인하세요.');return false;}
 }
 function readShelf(){
  const records=JSON.parse(localStorage.getItem(shelf)||'[]');
  if(!Array.isArray(records))throw Error('잘못된 프리셋 목록');
  return records.map(record=>{
   const scene=M.newScene();
   scene.layers=[record.layer];
   return {name:String(record.name).slice(0,40),layer:M.validate(scene).layers[0]};
  });
 }
 try{
  const data=JSON.parse(localStorage.getItem(prefs));
  for(const i of data?.favorites||[])if(groupOf(i))favorites.add(i);
  for(const i of data?.recent||[])if(groupOf(i)&&!recent.includes(i))recent.push(i);
  saved=readShelf();
 }catch{status('브라우저에 저장된 목록을 확인하세요.');}
 function remember(index){
  if(mode==='recent')lastFilteredType=undefined;
  recent.splice(0,recent.length,index,...recent.filter(i=>i!==index).slice(0,23));
  store(prefs,{favorites:[...favorites],recent});
 }
 function button(label,click){
  const b=document.createElement('button');
  b.type='button';
  b.textContent=label;
  b.onclick=click;
  return b;
 }
 const generatorFilter=document.createElement('optgroup');
 generatorFilter.label='생성기';
 for(const group of G.groups)generatorFilter.append(new Option(group.title,'group-'+group.title));
 const usageFilter=document.createElement('optgroup');
 usageFilter.label='VFX 용도';
 for(const usage of new Set(G.groups.map(g=>g.usage)))usageFilter.append(new Option(usage,usage));
 generatorFilter.hidden=true;
 $('category').append(usageFilter,generatorFilter);
 const presetOrder=G.groups.flatMap(g=>g.types);
 const inCategory=(id,category)=>category==='all'||category===groupOf(id).usage||category==='group-'+groupOf(id).title;
 const oldCategories=new Map(M.categories);
 const searchTerms=new Map(presetOrder.map(id=>{
  const [name,label,cat]=M.materials[id],group=groupOf(id);
  const words=[name,nameOf(id),label,G.modeName({type:id}),group.title,group.usage,G.familyOf(id),oldCategories.get(cat)];
  if(group.title==='Light Rays')words.push('Light Beam 광선 조명');
  if(group.title==='Beam Strip')words.push('Trail 빔');
  if(name==='DistortionWave')words.push('Water');
  if(name==='Twirl'||name==='DistortionWave')words.push('Warp');
  return [id,words.join(' ').toLowerCase()];
 }));
 const activeMode=()=>G.groupFor(layer()).modes.find(m=>m.name===G.modeName(layer()));
 $('flow-mode').onchange=e=>{
  const mode=G.groupFor(layer()).modes[Number(e.target.value)];
  selectType(mode.types[0],$('keep-settings').checked,true);
 };
 $('reset-flow-mode').onclick=e=>{
  e.preventDefault();
  selectType(activeMode().types[0],false,true);
 };
 $('material').onchange=e=>selectType(Number(e.target.value),false,true);
 const cards=new Map();
 for(const id of M.materialOrder){
  const name=nameOf(id);
  const card=document.createElement('div');
  card.className='material-card';
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const label=document.createElement('span');
  const pick=button('',()=>{
   if(tab==='generators'&&mode==='all')selectType(id);
   else selectType(id,false,true);
  });
  pick.dataset.material=id;
  pick.append(canvas,label);
  const star=button('☆',()=>{
   if(favorites.has(id))favorites.delete(id);else favorites.add(id);
   store(prefs,{favorites:[...favorites],recent});
   filter();
  });
  star.className='material-favorite';
  star.setAttribute('aria-label',name+' 즐겨찾기');
  const group=groupOf(id);
  const browse=button(group.types.length+' ›',()=>{
   generatorFilter.hidden=false;
   $('category').value='group-'+group.title;
   $('search').value='';
   mode='all';
   for(const el of document.querySelectorAll('[data-library-mode]'))el.setAttribute('aria-pressed',String(el.dataset.libraryMode==='all'));
   showTab('presets');
  });
  browse.className='browse-presets';
  browse.title=group.title+' 프리셋 '+group.types.length+'개 보기';
  browse.setAttribute('aria-label',browse.title);
  card.append(pick,star,browse);
  $('materials').append(card);
  cards.set(id,{card,pick,star,label,canvas,browse});
 }

 const bank=VKFXImages;
 async function useImage(item){
  try{
   await bank.decode(item);
   applyLayer({...M.layer(M.imageType),name:item.name.slice(0,32),blend:'normal',image:item.id,imageChannel:'rgba'});
   status(item.name+' · '+item.bitmap.width+' × '+item.bitmap.height+(item.stored===false?' · 임시 사용 중, JSON으로 보관하세요.':''));
  }catch(e){status(e.message);}
 }
 function images(query){
  const list=$('image-list');
  list.replaceChildren();
  for(const entry of [...bank.assets.values()].reverse()){
   if(!entry.name.toLowerCase().includes(query))continue;
   const row=document.createElement('div'),b=button('',()=>useImage(entry)),img=document.createElement('img'),label=document.createElement('span');
   row.className='material-card';img.loading='lazy';img.alt='';
   img.src=entry.url??=URL.createObjectURL(entry.blob);
   label.textContent=entry.name;b.title=entry.name;
   b.setAttribute('aria-pressed',String(layer().image===entry.id));
   b.append(img,label);row.append(b);list.append(row);
  }
  return list.childElementCount;
 }
 async function importFiles(files){
  if(!files.length)return;
  await bank.ready;
  let first,failed=0,error;
  for(const file of files){
   try{const asset=await bank.register(file,file.name);first??=asset;}
   catch(e){failed++;error=e.message;}
  }
  $('search').value='';
  showTab('images');
  if(first)await useImage(first);
  if(failed)status(failed+'장 불러오기 실패 · '+error);
 }
 $('import-image').onclick=()=>$('image-files').click();
 $('image-files').onchange=e=>{importFiles([...e.target.files]);e.target.value='';};
 for(const root of [$('library'),$('stage')]){
  root.ondragover=e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault();};
  root.ondrop=e=>{e.preventDefault();if(!document.querySelector('dialog[open]'))importFiles([...e.dataTransfer.files]);};
 }
 bank.ready.then(()=>{if(tab==='images')filter();});
 function filter(){
  const query=$('search').value.trim().toLowerCase(),category=$('category').value;
  lastFilteredType=layer().type;
  const matches=id=>inCategory(id,category)&&searchTerms.get(id).includes(query)&&
   (mode==='all'||(mode==='favorites'?favorites.has(id):recent.includes(id)));
  let count=0;
  // A user can star multiple presets from one generator.
  const grouped=tab==='generators'&&mode==='all';
  $('materials').classList.toggle('grouped',grouped);
  const imageTab=tab==='images';
  $('category').disabled=imageTab;
  $('image-list').hidden=!imageTab;
  $('materials').hidden=tab==='saved'||imageTab;
  $('saved-list').hidden=tab!=='saved';
  document.querySelector('.library-modes').hidden=tab==='saved'||imageTab;
  if(imageTab){
   const n=images(query);
   $('library-results').textContent=n+' / '+bank.assets.size;
   $('empty-library').hidden=n>0;
   $('empty-library').textContent=bank.assets.size?'검색 결과가 없습니다.':'이미지를 이곳에 놓거나 아래에서 불러오세요.';
   return;
  }
  // Show the actual matched preset, including its thumbnail and favorite,
  // rather than always showing the first member of the generator.
  const visible=new Map();
  if(grouped)for(const group of G.groups){
   const ids=group.types.filter(matches);
   if(!ids.length)continue;
   const exact=(query===group.title.toLowerCase()||group.title==='Water'&&query==='caustics')&&ids.includes(group.primary)?group.primary:
    ids.find(id=>nameOf(id).toLowerCase()===query)??ids.find(id=>G.familyOf(id).toLowerCase()===query);
   const fallback=ids[0];
   visible.set(group,exact??(ids.includes(layer().type)?layer().type:fallback));
  }
  for(const [id,{card,pick,star,label,browse}] of cards){
   const group=groupOf(id);
   const members=grouped?group.types:[id];
   card.hidden=tab==='saved'||(grouped?visible.get(group)!==id:!matches(id));
   if(card.hidden)continue;
   browse.hidden=!grouped;
   count++;
   const title=grouped&&(!query||id===group.primary)?group.title:nameOf(id);
   label.textContent=title;
   pick.title=grouped?group.title+' ('+members.length+') · '+members.map(nameOf).join(' · '):title;
   pick.setAttribute('aria-label',title+(grouped?' 생성기':' 프리셋'));
   pick.setAttribute('aria-pressed',String(members.includes(layer().type)));
   star.setAttribute('aria-pressed',String(favorites.has(id)));
   star.textContent=favorites.has(id)?'★':'☆';
   const priority=grouped&&query&&[group.title,G.familyOf(id),nameOf(id)].some(s=>s.toLowerCase()===query);
   card.style.order=priority?-1:mode==='recent'?Math.min(...members.map(n=>recent.includes(n)?recent.indexOf(n):999)):grouped?G.groups.indexOf(group):presetOrder.indexOf(id);
  }
  if(tab==='saved'){
   $('saved-list').replaceChildren();
   for(const record of saved){
    const id=record.layer.type;
    if(!inCategory(id,category))continue;
    if(!(record.name+' '+groupOf(id).title+' '+nameOf(id)).toLowerCase().includes(query))continue;
    count++;
    const row=document.createElement('div');
    const load=button(record.name,async()=>{
     try{
      if(record.layer.image)await bank.decode(bank.get(record.layer.image));else remember(id);
      applyLayer(M.clone(record.layer));
     }catch(e){status(e.message);}
    });
    const detail=document.createElement('small');
    detail.textContent=groupOf(id).title+' · '+nameOf(id);
    load.append(detail);
    const remove=button('삭제',()=>{
     if(!confirm('“'+record.name+'” 프리셋을 삭제할까요?'))return;
     try{
      const next=readShelf().filter(item=>item.name!==record.name);
      if(store(shelf,next)){saved=next;filter();}
     }catch{status('저장 목록을 열 수 없습니다.');}
    });
    row.append(load,remove);
    $('saved-list').append(row);
   }
  }
  $('library-results').textContent=count+' / '+(grouped?G.groups.length:tab==='saved'?saved.length:M.materialOrder.length);
  $('empty-library').hidden=count>0;
  $('empty-library').textContent=tab==='saved'&&!saved.length?'현재 레이어를 저장하면 여기에 표시됩니다.':'조건에 맞는 항목이 없습니다.';
 }
 function showTab(next){
  if(next==='generators'&&$('category').value.startsWith('group-'))$('category').value='all';
  tab=next;
  generatorFilter.hidden=next==='generators';
  for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',String(next===b.dataset.tab));
  filter();
  document.querySelector('.asset-scroll').scrollTop=0;
 }
 for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>showTab(b.dataset.tab);
 for(const b of document.querySelectorAll('[data-library-mode]'))b.onclick=()=>{
  mode=b.dataset.libraryMode;
  for(const other of document.querySelectorAll('[data-library-mode]'))other.setAttribute('aria-pressed',String(other===b));
  filter();
 };
 $('search').oninput=filter;
 $('category').onchange=filter;
 $('save-layer').onclick=()=>{
  $('layer-preset-name').value=nameOf(layer().type)+' '+(saved.length+1);
  $('preset-error').textContent='';
  $('layer-preset-dialog').showModal();
  $('layer-preset-name').select();
 };
 $('layer-preset-form').onsubmit=event=>{
  event.preventDefault();
  const name=$('layer-preset-name').value.trim();
  try{
   const next=readShelf();
   if(!name)throw Error('이름을 입력하세요.');
   if(next.some(item=>item.name===name))throw Error('이미 사용 중인 이름입니다.');
   next.unshift({name,layer:M.clone(layer())});
   if(!store(shelf,next))throw Error('브라우저 저장 공간을 확인하세요.');
   saved=next;
   $('layer-preset-dialog').close();
   $('search').value='';
   $('category').value='all';
   showTab('saved');
   status(name+' 레이어를 이 브라우저에 저장했습니다.');
  }catch(e){$('preset-error').textContent=e.message;}
 };
 function sync(){
  const group=G.groupFor(layer());
  const mode=activeMode();
  if(lastGroup!==group){
   lastGroup=group;
   $('flow-mode').replaceChildren(...group.modes.map((item,i)=>new Option(item.name,i)));
   $('flow-row').hidden=$('keep-row').hidden=group.modes.length<2;
  }
  $('flow-mode').value=group.modes.indexOf(mode);
  if(lastMode!==mode){
   lastMode=mode;
   $('material').replaceChildren(...mode.types.map(id=>new Option(nameOf(id),id)));
   $('preset-row').hidden=mode.types.length<2;
  }
  // A file created with the old independent selectors may have no matching preset.
  const custom=!mode.types.includes(layer().type);
  const placeholder=$('material').querySelector('option[disabled]');
  if(custom&&!placeholder){
   const opt=new Option('사용자 설정','');
   opt.disabled=true;
   $('material').prepend(opt);
  }else if(!custom)placeholder?.remove();
  $('material').value=custom?'':layer().type;
  if(lastFilteredType!==layer().type)filter();
  else if(tab==='images')for(const el of $('image-list').querySelectorAll('button'))
   el.setAttribute('aria-pressed',String(!!layer().image&&bank.get(layer().image)?.url===el.querySelector('img').src));
 }
 function thumbnails(){
  const scene=M.newScene();
  // Defer shader compilation until the card enters the visible library.
  const queue=new Set();
  const idle=window.requestIdleCallback?fn=>window.requestIdleCallback(fn,{timeout:350}):fn=>setTimeout(fn,16);
  let scheduled=false;
  function schedule(){
   if(scheduled||!queue.size)return;
   scheduled=true;
   idle(()=>{
    scheduled=false;
    const canvas=queue.values().next().value;
    if(!canvas)return;
    queue.delete(canvas);
    observer.unobserve(canvas);
    const material=Number(canvas.parentElement.dataset.material);
    try{renderer().render(canvas,scene,{size:64,time:0,material,bypass:true});}
    catch(error){status(error.message);}
    schedule();
   });
  }
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries){
    if(entry.isIntersecting)queue.add(entry.target);
    else queue.delete(entry.target);
   }
   schedule();
  });
  for(const {canvas} of cards.values())observer.observe(canvas);
 }
 return {sync,remember,filter,thumbnails};
};
