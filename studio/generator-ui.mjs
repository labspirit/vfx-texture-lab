import {primaryKey,modules,tiling,levels,settingsFor,procedural} from './procedural.mjs';
import {renderTexture,recipes,recipe} from './texture.mjs';
import {makeAsset} from './templates.mjs';

const el=(tag,props={})=>Object.assign(document.createElement(tag),props);
const btn=(textContent,onclick,title=textContent)=>el('button',{textContent,onclick,title});
function uniqueName(api,base){
  const names=new Set(api.get().items.map(a=>a.name));
  for(let i=1;;i++){const name=base+'_'+String(i).padStart(2,'0');if(!names.has(name))return name;}
}
export function generatorMenu(body,api,mesh,close,openGallery){
  const search=el('input',{type:'search',placeholder:'검색…',ariaLabel:'생성기 검색'}),tabs=el('div',{className:'generatorTabs'}),list=el('div',{className:'generatorList'});
  const items=[],presets=[];
  const add=(group,label,key,run)=>items.push({group,label,key,run});
  const addSource=(category,label,key)=>add(category,label,key,()=>api.add(makeAsset(uniqueName(api,modules[key]?.[1]||label),key)));
  const actions=el('div',{className:'catalogActions'}),gallery=btn('📁 갤러리',openGallery);
  const thumbs=btn('▦ 썸네일 브라우저',()=>{
    thumbs.textContent=list.classList.toggle('thumbs')?'☰ 목록 보기':'▦ 썸네일 브라우저';update();
  });
  if(!mesh)actions.append(thumbs);actions.append(gallery);
  if(mesh){
    add('노드','새 메시 노드 그래프','graph.mesh',()=>api.newMeshGraph());
    for(const o of document.querySelector('#form').options)if(o.value!=='import')addSource('메시',o.text,'mesh:'+o.value);
  }else{
    add('노드','노드 그래프','graph.texture',()=>api.add({...makeAsset(uniqueName(api,'T_Graph'),'fbm'),graphView:true,layerView:false}));
    add('이미지','이미지 (TGA · PNG 불러오기)','image',()=>api.fileAsset(false));
    for(const [key,[name]] of Object.entries(modules))addSource(['checker','pyramidGrid','naturalMaterial'].includes(key)?'재질 · 패턴':'노이즈',name,key);
    for(const [label,key] of api.sources()){
      if(procedural(key)||key==='image')continue;
      const group=/^(noise|billow|ridged|advection|facet|wisp|streak|smoke|stripes|smokeRamp|digital)$/.test(key)?'노이즈':
        /^(wood|marble|naturalMaterial|weave|checker|pyramidGrid|hex|brick)$/.test(key)?'재질 · 패턴':
        /^(spray|pathSpray|splash|trail|lightning|bolt|flame|saber|beam|auraBeam|portal|sigil)$/.test(key)?'이펙트':'형태 · 색상';
      addSource(group,label,key);
    }
    for(const [id,name] of [['tex.fluid','유체 시뮬레이션'],['tex.liquid','3D 액체']])add('시뮬레이션',name,id,()=>api.nativeGenerator(id,name));
    for(const name of Object.keys(recipes))presets.push({group:'노드 레시피',key:name,label:name,run:()=>{
      const asset=makeAsset(uniqueName(api,name),'Flux');asset.state.nodes=recipe(name);asset.graphView=true;asset.layerView=false;api.add(asset);
    }});
    for(const [op,[name,,group,fields]] of Object.entries(modules)){
      const mode=fields[0];if(!mode.choices)continue;
      for(const [value,label] of Object.entries(mode.choices))presets.push({group:name,key:op+'.'+value,label,run:()=>{
        const asset=makeAsset(uniqueName(api,modules[op][1]),op);asset.state.nodes[0].materialParams[mode.key]=value;api.add(asset);
      }});
    }
  }
  let recipesOpen=false;
  const favorites=new Set((localStorage.getItem('ember.favoriteGenerators')||'').split('|').filter(Boolean));
  function update(){
    const q=search.value.toLowerCase().trim(),groups=new Map();
    for(const item of recipesOpen?presets:items){
      if(![item.label,item.group,item.key].join(' ').toLowerCase().includes(q))continue;
      const group=favorites.has(item.key)?'즐겨찾기':item.group;
      if(!groups.has(group))groups.set(group,[]);groups.get(group).push(item);
    }
    list.replaceChildren();
    for(const group of ['즐겨찾기',...[...groups.keys()].filter(g=>g!=='즐겨찾기')]){
      if(!groups.has(group))continue;
      list.append(el('small',{textContent:group}));
      for(const {label,key,run} of groups.get(group)){
        const row=el('div'),star=btn(favorites.has(key)?'★':'☆',()=>{
          if(favorites.has(key))favorites.delete(key);else favorites.add(key);
          localStorage.setItem('ember.favoriteGenerators',[...favorites].join('|'));update();
        },label+' 즐겨찾기');
        const choose=btn(label,()=>{close();run();});
        if(list.classList.contains('thumbs')){
          const [op,variant]=key.split('.');
          if(Object.hasOwn(recipes,key)||api.sources().some(([,id])=>id===op&&id!=='image')){
            const state=makeAsset(label,Object.hasOwn(recipes,key)?'Flux':op).state;
            if(Object.hasOwn(recipes,key))state.nodes=recipe(key);
            else if(variant)state.nodes[0].materialParams[modules[op][3][0].key]=variant;
            const canvas=el('canvas',{width:64,height:64});
            canvas.getContext('2d').putImageData(new ImageData(renderTexture(state,64,0),64,64),0,0);
            choose.prepend(canvas);
          }
        }
        row.append(choose,star);list.append(row);
      }
    }
    if(!groups.size)list.textContent='검색 결과 없음';
    for(const [i,b] of Array.from(tabs.children).entries())b.ariaPressed=String(i===Number(recipesOpen));
    list.scrollTop=0;
  }
  tabs.append(btn('제너레이터 '+items.length,()=>{recipesOpen=false;update();}));
  if(!mesh)tabs.append(btn('레시피 '+presets.length,()=>{recipesOpen=true;update();}));
  search.oninput=update;body.append(search,actions,tabs,list);update();search.focus();
}

