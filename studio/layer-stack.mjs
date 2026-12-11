import {primaryKey,procedural,settingsFor} from './procedural.mjs';
const layerTag='layer:',blendTag='blend:';
export function layerStack(nodes){
  const pairs=[];let i=1;
  while(nodes[i]?.nativeTarget?.startsWith(layerTag)&&nodes[i+1]?.nativeTarget?.startsWith(blendTag)){
    const src=nodes[i],mix=nodes[i+1];
    if(src.nativeTarget.slice(6)!==mix.nativeTarget.slice(6)||mix.a!==i-1||mix.b!==i)return null;
    pairs.push({src,mix,index:i});i+=2;
  }
  const tail=nodes.slice(i);
  if(tail.some((n,k)=>!['grade','dissolve','editor-mask'].includes(n.nativeTarget)&&!(n.op==='noise'&&tail[k+1]?.nativeTarget==='dissolve')))return null;
  return {base:nodes[0],pairs,tail};
}
export function editLayers(nodes,action,index,options={}){
  const stack=layerStack(nodes);if(!stack)throw Error('분기된 그래프는 노드 편집기에서 수정하세요.');
  const {base,pairs,tail}=stack,was=pairs.length,selected=pairs[index];
  if(action!=='add'&&!selected)throw Error('레이어를 선택하세요.');
  const newId=()=>crypto.randomUUID();
  if(action==='add'||action==='duplicate'){
    if(nodes.length+2>32)throw Error('레이어에 필요한 빈 노드 두 개가 없습니다.');
    const id=newId(),src=action==='duplicate'?structuredClone(selected.src):{op:options.op,value:1,a:0,b:0,keys:[]};
    if(action==='add'&&procedural(src.op)){
      src.materialParams=settingsFor(src.op);src.value=src.materialParams[primaryKey(src.op)];
    }
    const mix=action==='duplicate'?structuredClone(selected.mix):{op:options.blend,value:1,keys:[]};
    if(action==='duplicate'){src.layerName=(src.layerName||options.name||src.op)+' 사본';src.layerOrigin=src.layerOrigin||selected.src.nativeTarget.slice(6);}
    src.nativeTarget=layerTag+id;mix.nativeTarget=blendTag+id;delete src.nativeId;delete mix.nativeId;
    pairs.splice(action==='add'?pairs.length:index+1,0,{src,mix});
  }else if(action==='delete')pairs.splice(index,1);
  else if(action==='move'){const to=index+options.delta;if(to<0||to>=pairs.length)return nodes;pairs.splice(to,0,pairs.splice(index,1)[0]);}
  else if(action==='change'){
    if(options.enabled!=null)selected.mix.layerDisabled=!options.enabled;
    if(options.name!=null)selected.src.layerName=options.name.trim().slice(0,80);
    if(options.distort!=null)selected.mix.distort=Math.max(0,Math.min(.5,options.distort));
    if(options.blend)selected.mix.op=options.blend;
    if(options.opacity!=null)selected.mix.value=Math.max(0,Math.min(1,options.opacity));
  }
  const result=[base],oldEnd=was*2,newEnd=pairs.length*2;
  for(const {src,mix} of pairs){const prev=result.length-1;result.push(src,{...mix,a:prev,b:prev+1});}
  const map=k=>k===oldEnd?newEnd:k>oldEnd?k+newEnd-oldEnd:k;
  result.push(...tail.map(n=>({...n,a:map(n.a),b:map(n.b)})));return result;
}
export function drawLayers(root,stack,modes,opName,edit,focus){
  if(!stack)return;
  for(const [i,{src,mix,index}] of stack.pairs.entries()){
    const row=document.createElement('div');row.className='stackLayer';row.dataset.layerIndex=i;
    const input=(type,value,label)=>{const e=document.createElement('input');e.type=type;e.value=value;e.setAttribute('aria-label',label);return e;};
    const check=input('checkbox','','레이어 표시');check.checked=!mix.layerDisabled;check.onchange=()=>edit('change',i,{enabled:check.checked});
    const name=input('text',src.layerName||opName(src.op),'레이어 이름');name.onchange=()=>edit('change',i,{name:name.value});
    const blend=document.createElement('select');blend.setAttribute('aria-label','레이어 합성');for(const m of modes)blend.add(new Option(opName(m),m));blend.value=mix.op;blend.onchange=()=>edit('change',i,{blend:blend.value});
    const weight=input('number',mix.value,'레이어 불투명도');weight.min=0;weight.max=1;weight.step=.05;weight.onchange=()=>{if(Number.isFinite(weight.valueAsNumber))edit('change',i,{opacity:weight.valueAsNumber});};
    const tool=(label,fn,disabled=false)=>Object.assign(document.createElement('button'),{textContent:label,onclick:fn,disabled});
    row.append(check,name,blend,weight,tool('속성',()=>focus(index)),tool('↑',()=>edit('move',i,{delta:-1}),!i),tool('↓',()=>edit('move',i,{delta:1}),i===stack.pairs.length-1),tool('복제',()=>edit('duplicate',i,{name:opName(src.op)})),tool('삭제',()=>edit('delete',i)));
    if(mix.op==='distortRG'){const amount=input('number',mix.distort??.05,'왜곡량');amount.min=0;amount.max=.5;amount.step=.01;amount.onchange=()=>{if(Number.isFinite(amount.valueAsNumber))edit('change',i,{distort:amount.valueAsNumber});};row.append('왜곡',amount);}
    root.append(row);
  }
}
