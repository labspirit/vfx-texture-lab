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
const ports=op=>op==='m.gen'?[]:op==='m.merge'?['a','b','c','d']:op==='m.boolean'?['a','b']:['in'];
export function networkEditor(root,inspector,state,selected,select,change,move){
  const g=state.meshNetwork.graph,idx=new Map(g.nodes.map((n,i)=>[n.id,i])),names={'m.gen':'메시 생성','m.xform':'이동·회전·크기','m.merge':'메시 합치기','m.boolean':'불리언','m.output':'최종 메시'};
  const left=Math.min(0,...g.nodes.map(n=>n.x||0))-12,top=Math.min(0,...g.nodes.map(n=>n.y||0))-12;
  const view=g.nodes.map(n=>{const row={op:n.op,xy:[(n.x||0)-left,(n.y||0)-top]};for(const k of ports(n.op))row[k]=idx.get(g.links.find(l=>l.to===n.id&&l.input===k)?.from);return row;});
  drawGraph(root,view,op=>names[op]||op,(a,b,k)=>{
    if(a===b||g.nodes[a].op==='m.output')return;
    change(graph=>{const from=g.nodes[a].id,to=g.nodes[b].id;
      const seen=new Set(),stack=[to];while(stack.length){const u=stack.pop();if(u===from)throw Error('순환 연결입니다.');if(!seen.has(u)){seen.add(u);stack.push(...graph.links.filter(l=>l.from===u).map(l=>l.to));}}
      graph.links=graph.links.filter(l=>l.to!==to||l.input!==k);graph.links.push({id:crypto.randomUUID(),from,to,input:k});});
  },(i,xy)=>move(g.nodes[i].id,[xy[0]+left,xy[1]+top]),i=>select(g.nodes[i].id),n=>ports(n.op));
  const n=g.nodes.find(n=>n.id===selected)||g.nodes[0];inspector.replaceChildren();
  const label=(name,input)=>{const l=document.createElement('label');l.textContent=name;l.append(input);inspector.append(l);};
  const defs=n.op==='m.xform'?{mx:0,my:0,mz:0,rx:0,ry:0,rz:0,s:1,sx:1,sy:1,sz:1}:n.op==='m.gen'?{width:2,height:2,depth:2,radius:.32,segAround:32,seed:21}:{};
  function edit(fn){change(graph=>fn(graph.nodes.find(v=>v.id===n.id)));}
  if(n.op==='m.gen'||n.op==='m.boolean'){
    const gen=n.op==='m.gen',sel=document.createElement('select');
    for(const key of gen?Object.keys(generators).filter(k=>k!=='imported'||n.gen==='mesh.imported'):['subtract','union','intersect'])sel.add(new Option(key,key));
    sel.value=gen?n.gen.slice(5):n.params.op||'subtract';sel.onchange=()=>edit(node=>{if(gen)node.gen='mesh.'+sel.value;else node.params.op=sel.value;});label(gen?'생성기':'연산',sel);
  }
  for(const [k,base] of Object.entries(defs)){
    const input=document.createElement('input');input.type='number';input.step='any';input.value=n.params?.[k]??base;
    input.onchange=()=>{if(Number.isFinite(input.valueAsNumber))edit(node=>node.params[k]=input.valueAsNumber);};label(k,input);
  }
}
