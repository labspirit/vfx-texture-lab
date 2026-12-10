import {fractureSurface} from './network-fracture.mjs';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {bounded} from './network-splines.mjs';

function reverse(g){
  const pos=g.getAttribute('position');
  const indices=g.index?Array.from(g.index.array):Array.from({length:pos.count},(_,i)=>i);
  for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
  g.setIndex(indices);g.computeVertexNormals();return g;
}
function shell(source,outer,inner){
  const plain=source.index?source.toNonIndexed():source.clone();
  const pos=plain.attributes.position,normal=plain.attributes.normal,uv=plain.attributes.uv,xyz=[],tex=[],edges=new Map();
  const vertex=i=>new T.Vector3().fromBufferAttribute(pos,i),key=v=>v.toArray().map(x=>Math.round(x*1e6)).join('/'),averages=new Map(),keys=[];
  for(let i=0;i<pos.count;i++){const k=key(vertex(i));keys.push(k);if(!averages.has(k))averages.set(k,new T.Vector3());averages.get(k).add(new T.Vector3().fromBufferAttribute(normal,i));}
  for(const sum of averages.values())sum.normalize();
  function face(a,b,c,d1,d2,d3){
    for(const [i,d] of [[a,d1],[b,d2],[c,d3]]){const p=vertex(i).addScaledVector(averages.get(keys[i]),d);xyz.push(p.x,p.y,p.z);tex.push(uv.getX(i),uv.getY(i));}
  }
  try{
    if(pos.count>300000)throw Error('셸 입력 정점이 너무 많습니다.');
    for(let i=0;i<pos.count;i+=3){face(i,i+1,i+2,outer,outer,outer);face(i+2,i+1,i,-inner,-inner,-inner);
      for(let j=0;j<3;j++){const a=i+j,b=i+(j+1)%3,k=[keys[a],keys[b]].sort().join(':');if(edges.has(k))edges.get(k).count++;else edges.set(k,{a,b,count:1});}}
    for(const {a,b,count} of edges.values())if(count===1){face(b,a,a,outer,outer,-inner);face(b,a,b,outer,-inner,-inner);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));g.computeVertexNormals();return g;
  }finally{plain.dispose();}
}
function uvMap(g,p){
  const pos=g.attributes.position,normal=g.attributes.normal,uv=g.attributes.uv,size=g.boundingBox.getSize(new T.Vector3()),center=g.boundingBox.getCenter(new T.Vector3());
  const keys={x:['z','y','x'],y:['x','z','y'],z:['x','y','z']}[p.axis],angle=p.rot*Math.PI/180;
  const q=new T.Vector3(),n=new T.Vector3();
  for(let i=0;i<pos.count;i++){
    q.fromBufferAttribute(pos,i).sub(center);let [a,b,h]=keys;
    if(p.type==='box'){n.fromBufferAttribute(normal,i);const dom=['x','y','z'].sort((a,b)=>Math.abs(n[b])-Math.abs(n[a]))[0];[a,b,h]={x:['z','y','x'],y:['x','z','y'],z:['x','y','z']}[dom];}
    const polar=.5+Math.atan2(q[b],q[a])/(2*Math.PI);
    const dim=(k,fallback)=>Math.max(.00001,Math.abs(p.fit?size[k]:fallback));
    let u=.5+q[a]/dim(a,p.width),v=.5+q[b]/dim(b,p.length);
    if(p.type==='cyl'){u=polar;v=.5+q[h]/dim(h,p.height);}
    if(p.type==='sph'){u=polar;v=.5+Math.asin(bounded(q[h]/(q.length()||1),-1,1))/Math.PI;}
    if(p.type==='radial'){u=polar;v=2*Math.hypot(q[a]/dim(a,p.width),q[b]/dim(b,p.length));}
    u=(p.flipU?1-u:u)-.5;v=(p.flipV?1-v:v)-.5;
    uv.setXY(i,(u*Math.cos(angle)-v*Math.sin(angle)+.5)*p.uTile+p.biasU,(u*Math.sin(angle)+v*Math.cos(angle)+.5)*p.vTile+p.biasV);
  }
}
function noise(x,y,z,seed){
  const hash=(a,b,c)=>{let h=Math.imul(a,73856093)^Math.imul(b,19349663)^Math.imul(c,83492791)^seed;h=Math.imul(h^(h>>>16),0x45d9f3b);return ((h^(h>>>16))>>>0)/2147483648-1;};
  const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z),fade=t=>t*t*(3-2*t),u=fade(x-a),v=fade(y-b),w=fade(z-c);let sum=0;
  for(let i=0;i<2;i++)for(let j=0;j<2;j++)for(let k=0;k<2;k++)sum+=hash(a+i,b+j,c+k)*(i?u:1-u)*(j?v:1-v)*(k?w:1-w);return sum;
}
export function modifySurface(op,p,source){
  if(op==='m.fracture')return fractureSurface(source,p);
  if(op==='m.shell')return shell(source,p.outer,p.inner);
  const g=source.clone();g.computeBoundingBox();
  if(op==='m.alpha'){
    const {position,uv,color}=g.attributes,rgba=new Float32Array(position.count*4).fill(1),size=g.boundingBox.getSize(new T.Vector3()),center=g.boundingBox.getCenter(new T.Vector3());
    const fade=t=>bounded(Math.min(p.m_aStart>0?t/p.m_aStart:1,p.m_aEnd>0?(1-t)/p.m_aEnd:1),0,1);
    const ramp=text=>{const keys=text.split(',').map(s=>s.split(':').map(Number)).filter(k=>k.length===2&&k.every(Number.isFinite)).sort((a,b)=>a[0]-b[0]);
      return t=>{if(!keys.length)return 1;const k=keys.findIndex(([x])=>x>=t);if(k<0)return keys.at(-1)[1];if(!k)return keys[0][1];const [x,a]=keys[k-1],[y,b]=keys[k];return a+(b-a)*(t-x)/(y-x||1);};};
    const ru=ramp(p.m_aCurveU),rv=ramp(p.m_aCurveV);
    for(let i=0;i<position.count;i++){
      const u=uv.getX(i),v=uv.getY(i),mode=p.m_aMode,q=new T.Vector3().fromBufferAttribute(position,i);let a=1;
      if(mode==='border')a=fade(u)*fade(v);else if(mode==='u'||mode==='v')a=fade(mode==='u'?u:v);
      else if(mode==='radial')a=fade(q.distanceTo(center)/(size.length()*.5||1));
      else if(mode.startsWith('axis')){const k=mode.at(-1).toLowerCase();a=fade((q[k]-g.boundingBox.min[k])/(size[k]||1));}
      if(p.m_aCurve)a*=ru(u)*rv(v);a=bounded(a,0,1)**Math.max(.001,p.m_aPower);if(p.m_aInvert)a=1-a;
      if(color){rgba[i*4]=color.getX(i);rgba[i*4+1]=color.getY(i);rgba[i*4+2]=color.getZ(i);}
      rgba[i*4+3]=bounded(a*p.m_aStrength,0,1);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(rgba,4));return g;
  }
  if(op==='m.uvw'){uvMap(g,p);return g;}
  if(op==='m.normal')return p.flip?reverse(g):g;
  const box=g.boundingBox,span=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3()),pos=g.attributes.position,q=new T.Vector3();
  const prefix='m_'+(op==='m.profile'?'prof':op.slice(2)),axis=p[prefix+'Axis']||p.axis||'y';
  const dir=p[prefix+'Dir']||'x',unit=new T.Vector3();unit[axis]=1;
  for(let i=0;i<pos.count;i++){
    q.fromBufferAttribute(pos,i);
    const t=bounded((q[axis]-box.min[axis])/(span[axis]||1),0,1),f=t**(2**bounded(p[prefix+'Bias']||0,-4,4));
    if(op==='m.mirror')q[axis]=2*p.offset-q[axis];
    if(op==='m.twist')q.sub(center).applyAxisAngle(unit,(f-(p.m_twistMode==='center'?.5:0))*p.m_twistAngle*Math.PI/180).add(center);
    if(op==='m.bend'&&dir!==axis){const speed=p.m_bendAngle*Math.PI/180/(span[dir]||1);if(Math.abs(speed)>.00001){
      const r=1/speed,a=(q[dir]-box.min[dir])*speed,side=new T.Vector3(),forward=new T.Vector3();forward[dir]=1;side.crossVectors(unit,forward);
      const d=q.clone().sub(center).dot(side);q[dir]=box.min[dir]+(r-d)*Math.sin(a);q.addScaledVector(side,(r-d)*(1-Math.cos(a)));}}
    if(op==='m.taper'||op==='m.profile'){
      const j=Math.min(2,Math.floor(t*3)),u=t*3-j,blend=u+(u*u*(3-2*u)-u)*bounded(p.m_profSmooth||0,0,1);
      const s=op==='m.taper'?1+p.m_taperAmount*f:p['m_prof'+j]*(1-blend)+p['m_prof'+(j+1)]*blend;
      for(const k of ['x','y','z'])if(k!==axis)q[k]=center[k]+(q[k]-center[k])*s;
    }
    if(op==='m.wave')q[dir]+=p.m_waveAmp*Math.sin(2*Math.PI*(t*p.m_waveCycles+p.m_wavePhase/360));
    if(op==='m.noise'){const base=q.clone().multiplyScalar(1/Math.max(.001,p.m_noiseScale));['x','y','z'].forEach((k,j)=>{const seed=p.m_noiseSeed+j*31;const low=noise(base.x,base.y,base.z,seed),high=p.m_noiseFractal?noise(2*base.x,2*base.y,2*base.z,seed+5):0;q[k]+=p['m_noise'+k.toUpperCase()]*(p.m_noiseFractal?(2*low+high)/3:low);});}
    pos.setXYZ(i,q.x,q.y,q.z);
  }
  if(op==='m.mirror'){
    reverse(g);if(p.copy){const a=source.index?source.toNonIndexed():source.clone(),b=g.toNonIndexed();try{return mergeGeometries([a,b]);}finally{a.dispose();b.dispose();g.dispose();}}
  }else g.computeVertexNormals();
  g.computeBoundingBox();return g;
}
