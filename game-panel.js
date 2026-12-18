globalThis.installGamePanel=function({state,change,requestDraw,range,syncRange}){
 const V=EmberVFX,$=id=>document.getElementById(id);
 const root=$('game-panel'),controls=[],letters='RGBA';
 const views={base:'원본',packedRGB:'패킹 · RGB',solo0:'패킹 · R',solo1:'패킹 · G',solo2:'패킹 · B',solo3:'패킹 · A',
  mask:'원본 농도',dissolve:'디졸브 잔여',edge:'디졸브 경계',flow:'Flow · RG',warp:'왜곡 체크',game:'게임 합성'};
 let mode='base',channel='rgba',colorView='rgba';
 const planes=V.planes;
 const settings=()=>state().game??V.defaults;
 const update=fn=>change(()=>{const g=state().game??=EmberModel.clone(V.defaults);fn(g);});
 function field(parent,title,input){
  const label=document.createElement('label');
  label.className=input.type==='checkbox'?'tc-check':'tc-field';
  const text=document.createElement('span');text.textContent=title;
  input.setAttribute('aria-label',title);label.append(text,input);parent.append(label);
 }
 function options(select,items){
  select.replaceChildren(...Object.entries(items).map(([k,v])=>new Option(v,k)));
 }
 const preview=document.createElement('select');preview.id='game-view';options(preview,views);
 field($('game-head'),'미리보기',preview);
 function view(next,selection='rgba'){
  // Select the source and its display channel independently. Only the packing
  // panel changes the source to a packed image.
  if(next.startsWith('solo')){
   selection=planes[Number(next[4])];
   next='packedRGB';
  }
  if(next!==mode)colorView='rgba';
  mode=next;channel=selection;
  if(!planes.includes(channel))colorView=channel;
  const selected=mode==='packedRGB'&&planes.includes(channel)?'solo'+planes.indexOf(channel):mode;
  preview.value=selected;
  $('vfx-open').textContent=mode==='base'?'VFX':views[selected]+' ×';
  $('vfx-open').setAttribute('aria-pressed',String(mode!=='base'));
  for(const b of document.querySelectorAll('[data-channel]'))b.setAttribute('aria-pressed',String(b.dataset.channel===channel));
  for(const b of document.querySelectorAll('[data-vfx]'))b.setAttribute('aria-pressed',String(b.dataset.vfx===selected));
  requestDraw();
 }
 function inspect(key){
  view(mode,planes.includes(key)&&key===channel?colorView:key);
 }
 preview.onchange=()=>{
  view(preview.value);
  const section=root.querySelector('[data-vfx="'+mode+'"]')?.closest('details');
  if(section){
   section.open=true;
   section.scrollIntoView({block:'nearest'});
  }
 };
 $('vfx-open').onclick=()=>{if(mode!=='base')view('base');else document.querySelector('[data-prop="6"]').click();};
 function section(title,key,open=false){
  const el=document.createElement('details'),header=document.createElement('summary');
  el.open=open;header.textContent=title;
  const body=document.createElement('div');body.id='vfx-'+key;body.className='fields';
  el.append(header,body);root.append(el);
  return body;
 }
 function buttons(parent,items){
  const row=document.createElement('div');row.className='vfx-buttons';
  for(const [key,label] of Object.entries(items)){
   const b=document.createElement('button');b.type='button';b.textContent=label;
   b.onclick=()=>view(preview.value===key?'base':key);b.dataset.vfx=key;b.title=views[key];
   row.append(b);
  }
  parent.append(row);
 }
 function hint(parent,text){
  const p=document.createElement('small');p.textContent=text;parent.append(p);
 }
 function choice(parent,key,title,items){
  const el=document.createElement(items?'select':'input');
  if(items)options(el,items);else el.type='checkbox';
  el.id='game-'+key;field(parent,title,el);controls.push([key,el]);
  el.onchange=()=>update(g=>g[key]=items?el.value:el.checked);
  return el;
 }
 function number(parent,key,title,step=.01){
  range(parent.id,'game-'+key,title,...V.ranges[key],step,'game');
 }
 const packed=section('RGBA · 채널 패킹','pack',true);
 root.insertBefore(packed.parentElement,$('vfx-source'));
 const packInputs=[];
 for(let i=0;i<4;i++){
  const c=letters[i],el=document.createElement('select'),copy=document.createElement('select');
  el.id='game-'+c;copy.id='pack-'+c;
  field(packed,c,el);field($('pack-options'),c+' 채널',copy);
  for(const input of [el,copy])input.onchange=()=>update(g=>g.pack[i]=input.value);
  packInputs.push([el,copy]);
 }
 buttons(packed,{packedRGB:'RGB',solo0:'R',solo1:'G',solo2:'B',solo3:'A'});
 const auto=document.createElement('button');
 auto.textContent='레이어 순서대로 배치';auto.title='빈 RGB는 0, 빈 A는 1로 채웁니다.';
 auto.onclick=()=>update(g=>g.pack=Array.from(letters,(_,i)=>state().layers[i]?'layer'+i:i===3?'one':'zero'));
 packed.append(auto);
 number(packed,'normal','노멀 강도',.1);choice(packed,'normalFlip','노멀 Y 반전');
 hint(packed,'위 RGB·R·G·B·A 버튼은 패킹 결과를 엽니다. 뷰포트 1~4는 현재 이미지의 채널 보기, Ctrl 또는 Shift + 1~4는 현재 값을 패킹합니다.');
 hint(packed,'레이어는 표시 여부와 관계없이 개별 농도를 사용합니다. 공통 후처리는 합성 결과에만 적용됩니다.');
 const src=$('vfx-source');
 const source=choice(src,'source','입력 마스크',{});
 buttons(src,{mask:'원본 농도'});
 const dis=section('Dissolve · 디졸브','dissolve',true);
 buttons(dis,{dissolve:'잔여 마스크',edge:'경계'});
 number(dis,'progress','진행률');number(dis,'rim','경계 폭');number(dis,'soft','부드러움',.005);
 choice(dis,'reverse','농도 반전');choice(dis,'timeline','타임라인 연동');
 const flow=section('Flow Map · 벡터','flow',true);
 buttons(flow,{flow:'RG 벡터',warp:'왜곡 체크'});
 choice(flow,'vector','방식',{curl:'Curl · 등고선',gradient:'Gradient · 경사'});
 number(flow,'strength','세기',.1);number(flow,'limit','길이 제한');
 choice(flow,'flipX','X 반전');choice(flow,'flipY','Y 반전');number(flow,'warp','체크 변위');
 hint(flow,'오른쪽 +X, 아래 +Y. 정지 벡터는 RG 128, 128입니다. 체크 변위는 미리보기에만 적용됩니다.');
 const game=section('게임 합성 · 미리보기','blend',true);
 buttons(game,{game:'합성 보기'});
 choice(game,'blend','블렌드',{add:'Additive',alpha:'Alpha',premul:'Premultiplied'});
 choice(game,'premultiply','RGB에 알파 선곱');
 choice(game,'background','배경',{dark:'어두움',light:'밝음',check:'체크'});
 hint(game,'선곱을 끄면 일반 PNG를 Premultiplied로 읽었을 때의 밝기 차이가 보입니다. 배경은 저장되지 않습니다.');
 const reset=document.createElement('button');reset.className='full-button';reset.textContent='↺ 게임 VFX 초기화';
 reset.onclick=()=>{view('base');change(()=>delete state().game);};root.append(reset);
 let signature;
 function sync(){
  const g=settings(),s=state();
  const names=s.layers.map((l,i)=>[i+1,l.name,EmberModel.materials[l.type][0]].join(' · '));
  for(const b of packed.querySelectorAll('[data-vfx^="solo"]'))b.classList.toggle('captured',g.pack[Number(b.dataset.vfx[4])].startsWith('capture'));
  const shots=Object.fromEntries(Object.keys(g.captures??{}).map(k=>[k,'고정 이미지 · '+letters[k.slice(-1)]]));
  const next=JSON.stringify([names,shots]);
  if(signature!==next){
   const layers=Object.fromEntries(names.map((label,i)=>['layer'+i,label]));
   options(source,{a:'합성 농도',...layers});
   for(const pair of packInputs)for(const el of pair)options(el,{...shots,...layers,...V.inputs});
   signature=next;
  }
  for(const [key,el] of controls){
   if(el.type==='checkbox')el.checked=g[key];else el.value=g[key];
  }
  for(const [i,pair] of packInputs.entries())for(const el of pair)el.value=g.pack[i];
  for(const k of Object.keys(V.ranges))syncRange('game-'+k);
  $('game-premultiply').parentElement.hidden=g.blend!=='premul';
  $('control-game-progress').parentElement.hidden=g.timeline;
  const normal=g.pack.some(k=>k.startsWith('n'));
  $('control-game-normal').parentElement.hidden=$('game-normalFlip').parentElement.hidden=!normal;
  $('normal-strength').value=g.normal;$('normal-flip').checked=g.normalFlip;
 }
 $('normal-strength').onchange=e=>update(g=>g.normal=Math.min(20,Math.max(.1,Number(e.target.value)||3)));
 $('normal-flip').onchange=e=>update(g=>g.normalFlip=e.target.checked);
 view('base');
 return {view,inspect,sync,get channel(){return channel;},get mode(){return mode;}};
};
