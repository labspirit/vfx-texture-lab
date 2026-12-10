import {meshOps,nodeParams} from './mesh-ops.mjs';
import {makeSpline} from './network-splines.mjs';

const uuid=()=>crypto.randomUUID();
export function insertMeshNode(graph,op,selected){
  const spec=meshOps[op],output=graph.nodes.find(n=>n.op==='m.output');
  const current=graph.links.find(l=>l.to===output.id&&l.input==='in');
  const selection=graph.nodes.find(n=>n.id===selected&&n.op!=='m.output');
  function add(kind){
    if(graph.nodes.length>=64)throw Error('메시 그래프 최대 64개 노드');
    const i=graph.nodes.length,n={id:uuid(),op:kind,x:30+(i%4)*155,y:35+Math.floor(i/4)*105,params:{}};
    if(kind==='m.gen')n.gen='mesh.sphere';
    graph.nodes.push(n);return n;
  }
  const n=add(op);
  const wire=(a,b,k)=>graph.links.push({id:uuid(),from:a.id,to:b.id,input:k});
  const selectedCurve=selection&&meshOps[selection.op].out==='spline'?selection:null;
  const selectedMesh=selection&&meshOps[selection.op].out==='mesh'?selection:graph.nodes.find(n=>n.id===current?.from);
  if(spec.inputs.path){wire(selectedCurve||add('m.line'),n,'path');if(op==='m.loft')wire(add('m.circle'),n,'shape');}
  else if(spec.inputs.in==='spline')wire(selectedCurve||add(op==='m.lathe'?'m.line':'m.rect'),n,'in');
  else if(op==='m.attach')wire(selectedCurve||add('m.circle'),n,'a');
  else if(spec.inputs.in==='mesh')wire(selectedMesh||add('m.gen'),n,'in');
  else if(op==='m.merge'||op==='m.boolean'){
    wire(selectedMesh||add('m.gen'),n,'a');
    if(op==='m.boolean'){const tool=add('m.gen');tool.gen='mesh.box';tool.params={width:.65,height:.65,depth:.65};wire(tool,n,'b');}
  }
  if(spec.out==='mesh'&&op!=='m.gen'){
    if(current)current.from=n.id;else wire(n,output,'in');
  }
  return n.id;
}
export function removeMeshNode(graph,id){
  const n=graph.nodes.find(n=>n.id===id);
  if(!n||n.op==='m.output')throw Error('최종 메시 출력은 유지해야 합니다.');
  const inputs=graph.links.filter(l=>l.to===id),byId=new Map(graph.nodes.map(n=>[n.id,n]));
  const replacement=inputs.find(l=>meshOps[byId.get(l.from).op].out===meshOps[n.op].out)?.from;
  const downstream=graph.links.filter(l=>l.from===id);
  graph.links=graph.links.filter(l=>l.from!==id&&l.to!==id);
  if(replacement)for(const l of downstream)graph.links.push({...l,from:replacement});
  graph.nodes=graph.nodes.filter(n=>n.id!==id);
}
export function editableLine(node){
  const paths=makeSpline(node.op,nodeParams(node),{});
  const knots=paths.map(({closed,points})=>[closed?1:0,points.map(q=>[q.x,q.y,q.z,'c'])]);
  return {...node,op:'m.line',params:{spline:JSON.stringify(knots),steps:4,plane:paths[0].plane}};
}
const entry=(tag,props={})=>Object.assign(document.createElement(tag),props);
export function lineEditor(root,n,commit){
  const paths=JSON.parse(n.params.spline||'[[0,[[-0.5,0,0,"c"],[0.5,0,0,"c"]]]]');
  let pathIndex=Math.min(Number(root.dataset.path)||0,paths.length-1),index=0;
  const choices=entry('select',{ariaLabel:'편집할 스플라인'}),knots=entry('select',{ariaLabel:'편집할 정점'});
  const fields=entry('div'),canvas=entry('canvas',{width:280,height:160,title:'정점 또는 베지어 핸들을 끌어 편집'});
  canvas.style.cssText='width:100%;height:160px;background:#16181d;touch-action:none';
  paths.forEach((_,i)=>choices.add(new Option('경로 '+(i+1),i)));choices.value=pathIndex;
  const save=()=>commit(node=>{node.params.spline=JSON.stringify(paths);});
  const btn=(name,fn)=>entry('button',{textContent:name,onclick:fn});
  function render(){
    const [closed,points]=paths[pathIndex];index=Math.min(index,points.length-1);const k=points[index],plane=n.params.plane||'xy';
    const axes=plane==='xz'?[0,2]:plane==='yz'?[1,2]:[0,1],xx=axes[0],yy=axes[1];
    knots.replaceChildren(...points.map((_,i)=>new Option('정점 '+(i+1),i)));knots.value=index;
    const projected=points.map(p=>[p[xx],p[yy]]),xs=projected.map(a=>a[0]),ys=projected.map(a=>a[1]),cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;
    const scale=Math.min(215/Math.max(.2,Math.max(...xs)-Math.min(...xs)),110/Math.max(.2,Math.max(...ys)-Math.min(...ys)));
    const xy=(a,b)=>[140+(a-cx)*scale,80-(b-cy)*scale];
    const ctx=canvas.getContext('2d');let drag;
    function redraw(){
      ctx.clearRect(0,0,280,160);ctx.strokeStyle='#b58cff';ctx.beginPath();
      const contour=makeSpline('m.line',{spline:JSON.stringify([paths[pathIndex]]),steps:8,plane},{})[0];contour.points.forEach((p,i)=>{const a=xy(p.getComponent(xx),p.getComponent(yy));if(i)ctx.lineTo(...a);else ctx.moveTo(...a);});if(closed)ctx.closePath();ctx.stroke();
      points.forEach((p,i)=>{const [x,y]=xy(p[xx],p[yy]);ctx.fillStyle=i===index?'#ff8a2a':'#d9dde4';ctx.fillRect(x-3,y-3,6,6);});
      if(k.length===10)for(const off of [4,7]){const a=xy(k[xx],k[yy]),b=xy(k[xx]+k[off+xx],k[yy]+k[off+yy]);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.strokeStyle='#65bfda';ctx.stroke();ctx.fillStyle='#65bfda';ctx.fillRect(b[0]-3,b[1]-3,6,6);}
    }
    const coords=e=>{const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*280/r.width,(e.clientY-r.top)*160/r.height];};
    canvas.onpointerdown=e=>{
      const [x,y]=coords(e),hits=points.map((p,i)=>({i,off:0,at:xy(p[xx],p[yy])}));
      if(k.length===10)for(const off of [4,7])hits.unshift({i:index,off,at:xy(k[xx]+k[off+xx],k[yy]+k[off+yy])});
      const hit=hits.sort((a,b)=>Math.hypot(a.at[0]-x,a.at[1]-y)-Math.hypot(b.at[0]-x,b.at[1]-y)).find(h=>Math.hypot(h.at[0]-x,h.at[1]-y)<9);
      if(hit){drag={...hit,original:points[hit.i].slice()};canvas.setPointerCapture(e.pointerId);}
    };
    canvas.onpointermove=e=>{if(!drag)return;const [x,y]=coords(e),p=points[drag.i],off=drag.off;
      p[off+xx]=(x-140)/scale+cx-(off?p[xx]:0);p[off+yy]=(80-y)/scale+cy-(off?p[yy]:0);
      if(off&&p[3]==='b'){const other=off===4?7:4,len=Math.hypot(...p.slice(other,other+3)),d=Math.hypot(...p.slice(off,off+3));if(d)for(let j=0;j<3;j++)p[other+j]=-p[off+j]*len/d;}drag.moved=true;redraw();};
    canvas.onpointerup=e=>{if(!drag)return;index=drag.i;root.dataset.knot=index;if(drag.moved)save();else render();drag=null;};
    canvas.onpointercancel=()=>{if(drag)points[drag.i]=drag.original;drag=null;render();};redraw();
    fields.replaceChildren();
    const type=entry('select',{ariaLabel:'정점 종류'});for(const [key,title] of [['c','코너'],['s','스무스'],['b','베지어'],['k','베지어 코너']])type.add(new Option(title,key));type.value=k[3];
    type.onchange=()=>{const next=type.value;if(['b','k'].includes(next)&&k.length<10){const left=points[Math.max(0,index-1)],right=points[Math.min(points.length-1,index+1)],d=[0,1,2].map(j=>(right[j]-left[j])/6);k.push(...d.map(x=>-x),...d);}if(['s','c'].includes(next))k.length=4;k[3]=next;save();};
    const loop=entry('input',{type:'checkbox',checked:!!closed}),lbl=entry('label',{textContent:'닫힌 경로'});loop.onchange=()=>{paths[pathIndex][0]=loop.checked?1:0;save();};lbl.append(loop);fields.append(type,lbl);
    for(const [offset,title] of [[0,'위치'],...(k.length===10?[[4,'들어오는 핸들'],[7,'나가는 핸들']]:[])]){
      const line=entry('div',{className:'meshCoords'});line.append(entry('small',{textContent:title}));
      for(let j=0;j<3;j++){const input=entry('input',{type:'number',step:.01,value:k[offset+j],ariaLabel:title+' '+'XYZ'[j]});input.onchange=()=>{if(!Number.isFinite(input.valueAsNumber))return;k[offset+j]=input.valueAsNumber;if(offset&&k[3]==='b'){const opposite=offset===4?7:4,len=Math.hypot(...k.slice(opposite,opposite+3)),d=Math.hypot(...k.slice(offset,offset+3));if(d)for(let a=0;a<3;a++)k[opposite+a]=-k[offset+a]*len/d;}save();};line.append(input);}fields.append(line);
    }
    fields.append(btn('정점 추가',()=>{if(points.length>=1024)return;const b=points[(index+1)%points.length];points.splice(index+1,0,[(k[0]+b[0])/2,(k[1]+b[1])/2,(k[2]+b[2])/2,'c']);root.dataset.knot=index+1;save();}),btn('정점 삭제',()=>{if(points.length<=(closed?3:2))return;points.splice(index,1);save();}));
  }
  index=Number(root.dataset.knot)||0;choices.onchange=()=>{root.dataset.path=pathIndex=Number(choices.value);root.dataset.knot=index=0;render();};knots.onchange=()=>{root.dataset.knot=index=Number(knots.value);render();};
  root.append(choices,knots,canvas,fields);render();
}
