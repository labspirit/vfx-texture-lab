(async() => {
'use strict';
const M=globalThis.EmberModel,$=id=>document.getElementById(id),clone=M.clone;
const storageKey='ember-texture-studio-v2';let state=M.newScene(),renderer,playing=false,raf=0,last=0,elapsed=0,drawJob=0,saveTimer,selectedStop=1,viewChannel='rgba',bypass=false,busy=false,abortExport=false,pending=null;let resultUrls=[];let viewer;
const undo=[],redo=[],ranges=new Map();
function status(text){$('status').textContent=text;}
try{const raw=localStorage.getItem(storageKey);if(raw){state=M.parse(JSON.parse(raw));status('마지막 편집 상태를 복원했습니다.');}}catch{status('새 작업으로 시작합니다. 프리셋 파일로 작업을 보관할 수 있습니다.');}
try{await VKFXImages.restore(state);}
catch(e){status('이전 이미지가 없습니다. 이미지가 포함된 JSON을 열어주세요.');state=M.newScene();}
function persist(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>{try{localStorage.setItem(storageKey,JSON.stringify(project()));}catch{/* File/private browser storage may be unavailable. Explicit preset export remains available. */}},350);}
function project(){return{format:'ember-texture-studio',version:2,state:clone(state)};}
function layer(){return state.layers[state.selected];}
function duration(){return state.duration/state.speed;}
function history(before){if(JSON.stringify(before)!==JSON.stringify(state)){undo.push(before);if(undo.length>40)undo.shift();redo.length=0;}pending=null;$('undo').disabled=!undo.length;$('redo').disabled=!redo.length;persist();}
function change(fn){const before=clone(state);fn();history(before);sync();draw();}
function changeStack(fn){
 change(()=>{
  const old=state.layers.slice();
  fn();
  if(state.game)EmberVFX.remap(state.game,old,state.layers);
 });
}
function requestDraw(){if(!drawJob)drawJob=requestAnimationFrame(()=>{drawJob=0;draw();});}
const G=EmberGenerators;
const controlDefaults=M.defaults();
function modifierValue(key){return layer().mods?.[key]??G.initial[key];}
function setModifier(key,value){
 layer().mods??={};
 layer().mods[key]=value;
 if(key==='link'&&value)layer().mods.scaleY=modifierValue('scaleX');
 if((key==='scaleX'||key==='scaleY')&&modifierValue('link')){
  const other=key==='scaleX'?'scaleY':'scaleX';
  layer().mods[other]=value;
  syncRange('mod-'+other);
 }
}
function resetValue(key,scope){
 if(scope==='game')return EmberVFX.defaults[key.slice(5)];
 if(scope==='mod')return G.initial[key.slice(4)];
 if(scope==='state')return controlDefaults[key];
 if(scope==='layer'){
  const defaults={...M.layer(layer().type),softness:.2,power:1};
  if(layer().softness!==undefined)defaults.radius=.5;
  return defaults[key];
 }
 return controlDefaults.effects[scope].value;
}
function range(container,key,label,min,max,step,scope='layer'){
 const slot=scope==='parameter'?Number(key.slice(5)):null;
 function assign(value){
  if(scope==='game'){
   state.game??=clone(EmberVFX.defaults);
   state.game[key.slice(5)]=value;
  }else if(scope==='mod'){
   const prop=key.slice(4);
   setModifier(prop,value);
   if(['warp','flowAmount','count','rayMix','duty','octaves'].includes(prop))syncModifierVisibility();
  }
  else if(scope==='parameter'){
   layer().values[slot]=value;
   if([4,7,9,10,11,12,18,23,24,38,43,53,54,64,65].includes(slot))syncDependentParameters();
  }
  else if(scope==='layer')layer()[key]=value;
  else if(scope==='state'){
   state[key]=value;
   if(state.linkRepeat&&(key==='repeatX'||key==='repeatY')){
    state.repeatX=state.repeatY=Math.round(value);
    syncRange(key==='repeatX'?'repeatY':'repeatX');
   }
  }
  else state.effects[scope].value=value;
 }

 const wrap=document.createElement('div');wrap.className='tc-control';const id='control-'+key;wrap.innerHTML=`<label for="${id}"><span>${label}</span><input type="number" data-number="${key}" min="${min}" max="${max}" step="${step}" aria-label="${label} 値"></label><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" aria-label="${label}">`;$(container).append(wrap);
 const slider=wrap.querySelector('input[type=range]'),number=wrap.querySelector('input[type=number]');number.setAttribute('aria-label',label+' 값');ranges.set(key,{slider,number,scope});
 const reset=document.createElement('button');
 reset.type='button';
 reset.className='reset-control';
 reset.textContent='↺';
 reset.title=label+' 초기화';
 reset.setAttribute('aria-label',reset.title);
 reset.onclick=()=>change(()=>{
  const value=scope==='parameter'?EmberParameters[M.materials[layer().type][0]][slot][4]:resetValue(key,scope);
  assign(value);
 });
 wrap.append(reset);
 slider.title=label+' · 더블클릭으로 초기화';
 slider.ondblclick=()=>reset.click();
 const fill=()=>slider.style.setProperty('--amount',100*(slider.valueAsNumber-min)/(max-min)+'%');
 slider.addEventListener('input',fill);
 number.addEventListener('input',()=>requestAnimationFrame(fill));
 const begin=()=>{if(!pending)pending=clone(state);};
 const input=el=>{if(!Number.isFinite(el.valueAsNumber))return;begin();const value=Math.max(min,Math.min(max,el.valueAsNumber));assign(step===1?Math.round(value):value);const other=el===slider?number:slider;other.value=value;if(M.locked(state)&&el===slider&&scope==="layer")syncRange(key);if(key==='rotation'){syncRange('scaleX');syncRange('scaleY');}requestDraw();};
 for(const el of [slider,number]){el.addEventListener('pointerdown',begin);el.addEventListener('focus',begin);el.addEventListener('input',()=>input(el));el.addEventListener('change',()=>{if(pending){history(pending);syncLayers();}syncRange(key);});el.addEventListener('blur',()=>{if(!el.isConnected||!ranges.has(key))return;if(pending)history(pending);syncRange(key);});}
}
function syncRange(key){
 if((key==='softness'||key==='power')&&layer().softness===undefined)return;
 const r=ranges.get(key);
 if(!r)return;
 const value=r.scope==='game'?(state.game??EmberVFX.defaults)[key.slice(5)]:r.scope==='mod'?modifierValue(key.slice(4)):r.scope==='parameter'?layer().values[Number(key.slice(5))]:r.scope==='layer'?layer()[key]:r.scope==='state'?state[key]:state.effects[r.scope].value;const display=M.locked(state)&&['scaleX','scaleY','rotation'].includes(key)?M.tileLayer(layer(),state)[key]:value;
 if(key==='rotation')r.slider.step=r.number.step=M.locked(state)?90:1;
 if(key==='scaleX'||key==='scaleY'){
  const flip=Math.abs(M.tileLayer(layer(),state).rotation)===90;
  const constrained=M.locked(state)&&state[(key==='scaleX')!==flip?'tileX':'tileY'];
  r.slider.max=r.number.max=constrained?1:3;
  r.number.step=constrained?'any':.01;
 }
 r.slider.value=display;
 r.slider.style.setProperty('--amount',100*(r.slider.valueAsNumber-r.slider.min)/(r.slider.max-r.slider.min)+'%');r.number.value=typeof display==="number"?Number(display.toFixed(5)):display;}
range('opacity-control','opacity','불투명도',0,1,.01);
for(const item of [['rotation','회전',-180,180,1],['offsetX','오프셋 X',-.5,.5,.01],['offsetY','오프셋 Y',-.5,.5,.01],['scaleX','스케일 X',.1,3,.01],['scaleY','스케일 Y',.1,3,.01]])range('transform-controls',...item);
range('repeat-controls','repeatX','반복 X',1,12,1,'state');
range('repeat-controls','repeatY','반복 Y',1,12,1,'state');
range('tile-blend-control','edgeFade','가장자리 감쇠',0,.5,.01,'state');
range('tile-blend-control','tileBlend','타일 경계 블렌드',.05,.5,.01,'state');
range('source-controls','radius','반경 · 크기',.15,.85,.01);range('source-controls','noise','노이즈 크기',1,12,.1);range('source-controls','distort','왜곡 강도',0,1,.01);range('circle-controls','softness','부드러움',0,1,.01);
range('circle-controls','power','감쇠',.1,10,.01);
range('speed-control','speed','속도',.1,3,.1,'state');
for(const [key,label,min,max,step]of M.effects){const details=document.createElement('details');details.className='tc-effect';details.dataset.effect=key;details.open=key==='bloom';details.innerHTML=`<summary><span>${label}</span><input id="fx-${key}" type="checkbox" aria-label="${label} 사용"></summary><div id="effect-${key}"></div>`;$('effects').append(details);range('effect-'+key,'fx-'+key,label+' 강도',min,max,step,key);const checkbox=$('fx-'+key);checkbox.onclick=e=>e.stopPropagation();checkbox.onchange=()=>change(()=>{state.effects[key].enabled=checkbox.checked;if(checkbox.checked){if(state.effects[key].value===0)state.effects[key].value=M.effects.find(e=>e[0]===key)[5];bypass=false;$('bypass').setAttribute('aria-pressed','false');}});}
range('effect-directional','directionalAngle','방향 (°)',-180,180,1,'state');
for(const [key,text]of Object.entries({mirror:'대칭 소재에서는 변화가 작을 수 있습니다.',kaleido:'비대칭 소재에서 분할 효과를 쉽게 확인할 수 있습니다.'})){const p=document.createElement('p');p.className='effect-hint';p.textContent=text;document.querySelector('[data-effect='+key+']').append(p);}
for(const [name,colors]of Object.entries(M.palettes)){const b=document.createElement('button');b.innerHTML=`<i style="background:linear-gradient(90deg,${colors.join(',')})"></i>${name}`;b.onclick=()=>{change(()=>{state.gradient=true;state.stops=M.stops(colors);});selectedStop=1;syncGradient();draw();};$('palettes').append(b);}
const syncProfile=installProfile({
 layer,change,requestDraw,
 begin(){pending=clone(state);},
 finish(){if(pending)history(pending);syncLayers();}
});
const browser=createGeneratorLibrary({
 layer,selectType,status,renderer:()=>renderer,
 applyLayer(saved){
  if(saved.image){stop(false);gamePanel.view('base');}
  document.querySelector('[data-prop="0"]').click();change(()=>state.layers[state.selected]=saved);}
});
$('close-layer-dialog').onclick=()=>$('layer-preset-dialog').close();
function selectType(index,carry=false,reset=false){
 const current=layer();
 browser.remember(index);
 if(!carry)document.querySelector('[data-prop="0"]').click();
 change(()=>{
  if(!reset&&current.type===index&&current.values)return;
  const next=M.procedural(index);
  if(carry)G.carrySettings(current,next);
  if(!carry)delete current.mods;
  for(const key of ['profile','rayProfile','widthCurve','fadeCurve','headCurve','lengthCurve']){
   if(next[key])current[key]=next[key];
   else delete current[key];
  }
  if(!next.smoothNoise)delete current.smoothNoise;
  else if(!carry||current.smoothNoise===undefined)current.smoothNoise=true;
  if(current.image)current.name='Layer '+(state.selected+1);
  delete current.image;
  delete current.imageChannel;
  current.type=index;
  delete current.softness;
  delete current.power;
  delete current.values;
  if(next.values)current.values=next.values;
  else Object.assign(current,{radius:next.radius,noise:next.noise,distort:next.distort,seed:next.seed});
  if(current.mods)current.mods=G.validate(current.mods,current);
 });
}
const layerThumbs=new Map();
function syncLayers(){const list=$('layers');list.replaceChildren();state.layers.forEach((l,i)=>{const row=document.createElement('div');row.className='tc-layer'+(state.selected===i?' selected':'');row.innerHTML=`<label class="tc-layer-check"><input type="checkbox" aria-label="레이어 ${i+1} 표시"></label><button aria-label="레이어 ${i+1} 선택"><canvas width="48" height="48" aria-hidden="true"></canvas><span class="tc-layer-name"></span></button>`;row.querySelector('input').checked=l.visible;row.querySelector('input').onchange=e=>change(()=>l.visible=e.target.checked);row.querySelector('span.tc-layer-name').textContent=l.name;const mode=document.createElement('small');
 mode.textContent=Array.from($('blend').options).find(o=>o.value===l.blend).textContent.split(' ')[0];
 row.querySelector('button').append(mode);
 row.querySelector('button').setAttribute('aria-pressed',String(state.selected===i));row.querySelector('button').onclick=()=>{if(pending)history(pending);state.selected=i;sync();persist();};list.append(row);if(renderer){const scene=clone(state);scene.layers=[{...l,visible:true,blend:'add',opacity:1}];const thumb=row.querySelector('canvas');
 const key=JSON.stringify([scene.layers[0],state.gradient&&state.stops,state.tileLock,state.tiling,state.tileX,state.tileY,state.tileBlend,state.wrapTransform,state.temporal,state.time,state.duration,state.loop,state.repeatX,state.repeatY,state.edgeFade]);
 const previous=layerThumbs.get(i);
 if(previous?.key===key)thumb.replaceWith(previous.thumb);
 else{
  renderer.render(thumb,scene,{size:48,time:state.time,bypass:true,thumbnail:true});
  layerThumbs.set(i,{key,thumb});
 }}});$('add-layer').disabled=state.layers.length>=8;$('duplicate').disabled=state.layers.length>=8;$('remove-layer').disabled=state.layers.length<=1;$('move-up').disabled=state.selected===0;$('move-down').disabled=state.selected===state.layers.length-1;}
function syncGradient(){selectedStop=Math.max(0,Math.min(selectedStop,state.stops.length-1));$('ramp').style.background='linear-gradient(90deg,'+state.stops.map(s=>s.color+' '+(s.position*100)+'%').join(',')+')';$('gradient-stops').replaceChildren();state.stops.forEach((s,i)=>{const b=document.createElement('button');b.style.background=s.color;
 b.style.left=s.position*100+'%';
 b.dataset.stop=i;
 b.setAttribute('aria-label','정지점 '+(i+1)+' · '+Math.round(s.position*100)+'%');b.setAttribute('aria-pressed',String(i===selectedStop));b.onclick=()=>{selectedStop=i;syncGradient();};$('gradient-stops').append(b);});$('stop-position').value=Math.round(state.stops[selectedStop].position*100);$('stop-color').value=state.stops[selectedStop].color;$('delete-stop').disabled=state.stops.length<=2;$('add-stop').disabled=state.stops.length>=8;}
const upgrade=document.createElement('button');
upgrade.className='full-button';
upgrade.textContent='소재별 기본값으로 전환';
upgrade.title='이전 프리셋을 새 수식으로 전환합니다. 실행 취소로 복원할 수 있습니다.';
upgrade.onclick=()=>selectType(layer().type);
$('source-controls').before(upgrade);
let modifierFamily;
function syncModifiers(){
 const family=G.familyOf(layer().type)+Boolean(layer().values)+M.isEffect(layer());
 if(family!==modifierFamily){
  modifierFamily=family;
  for(const key of ranges.keys())if(key.startsWith('mod-'))ranges.delete(key);
  const root=$('modifier-groups');
  for(const section of document.querySelectorAll(".mod-section"))section.replaceChildren();
  for(const [title,list] of G.sections(layer())){
   const keys=list.split(' ');
   const details=document.createElement('details');
   const summary=document.createElement('summary');
   summary.textContent=title;
   const reset=document.createElement('button');
   reset.type='button';
   reset.textContent='↺';
   reset.title=title+' 초기화';
   reset.setAttribute('aria-label',reset.title);
   reset.onclick=e=>{
    e.preventDefault();
    change(()=>{for(const key of keys)if(layer().mods)delete layer().mods[key];});
   };
   summary.append(reset);
   const body=document.createElement('div');
   body.id='controls-'+keys[0];
   details.append(summary,body);
   const destination=title==='Pivot'?$('pivot-controls'):title==='Animation'?$('anim-mods'):root;
   if(destination!==root){
    summary.firstChild.textContent=title==='Pivot'?'피벗':'선택 레이어 움직임';
    details.open=true;
   }
   destination.append(details);
   for(const key of keys){
    const [title,min,max,step]=G.controls[key];
    if(!Array.isArray(min)){
     range(body.id,'mod-'+key,title,min,max,step,'mod');
     continue;
    }
    const row=document.createElement('label');
    row.className='tc-field mode-field';
    row.textContent=title;
    const select=document.createElement('select');
    select.dataset.mod=key;
    min.forEach((text,index)=>select.add(new Option(text,index)));
    select.onchange=()=>change(()=>setModifier(key,Number(select.value)));
    const clear=document.createElement('button');
    clear.type='button';
    clear.textContent='↺';
    clear.title=title+' 초기화';
    clear.setAttribute('aria-label',clear.title);
    clear.onclick=e=>{e.preventDefault();change(()=>setModifier(key,0));};
    row.append(select,clear);
    body.append(row);
   }
  }
 }
 for(const el of document.querySelectorAll('.mod-section select'))el.value=modifierValue(el.dataset.mod);
 syncModifierVisibility();
 const customNoise=modifierValue('algorithm')||modifierValue('fractal');
 const customCell=modifierValue('output');
 const name=M.materials[layer().type][0];
 EmberParameters[name]?.forEach(([label],i)=>{
  const input=$('control-slot-'+i);
  if(!input)return;
  if(M.fluid(layer())?.kernel==='trail')return;
  if(M.fluid(layer())?.kernel==='bolt'){
   if(i===21)$('fluid-21').parentElement.hidden=!EmberPaths.hasEndpoints(layer());
   const mode=layer().values[0];
   if(i===10)input.parentElement.hidden=![2,3,5].includes(mode);
   if(i===11){
    input.parentElement.querySelector('span').textContent=mode===6?'방사 수':label;
    $('fluid-11').parentElement.hidden=mode===4;
   }
   return;
  }
  input.parentElement.hidden=customNoise?i!==0:customCell?i!==(name==='Cell'?1:0):
   !!modifierValue('fill')&&['Outline Width','Ring Width','Glow Power'].includes(label);
 });
}
function syncModifierVisibility(){
 const off=key=>!modifierValue(key);
 const hide=(keys,hidden)=>{
  for(const key of keys.split(' ')){
   const input=$('control-mod-'+key)||document.querySelector('[data-mod="'+key+'"]');
   if(input)input.parentElement.hidden=hidden;
  }
 };
 const cell=modifierValue('output');
 const single=modifierValue('fractal')===1;
 const base=off('algorithm')&&off('fractal');
 hide('stroke',modifierValue('fill')<2);
 hide('metric jitter',!cell);
 hide('edge smooth',cell!==5);
 hide('octaves',base||single);
 hide('lacunarity gain',base||single||modifierValue('octaves')===1);
 hide('scaleY',!off('link'));
 hide('frequency iterations evolution',off('warp'));
 hide('flowCells flowSpeed flowRough',off('flowAmount'));
 hide('amplitude cycles waveSpeed',off('wave'));
 hide('spacing decay',modifierValue('count')===1);
 hide('rays rayWidth length center spin',off('rayMix'));
 if($('controls-lengthVar'))$('controls-lengthVar').parentElement.hidden=off('rayMix');
 hide('dash',modifierValue('duty')===1);
}
function syncDependentParameters(){
 const kernel=M.fluid(layer())?.kernel;
 if(!layer().values||(kernel!=='trail'&&kernel!=='bolt'&&!M.isEffect(layer())))return;
 const v=layer().values;
 const hide=(slots,hidden)=>{
  for(const i of slots){
   const input=$('control-slot-'+i);
   if(input)input.parentElement.hidden=hidden;
  }
 };
 if(M.isEffect(layer())){
  const effect=EmberEffects.entries[layer().type-M.firstEffect].kernel;
  if(effect==='Ring')hide([5],v[4]===1);
  hide([11],!v[10]);
  hide([12],!v[10]&&effect!=='Spotlight'&&effect!=='Fire');
  if(v.length===27){
   $('ray-variation').parentElement.hidden=!v[18];
   hide([24,25,26],!v[23]);
  }
  return;
 }
 if(kernel==='bolt'){
  hide([8],!v[7]);
  hide([12],v[0]===6||!v[11]);
  hide([13,14,15],v[0]===6||!v[11]||!v[12]);
  return;
 }
 const slash=v[0]===3&&v.length===66&&!v[65];
 hide([10],v[9]===1);
 hide([12],v[0]===2);
 hide([39,40,41,42],!v[38]&&!v[43]);
 hide([60],slash);
 hide([3,4,14],slash&&!v[64]);
 hide([13],slash&&!v[64]&&!v[53]);
 $('fluid-53').parentElement.hidden=!v[53];
 if(layer().values[0]===3&&layer().values.length===66){
  for(const slot of [62,63,64])$('control-slot-'+slot).parentElement.hidden=!!layer().values[65];
 }
 $('control-slot-31').parentElement.hidden=layer().values[24]<2;
 $('control-slot-59').parentElement.hidden=layer().values[54]===1;
 $('cut-region').value=layer().values[46];
}
let displayedSpec,displayedTrailMode;
function syncParameters(name){
 const spec=layer().values?EmberParameters[name]:null;
 upgrade.hidden=!!spec||!EmberParameters[name];
 const kernel=M.fluid(layer())?.kernel;
 const isFlow=!!G.indexedModes(kernel);
 const trailMode=kernel==='trail'?layer().values[0]:null;
 if(displayedSpec===spec&&displayedTrailMode===trailMode)return;
 displayedTrailMode=trailMode;
 displayedSpec=spec;
 for(const key of ranges.keys())if(key.startsWith('slot-'))ranges.delete(key);
 $('procedural-controls').replaceChildren();$('wave-groups').replaceChildren();$('fine-ray-controls').replaceChildren();
 $('source-controls').hidden=!!spec||!!layer().image;
 $('blade-fields').replaceChildren();
 $('blade-controls').hidden=trailMode!==5;
 const primary=trailMode===5?[1,2,20,21,22,53,38,39,44,24,31,25,33,6]:
  trailMode===3&&spec.length===66?[1,62,2,63,64,13,14,24,31,25,53,6]:
  trailMode===2?[1,23,9,53,24,31,25,26,38,39,44,33,6]:
  trailMode!==null?[1,2,53,24,31,25,26,38,39,44,33,6]:[];
 const blade=trailMode===5?[27,28,29,30]:[];
 const order=trailMode===null?spec?.map((_,i)=>i)??[]:
  [38,39,44,33,54,55,56,57,58,59,46,40,41,42,43,45,32,34,35,36,37,61,47,48,49,50,51,52,60,3,4,5,7,8,9,10,26,11,12,13,14,15,16,17,18,19].filter(i=>!primary.includes(i));
 if(trailMode!==null&&spec.length===66)order.push(65);
 [...primary,...blade,...order].forEach(i=>{
  const [label,min,max,step]=spec[i];
  if(isFlow&&i===0)return;
  let container='procedural-controls';
  const fluid=M.fluid(layer());
  if(blade.includes(i))container='blade-fields';
  else if(fluid){
   const trailSections={3:47,4:47,5:47,26:7,60:47,61:32,65:15};
   const start=primary.includes(i)?undefined:(kernel==='trail'?trailSections[i]:undefined)??Object.keys(fluid.sections).filter(n=>Number(n)<=i).pop();
   if(start!==undefined){
    container='fluid-'+start;
    if(!$(container)){
     const d=document.createElement('details');
     d.innerHTML='<summary>'+fluid.sections[start]+'</summary><div class="fields" id="'+container+'"></div>';
     if(kernel==='trail'&&Number(start)===53){
      d.open=spec[53][4]>0;
      const hint=document.createElement('small');
      hint.textContent='변형점마다 다른 폭으로 윤곽과 내부 결을 좌우로 밀어냅니다. 양끝 이동을 0으로 두면 좌우 끝을 고정합니다.';
      d.querySelector('.fields').append(hint);
     }
     $('wave-groups').append(d);
    }
   }
  }else if(M.isEffect(layer())&&i>=23){
   container='fine-ray-controls';
  }else if(M.isEffect(layer())&&i>=18){
   if(i===18){
    const shuffle=document.createElement('button');
    shuffle.id='shuffle-rays';shuffle.className='full-button';
    shuffle.textContent='⤨  빛줄기 다시 뽑기';
    shuffle.title='시드를 바꿔 빛줄기를 다시 배치합니다. 랜덤 강도가 0이면 켭니다.';
    shuffle.onclick=()=>change(()=>{
     const values=layer().values;
     values[7]=(values[7]+1+Math.floor(Math.random()*9999))%10000;
     if(values[18]===0)values[18]=spec[18][4]||.78;
    });
    const section=document.createElement('details');
    section.innerHTML='<summary>빛줄기 랜덤 설정</summary><div class="fields" id="ray-variation"></div>';
    $('wave-groups').prepend(section);
    $('procedural-controls').append(shuffle);
   }else container='ray-variation';
  }else if(M.isEffect(layer())&&i>=8){
   const [id,title]=i<10?['variation','불규칙성']:i<13?['breakup','끊김']:i<17?['spread','번짐 · 디테일']:['flow','움직임'];
   container='fx-'+id;
   if(!$(container)){
    const d=document.createElement('details');
    d.innerHTML='<summary>'+title+'</summary><div class="fields" id="'+container+'"></div>';
    $('wave-groups').append(d);
   }
  }else if(M.isWave(layer())&&i>=8){
   container=i<12||i>=16?'wave-peaks':'wave-detail';
   if(i===8||i===12){
    const d=document.createElement('details');
    d.innerHTML='<summary>'+(i===8?(spec.length>16?'피크 · 감쇠 · 번짐':'피크 · 감쇠'):'디테일 · 움직임')+'</summary><div class="fields" id="'+container+'"></div>';
    $('wave-groups').append(d);
   }
  }
  if(kernel==='trail'&&i===46){
   const row=document.createElement('label');
   row.className='tc-field mode-field';row.textContent=label;
   const region=document.createElement('select');
   region.id='cut-region';region.setAttribute('aria-label',label);
   EmberTrailShape.regions.forEach((name,index)=>region.add(new Option(name,index)));
   region.onchange=()=>change(()=>layer().values[i]=Number(region.value));
   const reset=document.createElement('button');
   reset.type='button';reset.textContent='↺';reset.title=label+' 초기화';
   reset.onclick=e=>{e.preventDefault();change(()=>layer().values[i]=spec[i][4]);};
   row.append(region,reset);$(container).append(row);
   return;
  }
  const title=trailMode!==null&&i===2&&trailMode!==5?'중심 위치':label;
  range(container,'slot-'+i,title,min,max,step,'parameter');
  if(trailMode!==null&&i===24){
   const row=$('control-slot-24').parentElement;
   row.title='1은 한 줄로 이어지고, 2부터 분기 시작 지점에서 여러 갈래로 나뉩니다.';
  }
  if(trailMode!==null&&i===6){
   const shuffle=document.createElement('button');
   shuffle.className='full-button';shuffle.id='shuffle-trail';
   shuffle.textContent='⤨  형태 다시 뽑기';
   shuffle.onclick=()=>change(()=>{
    const p=layer().values;
    p[6]=(p[6]+1+Math.floor(Math.random()*9999))%10000;
    if(!p[25])p[25]=.6;
   });
   $('procedural-controls').append(shuffle);
  }
 });
}
for(const [id,label] of Object.entries(M.tileMethods))$('tile-method').add(new Option(label,id));
$('tile-method').onchange=e=>change(()=>layer().tileMethod=e.target.value);
for(const key of ['temporal','tileLock','linkRepeat','wrapTransform']){
 $(key).onchange=e=>change(()=>{
  state[key]=e.target.checked;
  if(key==='linkRepeat'&&state.linkRepeat)state.repeatY=state.repeatX;
 });
}
for(const key of ['tileX','tileY']){
 $(key).onclick=()=>change(()=>{
  state[key]=!state[key];
  if(!state.tileX&&!state.tileY)state[key==='tileX'?'tileY':'tileX']=true;
 });
}
let lastRepeat=3;
function previewCount(count,fit){
 if(count>1)lastRepeat=count;
 viewer.setRepeat(count);
 if(fit)viewer.fit();
 for(const b of $('preview-counts').children)b.setAttribute('aria-pressed',String(Number(b.value)===count));
}
for(const count of [1,3,5,9]){
 const button=document.createElement('button');
 button.value=count;
 button.textContent=count+'×'+count;
 button.setAttribute('aria-pressed',String(count===1));
 button.onclick=()=>previewCount(count,true);
 $('preview-counts').append(button);
}
$('highlight-seams').onchange=e=>{viewer.highlight=e.target.checked;viewer.paint();};
$('smooth-noise').onchange=e=>change(()=>layer().smoothNoise=e.target.checked);
function sync(){
 gamePanel.sync();
 $('noise-mode').hidden=!layer().values||!M.supportsNoise(layer().type);
 $('smooth-noise').checked=!!layer().smoothNoise;
 for(const key of ['temporal','tileLock','linkRepeat','wrapTransform'])$(key).checked=state[key];
 for(const key of ['tileX','tileY'])$(key).setAttribute('aria-pressed',String(state[key]));
 $('tile-method').value=layer().tileMethod;
 $('tile-method').closest('label').hidden=!!layer().image;
 $('wrapTransform').closest('label').hidden=M.locked(state)||M.tileMethod(layer())!=='wrap';
 $('resolved-method').textContent=layer().tileMethod==='auto'?'Auto → '+(M.nativeTile(layer(),state)?'주기 생성':M.tileMethods[M.tileMethod(layer())]):'';
 $('spatial-options').hidden=!state.tiling;
 for(const axis of ['X','Y'])ranges.get('repeat'+axis).slider.parentElement.hidden=!state['tile'+axis];

 const [name,label,category]=M.materials[layer().type];
 syncParameters(name);
 syncProfile();
 const disk=layer().type===2&&layer().softness!==undefined;
 $('circle-controls').hidden=!disk;
 for(const id of ['noise','distort'])ranges.get(id).slider.parentElement.hidden=disk;
 const asset=VKFXImages.get(layer().image);
 $('image-options').hidden=!asset;
 $('source-controls').hidden=!!asset||!!layer().values;
 if(asset){
  $('image-name').textContent=asset.name+' · '+asset.bitmap.width+' × '+asset.bitmap.height;
  $('image-channel').value=layer().imageChannel;
 }
 document.querySelector('.seed-row').hidden=disk||!!layer().values||!!asset;
 $('param-title').textContent=G.groupFor(layer()).title+' · Basic';
 syncModifiers();
 syncDependentParameters();
 for(const key of ranges.keys())syncRange(key);$('layer-name').value=layer().name;$('blend').value=layer().blend;$('polar').checked=layer().polar;$('invert').checked=layer().invert;$('seed').value=layer().seed;$('loop').checked=state.loop;$('tileable').checked=state.tiling;syncDimensions();$('fps').value=state.fps;$('duration').value=state.duration;$('gradient-enabled').checked=state.gradient;for(const [key]of M.effects){$('fx-'+key).checked=state.effects[key].enabled;document.querySelector(`[data-effect="${key}"]`).classList.toggle('active',state.effects[key].enabled);}browser.sync();$('selected-label').textContent=layer().name;syncLayers();syncGradient();}
const previewLimit=$('preview-limit');
try{
 const saved=localStorage.getItem('ember-preview-limit');
 if(['128','256','0'].includes(saved))previewLimit.value=saved;
}catch{}
previewLimit.onchange=()=>{
 try{localStorage.setItem('ember-preview-limit',previewLimit.value);}catch{}
 requestDraw();
};
function draw(){if(!renderer)return;try{
 const lock=M.locked(state),effective=M.tileLayer(layer(),state);
 $('lock-info').hidden=!lock;
 if(lock){
  const adjusted=effective.values?.flatMap((v,i)=>v===layer().values[i]?[]:[EmberParameters[M.materials[effective.type][0]][i][0]+' '+Number(v.toFixed(2))])||[];
  $('lock-info').textContent='순환 이동 · '+effective.rotation+'° · 반복 '+Number((1/effective.scaleX).toFixed(2))+' × '+Number((1/effective.scaleY).toFixed(2))+(adjusted.length?' · '+adjusted.join(' / '):'');
 }
 const size=Math.min(state.resolution,Number(previewLimit.value)||state.resolution);
 if(gamePanel.mode==='base')renderer.render($('preview'),state,{size,channel:viewChannel,bypass});
 else{
  put($('preview'),EmberVFX.render(renderer,state,{size,bypass},gamePanel.mode));
  if(renderer.lastTarget===$('preview'))renderer.lastTarget=null;
 }
 const dims=M.dimensions(state);
 $('resolution-label').textContent=(size===state.resolution?'':'미리보기 '+M.dimensions(state,size).join(' × ')+' · 출력 ')+dims.join(' × ')+' px';
 viewer?.update(...dims);
 $('timeline').value=state.time;
 const frames=Math.max(1,Math.round(state.fps*duration()));
 if($('ticks').dataset.frames!==String(frames)){
  $('ticks').dataset.frames=frames;
  $('ticks').replaceChildren();
  const steps=Math.min(8,frames);
  for(let i=0;i<=steps;i++){
   const tick=document.createElement('span');
   tick.textContent=Math.round(i*frames/steps);
   $('ticks').append(tick);
  }
 }
 $('frame-line').style.left=(state.time*100)+'%';
 $('frame-line').firstElementChild.textContent=Math.round(state.time*frames);
 $('time-read').textContent=(state.time*duration()).toFixed(2)+' / '+duration().toFixed(2)+' s';$('effective-duration').textContent='속도 적용 후 '+duration().toFixed(2)+'초';$('animation-info').textContent=state.fps+' FPS · '+duration().toFixed(2)+'초 · '+Math.max(1,Math.round(state.fps*duration()))+'프레임';}catch(e){stop(false);status(e.message);}}
function stop(redraw=true){playing=false;cancelAnimationFrame(raf);$('play').textContent='▶';$('play').setAttribute('aria-label','애니메이션 재생');if(redraw)draw();}
function tick(now){if(!playing)return;if(document.hidden){last=now;raf=requestAnimationFrame(tick);return;}elapsed+=Math.min(.15,(now-last)/1000);last=now;if(elapsed>=1/state.fps){state.time+=elapsed/duration();elapsed=0;if(state.time>=1){if(state.loop)state.time%=1;else{state.time=1;stop();persist();return;}}draw();}raf=requestAnimationFrame(tick);}
$('play').onclick=()=>{if(playing){stop();persist();return;}if(state.time>=1)state.time=0;playing=true;elapsed=0;last=performance.now();$('play').textContent='Ⅱ';$('play').setAttribute('aria-label','애니메이션 일시정지');raf=requestAnimationFrame(tick);};$('rewind').onclick=()=>{stop(false);state.time=0;draw();persist();};$('timeline').oninput=e=>{const time=Number(e.target.value);stop(false);state.time=time;requestDraw();};$('timeline').onchange=persist;
$('layer-name').onchange=e=>change(()=>layer().name=e.target.value.trim()||'Layer');$('blend').onchange=e=>change(()=>layer().blend=e.target.value);for(const key of ['polar','invert'])$(key).onchange=e=>change(()=>layer()[key]=e.target.checked);$('seed').onchange=e=>change(()=>layer().seed=Math.round(Math.max(0,Math.min(99999,Number(e.target.value)||0))));$('random-seed').onclick=()=>change(()=>layer().seed=Math.floor(Math.random()*100000));
$('image-channel').onchange=e=>change(()=>layer().imageChannel=e.target.value);
$('image-size').onclick=()=>{
 const {width,height}=VKFXImages.get(layer().image).bitmap;
 const scale=Math.max(64,Math.min(2048,Math.max(width,height)))/Math.max(width,height);
 resizeProject([width,height].map(v=>Math.max(16,Math.round(v*scale))));
};
$('reset-layer').onclick=()=>change(()=>{const l=layer();
 if(l.image){
  const {image,type,name,blend,visible}=l;
  state.layers[state.selected]={...M.layer(type),image,imageChannel:'rgba',name,blend,visible};
  return;
 }
 if(l.values){l.values=M.procedural(l.type).values;delete l.profile;delete l.rayProfile;delete l.widthCurve;delete l.fadeCurve;delete l.headCurve;delete l.lengthCurve;return;}state.layers[state.selected]={...M.procedural(l.type),name:l.name,blend:l.blend,visible:l.visible};});$('add-layer').onclick=()=>changeStack(()=>{if(state.layers.length>=8)return;state.layers.unshift({...M.newScene().layers[0],name:'Layer '+(state.layers.length+1)});state.selected=0;});$('duplicate').onclick=()=>changeStack(()=>{if(state.layers.length>=8)return;state.layers.splice(state.selected,0,{...clone(layer()),name:(layer().name+' 복제').slice(0,32)});});$('remove-layer').onclick=()=>changeStack(()=>{if(state.layers.length<=1)return;state.layers.splice(state.selected,1);state.selected=Math.min(state.selected,state.layers.length-1);});
for(const [id,delta]of [['move-up',-1],['move-down',1]])$(id).onclick=()=>changeStack(()=>{const from=state.selected,to=from+delta;if(to<0||to>=state.layers.length)return;[state.layers[from],state.layers[to]]=[state.layers[to],state.layers[from]];state.selected=to;});
const outputSelect=$('resolution');
for(const ratio of [2,4,8,.5,.25,.125]){
 const group=document.createElement('optgroup');
 group.label=ratio>1?ratio+':1':'1:'+1/ratio;
 for(const n of [256,512,1024,2048]){
  const pair=ratio>1?[n,n/ratio]:[n*ratio,n];
  group.append(new Option(pair.join(' × '),pair.join('x')));
 }
 outputSelect.append(group);
}
outputSelect.add(new Option('직접 입력…','custom'));
function setSizeOption(select,value,label){
 if(!Array.from(select.options).some(o=>o.value===value)){
  select.querySelector('[data-custom]')?.remove();
  const option=new Option(label,value);option.dataset.custom='1';select.add(option,0);
 }
 select.value=value;
}
function syncDimensions(){
 const pair=M.dimensions(state);
 setSizeOption(outputSelect,state.dimensions?pair.join('x'):String(state.resolution),pair.join(' × '));
}
function resizeProject(pair){
 change(()=>{
  state.resolution=Math.max(...pair);
  if(pair.length===1)delete state.dimensions;
  else state.dimensions=pair;
 });
}
outputSelect.onchange=()=>{
 if(outputSelect.value!=='custom')return resizeProject(outputSelect.value.split('x').map(Number));
 syncDimensions();
 const [w,h]=M.dimensions(state);
 $('output-width').value=w;$('output-height').value=h;
 $('dimensions-dialog').showModal();
};
$('dimensions-close').onclick=()=>$('dimensions-dialog').close();
$('dimensions-dialog').onclose=()=>$('output-width').setCustomValidity('');
$('dimensions-form').onsubmit=e=>{
 e.preventDefault();
 const pair=[$('output-width').valueAsNumber,$('output-height').valueAsNumber];
 if(Math.max(...pair)<64){$('output-width').setCustomValidity('긴 변은 64px 이상이어야 합니다.');$('output-width').reportValidity();return;}
 $('dimensions-dialog').close();resizeProject(pair);
};
$('dimensions-form').oninput=()=>$('output-width').setCustomValidity('');
for(const key of ['fps','duration'])$(key).onchange=e=>change(()=>{const n=Number(e.target.value);if(!Number.isFinite(n))return;state[key]=key==='duration'?Math.max(.5,Math.min(8,n)):n;});$('loop').onchange=e=>change(()=>state.loop=e.target.checked);$('tileable').onchange=e=>change(()=>state.tiling=e.target.checked);$('gradient-enabled').onchange=e=>change(()=>state.gradient=e.target.checked);
$('add-stop').onclick=()=>{if(state.stops.length>=8)return;change(()=>{const neighbour=state.stops[selectedStop+1]??state.stops[selectedStop-1];const position=(state.stops[selectedStop].position+neighbour.position)/2;const stop={position,color:state.stops[selectedStop].color};state.stops.push(stop);state.stops.sort((a,b)=>a.position-b.position);selectedStop=state.stops.indexOf(stop);});};$('delete-stop').onclick=()=>{if(state.stops.length<=2)return;change(()=>state.stops.splice(selectedStop,1));};$('stop-position').onchange=e=>change(()=>{const value=Number(e.target.value);if(!Number.isFinite(value))return;const stop=state.stops[selectedStop];stop.position=Math.max(0,Math.min(1,value/100));state.stops.sort((a,b)=>a.position-b.position);selectedStop=state.stops.indexOf(stop);});let colorBefore;
$('stop-color').oninput=e=>{colorBefore??=clone(state);state.stops[selectedStop].color=e.target.value;syncGradient();requestDraw();};$('stop-color').onchange=()=>{if(colorBefore)history(colorBefore);colorBefore=null;draw();};
const stopsBar=$('gradient-stops');
let dragStop;
stopsBar.onpointerdown=event=>{
 if(event.button!==0||!event.target.matches('[data-stop]'))return;
 selectedStop=Number(event.target.dataset.stop);
 dragStop={before:clone(state),stop:state.stops[selectedStop],id:event.pointerId};
 stopsBar.setPointerCapture(event.pointerId);
 syncGradient();
};
stopsBar.onpointermove=event=>{
 if(dragStop?.id!==event.pointerId)return;
 const rect=stopsBar.getBoundingClientRect();
 dragStop.stop.position=Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width));
 state.stops.sort((a,b)=>a.position-b.position);
 selectedStop=state.stops.indexOf(dragStop.stop);
 syncGradient();
 requestDraw();
};
stopsBar.onlostpointercapture=()=>{
 if(dragStop)history(dragStop.before);
 dragStop=null;
};
$('ramp').onclick=e=>{if(state.stops.length>=8)return;const r=e.currentTarget.getBoundingClientRect(),position=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));change(()=>{const stop={position,color:state.stops[selectedStop].color};state.stops.push(stop);state.stops.sort((a,b)=>a.position-b.position);selectedStop=state.stops.indexOf(stop);});};
$('checker-bg').onchange=e=>{viewer.checker=e.target.checked;viewer.paint();};$('fit-view').onclick=()=>viewer.fit();$('actual-view').onclick=()=>viewer.actual();document.querySelectorAll('[data-channel]').forEach(b=>b.onclick=()=>{viewChannel=b.dataset.channel;gamePanel.view('base');document.querySelectorAll('[data-channel]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));draw();});$('bypass').onclick=()=>{bypass=!bypass;$('bypass').setAttribute('aria-pressed',String(bypass));draw();};
$('show-boundary').onchange=e=>{viewer.boundary=e.target.checked;$('resolution-label').hidden=!viewer.boundary;viewer.paint();try{localStorage.setItem('ember-view-boundary',String(viewer.boundary));}catch{}};
$('samples').onchange=e=>{if(!e.target.value)return;stop(false);change(()=>{state=M.sample(e.target.value);selectedStop=1;});draw();e.target.value='';status('샘플을 불러왔습니다. 이전 작업은 실행 취소로 복원할 수 있습니다.');};
$('undo').onclick=()=>{if(!undo.length)return;stop(false);redo.push(clone(state));state=undo.pop();pending=null;sync();draw();persist();$('undo').disabled=!undo.length;$('redo').disabled=!redo.length;};$('redo').onclick=()=>{if(!redo.length)return;stop(false);undo.push(clone(state));state=redo.pop();pending=null;sync();draw();persist();$('undo').disabled=!undo.length;$('redo').disabled=!redo.length;};
function channelAction(index,pack){
 if(!pack){
  gamePanel.view(gamePanel.mode==='solo'+index?'base':'solo'+index);
  return;
 }
 stop(false);
 try{
  change(()=>EmberVFX.capture(state,index,gamePanel.mode,viewChannel,bypass));
  $('export-format').value='pack';
  status('현재 프레임을 '+'RGBA'[index]+' 채널에 고정했습니다. '+(index+1)+' 키로 확인 · Ctrl+Z로 복원');
 }catch(error){status(error.message);}
}
for(const b of document.querySelectorAll('[data-solo]')){
 b.onclick=e=>channelAction(Number(b.dataset.solo),e.ctrlKey||e.metaKey||e.shiftKey);
}
document.addEventListener('keydown',e=>{
 if(busy||e.defaultPrevented||e.isComposing||document.querySelector('dialog[open]')||
    e.target.isContentEditable||e.target.closest('input, textarea, select'))return;
 if(e.key==='Delete'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!pending&&
    !e.target.closest('#profile,#gradient-stops,#bolt-endpoints')&&!$('remove-layer').disabled){
  e.preventDefault();
  $('remove-layer').click();
 }
 const number=/^(?:Digit|Numpad)([1-4])$/.exec(e.code);
 if(number&&!e.altKey){
  e.preventDefault();
  if(!e.repeat)channelAction(Number(number[1])-1,e.ctrlKey||e.metaKey||e.shiftKey);
  return;
 }
 if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){
  if(e.code==='Space'&&(!e.target.matches('button,summary')||$('stage').matches(':hover')||e.target.closest('.view-head'))){
   e.preventDefault();
   if(!e.repeat)previewCount(viewer.count===1?lastRepeat:1,true);
   return;
  }
  if(e.code==='KeyP'&&!e.repeat){e.preventDefault();$('play').click();return;}
 }
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click();}});
const results=document.createElement('div');results.id='export-results';results.hidden=true;$('export-progress').after(results);
function clearResults(){for(const url of resultUrls)URL.revokeObjectURL(url);resultUrls=[];results.replaceChildren();results.hidden=true;}
function showResults(files){clearResults();results.hidden=false;for(const {blob,name}of files){const url=URL.createObjectURL(blob);resultUrls.push(url);const a=document.createElement('a');a.href=url;a.download=name;a.textContent=name+' 다운로드';a.onclick=()=>status(name+' 다운로드를 요청했습니다.');results.append(a);}}
function jsonBlob(value){return new Blob([JSON.stringify(value,null,2)],{type:'application/json'});}
function filename(){return (layer().name||'texture').replace(/[^a-zA-Z0-9가-힣_-]+/g,'-').slice(0,40)||'texture';}
$('save-preset').onclick=async()=>{
 stop();$('sheet-preview').hidden=true;
 try{
  const name='VKFX-'+filename()+'.json',data=await VKFXImages.embed(project());
  showResults([{blob:jsonBlob(data),name}]);
 }catch(e){status('프리셋 저장 실패 · '+e.message);return;}
 $('export-options').hidden=true;$('export-progress').hidden=true;$('start-export').hidden=true;$('cancel-export').hidden=true;$('export-dialog').showModal();status('프리셋을 준비했습니다. 다운로드 링크를 눌러 보관하세요.');};$('load-preset').onclick=()=>$('preset-file').click();$('preset-file').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>402653184)throw Error('프리셋 파일이 너무 큽니다.');
 const data=JSON.parse(await file.text()),next=M.parse(data);
 await VKFXImages.restore(next,data.images);
 browser.filter();stop(false);change(()=>state=next);draw();status('프리셋을 불러왔습니다.');}catch(err){status('불러오기 실패: '+err.message);}e.target.value='';};
