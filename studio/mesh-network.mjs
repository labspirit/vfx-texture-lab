import {meshOps,nodeParams} from './mesh-ops.mjs';
import {editableLine,lineEditor,removeMeshNode} from './network-edit.mjs';
import {drawGraph} from './graph.mjs';
import {importNative,mesh as generators} from './native-project.mjs';
import {assetGeometry,meshGraph} from './combine.mjs';
export function bakeNetwork(state){
  const net=state.meshNetwork;
  const mesh=meshGraph(net.graph,n=>{
    if(!Object.hasOwn(generators,n.gen?.split('.')[1])||!n.gen.startsWith('mesh.'))throw Error('메시 생성기 오류');
    const leaf=importNative({format:'maxvfx-project',assets:[{generator:n.gen,params:n.params}],meshes:net.meshes});
    return assetGeometry(leaf.assets[0].state);
  });
  state.imported=mesh;state.form='import';
}
const ports=op=>Object.keys(meshOps[op].inputs);
export function networkEditor(root,inspector,state,selected,select,change,move){
  const g=state.meshNetwork.graph,idx=new Map(g.nodes.map((n,i)=>[n.id,i]));
  const left=Math.min(0,...g.nodes.map(n=>n.x||0))-12,top=Math.min(0,...g.nodes.map(n=>n.y||0))-12;
  const view=g.nodes.map(n=>{const row={op:n.op,xy:[(n.x||0)-left,(n.y||0)-top]};for(const k of ports(n.op))row[k]=idx.get(g.links.find(l=>l.to===n.id&&l.input===k)?.from);return row;});
  drawGraph(root,view,op=>meshOps[op].label,(a,b,k)=>{
    if(a===b||g.nodes[a].op==='m.output')return;
    change(graph=>{const from=g.nodes[a].id,to=g.nodes[b].id;
      const seen=new Set(),stack=[to];while(stack.length){const u=stack.pop();if(u===from)throw Error('순환 연결입니다.');if(!seen.has(u)){seen.add(u);stack.push(...graph.links.filter(l=>l.from===u).map(l=>l.to));}}
      graph.links=graph.links.filter(l=>l.to!==to||l.input!==k);graph.links.push({id:crypto.randomUUID(),from,to,input:k});});
  },(i,xy)=>move(g.nodes[i].id,[xy[0]+left,xy[1]+top]),i=>select(g.nodes[i].id),n=>ports(n.op));
  const n=g.nodes.find(n=>n.id===selected)||g.nodes[0];inspector.replaceChildren();
  const label=(name,input)=>{const l=document.createElement('label');l.textContent=name;l.append(input);inspector.append(l);};
  const heading=document.createElement('strong');heading.textContent=meshOps[n.op].label;inspector.append(heading);
  const downstream=new Set([n.id]);
  const pending=[n.id];while(pending.length){const id=pending.pop();for(const edge of g.links)if(edge.from===id&&!downstream.has(edge.to)){downstream.add(edge.to);pending.push(edge.to);}}
  for(const [port,type] of Object.entries(meshOps[n.op].inputs)){
    const sel=document.createElement('select');sel.dataset.port=port;sel.add(new Option('연결 없음',''));
    for(const other of g.nodes)if(!downstream.has(other.id)&&meshOps[other.op].out===type&&other.op!=='m.output'){
      sel.add(new Option((idx.get(other.id)+1)+' '+meshOps[other.op].label,other.id));
    }
    sel.value=g.links.find(l=>l.to===n.id&&l.input===port)?.from||'';
    sel.onchange=()=>change(graph=>{graph.links=graph.links.filter(l=>l.to!==n.id||l.input!==port);
      if(sel.value)graph.links.push({id:crypto.randomUUID(),from:sel.value,to:n.id,input:port});});
    label(port+' 입력',sel);
  }
  const defs=meshOps[n.op].fields;const values=nodeParams(n);
  function edit(fn){change(graph=>fn(graph.nodes.find(v=>v.id===n.id)));}
  if(n.op==='m.gen'){
    const gen=n.op==='m.gen',sel=document.createElement('select');
    for(const key of gen?Object.keys(generators).filter(k=>k!=='imported'||n.gen==='mesh.imported'):['subtract','union','intersect'])sel.add(new Option(key,key));
    sel.value=gen?n.gen.slice(5):n.params.op||'subtract';sel.onchange=()=>edit(node=>{if(gen)node.gen='mesh.'+sel.value;else node.params.op=sel.value;});label(gen?'생성기':'연산',sel);
  }
  for(const [key,base] of Object.entries(defs)){
    const control=document.createElement(Array.isArray(base)?'select':'input');
    if(Array.isArray(base)){for(const option of base)control.add(new Option(option,option));control.value=values[key];}
    else if(typeof base==='boolean'){control.type='checkbox';control.checked=values[key];}
    else{control.type=typeof base==='number'?'number':'text';control.step='any';control.value=values[key];}
    control.dataset.field=key;
    control.onchange=()=>{const value=control.type==='number'?control.valueAsNumber:control.type==='checkbox'?control.checked:control.value;
      if(typeof value==='number'&&!Number.isFinite(value))return;edit(node=>{(node.params??={})[key]=value;});};
    label(meshFieldLabels[key]||key,control);
  }
  const button=(title,click)=>{const b=document.createElement('button');b.textContent=title;b.onclick=click;inspector.append(b);};
  if(n.op==='m.line')lineEditor(inspector,n,edit);
  else if(meshOps[n.op].out==='spline'&&!ports(n.op).length)button('편집 가능한 라인으로 변환',()=>edit(node=>Object.assign(node,editableLine(node))));
  if(n.op!=='m.output')button('선택 노드 삭제',()=>change(graph=>removeMeshNode(graph,n.id)));
}

const meshFieldLabels={length:'길이',width:'폭',height:'높이',depth:'깊이',radius:'반경',r1:'바깥 반경',r2:'안쪽 반경',sides:'면 수',corner:'모서리 반경',steps:'곡선 분할',plane:'작업 평면',segments:'분할',amount:'돌출량',turns:'회전 수',points:'별 꼭짓점',thickness:'두께',degrees:'회전 각도',axisOffset:'축 이동',axisAngle:'축 기울기',shapeSteps:'단면 분할',pathSteps:'경로 분할',section:'단면 모양',shape2At:'모프 완료 위치',capStart:'시작 뚜껑',capEnd:'끝 뚜껑',outer:'바깥 두께',inner:'안쪽 두께',axis:'축',rot:'회전',m_twistAngle:'비틀기 각도',m_bendAngle:'굽힘 각도',m_taperAmount:'테이퍼 강도'};
