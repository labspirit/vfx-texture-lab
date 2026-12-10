import {filters} from './filters.mjs';
import {compositeOps} from './texture.mjs';
import {multiOps} from './multi-texture.mjs';
export const texturePorts=n=>multiOps[n.op]?.ports||(compositeOps.has(n.op)?Object.hasOwn(filters,n.op)?['a']:['a','b']:[]);
export function connect(nodes,source,target,port){
  if(!nodes[source]||!nodes[target]||!texturePorts(nodes[target]).includes(port)||source===target)throw Error('서로 다른 노드의 출력과 연산 입력을 선택하세요.');
  if(source===nodes.length-1)throw Error('최종 출력은 다른 노드의 입력이 될 수 없습니다.');
  const refs=nodes.map(n=>Object.hasOwn(multiOps,n.op)?{...n.inputs}:Object.fromEntries(texturePorts(n).map(k=>[k,n[k]])));
  refs[target][port]=source;
  const order=[],done=new Set(),visiting=new Set();
  function visit(i){
    if(visiting.has(i))throw Error('이 연결은 순환을 만듭니다.');
    if(done.has(i))return;visiting.add(i);Object.values(refs[i]).forEach(visit);
    visiting.delete(i);done.add(i);order.push(i);
  }
  nodes.forEach((_,i)=>visit(i));const next=order.map(i=>nodes[i]);
  for(const i of order){
    const n=nodes[i],links=Object.fromEntries(Object.entries(refs[i]).map(([k,v])=>[k,order.indexOf(v)]));
    if(Object.hasOwn(multiOps,n.op))n.inputs=links;
    else{n.a=links.a??0;n.b=links.b??n.a;}
  }
  nodes.splice(0,nodes.length,...next);
}
export function drawGraph(root,nodes,names,onConnect,onMove,focus,ports=texturePorts){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  const coords=nodes.map((n,i)=>n.xy||[12+(i%3)*128,20+Math.floor(i/3)*76]);
  const width=Math.max(405,...coords.map(p=>p[0]+125)),height=Math.max(136,...coords.map((p,i)=>p[1]+Math.max(76,ports(nodes[i]).length*20+18)));
  svg.setAttribute('width',width);svg.setAttribute('height',height);root.replaceChildren(svg);
  function add(parent,name,attrs){const el=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);parent.append(el);return el;}
  let selected=-1,scale=Number(root.dataset.scale)||1;
  function zoom(){svg.style.width=width*scale+'px';svg.style.height=height*scale+'px';svg.setAttribute('viewBox','0 0 '+width+' '+height);root.dataset.scale=String(scale);}
  zoom();root.onwheel=e=>{if(!e.ctrlKey)return;e.preventDefault();scale=Math.min(2.5,Math.max(.5,scale*(e.deltaY<0?1.12:1/1.12)));zoom();};
  let pan;svg.onpointerdown=e=>{if(e.target!==svg)return;pan=[e.clientX,e.clientY,root.scrollLeft,root.scrollTop];svg.setPointerCapture(e.pointerId);};
  svg.onpointermove=e=>{if(pan){root.scrollLeft=pan[2]+pan[0]-e.clientX;root.scrollTop=pan[3]+pan[1]-e.clientY;}};
  svg.onpointerup=svg.onpointercancel=()=>{pan=null;};
  nodes.forEach((n,i)=>{for(const [k,port] of ports(n).entries()){const ref=Object.hasOwn(multiOps,n.op)?n.inputs?.[port]:n[port];if(!coords[ref])continue;
    const [sx,sy]=coords[ref],[x,y]=coords[i];add(svg,'path',{d:'M '+(sx+104)+' '+(sy+20)+' C '+(sx+138)+' '+(sy+20)+' '+(x-34)+' '+(y+12+20*k)+' '+x+' '+(y+12+20*k),fill:'none',stroke:'#909090','stroke-width':2});
  }});
  nodes.forEach((n,i)=>{
    const [x,y]=coords[i],g=add(svg,'g',{transform:'translate('+x+' '+y+')'});
    const body=add(g,'rect',{width:104,height:Math.max(44,ports(n).length*20+4),rx:5,fill:'#23272e',stroke:'#414853'});
    const tint=n.op==='output'||n.op==='m.output'?'#ff8a2a':n.op.startsWith('m.')?'#b58cff':compositeOps.has(n.op)?'#86b99d':'#4fb3ff';
    add(g,'rect',{x:1,y:1,width:102,height:3,rx:2,fill:tint,'pointer-events':'none'});
    const detail=add(g,'text',{x:12,y:36,fill:'#8a919d','font-size':9,'pointer-events':'none'});detail.textContent=n.op;
    const title=add(g,'text',{x:12,y:21,fill:'#eee','font-size':12,'pointer-events':'none'});title.textContent=(i+1)+' '+names(n.op);
    const pin=add(g,'circle',{cx:104,cy:20,r:6,fill:tint,tabindex:0,role:'button','aria-label':(i+1)+'번 출력'});
    const pick=()=>{svg.querySelectorAll('circle[data-out]').forEach(e=>e.setAttribute('stroke','none'));selected=i;pin.setAttribute('stroke','#fff');pin.setAttribute('stroke-width','4');};if(['output','out','m.output'].includes(n.op))pin.setAttribute('visibility','hidden');pin.dataset.out=i;pin.onclick=pick;
    let wire=null;
    pin.onpointerdown=e=>{e.stopPropagation();pick();pin.setPointerCapture(e.pointerId);wire=add(svg,'path',{fill:'none',stroke:'#ddd','stroke-width':2,'pointer-events':'none'});};
    pin.onpointermove=e=>{if(!wire)return;const r=svg.getBoundingClientRect(),u=(e.clientX-r.left)/scale,v=(e.clientY-r.top)/scale;wire.setAttribute('d','M '+(x+104)+' '+(y+20)+' Q '+(x+155)+' '+(y+20)+' '+u+' '+v);};
    pin.onpointerup=e=>{wire?.remove();wire=null;const dest=document.elementFromPoint(e.clientX,e.clientY);if(dest?.dataset.port&&svg.contains(dest))onConnect(i,Number(dest.dataset.target),dest.dataset.port);};
    pin.onpointercancel=()=>{wire?.remove();wire=null;};pin.onkeydown=e=>{if(e.key==='Enter')pick();};
    for(const [k,id] of ports(n).entries()){
      const input=add(g,'circle',{cx:0,cy:12+20*k,r:6,fill:'#858d9c',tabindex:0,role:'button','aria-label':(i+1)+'번 입력 '+id});
      input.dataset.port=id;input.dataset.target=i;input.onclick=()=>{if(selected>=0)onConnect(selected,i,id);};input.onkeydown=e=>{if(e.key==='Enter')input.onclick();};
    }
    let start=null;body.style.cursor='move';body.onpointerdown=e=>{body.setPointerCapture(e.pointerId);start=[e.clientX,e.clientY];};
    body.onpointermove=e=>{if(start)g.setAttribute('transform','translate('+Math.max(8,x+(e.clientX-start[0])/scale)+' '+Math.max(8,y+(e.clientY-start[1])/scale)+')');};
    body.onpointerup=e=>{if(!start)return;const dx=(e.clientX-start[0])/scale,dy=(e.clientY-start[1])/scale;start=null;if(Math.hypot(dx,dy)<3)focus(i);else onMove(i,[Math.min(2400,Math.max(8,x+dx)),Math.min(2400,Math.max(8,y+dy))]);};
  });
}
