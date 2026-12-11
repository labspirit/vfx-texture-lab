import {seams} from './tiling.mjs';
import {primaryKey,procedural,settingsFor} from './procedural.mjs';
import {moduleControls} from './generator-ui.mjs';
import {multiOps,multiSettings,multiControls} from './multi-texture.mjs';
import {mapControls,mapFilters} from './map-filters.mjs';
import {readRecipe,embedRecipe,recipeFor,importRecipe,mergeRecipe} from './png-recipe.mjs';
import {previewAsset} from './variations.mjs';
import {editLayers} from './layer-stack.mjs';
import {insertMeshNode} from './network-edit.mjs';
import {meshOps} from './mesh-ops.mjs';
import {frameMotion} from './frame-motion.mjs';
import {writePackage} from './engine-folder.mjs';
import {editorUI} from './editor-ui.mjs';
import {makeAsset,templateAssets} from './templates.mjs';
import {trackEditor} from './track-editor.mjs';
import {colorAt} from './curves.mjs';
import {coordinateFilters} from './resample.mjs';
import {filters} from './filters.mjs';
import {knot,tangents,moveHandle,splineCurve} from './spline.mjs';
import {localDoc,assetMeta,matchAsset} from './library.mjs';
import {bakeNetwork,networkEditor} from './mesh-network.mjs';
import {addMesh,saveNative} from './native-save.mjs';
import {importNative} from './native-project.mjs';
import {assetGeometry,meshArrays,combineMeshes} from './combine.mjs';
import {silhouette} from './silhouette.mjs';
import {encodeDDS} from './dds.mjs';
import {drawGraph,connect} from './graph.mjs';
import {readImage,processImage,imageURI} from './image-lab.mjs';
import {editKeys} from './timeline.mjs';
import {flowMap,cropAlpha} from './fields.mjs';
import {settingsUI} from './settings.mjs';
import {primitives,lod} from './mesh-tools.mjs';
import {createVolume,projectVolume} from './volume.mjs';
import * as T from 'three';
import {encode as encodePng} from 'fast-png';
import {finishPixels,materialMaps} from './maps.mjs';
import unityImporter from './integration/EmberSheetImporter.cs';
import unrealImporter from './integration/import_sheet.py';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {splitMesh,bake,pose,loadMesh,random} from './geometry.mjs';
import {generators,blends} from './patterns.mjs';
import {operations,compositeOps,controls as nodeControls,recipe,recipes,renderTexture,encodeImage} from './texture.mjs';
import {download,meshFile,zip,jsonBytes} from './exports.mjs';
import {defaults,readState,ranges} from './state.mjs';

