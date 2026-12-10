import * as T from 'three';
import {random} from './geometry.mjs';
import {Brush,Evaluator,INTERSECTION} from 'three-bvh-csg';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {bounded} from './network-splines.mjs';

const V=(x,y,z)=>new T.Vector3(x,y,z);
const key=p=>p.toArray().map(v=>Math.round(v*1e6)).join(',');
function cut(poly,normal,limit,intersect){
  const out=[];let a=poly.at(-1),da=normal.dot(a.p)-limit;
  for(const b of poly){const db=normal.dot(b.p)-limit;
    if((da<0)!==(db<0)){const t=da/(da-db),c={p:a.p.clone().lerp(b.p,t)};
      if(a.uv){c.uv=a.uv.clone().lerp(b.uv,t);c.n=a.n.clone().lerp(b.n,t).normalize();c.color=a.color.clone().lerp(b.color,t);}
      out.push(c);intersect?.(c);}
    if(db<=0)out.push(b);a=b;da=db;
  }
  return out;
}
function boxFaces(box){
  const {min:l,max:h}=box;
  const pts=[V(l.x,l.y,l.z),V(h.x,l.y,l.z),V(h.x,h.y,l.z),V(l.x,h.y,l.z),V(l.x,l.y,h.z),V(h.x,l.y,h.z),V(h.x,h.y,h.z),V(l.x,h.y,h.z)];
  return [[3,2,1,0],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]].map(f=>f.map(i=>({p:pts[i]})));
}
function cellMesh(box,planes,color,uvScale){
  let polys=boxFaces(box);
  for(const [normal,limit] of planes){
    const boundary=new Map();polys=polys.map(poly=>cut(poly,normal,limit,v=>boundary.set(key(v.p),v))).filter(poly=>poly.length>=3);
    if(!polys.length)return null;
    if(boundary.size>=3){
      const ring=[...boundary.values()],c=ring.reduce((sum,v)=>sum.add(v.p),V(0,0,0)).divideScalar(ring.length);
      const u=ring[0].p.clone().sub(c).normalize(),v=new T.Vector3().crossVectors(normal,u).normalize();
      const theta=q=>{const d=q.p.clone().sub(c);return Math.atan2(d.dot(v),d.dot(u));};
      polys.push(ring.sort((a,b)=>theta(a)-theta(b)));
    }
  }
  const pos=[],uv=[],rgba=[];
  for(const poly of polys){const n=poly[1].p.clone().sub(poly[0].p).cross(poly[2].p.clone().sub(poly[0].p)).normalize(),axis=['x','y','z'].sort((a,b)=>Math.abs(n[b])-Math.abs(n[a]))[0];
    for(let i=2;i<poly.length;i++)for(const {p} of [poly[0],poly[i-1],poly[i]]){pos.push(p.x,p.y,p.z);uv.push((axis==='x'?p.z:p.x)*uvScale,(axis==='y'?p.z:p.y)*uvScale);rgba.push(color.r,color.g,color.b,1);}}
  return makeGeometry(pos,uv,rgba);
}
function makeGeometry(pos,uv,color,normal){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(color,4));
  if(normal)g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));else g.computeVertexNormals();return g;
}
function clipSurface(g,planes){
  const {position,uv,normal,color}=g.attributes,positions=[],uvs=[],normals=[],colors=[];
  const count=g.index?.count??position.count;
  for(let i=0;i<count;i+=3){
    let poly=[0,1,2].map(k=>{const j=g.index?g.index.getX(i+k):i+k;return {p:new T.Vector3().fromBufferAttribute(position,j),uv:new T.Vector2().fromBufferAttribute(uv,j),n:new T.Vector3().fromBufferAttribute(normal,j),color:new T.Vector4().fromBufferAttribute(color,j)};});
    for(const [n,d] of planes){poly=cut(poly,n,d);if(poly.length<3)break;}
    for(let j=2;j<poly.length;j++)for(const q of [poly[0],poly[j-1],poly[j]]){positions.push(...q.p.toArray());uvs.push(...q.uv.toArray());normals.push(...q.n.toArray());colors.push(...q.color.toArray());}
  }
  return positions.length?makeGeometry(positions,uvs,colors,normals):null;
}
function sites(p,box){
  const rng=random(p.seed),points=[],size=box.getSize(V(0,0,0)),center=box.getCenter(V(0,0,0)),impact=V(p.ix,p.iy,p.iz),count=bounded(Math.round(p.count),2,128);
  const add=(x,y,z)=>points.push(V(x,y,z).multiply(size).add(box.min));
  if(p.pattern==='brick'||p.pattern==='uniform'){
    const n=Math.ceil(Math.cbrt(count)),dims=p.pattern==='brick'?[p.cols,p.rows,p.layers].map(x=>bounded(Math.round(x),1,32)):[n,n,n];if(dims.reduce((a,b)=>a*b)>256)throw Error('파괴 셀은 256개까지 지원합니다.');
    for(let k=0;k<dims[2];k++)for(let j=0;j<dims[1];j++)for(let i=0;i<dims[0];i++){if(p.pattern==='uniform'&&points.length===count)break;add((i+.5+(p.pattern==='brick'&&j%2?.35:0))/dims[0],(j+.5)/dims[1],(k+.5)/dims[2]);}
  }else if(p.pattern==='radial'){
    const rings=bounded(Math.round(p.rings),1,16),spokes=bounded(Math.round(p.spokes),3,64);if(rings*spokes>255)throw Error('방사형 셀은 256개까지 지원합니다.');
    points.push(impact.clone());for(let r=0;r<rings;r++)for(let j=0;j<spokes;j++){const a=2*Math.PI*j/spokes,rad=(r+.7)/rings*.65;points.push(impact.clone().add(V(Math.cos(a)*rad*size.x,Math.sin(a)*rad*size.y,0)));}
  }else for(let i=0;i<count;i++){
    if(p.pattern==='slice'){const dim=['x','y','z'].sort((a,b)=>size[b]-size[a])[0],q=center.clone();q[dim]=box.min[dim]+size[dim]*(i+.5)/count;points.push(q);}
    else{add(rng(),rng(),rng());if(p.focus>0)points.at(-1).lerp(impact,rng()*bounded(p.focus,0,.95));}
  }
  return points;
}
export function fractureSurface(source,p){
  const g=source.clone();g.computeBoundingBox();const size=g.boundingBox.getSize(V(0,0,0)),base=g.boundingBox.getCenter(V(0,0,0)),sites3=sites(p,g.boundingBox);
  if((g.index?.count||g.attributes.position.count)*sites3.length>4e6){g.dispose();throw Error('입력 메시 또는 파괴 셀 수를 줄이세요.');}
  if(!g.attributes.color)g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*4).fill(1),4));
  const ev=new Evaluator();ev.useGroups=false;ev.attributes=['position','normal','uv','color'];
  const brush=new Brush(g),tint=new T.Color(/^#[0-9a-f]{6}$/i.test(p.innerColor)?p.innerColor:'#ffffff'),expanded=g.boundingBox.clone().expandByScalar(Math.max(1,size.length()*.1));
  const weight=V(p.stX,p.stY*(p.pattern==='wood'?p.splinter:1),p.stZ).toArray().map(v=>1/Math.max(.001,v*v)),parts=[];let total=0;
  try{
    for(const [i,site] of sites3.entries()){
      const planes=sites3.flatMap((other,j)=>{if(i===j)return [];const n=other.clone().sub(site).multiply(V(...weight));if(n.lengthSq()<1e-16)return [];
        n.normalize();return [[n,n.dot(other.clone().lerp(site,.5))]];});
      let part;
      if(p.mode==='surface'||p.mode==='auto'&&Math.min(size.x,size.y,size.z)<1e-6)part=clipSurface(g,planes);
      else{const cell=cellMesh(expanded,planes,tint,p.innerUV);if(!cell)continue;
        try{part=ev.evaluate(brush,new Brush(cell),INTERSECTION).geometry;}finally{cell.dispose();}}
      if(!part)continue;if(!part.attributes.position?.count){part.dispose();continue;}
      if(part.index){const indexed=part;part=indexed.toNonIndexed();indexed.dispose();}
      part.computeBoundingBox();const c=part.boundingBox.getCenter(V(0,0,0)),delta=c.clone().sub(base).multiplyScalar(p.explode);
      const scale=1-bounded(p.gap,0,.95);part.translate(-c.x,-c.y,-c.z).scale(scale,scale,scale).translate(c.x+delta.x,c.y+delta.y,c.z+delta.z);
      total+=part.attributes.position.count;parts.push(part);if(total>600000)throw Error('파괴 결과가 60만 정점을 초과합니다.');
    }
    if(!parts.length)throw Error('파괴 결과가 비어 있습니다.');return mergeGeometries(parts);
  }finally{g.dispose();for(const part of parts)part.dispose();}
}
