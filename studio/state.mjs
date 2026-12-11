import {procedural,settingsFor} from './procedural.mjs';
import {checkMeshLinks} from './mesh-ops.mjs';
import {validateHandles} from './spline.mjs';
import {eases} from './curves.mjs';
import {multiOps,multiSettings} from './multi-texture.mjs';
import {animatedFields} from './animated-effects.mjs';
import {mapFilters,mapSettings} from './map-filters.mjs';
import {recipe,operations,compositeOps,controls} from './texture.mjs';
import {trackMeta} from './timeline.mjs';
import {primitives} from './mesh-tools.mjs';
import {settings} from './settings.mjs';
export function defaults(){return {version:1,advanced:settings(),strokes:[],inputImage:null,keyColor:'#000000',budget:10000,columns:0,outputHeight:0,padding:0,sdf:0,aa:1,metallic:0,nodes:recipe('Flux'),color:'#77ffc1',handles:null,closed:false,colorTrack:null,meshOutput:null,meshLayout:{},meshNetwork:null,seed:21,form:'lathe',points:[[.3,-1,0],[.85,-.45,.3],[.65,.35,-.4],[.22,1,0]],segments:32,radius:.32,pieces:8,count:180,spread:1.4,dot:.24,material:'add',size:256,frames:16,seconds:2,modifiers:[],imported:null,sprite:null};}
export const ranges={seed:[0,999999,1],segments:[6,96,1],pieces:[2,32,1],radius:[.03,2],count:[1,2000,1],spread:[.1,5],dot:[.02,2],frames:[2,64,1],seconds:[.2,8]};
export function readState(raw){
  const fail=()=>{throw Error('프로젝트 데이터 형식 또는 값이 올바르지 않습니다.');};
  const finite=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
  function colorTrack(track){const {keys}=track;if(!Array.isArray(keys)||keys.length>128||keys.some((k,i)=>!Array.isArray(k)||!finite(k[0],0,1)||i&&k[0]<=keys[i-1][0]||!/^#[0-9a-f]{6}$/i.test(k[1])||k[2]&&!Object.hasOwn(eases,k[2])))fail();return {keys,...trackMeta(track)};}
  if(!raw||raw.version!==1)fail();
  const s=defaults();s.advanced=settings(raw.advanced);s.strokes=raw.strokes??[];if(!Array.isArray(s.strokes)||s.strokes.length>4096||s.strokes.some(p=>!Array.isArray(p)||p.length!==5||p.some((v,i)=>!finite(v,i===2||i===3?-1:0,1))))fail();
  for(const [key,allowed] of Object.entries({columns:Array.from({length:65},(_,i)=>i),outputHeight:[0,64,128,256,512,1024,2048,4096],padding:[0,2,4,8],sdf:[0,4,8,16],aa:[1,2,4]})){
    s[key]=raw[key]??s[key];if(!allowed.includes(s[key]))fail();
  }
  if(raw.inputImage){if(typeof raw.inputImage!=='string'||raw.inputImage.length>8e6||!/^data:image\/(png|jpeg|webp);base64,/.test(raw.inputImage))fail();s.inputImage=raw.inputImage;}
  if(raw.keyColor){if(!/^#[0-9a-f]{6}$/i.test(raw.keyColor))fail();s.keyColor=raw.keyColor;}
  if(raw.wrap===true)s.wrap=true;
  if(raw.includeEnd===true)s.includeEnd=true;
  if(raw.sequence){const q=raw.sequence;if(![0,64,128,256,512,1024,2048].includes(q.size)||typeof q.individual!=='boolean'||typeof q.motion!=='boolean')fail();s.sequence={size:q.size,individual:q.individual,motion:q.motion};}
  s.metallic=raw.metallic??0;if(!finite(s.metallic,0,1))fail();
  s.budget=raw.budget??10000;
  if(!Number.isInteger(s.budget)||!finite(s.budget,1,1000000))fail();
  for(const [key,[min,max,int]] of Object.entries(ranges)){
    if(!finite(raw[key],min,max)||(int&&!Number.isInteger(raw[key])))fail();s[key]=raw[key];
  }
  for(const [key,choices] of Object.entries({form:['lathe','loft','spline','box','import',...Object.keys(primitives)],material:['add','flow','dissolve'],size:[64,128,256,512,1024,2048,4096]})){
    if(!choices.includes(raw[key]))fail();s[key]=raw[key];
  }
  if(!/^#[0-9a-f]{6}$/i.test(raw.color))fail();s.color=raw.color;
  if(!Array.isArray(raw.nodes)||raw.nodes.length<1||raw.nodes.length>32)fail();
  s.nodes=raw.nodes.map((n,i)=>{
    if(!operations.includes(n.op)||!finite(n.value,0,64)||!Array.isArray(n.keys)||n.keys.length>128)fail();
    const composite=compositeOps.has(n.op);
    for(const id of [n.a,n.b])if(!Number.isInteger(id)||id<0||id>Math.max(i-1,0)||(i===0&&composite&&!Object.hasOwn(multiOps,n.op)))fail();
    let prior=-1;for(const k of n.keys){if(!Array.isArray(k)||(k.length!==2&&(k.length!==3||!Object.hasOwn(eases,k[2])))||!finite(k[0],0,1)||k[0]<=prior||!finite(k[1],0,64))fail();prior=k[0];}
    const node={op:n.op,value:n.value,a:n.a,b:n.b,keys:n.keys,...trackMeta(n)};
    if(Object.hasOwn(multiOps,n.op)){
      node.inputs={};for(const [port,idx] of Object.entries(n.inputs||{})){if(!multiOps[n.op].ports.includes(port)||!Number.isInteger(idx)||idx<0||idx>=i)fail();node.inputs[port]=idx;}
      node.multiSettings=multiSettings(n.op,n.multiSettings);
    }
    if(Object.hasOwn(mapFilters,n.op))node.mapSettings=mapSettings(n.op,n.mapSettings);
    if(n.op==='image'&&n.imageUri){if(typeof n.imageUri!=='string'||n.imageUri.length>6.8e6||!/^data:image\/(png|jpeg|webp);base64,/.test(n.imageUri))fail();node.imageUri=n.imageUri;}
    if(procedural(n.op))node.materialParams=settingsFor(n.op,n.materialParams);
    if(n.effectTracks){
      node.effectTracks={};for(const [key,tr] of Object.entries(n.effectTracks)){
        const f=animatedFields(n.op).find(f=>f.key===key);if(!f||!Array.isArray(tr.keys)||tr.keys.length>128)fail();
        if(typeof f.initial==='string'){node.effectTracks[key]={...colorTrack(tr),value:(node.multiSettings??node.materialParams)[key]};continue;}
        if(tr.keys.some((k,j)=>!Array.isArray(k)||!finite(k[0],0,1)||j&&k[0]<=tr.keys[j-1][0]||!finite(k[1],f.min,f.max)||k[2]&&!Object.hasOwn(eases,k[2])))fail();
        node.effectTracks[key]={value:(node.multiSettings??node.materialParams)[key],keys:tr.keys,...trackMeta(tr)};
      }
    }
    if(n.distort!=null){if(!finite(n.distort,0,.5))fail();node.distort=n.distort;}
    if(n.layerDisabled===true)node.layerDisabled=true;
    if(typeof n.layerName==='string')node.layerName=n.layerName.slice(0,80);
    if(typeof n.layerOrigin==='string')node.layerOrigin=n.layerOrigin.slice(0,160);
    if(typeof n.nativeTarget==='string')node.nativeTarget=n.nativeTarget.slice(0,180);
    if(n.tintTrack)node.tintTrack=colorTrack(n.tintTrack);
    if(n.tint){if(!/^#[0-9a-f]{6}$/i.test(n.tint))fail();node.tint=n.tint;}
    if(typeof n.nativeId==='string')node.nativeId=n.nativeId.slice(0,160);
    if(n.xy){if(!Array.isArray(n.xy)||n.xy.length!==2||n.xy.some(v=>!finite(v,0,2400)))fail();node.xy=n.xy;}
    if(n.tracks){
      node.tracks={};
      for(const [key,track] of Object.entries(n.tracks)){
        if(!Object.hasOwn(controls,key)||key==='value')fail();
        const [,lo,hi]=controls[key];let last=-1;
        if(!finite(track.value,lo,hi)||!Array.isArray(track.keys)||track.keys.length>128)fail();
        for(const k of track.keys){if(!Array.isArray(k)||(k.length!==2&&(k.length!==3||!Object.hasOwn(eases,k[2])))||!finite(k[0],0,1)||k[0]<=last||!finite(k[1],lo,hi))fail();last=k[0];}
        node.tracks[key]={value:track.value,keys:track.keys,...trackMeta(track)};
      }
    }
    return node;
  });
  const occupied=new Set(s.nodes.map(n=>n.nativeTarget)),usedLayers=new Set();
  for(let i=1;i<s.nodes.length-1;i++){
    const src=s.nodes[i],mix=s.nodes[i+1],id=src.nativeTarget?.slice(6);
    if(!src.nativeTarget?.startsWith('layer:')||mix.nativeTarget!=='blend:'+id)continue;
    if(usedLayers.has(id)){let unique=id+'-'+i;while(occupied.has('layer:'+unique))unique+='-';
      src.nativeTarget='layer:'+unique;mix.nativeTarget='blend:'+unique;occupied.add(src.nativeTarget);}
    usedLayers.add(id);
  }
  if(!Array.isArray(raw.points)||raw.points.length<2||raw.points.length>32||raw.points.some(p=>!Array.isArray(p)||p.length!==3||p.some(n=>!finite(n,-16,16))))fail();
  if(raw.colorTrack)s.colorTrack=colorTrack(raw.colorTrack);
  s.points=raw.points;s.handles=raw.handles?validateHandles(s.points,raw.handles):null;s.closed=raw.closed===true;
  s.modifiers=raw.modifiers??[];
  if(!Array.isArray(s.modifiers)||s.modifiers.length>12||s.modifiers.some(m=>!['twist','taper','bend','height','cut','union','intersect','wave','noise','shell','rotate','offset'].includes(m.type)||!finite(m.amount,-4,4)))fail();
  if(s.modifiers.some((m,i)=>m.from!==undefined&&(!Number.isInteger(m.from)||m.from<0||m.from>i)))fail();
  if(raw.meshOutput!=null){if(!Number.isInteger(raw.meshOutput)||raw.meshOutput<0||raw.meshOutput>s.modifiers.length)fail();s.meshOutput=raw.meshOutput;}
  for(const [id,xy] of Object.entries(raw.meshLayout||{})){if(!/^([0-9]{1,2}|out)$/.test(id)||!Array.isArray(xy)||xy.length!==2||xy.some(v=>!finite(v,0,2400)))fail();s.meshLayout[id]=xy;}
  if(raw.meshNetwork){
    checkMeshLinks(raw.meshNetwork.graph);
    s.meshNetwork=raw.meshNetwork;
  }
  if(raw.imported){
    const {pos,uv,normal}=raw.imported;
    if(!Array.isArray(pos)||!pos.length||pos.length>1800000||pos.length%9||!Array.isArray(uv)||uv.length!==pos.length/3*2||!Array.isArray(normal)||normal.length!==pos.length||[pos,uv,normal].some(a=>a.some(x=>!finite(x,-1e7,1e7))))fail();
    s.imported={pos,uv,normal};if(raw.imported.color){const color=raw.imported.color;if(!Array.isArray(color)||color.length!==pos.length/3*4||color.some(x=>!finite(x,0,1)))fail();s.imported.color=color;}
  }
  if(s.form==='import'&&!s.imported)fail();
  if(raw.sprite){if(typeof raw.sprite!=='string'||!/^data:image\/(png|jpeg|webp);base64,/.test(raw.sprite)||raw.sprite.length>8e6)fail();s.sprite=raw.sprite;}
  return s;
}