const $=id=>document.getElementById(id),tell=text=>{$('status').textContent=text;};
let s=defaults(),mode='texture',time=0,playing=false,parts=[],activeShape=null,dirty=true,busy=false;
let reference=null,comparing=false,sheetView=false,playDirection=1;
let snapshots=[],saveTimer,nativeBase=null;
let nativeHandle=null;
let chromeUI,projectName='Untitled',assets=templateAssets('slash'),active=0;
s=assets[0].state;
const past=[],future=[];
function projectData(){if(assets[active])assets[active].state=s;return {name:projectName,type:'ember-workspace',version:1,active,assets,snapshots,...(nativeBase?{nativeBase}:{})};}
function readProject(data,allowSnapshots=true){
  if(data.format==='maxvfx-project'){if(data.version===7&&Array.isArray(data.assets)&&!data.assets.length)return {name:data.name,assets:[],active:0,nativeBase:data};return {...importNative(data),name:data.name};}
  if(data.type!=='ember-workspace')return {active:0,assets:[{name:'연구 1',state:readState(data)}]};
  if(data.version!==1||!Array.isArray(data.assets)||data.assets.length>32||!Number.isInteger(data.active)||(data.assets.length?!data.assets[data.active]:data.active!==0))throw Error('프로젝트 자산 목록이 잘못되었습니다.');
  let saved=[];
  if(allowSnapshots&&Array.isArray(data.snapshots))saved=data.snapshots.slice(-8).map(item=>({name:String(item.name||'스냅샷').slice(0,80),data:readProject({...item.data,type:'ember-workspace',version:1},false)}));
  return {name:data.name,nativeBase:data.nativeBase?.format==='maxvfx-project'?data.nativeBase:null,active:data.active,assets:data.assets.map(a=>({name:String(a.name||'자산').slice(0,50),...assetMeta(a),state:readState(a.state)})),snapshots:saved};
}
function assetList(){
  const previousOperand=$('operand').value;
  options($('operand'),assets.flatMap((a,i)=>i===active?[]:[[i,a.name]]));
  if(previousOperand&&Number(previousOperand)!==active&&assets[Number(previousOperand)])$('operand').value=previousOperand;
  $('combineMesh').disabled=assets.length<2;
  const filtered=assets.map((a,i)=>[i,a]).filter(([,a])=>matchAsset(a,$('assetQuery').value,$('favoritesOnly').checked));
  options($('assetList'),filtered.map(([i,a])=>[i,(a.favorite?'★ ':'')+(a.folder?a.folder+' / ':'')+a.name]));
  $('assetList').value=active;const a=assets[active]||{name:''};$('assetName').value=a.name;$('assetFolder').value=a.folder||'';$('assetTags').value=a.tags||'';$('favorite').checked=!!a.favorite;
  $('assetList').querySelector('option[value="'+active+'"]')?.setAttribute('title',assets[active].name);
  for(const id of ['deleteAsset','cloneAsset','assetExport','favorite'])$(id).disabled=!assets.length;options($('snaps'),snapshots.map((v,i)=>[i,v.name]));$('snaps').selectedIndex=snapshots.length-1;$('restoreSnap').disabled=!snapshots.length;chromeUI?.library();
}
function historyButton(){$('undoEdit').disabled=!past.length;$('redoEdit').disabled=!future.length;}
function record(){
  const json=JSON.stringify(projectData());
  if(json.length>12e6){past.length=future.length=0;historyButton();return;}
  if(past.at(-1)!==json)past.push(json);
  let bytes=0;for(let i=past.length-1;i>=0;i--){bytes+=past[i].length;if(bytes>24e6||past.length-i>32){past.splice(0,i+1);break;}}
  future.length=0;historyButton();
}
function applyProject(data){const next=readProject(data);nativeHandle=null;projectName=String(next.name||next.nativeBase?.name||'Untitled').slice(0,120);nativeBase=next.nativeBase||null;assets=next.assets;snapshots=next.snapshots||[];active=next.active;s=assets[active]?.state||defaults();chromeUI?.reset();sync();openAssetView();assetList();return next.report;}
function historyMove(from,to){
  if(!from.length)return;
  const current=JSON.stringify(projectData());
  while(from.at(-1)===current)from.pop();
  if(from.length){to.push(current);applyProject(JSON.parse(from.pop()));queueDraft();}historyButton();
}
const labels={volume:'볼륨 시뮬레이션',texture:'텍스처 그래프',mesh:'메시 제작',fracture:'파괴 시뮬레이션',surface:'재질 미리보기',particle:'파티클 미리보기'};
const ops=['링','플레어','노이즈','슬래시','광선','나선','흐름 난류','더하기','곱하기','빼기','디졸브',...Object.values(generators),...Object.values(blends),...Object.values(multiOps).map(spec=>spec.label),...Object.values(filters)];
const options=(el,entries)=>el.replaceChildren(...entries.map(([v,name])=>new Option(name,v)));
const fileFormats={volume:['png','sheet','six','motion'],texture:['png','normal','sourcePng','png16','flow','pbr','sheet','unity','unreal','tga','dds','exr'],mesh:['obj','glb','fbx','lod'],fracture:['glb','fbx','vat','obj'],surface:['png','sheet'],particle:['png','sheet','unity','unreal','settings']};
const formatNames={normal:'노멀맵 PNG',sourcePng:'입력 이미지 · RGBA 재패킹 PNG',png16:'PNG · 16비트 RGBA',lod:'LOD 0–2 · GLB ZIP',flow:'플로맵 PNG',six:'6방향 조명맵 ZIP',motion:'모션 벡터 시트 ZIP',pbr:'PBR 맵 세트 (ZIP)',unity:'Unity 파티클 프리팹 패키지 (ZIP)',unreal:'Unreal SubUV 재질 패키지 (ZIP)',sheet:'플립북 PNG + JSON (ZIP)',vat:'정점 애니메이션 VAT (ZIP)',settings:'방출기 설정 JSON'};
let renderer,controls;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.01,100);
camera.position.set(3.3,2.3,4.8);scene.background=new T.Color('#101b18');
try{
  renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,alpha:true,preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));controls=new OrbitControls(camera,$('scene'));controls.enableDamping=true;
}catch(err){tell('WebGL 초기화 실패 · '+err.message);}
scene.add(new T.HemisphereLight(0xe7ffef,0x485f60,2.6));
const light=new T.DirectionalLight(0xffffff,2.5);light.position.set(3,5,2);scene.add(light);
const grid=new T.GridHelper(8,28,0x49685a,0x293d35);grid.position.y=-1.36;scene.add(grid);
const solid=new T.MeshStandardMaterial({color:0x88d9ad,roughness:.43,metalness:.18,side:T.DoubleSide});
const checkData=new Uint8Array(8*8*4);for(let y=0;y<8;y++)for(let x=0;x<8;x++){const v=(x+y)%2?215:50;checkData.set([v,v,v,255],(y*8+x)*4);}
const checkerMap=new T.DataTexture(checkData,8,8);checkerMap.wrapS=checkerMap.wrapT=T.RepeatWrapping;checkerMap.needsUpdate=true;
const checkerMat=new T.MeshStandardMaterial({map:checkerMap,side:T.DoubleSide});
const meshGroup=new T.Group();scene.add(meshGroup);
const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
const emitterGeometry=new T.BufferGeometry(),particleMaterial=new T.PointsMaterial({map:texture,size:.24,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
const emitter=new T.Points(emitterGeometry,particleMaterial);emitter.frustumCulled=false;scene.add(emitter);
let velocities=[],sprite=null,loadId=0;
const sourceCache=new WeakMap();
async function prepareImage(state){
  const uris=[...new Set(state.nodes.filter(n=>n.op==='image'&&n.imageUri).map(n=>n.imageUri))];
  if(uris.length){
    const pixels=new Map();for(const uri of uris)pixels.set(uri,state.graphPixels?.get(uri)??await readImage(uri));
    Object.defineProperty(state,'graphPixels',{value:pixels,configurable:true,enumerable:false});dirty=true;
  }
  if(!state.inputImage)return;
  const uri=state.inputImage,old=sourceCache.get(state);
  const loading=old?.uri===uri?old.loading:readImage(uri);sourceCache.set(state,{uri,loading});
  const image=await loading;if(state.inputImage!==uri)return;
  const result=processImage(image,{...state.advanced.source,keyColor:state.keyColor});
  Object.defineProperty(state,'imagePixels',{value:result,configurable:true,enumerable:false});dirty=true;
}
$('keyColor').onchange=()=>{s.keyColor=$('keyColor').value;prepareImage(s).catch(e=>tell(e.message));};
$('sourceImage').onchange=async e=>{
  const state=s,file=e.target.files[0];e.target.value='';if(!file)return;
  try{const uri=await imageURI(file);
    await readImage(uri);state.inputImage=uri;await prepareImage(state);
    if(!state.nodes.some(n=>n.op==='image')&&state.nodes.length<32)state.nodes.push({op:'image',value:1,a:0,b:0,keys:[]});
    if(s===state){nodeRows();statusStats();queueDraft();}tell(file.name+' 이미지를 그래프에 연결했습니다.');
  }catch(err){tell(err.message);}
};
function loadSprite(src){
  const id=++loadId;sprite=null;
  if(!src){dirty=true;return;}
  const img=new Image();img.onload=()=>{if(id===loadId){sprite=img;dirty=true;}};img.onerror=()=>{if(id===loadId)tell('스프라이트를 읽을 수 없습니다.');};img.src=src;
}
function setEmitter(){
  const rand=random(s.seed);
  const cfg=s.advanced.emit;
  velocities=Array.from({length:s.count},()=>{
    const a=rand()*2*Math.PI,z=rand()*2-1,r=Math.sqrt(1-z*z);let v;
    if(cfg.shape==='sphere')v=[r*Math.cos(a),z,r*Math.sin(a)];
    else if(cfg.shape==='ring')v=[Math.cos(a),.12,Math.sin(a)];
    else if(cfg.shape==='box')v=[rand()*2-1,rand()*2-1,rand()*2-1];
    else v=[rand()-.5,rand()*.7+.5,rand()-.5];
    return [...v,rand()];
  });
  emitterGeometry.dispose();emitterGeometry.setAttribute('position',new T.BufferAttribute(new Float32Array(s.count*3),3));
  emitterGeometry.setAttribute('color',new T.BufferAttribute(new Float32Array(s.count*4).fill(1),4));particleMaterial.vertexColors=true;
  particleMaterial.size=s.dot;particleMaterial.blending=s.material==='add'?T.AdditiveBlending:T.NormalBlending;
  particleMaterial.alphaTest=s.material==='dissolve'?.32:.005;particleMaterial.needsUpdate=true;
}
function refreshParticles(t){
  const p=emitterGeometry.attributes.position;
  velocities.forEach(([x,y,z,start],i)=>{
    const cfg=s.advanced.emit,age=cfg.burst==='burst'?t:(t+start)%1,spin=s.material==='flow'?age*5:0;
    emitterGeometry.attributes.color.setW(i,cfg.fade?Math.min(1,age*12,(1-age)*5):1);
    p.setXYZ(i,(x*Math.cos(spin)-z*Math.sin(spin))*age*s.spread*2*cfg.speed+cfg.wind*age*age,-1+age*y*4*cfg.speed-cfg.gravity*age*age,(z*Math.cos(spin)+x*Math.sin(spin))*age*s.spread*2*cfg.speed);
  });p.needsUpdate=true;emitterGeometry.attributes.color.needsUpdate=true;
}
function replaceMesh(breakIt=false){
  let source;
  try{source=assetGeometry(s);}
  catch(e){
    parts.forEach(p=>p.geometry.dispose());parts=[];meshGroup.clear();activeShape=null;dirty=true;tell(e.message);
    if(breakIt)throw e;return;
  }
  let next;
  try{next=breakIt?splitMesh(source,s.pieces,s.seed):[{geometry:source,center:new T.Vector3()}];}
  catch(err){source.dispose();throw err;}
  if(breakIt)source.dispose();
  parts.forEach(p=>p.geometry.dispose());meshGroup.clear();
  solid.vertexColors=next.some(p=>p.geometry.hasAttribute('color'));solid.transparent=solid.vertexColors;solid.needsUpdate=true;
  parts=next;if(breakIt)bake(parts,s.seconds,s.seed,s.advanced.physics);activeShape=breakIt?'fracture':'mesh';
  parts.forEach((p,i)=>{
    p.animated=breakIt;p.geometry.computeBoundingBox();
    const mesh=new T.Mesh(p.geometry,solid);mesh.name='Part'+i;mesh.position.copy(p.center);meshGroup.add(mesh);
  });
  if(breakIt&&controls){
    const bounds=new T.Box3(),box=new T.Box3(),matrix=new T.Matrix4(),identity=new T.Vector3(1,1,1);
    for(const p of parts)for(let k=0;k<p.frames.length;k+=6){
      const f=p.frames[k];matrix.compose(f.pos,f.q,identity);bounds.union(box.copy(p.geometry.boundingBox).applyMatrix4(matrix));
    }
    const center=bounds.getCenter(new T.Vector3()),radius=bounds.getSize(new T.Vector3()).length()/2;
    const direction=camera.position.clone().sub(controls.target).normalize();
    controls.target.copy(center);camera.position.copy(center).addScaledVector(direction,Math.max(3,radius/Math.sin(T.MathUtils.degToRad(camera.fov/2))));controls.update();
  }
  dirty=true;
}
function statusStats(){
  const tris=parts.reduce((a,p)=>a+(p.geometry.index?.count??p.geometry.attributes.position.count)/3,0);
  $('budgetResult').textContent=Math.round(tris).toLocaleString()+' / '+s.budget.toLocaleString()+' 삼각형 · '+(tris<=s.budget?'예산 이내':'예산 초과');
  $('stats').textContent=mode==='volume'?s.advanced.volume.grid+'³ 복셀':mode==='texture'?s.nodes.length+' 노드 · '+s.size+' px':mode==='particle'?s.count+' 입자':Math.round(tris).toLocaleString()+' 삼각형 · '+parts.length+' 조각';
}
function textureAt(size,t){
  const pixels=renderTexture(s,size,t),c=document.createElement('canvas');c.width=c.height=size;
  c.getContext('2d').putImageData(new ImageData(pixels,size,size),0,0);return c;
}
let volumeCache=null,volumeKey='',painting=false,brushPoint=null;
function volumeAt(t,extra=false,resolution){
  const cfg=s.advanced.volume,{angle,light,shading,...simulation}=cfg,key=JSON.stringify([simulation,s.seed]);
  if(key!==volumeKey){volumeCache=createVolume(simulation,s.seed);volumeKey=key;}
  return projectVolume(volumeCache.at(t),angle,colorAt(s,t),extra,light,resolution,shading);
}
function raster(data,w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').putImageData(new ImageData(data,w,h),0,0);return c;
}
const workerURL=URL.createObjectURL(new Blob([PREVIEW_WORKER_SOURCE],{type:'text/javascript'}));
const previewWorker=new Worker(workerURL);URL.revokeObjectURL(workerURL);
let pendingPreview=null,runningPreview=null,previewSerial=0,elapsedPreview=60,previousPixels=512*512;
function previewDimensions(){
  const box=$('viewport').getBoundingClientRect(),ratio=mode==='texture'?(s.outputHeight||s.size)/s.size:1,dpr=Math.min(2,devicePixelRatio||1);
  const scale=Math.max(1,Number($('viewport').style.getPropertyValue('--viewScale'))||1);
  const visible=Math.max(256,Math.min(box.width*dpr,box.height*dpr/ratio))*Math.max(1,ratio)*scale;
  let edge=$('quality').value==='high'?2048:$('quality').value==='fast'?1024:Math.min(4096,Math.max(512,Math.ceil(visible/64)*64));
  if(playing&&$('quality').value==='auto')edge=Math.max(128,Math.min(edge,Math.round(Math.sqrt(previousPixels*65/Math.max(1,elapsedPreview))/32)*32));
  const w=Math.max(1,Math.round(edge/Math.max(1,ratio)));return [w,Math.max(1,Math.round(w*ratio))];
}
function dispatchPreview(){if(runningPreview||!pendingPreview)return;runningPreview=pendingPreview;pendingPreview=null;previewWorker.postMessage(runningPreview);}
previewWorker.onmessage=({data})=>{
  const task=runningPreview;runningPreview=null;
  if(task&&task.mode===mode&&task.asset===active&&(!pendingPreview||playing)&&!data.error){
    const {width,height,pixels}=data;elapsedPreview=data.elapsed;previousPixels=width*height;
    const channel=task.paint||mode==='volume'?'RGBA':$('channel').value;
    if(channel!=='RGBA')for(let i=0;i<pixels.length;i+=4){if(channel!=='RGB'){const v=pixels[i+'RGBA'.indexOf(channel)];pixels[i]=pixels[i+1]=pixels[i+2]=v;}pixels[i+3]=255;}
    const c=$('tex'),img=raster(pixels,width,height),tiles=mode==='texture'&&!task.sheet&&!task.paint?Number($('tiles').value):1;
    c.width=width*tiles;c.height=height*tiles;const dest=c.getContext('2d');
    for(let y=0;y<tiles;y++)for(let x=0;x<tiles;x++)dest.drawImage(img,x*width,y*height);
    if(comparing&&reference&&mode==='texture')dest.drawImage(reference,0,0,reference.width/2,reference.height,0,0,c.width/2,c.height);
    $('previewSize').textContent=width+' × '+height;
    if(mode==='texture'){
      const edges=seams(pixels,width,height);
      $('edgeStatus').textContent=edges.length?'⚠ 이음새 '+edges.join(' · '):'✓ 타일 OK';
      $('edgeStatus').title='3×3 반복으로 경계 확인';
    }
  }
  if(data.error)tell('미리보기 · '+data.error);dispatchPreview();
};
previewWorker.onerror=e=>{runningPreview=null;pendingPreview=null;tell('미리보기 · '+e.message);};
function drawTexture(t){
  if(mode==='volume'||mode==='texture'){
    const [w,h]=previewDimensions();pendingPreview={id:++previewSerial,asset:active,mode,w,h,mip:Number($('inspectMip').value),compression:$('inspectCodec').value,time:playing&&$('frameStep').checked?Math.round(t*(s.frames-1))/(s.frames-1):t,paint:painting,sheet:sheetView,state:{...s,imported:null,meshNetwork:null,inputImage:null,sprite:null,graphPixels:s.graphPixels,imagePixels:s.imagePixels}};dispatchPreview();return;
  }
  const side=Math.min(1024,Math.max(256,s.size)),image=sprite||textureAt(side,t);
  canvas.width=canvas.height=side;ctx.drawImage(image,0,0,side,side);texture.needsUpdate=true;
}
$('quality').onchange=()=>{dirty=true;};
new ResizeObserver(()=>{dirty=true;}).observe($('viewport'));
function draw3d(t){
  if(!renderer)throw Error('3D 미리보기에는 WebGL 2가 필요합니다.');
  for(const m of meshGroup.children)m.material=mode==='mesh'&&s.advanced.uv.checker?checkerMat:solid;
  meshGroup.visible=['mesh','fracture','surface'].includes(mode);emitter.visible=mode==='particle';
  if(mode==='surface'){solid.map=texture;solid.transparent=true;solid.blending=s.material==='add'?T.AdditiveBlending:T.NormalBlending;solid.alphaTest=s.material==='dissolve'?t:0;texture.wrapS=T.RepeatWrapping;texture.offset.x=s.material==='flow'?t:0;}else if(solid.map){solid.map=null;solid.transparent=false;solid.alphaTest=0;solid.blending=T.NormalBlending;texture.offset.x=0;solid.needsUpdate=true;}if(mode==='particle')refreshParticles(t);
  if(mode==='fracture')parts.forEach((p,i)=>{if(p.animated){const f=pose(p,t*s.seconds);meshGroup.children[i].position.copy(f.pos);meshGroup.children[i].quaternion.copy(f.q);}});
  const box=$('viewport').getBoundingClientRect();
  if(renderer.domElement.width!==Math.floor(box.width*renderer.getPixelRatio())||renderer.domElement.height!==Math.floor(box.height*renderer.getPixelRatio()))renderer.setSize(box.width,box.height,false);camera.aspect=box.width/box.height;camera.updateProjectionMatrix();controls.update();renderer.render(scene,camera);
}
function update(now){
  if(!busy){
    if(playing){
      time+=Math.min(.1,(now-last)/1000)*playDirection/s.seconds;
      if(time>=1||time<0){
        const loop=$('loop').value;
        if(loop==='once'){time=1;setPlay(false);}
        else if(loop==='ping'){time=Math.max(0,Math.min(1,time));playDirection*=-1;}
        else time=(time+1)%1;
      }
      $('time').value=time;dirty=true;
    }
    if(dirty&&(['volume','texture','surface','particle'].includes(mode))&&(!playing||now-lastTexture>=75)){drawTexture(time);lastTexture=now;dirty=false;}
    if(!['volume','texture'].includes(mode)&&renderer)draw3d(time);
    $('clock').textContent=(time*s.seconds).toFixed(2)+' s';chromeUI?.syncFrame(time);
  }
  last=now;requestAnimationFrame(update);
}
function setPlay(v){playing=v;dirty=true;if(v&&sheetView){sheetView=false;$('showSheet').textContent='시트 보기';dirty=true;}if(v&&time===1&&$('loop').value==='once')time=0;$('play').textContent=v?'Ⅱ':'▶';}
function switchMode(next){
  mode=next;setPlay(false);time=0;$('time').value=0;dirty=true;
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
  $('title').textContent=labels[mode];$('tex').hidden=!['texture','volume'].includes(mode);$('scene').hidden=!$('tex').hidden;$('volumePanel').hidden=mode!=='volume';
  $('splinePanel').hidden=!['mesh','fracture'].includes(mode)||!['lathe','spline','loft'].includes(s.form);
  $('dock').hidden=!['mesh','texture','fracture'].includes(mode);$('trackDock').hidden=mode!=='texture';
  $('graph').hidden=mode!=='texture';$('shape').hidden=!['mesh','fracture'].includes(mode);$('breakPanel').hidden=mode!=='fracture';$('particlePanel').hidden=!['surface','particle'].includes(mode);
  options($('format'),fileFormats[mode].map(id=>[id,formatNames[id]||id.toUpperCase()]));
  for(const id of ['outputHeight','sdf','aa','padding','metallic'])$(id).parentElement.hidden=mode!=='texture';
  if((['mesh','surface'].includes(mode)&&activeShape!=='mesh')||(mode==='fracture'&&!parts.length))replaceMesh();
  solid.needsUpdate=true;if(['surface','particle'].includes(mode))setPlay(true);
  dockControls();statusStats();chromeUI?.refresh();
}
function element(type,props={}){return Object.assign(document.createElement(type),props);}
function nodeRows(){
  if(mode==='texture'){
    const sink=s.nodes.at(-1).op!=='output',visible=sink?[...s.nodes,{op:'output',a:s.nodes.length-1,b:0,value:1,keys:[]}]:s.nodes;
    drawGraph($('nodeGraph'),visible,op=>ops[operations.indexOf(op)],(from,to,port)=>{
      try{
        const nodes=structuredClone(visible);if(nodes.length>32)throw Error('최대 32개 노드입니다.');
        connect(nodes,from,to,port);record();s.nodes=nodes;nodeRows();dirty=true;queueDraft();
      }catch(e){tell(e.message);}
    },(i,xy)=>{if(!s.nodes[i]&&s.nodes.length>=32)return;record();if(!s.nodes[i])s.nodes.push(visible[i]);s.nodes[i].xy=xy;nodeRows();queueDraft();},i=>$('nodes').children[i]?.querySelector('select')?.focus());
  }
  $('nodes').replaceChildren(...s.nodes.map((node,i)=>{
    const row=element('div',{className:'node'}),head=element('div',{className:'line'}),op=element('select');
    options(op,operations.map((x,k)=>[x,ops[k]]).filter(([id])=>i||!compositeOps.has(id)));op.value=node.op;
    op.onchange=()=>{record();node.op=op.value;delete node.materialParams;
      if(procedural(node.op)){const p=node.materialParams=settingsFor(node.op);node.value=p[primaryKey(node.op)];}
      delete node.mapSettings;delete node.inputs;delete node.multiSettings;delete node.effectTracks;if(Object.hasOwn(multiOps,node.op))node.inputs={[multiOps[node.op].ports[0]]:Math.max(0,i-1)};if(Object.hasOwn(mapFilters,node.op))node.value=mapFilters[node.op].value;nodeRows();dirty=true;queueDraft();};
    head.append(element('strong',{textContent:String(i+1)}),op);row.append(head);
    const param=element('select',{title:'키프레임 매개변수'});
    const fields=procedural(node.op)?['value','opacity']:Object.hasOwn(coordinateFilters,node.op)?['value','angle','offsetX','offsetY']:Object.hasOwn(filters,node.op)?(node.op==='motionBlur'||node.op==='rgbSplit'?['value','angle']:['value']):compositeOps.has(node.op)?['value','opacity','gain','bias']:Object.keys(nodeControls).filter(k=>{
      if(['radius','width','softInner','softOuter'].includes(k))return node.op==='bandRing';
      return node.op==='advection'||!['octaves','flow','warp'].includes(k);
    });
    options(param,fields.map(k=>[k,nodeControls[k][0]]));param.value=fields.includes(selectedFields.get(node))?selectedFields.get(node):'value';
    const field=param.value,[,min,max,fallback]=nodeControls[field];
    const track=field==='value'?node:((node.tracks??={})[field]??={value:fallback,keys:[]});
    const number=element('input',{type:'number',min,max,step:.05,value:track.value,title:'매개변수 값'});
    number.onchange=()=>{track.value=Math.min(max,Math.max(min,Number(number.value)||0));number.value=track.value;dirty=true;};
    param.onchange=()=>{selectedFields.set(node,param.value);nodeRows();};if(node.op!=='equalize'&&!Object.hasOwn(multiOps,node.op))row.append(param,number);
    if(node.op==='image'){
      const label=element('label',{textContent:'노드 입력 이미지'}),file=element('input',{type:'file',accept:'image/png,image/jpeg,image/webp,.tga'});label.append(file);row.append(label);
      file.onchange=async()=>{const selected=file.files[0],state=s;if(!selected)return;
        try{const uri=await imageURI(selected);await readImage(uri);record();node.imageUri=uri;await prepareImage(state);queueDraft();dirty=true;}catch(e){tell(e.message);}};
    }
    if(procedural(node.op)){
      let dragging=false;
      const update=(key,value,live=false)=>{
        if(!dragging)record();dragging=live;
        const p=settingsFor(node.op,key?{...node.materialParams,[key]:value}:{});
        if(key==='evenCounts'){node.value=p.countX=2*Math.ceil(node.value/2);p.countY=2*Math.ceil(p.countY/2);}
        if(!key||key===primaryKey(node.op))node.value=p[primaryKey(node.op)];
        if(!key||key==='out_colorB'){node.tint=p.out_colorB;if(!i){s.color=p.out_colorB;$('color').value=s.color;}}
        if(!i&&(key==='seed'||!key)){s.seed=key?p.seed:1;delete p.seed;$('seed').value=s.seed;}
        node.materialParams=p;dirty=true;
        if(!live){const scroll=$('paramScroll'),top=scroll.scrollTop;nodeRows();scroll.scrollTop=top;queueDraft();}
      };
      row.classList.add('generatorNode');
      row.prepend(moduleControls(node,i,s.seed,update,(id,value)=>chromeUI.moduleKey(id,value)));
    }
    if(Object.hasOwn(mapFilters,node.op))mapControls(row,node,settings=>{record();node.mapSettings=settings;dirty=true;queueDraft();});
    if(Object.hasOwn(multiOps,node.op)){
      for(const port of multiOps[node.op].ports){
        const label=element('label',{textContent:port.toUpperCase()+' 입력'}),input=element('select');input.dataset.texturePort=port;
        options(input,[['','연결 없음'],...s.nodes.slice(0,i).map((n,j)=>[j,(j+1)+' '+ops[operations.indexOf(n.op)]])]);
        input.value=node.inputs?.[port]??'';
        input.onchange=()=>{record();node.inputs??={};if(input.value==='')delete node.inputs[port];else node.inputs[port]=Number(input.value);nodeRows();dirty=true;queueDraft();};
        label.append(input);row.append(label);
      }
      multiControls(row,node,settings=>{record();node.multiSettings=multiSettings(node.op,settings);nodeRows();dirty=true;queueDraft();});
    }else if(compositeOps.has(node.op)){
      const links=element('div',{className:'line'});
      for(const key of (Object.hasOwn(filters,node.op)?['a']:['a','b'])){
        const sel=element('select');options(sel,s.nodes.slice(0,i).map((n,j)=>[j,(j+1)+' '+ops[operations.indexOf(n.op)]]));sel.value=node[key];
        sel.onchange=()=>{node[key]=Number(sel.value);if(Object.hasOwn(filters,node.op))node.b=node.a;nodeRows();dirty=true;};links.append(key.toUpperCase(),sel);
      }
      row.append(links);
    }
    const key=element('button',{textContent:'키 추가 ('+track.keys.length+')',title:'현재 시간에 입력한 값을 기록합니다'});
    key.onclick=()=>{const t=Number(time.toFixed(3));if(track.keys.length>=128&&!track.keys.some(k=>k[0]===t))return tell('트랙당 최대 128개 키입니다.');track.keys=track.keys.filter(k=>k[0]!==t);track.keys.push([t,track.value]);track.keys.sort((a,b)=>a[0]-b[0]);nodeRows();dirty=true;};
    if(node.op!=='equalize'&&!Object.hasOwn(multiOps,node.op))row.append(key);if(track.keys.length)row.append(editKeys(document,track,rebuild=>{if(rebuild)nodeRows();dirty=true;},t=>{time=t;$('time').value=t;setPlay(false);dirty=true;}));
    if(track.keys.length){const clear=element('button',{textContent:'키 지우기',title:track.keys.map(k=>k.join(' → ')).join(', ')});clear.onclick=()=>{track.keys=[];nodeRows();dirty=true;};row.append(clear);}
    if(s.nodes.length>1){const del=element('button',{textContent:'삭제'});del.onclick=()=>{if(!i&&compositeOps.has(s.nodes[1].op))return tell('다음 노드를 생성기로 바꾼 뒤 삭제하세요.');const fallback=i?Math.min(i-1,node.a):0;s.nodes.splice(i,1);for(const n of s.nodes){if(n.inputs)for(const [port,v] of Object.entries(n.inputs)){if(v===i)delete n.inputs[port];else if(v>i)n.inputs[port]=v-1;}for(const port of ['a','b'])n[port]=n[port]===i?fallback:n[port]>i?n[port]-1:n[port];}nodeRows();dirty=true;statusStats();queueDraft();};row.append(del);}
    return row;
  }));if(mode==='texture')timeline();
}
const modifierNames={twist:'비틀기',taper:'테이퍼',bend:'굽힘',height:'높이',wave:'파형',noise:'표면 노이즈',shell:'법선 팽창',rotate:'회전',offset:'높이 이동',cut:'구 빼기',union:'구 합치기',intersect:'구 교집합'};
function timeline(){
  trackEditor($('trackDock'),s,nodeControls,op=>ops[operations.indexOf(op)],()=>time,t=>{setPlay(false);time=t;$('time').value=t;dirty=true;},record,()=>{dirty=true;queueDraft();});
}
let networkSelection='';
function changeNetwork(edit){
  const graph=structuredClone(s.meshNetwork.graph),previousSelection=networkSelection;
  try{
    edit(graph);
    const next={...s,meshNetwork:{...s.meshNetwork,graph}};
    bakeNetwork(next);
    record();Object.assign(s,{meshNetwork:next.meshNetwork,imported:next.imported,form:next.form});replaceMesh();meshDock();queueDraft();statusStats();
  }catch(e){networkSelection=previousSelection;tell(e.message);meshDock();}
}
function meshDock(){
  $('networkFields').hidden=!s.meshNetwork;
  if(s.meshNetwork){
    networkEditor($('nodeGraph'),$('networkFields'),s,networkSelection,v=>{networkSelection=v;meshDock();},changeNetwork,(id,xy)=>{record();const n=s.meshNetwork.graph.nodes.find(n=>n.id===id);[n.x,n.y]=xy;queueDraft();meshDock();});return;
  }
  const count=s.modifiers.length,nodes=[{op:'src',xy:s.meshLayout[0]},...s.modifiers.map((m,i)=>({op:m.type,a:m.from??i,xy:s.meshLayout[i+1]})),{op:'out',a:s.meshOutput??count,xy:s.meshLayout.out}];
  drawGraph($('nodeGraph'),nodes,key=>key==='src'?($('form').selectedOptions[0]?.text||'메시'):key==='out'?'최종 메시':modifierNames[key],(from,to)=>{
    if(from>=to||to===0)return tell('앞쪽 생성·변형 노드의 출력을 선택하세요.');
    record();if(to===count+1)s.meshOutput=from;else s.modifiers[to-1].from=from;
    replaceMesh();meshDock();queueDraft();statusStats();
  },(i,xy)=>{record();s.meshLayout[i===count+1?'out':i]=xy;meshDock();queueDraft();},i=>{const el=i===0?$('form'):$('modifiers').children[i-1]?.querySelector('select');el?.focus();},n=>n.op==='src'?[]:['a']);
}
function dockControls(){
  if(mode==='texture'){
    options($('nodeKind'),operations.map((op,i)=>[op,ops[i]]));nodeRows();timeline();
  }else if(['mesh','fracture'].includes(mode)){options($('nodeKind'),s.meshNetwork?Object.entries(meshOps).filter(([id])=>id!=='m.output').map(([id,spec])=>[id,spec.label]):Object.entries(modifierNames));meshDock();}
}
$('startNetwork').onclick=()=>{
  if(s.meshNetwork)return;
  const store={},key=addMesh(store,s);record();
  s.meshNetwork={meshes:store.meshes,graph:{nodes:[{id:'base',op:'m.gen',gen:'mesh.imported',params:{mesh:key},x:20,y:20},{id:'out',op:'m.output',params:{},x:260,y:20}],links:[{id:'initial',from:'base',to:'out',input:'in'}]}};
  const neutral=defaults().advanced;s.advanced.dimensions=neutral.dimensions;s.advanced.uv=neutral.uv;s.modifiers=[];s.meshOutput=null;s.meshLayout={};
  bakeNetwork(s);sync();queueDraft();
};
$('insertNode').onclick=()=>{
  const op=$('nodeKind').value;
  if(mode!=='texture'){
    if(s.meshNetwork){
      changeNetwork(graph=>{networkSelection=insertMeshNode(graph,op,networkSelection);});return;
    }
    if(s.modifiers.length>=12)return tell('최대 12개 변형 노드입니다.');
    record();s.modifiers.push({type:op,amount:.8,from:s.meshOutput??s.modifiers.length});s.meshOutput=null;modifierRows();replaceMesh();meshDock();
  }else{
    if(s.nodes.length>=32)return tell('최대 32개 노드입니다.');
    record();const terminal=s.nodes.at(-1).op==='output'&&op!=='output'?s.nodes.pop():null,input=terminal?terminal.a:s.nodes.length-1;
    s.nodes.push({op,value:mapFilters[op]?.value??(op==='threshold'?.5:Object.hasOwn(filters,op)?2:1),a:Math.max(0,input),b:0,keys:[],...(Object.hasOwn(multiOps,op)?{inputs:{[multiOps[op].ports[0]]:Math.max(0,input)}}:{})});
    if(terminal){terminal.a=s.nodes.length-1;terminal.b=terminal.a;s.nodes.push(terminal);}nodeRows();timeline();
  }
  dirty=true;queueDraft();statusStats();
};
function pointRows(){
  drawProfile();
  $('points').replaceChildren(...s.points.map((p,i)=>{
    const row=element('div',{className:'points'});p.forEach((v,j)=>{
      const input=element('input',{type:'number',step:.1,min:-16,max:16,value:v,title:'XYZ'[j]});
      input.onchange=()=>{p[j]=Math.min(16,Math.max(-16,Number(input.value)||0));input.value=p[j];drawProfile();replaceMesh();statusStats();};row.append(input);
    });
    const type=element('select',{title:'제어점 방식'});options(type,[['auto','기존 곡선'],['c','모서리'],['s','부드럽게'],['b','연동 핸들'],['k','독립 핸들']].filter(([v])=>v!=='auto'||!s.handles));type.value=s.handles?.[i].type||'auto';
    type.onchange=()=>{s.handles??=s.points.map((_,k)=>knot(s.points,k,s.form==='lathe'?'c':'s'));s.handles[i]=knot(s.points,i,type.value);pointRows();replaceMesh();};row.append(type);
    const del=element('button',{textContent:'−',disabled:s.points.length<=2});del.onclick=()=>{s.points.splice(i,1);s.handles?.splice(i,1);pointRows();replaceMesh();statusStats();};row.append(del);
    if(s.handles&&['b','k'].includes(s.handles[i].type)){
      const details=element('details'),title=element('summary',{textContent:'핸들 좌표'});details.style.gridColumn='1/-1';details.append(title);
      for(const side of ['i','o'])for(let axis=0;axis<3;axis++){
        const label=element('label',{textContent:(side==='i'?'입력 ':'출력 ')+'XYZ'[axis]}),input=element('input',{type:'number',step:.01,min:-64,max:64,value:s.handles[i][side][axis]});
        input.onchange=()=>{const h=s.handles[i],v=[...h[side]];v[axis]=Math.max(-64,Math.min(64,Number(input.value)||0));moveHandle(h,side,v);pointRows();replaceMesh();queueDraft();};label.append(input);details.append(label);
      }
      row.append(details);
    }
    return row;
  }));
}
let profileScale=1,dragPoint=null;
const axes=()=>$('plane').value.split('').map(letter=>'XYZ'.indexOf(letter));
function drawProfile(keepScale=false){
  const canvas=$('profile'),d=canvas.getContext('2d'),w=canvas.width,h=canvas.height,[a,b]=axes();
  $('splineClosed').checked=s.closed;
  const project=p=>[w/2+p[a]*profileScale,h/2-p[b]*profileScale];
  if(!keepScale)profileScale=Math.min(w,h)*.36/Math.max(1,...s.points.flatMap(p=>[Math.abs(p[a]),Math.abs(p[b])]));
  d.clearRect(0,0,w,h);d.strokeStyle='#555';d.beginPath();d.moveTo(0,h/2);d.lineTo(w,h/2);d.moveTo(w/2,0);d.lineTo(w/2,h);d.stroke();
  const path=s.handles?splineCurve(s).getPoints(96).map(p=>p.toArray()):s.points;
  d.strokeStyle='#aaa';d.beginPath();path.forEach((p,i)=>i?d.lineTo(...project(p)):d.moveTo(...project(p)));d.stroke();
  for(const [i,p] of s.points.entries()){
    const [x,y]=project(p),handle=s.handles?.[i];
    if(handle&&['b','k'].includes(handle.type))for(const side of ['i','o']){
      const [u,v]=project(p.map((n,k)=>n+handle[side][k]));d.beginPath();d.moveTo(x,y);d.lineTo(u,v);d.stroke();d.fillStyle='#aaa';d.fillRect(u-3,v-3,6,6);
    }
    d.fillStyle='#fff';d.beginPath();d.arc(x,y,4,0,Math.PI*2);d.fill();
  }
}
$('enableHandles').onclick=()=>{record();s.handles=s.points.map((_,i)=>s.handles&&['b','k'].includes(s.handles[i].type)?s.handles[i]:knot(s.points,i));pointRows();replaceMesh();queueDraft();};
$('plane').onchange=()=>drawProfile();
$('splineClosed').onchange=()=>{s.closed=$('splineClosed').checked;s.handles??=s.points.map((_,i)=>knot(s.points,i,'s'));pointRows();replaceMesh();queueDraft();};
function profileUV(e){const c=$('profile'),r=c.getBoundingClientRect();return [((e.clientX-r.left)/r.width-.5)*c.width/profileScale,(.5-(e.clientY-r.top)/r.height)*c.height/profileScale];}
$('profile').onpointerdown=e=>{
  const [x,y]=profileUV(e),[a,b]=axes();let best=12/profileScale;dragPoint=null;
  s.points.forEach((p,i)=>{const h=s.handles?.[i];for(const side of [null,...(h&&['b','k'].includes(h.type)?['i','o']:[])]){
    const d=Math.hypot(p[a]+(side?h[side][a]:0)-x,p[b]+(side?h[side][b]:0)-y);if(d<best){best=d;dragPoint={i,side};}
  }});if(dragPoint){record();$('profile').setPointerCapture(e.pointerId);}
};
$('profile').onpointermove=e=>{
  if(!dragPoint)return;const {i,side}=dragPoint,p=s.points[i],[x,y]=profileUV(e),[a,b]=axes(),clamp=v=>Math.max(-16,Math.min(16,v));
  if(side){const v=[...s.handles[i][side]];v[a]=clamp(x-p[a]);v[b]=clamp(y-p[b]);moveHandle(s.handles[i],side,v);}
  else{p[a]=clamp(x);p[b]=clamp(y);}drawProfile(true);replaceMesh();
};
$('profile').onpointerup=$('profile').onpointercancel=()=>{if(dragPoint){dragPoint=null;pointRows();queueDraft();}};
$('meshRecipe').onchange=()=>{
  const presets={shock:['lathe',[[.01,-.12,0],[.85,-.13,0],[1.4,0,0],[.9,.1,0],[.01,.09,0]]],ribbon:['loft',[[-1,-.7,0],[-.5,.1,.4],[.45,.5,-.3],[1,.7,0]]],jet:['spline',[[0,-1,0],[.2,-.3,.1],[-.3,.45,.3],[0,1,.7]]]};
  const p=presets[$('meshRecipe').value];if(!p)return;s.meshNetwork=null;s.form=p[0];s.points=p[1];s.handles=null;s.closed=false;s.modifiers=[];s.meshOutput=null;s.meshLayout={};sync();
};
function modifierRows(){
  const refresh=()=>{replaceMesh();meshDock();statusStats();};
  $('modifiers').replaceChildren(...s.modifiers.map((m,i)=>{
    const row=element('div',{className:'line'}),sel=element('select');
    options(sel,[['twist','비틀기'],['taper','테이퍼'],['bend','굽힘'],['height','높이'],['wave','파형'],['noise','표면 노이즈'],['shell','법선 팽창'],['rotate','회전'],['offset','높이 이동'],['cut','구 빼기'],['union','구 합치기'],['intersect','구 교집합']]);sel.value=m.type;
    sel.onchange=()=>{m.type=sel.value;refresh();};
    const amount=element('input',{type:'number',min:-4,max:4,step:.1,value:m.amount});amount.style.width='68px';
    amount.onchange=()=>{m.amount=Math.min(4,Math.max(-4,Number(amount.value)||0));amount.value=m.amount;refresh();};
    const remove=element('button',{textContent:'삭제'});remove.onclick=()=>{const removed=i+1,prev=m.from??i;s.modifiers.splice(i,1);const fix=k=>k===removed?prev:k>removed?k-1:k;
      for(const other of s.modifiers)if(other.from!==undefined)other.from=fix(other.from);if(s.meshOutput!=null)s.meshOutput=fix(s.meshOutput);s.meshLayout={};modifierRows();refresh();};
    row.append(String(i+1),sel,amount,remove);return row;
  }));
}
$('addMod').onclick=()=>{if(s.modifiers.length>=12)return tell('최대 12개 변형 노드입니다.');s.modifiers.push({type:'twist',amount:.8,from:s.meshOutput??s.modifiers.length});s.meshOutput=null;modifierRows();meshDock();replaceMesh();statusStats();};
function sourceRows(){
  const list=s.advanced.volume.sources;
  $('addSource').disabled=list.length>=7;
  $('sources').replaceChildren(...list.map((e,i)=>{
    const panel=element('details',{open:true}),title=element('summary',{textContent:'방출기 '+(i+2)});panel.append(title);
    for(const [key,label,min,max] of [['x','X',0,1],['y','Y',0,1],['z','Z',0,1],['radius','반경',.01,.4],['amount','방출량',0,4],['start','시작',0,1],['end','종료',0,1]]){
      const row=element('label',{textContent:label}),input=element('input',{type:'number',step:.01,min,max,value:e[key]});
      input.onchange=()=>{const v=Math.min(max,Math.max(min,Number(input.value)||0));e[key]=key==='start'?Math.min(e.end,v):key==='end'?Math.max(e.start,v):v;input.value=e[key];dirty=true;};row.append(input);panel.append(row);
    }
    const mode=element('select');options(mode,[['continuous','연속'],['burst','버스트'],['orbit','이동']]);mode.value=e.mode;mode.onchange=()=>{e.mode=mode.value;dirty=true;};
    const del=element('button',{textContent:'방출기 삭제'});del.onclick=()=>{list.splice(i,1);sourceRows();dirty=true;};panel.append(mode,del);return panel;
  }));
}
$('addSource').onclick=()=>{const cfg=s.advanced.volume;if(cfg.sources.length>=7)return;cfg.sources.push({x:.25+cfg.sources.length*.07,y:cfg.sourceY,z:.5,radius:cfg.radius,amount:1,start:0,end:1,mode:'continuous'});sourceRows();dirty=true;};
function sync(){sourceRows();
  $('recipe').value=Object.keys(recipes).find(k=>JSON.stringify(recipe(k))===JSON.stringify(s.nodes))||'';syncSettings(s.advanced);$('keyColor').value=s.keyColor;prepareImage(s).catch(e=>tell(e.message));
  $('budget').value=s.budget;
  $('fps').value=Number((s.frames/s.seconds).toFixed(2));$('columns').value=s.columns??0;$('includeEnd').checked=!!s.includeEnd;
  for(const id of ['outputHeight','sdf','aa','padding','metallic'])$(id).value=s[id];
  for(const key of [...Object.keys(ranges),'color','size','form','material'])$(key).value=s[key];
  $('form').querySelector('[value=import]').disabled=!s.imported;nodeRows();pointRows();modifierRows();loadSprite(s.sprite);setEmitter();replaceMesh();switchMode(mode);
}
for(const [key,[min,max,int]] of Object.entries(ranges)){
  $(key).onchange=()=>{let value=Math.min(max,Math.max(min,Number($(key).value)||min));s[key]=int?Math.round(value):value;$(key).value=s[key];dirty=true;
    if(['radius','segments'].includes(key))replaceMesh(); else if(activeShape==='fracture'&&['pieces','seed','seconds'].includes(key))replaceMesh(true);
    if(key==='seed'&&procedural(s.nodes[0].op)){if(s.nodes[0].materialParams)delete s.nodes[0].materialParams.seed;nodeRows();}
    if(['count','dot','seed'].includes(key))setEmitter();$('fps').value=Number((s.frames/s.seconds).toFixed(2));statusStats();
  };
}
for(const key of ['color','size','material','form'])$(key).onchange=()=>{s[key]=key==='size'?Number($(key).value):$(key).value;dirty=true;if(key==='color'){for(const n of s.nodes){delete n.tint;if(procedural(n.op))n.materialParams={...n.materialParams,out_colorB:s.color};}nodeRows();}if(key==='form'){s.meshNetwork=null;replaceMesh();switchMode(mode);}if(key==='material')setEmitter();statusStats();};
options($('recipe'),[['','직접 편집'],...Object.keys(recipes).map(n=>[n,n])]);$('recipe').onchange=()=>{if(!$('recipe').value)return;s.nodes=recipe($('recipe').value);nodeRows();dirty=true;statusStats();};
$('vary').onclick=()=>{s.seed=Math.floor(Math.random()*999999);$('seed').value=s.seed;
  for(const n of s.nodes)if(!n.keys.length)n.value=Math.min(64,Math.max(.05,n.value*(.75+Math.random()*.5)));nodeRows();setEmitter();dirty=true;};
$('addNode').onclick=()=>{if(s.nodes.length>=32)return tell('최대 32개 노드입니다.');s.nodes.push({op:'add',value:.5,a:s.nodes.length-1,b:0,keys:[]});nodeRows();dirty=true;statusStats();};
$('dissolve').onclick=()=>{const i=s.nodes.length;if(i>30)return tell('디졸브에는 빈 노드 두 개가 필요합니다.');s.nodes.push({op:'noise',value:7,a:0,b:0,keys:[]},{op:'dissolve',value:0,a:i-1,b:i,keys:[[0,0],[1,1]]});nodeRows();dirty=true;statusStats();};
$('addPoint').onclick=()=>{if(s.points.length>=32)return;s.points.push(s.points.at(-1).map((v,i)=>i===1?Math.min(16,v+.3):v));if(s.handles)s.handles.push(knot(s.points,s.points.length-1));pointRows();replaceMesh();statusStats();};
$('wire').onchange=()=>{solid.wireframe=$('wire').checked;};
$('fracture').onclick=()=>{try{replaceMesh(true);time=0;setPlay(true);statusStats();tell(parts.length+'개 조각을 생성했습니다.');}catch(e){tell(e.message);}};
$('combineMesh').onclick=()=>{
  const operand=assets[Number($('operand').value)],x=Number($('operandOffset').value);
  if(!operand||operand===assets[active]||!Number.isFinite(x)||Math.abs(x)>20)return;
  let a,b,result;
  try{
    a=assetGeometry(s);b=assetGeometry(operand.state);b.translate(x,0,0);
    result=combineMeshes([a,b],$('combineOp').value);
    const imported=meshArrays(result);record();s.meshNetwork=null;s.imported=imported;s.form='import';s.modifiers=[];s.meshOutput=null;s.meshLayout={};
    const reset=defaults().advanced;s.advanced.dimensions=reset.dimensions;s.advanced.uv=reset.uv;
    sync();queueDraft();tell('두 자산의 결과 메시를 만들었습니다.');
  }catch(e){tell(e.message);}finally{a?.dispose();b?.dispose();result?.dispose();}
};
$('fitMesh').onclick=async()=>{
  const state=s,t=time,{grid,cutoff,depth}=s.advanced.fit,n=Math.round(grid);
  try{await prepareImage(state);const mesh=silhouette(renderTexture(state,n,t),n,cutoff,depth);
    if(s!==state)return;record();s.meshNetwork=null;s.imported=mesh;s.form='import';sync();queueDraft();tell('그래프 알파로 윤곽 메시를 만들었습니다.');
  }catch(e){tell(e.message);}
};
$('meshFile').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;const g=await loadMesh(file);
  if(g.attributes.position.count>600000)throw Error('정점 60만 개 이하 메시를 선택하세요.');
  s.meshNetwork=null;s.imported={pos:Array.from(g.attributes.position.array),uv:Array.from(g.attributes.uv.array),normal:Array.from(g.attributes.normal.array)};g.dispose();s.form='import';sync();queueDraft();tell(file.name+' 메시를 가져왔습니다.');}catch(err){tell(err.message);}e.target.value='';};
