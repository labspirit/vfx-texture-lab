import {meshOps,nodeParams,checkMeshLinks} from './mesh-ops.mjs';
import {makeSpline} from './network-splines.mjs';
import {makeSurface} from './network-surfaces.mjs';
import {modifySurface} from './network-modifiers.mjs';
import * as T from 'three';
import {Brush,Evaluator,ADDITION,SUBTRACTION,INTERSECTION} from 'three-bvh-csg';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {geometry,deform} from './geometry.mjs';
import {mapUV} from './mesh-tools.mjs';

export function assetGeometry(s){
  let g;
  if(s.form==='import'){
    g=new T.BufferGeometry();
    for(const [key,name,width] of [['pos','position',3],['normal','normal',3],['uv','uv',2]])g.setAttribute(name,new T.Float32BufferAttribute(s.imported[key],width));
    if(s.imported.color)g.setAttribute('color',new T.Float32BufferAttribute(s.imported.color,4));
  }else g=geometry(s);
  const chain=[];let id=s.meshOutput??s.modifiers.length;
  while(id>0){const m=s.modifiers[id-1];chain.unshift(m);id=m.from??id-1;}
  return mapUV(deform(g,chain),s);
}
export function meshArrays(g){
  const plain=g.index?g.toNonIndexed():g;
  try{
    if(!plain.attributes.position.count||plain.attributes.position.count>600000)throw Error('빈 메시 또는 60만 정점 초과');
    return Object.fromEntries([['pos','position'],['normal','normal'],['uv','uv'],...(plain.attributes.color?[['color','color']]:[])].map(([k,a])=>[k,Array.from(plain.attributes[a].array)]));
  }finally{if(plain!==g)plain.dispose();}
}
export function combineMeshes(inputs,operation){
  if(inputs.length===1)return inputs[0].clone();
  if(inputs.some(g=>g.attributes.color)&&inputs.some(g=>!g.attributes.color)){
    const owned=[];const aligned=inputs.map(g=>{if(g.attributes.color)return g;const copy=g.clone();owned.push(copy);
      copy.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(copy.attributes.position.count*4).fill(1),4));return copy;});
    try{return combineMeshes(aligned,operation);}finally{owned.forEach(g=>g.dispose());}
  }
  if(inputs.reduce((total,g)=>total+(g.index?.count||g.attributes.position.count),0)>240000)throw Error('결합 입력은 8만 삼각형 이하로 설정하세요.');
  if(operation==='attach'){
    const compatible=inputs.map(g=>g.index?g.toNonIndexed():g.clone());
    try{return mergeGeometries(compatible);}finally{compatible.forEach(g=>g.dispose());}
  }
  const op={union:ADDITION,subtract:SUBTRACTION,intersect:INTERSECTION}[operation];if(op===undefined||inputs.length!==2)throw Error('불리언 입력 또는 연산');
  const [a,b]=inputs.map(g=>new Brush(g)),ev=new Evaluator();ev.useGroups=false;if(inputs[0].attributes.color)ev.attributes=['position','normal','uv','color'];
  const g=ev.evaluate(a,b,op).geometry;
  if(!(g.index?.count??g.attributes.position.count)){g.dispose();throw Error('불리언 결과가 비어 있습니다.');}return g;
}
export function meshGraph(graph,source){
  if(!Array.isArray(graph?.nodes)||graph.nodes.length>64||!Array.isArray(graph.links)||graph.links.length>256)throw Error('메시 그래프 크기 또는 형식');
  checkMeshLinks(graph);
  const nodes=new Map(graph.nodes.map(n=>[n.id,n])),cache=new Map(),pending=new Set();
  function input(id,port){return graph.links.find(l=>l.to===id&&l.input===port)?.from;}
  function build(id){
    if(cache.has(id))return cache.get(id);
    const n=nodes.get(id);if(!n||pending.has(id))throw Error('메시 그래프 연결');
    pending.add(id);let g;const p=nodeParams(n);
    if(n.op==='m.gen')g=source(n);
    else if(n.op==='m.xform'){
      const scalar=(name,base)=>{const v=p[name]??base;if(!Number.isFinite(v)||Math.abs(v)>1000)throw Error('변형 범위');return v;};
      const rot=new T.Euler(...['rx','ry','rz'].map(k=>scalar(k,0)*Math.PI/180));
      const mat=new T.Matrix4().compose(new T.Vector3(...['mx','my','mz'].map(k=>scalar(k,0))),new T.Quaternion().setFromEuler(rot),new T.Vector3(...['sx','sy','sz'].map(k=>scalar(k,1)*scalar('s',1))));
      g=build(input(id,'in')).clone().applyMatrix4(mat);
    }else if(n.op==='m.merge'||n.op==='m.boolean'){
      const ports=n.op==='m.merge'?['a','b','c','d']:['a','b'];
      const inputs=ports.map(k=>input(id,k)).filter(Boolean).map(build);if(!inputs.length)throw Error('빈 메시 입력');
      g=combineMeshes(inputs,n.op==='m.merge'?'attach':p.op||'subtract');
    }else{
      const inputs={};
      for(const port of Object.keys(meshOps[n.op].inputs)){const src=input(id,port);if(src)inputs[port]=build(src);}
      if(meshOps[n.op].inputs.in&&!inputs.in||meshOps[n.op].inputs.path&&!inputs.path||n.op==='m.loft'&&!inputs.shape)throw Error(meshOps[n.op].label+'의 필수 입력을 연결하세요.');
      if(meshOps[n.op].out==='spline'){
        g=makeSpline(n.op,p,inputs);
        if(!g.length||g.length>128||g.reduce((sum,c)=>sum+c.points.length,0)>32000)throw Error('스플라인 출력 크기 또는 연결을 확인하세요.');
      }else if(Object.values(meshOps[n.op].inputs).includes('spline'))g=makeSurface(n.op,p,inputs);
      else g=modifySurface(n.op,p,inputs.in);
    }
    pending.delete(id);cache.set(id,g);return g;
  }
  try{const output=graph.nodes.find(n=>n.op==='m.output');return meshArrays(build(input(output?.id,'in')));}
  finally{for(const g of cache.values())g.dispose?.();}
}
