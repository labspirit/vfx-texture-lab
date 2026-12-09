import {Curve,CubicBezierCurve3,Vector3} from 'three';
export function knot(points,index,type='b'){
  const p=points[index],left=points[index-1]||p,right=points[index+1]||p;
  const d=right.map((v,i)=>(v-left[i])/(index===0||index===points.length-1?3:6));
  return {type,i:d.map(v=>-v),o:d};
}
export function tangents(s,index){
  const h=s.handles[index];
  if(h.type==='s')return knot(s.points,index,'s');
  if(h.type==='c')return {i:[0,0,0],o:[0,0,0]};
  return h;
}
export function moveHandle(h,side,v){
  h[side]=v;
  if(h.type==='b'){
    const other=side==='i'?'o':'i',len=Math.hypot(...h[other]),d=Math.hypot(...v);
    if(d)h[other]=v.map(n=>-n*len/d);
  }
}
export function splineCurve(s){
  const vec=p=>new Vector3(...p),segments=[];
  for(let i=0;i<s.points.length-(s.closed?0:1);i++){
    const j=(i+1)%s.points.length,a=vec(s.points[i]),b=vec(s.points[j]);
    segments.push(new CubicBezierCurve3(a,a.clone().add(vec(tangents(s,i).o)),b.clone().add(vec(tangents(s,j).i)),b));
  }
  class Spline extends Curve{getPoint(t,target){const n=t*segments.length,i=Math.min(segments.length-1,Math.floor(n));return segments[i].getPoint(n-i,target);}}
  return new Spline();
}
export function validateHandles(points,handles){
  if(!Array.isArray(handles)||handles.length!==points.length||handles.some(h=>!h||!['c','s','b','k'].includes(h.type)||[h.i,h.o].some(v=>!Array.isArray(v)||v.length!==3||v.some(n=>!Number.isFinite(n)||Math.abs(n)>64))))throw Error('베지어 핸들 형식 또는 범위 오류');
  return handles;
}
