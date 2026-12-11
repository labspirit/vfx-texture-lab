import {procedural,settingsFor} from './procedural.mjs';
import {layerStack} from './layer-stack.mjs';
import {blendModes,fieldMap,fingerprint} from './native-fields.mjs';

// Preserve unknown fields on surviving native layers. Unknown layers retain their relative slots.
export function nativeLayerAsset(s,old,raw,encode){
  const stack=layerStack(s.nodes);if(!stack)return null;
  const before=old&&layerStack(old.nodes);
  if(!stack.pairs.length&&!before?.pairs.length&&!stack.tail.length)return null;
  const encoded=encode(),generated=encoded.graph.nodes,priorById=new Map((before?.pairs||[]).map(p=>[p.src.nativeTarget.slice(6),p]));
  const rawById=new Map((raw?.layers||[]).map(l=>[l.id,l])),targets=new Map();
  const eq=(a,b)=>fingerprint(a??null)===fingerprint(b??null);
  function nodeData(n,g,previous,holder,target){
    targets.set('node:'+g.id,target);
    const source={...holder?.params};
    if(!holder||!previous||g.gen!==holder.generator&&n.op!==previous.op)return {...g.params};
    const mapping=fieldMap(n.op);
    for(const [key,value] of Object.entries(g.params)){
      const track=Object.keys(mapping).find(k=>mapping[k]===key);
      if(key==='seed'&&s.seed!==old?.seed||key==='out_colorB'&&(n.tint!==previous.tint||s.color!==old?.color)||track==='value'&&n.value!==previous.value||track&&!eq(n.tracks?.[track],previous.tracks?.[track]))source[key]=value;
    }
    if(procedural(n.op)&&!eq(n.materialParams,previous.materialParams))Object.assign(source,settingsFor(n.op,n.materialParams),{[mapping.value]:n.value});
    return source;
  }
  const base=generated[0],baseParams=nodeData(stack.base,base,before?.base,raw,'base');
  const layers=stack.pairs.map(({src,mix,index})=>{
    const id=src.nativeTarget.slice(6),origin=src.layerOrigin||id,prior=priorById.get(origin),holder=rawById.get(id)||rawById.get(origin),g=generated[index];
    targets.set('node:'+generated[index+1].id,'blend:'+id);
    return {...holder,id,generator:prior&&prior.src.op===src.op&&holder?holder.generator:g.gen,
      params:nodeData(src,g,prior?.src,holder,'layer:'+id),name:src.layerName||undefined,
      enabled:!mix.layerDisabled,opacity:mix.value,blend:blendModes.indexOf(mix.op),distort:mix.distort??holder?.distort??.05};
  });
  let slot=0;const ordered=[];
  for(const original of raw?.layers||[]){
    if(priorById.has(original.id)){if(slot<layers.length)ordered.push(layers[slot++]);}
    else ordered.push(structuredClone(original));
  }
  ordered.push(...layers.slice(slot));
  const result={generator:before?.base.op===stack.base.op&&raw?.generator?.startsWith('tex.')?raw.generator:base.gen,
    params:baseParams,kind:'texture',layers:ordered};
  for(const stage of ['grade','dissolve']){
    const i=s.nodes.findIndex(n=>n.nativeTarget===stage);
    if(i>=0){targets.set('node:'+generated[i].id,stage);result[stage]={...raw?.[stage],enabled:true,params:{...raw?.[stage]?.params,...generated[i].params}};}
    else if(raw?.[stage])result[stage]={...raw[stage],enabled:false};
  }
  const patched=encoded.anim.tracks.filter(tr=>targets.has(tr.target)).map(tr=>({...tr,target:targets.get(tr.target)}));
  const changed=new Set(patched.map(t=>t.target+'/'+t.key));
  if(old&&raw?.anim?.tracks)for(const t of raw.anim.tracks){
    const prior=t.target==='base'?before?.base:old.nodes.find(n=>n.nativeTarget===t.target);
    if(!prior)continue;
    const field=Object.entries(fieldMap(prior.op)).find(([,key])=>key===t.key)?.[0];
    const track=field==='value'?prior:prior.tracks?.[field];
    const colorTrack=['out_colorB','color','glowColor'].includes(t.key)?(['base','grade'].includes(t.target)?old.colorTrack:prior.tintTrack):null;
    if(track?.keys?.length||colorTrack?.keys?.length)changed.add(t.target+'/'+t.key);
  }
  const gone=new Set([...priorById.keys()].filter(k=>!layers.some(l=>l.id===k)));
  const existing=(raw?.anim?.tracks||[]).filter(t=>!changed.has(t.target+'/'+t.key)&&!gone.has(t.target.replace(/^(layer|blend):/,'')));
  result.anim={...raw?.anim,tracks:[...existing,...patched]};
  return result;
}
