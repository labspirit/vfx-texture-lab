import * as T from 'three';
import {bounded,fromPlane,toPlane,pathLengthSample} from './network-splines.mjs';

const v=(x,y,z=0)=>new T.Vector3(x,y,z);
const angle=x=>x*Math.PI/180;
function inside(p,ring){
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;
  }
  return hit;
}
// Group closed contours by nesting. A second outer outline remains a separate solid.
function capFaces(sections){
  const rings=sections.flatMap((c,i)=>c.closed?[{index:i,p:c.uv,parents:[]}]:[]);
  for(const ring of rings)ring.parents=rings.filter(other=>other!==ring&&inside(ring.p[0],other.p));
  const result=[];
  for(const outer of rings.filter(r=>r.parents.length%2===0)){
    const holes=rings.filter(r=>r.parents.length===outer.parents.length+1&&r.parents.includes(outer));
    const refs=[outer,...holes].flatMap(r=>r.p.map((_,i)=>[r.index,i]));
    for(const tri of T.ShapeUtils.triangulateShape(outer.p.slice(),holes.map(r=>r.p.slice())))result.push(tri.map(i=>refs[i]));
  }
  return result;
}
function assembler(){
  const pos=[],uv=[];
  function tri(a,b,c,ua=[0,0],ub=[1,0],uc=[0,1]){
    if(pos.length>=1800000)throw Error('메시 결과가 60만 정점을 초과합니다.');
    for(const p of [a,b,c])pos.push(p.x,p.y,p.z);uv.push(...ua,...ub,...uc);
  }
  function strips(previous,next,closed,low,high,reverse=false){
    const n=previous.length,count=n-(closed?0:1);
    for(let i=0;i<count;i++){
      const j=(i+1)%n,u=i/count,w=(i+1)/count;
      if(reverse){tri(previous[i],next[j],previous[j],[u,low],[w,high],[w,low]);tri(previous[i],next[i],next[j],[u,low],[u,high],[w,high]);}
      else{tri(previous[i],previous[j],next[j],[u,low],[w,low],[w,high]);tri(previous[i],next[j],next[i],[u,low],[w,high],[u,high]);}
    }
  }
  function caps(sections,rings,flip){
    for(const face of capFaces(sections)){
      const order=flip?[face[2],face[1],face[0]]:face;
      tri(...order.map(([k,i])=>rings[k][i]),...order.map(([k,i])=>[sections[k].uv[i].x,sections[k].uv[i].y]));
    }
  }
  function finish(){
    if(!pos.length)throw Error('비어 있는 메시입니다.');
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;
  }
  return {tri,strips,caps,finish};
}
function contours(paths){return paths.map(c=>({...c,uv:c.points.map(q=>{const p=toPlane(q,c.plane);return new T.Vector2(p.x,p.y);})}));}
function extrude(paths,p,mesh){
  for(const plane of new Set(paths.map(c=>c.plane))){
    const section=contours(paths.filter(c=>c.plane===plane)),n=bounded(Math.round(p.segments),1,256),axis=fromPlane(v(0,0,p.amount),plane);
    const base=section.map(c=>c.points);let previous=base;
    for(let j=1;j<=n;j++){
      const next=base.map(r=>r.map(q=>q.clone().addScaledVector(axis,j/n)));
      section.forEach((c,i)=>mesh.strips(previous[i],next[i],c.closed,(j-1)/n,j/n,p.amount<0));previous=next;
    }
    if(p.capStart!==false)mesh.caps(section,base,p.amount>0);if(p.capEnd!==false)mesh.caps(section,previous,p.amount<0);
  }
}
function lathe(paths,p,mesh){
  const segments=bounded(Math.round(p.segments),1,512);
  for(const c of paths){
    const unit={x:v(1,0),y:v(0,1),z:v(0,0,1)}[p.direction],basis=Math.abs(unit.x)>.5?v(0,1):v(1,0);
    const perpendicular=new T.Vector3().crossVectors(basis,unit).normalize();
    unit.applyAxisAngle(perpendicular,angle(p.axisAngle));basis.applyAxisAngle(perpendicular,angle(p.axisAngle));
    const values=c.points.map(q=>q.dot(basis)),lo=Math.min(...values),hi=Math.max(...values);
    const pivot=basis.multiplyScalar(p.axisOffset+({min:lo,max:hi,center:(lo+hi)/2,pivot:0}[p.align]||0));
    let prev=c.points;
    for(let i=1;i<=segments;i++){const next=c.points.map(q=>q.clone().sub(pivot).applyAxisAngle(unit,angle(p.degrees)*i/segments).add(pivot));
      mesh.strips(prev,next,c.closed,(i-1)/segments,i/segments);prev=next;}
  }
}
function basicSection(type,p){
  const w=Math.max(.001,p.width||.1)/2,h=Math.max(.001,p.length||.1)/2,r=p.radius??p.thickness/2;
  const n=bounded(Math.round(p.sides||4*(p.secSteps+1)||16),3,128),t=bounded(p.thickness||.03,.0001,Math.min(w,h));
  const ring=(x,y,a=2*Math.PI)=>Array.from({length:a===2*Math.PI?n:n+1},(_,i)=>v(x*Math.cos(i*a/n),y*Math.sin(i*a/n)));
  const contour=(points,closed=true)=>({points,plane:'xy',closed}),box=(a,b)=>[v(-a,-b),v(a,-b),v(a,b),v(-a,b)];
  const outlines={
    angle:[[-w,-h],[w,-h],[w,-h+t],[-w+t,-h+t],[-w+t,h],[-w,h]],
    channel:[[-w,-h],[w,-h],[w,-h+t],[-w+t,-h+t],[-w+t,h-t],[w,h-t],[w,h],[-w,h]],
    tee:[[-t/2,-h],[t/2,-h],[t/2,h-t],[w,h-t],[w,h],[-w,h],[-w,h-t],[-t/2,h-t]],
    flange:[[-w,-h],[w,-h],[w,-h+t],[t/2,-h+t],[t/2,h-t],[w,h-t],[w,h],[-w,h],[-w,h-t],[-t/2,h-t],[-t/2,-h+t],[-w,-h+t]]
  };
  if(outlines[type])return [contour(outlines[type].map(([x,y])=>v(x,y)))];
  if(type==='quarter'||type==='half')return [contour([...ring(r,r,type==='half'?Math.PI:Math.PI/2),v(0,0)])];
  if(type==='cylinder'||type==='radial'||type==='pipe'){const curves=[contour(ring(r,r))];if(type==='pipe'&&r>t)curves.push(contour(ring(r-t,r-t).reverse()));return curves;}
  const curves=[contour(box(w,h))];if(type==='tube'&&w>t&&h>t)curves.push(contour(box(w-t,h-t).reverse()));return curves;
}
function sampleCurve(text,t,fallback){
  const pts=String(text??'').split(',').map(s=>s.split(':').map(Number)).filter(p=>p.length===2&&p.every(Number.isFinite)).sort((a,b)=>a[0]-b[0]);
  if(!pts.length)return fallback;const i=pts.findIndex(p=>p[0]>=t);if(i===0)return pts[0][1];if(i<0)return pts.at(-1)[1];
  const [x,a]=pts[i-1],[y,b]=pts[i];return a+(b-a)*(t-x)/(y-x||1);
}
function sweep(paths,shapes,morph,p,mesh){
  const prepared=contours(shapes);
  for(const c of paths){
    const clean=c.points.filter((q,i)=>!i||q.distanceToSquared(c.points[i-1])>1e-12);
    if(clean.length<2)throw Error('경로에는 서로 다른 점이 필요합니다.');
    const step=bounded(Math.round(p.pathSteps||1),1,32),n=Math.min(1536,(clean.length-(c.closed?0:1))*step);
    const route=new T.CurvePath();
    for(let i=0;i<clean.length-(c.closed?0:1);i++)route.add(new T.LineCurve3(clean[i],clean[(i+1)%clean.length]));
    const frames=route.computeFrenetFrames(n,c.closed),section=prepared.map((s,k)=>{
      const count=Math.min(512,Math.max(2,s.points.length*(p.shapeSteps?Math.min(4,Math.max(1,p.shapeSteps)):1)));
      const points=pathLengthSample(s.uv.map(q=>v(q.x,q.y)),s.closed,count),other=morph?.[k];
      const target=other?pathLengthSample(other.points.map(q=>toPlane(q,other.plane)),other.closed,count):null;
      return {closed:s.closed,uv:points.map(q=>new T.Vector2(q.x,q.y)),points,target};
    });
    if(n*section.reduce((sum,s)=>sum+s.points.length,0)>100000)throw Error('경로 또는 단면 분할 수를 줄이세요.');
    let first,prev;
    for(let j=0;j<=n;j++){
      const t=j/n,at=route.getPoint(t),rot=angle((p.angle||p.shapeRot||0)+(p.dTwist?p.twistAmt*t:0));
      const xs=p.dScale?sampleCurve(p.scaleX,t,1):1,ys=p.dScale?(p.scaleSym?xs:sampleCurve(p.scaleY,t,1)):1;
      const rings=section.map(s=>s.points.map((q,i)=>{
        const pt=s.target?q.clone().lerp(s.target[i],bounded(t/Math.max(.001,p.shape2At??1),0,1)):q;
        const x=pt.x*xs*(p.shapeMirror||p.mirrorXZ?-1:1),y=pt.y*ys*(p.mirrorXY?-1:1);
        return at.clone().addScaledVector(frames.normals[j],x*Math.cos(rot)-y*Math.sin(rot)+(p.offX||0)).addScaledVector(frames.binormals[j],x*Math.sin(rot)+y*Math.cos(rot)+(p.offY||0));
      }));
      if(j)rings.forEach((r,k)=>mesh.strips(prev[k],r,section[k].closed,(j-1)/n,t));else first=rings;
      prev=rings;
    }
    if(!c.closed&&p.cap!==false){if(p.capStart!==false)mesh.caps(section,first,true);if(p.capEnd!==false)mesh.caps(section,prev,false);}
  }
}
export function makeSurface(op,p,input){
  const mesh=assembler();
  if(op==='m.extrude')extrude(input.in,p,mesh);
  else if(op==='m.lathe')lathe(input.in,p,mesh);
  else if(op==='m.renderable')sweep(input.in,basicSection(p.mode,p),null,p,mesh);
  else sweep(input.path,input.shape||basicSection(p.section,p),input.shape2,p,mesh);
  return mesh.finish();
}
