// Layer-local profile editor. Dragging a knot commits one history entry.
globalThis.installProfile=function({layer,change,begin,finish,requestDraw}){
 const M=EmberModel,W=EmberWave,root=document.createElement('details');
 root.id='profile';
 root.innerHTML=`<summary>Profile Curve</summary>
 <div class="fields">
  <div class="curve-tools">
   <select aria-label="커브 프리셋"></select>
   <button type="button" title="선택한 점 삭제" aria-label="선택한 점 삭제">−</button>
   <button type="button" title="기본 커브로 초기화" aria-label="커브 초기화">↺</button>
  </div>
  <div class="curve-flips">
   <button type="button" id="profile-flip-x" title="입력 방향 뒤집기">↔ 좌우 반전</button>
   <button type="button" id="profile-flip-y" title="출력 밝기 뒤집기">↕ 상하 반전</button>
  </div>
  <svg viewBox="-6 -6 252 122" tabindex="0" aria-label="커브 편집기. 클릭하여 추가, 끌어서 이동, Delete로 삭제"></svg>
  <div class="curve-coords">
   <label>X<input type="number" min="0" max="1" step=".001" aria-label="커브 X"></label>
   <label>Y<input type="number" min="0" max="1" step=".001" aria-label="커브 Y"></label>
  </div>
  <small></small>
 </div>`;
 document.getElementById('wave-groups').before(root);
 const svg=root.querySelector('svg'),sel=root.querySelector('select');
 const [remove,reset]=root.querySelectorAll('.curve-tools button'),[xBox,yBox]=root.querySelectorAll('input');
 for(const name of Object.keys(W.profiles))sel.add(new Option(name,name));
 const custom=new Option('Custom','custom');custom.disabled=true;sel.add(custom);
 const blend=document.querySelector('[data-page="0"]>details');
 let wasOpen=blend.open,selected=0,drag=null,lastWave=null;
 const points=()=>layer().profile??W.profiles[M.defaultProfile(layer())];
 const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
 function paint(){
  const pts=points(),samples=W.curve(pts);
  const preset=Object.keys(W.profiles).find(k=>JSON.stringify(pts)===JSON.stringify(W.profiles[k]));
  sel.value=preset||'custom';
  selected=clamp(selected,0,pts.length-1);
  const xy=pts[selected];
  remove.disabled=xBox.disabled=selected===0||selected===pts.length-1;
  xBox.value=+xy[0].toFixed(3);yBox.value=+xy[1].toFixed(3);
  const path=Array.from(samples,(v,i)=>(i?'L':'M')+(240*i/255).toFixed(2)+' '+(110-110*v/255).toFixed(2)).join('');
  svg.innerHTML='<path fill="#4778b83d" d="'+path+'L240 110H0Z"/><path fill="none" stroke="#91c6ff" stroke-width="2" d="'+path+'"/>'+
   pts.map(([x,y],i)=>'<circle data-knot="'+i+'" cx="'+240*x+'" cy="'+110*(1-y)+'" r="4.5" stroke="#171717" fill="'+(i===selected?'#ffae51':'white')+'"/>').join('');
 }
 function storePoint(i,x,y){
  const pts=points().map(pair=>pair.slice());
  const first=i===0,last=i===pts.length-1;
  pts[i]=[first?0:last?1:clamp(x,pts[i-1][0]+.003,pts[i+1][0]-.003),clamp(y,0,1)];
  layer().profile=pts;
 }
 function coords(event){
  const pt=new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
  return [clamp(pt.x/240,0,1),clamp(1-pt.y/110,0,1)];
 }
 svg.onpointerdown=e=>{
  if(e.button!==0||drag!==null)return;
  e.preventDefault();svg.focus({preventScroll:true});
  const [x,y]=coords(e),pts=points();
  let i=Number(e.target.dataset.knot);
  if(!Number.isInteger(i))i=pts.findIndex(p=>Math.abs(p[0]-x)<.012);
  if(i===-1&&pts.length>=16)return;
  begin();
  if(i===-1){
   const next=pts.map(p=>p.slice());
   i=pts.findIndex(p=>p[0]>x);
   next.splice(i,0,[x,y]);layer().profile=next;requestDraw();
  }
  selected=i;drag=e.pointerId;svg.setPointerCapture(drag);paint();
 };
 svg.onpointermove=e=>{
  if(e.pointerId!==drag)return;
  storePoint(selected,...coords(e));paint();requestDraw();
 };
 svg.onlostpointercapture=e=>{
  if(e.pointerId!==drag)return;
  drag=null;finish();paint();
 };
 remove.onclick=()=>change(()=>{
  if(remove.disabled)return;
  layer().profile=points().filter((p,i)=>i!==selected);selected--;
 });
 svg.onkeydown=e=>{
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();remove.click();}
 };
 for(const axis of ['x','y']){
  root.querySelector('#profile-flip-'+axis).onclick=()=>change(()=>{
   const next=W.flip(points(),axis);
   if(axis==='x')selected=next.length-1-selected;
   layer().profile=next;
  });
 }
 reset.onclick=()=>change(()=>{delete layer().profile;selected=0;});
 sel.onchange=()=>change(()=>{layer().profile=M.clone(W.profiles[sel.value]);selected=0;});
 for(const box of [xBox,yBox])box.onchange=()=>{
  if(Number.isFinite(box.valueAsNumber))change(()=>storePoint(selected,+xBox.value,+yBox.value));
  else paint();
 };
 return ()=>{
  const wave=M.hasSection(layer());
  if(lastWave!==wave){if(wave){wasOpen=blend.open;blend.open=false;}else if(lastWave)blend.open=wasOpen;
   root.open=wave;selected=0;lastWave=wave;}
  root.querySelector('small').textContent=(wave?'X 단면 · Y 밝기':'X 입력 밝기 · Y 출력 밝기')+'  /  클릭으로 점 추가';
  paint();
 };
};
