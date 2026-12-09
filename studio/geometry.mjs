import * as T from 'three';
import * as C from 'cannon-es';
import { Brush, Evaluator, INTERSECTION, SUBTRACTION, ADDITION } from 'three-bvh-csg';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { ConvexHull } from 'three/addons/math/ConvexHull.js';

import {splineCurve} from './spline.mjs';
import {primitive} from './mesh-tools.mjs';
export function geometry(s) {
  const basic=primitive(s);if(basic)return basic;
  const n = s.segments;
  const points = s.points.map(p => new T.Vector3(...p));
  if (s.form === 'box') return new T.BoxGeometry(2, 2, 2);
  if (s.form === 'lathe') {
    const profile = (s.handles?splineCurve(s).getPoints(n):points).map(p => new T.Vector2(Math.max(0.015, Math.abs(p.x)), p.y));
    profile.unshift(new T.Vector2(0, profile[0].y));
    profile.push(new T.Vector2(0, profile.at(-1).y));
    return new T.LatheGeometry(profile, n);
  }
  const curve = s.handles?splineCurve(s):new T.CatmullRomCurve3(points,s.closed);
  if (s.form === 'spline') {
    const tube=new T.TubeGeometry(curve,n,s.radius,12,s.closed);
    const indices=Array.from(tube.index.array),end=n*13;
    for(let j=1;!s.closed&&j<11;j++)indices.push(0,j,j+1,end,end+j+1,end+j);
    tube.setIndex(indices);return tube;
  }
  // Sweep an elliptical section along the editable path, tapering its ends.
  const frames = curve.computeFrenetFrames(n, s.closed);
  const pos = [], uv = [], indices = [];
  const sides = 12;
  for (let i=0; i<=n; i++) {
    const t = i/n, center = curve.getPointAt(t);
    const w = s.radius * (0.15 + 1.8*Math.sin(t*Math.PI));
    for (let j=0; j<=sides; j++) {
      const angle = 2*Math.PI*j/sides;
      const p = center.clone().addScaledVector(frames.normals[i], w*Math.cos(angle))
        .addScaledVector(frames.binormals[i], s.radius*0.3*Math.sin(angle));
      pos.push(...p.toArray()); uv.push(t,j/sides);
      if (i<n && j<sides) {
        const a = i*(sides+1)+j, b=a+sides+1;
        indices.push(a,a+1,b,b,a+1,b+1);
      }
    }
  }
  for(let j=1;!s.closed&&j<sides-1;j++){
    indices.push(0,j+1,j);
    const end=n*(sides+1); indices.push(end,end+j,end+j+1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices); g.computeVertexNormals(); return g;
}

export function random(seed) {
  return () => { seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; };
}

export function deform(g,modifiers){
  if(!modifiers.length)return g;
  const p=new T.Vector3();
  for(const {type,amount} of modifiers){
    if(['cut','union','intersect'].includes(type)){
      const brush=new Brush(g),tool=new Brush(new T.SphereGeometry(Math.max(.04,Math.abs(amount)),18,12)),evaluator=new Evaluator();
      tool.position.x=.45;brush.updateMatrixWorld();tool.updateMatrixWorld();evaluator.useGroups=false;
      try{
        const result=evaluator.evaluate(brush,tool,{cut:SUBTRACTION,union:ADDITION,intersect:INTERSECTION}[type]);
        if(!result.geometry.attributes.position?.count){result.geometry.dispose();g.dispose();throw Error('불리언 결과가 비어 있습니다. 도구 반경을 변경하세요.');}
        g.dispose();g=result.geometry;
      }finally{tool.geometry.dispose();}continue;
    }
    const pos=g.attributes.position;
    g.computeBoundingBox();const bounds=g.boundingBox;
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i);
      const t=(p.y-bounds.min.y)/Math.max(.00001,bounds.max.y-bounds.min.y);
      if(type==='twist')p.applyAxisAngle(new T.Vector3(0,1,0),amount*t);
      else if(type==='taper'){const scale=Math.max(.02,1+amount*t);p.x*=scale;p.z*=scale;}
      else if(type==='bend')p.x+=amount*t*t;
      else if(type==='wave')p.x+=.25*amount*Math.sin(p.y*Math.PI*2);
      else if(type==='noise'){const f=Math.sin(p.x*3.1+p.y*1.7)*Math.cos(p.z*4.4+p.y*3.9);p.multiplyScalar(1+amount*.12*f);}
      else if(type==='shell'){const n=g.attributes.normal;p.x+=n.getX(i)*amount*.1;p.y+=n.getY(i)*amount*.1;p.z+=n.getZ(i)*amount*.1;}
      else if(type==='rotate')p.applyAxisAngle(new T.Vector3(0,0,1),amount);
      else if(type==='offset')p.y+=amount;
      else if(type==='height')p.y*=Math.exp(amount*.4);
      pos.setXYZ(i,p.x,p.y,p.z);
    }
  }
  g.attributes.position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();return g;
}