// Export settings and bounded, cancellable offline image generation.
const gamePanel=installGamePanel({state:()=>state,baseChannel:()=>viewChannel,change,requestDraw,range,syncRange});
const player=installFlipbookPlayer();
const gameFormats=['pack','mask','dissolve','edge','flow','pma'];
function exportSettings(){
 const size=Number($('export-size').value),format=$('export-format').value;
 const frames=format==='gif'?Math.max(1,Math.round(duration()*state.fps)):format==='sheet'?Number($('sheet-frames').value):1;
 const [width,height]=M.dimensions(state,size);
 const settings={format,width,height,size,frames,channel:$('export-channel').value,transparent:$('export-transparent').checked};
 if(format==='sheet'){
  const columns=Math.min(frames,Number($('sheet-columns').value));
  settings.sheet=EmberFlipbook.layout({width,height,frames,columns,padding:$('sheet-padding').valueAsNumber,
   expand:$('sheet-expand').checked,protect:$('sheet-protect').checked});
  settings.saveJSON=$('sheet-json').checked;
 }
 return settings;
}
function sheetInfo(s){
 const pair=a=>a.map(n=>Number(n.toFixed(8))).join(', ');
 $('sheet-info').textContent='프레임 간격 '+2*s.padding+'px  ·  셀 '+s.cellWidth+' × '+s.cellHeight+'px\n'+
  '셀 UV 배율  '+pair(s.cellUV.scale)+'\n셀 UV 오프셋  '+pair(s.cellUV.offset);
 const hint=s.padding||s.uvInset?
  ($('sheet-json').checked?'재생 시 JSON의 uvMin과 uvMax를 사용하세요.':'재생 시 셀 UV에 배율을 곱하고 오프셋을 더하세요.'):
  '전체 셀을 사용합니다. 여백을 늘리면 픽셀 확장을 사용할 수 있습니다.';
 $('sheet-hint').textContent=hint;
 return s.width+' × '+s.height+'px · '+s.columns+'열 × '+s.rows+'행 · '+s.frameCount+'프레임 · '+(s.frameCount/duration()).toFixed(2)+' FPS';
}
function exportUI(event){
 if(event?.target&&event.target.id!=='sheet-json')player.close();
 const format=$('export-format').value,raw=format==='normal'||gameFormats.includes(format);
 $('sheet-options').hidden=format!=='sheet';
 $('sheet-preview').hidden=format!=='sheet'||!!player.sheet;
 $('gif-options').hidden=format!=='gif';
 $('normal-options').hidden=!(format==='normal'||format==='pack'&&(state.game??EmberVFX.defaults).pack.some(k=>k.startsWith('n')));
 $('pack-options').hidden=format!=='pack';
 $('export-channel-row').hidden=raw;
 $('transparent-row').hidden=raw||$('export-channel').value!=='rgba';
 if(format==='sheet'){
  const padding=$('sheet-padding').valueAsNumber;
  $('sheet-expand').disabled=!(padding>0);
  for(const b of document.querySelectorAll('[data-padding]'))b.setAttribute('aria-pressed',String(padding===Number(b.dataset.padding)));
  $('sheet-info').textContent=$('sheet-hint').textContent='';
 }
 const summary=$('export-summary');
 try{
  const e=exportSettings();
  if(e.size>renderer.maxSize)throw Error('이 기기의 최대 출력 크기를 초과했습니다.');
  if(format==='gif'&&(e.size>512||e.frames>128))throw Error('GIF는 최대 512px · 128프레임입니다. 크기나 재생 길이를 줄여주세요.');
  const label=format==='gif'?e.frames+'프레임 · '+duration().toFixed(2)+'초':format==='normal'?'RGB 노멀맵':
   gameFormats.includes(format)?$('export-format').selectedOptions[0].textContent:e.channel==='alpha'?'흑백 농도 마스크':
   e.transparent?'투명 RGBA':'검정 배경 RGB';
  summary.textContent=e.sheet?sheetInfo(e.sheet):e.width+' × '+e.height+'px · '+label;
  summary.classList.remove('error');
  $('sheet-preview').disabled=$('start-export').disabled=false;
  return e;
 }catch(error){
  summary.textContent=error.message;
  summary.classList.add('error');
  $('sheet-preview').disabled=$('start-export').disabled=true;
  return null;
 }
}
$('sheet-padding').oninput=exportUI;
for(const b of document.querySelectorAll('[data-padding]'))b.onclick=()=>{
 player.close();
 $('sheet-padding').value=b.dataset.padding;
 exportUI();
};
$('open-export').onclick=()=>{stop();clearResults();gamePanel.sync();
 const previewMode=gamePanel.mode;
 if(previewMode!=='base')$('export-format').value=previewMode==='game'?(state.game?.blend==='premul'&&state.game.premultiply?'pma':'png'):previewMode==='warp'?'flow':gameFormats.includes(previewMode)?previewMode:'pack';
setSizeOption($('export-size'),String(state.resolution),String(state.resolution));$('export-channel').value=previewMode==='game'?'rgba':viewChannel;if(previewMode==='game')$('export-transparent').checked=true;$('export-progress').hidden=true;$('export-options').hidden=false;$('start-export').hidden=false;exportUI();$('export-dialog').showModal();};document.querySelectorAll('#export-options select,#export-options input').forEach(el=>el.addEventListener('change',exportUI));
$('cancel-export').onclick=()=>{abortExport=true;$('progress-label').textContent='생성을 취소하고 있습니다…';};$('export-dialog').addEventListener('cancel',e=>{if(busy){e.preventDefault();abortExport=true;}});
const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
async function png(canvas){const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('PNG 변환에 실패했습니다.');return blob;}
function put(canvas,image){if(canvas.width!==image.width||canvas.height!==image.height){canvas.width=image.width;canvas.height=image.height;}canvas.getContext('2d').putImageData(new ImageData(image.data,image.width,image.height),0,0);}
$('sheet-preview').onclick=()=>makeExport(true);
$('start-export').onclick=()=>makeExport(false);
async function makeExport(preview){
 if(busy)return;
 const e=exportUI();
 if(!e)return;
 clearResults();
 const scene=clone(state),savedView=viewChannel,name='VKFX-'+filename();busy=true;abortExport=false;$('export-options').hidden=true;$('export-progress').hidden=false;$('cancel-export').hidden=false;$('start-export').disabled=true;$('close-export').disabled=true;const cell=document.createElement('canvas');
 const cached=e.sheet&&player.sheet;
 const out=cached?cached.canvas:document.createElement('canvas');
 let gif,metadata=cached?.meta,dataMap;
 $('sheet-preview').hidden=true;
 player.pause();
 $('sheet-player').inert=true;
 $('progress-label').textContent=preview?'시트 미리보기 준비 중…':'파일 생성 중…';
 try{
  let sheetContext;
  if(e.sheet&&!cached){
   const s=e.sheet;
   out.width=s.width;out.height=s.height;
   sheetContext=out.getContext('2d');
   if(!e.transparent||e.channel!=='rgba'){
    sheetContext.fillStyle='#000';
    sheetContext.fillRect(0,0,s.width,s.height);
   }
   metadata={format:'ember-spritesheet',version:s.padding?2:1,...s,
    duration:duration(),fps:e.frames/duration(),loop:scene.loop,tileable:scene.tiling,
    tileBlend:scene.tileBlend,temporal:scene.temporal,
    tilingSettings:Object.fromEntries(Object.keys(M.tileDefaults).map(key=>[key,scene[key]])),
    methods:scene.layers.map(l=>M.nativeTile(l,scene)?'native':M.tileMethod(l)),channel:e.channel,frames:[]};
  }
  if(e.format==='gif')gif=new EmberGifEncoder(e.width,e.height,e.transparent&&e.channel==='rgba',scene.loop);
  for(let i=0;!cached&&i<e.frames;i++){
   if(abortExport)throw Error('EXPORT_CANCELLED');$('progress-label').textContent=`생성 중 ${i+1} / ${e.frames}`;$('progress').value=i/e.frames;await pause();
   const t=e.frames>1?i/e.frames:scene.time;if(gameFormats.includes(e.format)){
    dataMap=EmberVFX.render(renderer,scene,{size:e.size,time:t,finalQuality:true,bypass},e.format);
    continue;
   }
   const raw=e.format==='normal';renderer.render(cell,scene,{finalQuality:true,size:e.size,time:t,channel:raw?'rgba':e.channel,bypass,opaque:!raw&&e.format!=='gif'&&(!e.transparent||e.channel==='rgb')});
   if(e.sheet){
    const f=EmberFlipbook.frame(e.sheet,i,metadata.duration);
    EmberFlipbook.draw(sheetContext,cell,e.sheet,f);
    metadata.frames.push(f);
   }
   else if(e.format==='gif'){const bytes=cell.getContext('2d').getImageData(0,0,e.width,e.height).data;const delay=Math.max(1,Math.round((i+1)*duration()*100/e.frames)-Math.round(i*duration()*100/e.frames));gif.addFrame(bytes,delay);}
   else if(raw){const image=cell.getContext('2d').getImageData(0,0,e.width,e.height),strength=Number($('normal-strength').value);if(!Number.isFinite(strength)||strength<.1||strength>20)throw Error('노멀 강도는 0.1~20 사이여야 합니다.');const normal=M.normalMap(image,strength,$('normal-flip').checked,scene.tiling?scene:false);put(out,normal);}
  }
  if(abortExport)throw Error('EXPORT_CANCELLED');
  if(preview){
   $('export-options').hidden=false;
   player.open(out,metadata);
   $('export-progress').hidden=true;
   return;
  }
  $('progress-label').textContent='파일 변환 중…';await pause();let blob,outputName;
  if(e.format==='gif'){blob=gif.finish();outputName=`${name}-${e.frames}frames.gif`;}
  else{blob=dataMap?await EmberVFX.png(dataMap):await png(['sheet','normal'].includes(e.format)?out:cell);outputName=e.format==='sheet'?`${name}-${e.sheet.columns}x${e.sheet.rows}-${e.frames}frames${e.sheet.padding?'-pad'+e.sheet.padding:''}.png`:`${name}-${e.format==='png'?e.channel:e.format}-${e.width}x${e.height}.png`;}
  if(abortExport)throw Error('EXPORT_CANCELLED');const files=[{blob,name:outputName}];if(metadata&&e.saveJSON)files.push({blob:jsonBlob(metadata),name:outputName.replace(/\.png$/,'.json')});showResults(files);$('progress').value=1;$('progress-label').textContent='생성 완료 · 아래 링크로 저장하세요';status(outputName+' 생성 완료');
 }catch(err){if(err.message==='EXPORT_CANCELLED'){status('파일 생성을 취소했습니다.');$('progress-label').textContent='생성을 취소했습니다.';}else{status('내보내기 실패: '+err.message);$('progress-label').textContent=err.message;}}
 finally{busy=false;cell.width=cell.height=1;if(player.sheet?.canvas!==out)out.width=out.height=1;
  $('sheet-player').inert=false;
  $('sheet-preview').hidden=!e.sheet||!!player.sheet;
  gif=null;$('start-export').disabled=false;$('close-export').disabled=false;$('cancel-export').hidden=true;$('export-options').hidden=false;viewChannel=savedView;draw();}
};
for(const [id,label,value] of [['seed','시드',42],['fps','FPS',16],['duration','길이',2],['resolution','해상도',512]]){
 const input=$(id);
 const button=document.createElement('button');
 button.type='button';
 button.className='reset-field';
 button.textContent='↺';
 button.title=label+' 초기화';
 button.setAttribute('aria-label',button.title);
 button.onclick=event=>{
  event.preventDefault();
  input.value=value;
  input.dispatchEvent(new Event('change'));
 };
 if(id==='fps'||id==='resolution'){
  input.title=label+' · 더블클릭으로 초기화';
  input.ondblclick=()=>button.click();
 }else input.parentElement.append(button);
}
try{renderer=new EmberRenderer();new EmberLayout($('studio'));viewer=new EmberViewport($('stage'),$('preview'),v=>{$('zoom-label').textContent=(v.zoom*100).toFixed(0)+'%';$('view-position').textContent='X '+Math.round(v.x)+' · Y '+Math.round(v.y);});installGizmo({
 viewer,layer,locked:()=>M.locked(state),effective:()=>M.tileLayer(layer(),state),
 repetitions:()=>[state.tiling&&state.tileX?state.repeatX:1,state.tiling&&state.tileY?state.repeatY:1],
 begin(){pending=clone(state);},
 finish(){if(pending)history(pending);syncLayers();},
 refresh(){
  for(const key of ['offsetX','offsetY','scaleX','scaleY','rotation'])syncRange(key);
  if(EmberPaths.hasEndpoints(layer()))for(let i=21;i<=24;i++)syncRange('slot-'+i);
  requestDraw();
 }
});
try{viewer.boundary=localStorage.getItem('ember-view-boundary')!=='false';}catch{}$('show-boundary').checked=viewer.boundary;$('resolution-label').hidden=!viewer.boundary;sync();draw();browser.thumbnails();renderer.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();stop(false);status('그래픽 연결이 중단됐습니다. 프리셋 저장 후 새로고침해주세요.');});}catch(e){status(e.message);document.querySelectorAll('button,input,select').forEach(el=>el.disabled=true);$('stage').textContent=e.message;}
window.addEventListener('pagehide',()=>{try{localStorage.setItem(storageKey,JSON.stringify(project()));}catch{}stop(false);});
})();
