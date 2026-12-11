import {generatorMenu} from './generator-ui.mjs';
import {procedural} from './procedural.mjs';
import {sheetTool} from './sheet-dialog.mjs';
import {effectFields} from './effect-fields.mjs';
import {meshOps} from './mesh-ops.mjs';
import {gallery} from './recipe-gallery.mjs';
import {layerStack,drawLayers} from './layer-stack.mjs';
import {blendModes} from './native-fields.mjs';
import {chooseFolder,forgetFolder,linkedFolder} from './engine-folder.mjs';
import {variation,previewAsset} from './variations.mjs';
import {trailFields} from './trail.mjs';
import {templates,makeAsset} from './templates.mjs';
import {localDoc} from './library.mjs';
import {renderTexture,operations,controls} from './texture.mjs';

const by=id=>document.getElementById(id);
const el=(tag,properties={})=>Object.assign(document.createElement(tag),properties);
const button=(label,action,title)=>el('button',{textContent:label,onclick:action,title:title||label});
const change=(id,value)=>{const field=by(id);field.value=value;field.dispatchEvent(new Event('change',{bubbles:true}));};
const isMesh=a=>['mesh','fracture'].includes(a.view);
const pref=(name,fallback)=>{try{return JSON.parse(localStorage.getItem('ember.ui.'+name))??fallback;}catch{return fallback;}};
const setPref=(k,v)=>{try{localStorage.setItem('ember.ui.'+k,JSON.stringify(v));}catch{}};
const modes={texture:'텍스처',mesh:'메시',volume:'볼륨',fracture:'파괴',surface:'재질',particle:'파티클'};
export function editorUI(api){
  const dialog=by('panelDialog'),body=by('modalBody'),foot=by('modalFoot'),view=by('viewport');
  let graphVisible=false,tracksVisible=false,zoom=.9,pan=[0,0],drag=null,frame=-1,ticket=0;
  const close=()=>dialog.close(),action=id=>()=>by(id).click();
  const report=err=>api.tell(err.message);
  function modal(title,style=''){
    ++ticket;body.replaceChildren();foot.replaceChildren();foot.hidden=false;dialog.className=style||({'설정':'preferences','단축키':'shortcuts','제너레이터 · 노드 레퍼런스':'nodeReference','엔진 연동':'engineDialog','전체 내보내기':'batchDialog','내 프리셋':'presetDialog','기록 · 스냅샷':'historyDialog'}[title]||'');
    dialog.classList.toggle('detailWindow',!!dialog.className&&!['galleryDialog','home'].includes(dialog.className));by('modalTitle').textContent=title;
    foot.append(button('닫기',close));if(!dialog.open)dialog.showModal();const heading=by('modalTitle');heading.tabIndex=-1;heading.focus({preventScroll:true});
  }
  by('dismiss').onclick=close;dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
  function row(...children){const r=el('div',{className:'modalGroup'});r.append(...children);return r;}
  function chooseMode(mode){close();api.mode(mode);}
  function drawing(a){
    if(isMesh(a))return el('i',{textContent:'M'});
    const thumb=el('canvas',{width:28,height:28}),ctx=thumb.getContext('2d');
    try{ctx.putImageData(new ImageData(renderTexture(a.state,28,0),28,28),0,0);}catch{ctx.fillStyle=a.state.color;ctx.fillRect(0,0,28,28);}
    return thumb;
  }
  function layerMenu(){
    modal('레이어 추가');const src=el('select'),blend=el('select');
    for(const [label,id] of api.sources())src.add(new Option(label,id));
    for(const id of blendModes)blend.add(new Option(api.opName(id),id));
    body.append(row('생성기',src),row('합성',blend));foot.prepend(button('추가',()=>{api.layer(src.value,blend.value);close();refresh();}));
  }
  function openGallery(){modal('PNG 레시피 갤러리','galleryDialog');gallery(body,async f=>{await api.importPng(f);close();},api.saveRecipe,report);}
  function addMenu(mesh,anchor){
    modal(mesh?'메시 추가':'텍스처 추가','generatorMenu');
    dialog.classList.remove('detailWindow');const rect=anchor.getBoundingClientRect();
    dialog.style.setProperty('--popup-y',Math.max(8,Math.min(rect.bottom+8,innerHeight-320))+'px');
    generatorMenu(body,api,mesh,close,openGallery);
  }
  function library(){
    const {items,active,visible,name}=api.get();by('assetGroups').replaceChildren();by('projectName').textContent=name;
    for(const mesh of [false,true]){
      const matches=items.map((a,i)=>[a,i]).filter(([a])=>isMesh(a)===mesh),group=el('div'),head=el('div',{className:'assetHead'});
      head.append(el('b',{textContent:mesh?'메시':'텍스처'}),el('small',{textContent:matches.length}),button(mesh?'가져오기':'IMG',()=>api.fileAsset(mesh)),button('+ 추가',e=>addMenu(mesh,e.currentTarget)));
      group.append(head);
      let count=0;
      for(const [a,i] of matches){if(!visible.includes(i))continue;count++;const entry=button('',()=>api.select(i),a.name);entry.className='assetEntry'+(active===i?' active':'');entry.append(drawing(a),el('span',{textContent:a.name}));group.append(entry);}
      if(!count)group.append(el('div',{className:'emptyInfo',textContent:matches.length?'검색 결과 없음':'비어 있음'}));by('assetGroups').append(group);
    }
    document.body.classList.toggle('blankProject',!items.length);refresh();
  }
  function syncFrame(t){
    const {state}=api.get();const f=Math.round(t*(state.frames-1));if(frame===f)return;frame=f;
    by('frameNumber').textContent=(f+1)+' / '+state.frames;for(const [i,b] of Array.from(by('frameTicks').children).entries())b.classList.toggle('current',i===f);
  }
  function seek(t){const slider=by('time');slider.value=Math.max(0,Math.min(1,t));slider.oninput();slider.onchange();syncFrame(Number(slider.value));}
  function refresh(){
    const {state,items,active,mode}=api.get(),a=items[active],tex=mode==='texture';
    const trail=tex&&state.nodes[0].op==='trail',stack=layerStack(state.nodes),graph=graphVisible||a?.graphView||!stack;
    by('dock').hidden=tex?!graph:!['mesh','fracture'].includes(mode);
    by('trackDock').hidden=!tex||!tracksVisible;by('animation').classList.toggle('expanded',tex&&tracksVisible);
    for(const id of ['tileButtons','channelButtons','abView','particlesView'])by(id).hidden=!tex;
    by('animation').hidden=!a;by('assetType').textContent=(modes[mode]||'')+(trail?' · 트레일 / 검기':tex?' · '+api.opName(state.nodes[0].op):'');
    by('frameCount').value=state.frames;by('frameRate').value=+(state.frames/state.seconds).toFixed(2);by('sheetCols').value=state.columns||0;by('gridRows').value=Math.ceil(state.frames/(state.columns||Math.ceil(Math.sqrt(state.frames))));
    const cols=state.columns||Math.ceil(Math.sqrt(state.frames));by('sheetInfo').textContent='시트 '+cols*state.size+'×'+Math.ceil(state.frames/cols)*(state.outputHeight||state.size);
    const sequence=state.sequence||{};by('frameSize').value=sequence.size||0;by('sequenceFrames').checked=!!sequence.individual;by('sequenceMotion').checked=!!sequence.motion;
    if(sequence.size)by('sheetInfo').textContent='시트 '+cols*sequence.size+'×'+Math.ceil(state.frames/cols)*Math.round(sequence.size*(state.outputHeight||state.size)/state.size);
    for(const b of document.querySelectorAll('[data-frames]'))b.setAttribute('aria-pressed',Number(b.dataset.frames)===state.frames);
    const ticks=by('frameTicks');if(ticks.children.length!==state.frames){ticks.replaceChildren();for(let i=0;i<state.frames;i++)ticks.append(button(String(i+1),()=>seek(i/(state.frames-1))));}
    frame=-1;syncFrame(Number(by('time').value));
    by('saveAsset').textContent=(by('format').selectedOptions[0]?.text||'')+' 내보내기';by('exportSheet').hidden=!tex&&mode!=='volume';
    for(const [id,ctrl] of [['tileButtons','tiles'],['channelButtons','channel']])for(const b of by(id).children)b.setAttribute('aria-pressed',b.dataset.value===by(ctrl).value);
    const mip=by('inspectMip'),factor=Number(mip.value)||0,levelCount=Math.min(8,Math.floor(Math.log2(Math.max(state.size,state.outputHeight||state.size)))+1);
    if(mip.dataset.dim!==state.size+'/'+state.outputHeight){mip.dataset.dim=state.size+'/'+state.outputHeight;mip.replaceChildren();for(let i=0;i<levelCount;i++)mip.add(new Option(i===0?'0 (원본)':i+' ('+Math.max(1,state.size>>i)+'×'+Math.max(1,(state.outputHeight||state.size)>>i)+')',i));mip.value=Math.min(factor,levelCount-1);}
    by('wrapView').setAttribute('aria-pressed',String(!!state.wrap));
    for(const id of ['wrapView','handleView','edgeStatus'])by(id).hidden=!tex;
    by('inspectCodec').parentElement.hidden=by('inspectMip').parentElement.hidden=!tex;
    const layers=by('layerBox');layers.replaceChildren();layers.hidden=!tex;
    if(tex){const head=el('div',{className:'assetHead'});head.append(el('b',{textContent:graph?'노드 '+state.nodes.length:'레이어 '+(1+(stack?.pairs.length||0))}),el('small'),button(graph?'+ 노드':'+ 레이어',()=>{if(graph){by('addNode').click();refresh();}else layerMenu();}));layers.append(head);
      if(!graph){
        for(const [stageName,label] of [['dissolve','디졸브'],['grade','최종 보정']]){
          const check=el('input',{type:'checkbox',checked:state.nodes.some(n=>n.nativeTarget===stageName)}),line=el('label',{className:'layerToggle'});check.onchange=()=>{api.stage(stageName,check.checked);refresh();};
          line.append(check,label+(check.checked?' 켜짐':' 꺼짐'));layers.append(line);
        }
      }
      const selected=button((graph?'◆  ':'☑  베이스 · ')+api.opName(state.nodes[0].op),()=>by(trail?'bladeFields':'nodes').scrollIntoView({block:'nearest'}));selected.className='layerRow';layers.append(selected);if(!graph)drawLayers(layers,stack,blendModes,api.opName,api.editLayer,i=>{const editor=by('nodes').children[i];editor?.scrollIntoView({block:'center'});editor?.querySelector('select')?.focus();});}
    const summary=by('keySummary');summary.replaceChildren();if(tex&&!tracksVisible){
      const tracks=[];for(const [i,n] of state.nodes.entries()){for(const [k,tr] of Object.entries(n.effectTracks||{}))if(tr.keys?.length)tracks.push([i+'/fx/'+k,api.opName(n.op)+' · '+k,tr]);if(n.keys?.length)tracks.push([i+'/value',api.opName(n.op),n]);for(const [k,v] of Object.entries(n.tracks||{}))if(v.keys?.length)tracks.push([i+'/'+k,controls[k][0],v]);}
      for(const [id,name,track] of tracks){const lane=el('div',{className:'summaryLane'}),marks=el('div');lane.append(el('small',{textContent:name}),marks);for(const [t] of track.keys){const b=button('◆',()=>{seek(t);tracksVisible=true;refresh();change('trackTarget',id);});b.style.left=100*t+'%';marks.append(b);}summary.append(lane);}
      if(!tracks.length)summary.append(el('small',{textContent:'파라미터 옆 ◆ 를 누르면 현재 프레임에 키가 잡힙니다.'}));
    }
    by('graph').classList.toggle('baseGenerator',tex&&!graph&&procedural(state.nodes[0].op));
    by('bladeFields').hidden=!trail;
    if(trail)for(const i of by('bladeFields').querySelectorAll('[data-track]'))i.value=state.nodes[0].tracks?.[i.dataset.track]?.value??controls[i.dataset.track][3];
  }
  for(const id of ['frameSize','sequenceFrames','sequenceMotion'])by(id).onchange=()=>{api.record();api.get().state.sequence={size:Number(by('frameSize').value),individual:by('sequenceFrames').checked,motion:by('sequenceMotion').checked};api.edited();refresh();};
  function resetView(){zoom=.9;pan=[0,0];transform();}
  function transform(){api.redraw();view.style.setProperty('--viewScale',zoom);view.style.setProperty('--panX',pan[0]+'px');view.style.setProperty('--panY',pan[1]+'px');}
  by('inspectCodec').onchange=by('inspectMip').onchange=api.redraw;
  by('edgeStatus').onclick=()=>{change('tiles','3');refresh();};
  by('wrapView').onclick=()=>{api.record();const s=api.get().state;s.wrap=!s.wrap;if(s.wrap&&by('tiles').value==='1')change('tiles','2');api.edited();refresh();};
  let handles=false;
  by('handleView').onclick=()=>{handles=!handles;by('handleView').setAttribute('aria-pressed',handles);view.classList.toggle('handleEditing',handles);};
  by('fitView').onclick=resetView;by('tex').addEventListener('dblclick',resetView);
  by('tex').addEventListener('wheel',e=>{if(api.painting())return;e.preventDefault();zoom=Math.max(.15,Math.min(8,zoom*Math.exp(-e.deltaY*.001)));transform();},{passive:false});
  by('tex').addEventListener('pointerdown',e=>{if(api.painting()||e.button!==0)return;if(handles&&api.get().mode==='texture'){api.record();drag={handle:true};}else drag=[e.clientX-pan[0],e.clientY-pan[1]];e.currentTarget.setPointerCapture(e.pointerId);});
  by('tex').addEventListener('pointermove',e=>{if(drag?.handle){const r=e.currentTarget.getBoundingClientRect(),c=e.currentTarget,fit=Math.min(r.width/c.width,r.height/c.height),w=c.width*fit,h=c.height*fit,x=(e.clientX-r.left-r.width/2)*2/w,y=(e.clientY-r.top-r.height/2)*2/h;
    const n=api.get().state.nodes[0],tracks=n.tracks??={};
    if(procedural(n.op)){n.materialParams={...n.materialParams,d_offX:x*.5,d_offY:-y*.5};api.redraw();return;}
    for(const [k,v] of Object.entries(n.op==='trail'?{blade:(1-y)/2}:{offsetX:x,offsetY:y})){const [,min,max]=controls[k];tracks[k]={...tracks[k],keys:tracks[k]?.keys||[],value:Math.max(min,Math.min(max,v))};}api.redraw();}else if(drag){pan=[e.clientX-drag[0],e.clientY-drag[1]];transform();}});
  by('tex').addEventListener('lostpointercapture',()=>{if(drag?.handle){api.edited();refresh();}drag=null;});
  for(const [id,ctrl,values] of [['tileButtons','tiles',['1','2','3']],['channelButtons','channel',['RGBA','RGB','R','G','B','A']]])for(const value of values){
    const b=button(ctrl==='tiles'?value+'×'+value:value,()=>{change(ctrl,value);refresh();});b.dataset.value=value;by(id).append(b);
  }
  for(const [id,target] of [['frameCount','frames'],['frameRate','fps'],['sheetCols','columns']])by(id).onchange=()=>{change(target,by(id).value);refresh();};
  for(const o of by('columns').options)by('sheetCols').add(new Option(o.text,o.value));
  for(const b of document.querySelectorAll('[data-frames]'))b.onclick=()=>{change('frames',b.dataset.frames);refresh();};
  by('gridRows').onchange=()=>{const s=api.get().state,cols=s.columns||Math.ceil(Math.sqrt(s.frames));change('frames',Math.min(64,Math.max(2,Math.round(Number(by('gridRows').value)||1)*cols)));refresh();};
  const step=dir=>{const n=api.get().state.frames;seek((Math.round(Number(by('time').value)*(n-1))+dir)/(n-1));};
  for(const b of document.querySelectorAll('[data-seek]'))b.onclick=()=>{const v=b.dataset.seek;if(v==='start'||v==='end')seek(v==='end'?1:0);else step(v==='next'?1:-1);};
  by('editTracks').onclick=()=>{tracksVisible=!tracksVisible;refresh();};
  by('toggleDock').onclick=()=>{const {mode}=api.get();if(mode==='texture'){graphVisible=true;api.graph();}else if(mode==='mesh')by('startNetwork').click();refresh();};
  by('views').onclick=()=>{modal('보기');const nav=el('nav');for(const [m,title] of Object.entries(modes)){const b=button(title,()=>chooseMode(m));b.dataset.mode=m;nav.append(b);}body.append(nav);};
  by('showSheet').title='뷰포트에 스프라이트 시트 전체 보기';
  by('particlesView').onclick=()=>api.mode('particle');by('animDissolve').onclick=()=>{by('dissolve').click();tracksVisible=true;refresh();};
  by('sheetExport').onclick=()=>{if(!Array.from(by('format').options).some(o=>o.value==='sheet'))return api.tell('텍스처 또는 볼륨 에셋을 선택하세요.');change('format','sheet');by('saveAsset').click();};
  by('abView').onclick=()=>{if(by('compare').disabled)by('reference').click();else by('compare').click();};
  by('variation').onclick=()=>{
    const asset=api.get().items[api.get().active];if(!asset)return;
    modal('🎲 변형 — '+asset.name,'variationsDialog');
    const strength=el('input',{type:'range',min:0,max:1,step:.01,value:.15}),hue=el('input',{type:'number',min:0,max:360,value:0}),ints=el('input',{type:'checkbox'}),seeds=el('input',{type:'checkbox',checked:true}),count=el('select'),gallery=el('div',{className:'variantGrid'});
    for(const n of [8,12,16])count.add(new Option(n,n));count.value='12';const picked=new Set();let choices=[];
    const add=button('',()=>{api.merge([...picked].map(i=>({...choices[i],name:asset.name+'_V'+(i+1)})));close();});
    function selection(){add.textContent='선택한 '+picked.size+'개 에셋으로 추가';add.disabled=!picked.size;for(const [i,b] of Array.from(gallery.children).entries())b.setAttribute('aria-pressed',String(picked.has(i)));}
    function roll(){picked.clear();choices=Array.from({length:Number(count.value)},()=>{const a=variation(asset,Number(strength.value),2*Number(hue.value),ints.checked);if(!seeds.checked)a.state.seed=asset.state.seed;return a;});
      gallery.replaceChildren();choices.forEach((a,i)=>{const pick=button('',()=>{if(picked.has(i))picked.delete(i);else picked.add(i);selection();},'변형 '+(i+1));
        const c=el('canvas',{width:128,height:128});previewAsset(c,a);pick.append(c,el('span',{textContent:String(i+1)}));pick.ondblclick=()=>{api.replaceState(a.state);close();};gallery.append(pick);});selection();}
    count.onchange=roll;body.append(row('개수',count,'시드 바꾸기',seeds,'수치 흔들기',strength,'색조 ±',hue,'정수 포함',ints,button('🎲 다시 굴리기',roll)),gallery);
    foot.replaceChildren(el('small',{textContent:'클릭으로 선택 · 더블클릭으로 현재 에셋에 적용'}),button('전체 선택',()=>{choices.forEach((_,i)=>picked.add(i));selection();}),add);roll();
  };
  by('palette').onclick=async()=>{
    modal('팔레트','paletteDialog');const token=ticket,field=el('input',{type:'color',value:api.get().state.color}),swatches=el('div',{className:'swatches'});
    body.append(el('small',{textContent:'에셋에 사용할 색을 선택하세요. 팔레트의 적용을 누르면 밝기 순서에 따라 에셋 색을 바꿉니다.'}),row('선택 색상',field,swatches));
    try{const saved=await localDoc('swatches')||[];if(token!==ticket)return;const colors=[...new Set([api.get().state.color,...api.get().state.nodes.map(n=>n.tint).filter(Boolean),...saved,'#ffffff','#ff9038','#ec4868','#ac7cff','#689fff','#77ffc1'])];
      function draw(){swatches.replaceChildren(...colors.map(color=>{const chip=button('',()=>field.value=color,color);chip.style.background=color;chip.setAttribute('aria-label',color);return chip;}));}
      const list=el('div',{className:'paletteList'});
      const palettes=[['불꽃','#7a1205','#e2380e','#ff8a1a','#ffd24a','#fff6d0'],['얼음','#153063','#2a7fe0','#6fd6ff','#c8f4ff','#ffffff'],['마법 (보라)','#260f48','#66299b','#aa5cf1','#dec7ff'],['독 · 산성','#1a3313','#568d15','#b7f14c','#eaffb6'],['신성 (금빛)','#66451e','#ba862e','#ffe897','#ffffff'],['전기 (시안)','#082846','#177b9b','#54efff','#edffff'],['핏빛','#14020a','#5a0612','#b0101e','#ff6a69'],['자연 (잎)','#13301a','#2a6b2a','#4fae3a','#a8e86a','#f2ffd8']];
      function applyPalette(tones){const state=structuredClone(api.get().state),colors=[...new Set([state.color,...state.nodes.map(n=>n.tint).filter(Boolean)])];
        const lum=c=>.2126*parseInt(c.slice(1,3),16)+.7152*parseInt(c.slice(3,5),16)+.0722*parseInt(c.slice(5,7),16);
        colors.sort((a,b)=>lum(a)-lum(b));const map=new Map(colors.map((c,i)=>[c,tones[colors.length===1?Math.floor(tones.length/2):Math.round(i*(tones.length-1)/(colors.length-1))]]));state.color=map.get(state.color);
        for(const n of state.nodes)if(n.tint)n.tint=map.get(n.tint);api.replaceState(state);close();}
      for(const [name,...tones] of palettes){const line=row(el('strong',{textContent:name}));for(const tone of tones){const chip=button('',()=>field.value=tone,tone);chip.style.background=tone;line.append(chip);}line.append(button('적용',()=>applyPalette(tones)));list.append(line);}body.append(list);
      foot.prepend(button('팔레트에 저장',async()=>{if(!colors.includes(field.value))colors.unshift(field.value);await localDoc('swatches',colors.slice(0,64));draw();}),button('에셋에 적용',()=>{change('color',field.value);close();}));draw();
    }catch(err){report(err);}
  };
  function checkPref(){const label=el('label'),toggle=el('input',{type:'checkbox',checked:pref('home',true)});toggle.onchange=()=>setPref('home',toggle.checked);label.append(toggle,'시작할 때 이 화면 보이기');return label;}
  async function recent(name,project){
    try{const list=await localDoc('recent')||[];const next=list.filter(p=>p.name!==name);next.unshift({name,project:structuredClone(project)});await localDoc('recent',next.slice(0,5));}catch{api.tell('최근 프로젝트를 브라우저 저장소에 기록하지 못했습니다.');}
  }
  async function home(){
    modal('maxVFX Gen','home');const token=ticket;by('modalTitle').innerHTML='max<b>VFX</b> Gen';
    const cols=el('div',{className:'startCols'}),left=el('div'),right=el('div'),list=el('div',{className:'recentList'}),cards=el('div',{className:'startCards'});
    left.append(row(el('strong',{textContent:'최근 프로젝트'}),button('열기…',action('openProject'))),list);right.append(row(el('strong',{textContent:'새로 만들기'})),cards);cols.append(left,right);body.append(cols);
    function tile(icon,title,description,act){const b=button('',act,title);b.append(el('span',{textContent:icon}),el('b',{textContent:title}),el('small',{textContent:description}));cards.append(b);}
    for(const [id,icon,title,desc] of templates)tile(icon,title,desc,()=>{api.fresh(id);close();});
    tile('▦','스프라이트 합치기','낱장 이미지 → 스프라이트 시트 (PNG + JSON)',()=>{close();by('atlasPack').click();});
    tile('✂','스프라이트 분할','시트 → 낱장 이미지 (열 × 행으로 자르기)',()=>{close();by('atlasSplit').click();});foot.prepend(checkPref());
    try{const items=await localDoc('recent')||[];if(ticket!==token)return;list.replaceChildren(...items.map(p=>button(p.name,()=>{api.load(p.project);close();})));if(!items.length)list.append(el('small',{textContent:'아직 없습니다 — 저장하거나 연 프로젝트가 여기에 쌓입니다'}));}catch(err){list.textContent=err.message;}
  }
  by('home').onclick=home;by('emptyProject').onclick=()=>api.fresh('blank');
  by('prefs').onclick=()=>{modal('설정');body.append(checkPref());const meta=el('input',{type:'checkbox',checked:pref('embedRecipe',true)});meta.onchange=()=>setPref('embedRecipe',meta.checked);body.append(row('PNG에 편집 레시피 포함',meta));const q=by('quality').cloneNode(true);q.removeAttribute('id');q.value=by('quality').value;q.onchange=()=>{change('quality',q.value);setPref('quality',q.value);};body.append(row('미리보기 품질',q));};
  by('keys').onclick=()=>{modal('단축키');foot.hidden=true;for(const [group,items] of [
    ['프로젝트',[['Ctrl+N','새로 만들기'],['Ctrl+O','열기'],['Ctrl+S','저장'],['Ctrl+Shift+S','다른 이름으로 저장']]],
    ['편집 기록',[['Ctrl+Z','실행 취소'],['Ctrl+Y / Ctrl+Shift+Z','다시 실행'],['Ctrl+H','기록 · 스냅샷']]],
    ['뷰포트',[['휠','확대 · 축소'],['드래그','작업창 이동'],['더블클릭','맞춤']]],
    ['타임라인',[['Space','재생 · 정지'],['← / →','이전 · 다음 프레임']]],
    ['노드 편집기',[['Ctrl+휠','그래프 확대 · 축소'],['출력 → 입력 드래그','노드 연결']]],
    ['창',[['F1','단축키 열기'],['Esc','닫기']]]]){
      const groupBox=el('section');groupBox.append(el('strong',{textContent:group}));for(const [k,v] of items)groupBox.append(row(el('kbd',{textContent:k}),el('span',{textContent:v})));body.append(groupBox);}
  };
  by('guide').onclick=()=>{modal('제너레이터 · 노드 레퍼런스');foot.hidden=true;
    const side=el('section'),q=el('input',{className:'dialogField',placeholder:'노드 검색'}),list=el('div',{className:'referenceList'}),detail=el('section',{className:'referenceDetail'});
    const catalog=[...operations.map(k=>[k,api.opName(k)]),...Object.entries(meshOps).map(([id,m])=>[id,m.label])];
    function show(k,name){detail.replaceChildren(el('h3',{textContent:name}),el('code',{textContent:k}));const fields=effectFields[k]||Object.entries(meshOps[k]?.fields||{}).map(([key,initial])=>({label:key,initial:Array.isArray(initial)?initial[0]:initial}));
      for(const field of fields)detail.append(row(field.label,el('code',{textContent:String(field.initial)})));}
    function draw(){const matches=catalog.filter(([k,name])=>(name+k).toLowerCase().includes(q.value.toLowerCase()));list.replaceChildren(...matches.map(([k,n])=>button(n,()=>show(k,n))));if(matches.length)show(...matches[0]);else detail.replaceChildren();}
    q.oninput=draw;side.append(q,list);body.append(side,detail);draw();};
  by('engine').onclick=async()=>{
    modal('엔진 연동');const token=ticket;
    try{for(const [id,title] of [['unity','Unity'],['unreal','Unreal']]){
      const link=await linkedFolder(id);if(ticket!==token)return;
      const label=el('small',{textContent:link?link.name:'패키지 ZIP'}),connect=button('폴더 선택…',async()=>{try{const handle=await chooseFolder(id);label.textContent=handle.name;}catch(err){if(err.name!=='AbortError')report(err);}}),off=button('해제',async()=>{try{await forgetFolder(id);label.textContent='패키지 ZIP';}catch(err){report(err);}});
      body.append(row(el('strong',{textContent:title}),label,connect,off,button('내보내기',()=>{close();if(!Array.from(by('format').options).some(o=>o.value===id))api.mode('texture');change('format',id);by('saveAsset').click();})));
    }}catch(err){report(err);}
  };
  by('saveAs').onclick=()=>{modal('다른 이름으로 저장');const input=el('input',{className:'dialogField',ariaLabel:'프로젝트 이름',value:api.get().name});body.append(input);foot.prepend(button('저장',()=>{if(!input.value.trim())return;const name=input.value.trim();close();api.saveAs(name);}));input.select();};
  by('mergeProject').onclick=action('mergeFile');
  by('mergeFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>90e6)throw Error('프로젝트 크기 한도를 초과했습니다.');const data=api.read(JSON.parse(await f.text()));modal('에셋 가져오기');const picks=data.assets.map(a=>{const label=el('label'),check=el('input',{type:'checkbox',checked:true});label.append(a.name,check);body.append(label);return check;});foot.prepend(button('가져오기',()=>{api.merge(data.assets.filter((_,i)=>picks[i].checked));close();}));}catch(err){report(err);}};
  async function presets(save){
    modal(save?'프리셋 저장':'내 프리셋');const token=ticket;
    try{const saved=await localDoc('presets')||[];if(token!==ticket)return;
      if(save){const field=el('input',{className:'dialogField',value:api.get().items[api.get().active]?.name||'프리셋'});body.append(field);foot.prepend(button('저장',async()=>{const a=api.get().items[api.get().active];if(!a||!field.value.trim())return;try{await localDoc('presets',[...saved.filter(p=>p.name!==field.value.trim()),{...structuredClone(a),name:field.value.trim(),nativeRef:undefined}]);close();}catch(err){report(err);}}));}
      else{dialog.style.setProperty('--preset-count',String(saved.length));if(!saved.length)body.textContent='저장된 프리셋이 없습니다.';for(const p of saved)body.append(row(button(p.name,()=>{api.add(structuredClone(p));close();}),button('삭제',async()=>{try{await localDoc('presets',saved.filter(a=>a!==p));presets(false);}catch(err){report(err);}})));}
    }catch(err){report(err);}
  }
  function sheetDialog(split){
    modal(split?'스프라이트 분할':'스프라이트 합치기',split?'sheetSplit':'sheetPack');
    sheetTool(body,foot,split,api.get().state,sheetDialog,(cfg,files)=>{close();api.sheet(cfg,files);},report);
  }
  by('atlasPack').onclick=()=>sheetDialog(false);by('atlasSplit').onclick=()=>sheetDialog(true);
  by('batch').onclick=()=>{
    modal('전체 내보내기');const {items}=api.get(),selected=new Set(items.map((_,i)=>i)),query=el('input',{type:'search',placeholder:'이름 · 폴더 · 태그',className:'dialogField'}),kind=el('select'),list=el('div',{className:'dialogList'});
    for(const [id,label] of [['all','모든 종류'],['texture','텍스처'],['mesh','메시']])kind.add(new Option(label,id));
    function draw(){list.replaceChildren();for(const [i,a] of items.entries()){if(kind.value!=='all'&&(isMesh(a)?'mesh':'texture')!==kind.value||![a.name,a.folder,a.tags].join(' ').toLowerCase().includes(query.value.toLowerCase()))continue;
      const box=el('input',{type:'checkbox',checked:selected.has(i)}),label=el('label');box.onchange=()=>{if(box.checked)selected.add(i);else selected.delete(i);};label.append(a.folder?a.folder+' / '+a.name:a.name,box);list.append(label);}}
    query.oninput=kind.onchange=draw;body.append(row(kind,query,button('전체 선택',()=>{for(const c of list.querySelectorAll('input:not(:checked)'))c.click();}),button('선택 해제',()=>{for(const c of list.querySelectorAll('input:checked'))c.click();})),list);draw();
    foot.prepend(button('선택 내보내기',()=>{if(!selected.size)return;close();api.exportBatch([...selected]);}));
  };
  by('presets').onclick=()=>presets(false);by('keepPreset').onclick=()=>presets(true);
  const historyBox=by('historyBox');
  by('history').onclick=()=>{modal('기록 · 스냅샷');const log=el('section'),snaps=el('section');log.append(el('strong',{textContent:'실행 취소 기록'}));snaps.append(el('strong',{textContent:'스냅샷'}),historyBox);body.append(log,snaps);foot.hidden=true;historyBox.hidden=false;for(const [index,label] of api.history())log.append(button(label,()=>{api.rewind(index);close();}));};
  dialog.addEventListener('close',()=>{historyBox.hidden=true;document.body.append(historyBox);});
  const scroll=el('div',{id:'paramScroll'}),fields=el('div',{id:'bladeFields'}),ins=by('inspector'),sections=Array.from(ins.querySelectorAll(':scope > section')),out=sections.pop();out.id='exportPanel';scroll.append(fields,...sections);ins.insertBefore(scroll,out);
  out.querySelector('h2').textContent='▾ 내보내기';
  const dimensions=el('div',{className:'dimensionFields'}),width=by('size').parentElement,height=by('outputHeight').parentElement;
  width.firstChild.textContent='가로';height.firstChild.textContent='세로';
  dimensions.append(width,button('⇄',()=>{const w=Number(by('size').value),h=Number(by('outputHeight').value)||w;change('size',h);change('outputHeight',w);}),height);
  const formatLabel=el('label',{textContent:'포맷'});formatLabel.append(by('format'));
  const title=out.querySelector('h2');title.after(dimensions,formatLabel);
  const primary=out.querySelector('.output');out.append(primary);
  for(const id of ['metallic','columns','frames','fps','seconds']){const more=out.querySelector('details')||el('details');if(!more.parentElement){more.append(el('summary',{textContent:'시퀀스 · 추가 설정'}));out.insertBefore(more,primary);}more.append(by(id).parentElement);}
  const exportSheet=button('시퀀스 내보내기 (PNG 시트 + JSON)',action('sheetExport'));exportSheet.id='exportSheet';primary.prepend(exportSheet);
  const copy=button('📋 복사',async()=>{try{const c=by('tex').hidden?by('scene'):by('tex');const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);api.tell('미리보기 이미지를 복사했습니다.');}catch(err){report(err);}});primary.append(copy);
  fields.append(el('h2',{textContent:'베이스 · 트레일 / 검기'}),el('strong',{textContent:'▾ 단면 (V)'}));
  for(const key of Object.keys(trailFields)){const [name,min,max]=controls[key],label=el('label',{textContent:name}),pair=el('div',{className:'sliderLine'});for(const type of ['range','number']){const i=el('input',{type,min,max,step:.001});i.dataset.track=key;i.ariaLabel=name;i.onchange=()=>{api.record();const n=api.get().state.nodes[0];(n.tracks??={})[key]={...n.tracks?.[key],value:Math.max(min,Math.min(max,Number(i.value))),keys:n.tracks?.[key]?.keys||[]};api.edited();refresh();};pair.append(i);}const keyButton=button('◆',()=>{tracksVisible=true;refresh();change('trackTarget','0/'+key);const input=by('keyValue');input.value=api.get().state.nodes[0].tracks?.[key]?.value??controls[key][3];Array.from(by('trackDock').querySelectorAll('button')).find(b=>b.textContent==='키 기록')?.click();},name+' 키 기록');pair.append(keyButton);label.append(pair);fields.append(label);}
  let clipboardAsset=null;
  document.addEventListener('copy',e=>{if(dialog.open||e.target.closest('input,textarea,select')||window.getSelection()?.toString())return;
    const {active,items}=api.get(),asset=items[active];if(!asset)return;clipboardAsset={...structuredClone(asset),nativeRef:undefined};
    e.clipboardData?.setData('text/plain',JSON.stringify({type:'ember-asset',version:1,...clipboardAsset}));e.preventDefault();});
  document.addEventListener('paste',e=>{if(dialog.open||e.target.closest('input,textarea,select'))return;const str=e.clipboardData?.getData('text/plain');let data;
    try{data=str?JSON.parse(str):clipboardAsset;if(!data||(str&&data.type!=='ember-asset'))return;api.paste(data);e.preventDefault();}catch(err){if(data?.type==='ember-asset')report(err);}});
  document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault();});
  document.addEventListener('drop',e=>{const files=Array.from(e.dataTransfer.files);if(!files.length)return;e.preventDefault();api.drop(files).catch(report);});
  document.addEventListener('keydown',e=>{if(e.key==='F1'){e.preventDefault();by('keys').click();return;}if(dialog.open)return;const edit=e.target.closest('input,textarea,select,[contenteditable=true]');if(e.ctrlKey||e.metaKey){const id={n:'emptyProject',o:'openProject',s:e.shiftKey?'saveAs':'saveNative',h:'history',z:e.shiftKey?'redoEdit':'undoEdit',y:'redoEdit'}[e.key.toLowerCase()];if(id&&(!edit||!['undoEdit','redoEdit'].includes(id))){e.preventDefault();by(id).click();}}else if(!edit&&[' ','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();if(e.key===' ')by('play').click();else step(e.key==='ArrowLeft'?-1:1);}});
  by('format').addEventListener('change',()=>{by('saveAsset').textContent=by('format').selectedOptions[0].text+' 내보내기';});
  by('quality').value=pref('quality','auto');
  return {moduleKey:(id,value)=>{
    tracksVisible=true;refresh();change('trackTarget',id);
    if(by('trackTarget').value!==id)return;
    by('keyValue').value=value;
    Array.from(by('trackDock').querySelectorAll('button')).find(b=>b.textContent==='키 기록')?.click();
  },embedRecipe:()=>pref('embedRecipe',true),library,refresh,syncFrame,recent,close:()=>{if(dialog.open)close();},start:()=>{if(pref('home',true))home();},reset(){by('paramScroll').scrollTop=0;graphVisible=false;tracksVisible=false;by('inspectCodec').value='rgba';by('inspectMip').value='0';resetView();}};
}
