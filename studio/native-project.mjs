import {primaryKey,procedural,settingsFor} from './procedural.mjs';
import {loadVolume,volumeOptions} from './native-volume.mjs';
import {multiOps,multiSettings} from './multi-texture.mjs';
import {mapFilters,mapSettings} from './map-filters.mjs';
import {trailFields} from './trail.mjs';
import {assetGeometry,meshGraph} from './combine.mjs';
import {readEmbeddedMesh} from './native-mesh.mjs';
import {defaults,readState} from './state.mjs';
import {applyTracks,decodeFilter,readSpline,fingerprint,blendModes} from './native-fields.mjs';
export const tex={
 image:'image',flowmap:'advection',fluid:'smoke',liquid:'caustics',normal:'fbm',caustics:'caustics',saber:'saber',sigil:'sigil',glyphs:'glyphs',vshape:'chevron',bolt:'bolt',emitter:'spray',pathEmitter:'pathSpray',splash:'splash',lensflare:'lens',material:'naturalMaterial',digital:'digital',pyramidGrid:'pyramidGrid',voronoiFacet:'facet',auraBeam:'auraBeam',smokeRamp:'smokeRamp',perlin:'fbm',ring:'bandRing',glow:'flare',voronoi:'voronoi',cells:'cracks',gradient:'gradient',shape:'polygon',pattern:'checker',flare:'flare',rays:'rays',solid:'solid',
 aura:'portal',beam:'beam',trail:'trail',lightning:'lightning',smoke:'smoke',fire:'flame',grain:'stripes',weave:'weave',smokeWarp:'advection',warpLines:'warpLines',smokeWisp:'wisp',streakFlow:'streak'
};
export const mesh={gimmick:'rock',imported:'import',tube:'cylinder',sphere:'sphere',torus:'torus',box:'box',plane:'plane',slash:'arc',ribbon:'loft',ring:'torus',disc:'disc',helix:'helix',sweep:'spline',uiRect:'panel',uiBar:'bar',uiRing:'progress',uiRadial:'radial',uiPolygon:'ngon',uiOutline:'outline',fragments:'chips',cross:'cross'};
const number=(v,lo,hi)=>typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi;
function generatorTracks(id,params){
  const tracks={};if(procedural(tex[id]))return tracks;
  const fields=[['stretchX','stretchX',.05,16],['stretchY','stretchY',.05,16],['phase','phase',-1,1]];
  if(id==='trail')for(const [key,[,min,max,,nativeKey]] of Object.entries(trailFields))fields.push([nativeKey,key,min,max]);
  if(id==='ring')fields.push(['radius','radius',0,1.5],['thickness','width',.002,1],['softInner','softInner',.001,1],['softOuter','softOuter',.001,1]);
  if(id==='smokeWarp')fields.push(['flowScale','flow',.1,12],['octaves','octaves',1,8],['advect','warp',0,5]);
  for(const [src,dst,min,max] of fields)if(number(params[src],min,max))tracks[dst]={value:params[src],keys:[]};
  return tracks;
}
const sizes=[64,128,256,512,1024,2048,4096];
// Walk only the main output's ancestors, retaining shared branches by node ID.
function textureGraph(graph,images){
  if(!Array.isArray(graph?.nodes)||graph.nodes.length>256||!Array.isArray(graph.links)||graph.links.length>1024)throw Error('그래프 크기 또는 형식');
  const byId=new Map(graph.nodes.map(n=>[n.id,n])),output=graph.nodes.find(n=>n.op==='output'&&!n.params?.suffix)||graph.nodes.find(n=>n.op==='output');
  const originX=Math.min(0,...graph.nodes.map(n=>Number.isFinite(n.x)?n.x:0)),originY=Math.min(0,...graph.nodes.map(n=>Number.isFinite(n.y)?n.y:0));
  const indices=new Map(),visiting=new Set(),nodes=[];
  function upstream(node,port){const link=graph.links.find(l=>l.to===node.id&&l.input===port);return link?.from;}
  function visit(id){
    if(indices.has(id))return indices.get(id);
    const node=byId.get(id);if(!node||visiting.has(id)||nodes.length>=32)throw Error('그래프 연결 또는 노드 수');
    visiting.add(id);let op,value,a=0,b=0,tracks={},multi={};
    if(node.op==='gen'){
      const key=node.gen?.split('.')[1];op=tex[key];
      if(key==='image'){
        const source=images?.[node.params?.image];
        if(!source||!['image/png','image/jpeg','image/webp'].includes(source.mime)||typeof source.data!=='string'||source.data.length>6.7e6)throw Error('노드 이미지');
        multi.imageUri='data:'+source.mime+';base64,'+source.data;
      }
      if(!op||['fluid','liquid','normal','flowmap'].includes(key))throw Error(String(node.gen));
      value=number(node.params?.scale,0,64)?node.params.scale:key==='ring'||key==='image'?1:4;tracks=generatorTracks(key,node.params||{});
      if(procedural(op)){const p=multi.materialParams=settingsFor(op,node.params);value=p[primaryKey(op)];}
    }else if(Object.hasOwn(multiOps,node.op)||node.op==='blend'&&upstream(node,'mask')){
      op=node.op==='blend'?'maskedBlend':node.op;value=1;
      const inputs={};for(const port of multiOps[op].ports){const from=upstream(node,port);if(from!=null)inputs[port]=visit(from);}
      multi={inputs,multiSettings:multiSettings(op,node.params)};
    }else if(node.op==='dissolve'){op='dissolve';a=visit(upstream(node,'in'));b=upstream(node,'erosion')?visit(upstream(node,'erosion')):a;value=node.params?.dis_amount??0;}else if(node.op==='blend'){
      const modes=blendModes;
      op=modes[Number(node.params?.mode||0)];if(!op||upstream(node,'mask'))throw Error('마스크 또는 특수 블렌드');
      a=visit(upstream(node,'a'));b=visit(upstream(node,'b'));value=number(node.params?.opacity,0,1)?node.params.opacity:1;
    }else{const filter=decodeFilter(node.op,node.params||{});if(!filter)throw Error(String(node.op));({op,value,tracks}=filter);a=visit(upstream(node,'in'));b=a;}
    const index=nodes.length;if(index>=32)throw Error('노드 수');
    nodes.push({op,value,a,b,tracks,...multi,keys:[],nativeId:node.id,...(Object.hasOwn(mapFilters,op)?{mapSettings:mapSettings(op,node.params)}:{}),...(op==='distortRG'?{distort:node.params?.distort??.05}:{}),...(/^#[0-9a-f]{6}$/i.test(node.params?.out_colorB)?{tint:node.params.out_colorB}:{}),...(Number.isFinite(node.x)&&Number.isFinite(node.y)?{xy:[node.x-originX+12,node.y-originY+12].map(v=>Math.max(0,Math.min(2400,v)))}:{})});indices.set(id,index);visiting.delete(id);return index;
  }
  if(!output)throw Error('메인 출력 없음');visit(upstream(output,'in'));return nodes;
}
function outputAssets(item){
  if(!Array.isArray(item?.graph?.nodes)||!Array.isArray(item?.graph?.links)||item.graph.nodes.length>256||item.graph.links.length>1024)return [item];
  const {nodes,links}=item.graph,outputs=nodes.filter(n=>n.op==='output');
  if(!outputs.length)return [item];
  const main=outputs.find(n=>!n.params?.suffix)||outputs[0];
  return [main,...outputs.filter(n=>n!==main)].slice(0,32).map((out,i)=>{
    const name=String(item.name||item.generator)+(i?String(out.params?.suffix||'_Out'+i):'');
    const input=nodes.find(n=>n.id===links.find(l=>l.to===out.id&&l.input==='in')?.from);
    if(input?.op==='gen'&&Object.hasOwn(tex,input.gen?.split('.')[1]))return {...item,name,generator:input.gen,params:input.params||{},sourceNode:input.id,graph:undefined};
    return {...item,name,graph:{nodes:nodes.filter(n=>n.op!=='output'||n===out),links}};
  });
}
export function importNative(data){
  if(data.format!=='maxvfx-project'||!Array.isArray(data.assets))throw Error('maxVFX 프로젝트 형식을 확인하세요.');
  const assets=[],skipped=[],partial=[],snapshots=[];
  for(const [index,original] of data.assets.entries())for(const [ordinal,item] of outputAssets(original).entries()){
    const ref={index,ordinal};
    if(original?.emberWorkspace&&ordinal===0){
      const {emberWorkspace:ext,...body}=original;
      if(ext.signature===fingerprint(body)){try{
        const state=readState(ext.state),volume=ext.state.advanced?.volume?.nativeVolume;
        if(volume&&['tex.fluid','tex.liquid'].includes(original.generator))state.advanced.volume.nativeVolume=volumeOptions({...original.params,...volume});
        assets.push({name:String(original.name||'자산'),state,view:ext.view,graphView:ext.graphView??original.generator==='graph.texture',layerView:ext.layerView??original.generator?.startsWith('tex.'),preferredFormat:ext.preferredFormat,nativeRef:ref});partial.push(original.name);continue;}catch{}}
    }
    if(original?.emberWorkspace&&ordinal>0){const {emberWorkspace:ext,...body}=original;if(ext.signature===fingerprint(body))continue;}
    if(!item||typeof item.generator!=='string'){skipped.push('형식 불명');continue;}
    const isGraph=item.generator==='graph.texture',isMeshGraph=item.generator==='graph.mesh';
    const [kind,id]=isGraph?['tex','graph']:isMeshGraph?['mesh','graph']:item.generator.split('.'),p=item.params||{},s=defaults(),name=String(item.name||id).slice(0,50);
    if(assets.length>=32||!(kind==='tex'&&(isGraph||Object.hasOwn(tex,id))||kind==='mesh'&&(isMeshGraph||Object.hasOwn(mesh,id)))){skipped.push(name+' ('+item.generator+')');continue;}
    let view=kind==='mesh'?'mesh':'texture',preferredFormat;
    if(kind==='tex'){
      if(id==='image'){
        const image=data.images?.[p.image];
        if(!image||!['image/png','image/jpeg','image/webp'].includes(image.mime)||typeof image.data!=='string'||image.data.length>6.7e6||!image.data.length){skipped.push(name+' (내장 이미지 형식)');continue;}
        s.inputImage='data:'+image.mime+';base64,'+image.data;preferredFormat='sourcePng';
      }
      if(id==='fluid'||id==='liquid'){view='volume';const cfg=s.advanced.volume;loadVolume(id,p,cfg);
        cfg.emission=p.move==='orbit'?'orbit':p.pulse==='burst'?'burst':'continuous';
        const count=Math.min(8,Math.max(1,Math.round(p.count||1))),spacing=cfg.nativeVolume.spread/2;
        const center=cfg.sourceX;
        for(let i=0;i<count;i++){
          const x=Math.min(1,Math.max(0,center+(i-(count-1)/2)*spacing));
          if(i===0)cfg.sourceX=x;
          else cfg.sources.push({x,y:cfg.sourceY,z:.5,radius:cfg.radius,amount:1,start:0,end:1,mode:cfg.emission});
        }
      }
      if(id==='flowmap'){
        preferredFormat='flow';s.advanced.flow.mode=({direction:'fixed',radial:'radial',curl:'curl',gradient:'gradient',swirl:'swirl'})[p.mode]||'curl';
        if(number(p.strength,0,2))s.advanced.flow.strength=p.strength;
      }
      if(p.d_wrap===true)s.wrap=true;
      if(id==='normal')preferredFormat='normal';
      const amount=(id==='rays'?p.count:undefined)??p.scale??p.scaleX??p.frequency??(id==='ring'||id==='image'?1:4);
      s.nodes=[{op:id==='normal'?({ridged:'ridged',cells:'voronoi',crack:'cracks'})[p.source]||'fbm':tex[id],value:number(amount,0,64)?amount:id==='trail'?1:4,a:0,b:0,keys:[],tracks:generatorTracks(id,p)}];
      if(procedural(tex[id])&&!['normal','liquid'].includes(id)){
        const n=s.nodes[0],settings=n.materialParams=settingsFor(n.op,{...p,seed:undefined});
        n.value=settings[primaryKey(n.op)];
      }
      if(item.graph){
        try{s.nodes=textureGraph(item.graph,data.images);}
        catch(e){if(isGraph){skipped.push(name+' ('+e.message+')');continue;}}
      }
      const out=item.texExport||{};
      if(sizes.includes(out.width||out.resolution))s.size=out.width||out.resolution;
      if(sizes.includes(out.height)&&out.height!==s.size)s.outputHeight=out.height;
      if([1,2,4].includes(out.supersample))s.aa=out.supersample;
      if([0,2,4,8].includes(out.padding))s.padding=out.padding;
      if(['bc1','bc3','bc7'].includes(out.compression))s.advanced.image.dds=out.compression;
      if(typeof out.mips==='boolean')s.advanced.image.mips=out.mips;
      if(item.sourceNode)s.nodes[0].nativeId=item.sourceNode;
      if(!item.graph&&!item.sourceNode&&!isGraph){
        for(const layer of Array.isArray(item.layers)?item.layers:[]){
          const key=layer?.generator?.split('.')[1],op=tex[key],blend=blendModes[layer?.blend??0];
          if(!op||!blend||s.nodes.length>29||['image','fluid','liquid'].includes(key))continue;
          const params=layer.params||{},i=s.nodes.length,proc=procedural(op)?settingsFor(op,params):null;
          s.nodes.push({op,...(proc?{materialParams:proc}:{}),value:proc?proc[primaryKey(op)]:number(params.scale,0,64)?params.scale:1,a:0,b:0,keys:[],tracks:generatorTracks(key,params),nativeTarget:'layer:'+layer.id,...(layer.name?{layerName:layer.name}:{}),...(/^#[0-9a-f]{6}$/i.test(params.out_colorB)?{tint:params.out_colorB}:{})},
            {op:blend,value:number(layer.opacity,0,1)?layer.opacity:1,a:i-1,b:i,keys:[],nativeTarget:'blend:'+layer.id,...(blend==='distortRG'?{distort:Math.max(0,Math.min(.5,Number.isFinite(layer.distort)?layer.distort:.05))}:{}),...(layer.enabled===false?{layerDisabled:true}:{})});
        }
        const grade=item.grade?.params||{};
        if(item.grade?.enabled&&s.nodes.length<31){const filter=decodeFilter('levels',grade),a=s.nodes.length-1;s.nodes.push({...filter,a,b:a,keys:[],nativeTarget:'grade'});}
        if(item.dissolve?.enabled&&s.nodes.length<31){const a=s.nodes.length-1;s.nodes.push({op:'noise',value:4,a:0,b:0,keys:[]},{op:'dissolve',value:item.dissolve.params?.dis_amount??0,a,b:a+1,keys:[],nativeTarget:'dissolve'});}
      }
      applyTracks(s,item.anim);
      const anim=item.flipbook||item.anim||{};if(Number.isInteger(anim.cols)&&Number.isInteger(anim.rows)&&anim.cols*anim.rows>=2&&anim.cols*anim.rows<=64){
        s.frames=Number.isInteger(anim.frames)&&anim.frames>=2&&anim.frames<=anim.cols*anim.rows?anim.frames:anim.cols*anim.rows;
        s.includeEnd=anim.includeEnd===true;s.columns=anim.cols;if(number(anim.fps,1,120))s.seconds=Math.max(.2,Math.min(8,s.frames/anim.fps));
      }
    }else{
      s.form=mesh[id];
      if(id==='gimmick'&&['rock','statue','pillar','obelisk','crystal','urn','barrel'].includes(p.shape))s.form=p.shape;
      if(isMeshGraph){
        let edited=false;try{if(item.graph?.nodes?.length===3&&item.graph.links?.length===2)edited=readSpline(item,s);}catch{}
        if(!edited){
        try{
          s.imported=meshGraph(item.graph,n=>{
            if(!/^mesh\./.test(n.gen))throw Error('메시 생성기');
            const leaf=importNative({format:data.format,meshes:data.meshes,assets:[{generator:n.gen,params:n.params}]});
            return assetGeometry(leaf.assets[0].state);
          });
          s.form='import';s.meshNetwork={graph:structuredClone(item.graph),meshes:Object.fromEntries(item.graph.nodes.filter(n=>n.gen==='mesh.imported'&&data.meshes?.[n.params.mesh]).map(n=>[n.params.mesh,data.meshes[n.params.mesh]]))};
        }catch(e){skipped.push(name+' ('+e.message+')');continue;}
      }
      }
      if(id==='imported'){
        try{s.imported=readEmbeddedMesh(data.meshes?.[p.mesh]?.data);}
        catch(e){skipped.push(name+' ('+e.message+')');continue;}
      }
      for(const [key,dim,base] of [['width','width',2],['height','height',2],['depth','depth',2]])if(number(p[key],.04,40))s.advanced.dimensions[dim]=p[key]/base;if(number(p.segAround,6,96))s.segments=Math.round(p.segAround);
      if(number(p.radius,.03,2))s.radius=p.radius;
    }
    if(number(p.seed,0,999999))s.seed=Math.round(p.seed);
    const tint=p.out_colorB||p.glowColor||p.color||item.material?.color;if(/^#[0-9a-f]{6}$/i.test(tint||''))s.color=tint;
    try{readState(s);}catch{skipped.push(name+' (설정 범위)');continue;}
    partial.push(name);assets.push({name,state:s,view,graphView:isGraph,layerView:!isGraph&&kind==='tex',preferredFormat,nativeRef:ref});
  }
  if(!assets.length)throw Error('변환 가능한 생성기가 없습니다. '+skipped.slice(0,8).join(', '));
  if(Array.isArray(data.snapshots))for(const snapshot of data.snapshots.slice(-8)){
    if(!Array.isArray(snapshot?.assets))continue;
    try{
      const result=importNative({format:data.format,images:data.images,meshes:data.meshes,assets:snapshot.assets});
      snapshots.push({name:String(snapshot.name||'원본 스냅샷').slice(0,80),data:{active:result.active,assets:result.assets}});
    }catch{skipped.push(String(snapshot.name||'원본 스냅샷'));}
  }
  return {assets,snapshots,nativeBase:data,active:0,report:'부분 변환 '+partial.length+'개 · 제외 '+skipped.length+'개'+(skipped.length?' ('+skipped.slice(0,6).join(', ')+')':'')+' · 지원 출력별 근사 변환 · 미지원 매개변수는 원본 데이터에 보관합니다.'};
}