export function splitMesh(source, count, seed) {
  const next=random(seed);
  const ev=new Evaluator(); ev.useGroups=false;
  const makeBrush=g=>{ const b=new Brush(g); b.updateMatrixWorld(); return b; };
  const parts=[makeBrush(source.clone())];
  for(let step=1;step<count;step++){
    // Split the spatially largest fragment near its bounding-box centre.
    for(const p of parts) p.geometry.computeBoundingBox();
    const volume=p=>{const d=p.geometry.boundingBox.getSize(new T.Vector3());return d.x*d.y*d.z;};
    parts.sort((a,b)=>volume(b)-volume(a));
    const chosen=parts[0], box=chosen.geometry.boundingBox;
    const center=box.getCenter(new T.Vector3());
    const length=Math.max(0.001,box.getSize(new T.Vector3()).length())*4;
    const direction=new T.Vector3(next()-.5,next()-.5,next()-.5).normalize();
    const cutter=makeBrush(new T.BoxGeometry(length,length,length));
    cutter.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction);
    cutter.position.copy(center).addScaledVector(direction,length*(.5+(next()-.5)*.035));
    cutter.updateMatrixWorld();
    const halves=ev.evaluate(chosen,cutter,[INTERSECTION,SUBTRACTION],[new Brush(),new Brush()]);
    cutter.geometry.dispose();
    if(halves.some(h=>h.geometry.getAttribute('position').count<3)){
      halves.forEach(h=>h.geometry.dispose()); break;
    }
    parts.splice(0,1,...halves); chosen.geometry.dispose();
  }
  return parts.map(p=>{
    const g=p.geometry; g.computeBoundingBox();
    const center=g.boundingBox.getCenter(new T.Vector3()); g.translate(-center.x,-center.y,-center.z);
    return {geometry:g,center};
  });
}

export async function loadMesh(file){
  if(file.size>32*1024*1024) throw Error('32 MB 이하 메시를 선택하세요.');
  const ext=file.name.split('.').at(-1).toLowerCase();
  const manager=new T.LoadingManager();
  manager.setURLModifier(url=>{ if(!/^(blob:|data:)/.test(url))throw Error('외부 파일 없는 단일 메시를 선택하세요.');return url;});
  let root;
  if(ext==='obj') root=new OBJLoader(manager).parse(await file.text());
  else if(ext==='fbx') root=new FBXLoader(manager).parse(await file.arrayBuffer(),'');
  else if(ext==='stl') root=new T.Mesh(new STLLoader(manager).parse(await file.arrayBuffer()));
  else if(ext==='glb'||ext==='gltf') root=(await new GLTFLoader(manager).parseAsync(await file.arrayBuffer(),'')).scene;
  else throw Error('OBJ, FBX, 단일 GLTF/GLB 또는 STL를 선택하세요.');
  root.updateMatrixWorld(true);
  const geometries=[];
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
    g.applyMatrix4(mesh.matrixWorld);
    for(const name of Object.keys(g.attributes))if(!['position','normal','uv'].includes(name))g.deleteAttribute(name);
    g.morphAttributes={};
    if(!g.attributes.normal)g.computeVertexNormals();
    if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
    geometries.push(g);
  });
  if(!geometries.length)throw Error('삼각형 메시가 없습니다.');
  const g=mergeGeometries(geometries); geometries.forEach(x=>x.dispose());
  if(!g)throw Error('메시 속성을 병합할 수 없습니다.');
  g.computeBoundingBox();const size=g.boundingBox.getSize(new T.Vector3());
  const scale=2/Math.max(size.x,size.y,size.z,0.00001);g.center();g.scale(scale,scale,scale);
  return g;
}

