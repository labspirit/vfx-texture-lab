import {primaryKey,procedural} from './procedural.mjs';
import {mapFilters} from './map-filters.mjs';
import {animatedFields} from './animated-effects.mjs';
import {trailFields} from './trail.mjs';
import {eases} from './curves.mjs';
import {controls} from './texture.mjs';
import {blendModes} from './multi-texture.mjs';
export {blendModes};
export const filterFields={
  ...Object.fromEntries(Object.entries(mapFilters).map(([op,s])=>[op,[op,s.field]])),
  transform:['transform','scale'],polar:['polar','outer'],swirl:['swirl','twist'],zoomBlur:['blur','b_radius','zoom'],spinBlur:['blur','b_radius','spin'],
  gaussian:['blur','b_radius','gaussian'],boxBlur:['blur','b_radius','box'],motionBlur:['blur','b_radius','motion'],bloom:['blur','b_radius','bloom'],dilate:['blur','b_radius','dilate'],erode:['blur','b_radius','erode'],rgbSplit:['blur','b_radius','rgbsplit'],
  edge:['outline','width'],emboss:['emboss','strength'],threshold:['threshold','level'],gamma:['levels','out_gamma'],invert:['levels','out_invert'],posterize:['levels','out_posterize'],extract:['extract','ch']
};
export function decodeFilter(op,p){
  if(Object.hasOwn(mapFilters,op)){const spec=mapFilters[op],v=p[spec.field];return {op,value:Number.isFinite(v)?Math.max(0,Math.min(64,v)):spec.value,tracks:{}};}
  const id=Object.keys(filterFields).find(k=>{const [n,,kind]=filterFields[k];return n===op&&(kind?p.b_type===kind:op==='levels'?k===(p.out_invert?'invert':p.out_posterize>1?'posterize':'gamma'):true);});
  if(!id)return null;
  const key=filterFields[id][1],value=id==='extract'?Math.max(0,'rgba'.indexOf(p.ch)):id==='invert'?1:Number(p[key]??(id==='threshold'?.5:1));
  const tracks={};for(const [key,to] of [['b_angle','angle'],['rot','angle'],['offX','offsetX'],['offY','offsetY']])if(Number.isFinite(p[key]))tracks[to]={value:p[key],keys:[]};return {op:id,value:Math.min(64,Math.max(0,value)),tracks};
}
export function fieldMap(op){
  return {...(op==='trail'?Object.fromEntries(Object.entries(trailFields).map(([k,v])=>[k,v[4]])):{}),value:procedural(op)?primaryKey(op):op==='dissolve'?'dis_amount':filterFields[op]?.[1]||(blendModes.includes(op)?'opacity':op==='rays'?'count':op==='flare'?'size':'scale'),radius:'radius',width:'thickness',softInner:'softInner',softOuter:'softOuter',stretchX:'stretchX',stretchY:'stretchY',phase:'phase',flow:'flowScale',warp:'advect',octaves:'octaves',nodeSeed:'seed',gain:'out_contrast',bias:'out_bright',angle:filterFields[op]?.[0]==='blur'?'b_angle':'rot',offsetX:'offX',offsetY:'offY',opacity:'out_alphaGain'};
}
export function applyTracks(s,anim){
  for(const tr of Array.isArray(anim?.tracks)?anim.tracks:[]){
    if(!Array.isArray(tr.keys)||tr.keys.length>128)continue;
    const n=tr.target==='base'?s.nodes[0]:s.nodes.find(n=>n.nativeTarget===tr.target||n.nativeId&&tr.target==='node:'+n.nativeId);
    const fx=n&&animatedFields(n.op).find(f=>f.key===tr.key);
    if(fx){const keys=new Map();for(const k of tr.keys){if(!Number.isFinite(k?.t)||k.t<0||k.t>1)continue;
      if(typeof fx.initial==='number'?(!Number.isFinite(k.v)||k.v<fx.min||k.v>fx.max):!/^#[0-9a-f]{6}$/i.test(k.v))continue;
      keys.set(k.t,[k.t,k.v,Object.hasOwn(eases,k.ease)?k.ease:'linear']);}
      if(keys.size)(n.effectTracks??={})[fx.key]={value:(n.multiSettings??n.materialParams)?.[fx.key]??fx.initial,keys:[...keys.values()].sort((a,b)=>a[0]-b[0]),muted:!!tr.mute};continue;}
    const color=['out_colorB','color','glowColor'].includes(tr.key)&&(n||tr.target==='grade');
    const field=n&&Object.keys(fieldMap(n.op)).find(k=>fieldMap(n.op)[k]===tr.key);
    if(!color&&!field)continue;
    const values=new Map(),bounds=controls[field]||[];
    for(const k of tr.keys){
      if(!Number.isFinite(k?.t)||k.t<0||k.t>1)continue;
      if(color?!/^#[0-9a-f]{6}$/i.test(k.v):!Number.isFinite(k.v)||k.v<bounds[1]||k.v>bounds[2])continue;
      values.set(k.t,[k.t,k.v,Object.hasOwn(eases,k.ease)?k.ease:'linear']);
    }
    if(!values.size)continue;
    const track=color?(tr.target==='base'||tr.target==='grade'?(s.colorTrack??={}):(n.tintTrack??={})):field==='value'?n:((n.tracks??={})[field]??={value:bounds[3]});
    track.keys=[...values.values()].sort((a,b)=>a[0]-b[0]);track.muted=!!tr.mute;
  }
}
export function fingerprint(value){
  const stable=(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v;
  const text=JSON.stringify(value,stable)??'undefined';let a=2166136261,b=5381;for(let i=0;i<text.length;i++){a=Math.imul(a^text.charCodeAt(i),16777619);b=Math.imul(b,33)^text.charCodeAt(i);}
  return [a,b].map(x=>(x>>>0).toString(16).padStart(8,'0')).join('');
}
export function readSpline(asset,state){
  const graph=asset.graph,output=graph?.nodes?.find(n=>n.op==='m.output');
  const upstream=(n,port)=>graph?.nodes?.find(x=>x.id===graph.links?.find(l=>l.to===n?.id&&l.input===port)?.from);
  const body=upstream(output,'in'),line=upstream(body,'in');
  if(!['m.lathe','m.renderable'].includes(body?.op)||line?.op!=='m.line')return false;
  const paths=JSON.parse(line.params.spline);if(paths.length!==1)return false;
  const [closed,knots]=paths[0];
  // The simplified profile editor has a limited coordinate range and a round cross-section.
  if(line.params.plane&&line.params.plane!=='xy'||Object.keys(body.params||{}).some(k=>!['segments','thickness'].includes(k)))return false;
  if(knots.length<2||knots.length>32||knots.some(k=>!['c','s','k','b'].includes(k[3])||k.slice(0,3).some(v=>!Number.isFinite(v)||Math.abs(v)>16)||k.slice(4).some(v=>!Number.isFinite(v)||Math.abs(v)>64)))return false;
  state.points=knots.map(k=>k.slice(0,3));
  state.handles=knots.map(k=>({type:k[3],i:['b','k'].includes(k[3])?k.slice(4,7):[0,0,0],o:['b','k'].includes(k[3])?k.slice(7,10):[0,0,0]}));state.closed=!!closed;
  state.form=body.op==='m.lathe'?'lathe':'spline';state.segments=Math.max(6,Math.min(96,Math.round(body.params?.segments||line.params.steps||32)));
  if(Number.isFinite(body.params?.thickness))state.radius=Math.max(.03,Math.min(2,body.params.thickness/2));return true;
}
