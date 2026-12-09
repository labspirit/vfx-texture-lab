import * as T from 'three';
import {encode as encodePng} from 'fast-png';
import {finishPixels,materialMaps} from './maps.mjs';
import unityImporter from './integration/EmberSheetImporter.cs';
import unrealImporter from './integration/import_sheet.py';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {geometry,deform,splitMesh,bake,pose,loadMesh,random} from './geometry.mjs';
import {operations,controls as nodeControls,recipe,recipes,renderTexture,encodeImage} from './texture.mjs';
import {download,meshFile,zip,jsonBytes} from './exports.mjs';
import {defaults,readState,ranges} from './state.mjs';

const $=id=>document.getElementById(id),tell=text=>{$('status').textContent=text;};
let s=defaults(),mode='texture',time=0,playing=false,parts=[],activeShape=null,dirty=true,busy=false;
let reference=null,comparing=false,sheetView=false,playDirection=1;
let assets=[{name:'연구 1',state:s}],active=0;
const past=[],future=[];
function projectData(){assets[active].state=s;return {type:'ember-workspace',version:1,active,assets};}
function readProject(data){
  if(data.type!=='ember-workspace')return {active:0,assets:[{name:'연구 1',state:readState(data)}]};
  if(data.version!==1||!Array.isArray(data.assets)||!data.assets.length||data.assets.length>32||!Number.isInteger(data.active)||!data.assets[data.active])throw Error('프로젝트 자산 목록이 잘못되었습니다.');
  return {active:data.active,assets:data.assets.map(a=>({name:String(a.name||'자산').slice(0,50),state:readState(a.state)}))};
}
function assetList(){
  options($('assetList'),assets.map((a,i)=>[i,a.name]));$('assetList').value=active;$('assetName').value=assets[active].name;
}
function historyButton(){$('undoEdit').disabled=!past.length;$('redoEdit').disabled=!future.length;}
function record(){
  const json=JSON.stringify(projectData());
  if(json.length>12e6){past.length=future.length=0;historyButton();return;}
  if(past.at(-1)!==json)past.push(json);
  let bytes=0;for(let i=past.length-1;i>=0;i--){bytes+=past[i].length;if(bytes>24e6||past.length-i>32){past.splice(0,i+1);break;}}
  future.length=0;historyButton();
}
function applyProject(data){const next=readProject(data);assets=next.assets;active=next.active;s=assets[active].state;sync();assetList();}
function historyMove(from,to){
  if(!from.length)return;
  const current=JSON.stringify(projectData());
  while(from.at(-1)===current)from.pop();
  if(from.length){to.push(current);applyProject(JSON.parse(from.pop()));}historyButton();
}
const labels={texture:'텍스처 그래프',mesh:'메시 제작',fracture:'파괴 시뮬레이션',surface:'재질 미리보기',particle:'파티클 미리보기'};
const ops=['링','플레어','노이즈','슬래시','광선','나선','흐름 난류','더하기','곱하기','빼기','디졸브'];
const options=(el,entries)=>el.replaceChildren(...entries.map(([v,name])=>new Option(name,v)));
const fileFormats={texture:['png','pbr','sheet','unity','unreal','tga','dds','exr'],mesh:['obj','glb','fbx'],fracture:['glb','fbx','vat','obj'],surface:['png','sheet'],particle:['png','sheet','unity','unreal','settings']};
const formatNames={pbr:'PBR 맵 세트 (ZIP)',unity:'Unity 파티클 프리팹 패키지 (ZIP)',unreal:'Unreal SubUV 재질 패키지 (ZIP)',sheet:'플립북 PNG + JSON (ZIP)',vat:'정점 애니메이션 VAT (ZIP)',settings:'방출기 설정 JSON'};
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
const meshGroup=new T.Group();scene.add(meshGroup);
const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
const emitterGeometry=new T.BufferGeometry(),particleMaterial=new T.PointsMaterial({map:texture,size:.24,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
const emitter=new T.Points(emitterGeometry,particleMaterial);emitter.frustumCulled=false;scene.add(emitter);
let velocities=[],sprite=null,loadId=0;
function loadSprite(src){
  const id=++loadId;sprite=null;
  if(!src){dirty=true;return;}
  const img=new Image();img.onload=()=>{if(id===loadId){sprite=img;dirty=true;}};img.onerror=()=>{if(id===loadId)tell('스프라이트를 읽을 수 없습니다.');};img.src=src;
}
function setEmitter(){
  const rand=random(s.seed);
  velocities=Array.from({length:s.count},()=>[rand()-.5,rand()*.7+.5,rand()-.5,rand()]);
  emitterGeometry.dispose();emitterGeometry.setAttribute('position',new T.BufferAttribute(new Float32Array(s.count*3),3));
  particleMaterial.size=s.dot;particleMaterial.blending=s.material==='add'?T.AdditiveBlending:T.NormalBlending;
  particleMaterial.alphaTest=s.material==='dissolve'?.32:.005;particleMaterial.needsUpdate=true;
}
function refreshParticles(t){
  const p=emitterGeometry.attributes.position;
  velocities.forEach(([x,y,z,start],i)=>{
    const age=(t+start)%1,spin=s.material==='flow'?age*5:0;
    p.setXYZ(i,(x*Math.cos(spin)-z*Math.sin(spin))*age*s.spread*2,-1+age*y*4-age*age,(z*Math.cos(spin)+x*Math.sin(spin))*age*s.spread*2);
  });p.needsUpdate=true;
}
function importedGeometry(settings=s){
  const g=new T.BufferGeometry();
  for(const [key,attr,width] of [['pos','position',3],['uv','uv',2],['normal','normal',3]])g.setAttribute(attr,new T.Float32BufferAttribute(settings.imported[key],width));
  return g;
}
function replaceMesh(breakIt=false){
  const source=deform(s.form==='import'?importedGeometry():geometry(s),s.modifiers);
  let next;
  try{next=breakIt?splitMesh(source,s.pieces,s.seed):[{geometry:source,center:new T.Vector3()}];}
  catch(err){source.dispose();throw err;}
  if(breakIt)source.dispose();
  parts.forEach(p=>p.geometry.dispose());meshGroup.clear();
  parts=next;if(breakIt)bake(parts,s.seconds,s.seed);activeShape=breakIt?'fracture':'mesh';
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
  $('stats').textContent=mode==='texture'?s.nodes.length+' 노드 · '+s.size+' px':mode==='particle'?s.count+' 입자':Math.round(tris).toLocaleString()+' 삼각형 · '+parts.length+' 조각';
}
function textureAt(size,t){
  const pixels=renderTexture(s,size,t),c=document.createElement('canvas');c.width=c.height=size;
  c.getContext('2d').putImageData(new ImageData(pixels,size,size),0,0);return c;
}
function drawTexture(t){
  const image=['surface','particle'].includes(mode)&&sprite?sprite:textureAt(160,t);
  canvas.width=canvas.height=160;ctx.drawImage(image,0,0,160,160);texture.needsUpdate=true;
  if(mode==='texture'){
    const channel=$('channel').value,tiles=Number($('tiles').value);
    if(channel!=='RGBA'){
      const image=ctx.getImageData(0,0,160,160),d=image.data;
      for(let i=0;i<d.length;i+=4){if(channel!=='RGB'){const v=d[i+'RGBA'.indexOf(channel)];d[i]=d[i+1]=d[i+2]=v;}d[i+3]=255;}
      ctx.putImageData(image,0,0);
    }
    const c=$('tex');c.width=c.height=160*tiles;const dest=c.getContext('2d');
    for(let x=0;x<tiles;x++)for(let y=0;y<tiles;y++)dest.drawImage(canvas,160*x,160*y);
    if(comparing&&reference){dest.drawImage(reference,0,0,80,160,0,0,c.width/2,c.height);dest.fillStyle='#dae9dc';dest.fillRect(c.width/2,0,1,c.height);}
    if(sheetView){
      const cols=Math.min(s.frames,s.columns||Math.ceil(Math.sqrt(s.frames))),rows=Math.ceil(s.frames/cols),cell=Math.min(100,Math.ceil(480/cols));
      c.width=cols*cell;c.height=rows*cell;
      for(let i=0;i<s.frames;i++)dest.drawImage(textureAt(cell,i/s.frames),i%cols*cell,Math.floor(i/cols)*cell);
    }
  }
}
function draw3d(t){
  if(!renderer)throw Error('3D 미리보기에는 WebGL 2가 필요합니다.');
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
    if(dirty&&(['texture','surface','particle'].includes(mode))&&(!playing||now-lastTexture>=75)){drawTexture(time);lastTexture=now;dirty=false;}
    if(mode!=='texture'&&renderer)draw3d(time);
    $('clock').textContent=(time*s.seconds).toFixed(2)+' s';
  }
  last=now;requestAnimationFrame(update);
}
function setPlay(v){playing=v;if(v&&sheetView){sheetView=false;$('showSheet').textContent='시트 보기';dirty=true;}if(v&&time===1&&$('loop').value==='once')time=0;$('play').textContent=v?'일시정지':'재생';}
function switchMode(next){
  mode=next;setPlay(false);time=0;$('time').value=0;dirty=true;
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
  $('title').textContent=labels[mode];$('tex').hidden=mode!=='texture';$('scene').hidden=mode==='texture';
  $('graph').hidden=mode!=='texture';$('shape').hidden=!['mesh','fracture'].includes(mode);$('breakPanel').hidden=mode!=='fracture';$('particlePanel').hidden=!['surface','particle'].includes(mode);
  options($('format'),fileFormats[mode].map(id=>[id,formatNames[id]||id.toUpperCase()]));
  for(const id of ['outputHeight','sdf','aa','padding','metallic'])$(id).parentElement.hidden=mode!=='texture';
  if((['mesh','surface'].includes(mode)&&activeShape!=='mesh')||(mode==='fracture'&&!parts.length))replaceMesh();
  solid.needsUpdate=true;if(['surface','particle'].includes(mode))setPlay(true);
  statusStats();
}
function element(type,props={}){return Object.assign(document.createElement(type),props);}
function nodeRows(){
  $('nodes').replaceChildren(...s.nodes.map((node,i)=>{
    const row=element('div',{className:'node'}),head=element('div',{className:'line'}),op=element('select');
    options(op,operations.map((x,k)=>[x,ops[k]]).slice(0,i?operations.length:7));op.value=node.op;
    op.onchange=()=>{node.op=op.value;nodeRows();dirty=true;};
    head.append(element('strong',{textContent:String(i+1)}),op);row.append(head);
    const param=element('select',{title:'키프레임 매개변수'});
    const fields=operations.indexOf(node.op)<7?Object.keys(nodeControls).filter(k=>node.op==='advection'||!['octaves','flow','warp'].includes(k)):['value','opacity'];
    options(param,fields.map(k=>[k,nodeControls[k][0]]));param.value=fields.includes(selectedFields.get(node))?selectedFields.get(node):'value';
    const field=param.value,[,min,max,fallback]=nodeControls[field];
    const track=field==='value'?node:((node.tracks??={})[field]??={value:fallback,keys:[]});
    const number=element('input',{type:'number',min,max,step:.05,value:track.value,title:'매개변수 값'});
    number.onchange=()=>{track.value=Math.min(max,Math.max(min,Number(number.value)||0));number.value=track.value;dirty=true;};
    param.onchange=()=>{selectedFields.set(node,param.value);nodeRows();};row.append(param,number);
    if(operations.indexOf(node.op)>=7){
      const links=element('div',{className:'line'});
      for(const key of ['a','b']){
        const sel=element('select');options(sel,s.nodes.slice(0,i).map((n,j)=>[j,(j+1)+' '+ops[operations.indexOf(n.op)]]));sel.value=node[key];
        sel.onchange=()=>{node[key]=Number(sel.value);dirty=true;};links.append(key.toUpperCase(),sel);
      }
      row.append(links);
    }
    const key=element('button',{textContent:'키 추가 ('+track.keys.length+')',title:'현재 시간에 입력한 값을 기록합니다'});
    key.onclick=()=>{const t=Number(time.toFixed(3));if(track.keys.length>=128&&!track.keys.some(k=>k[0]===t))return tell('트랙당 최대 128개 키입니다.');track.keys=track.keys.filter(k=>k[0]!==t);track.keys.push([t,track.value]);track.keys.sort((a,b)=>a[0]-b[0]);nodeRows();dirty=true;};
    row.append(key);
    if(track.keys.length){const clear=element('button',{textContent:'키 지우기',title:track.keys.map(k=>k.join(' → ')).join(', ')});clear.onclick=()=>{track.keys=[];nodeRows();dirty=true;};row.append(clear);}
    if(i&&i===s.nodes.length-1){const del=element('button',{textContent:'삭제'});del.onclick=()=>{s.nodes.pop();nodeRows();dirty=true;statusStats();};row.append(del);}
    return row;
  }));
}
function pointRows(){
  drawProfile();
  $('points').replaceChildren(...s.points.map((p,i)=>{
    const row=element('div',{className:'points'});p.forEach((v,j)=>{
      const input=element('input',{type:'number',step:.1,min:-16,max:16,value:v,title:'XYZ'[j]});
      input.onchange=()=>{p[j]=Math.min(16,Math.max(-16,Number(input.value)||0));input.value=p[j];replaceMesh();statusStats();};row.append(input);
    });
    const del=element('button',{textContent:'−',disabled:s.points.length<=2});del.onclick=()=>{s.points.splice(i,1);pointRows();replaceMesh();statusStats();};row.append(del);return row;
  }));
}
let profileScale=1,dragPoint=-1;
function drawProfile(keepScale=false){
  const canvas=$('profile'),c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  if(!keepScale)profileScale=Math.min(w,h)*.44/Math.max(1,...s.points.flatMap(p=>[Math.abs(p[0]),Math.abs(p[1])]));
  c.clearRect(0,0,w,h);c.strokeStyle='#345448';c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.moveTo(w/2,0);c.lineTo(w/2,h);c.stroke();
  const screen=s.points.map(([x,y])=>[w/2+x*profileScale,h/2-y*profileScale]);
  c.strokeStyle='#88dcb0';c.lineWidth=2;c.beginPath();screen.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
  for(const [x,y] of screen){c.fillStyle='#beffcf';c.beginPath();c.arc(x,y,6,0,Math.PI*2);c.fill();}
}
function profileXY(e){const c=$('profile'),r=c.getBoundingClientRect();return [(e.clientX-r.left)/r.width*c.width,(e.clientY-r.top)/r.height*c.height];}
$('profile').onpointerdown=e=>{
  if(!['spline','loft','lathe'].includes(s.form))return;
  const c=$('profile'),[x,y]=profileXY(e);
  let nearest=18;dragPoint=-1;s.points.forEach(([px,py],i)=>{const d=Math.hypot(x-c.width/2-px*profileScale,y-c.height/2+py*profileScale);if(d<nearest){nearest=d;dragPoint=i;}});
  if(dragPoint>=0){record();c.setPointerCapture(e.pointerId);}
};
$('profile').onpointermove=e=>{
  if(dragPoint<0)return;const c=$('profile'),[x,y]=profileXY(e),snap=n=>Math.max(-16,Math.min(16,Math.round(n*100)/100));
  s.points[dragPoint][0]=snap((x-c.width/2)/profileScale);s.points[dragPoint][1]=snap((c.height/2-y)/profileScale);drawProfile(true);replaceMesh();statusStats();
};
$('profile').onpointerup=$('profile').onpointercancel=()=>{if(dragPoint>=0){dragPoint=-1;pointRows();}};
$('meshRecipe').onchange=()=>{
  const presets={shock:['lathe',[[.01,-.12,0],[.85,-.13,0],[1.4,0,0],[.9,.1,0],[.01,.09,0]]],ribbon:['loft',[[-1,-.7,0],[-.5,.1,.4],[.45,.5,-.3],[1,.7,0]]],jet:['spline',[[0,-1,0],[.2,-.3,.1],[-.3,.45,.3],[0,1,.7]]]};
  const p=presets[$('meshRecipe').value];if(!p)return;s.form=p[0];s.points=p[1];s.modifiers=[];sync();
};
function modifierRows(){
  const refresh=()=>{replaceMesh();statusStats();};
  $('modifiers').replaceChildren(...s.modifiers.map((m,i)=>{
    const row=element('div',{className:'line'}),sel=element('select');
    options(sel,[['twist','비틀기'],['taper','테이퍼'],['bend','굽힘'],['height','높이']]);sel.value=m.type;
    sel.onchange=()=>{m.type=sel.value;refresh();};
    const amount=element('input',{type:'number',min:-4,max:4,step:.1,value:m.amount});amount.style.width='68px';
    amount.onchange=()=>{m.amount=Math.min(4,Math.max(-4,Number(amount.value)||0));amount.value=m.amount;refresh();};
    const remove=element('button',{textContent:'삭제'});remove.onclick=()=>{s.modifiers.splice(i,1);modifierRows();refresh();};
    row.append(String(i+1),sel,amount,remove);return row;
  }));
}
$('addMod').onclick=()=>{if(s.modifiers.length>=12)return tell('최대 12개 변형 노드입니다.');s.modifiers.push({type:'twist',amount:.8});modifierRows();replaceMesh();statusStats();};
function sync(){
  $('budget').value=s.budget;
  $('fps').value=Number((s.frames/s.seconds).toFixed(2));$('columns').value=s.columns??0;
  for(const id of ['outputHeight','sdf','aa','padding','metallic'])$(id).value=s[id];
  for(const key of [...Object.keys(ranges),'color','size','form','material'])$(key).value=s[key];
  $('form').querySelector('[value=import]').disabled=!s.imported;nodeRows();pointRows();modifierRows();loadSprite(s.sprite);setEmitter();replaceMesh();switchMode(mode);
}
for(const [key,[min,max,int]] of Object.entries(ranges)){
  $(key).onchange=()=>{let value=Math.min(max,Math.max(min,Number($(key).value)||min));s[key]=int?Math.round(value):value;$(key).value=s[key];dirty=true;
    if(['radius','segments'].includes(key))replaceMesh(); else if(activeShape==='fracture'&&['pieces','seed','seconds'].includes(key))replaceMesh(true);
    if(['count','dot','seed'].includes(key))setEmitter();$('fps').value=Number((s.frames/s.seconds).toFixed(2));statusStats();
  };
}
for(const key of ['color','size','material','form'])$(key).onchange=()=>{s[key]=key==='size'?Number($(key).value):$(key).value;dirty=true;if(key==='form')replaceMesh();if(key==='material')setEmitter();statusStats();};
options($('recipe'),Object.keys(recipes).map(n=>[n,n]));$('recipe').onchange=()=>{s.nodes=recipe($('recipe').value);nodeRows();dirty=true;statusStats();};
$('vary').onclick=()=>{s.seed=Math.floor(Math.random()*999999);$('seed').value=s.seed;
  for(const n of s.nodes)if(!n.keys.length)n.value=Math.min(64,Math.max(.05,n.value*(.75+Math.random()*.5)));nodeRows();setEmitter();dirty=true;};
$('addNode').onclick=()=>{if(s.nodes.length>=32)return tell('최대 32개 노드입니다.');s.nodes.push({op:'add',value:.5,a:s.nodes.length-1,b:0,keys:[]});nodeRows();dirty=true;statusStats();};
$('dissolve').onclick=()=>{const i=s.nodes.length;if(i>30)return tell('디졸브에는 빈 노드 두 개가 필요합니다.');s.nodes.push({op:'noise',value:7,a:0,b:0,keys:[]},{op:'dissolve',value:0,a:i-1,b:i,keys:[[0,0],[1,1]]});nodeRows();dirty=true;statusStats();};
$('addPoint').onclick=()=>{if(s.points.length>=32)return;s.points.push(s.points.at(-1).map((v,i)=>i===1?Math.min(16,v+.3):v));pointRows();replaceMesh();statusStats();};
$('wire').onchange=()=>{solid.wireframe=$('wire').checked;};
$('fracture').onclick=()=>{try{replaceMesh(true);time=0;setPlay(true);statusStats();tell(parts.length+'개 조각을 생성했습니다.');}catch(e){tell(e.message);}};
$('meshFile').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;const g=await loadMesh(file);
  if(g.attributes.position.count>600000)throw Error('정점 60만 개 이하 메시를 선택하세요.');
  s.imported={pos:Array.from(g.attributes.position.array),uv:Array.from(g.attributes.uv.array),normal:Array.from(g.attributes.normal.array)};g.dispose();s.form='import';sync();tell(file.name+' 메시를 가져왔습니다.');}catch(err){tell(err.message);}e.target.value='';};
