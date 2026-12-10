import {Vector3} from 'three';
import {splineCurve} from './spline.mjs';

const tau=Math.PI*2;
export const bounded=(v,min,max)=>Math.max(min,Math.min(max,v));
const samples=(count,at)=>Array.from({length:count},(_,i)=>at(i));
const vector=(x,y,z=0)=>new Vector3(x,y,z);
export function fromPlane(p,plane){
  if(plane==='xz')return vector(p.x,p.z,-p.y);
  if(plane==='yz')return vector(p.z,p.x,p.y);
  return p.clone();
}
export function toPlane(p,plane){
  if(plane==='xz')return vector(p.x,-p.z,p.y);
  if(plane==='yz')return vector(p.y,p.z,p.x);
  return p.clone();
}
function path(points,closed=true,plane='xy'){
  return {points:points.map(p=>fromPlane(p,plane)),closed,plane};
}
export function pathLengthSample(points,closed,count){
  const edgeCount=points.length-(closed?0:1),lengths=[0];
  for(let i=0;i<edgeCount;i++)lengths.push(lengths[i]+points[i].distanceTo(points[(i+1)%points.length]));
  const total=lengths.at(-1);let edge=0;
  return samples(count,i=>{
    const d=total*i/(closed?count:count-1);
    while(edge<edgeCount-1&&lengths[edge+1]<d)edge++;
    return points[edge].clone().lerp(points[(edge+1)%points.length],(d-lengths[edge])/(lengths[edge+1]-lengths[edge]||1));
  });
}
function rounded(points,closed,radius,chamfer=false){
  const out=[];
  points.forEach((c,i)=>{
    const r=typeof radius==='function'?radius(i):radius;
    if(r<=0||!closed&&(i===0||i===points.length-1)){out.push(c.clone());return;}
    const a=points[(i+points.length-1)%points.length],b=points[(i+1)%points.length];
    const da=c.distanceTo(a),db=c.distanceTo(b),d=Math.min(r,da*.48,db*.48);
    const left=c.clone().lerp(a,d/(da||1)),right=c.clone().lerp(b,d/(db||1));
    out.push(left);
    if(!chamfer)for(let j=1;j<4;j++){const t=j/4;out.push(left.clone().lerp(c,t).lerp(c.clone().lerp(right,t),t));}
    out.push(right);
  });
  return out;
}
function drawLine(p){
  const raw=typeof p.spline==='string'?JSON.parse(p.spline):p.spline;
  const paths=raw??[[0,[[-.5,0,0,'c'],[.5,0,0,'c']]]];
  if(!Array.isArray(paths)||paths.length>64)throw Error('라인 경로 수를 확인하세요.');
  return paths.map(([closed,knots])=>{
    if(!Array.isArray(knots)||knots.length<2||knots.length>1024)throw Error('경로마다 2~1024개 정점이 필요합니다.');
    const positions=[],handles=[];
    for(const k of knots){
      if(!Array.isArray(k)||k.length<4||!['c','s','b','k'].includes(k[3])||[...k.slice(0,3),...k.slice(4)].some(v=>!Number.isFinite(v)))throw Error('라인 정점 또는 핸들 형식');
      if(['b','k'].includes(k[3])&&k.length<10)throw Error('베지어 핸들 좌표가 필요합니다.');
      positions.push(k.slice(0,3));handles.push({type:k[3],i:k.slice(4,7),o:k.slice(7,10)});
    }
    const curve=splineCurve({points:positions,handles,closed:!!closed}),count=Math.min(4096,Math.max(1,knots.length-(closed?0:1))*bounded(Math.round(p.steps||6),1,32));
    return {points:samples(count+(closed?0:1),i=>curve.getPoint(i/count)),closed:!!closed,plane:p.plane||'xy'};
  });
}
export function makeSpline(op,p,input){
  if(op==='m.line')return drawLine(p);
  if(op==='m.attach')return Object.values(input).flat();
  if(op==='m.sxform'||op==='m.normalize'||op==='m.fillet'){
    return input.in.map(c=>{
      if(op==='m.fillet')return {...c,points:rounded(c.points,c.closed,p.radius,p.mode==='chamfer')};
      if(op==='m.normalize'){
        const len=c.points.reduce((sum,v,i)=>sum+(i||c.closed?v.distanceTo(c.points[(i+c.points.length-1)%c.points.length]):0),0);
        const count=bounded(Math.ceil(len/Math.max(.001,p.seg))+(c.closed?0:1),c.closed?3:2,4096);
        return {...c,points:pathLengthSample(c.points,c.closed,count)};
      }
      const angle=p.rot*Math.PI/180,plane=p.plane==='keep'?c.plane:p.plane;
      const points=c.points.map(v=>{const q=toPlane(v,c.plane),x=q.x*p.sx,y=q.y*p.sy;
        return fromPlane(vector(x*Math.cos(angle)-y*Math.sin(angle)+p.mx,x*Math.sin(angle)+y*Math.cos(angle)+p.my,q.z+p.mz),plane);});
      return {...c,plane,points:p.reverse?points.reverse():points};
    });
  }
  const plane=p.plane||'xy',steps=bounded(Math.round(p.steps||6),1,64);
  const circle=(rx,ry,n=4*(steps+1))=>samples(Math.max(3,n),i=>{const a=tau*i/n;return vector(rx*Math.cos(a),ry*Math.sin(a));});
  const wrap=(v,closed=true)=>path(v,closed,plane);
  let pts;
  switch(op){
    case 'm.circle':return [wrap(circle(p.radius,p.radius))];
    case 'm.ellipse':{
      const x=p.width/2,y=p.length/2,rings=[wrap(circle(x,y))];
      if(p.outline&&p.thickness>0&&p.thickness<Math.min(x,y))rings.push(wrap(circle(x-p.thickness,y-p.thickness).reverse()));
      return rings;
    }
    case 'm.donut':return [wrap(circle(Math.max(p.r1,p.r2),Math.max(p.r1,p.r2))),wrap(circle(Math.min(p.r1,p.r2),Math.min(p.r1,p.r2)).reverse())].filter(c=>c.points[0].lengthSq()>0);
    case 'm.rect':{
      const x=p.width/2,y=p.length/2;pts=[vector(-x,-y),vector(x,-y),vector(x,y),vector(-x,y)];return [wrap(rounded(pts,true,p.corner))];
    }
    case 'm.arc':{
      const n=bounded(Math.ceil(Math.abs(p.to-p.from)/360*4*(steps+1)),2,512);
      pts=samples(n+1,i=>{const a=(p.from+(p.to-p.from)*i/n)*Math.PI/180;return vector(p.radius*Math.cos(a),p.radius*Math.sin(a));});
      if(p.pie)pts.push(vector(0,0));return [wrap(p.reverse?pts.reverse():pts,p.pie)];
    }
    case 'm.ngon':{
      const n=bounded(Math.round(p.sides),3,256),r=p.radius*(p.circum?1/Math.cos(Math.PI/n):1);return [wrap(rounded(circle(r,r,p.circular?n*(steps+1):n),true,p.corner))];
    }
    case 'm.star':{
      const n=2*bounded(Math.round(p.points),2,128);pts=samples(n,i=>{const a=tau*i/n+(i%2?p.distortion*Math.PI/180:0),r=i%2?p.r2:p.r1;return vector(r*Math.cos(a),r*Math.sin(a));});return [wrap(rounded(pts,true,i=>i%2?p.fillet2:p.fillet1))];
    }
    case 'm.helix':{
      const n=bounded(Math.ceil(Math.abs(p.turns)*4*(steps+1)),4,2048);
      pts=samples(n+1,i=>{const t=i/n,r=p.r1+(p.r2-p.r1)*t,a=tau*t*p.turns*(p.cw?-1:1);return vector(r*Math.cos(a),r*Math.sin(a),p.height*t**(2**bounded(p.bias,-1,1)));});return [path(pts,false,p.plane||'xz')];
    }
    case 'm.egg':return [wrap(circle(p.width/2,p.length/2).map(v=>vector(v.x*(1-.24*v.y/(p.length/2||1)),v.y)))];
    default:throw Error('지원하지 않는 스플라인 '+op);
  }
}