export function bake(parts,seconds,seed,cfg={gravity:9.81,bounce:.22,drag:.01,impulse:2,lift:3,torque:2,originX:0,originY:0,originZ:0}){
  const world=new C.World({gravity:new C.Vec3(0,-cfg.gravity,0),allowSleep:true});
  world.defaultContactMaterial.restitution=cfg.bounce;
  const ground=new C.Body({mass:0,shape:new C.Plane()});
  ground.quaternion.setFromEuler(-Math.PI/2,0,0);ground.position.y=-1.36;world.addBody(ground);
  const rand=random(seed);
  const bodies=parts.map(p=>{
    p.geometry.computeBoundingBox();const size=p.geometry.boundingBox.getSize(new T.Vector3());
    const half=[size.x,size.y,size.z].map(n=>Math.max(.005,n*.48));
    const b=new C.Body({mass:Math.max(.015,half[0]*half[1]*half[2]*8)});
    const pos=p.geometry.attributes.position,points=[];
    for(let i=0;i<pos.count;i+=Math.max(1,Math.ceil(pos.count/2000)))points.push(new T.Vector3().fromBufferAttribute(pos,i));
    const hull=new ConvexHull().setFromPoints(points),vertices=[],faces=[],ids=new Map();
    for(const face of hull.faces){
      const indices=[];let edge=face.edge;
      do{const vertex=edge.head();if(!ids.has(vertex)){ids.set(vertex,vertices.length);vertices.push(vertex.point);}
        indices.push(ids.get(vertex));edge=edge.next;
      }while(edge!==face.edge);faces.push(indices);
    }
    if(vertices.length>=4){
      const center=vertices.reduce((sum,v)=>sum.add(v),new T.Vector3()).multiplyScalar(1/vertices.length);
      const local=vertices.map(v=>new C.Vec3((v.x-center.x)*.96,(v.y-center.y)*.96,(v.z-center.z)*.96));
      b.addShape(new C.ConvexPolyhedron({vertices:local,faces}),new C.Vec3(center.x,center.y,center.z));
    }else b.addShape(new C.Box(new C.Vec3(...half)));
    b.position.set(...p.center.toArray());b.linearDamping=cfg.drag;b.angularDamping=cfg.drag;b.velocity.set((p.center.x-cfg.originX+(rand()-.5)*.5)*cfg.impulse,(p.center.y-cfg.originY)*cfg.impulse+cfg.lift*(.7+.6*rand()),(p.center.z-cfg.originZ+(rand()-.5)*.5)*cfg.impulse);
    b.angularVelocity.set((rand()*2-1)*cfg.torque,(rand()*2-1)*cfg.torque,(rand()*2-1)*cfg.torque);p.frames=[];world.addBody(b);return b;
  });
  for(let i=0;i<=Math.ceil(seconds*60);i++){
    bodies.forEach((b,k)=>parts[k].frames.push({pos:new T.Vector3(b.position.x,b.position.y,b.position.z),q:new T.Quaternion(b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w)}));
    world.step(1/60);
  }
}
export function pose(part,t){
  if(!part.frames?.length)return {pos:part.center,q:new T.Quaternion()};
  const i=Math.min(Math.max(0,t*60),part.frames.length-1),a=part.frames[Math.floor(i)],b=part.frames[Math.ceil(i)],f=i%1;
  return {pos:a.pos.clone().lerp(b.pos,f),q:a.q.clone().slerp(b.q,f)};
}

