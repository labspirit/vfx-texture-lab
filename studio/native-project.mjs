import {assetGeometry,meshGraph} from './combine.mjs';
import {readEmbeddedMesh} from './native-mesh.mjs';
import {defaults,readState} from './state.mjs';
const tex={
 image:'image',flowmap:'advection',fluid:'smoke',liquid:'caustics',normal:'fbm',caustics:'caustics',saber:'saber',sigil:'sigil',glyphs:'glyphs',vshape:'chevron',bolt:'bolt',emitter:'spray',pathEmitter:'pathSpray',splash:'splash',lensflare:'lens',material:'marble',digital:'digital',pyramidGrid:'pyramidGrid',voronoiFacet:'facet',auraBeam:'auraBeam',smokeRamp:'smokeRamp',perlin:'fbm',ring:'bandRing',glow:'flare',voronoi:'voronoi',cells:'cracks',gradient:'gradient',shape:'polygon',pattern:'checker',flare:'flare',rays:'rays',solid:'solid',
 aura:'portal',beam:'beam',trail:'slash',lightning:'lightning',smoke:'smoke',fire:'flame',grain:'stripes',weave:'weave',smokeWarp:'advection',warpLines:'marble',smokeWisp:'wisp',streakFlow:'streak'
};
const mesh={gimmick:'rock',imported:'import',tube:'cylinder',sphere:'sphere',torus:'torus',box:'box',plane:'plane',slash:'arc',ribbon:'loft',ring:'torus',disc:'disc',helix:'helix',sweep:'spline',uiRect:'panel',uiBar:'bar',uiRing:'progress',uiRadial:'radial',uiPolygon:'ngon',uiOutline:'outline',fragments:'chips',cross:'cross'};
const number=(v,lo,hi)=>typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi;
function generatorTracks(id,params){
  const tracks={};
  const fields=[['stretchX','stretchX',.05,16],['stretchY','stretchY',.05,16],['phase','phase',-1,1]];
  if(id==='ring')fields.push(['radius','radius',0,1.5],['thickness','width',.002,1],['softInner','softInner',.001,1],['softOuter','softOuter',.001,1]);
  if(id==='smokeWarp')fields.push(['flowScale','flow',.1,12],['octaves','octaves',1,8],['advect','warp',0,5]);
  for(const [src,dst,min,max] of fields)if(number(params[src],min,max))tracks[dst]={value:params[src],keys:[]};
  return tracks;
}
const sizes=[64,128,256,512,1024,2048,4096];
// Walk only the main output's ancestors, retaining shared branches by node ID.
function textureGraph(graph){
  if(!Array.isArray(graph?.nodes)||graph.nodes.length>256||!Array.isArray(graph.links)||graph.links.length>1024)throw Error('그래프 크기 또는 형식');
  const byId=new Map(graph.nodes.map(n=>[n.id,n])),output=graph.nodes.find(n=>n.op==='output'&&!n.params?.suffix)||graph.nodes.find(n=>n.op==='output');
  const indices=new Map(),visiting=new Set(),nodes=[];
  function upstream(node,port){const link=graph.links.find(l=>l.to===node.id&&l.input===port);return link?.from;}
  function visit(id){
    if(indices.has(id))return indices.get(id);
    const node=byId.get(id);if(!node||visiting.has(id)||nodes.length>=32)throw Error('그래프 연결 또는 노드 수');
    visiting.add(id);let op,value,a=0,b=0,tracks={};
    if(node.op==='gen'){
      const key=node.gen?.split('.')[1];op=tex[key];
      if(!op||['fluid','liquid','image','normal','flowmap'].includes(key))throw Error(String(node.gen));
      value=number(node.params?.scale,0,64)?node.params.scale:key==='ring'?1:4;tracks=generatorTracks(key,node.params||{});
    }else if(node.op==='blend'){
      const modes=['mix','multiply','add','subtract','screen','overlay','softLight','hardLight','difference','min','max','divide','dodge','burn','exclude','linearBurn','linearLight'];
      op=modes[Number(node.params?.mode||0)];if(!op||upstream(node,'mask'))throw Error('마스크 또는 특수 블렌드');
      a=visit(upstream(node,'a'));b=visit(upstream(node,'b'));value=number(node.params?.opacity,0,1)?node.params.opacity:1;
    }else throw Error(String(node.op));
    const index=nodes.length;if(index>=32)throw Error('노드 수');
    nodes.push({op,value,a,b,tracks,keys:[]});indices.set(id,index);visiting.delete(id);return index;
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
    if(input?.op==='gen'&&Object.hasOwn(tex,input.gen?.split('.')[1]))return {...item,name,generator:input.gen,params:input.params||{},graph:undefined};
    return {...item,name,graph:{nodes:nodes.filter(n=>n.op!=='output'||n===out),links}};
  });
}
export function importNative(data){
  if(data.format!=='maxvfx-project'||!Array.isArray(data.assets))throw Error('maxVFX 프로젝트 형식을 확인하세요.');
  const assets=[],skipped=[],partial=[],snapshots=[];
  for(const original of data.assets)for(const item of outputAssets(original)){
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
      if(id==='fluid'||id==='liquid'){view='volume';s.advanced.volume.type=id==='liquid'?'liquid':'smoke';s.advanced.volume.sourceY=id==='liquid'?.76:.16;for(const [from,to] of [['ex','sourceX'],['ey','sourceY']])if(number(p[from],.1,.9))s.advanced.volume[to]=p[from];}
      if(id==='flowmap'){
        preferredFormat='flow';s.advanced.flow.mode=({direction:'fixed',radial:'radial',curl:'curl',gradient:'gradient',swirl:'swirl'})[p.mode]||'curl';
        if(number(p.strength,0,2))s.advanced.flow.strength=p.strength;
      }
      if(id==='normal')preferredFormat='normal';
      const amount=(id==='rays'?p.count:undefined)??p.scale??p.scaleX??p.frequency??(id==='ring'||id==='image'?1:4);
      s.nodes=[{op:id==='normal'?({ridged:'ridged',cells:'voronoi',crack:'cracks'})[p.source]||'fbm':tex[id],value:number(amount,0,64)?amount:4,a:0,b:0,keys:[],tracks:generatorTracks(id,p)}];
      if(item.graph){
        try{s.nodes=textureGraph(item.graph);}
        catch(e){if(isGraph){skipped.push(name+' ('+e.message+')');continue;}}
      }
      const out=item.texExport||{};
      if(sizes.includes(out.width||out.resolution))s.size=out.width||out.resolution;
      if(sizes.includes(out.height)&&out.height!==s.size)s.outputHeight=out.height;
      if([1,2,4].includes(out.supersample))s.aa=out.supersample;
      if([0,2,4,8].includes(out.padding))s.padding=out.padding;
      if(['bc1','bc3','bc7'].includes(out.compression))s.advanced.image.dds=out.compression;
      if(typeof out.mips==='boolean')s.advanced.image.mips=out.mips;
      const anim=item.anim||{};if(Number.isInteger(anim.cols)&&Number.isInteger(anim.rows)&&anim.cols*anim.rows>=2&&anim.cols*anim.rows<=64){
        s.frames=anim.cols*anim.rows;if([1,2,4,8].includes(anim.cols))s.columns=anim.cols;if(number(anim.fps,1,120))s.seconds=Math.max(.2,Math.min(8,s.frames/anim.fps));
      }
    }else{
      s.form=mesh[id];
      if(id==='gimmick'&&['rock','statue','pillar','obelisk','crystal','urn','barrel'].includes(p.shape))s.form=p.shape;
      if(isMeshGraph){
        try{
          s.imported=meshGraph(item.graph,n=>{
            if(!/^mesh\./.test(n.gen))throw Error('메시 생성기');
            const leaf=importNative({format:data.format,meshes:data.meshes,assets:[{generator:n.gen,params:n.params}]});
            return assetGeometry(leaf.assets[0].state);
          });
          s.form='import';
        }catch(e){skipped.push(name+' ('+e.message+')');continue;}
      }
      if(id==='imported'){
        try{s.imported=readEmbeddedMesh(data.meshes?.[p.mesh]?.data);}
        catch(e){skipped.push(name+' ('+e.message+')');continue;}
      }
      for(const [key,dim,base] of [['width','width',2],['height','height',2],['depth','depth',2]])if(number(p[key],.04,40))s.advanced.dimensions[dim]=p[key]/base;if(number(p.segAround,6,96))s.segments=Math.round(p.segAround);
      if(number(p.radius,.03,2))s.radius=p.radius;
    }
    if(number(p.seed,0,999999))s.seed=Math.round(p.seed);
    if(/^#[0-9a-f]{6}$/i.test(p.color||''))s.color=p.color;
    try{readState(s);}catch{skipped.push(name+' (설정 범위)');continue;}
    partial.push(name);assets.push({name,state:s,view,preferredFormat});
  }
  if(!assets.length)throw Error('변환 가능한 생성기가 없습니다. '+skipped.slice(0,8).join(', '));
  if(Array.isArray(data.snapshots))for(const snapshot of data.snapshots.slice(-8)){
    if(!Array.isArray(snapshot?.assets))continue;
    try{
      const result=importNative({format:data.format,images:data.images,meshes:data.meshes,assets:snapshot.assets});
      snapshots.push({name:String(snapshot.name||'원본 스냅샷').slice(0,80),data:{active:result.active,assets:result.assets}});
    }catch{skipped.push(String(snapshot.name||'원본 스냅샷'));}
  }
  return {assets,snapshots,active:0,report:'부분 변환 '+partial.length+'개 · 제외 '+skipped.length+'개'+(skipped.length?' ('+skipped.slice(0,6).join(', ')+')':'')+' · 지원 출력별 근사 변환 · 원본 재질·키트랙은 별도 형식입니다.'};
}