export function moduleControls(node,index,seed,update,keyframe){
  const [title,,group,fields]=modules[node.op],root=el('div',{className:'moduleControls'});
  const params=settingsFor(node.op,node.materialParams),primary=primaryKey(node.op);
  params[primary]=node.value;
  const head=el('div',{className:'moduleTitle'});
  head.append(el('b',{textContent:(index?'':'베이스 · ')+title}),btn('초기화',()=>update(null)));
  root.append(head);
  const hidden={d_scaleX:params.d_tileSafe,d_scaleY:params.d_tileSafe,d_rot:params.d_tileSafe,d_rotSafe:!params.d_tileSafe,d_repX:!params.d_tileSafe,d_repY:!params.d_tileSafe,seed:node.op==='checker',slope:!['facet','facetFlat'].includes(params.mode),curve:node.op==='facet'&&!['facet','facetFlat'].includes(params.mode),
    width:node.op==='facet'&&!['edge','flatEdge'].includes(params.mode),vMin:['facet','edge'].includes(params.mode),vMax:['facet','edge'].includes(params.mode),
    combine:!['grid','gridContour'].includes(params.mode),edgeWidth:params.mode!=='edge',persistence:node.op==='voronoi'&&params.octaves===1,
    glow:params.type!=='cracks',facet:params.type!=='crystal',randBright:!['cells','blocks','crystal'].includes(params.type)};
  for(const [name,controls] of [[group,[...fields,{key:'seed',label:'시드',initial:1,min:0,max:999999,step:1}]],['도메인 · 워프',tiling],['출력 · 레벨',levels]]){
    const block=el('details',{open:true});block.append(el('summary',{textContent:name}));root.append(block);
    if(controls===tiling){
      if(!params.d_tileSafe)block.append(el('small',{textContent:'자유 회전과 실수 배율에서는 이음새가 생길 수 있습니다.'}));
      if(params.mode==='checker'&&(params.countX%2||params.countY%2)){
        block.append(btn('체커 이음새 수정 · 짝수 개수로 맞춤',()=>update('evenCounts')));
      }
    }
    for(const f of controls){
      if(hidden[f.key])continue;
      const value=params[f.key]??seed,label=el('div',{className:'moduleParam'}),caption=el('div',{textContent:f.label}),line=el('div',{className:'sliderLine'});
      label.append(caption,line);block.append(label);
      const input=el(f.choices?'select':'input',{ariaLabel:f.label});input.dataset.generator=f.key;
      const numeric=typeof f.initial==='number',target=f.key===primary?'value':f.key==='out_colorB'?'tint':'fx/'+f.key;
      if(f.choices)for(const [v,label] of Object.entries(f.choices))input.add(new Option(label,v));
      else if(numeric){
        Object.assign(input,{type:'number',min:f.min,max:f.max,step:f.step});
        const slider=el('input',{type:'range',min:f.min,max:f.max,step:f.step,value,ariaLabel:f.label+' 조절'});
        slider.oninput=()=>{input.value=slider.value;update(f.key,slider.valueAsNumber,true);};
        slider.onchange=()=>update(f.key,slider.valueAsNumber);
        line.append(slider);
      }else if(typeof f.initial==='boolean'){input.type='checkbox';input.checked=value;}
      else input.type='color';
      input.value=value;
      input.onchange=()=>update(f.key,numeric?input.valueAsNumber:input.type==='checkbox'?input.checked:input.value);
      line.append(input);
      if(!f.choices&&input.type!=='checkbox'){
        if(f.key!=='seed')caption.append(btn('◆',()=>keyframe(index+'/'+target,input.value),f.label+' 키 기록'));
        line.append(btn(f.key==='seed'?'⚄':'↺',()=>update(f.key,f.key==='seed'?Math.floor(Math.random()*999999):settingsFor(node.op)[f.key]),f.label+' 재설정'));
      }
    }
  }
  return root;
}
