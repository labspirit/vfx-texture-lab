// The preview and exporter share the same frame dimensions, rows and spacing.
export function sheetTool(body,foot,split,state,open,exportSheet,report){
  const el=(tag,props={})=>Object.assign(document.createElement(tag),props);
  const btn=(name,click)=>el('button',{textContent:name,onclick:click});
  const tabs=el('div',{className:'sheetTabs'}),side=el('div',{className:'sheetSettings'}),stage=el('div',{className:'sheetStage'}),cols=el('div',{className:'sheetCols'});
  const info=el('small'),view=el('button',{className:'sheetPreview',title:'소스 이미지 선택'}),strip=el('div',{className:'sheetStrip'}),tools=el('div',{className:'sheetStripTools'});
  const input=el('input',{type:'file',hidden:true,multiple:!split,accept:'image/png,image/jpeg,image/webp'}),fmt=el('select'),pot=el('input',{type:'checkbox'}),values={};
  let frames=[],selected=0,drag=-1,revision=0;
  const exportButton=btn(split?'프레임 저장':'시트 저장',()=>{if(frames.length&&Object.values(values).every(e=>e.reportValidity()))exportSheet(config(),frames.map(f=>f.file));});exportButton.disabled=true;
  const config=()=>({...Object.fromEntries(Object.entries(values).map(([k,e])=>[k,Number(e.value)])),split,pot:pot.checked,format:fmt.value});
  function field(id,name,value,min,max){const e=el('input',{type:'number',value,min,max,step:1,ariaLabel:name}),l=el('label',{textContent:name});values[id]=e;e.oninput=render;l.append(e);side.append(l);}
  function preview(){
    view.replaceChildren();
    if(!frames.length){info.textContent=split?'이미지를 넣으면 프레임이 표시됩니다':'이미지를 넣으면 시트가 만들어집니다';view.textContent='이미지를 여기에 끌어다 놓거나 눌러서 고르세요';return;}
    const cfg=config(),cc=Math.max(1,Math.min(split?32:frames.length,cfg.cols||1)),rr=split?Math.max(1,cfg.rows||1):Math.ceil(frames.length/cc);
    const cw=split?Math.floor(frames[0].map.width/cc):cfg.width||Math.max(...frames.map(f=>f.map.width));
    const ch=split?Math.floor(frames[0].map.height/rr):cfg.height||Math.max(...frames.map(f=>f.map.height)),gap=cfg.gap||0;
    const extent=v=>!split&&cfg.pot?2**Math.ceil(Math.log2(Math.max(1,v))):v,w=extent(cw*cc+gap*(cc-1)),h=extent(ch*rr+gap*(rr-1));
    const zoom=Math.min(1,640/Math.max(1,w),480/Math.max(1,h)),canvas=el('canvas',{width:Math.max(1,Math.round(w*zoom)),height:Math.max(1,Math.round(h*zoom))});
    const ctx=canvas.getContext('2d');ctx.scale(zoom,zoom);
    if(split){ctx.drawImage(frames[0].map,0,0);ctx.strokeStyle='#ff8a2a';ctx.lineWidth=2/zoom;ctx.strokeRect(selected%cc*cw,Math.floor(selected/cc)*ch,cw,ch);}
    else frames.forEach((f,i)=>ctx.drawImage(f.map,(i%cc)*(cw+gap),Math.floor(i/cc)*(ch+gap),cfg.width||f.map.width,cfg.height||f.map.height));
    view.append(canvas);info.textContent=w+' × '+h+' px · '+(split?cc*rr:frames.length)+' 프레임';
  }
  function render(){selected=Math.max(0,Math.min(selected,(split?(Number(values.cols.value)||1)*(Number(values.rows.value)||1):frames.length)-1));preview();strip.replaceChildren();
    exportButton.disabled=!frames.length;if(!frames.length){strip.textContent='아직 추가한 이미지가 없습니다';return;}
    const n=split?Math.max(1,Math.min(1024,Number(values.cols.value)*Number(values.rows.value))):frames.length;
    for(let i=0;i<n;i++){const b=btn(split?String(i+1):frames[i].file.name,()=>{selected=i;render();});b.setAttribute('aria-pressed',String(i===selected));if(!split){b.draggable=true;b.ondragstart=()=>{drag=i;};b.ondragover=e=>e.preventDefault();b.ondrop=e=>{e.preventDefault();if(drag>=0){frames.splice(i,0,frames.splice(drag,1)[0]);drag=-1;selected=i;render();}};}strip.append(b);}
  }
  async function add(files){
    const picked=split?files.slice(0,1):files,token=++revision,loaded=[];
    try{if((split?0:frames.length)+picked.length>64)throw Error('최대 64장을 선택하세요.');
      for(const file of picked){if(file.size>32e6)throw Error('이미지당 32 MB까지 지원합니다.');const map=await createImageBitmap(file);loaded.push({file,map});if(map.width*map.height>16000000)throw Error('이미지당 최대 1600만 픽셀입니다.');}
      if(token!==revision||!body.closest('dialog')?.open)return;
      if(split){frames.forEach(f=>f.map.close());frames=[];}frames.push(...loaded.splice(0));render();
    }catch(err){report(err);}finally{loaded.forEach(f=>f.map.close());}
  }
  input.onchange=()=>{add([...input.files]);input.value='';};view.onclick=()=>input.click();
  view.ondragover=e=>e.preventDefault();view.ondrop=e=>{e.preventDefault();add([...e.dataTransfer.files]);};
  fmt.add(new Option('PNG','png'));if(!split)fmt.add(new Option('TGA','tga'));
  tabs.append(btn('▦ 합치기 (낱장 → 시트)',()=>{if(split)open(false);}),btn('✂ 분할 (시트 → 낱장)',()=>{if(!split)open(true);}),el('span',{textContent:'형식'}),fmt);
  side.append(el('strong',{textContent:split?'소스 시트':'소스 이미지'}),btn(split?'시트 열기…':'이미지 추가…',()=>input.click()));
  field('cols','열',state.columns||Math.ceil(Math.sqrt(state.frames)),1,32);
  if(split)field('rows','행',Math.ceil(state.frames/Number(values.cols.value)),1,32);
  else{field('width','프레임 가로 (0 = 원본)',0,0,8192);field('height','프레임 세로 (0 = 원본)',0,0,8192);field('gap','간격 (px)',0,0,256);const l=el('label',{textContent:'2의 거듭제곱'});pot.onchange=render;l.append(pot);side.append(l);}
  side.append(exportButton);tools.append(el('strong',{textContent:'프레임 순서'}));
  if(!split)tools.append(btn('이름순 정렬',()=>{frames.sort((a,b)=>a.file.name.localeCompare(b.file.name,undefined,{numeric:true}));render();}),btn('선택 삭제',()=>{frames.splice(selected,1)[0]?.map.close();render();}));
  stage.append(info,view,tools,strip);cols.append(side,stage);body.append(tabs,cols,input);foot.hidden=true;render();
  const dialog=body.closest('dialog'),observer=new MutationObserver(()=>{if(!cols.isConnected||!dialog.open){revision++;frames.forEach(f=>f.map.close());frames=[];observer.disconnect();}});
  observer.observe(dialog,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
}
