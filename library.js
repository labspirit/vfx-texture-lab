// Generator browser, built-in variants and browser-local layer presets.
globalThis.createGeneratorLibrary=function({layer,selectType,applyLayer,status,renderer}){
 const M=EmberModel,G=EmberGenerators,$=id=>document.getElementById(id);
 const shelf='ember-layer-presets-v1',prefs='ember-library-v1';
 const favorites=new Set(),recent=[];
 let mode='all',tab='generators',saved=[],lastGroup;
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
 $('category').append(generatorFilter);
 const presetOrder=G.groups.flatMap(g=>g.types);
 const categoryFilter=document.createElement('optgroup');
 categoryFilter.label='소재 분류';
 for(const [id,title] of M.categories)categoryFilter.append(new Option(title,id));
 $('category').append(categoryFilter);
 $('material').onchange=e=>{
  const id=Number(e.target.value);
  const carry=G.familyOf(id)===G.familyOf(layer().type)&&!M.hasSection(layer())&&!M.hasSection({type:id});
  selectType(id,carry,true);
 };
 const cards=new Map();
 for(const id of M.materialOrder){
  const name=nameOf(id);
  const card=document.createElement('div');
  card.className='material-card';
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const label=document.createElement('span');
  const pick=button('',()=>{
   if(tab==='generators')selectType(id);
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

 function filter(){
  const query=$('search').value.trim().toLowerCase(),category=$('category').value;
  const matches=id=>{
   const [name,label,cat]=M.materials[id];
   const kernel=M.fluid({type:id})?.kernel;
   const flowMode=(kernel==='filaments'?EmberFlow.modes:EmberPaths.modes[kernel])?.[EmberParameters[name]?.[0][4]]??'';
   return (category==='all'||cat===category||category==='group-'+groupOf(id).title)&&
    (name+' '+nameOf(id)+' '+label+' '+flowMode+' '+groupOf(id).title+' '+G.familyOf(id)+(['Twirl','DistortionWave'].includes(name)?' Warp':'')).toLowerCase().includes(query)&&
    (mode==='all'||(mode==='favorites'?favorites.has(id):recent.includes(id)));
  };

  let count=0;
  const grouped=tab==='generators';
  $('materials').classList.toggle('grouped',grouped);
  $('materials').hidden=tab==='saved';
  $('saved-list').hidden=tab!=='saved';
  document.querySelector('.library-modes').hidden=tab==='saved';
  // Show the actual matched preset, including its thumbnail and favorite,
  // rather than always showing the first member of the generator.
  const visible=new Map();
  if(grouped)for(const group of G.groups){
   const ids=group.types.filter(matches);
   if(!ids.length)continue;
   const exact=(query===group.title.toLowerCase()||group.title==='Water'&&query==='caustics')&&ids.includes(group.primary)?group.primary:
    ids.find(id=>nameOf(id).toLowerCase()===query)??ids.find(id=>G.familyOf(id).toLowerCase()===query);
   const fallback=mode==='recent'?ids.reduce((a,b)=>recent.indexOf(a)<recent.indexOf(b)?a:b):ids[0];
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
    if(category!=='all'&&category!==M.materials[id][2]&&category!=='group-'+groupOf(id).title)continue;
    if(!(record.name+' '+groupOf(id).title+' '+nameOf(id)).toLowerCase().includes(query))continue;
    count++;
    const row=document.createElement('div');
    const load=button(record.name,()=>{remember(id);applyLayer(M.clone(record.layer));});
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
  const group=groupOf(layer().type);
  if(lastGroup!==group){
   lastGroup=group;
   $('material').replaceChildren();
   const families=new Map();
   for(const id of group.types){
    const family=G.familyOf(id);
    if(!families.has(family))families.set(family,[]);
    families.get(family).push(id);
   }
   const extras=[];
   for(const [family,ids] of families){
    if(ids.length===1&&families.size>1){extras.push(...ids);continue;}
    const parent=families.size===1?$('material'):document.createElement('optgroup');
    if(parent!==$('material')){parent.label=family;$('material').append(parent);}
    for(const id of ids)parent.append(new Option(nameOf(id)==='Caustics'?'Caustics (Legacy)':nameOf(id),id));
   }
   if(extras.length){
    const more=document.createElement('optgroup');more.label='추가 프리셋';
    for(const id of extras)more.append(new Option(nameOf(id),id));
    $('material').append(more);
   }
   $('material').parentElement.hidden=group.types.length===1;
  }
  $('material').value=layer().type;
  filter();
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