$('sprite').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5e6)throw Error('5 MB 이하 PNG, JPEG, WebP를 선택하세요.');
  const reader=new FileReader();reader.onload=()=>{s.sprite=reader.result;loadSprite(s.sprite);};reader.readAsDataURL(file);}catch(err){tell(err.message);}e.target.value='';};
let draftBaseline=JSON.stringify(projectData());
function queueDraft(){clearTimeout(saveTimer);saveTimer=setTimeout(async()=>{const json=JSON.stringify(projectData());if(json===draftBaseline)return;try{await localDoc('draft',JSON.parse(json));draftBaseline=json;}catch{tell('자동 저장 공간이 부족합니다. 프로젝트를 파일로 저장하세요.');}},650);}
document.addEventListener('change',e=>{if(e.target.closest('aside,header')&&!['assetQuery','favoritesOnly','snaps','format','channel','tiles','wire'].includes(e.target.id)&&e.target.type!=='file')queueDraft();});
document.addEventListener('click',e=>{if(e.target.closest('aside button')&&!['restoreDraft','restoreSnap'].includes(e.target.id))queueDraft();});
$('restoreDraft').onclick=async()=>{clearTimeout(saveTimer);try{const data=await localDoc('draft');if(!data)return tell('자동 저장된 프로젝트가 없습니다.');record();applyProject(data);draftBaseline=JSON.stringify(projectData());tell('자동 저장본을 복구했습니다.');}catch(e){tell(e.message);}};
$('saveSnap').onclick=()=>{const {active,assets,name}=projectData();if(!assets.length)return;const copy=JSON.parse(JSON.stringify({active,assets,name}));snapshots.push({name:new Date().toLocaleTimeString()+' · '+assets[active].name,data:copy});if(snapshots.length>8)snapshots.shift();assetList();};
$('restoreSnap').onclick=()=>{const snapshot=snapshots[Number($('snaps').value)];if(!snapshot)return;record();const keep=snapshots;applyProject({...snapshot.data,nativeBase,type:'ember-workspace',version:1});snapshots=keep;assetList();queueDraft();};
$('assetQuery').oninput=$('favoritesOnly').onchange=assetList;
for(const [id,k] of [['assetFolder','folder'],['assetTags','tags'],['favorite','favorite']])$(id).onchange=()=>{assets[active][k]=k==='favorite'?$(id).checked:$(id).value.trim();assetList();};
$('deleteAsset').onclick=()=>{if(!assets.length)return;assets.splice(active,1);active=Math.max(0,Math.min(active,assets.length-1));s=assets[active]?.state||defaults();chromeUI.reset();sync();openAssetView();assetList();queueDraft();};
$('assetExport').onclick=()=>download('ember-asset.json',jsonBytes({type:'ember-asset',version:1,...assetMeta(assets[active]),name:assets[active].name,state:s}));
$('assetImport').onclick=()=>$('assetFile').click();
$('assetFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(assets.length>=32||f.size>90e6)throw Error('자산 크기 또는 개수 한도를 초과했습니다.');const a=JSON.parse(await f.text());if(a.type!=='ember-asset')throw Error('Ember 자산 파일을 선택하세요.');const state=readState(a.state);record();assets.push({name:String(a.name||'자산').slice(0,50),...assetMeta(a),nativeRef:undefined,state});active=assets.length-1;s=state;sync();openAssetView();assetList();queueDraft();}catch(err){tell(err.message);}};
async function saveProjectFile(handle=nativeHandle){
  if(busy)return;busy=true;
  try{const project=projectData();for(const a of project.assets)await prepareImage(a.state);
    const output=saveNative(project),bytes=jsonBytes(output);
    if(handle){const stream=await handle.createWritable();try{await stream.write(bytes);await stream.close();}catch(err){await stream.abort().catch(()=>{});throw err;}nativeHandle=handle;}
    else download(String(output.name||'Untitled').replace(/[\\/:*?"<>|]/g,'_')+'.mvfx',bytes);
    chromeUI.recent(projectName,project);tell('.mvfx 파일을 저장했습니다.');
  }catch(e){tell('.mvfx 저장 실패 · '+e.message);}finally{busy=false;}
};
$('saveNative').onclick=()=>saveProjectFile();
$('saveProject').onclick=()=>download('ember-workbench.json',JSON.stringify(projectData()));
function openAssetView(){
  const asset=assets[active];if(!asset){switchMode('texture');return;}switchMode(asset.view||'texture');
  if(fileFormats[mode].includes(asset.preferredFormat))$('format').value=asset.preferredFormat;
}
$('assetList').onchange=()=>{if(assets[active])assets[active].state=s;active=Number($('assetList').value);chromeUI?.reset();s=assets[active].state;sync();openAssetView();assetList();};
$('assetName').onchange=()=>{assets[active].name=$('assetName').value.trim()||'자산';assetList();};
for(const id of ['cloneAsset','newAsset'])$(id).onclick=()=>{
  if(assets.length>=32)return tell('프로젝트당 최대 32개 자산입니다.');
  if(assets[active])assets[active].state=s;const previous=assets[active];if(id==='cloneAsset'&&!previous)return;s=id==='cloneAsset'?structuredClone(s):defaults();
  active=assets.length;assets.push({...assetMeta(id==='cloneAsset'?previous:{}),nativeRef:undefined,name:id==='cloneAsset'?previous.name+' 사본':'연구 '+(active+1),state:s});chromeUI.reset();sync();openAssetView();assetList();
};
$('undoEdit').onclick=()=>historyMove(past,future);$('redoEdit').onclick=()=>historyMove(future,past);
document.addEventListener('change',e=>{if(e.target.closest('aside')&&!['assetQuery','channel','tiles','wire'].includes(e.target.id))record();},true);
document.addEventListener('click',e=>{if(e.target.closest('aside button')&&e.target.id!=='fracture')record();},true);
$('includeEnd').onchange=()=>{record();s.includeEnd=$('includeEnd').checked;dirty=true;queueDraft();};
$('columns').onchange=()=>{s.columns=Number($('columns').value);};
$('fps').onchange=()=>{const fps=Math.max(.25,Math.min(240,Number($('fps').value)||8));s.seconds=Math.min(8,Math.max(.2,s.frames/fps));$('seconds').value=s.seconds;$('fps').value=Number((s.frames/s.seconds).toFixed(2));if(activeShape==='fracture')replaceMesh(true);};
$('channel').onchange=$('tiles').onchange=()=>{dirty=true;};
$('paintFlow').onclick=()=>{painting=!painting;$('paintFlow').setAttribute('aria-pressed',painting);dirty=true;};
$('clearFlow').onclick=()=>{s.strokes=[];dirty=true;};
function brushXY(e){
  const c=$('tex'),r=c.getBoundingClientRect(),scale=Math.min(r.width/c.width,r.height/c.height),w=c.width*scale,h=c.height*scale;
  return [(e.clientX-r.left-(r.width-w)/2)/w,(e.clientY-r.top-(r.height-h)/2)/h];
}
$('tex').onpointerdown=e=>{if(!painting||mode!=='texture')return;record();brushPoint=brushXY(e);$('tex').setPointerCapture(e.pointerId);};
$('tex').onpointermove=e=>{if(!brushPoint)return;const [x,y]=brushXY(e),dx=x-brushPoint[0],dy=y-brushPoint[1],len=Math.hypot(dx,dy);
  if(len<.003||s.strokes.length>=4096)return;
  const steps=Math.ceil(len/Math.max(.01,s.advanced.flow.radius*.45));
  for(let k=1;k<=steps&&s.strokes.length<4096;k++){const u=brushPoint[0]+dx*k/steps,v=brushPoint[1]+dy*k/steps;if(u>=0&&u<=1&&v>=0&&v<=1)s.strokes.push([u,v,dx/len,-dy/len,s.advanced.flow.radius]);}
  brushPoint=[x,y];dirty=true;
};
$('tex').onpointerup=$('tex').onpointercancel=()=>{if(brushPoint)queueDraft();brushPoint=null;};
$('loop').onchange=()=>{playDirection=1;};
$('reference').onclick=()=>{const shown=$('tex');reference=document.createElement('canvas');reference.width=shown.width;reference.height=shown.height;reference.getContext('2d').drawImage(shown,0,0);$('compare').disabled=false;tell('현재 프레임을 비교 기준으로 보관했습니다.');};
$('compare').onclick=()=>{comparing=!comparing;sheetView=false;$('compare').setAttribute('aria-pressed',comparing);$('showSheet').textContent='시트 보기';dirty=true;};
$('showSheet').onclick=()=>{setPlay(false);sheetView=!sheetView;if(sheetView){comparing=false;$('compare').setAttribute('aria-pressed',false);}$('showSheet').textContent=sheetView?'프레임 보기':'시트 보기';dirty=true;};
for(const id of ['outputHeight','sdf','aa','padding','metallic'])$(id).onchange=()=>{
  s[id]=id==='metallic'?Math.max(0,Math.min(1,Number($(id).value)||0)):Number($(id).value);
  $(id).value=s[id];
};
$('budget').onchange=()=>{s.budget=Math.max(1,Math.min(1000000,Math.round(Number($('budget').value)||10000)));$('budget').value=s.budget;statusStats();};
async function loadProjectFile(file,handle){
  if(!file)return;if(file.size>90e6)throw Error('프로젝트가 너무 큽니다.');
  const next=JSON.parse(await file.text());record();const report=applyProject(next);
  nativeHandle=next.format==='maxvfx-project'?handle:null;
  chromeUI.close();chromeUI.recent(projectName,projectData());queueDraft();tell(report||'프로젝트를 불러왔습니다.');
}
$('openProject').onclick=async()=>{
  if(!window.showOpenFilePicker)return $('projectFile').click();
  try{const [handle]=await window.showOpenFilePicker({types:[{description:'VFX 프로젝트',accept:{'application/json':['.mvfx','.json']}}]});await loadProjectFile(await handle.getFile(),handle);}
  catch(err){if(err.name==='SecurityError')$('projectFile').click();else if(err.name!=='AbortError')tell(err.message);}
};
$('projectFile').onchange=async e=>{try{await loadProjectFile(e.target.files[0],null);}catch(err){tell(err.message);}e.target.value='';};
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{assets[active].view=b.dataset.mode;switchMode(b.dataset.mode);});
$('time').onchange=()=>{if(mode==='texture')timeline();};
$('play').onclick=()=>setPlay(!playing);$('time').oninput=()=>{setPlay(false);time=Number($('time').value);dirty=true;};
function png(c){return new Promise((ok,fail)=>c.toBlob(b=>b?ok(b):fail(Error('PNG 생성 실패')),'image/png'));}
async function imageFiles(input,task){
  const files=Array.from(input.files);input.value='';if(!files.length)return;
  const images=[];
  try{
    if(files.length>64||files.some(f=>f.size>32e6))throw Error('이미지 64장 이하, 파일당 32 MB 이하를 선택하세요.');
    for(const file of files){const bitmap=await createImageBitmap(file);images.push(bitmap);if(bitmap.width*bitmap.height>16000000)throw Error('이미지당 최대 1600만 픽셀입니다.');}
    await task(images,files);tell('파일을 생성했습니다.');
  }catch(err){tell(err.message);}finally{images.forEach(i=>i.close());}
}
let sheetOptions=null;
$('packFiles').onchange=e=>imageFiles(e.target,async(images,files)=>{
  const cfg=sheetOptions?.split===false?sheetOptions:{},cols=Math.min(images.length,cfg.cols||s.columns||Math.ceil(Math.sqrt(images.length))),rows=Math.ceil(images.length/cols);sheetOptions=null;
  const w=cfg.width||Math.max(...images.map(i=>i.width)),h=cfg.height||Math.max(...images.map(i=>i.height)),gap=cfg.gap||0;
  const extent=n=>cfg.pot?2**Math.ceil(Math.log2(n)):n,sw=extent(cols*w+(cols-1)*gap),sh=extent(rows*h+(rows-1)*gap);
  if(sw>8192||sh>8192)throw Error('한 변이 8192px를 넘습니다. 입력 크기를 줄이세요.');
  const c=document.createElement('canvas');c.width=sw;c.height=sh;
  const layout=images.map((image,i)=>{
    const x=i%cols*(w+gap),y=Math.floor(i/cols)*(h+gap),width=cfg.width?w:image.width,height=cfg.height?h:image.height;c.getContext('2d').drawImage(image,x,y,width,height);
    return {name:files[i].name,x,y,width,height};
  });
  const tga=cfg.format==='tga',bytes=tga?await encodeImage(c.getContext('2d').getImageData(0,0,sw,sh).data,sw,'tga',sh):new Uint8Array(await (await png(c)).arrayBuffer());
  download('ember-atlas.zip',zip({[tga?'atlas.tga':'atlas.png']:bytes,'atlas.json':jsonBytes({columns:cols,rows,layout})}));
});
$('splitFile').onchange=e=>imageFiles(e.target,async([image])=>{
  const cfg=sheetOptions?.split?sheetOptions:{},cols=cfg.cols||Math.min(s.frames,s.columns||Math.ceil(Math.sqrt(s.frames))),rows=cfg.rows||Math.ceil(s.frames/cols),count=cfg.rows?rows*cols:s.frames;sheetOptions=null;
  if(count>1024)throw Error('최대 1024프레임까지 분할할 수 있습니다.');
  if(image.width%cols||image.height%rows)throw Error('시트 크기를 열·행 수로 균등하게 나눌 수 없습니다.');
  const c=document.createElement('canvas');c.width=image.width/cols;c.height=image.height/rows;
  const ctx=c.getContext('2d'),files={};
  for(let i=0;i<count;i++){ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(image,(i%cols)*c.width,Math.floor(i/cols)*c.height,c.width,c.height,0,0,c.width,c.height);files['frame-'+String(i).padStart(3,'0')+'.png']=new Uint8Array(await (await png(c)).arrayBuffer());}
  download('ember-frames.zip',zip(files));
});
async function exportBatch(selection){
  if(busy)return;busy=true;setPlay(false);
  const panels=document.querySelectorAll('main,nav,header');panels.forEach(p=>p.inert=true);
  try{
    const all=projectData(),picked=all.assets.filter((_,i)=>selection.includes(i));
    const project=picked.length===all.assets.length?all:{...all,active:0,assets:picked.map(a=>({...a,nativeRef:undefined})),nativeBase:undefined,snapshots:[]};
    const files={'project.json':jsonBytes(project)};
    for(let i=0;i<project.assets.length;i++){
      const a=project.assets[i],settings=a.state,w=settings.size,h=settings.outputHeight||w;
      const dir=String(i+1).padStart(2,'0')+'-'+a.name.replace(/[^\p{L}\p{N}_-]+/gu,'_')+'/';
      await prepareImage(settings);
      let image;
      if(a.view==='volume'){
        const cfg=settings.advanced.volume,frame=createVolume(cfg,settings.seed).at(0);
        image=projectVolume(frame,cfg.angle,colorAt(settings,0),false,cfg.light,w,cfg.shading).out;
        if(w!==h)image=resize(image,w,w,h);
      }else image=finalTexture(settings,w,h,0,true);
      if(a.view!=='volume'&&a.preferredFormat==='flow')image=flowMap(image,w,h,settings.advanced.flow,settings.strokes);
      else if(a.preferredFormat==='normal')image=materialMaps(image,w,h,settings.metallic,settings.advanced.image).normal;
      else if(a.preferredFormat==='sourcePng'&&settings.imagePixels){
        const src=settings.imagePixels;files[dir+'source.png']=encodePng({width:src.width,height:src.height,channels:4,data:new Uint8Array(src.data.buffer)});
      }
      files[dir+'texture.png']=encodePng({width:w,height:h,channels:4,data:new Uint8Array(image.buffer)});
      const g=assetGeometry(settings);
      try{files[dir+'mesh.glb']=new Uint8Array(await meshFile([{geometry:g,center:new T.Vector3()}],solid,'glb',settings.frames,settings.seconds));}finally{g.dispose();}
      tell((i+1)+' / '+project.assets.length+' 자산');await new Promise(ok=>setTimeout(ok,0));
    }
    download('ember-project.zip',zip(files));tell('전체 자산 ZIP을 생성했습니다.');
  }catch(err){tell(err.message);}finally{busy=false;panels.forEach(p=>p.inert=false);}
};
function frame(size,t){
  if(!['particle','surface'].includes(mode))return textureAt(size,t);
  if(!renderer)throw Error('WebGL 2가 필요합니다.');
  drawTexture(t);draw3d(t);
  const out=document.createElement('canvas');out.width=out.height=size;const bg=scene.background;
  try{grid.visible=false;scene.background=null;renderer.setClearColor(0,0);renderer.setSize(size,size,false);camera.aspect=1;camera.updateProjectionMatrix();renderer.render(scene,camera);out.getContext('2d').drawImage(renderer.domElement,0,0,size,size);}
  finally{grid.visible=true;scene.background=bg;draw3d(time);}
  return out;
}
function finalTexture(settings,w,h,t,finish,depth=8){
  const aa=settings.aa,ArrayType=depth===16?Uint16Array:Uint8ClampedArray,result=new ArrayType(w*h*4);
  const global=settings.nodes.some(n=>['distortRG','scatter','shine','maskedBlend'].includes(n.op)||Object.hasOwn(mapFilters,n.op)||Object.hasOwn(coordinateFilters,n.op));
  const frame=global?renderTexture(settings,w*aa,t,h*aa,0,h*aa,depth):null;
  // Render in horizontal bands to bound memory even for 4x sampling.
  for(let top=0;top<h;top+=8){
    const rows=Math.min(8,h-top),src=frame?frame.subarray(top*aa*w*aa*4,(top+rows)*aa*w*aa*4):renderTexture(settings,w*aa,t,h*aa,top*aa,rows*aa,depth);
    if(aa===1){result.set(src,top*w*4);continue;}
    for(let y=0;y<rows;y++)for(let x=0;x<w;x++)for(let c=0;c<4;c++){
      let sum=0;for(let j=0;j<aa;j++)for(let i=0;i<aa;i++)sum+=src[(((y*aa+j)*w*aa)+x*aa+i)*4+c];
      result[((top+y)*w+x)*4+c]=Math.round(sum/(aa*aa));
    }
  }
  return finish?finishPixels(result,w,h,settings):result;
}
function resize(data,sourceSize,w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');ctx.drawImage(raster(data,sourceSize,sourceSize),0,0,w,h);return ctx.getImageData(0,0,w,h).data;
}
async function asset(){
  const format=$('format').value,name='ember-'+mode;
  const sequence=['sheet','unity','unreal'].includes(format),w=sequence&&s.sequence?.size||s.size,h=mode==='texture'?Math.max(1,Math.round(w*(s.outputHeight||s.size)/s.size)):w;
  const sampleTime=i=>i/(s.frames-Number(!!s.includeEnd));
  function pixels(t,finish=true){
    if(mode==='volume'){return volumeAt(t,false,w).out;}
    return mode==='texture'?finalTexture(s,w,h,t,finish):frame(w,t).getContext('2d').getImageData(0,0,w,h).data;
  }
  const pngBytes=(data,width=w,height=h)=>encodePng({width,height,channels:4,data:new Uint8Array(data.buffer,data.byteOffset,data.byteLength)});
  await prepareImage(s);
  if(format==='sourcePng'){
    if(!s.imagePixels)throw Error('그래프 입력 이미지를 먼저 선택하세요.');
    const img=s.imagePixels,crop=s.advanced.image.trim?cropAlpha(img.data,img.width,img.height,s.advanced.image.threshold):{data:img.data,w:img.width,h:img.height};
    download('ember-repacked.png',pngBytes(crop.data,crop.w,crop.h));return;
  }
  if(format==='normal'){const out=materialMaps(pixels(time,false),w,h,s.metallic,s.advanced.image);download('ember-normal.png',pngBytes(out.normal));return;}
  if(format==='png16'){
    const data=mode==='volume'?Uint16Array.from(pixels(time),v=>v*257):finalTexture(s,w,h,time,true,16),out=s.advanced.image.trim?cropAlpha(data,w,h,257*s.advanced.image.threshold):{data,w,h};
    download('ember-16bit.png',encodePng({width:out.w,height:out.h,channels:4,depth:16,data:out.data}));return;
  }
  if(format==='flow'){download('ember-flow.png',pngBytes(flowMap(pixels(time,false),w,h,s.advanced.flow,s.strokes)));return;}
  if(format==='six'||format==='motion'){
    const cols=Math.min(s.frames,s.columns||Math.ceil(Math.sqrt(s.frames))),rows=Math.ceil(s.frames/cols),sw=w*cols,sh=h*rows;
    if(sw>8192||sh>8192)throw Error('시트 한 변은 최대 8192px입니다.');
    const ids=format==='six'?[0,1]:[2],buffers=ids.map(()=>new Uint8Array(sw*sh*4));
    for(let f=0;f<s.frames;f++){
      const v=volumeAt(sampleTime(f),true,w);ids.forEach((id,k)=>{
        const src=v.planes[id];
        for(let y=0;y<h;y++)buffers[k].set(src.subarray(y*w*4,(y+1)*w*4),(((Math.floor(f/cols)*h+y)*sw)+(f%cols)*w)*4);
      });await new Promise(ok=>setTimeout(ok,0));
    }
    const files={'layout.json':jsonBytes({cols,rows,frames:s.frames,width:w,height:h,angles:s.advanced.volume.angle,encoding:format==='six'?'A RGB = -X,-Y,-Z; B RGB = +X,+Y,+Z; alpha = opacity':'RG = 128 + 32 * density-weighted projected grid velocity; green down; alpha = opacity'})};
    ids.forEach((id,k)=>files[['negative.png','positive.png','velocity.png'][id]]=pngBytes(buffers[k],sw,sh));download('ember-'+format+'.zip',zip(files));return;
  }
  if(format==='pbr'){
    const source=pixels(time,false),maps=materialMaps(source,w,h,s.metallic,s.advanced.image);
    const files={'base.png':pngBytes(finishPixels(source,w,h,{sdf:0,padding:s.padding}))};
    for(const [name,rgba] of Object.entries(maps))files[name+'.png']=pngBytes(rgba);
    download('ember-pbr.zip',zip(files));return;
  }
  if((format==='lod'||mode==='mesh')&&!parts.length)throw Error('메시 결과가 비어 있습니다. 변형 설정을 확인하세요.');
  if(format==='lod'){
    const files={},geometry=parts[0].geometry;
    for(const [i,ratio] of [1,.5,.25].entries()){
      const g=await lod(geometry,ratio);
      try{files['LOD'+i+'.glb']=new Uint8Array(await meshFile([{geometry:g,center:new T.Vector3()}],solid,'glb',2,1));}finally{g.dispose();}
    }
    download('ember-lods.zip',zip(files));return;
  }
  if(['fracture','mesh'].includes(mode)){
    if(mode==='fracture'&&activeShape!=='fracture'){replaceMesh(true);statusStats();}
    const data=await meshFile(parts,solid,format,s.frames,s.seconds);download(name+'.'+(format==='vat'?'zip':format),data);return;
  }
  if(format==='settings'){download(name+'.json',jsonBytes({schema:'ember-emitter-v1',...s.advanced.emit,count:s.count,spread:s.spread,size:s.dot,blend:s.material,seconds:s.seconds,seed:s.seed}));return;}
  if(['sheet','unity','unreal'].includes(format)){
    const cols=Math.min(s.frames,s.columns||Math.ceil(Math.sqrt(s.frames))),rows=Math.ceil(s.frames/cols),sw=cols*w,sh=rows*h;
    if(sw>8192||sh>8192)throw Error('시트 한 변은 최대 8192px입니다.');
    const sheet=new Uint8Array(sw*sh*4),extras={},motion=s.sequence?.motion?new Uint8Array(sw*sh*4):null;let prior;
    if(motion)prior=pixels(s.includeEnd?0:sampleTime(s.frames-1));
    for(let i=0;i<s.frames;i++){const src=pixels(sampleTime(i)),x=i%cols*w,y=Math.floor(i/cols)*h;
      if(s.sequence?.individual)extras['frames/frame-'+String(i).padStart(3,'0')+'.png']=pngBytes(src,w,h);
      for(let j=0;j<h;j++)sheet.set(src.subarray(j*w*4,(j+1)*w*4),((y+j)*sw+x)*4);
      if(motion){const velocity=frameMotion(prior,src,w,h);for(let j=0;j<h;j++)motion.set(velocity.subarray(j*w*4,(j+1)*w*4),((y+j)*sw+x)*4);prior=src;}
      tell((i+1)+' / '+s.frames+' 프레임');await new Promise(ok=>setTimeout(ok,0));}
    if(motion)extras['motion.png']=pngBytes(motion,sw,sh);
    const files={...extras,'sheet.png':pngBytes(sheet,sw,sh),'sheet.json':jsonBytes({columns:cols,rows,frames:s.frames,frameWidth:w,frameHeight:h,fps:s.frames/s.seconds,order:'left-to-right, top-to-bottom',...(motion?{motion:'motion.png',motionEncoding:'RG: 128 + pixels/frame * 16; +Y down'}:{}),seconds:s.seconds,count:s.count,seed:s.seed,spread:s.spread,size:s.dot,blend:s.material})};
    if(format==='unity')files['Editor/EmberSheetImporter.cs']=new TextEncoder().encode(unityImporter);
    if(format==='unreal')files['import_sheet.py']=new TextEncoder().encode(unrealImporter);
    if(['unity','unreal'].includes(format)&&await writePackage(format,files))return;
    download(name+'-'+format+'.zip',zip(files));return;
  }
  const result=pixels(time),crop=mode==='texture'&&s.advanced.image.trim?cropAlpha(result,w,h,s.advanced.image.threshold):{data:result,w,h};
  if(format==='dds'){download(name+'.dds',encodeDDS(crop.data,crop.w,crop.h,s.advanced.image.dds,s.advanced.image.mips));return;}
  let data=format==='png'?pngBytes(crop.data,crop.w,crop.h):await encodeImage(crop.data,crop.w,format,crop.h);
  if(format==='png'&&chromeUI.embedRecipe())data=embedRecipe(data,recipeFor(projectData()));
  download(name+'.'+format,data);
}
$('saveAsset').onclick=async()=>{if(busy)return;busy=true;setPlay(false);document.querySelector('main').inert=true;document.querySelector('header').inert=true;
  try{await asset();tell('내보내기 파일을 생성했습니다.');}catch(e){tell('출력 실패 · '+e.message);}
  finally{busy=false;document.querySelectorAll('main,nav,header').forEach(e=>e.inert=false);dirty=true;}
};
const selectedFields=new WeakMap();
for(const [id,name] of Object.entries(primitives))$('form').add(new Option(name,id));
const syncSettings=settingsUI(document,(group,id,value)=>{
  if(group==='volume'&&id==='type'){
    const v=s.advanced.volume;if(value==='liquid'&&v.sourceY===.16)v.sourceY=.76;else if(value!=='liquid'&&v.sourceY===.76)v.sourceY=.16;
  }
  s.advanced[group][id]=value;dirty=true;if(group==='volume'&&['type','nativeVolume'].includes(id))syncSettings(s.advanced);
  if(group==='physics'&&activeShape==='fracture')replaceMesh(true);
  if(group==='uv'||group==='dimensions')replaceMesh(activeShape==='fracture');
  if(group==='emit')setEmitter();if(group==='source')prepareImage(s).catch(e=>tell(e.message));
  statusStats();
});
const pngOrigin=Symbol('PNG 레시피');
function addAssets(newItems){
  if(!newItems.length)return;
  if(assets.length+newItems.length>32){tell('프로젝트당 최대 32개 자산입니다.');return;}
  let nextBase=nativeBase;const adopted=new Set(),incoming=[];
  for(const item of newItems){
    const origin=item[pngOrigin];
    if(!origin){incoming.push({...item,nativeRef:undefined});continue;}
    if(adopted.has(origin))continue;
    const merged=mergeRecipe(nextBase,origin);nextBase=merged.base;adopted.add(origin);incoming.push(...merged.items);
  }
  record();active=assets.length;nativeBase=nextBase;
  assets.push(...incoming);s=assets[active].state;
  chromeUI.reset();sync();openAssetView();assetList();queueDraft();
}
async function externalAssets(file,mesh,requireRecipe=false){
  if(!mesh&&/\.png$/i.test(file.name)){
    if(file.size>96e6)throw Error('PNG 파일이 너무 큽니다.');
    const payload=await readRecipe(new Uint8Array(await file.arrayBuffer()));
    if(payload)return importRecipe(payload).map(a=>({...a,[pngOrigin]:payload}));
  }
  if(requireRecipe)throw Error('이 PNG에는 maxVFX 레시피가 없습니다.');
  return [await externalAsset(file,mesh)];
}
async function externalAsset(file,mesh){
  const a=makeAsset(file.name.replace(/\.[^.]+$/,''),mesh?'mesh:import':'image');
  if(mesh){const g=await loadMesh(file);try{if(g.attributes.position.count>600000)throw Error('정점 60만 개 이하 메시를 선택하세요.');a.state.imported=meshArrays(g);}finally{g.dispose();}}
  else{a.state.inputImage=await imageURI(file);await prepareImage(a.state);}
  return a;
}
function changeLayers(action,index,options){try{const nodes=editLayers(structuredClone(s.nodes),action,index,options);record();s.nodes=nodes;nodeRows();dirty=true;chromeUI.refresh();queueDraft();statusStats();}catch(err){tell(err.message);}}
const opName=op=>ops[operations.indexOf(op)]||op;
chromeUI=editorUI({
  get:()=>({items:assets,active,mode,name:projectName,state:s,
    get visible(){return Array.from($('assetList').options,o=>Number(o.value));}}),
  select:i=>{$('assetList').value=i;$('assetList').onchange();},
  sources:()=>operations.filter(op=>!compositeOps.has(op)).map(op=>[opName(op),op]),opName,
  mode:m=>{if(!assets.length)return;if(!['surface','particle'].includes(m))assets[active].view=m;switchMode(m);assetList();queueDraft();},
  fresh:id=>{record();applyProject({type:'ember-workspace',version:1,active:0,name:'Untitled',assets:templateAssets(id)});queueDraft();},
  sheet:(cfg,files)=>{sheetOptions=cfg;const target=$(cfg.split?'splitFile':'packFiles');
    if(!files){target.click();return;}const list=new DataTransfer();for(const f of files)list.items.add(f);target.files=list.files;target.dispatchEvent(new Event('change'));},exportBatch,read:readProject,load:data=>{record();applyProject(data);queueDraft();},merge:addAssets,add:a=>addAssets([a]),
  layer:(op,blend)=>changeLayers('add',0,{op,blend}),editLayer:changeLayers,
  stage:(stage,enabled)=>{
    if(enabled){if(s.nodes.length>(stage==='grade'?31:30))return tell('노드 개수 한도를 초과했습니다.');record();const last=s.nodes.length-1;
      if(stage==='grade')s.nodes.push({op:'gamma',value:1,a:last,b:last,keys:[],nativeTarget:stage});
      else s.nodes.push({op:'noise',value:4,a:0,b:0,keys:[],nativeTarget:'editor-mask'},{op:'dissolve',value:.5,a:last,b:last+1,keys:[],nativeTarget:stage});
    }else{
      const at=s.nodes.findIndex(n=>n.nativeTarget===stage);if(at<0)return;record();
      const source=s.nodes[at].a,mask=s.nodes[at].b;
      const drop=new Set([at]);if(stage==='dissolve'&&s.nodes[mask]?.nativeTarget==='editor-mask'&&!s.nodes.some((n,i)=>i!==at&&compositeOps.has(n.op)&&(n.a===mask||n.b===mask)))drop.add(mask);
      const indexes=new Map();s.nodes.forEach((_,i)=>{if(!drop.has(i))indexes.set(i,indexes.size);});
      s.nodes=s.nodes.filter((_,i)=>!drop.has(i)).map(n=>({...n,a:indexes.get(n.a===at?source:n.a)??0,b:indexes.get(n.b===at?source:n.b)??0}));
    }
    nodeRows();dirty=true;queueDraft();
  },
  nativeGenerator:(generator,name)=>{const project=importNative({format:'maxvfx-project',version:7,assets:[{id:crypto.randomUUID(),generator,name,params:{}}]});addAssets(project.assets);},
  newMeshGraph:()=>{
    const a=makeAsset('Mesh Graph','mesh:import'),graph={nodes:[
      {id:'shape',op:'m.rect',x:12,y:24,params:{}},{id:'body',op:'m.extrude',x:172,y:24,params:{}},{id:'out',op:'m.output',x:332,y:24,params:{}}
    ],links:[{id:'section',from:'shape',to:'body',input:'in'},{id:'result',from:'body',to:'out',input:'in'}]};
    a.state.meshNetwork={graph,meshes:{}};bakeNetwork(a.state);networkSelection='body';addAssets([a]);
  },
  graph:()=>{const a=assets[active];if(a&&!a.graphView){addAssets([{...structuredClone(a),graphView:true,name:a.name+'_Graph'}]);}},
  history:()=>past.map((v,i)=>{const p=JSON.parse(v);return [i,(i+1)+' · '+(p.name||'Untitled')+' · '+(p.assets?.[p.active]?.name||'빈 프로젝트')];}).reverse(),
  rewind:index=>{if(!past[index])return;const selected=past[index];future.push(JSON.stringify(projectData()),...past.slice(index+1).reverse());past.splice(index);applyProject(JSON.parse(selected));historyButton();queueDraft();},
  saveAs:async name=>{
    let handle=null;
    if(window.showSaveFilePicker){try{handle=await window.showSaveFilePicker({suggestedName:name+'.mvfx',types:[{description:'maxVFX 프로젝트',accept:{'application/json':['.mvfx']}}]});}catch(err){if(err.name==='AbortError')return;if(err.name!=='SecurityError'){tell(err.message);return;}}}
    record();projectName=(handle?handle.name.replace(/\.mvfx$/i,''):name).slice(0,120);assetList();queueDraft();await saveProjectFile(handle);
  },
  replaceState:state=>{const valid=readState(state);record();s=assets[active].state=valid;sync();assetList();queueDraft();},
  importPng:async file=>{const items=await externalAssets(file,false,true);if(items.length+assets.length>32)throw Error('프로젝트당 최대 32개 에셋입니다.');addAssets(items);},
  saveRecipe:async()=>{const a=assets[active];if(!a)throw Error('에셋을 선택하세요.');await prepareImage(a.state);
    const c=document.createElement('canvas');const ratio=(a.state.outputHeight||a.state.size)/a.state.size;c.width=Math.max(1,Math.round(256/Math.max(1,ratio)));c.height=Math.max(1,Math.round(256*Math.min(1,ratio)));
    if(a.view==='volume'){const volume=createVolume(a.state.advanced.volume,a.state.seed),frame=projectVolume(volume.at(.5),a.state.advanced.volume.angle,a.state.color,false,a.state.advanced.volume.light,256,a.state.advanced.volume.shading);c.height=c.width=256;c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(frame.out),256,256),0,0);}
    else previewAsset(c,a);
    const data=new Uint8Array(await (await png(c)).arrayBuffer());download(a.name+'.png',embedRecipe(data,recipeFor(projectData())));},
  paste:a=>addAssets([{...assetMeta(a),name:String(a.name||'자산')+' 사본',state:readState(a.state)}]),
  drop:async files=>{
    if(files.length===1&&/\.(mvfx|json)$/i.test(files[0].name)){await loadProjectFile(files[0],null);return;}
    if(files.length+assets.length>32)throw Error('프로젝트당 최대 32개 자산입니다.');
    const imported=[];for(const f of files){const mesh=/\.(obj|glb|gltf|stl|fbx)$/i.test(f.name);if(!mesh&&!/\.(png|tga|jpe?g|webp)$/i.test(f.name))throw Error('지원하지 않는 파일 · '+f.name);imported.push(...await externalAssets(f,mesh));}addAssets(imported);
  },
  redraw:()=>{dirty=true;},fileAsset:mesh=>{const f=$('libraryFile');f.accept=mesh?$('meshFile').accept:$('sourceImage').accept;f.onchange=async()=>{
    const file=f.files[0];f.value='';if(!file)return;
    try{addAssets(await externalAssets(file,mesh));
    }catch(err){tell(err.message);}
  };f.click();},record,tell,edited:()=>{dirty=true;nodeRows();queueDraft();},painting:()=>painting
});
document.addEventListener('change',e=>{if(['frames','seconds','fps','columns','size','outputHeight','tiles','channel','recipe'].includes(e.target.id))chromeUI.refresh();});
sync();assetList();chromeUI.start();let last=performance.now(),lastTexture=0;requestAnimationFrame(update);

