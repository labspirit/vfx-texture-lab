// Generator browser, built-in variants and browser-local layer presets.
globalThis.createGeneratorLibrary=function({layer,selectType,applyLayer,status,renderer}){
 const M=EmberModel,G=EmberGenerators,$=id=>document.getElementById(id);
 const shelf='ember-layer-presets-v1',prefs='ember-library-v1';
 const favorites=new Set(),recent=[];
 let mode='all',tab='generators',saved=[],lastGroup;
 const nameOf=id=>M.materials[id][0];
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
 for(const [id,title] of M.categories)$('category').add(new Option(title,id));
 for(const group of G.groups)$('generator').add(new Option(group.title,group.primary));
 $('generator').onchange=e=>selectType(Number(e.target.value));
 $('material').onchange=e=>selectType(Number(e.target.value),true);
 const cards=new Map();
 for(const id of M.materialOrder){
  const name=nameOf(id);
  const card=document.createElement('div');
  card.className='material-card';
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const label=document.createElement('span');
  const pick=button('',()=>{
   if(tab==='generators'){
    const group=groupOf(id);
    const query=$('search').value.trim().toLowerCase();
    const candidates=group.types.filter(matchesFilter);
    const match=candidates.find(i=>nameOf(i).toLowerCase()===query);
    const selected=candidates.includes(layer().type)?layer().type:candidates[0]??id;
    selectType(match??selected);
   }else selectType(id,false,true);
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
  card.append(pick,star);
  $('materials').append(card);
  cards.set(id,{card,pick,star,label,canvas});
 }
 let matchesFilter=()=>true;
 function filter(){
  const query=$('search').value.trim().toLowerCase(),category=$('category').value;
  const matches=id=>{
   const [name,label,cat]=M.materials[id];
   return (category==='all'||cat===category)&&
    (name+' '+label+' '+groupOf(id).title).toLowerCase().includes(query)&&
    (mode==='all'||(mode==='favorites'?favorites.has(id):recent.includes(id)));
  };
  matchesFilter=matches;
  let count=0;
  const grouped=tab==='generators';
  $('materials').classList.toggle('grouped',grouped);
  $('materials').hidden=tab==='saved';
  $('saved-list').hidden=tab!=='saved';
  document.querySelector('.library-modes').hidden=tab==='saved';
  for(const [id,{card,pick,star,label}] of cards){
   const group=groupOf(id);
   const members=grouped?group.types:[id];
   card.hidden=tab==='saved'||(grouped&&group.primary!==id)||!members.some(matches);
   if(card.hidden)continue;
   count++;
   const title=grouped?group.title:nameOf(id);
   label.textContent=title;
   pick.title=grouped?group.types.map(nameOf).join(' · '):title;
   pick.setAttribute('aria-label',title+(grouped?' 생성기':' 프리셋'));
   pick.setAttribute('aria-pressed',String(members.includes(layer().type)));
   star.setAttribute('aria-pressed',String(favorites.has(id)));
   star.textContent=favorites.has(id)?'★':'☆';
   card.style.order=mode==='recent'?Math.min(...members.map(n=>recent.includes(n)?recent.indexOf(n):999)):grouped?G.groups.indexOf(group):M.materialOrder.indexOf(id);
  }
  if(tab==='saved'){
   $('saved-list').replaceChildren();
   for(const record of saved){
    const id=record.layer.type;
    if(category!=='all'&&category!==M.materials[id][2])continue;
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
  $('library-results').textContent=count+' / '+(grouped?G.groups.length:tab==='saved'?saved.length:M.materials.length);
  $('empty-library').hidden=count>0;
  $('empty-library').textContent=tab==='saved'&&!saved.length?'현재 레이어를 저장하면 여기에 표시됩니다.':'조건에 맞는 항목이 없습니다.';
 }
 function showTab(next){
  tab=next;
  for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',String(next===b.dataset.tab));
  filter();
  $('library').scrollTop=0;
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
   $('variant-list').replaceChildren();
   for(const id of group.types){
    const name=nameOf(id);
    $('material').add(new Option(name,id));
    const chip=button(name.replace(/^WaveRing/,'Wave '),()=>selectType(id,false,true));
    chip.dataset.variant=id;
    $('variant-list').append(chip);
   }
   $('variant-list').hidden=group.types.length===1;
  }
  $('generator').value=group.primary;
  $('material').value=layer().type;
  $('type-info').firstElementChild.textContent=group.title;
  $('type-info').querySelector('small').textContent=nameOf(layer().type);
  for(const b of $('variant-list').children)b.setAttribute('aria-pressed',String(Number(b.dataset.variant)===layer().type));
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
