import {procedural} from './procedural.mjs';
import {animatedFields} from './animated-effects.mjs';
import {compositeOps} from './texture.mjs';
import {eases,evaluate} from './curves.mjs';
export function trackEditor(root,state,controls,labels,now,seek,save,changed){
  const previous=root.querySelector('select')?.value,choices=[{id:'color',name:'소재 색상',color:true,get(){return state.colorTrack||{keys:[]};},create(){return state.colorTrack??={keys:[]};},value:state.color}];
  state.nodes.forEach((node,i)=>{
    const name=(i+1)+' '+labels(node.op);
    const fields=animatedFields(node.op);
    if(fields.length){for(const f of fields){
      const value=(node.multiSettings??node.materialParams)?.[f.key]??f.initial;
      choices.push({id:i+'/fx/'+f.key,name:name+' · '+f.label,min:f.min,max:f.max,color:typeof value==='string',value,
        get:()=>node.effectTracks?.[f.key]||{keys:[]},create:()=>((node.effectTracks??={})[f.key]??={value,keys:[]})});
    }if(node.op!=='naturalMaterial'&&!procedural(node.op))return;}
    if(!compositeOps.has(node.op))choices.push({id:i+'/tint',name:name+' · 노드 색상',color:true,value:node.tint||state.color,get:()=>node.tintTrack||{keys:[]},create:()=>node.tintTrack??={keys:[]}});
    for(const key of ['value',...Object.keys(controls).filter(k=>k!=='value')]){
      if(procedural(node.op)&&!['value','opacity'].includes(key))continue;
      const [label,min,max,base]=controls[key];
      choices.push({id:i+'/'+key,name:(i+1)+' '+labels(node.op)+' · '+label,min,max,value:key==='value'?node.value:node.tracks?.[key]?.value??base,
        get:()=>key==='value'?node:node.tracks?.[key]||{keys:[]},create:()=>key==='value'?node:((node.tracks??={})[key]??={value:base,keys:[]})});
    }
  });
  const el=(tag,props={})=>Object.assign(document.createElement(tag),props);
  const picker=el('select',{id:'trackTarget',ariaLabel:'애니메이션 트랙'}),lane=el('div',{className:'keyLane'}),tools=el('div',{className:'line'});
  for(const q of choices)picker.add(new Option((q.get().keys.length?'◆ ':'')+q.name,q.id));
  if(choices.some(q=>q.id===previous))picker.value=previous;
  function show(){
    const q=choices[picker.selectedIndex],track=q.get(),keys=track.keys;
    const value=el('input',{id:'keyValue',type:q.color?'color':'number',value:evaluate({...track,value:q.value},now()),step:'any',title:'키 값'});
    const ease=el('select',{ariaLabel:'키 보간'});for(const [id,label] of Object.entries(eases))ease.add(new Option(label,id));
    let selected=keys.findIndex(k=>Math.abs(k[0]-now())<.001);
    const set=el('button',{textContent:'키 기록'}),remove=el('button',{textContent:'키 삭제',disabled:selected<0}),mute=el('button',{textContent:track.muted?'음소거 해제':'음소거'});
    const stamp=el('input',{type:'number',value:now().toFixed(3),min:0,max:1,step:.001,title:'키 시간'});
    if(selected>=0)ease.value=keys[selected][2]||track.interpolation||'linear';
    set.onclick=()=>{
      const t=Math.max(0,Math.min(1,Number(stamp.value))),v=q.color?value.value:Math.max(q.min,Math.min(q.max,Number(value.value)));
      if(!Number.isFinite(t)||(!q.color&&!Number.isFinite(v))||selected<0&&keys.length>=128)return;
      save();const dst=q.create();dst.keys=dst.keys.filter((k,i)=>i!==selected&&Math.abs(k[0]-t)>.00001);dst.keys.push([t,v,ease.value]);dst.keys.sort((a,b)=>a[0]-b[0]);seek(t);changed();show();
    };
    remove.onclick=()=>{if(selected<0)return;save();q.create().keys.splice(selected,1);changed();show();};
    mute.onclick=()=>{save();const a=q.create();a.muted=!a.muted;changed();show();};
    const marks=keys.map((k,i)=>{const mark=el('button',{textContent:'◆',title:k[0]+' · '+k[1]});mark.style.left=(100*k[0])+'%';mark.onclick=()=>{seek(k[0]);show();};return mark;});
    lane.replaceChildren(...marks);tools.replaceChildren(stamp,value,ease,set,remove,mute);
  }
  picker.onchange=show;root.replaceChildren(el('strong',{textContent:'타임라인'}),picker,lane,tools);show();
}