$('sprite').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5e6)throw Error('5 MB 이하 PNG, JPEG, WebP를 선택하세요.');
  const reader=new FileReader();reader.onload=()=>{s.sprite=reader.result;loadSprite(s.sprite);};reader.readAsDataURL(file);}catch(err){tell(err.message);}e.target.value='';};
$('saveProject').onclick=()=>download('ember-workbench.json',JSON.stringify(projectData()));
$('assetList').onchange=()=>{assets[active].state=s;active=Number($('assetList').value);s=assets[active].state;sync();assetList();};
$('assetName').onchange=()=>{assets[active].name=$('assetName').value.trim()||'자산';assetList();};
for(const id of ['cloneAsset','newAsset'])$(id).onclick=()=>{
  if(assets.length>=32)return tell('프로젝트당 최대 32개 자산입니다.');
  assets[active].state=s;const previous=assets[active];s=id==='cloneAsset'?structuredClone(s):defaults();
  active=assets.length;assets.push({name:id==='cloneAsset'?previous.name+' 사본':'연구 '+(active+1),state:s});sync();assetList();
};
$('undoEdit').onclick=()=>historyMove(past,future);$('redoEdit').onclick=()=>historyMove(future,past);
document.addEventListener('change',e=>{if(e.target.closest('aside')&&!['channel','tiles','wire'].includes(e.target.id))record();},true);
document.addEventListener('click',e=>{if(e.target.closest('aside button')&&e.target.id!=='fracture')record();},true);
$('columns').onchange=()=>{s.columns=Number($('columns').value);};
$('fps').onchange=()=>{const fps=Math.max(.25,Math.min(240,Number($('fps').value)||8));s.seconds=Math.min(8,Math.max(.2,s.frames/fps));$('seconds').value=s.seconds;$('fps').value=Number((s.frames/s.seconds).toFixed(2));if(activeShape==='fracture')replaceMesh(true);};
$('channel').onchange=$('tiles').onchange=()=>{dirty=true;};
$('loop').onchange=()=>{playDirection=1;};
$('reference').onclick=()=>{reference=textureAt(160,time);$('compare').disabled=false;tell('현재 프레임을 비교 기준으로 보관했습니다.');};
$('compare').onclick=()=>{comparing=!comparing;sheetView=false;$('compare').setAttribute('aria-pressed',comparing);$('showSheet').textContent='시트 보기';dirty=true;};
$('showSheet').onclick=()=>{setPlay(false);sheetView=!sheetView;if(sheetView){comparing=false;$('compare').setAttribute('aria-pressed',false);}$('showSheet').textContent=sheetView?'프레임 보기':'시트 보기';dirty=true;};
for(const id of ['outputHeight','sdf','aa','padding','metallic'])$(id).onchange=()=>{
  s[id]=id==='metallic'?Math.max(0,Math.min(1,Number($(id).value)||0)):Number($(id).value);
  $(id).value=s[id];
};
$('budget').onchange=()=>{s.budget=Math.max(1,Math.min(1000000,Math.round(Number($('budget').value)||10000)));$('budget').value=s.budget;statusStats();};
$('openProject').onclick=()=>$('projectFile').click();
$('projectFile').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>90e6)throw Error('프로젝트가 너무 큽니다.');const next=JSON.parse(await f.text());record();applyProject(next);tell('프로젝트를 불러왔습니다.');}catch(err){tell(err.message);}e.target.value='';};
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode));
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
$('atlasPack').onclick=()=>$('packFiles').click();$('atlasSplit').onclick=()=>$('splitFile').click();
$('packFiles').onchange=e=>imageFiles(e.target,async(images,files)=>{
  const cols=Math.min(images.length,s.columns||Math.ceil(Math.sqrt(images.length))),rows=Math.ceil(images.length/cols);
  const w=Math.max(...images.map(i=>i.width)),h=Math.max(...images.map(i=>i.height));
  if(cols*w>8192||rows*h>8192)throw Error('한 변이 8192px를 넘습니다. 입력 크기를 줄이세요.');
  const c=document.createElement('canvas');c.width=cols*w;c.height=rows*h;
  const layout=images.map((image,i)=>{
    const x=i%cols*w,y=Math.floor(i/cols)*h;c.getContext('2d').drawImage(image,x,y);
    return {name:files[i].name,x,y,width:image.width,height:image.height};
  });
  download('ember-atlas.zip',zip({'atlas.png':new Uint8Array(await (await png(c)).arrayBuffer()),'atlas.json':jsonBytes({columns:cols,rows,layout})}));
});
$('splitFile').onchange=e=>imageFiles(e.target,async([image])=>{
  const cols=Math.min(s.frames,s.columns||Math.ceil(Math.sqrt(s.frames))),rows=Math.ceil(s.frames/cols);
  if(image.width%cols||image.height%rows)throw Error('시트 크기를 열·행 수로 균등하게 나눌 수 없습니다.');
  const c=document.createElement('canvas');c.width=image.width/cols;c.height=image.height/rows;
  const ctx=c.getContext('2d'),files={};
  for(let i=0;i<s.frames;i++){ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(image,(i%cols)*c.width,Math.floor(i/cols)*c.height,c.width,c.height,0,0,c.width,c.height);files['frame-'+String(i).padStart(3,'0')+'.png']=new Uint8Array(await (await png(c)).arrayBuffer());}
  download('ember-frames.zip',zip(files));
});
$('batch').onclick=async()=>{
  if(busy)return;busy=true;setPlay(false);
  const panels=document.querySelectorAll('main,nav,header');panels.forEach(p=>p.inert=true);
  try{
    const project=projectData(),files={'project.json':jsonBytes(project)};
    for(let i=0;i<project.assets.length;i++){
      const a=project.assets[i],settings=a.state,w=settings.size,h=settings.outputHeight||w;
      const dir=String(i+1).padStart(2,'0')+'-'+a.name.replace(/[^\p{L}\p{N}_-]+/gu,'_')+'/';
      const image=finalTexture(settings,w,h,0,true);
      files[dir+'texture.png']=encodePng({width:w,height:h,channels:4,data:new Uint8Array(image.buffer)});
      const g=deform(settings.form==='import'?importedGeometry(settings):geometry(settings),settings.modifiers);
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
function finalTexture(settings,w,h,t,finish){
    const aa=settings.aa,src=renderTexture(settings,w*aa,t,h*aa);
    let result=src;
    if(aa===2){result=new Uint8ClampedArray(w*h*4);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let c=0;c<4;c++){
        const i=((2*y)*(w*2)+2*x)*4+c;result[(y*w+x)*4+c]=(src[i]+src[i+4]+src[i+8*w]+src[i+8*w+4])/4;
      }
    }
    return finish?finishPixels(result,w,h,settings):result;
}
async function asset(){
  const format=$('format').value,name='ember-'+mode;
  const w=s.size,h=mode==='texture'?(s.outputHeight||w):w;
  function pixels(t,finish=true){
    return mode==='texture'?finalTexture(s,w,h,t,finish):frame(w,t).getContext('2d').getImageData(0,0,w,h).data;
  }
  const pngBytes=(data,width=w,height=h)=>encodePng({width,height,channels:4,data:new Uint8Array(data.buffer,data.byteOffset,data.byteLength)});
  if(format==='pbr'){
    const source=pixels(time,false),maps=materialMaps(source,w,h,s.metallic);
    const files={'base.png':pngBytes(finishPixels(source,w,h,{sdf:0,padding:s.padding}))};
    for(const [name,rgba] of Object.entries(maps))files[name+'.png']=pngBytes(rgba);
    download('ember-pbr.zip',zip(files));return;
  }
  if(['fracture','mesh'].includes(mode)){
    if(mode==='fracture'&&activeShape!=='fracture'){replaceMesh(true);statusStats();}
    const data=await meshFile(parts,solid,format,s.frames,s.seconds);download(name+'.'+(format==='vat'?'zip':format),data);return;
  }
  if(format==='settings'){download(name+'.json',jsonBytes({schema:'ember-emitter-v1',count:s.count,spread:s.spread,size:s.dot,blend:s.material,seconds:s.seconds,seed:s.seed}));return;}
  if(['sheet','unity','unreal'].includes(format)){
    const cols=Math.min(s.frames,s.columns||Math.ceil(Math.sqrt(s.frames))),rows=Math.ceil(s.frames/cols),sw=cols*w,sh=rows*h;
    if(sw>8192||sh>8192)throw Error('시트 한 변은 최대 8192px입니다.');
    const sheet=new Uint8Array(sw*sh*4);
    for(let i=0;i<s.frames;i++){const src=pixels(i/s.frames),x=i%cols*w,y=Math.floor(i/cols)*h;
      for(let j=0;j<h;j++)sheet.set(src.subarray(j*w*4,(j+1)*w*4),((y+j)*sw+x)*4);
      tell((i+1)+' / '+s.frames+' 프레임');await new Promise(ok=>setTimeout(ok,0));}
    const files={'sheet.png':pngBytes(sheet,sw,sh),'sheet.json':jsonBytes({columns:cols,rows,frames:s.frames,frameWidth:w,frameHeight:h,fps:s.frames/s.seconds,order:'left-to-right, top-to-bottom',seconds:s.seconds,count:s.count,seed:s.seed,spread:s.spread,size:s.dot,blend:s.material})};
    if(format==='unity')files['Editor/EmberSheetImporter.cs']=new TextEncoder().encode(unityImporter);
    if(format==='unreal')files['import_sheet.py']=new TextEncoder().encode(unrealImporter);
    download(name+'-'+format+'.zip',zip(files));return;
  }
  const result=pixels(time);download(name+'.'+format,format==='png'?pngBytes(result):await encodeImage(result,w,format,h));
}
$('saveAsset').onclick=async()=>{if(busy)return;busy=true;setPlay(false);document.querySelector('main').inert=true;document.querySelector('nav').inert=true;document.querySelector('header').inert=true;
  try{await asset();tell('내보내기 파일을 생성했습니다.');}catch(e){tell('출력 실패 · '+e.message);}
  finally{busy=false;document.querySelectorAll('main,nav,header').forEach(e=>e.inert=false);dirty=true;}
};
const selectedFields=new WeakMap();
sync();assetList();let last=performance.now(),lastTexture=0;requestAnimationFrame(update);

