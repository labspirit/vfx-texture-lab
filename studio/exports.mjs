import * as T from 'three';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { zipSync,strToU8 } from 'three/addons/libs/fflate.module.js';
import { pose } from './geometry.mjs';
import { exr } from './texture.mjs';

const vatSource=[
  '// Import maps as linear float data, point sampling, no compression or mipmaps.',
  '// Bind TEXCOORD_1.x to lookupX. Set flipY according to the engine texture importer.',
  'void EmberVAT(Texture2D<float4> offsets, Texture2D<float4> normals, float lookupX, float time01, bool flipY, inout float3 positionOS, out float3 normalOS) {',
  ' uint width, height; offsets.GetDimensions(width,height);',
  ' uint column=min((uint)(saturate(lookupX)*width),width-1); float f=saturate(time01)*(height-1);',
  ' uint a=(uint)floor(f), b=min(a+1,height-1); if(flipY){a=height-1-a;b=height-1-b;}',
  ' positionOS+=lerp(offsets.Load(int3(column,a,0)).xyz,offsets.Load(int3(column,b,0)).xyz,frac(f));',
  ' normalOS=normalize(lerp(normals.Load(int3(column,a,0)).xyz,normals.Load(int3(column,b,0)).xyz,frac(f)));',
  '}'
].join('\n');
export function download(name,data){
  const url=URL.createObjectURL(data instanceof Blob?data:new Blob([data]));
  const a=document.createElement('a');a.download=name;a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
export function zip(files){return zipSync(files);}
export function jsonBytes(data){return strToU8(JSON.stringify(data,null,2));}
function sample(part,i,t){return part.animated?pose(part,t).pos:part.center;}
function fbx(parts,steps,duration){
  const objects=[],connections=[];
  let id=1000;
  const vec=(label,arr,tabs=2)=>'\t'.repeat(tabs)+label+': *'+arr.length+' {\n'+'\t'.repeat(tabs+1)+'a: '+arr.join(',')+'\n'+'\t'.repeat(tabs)+'}';
  const connect=(a,b,property)=>connections.push('\tC: "'+(property?'OP':'OO')+'",'+a+','+b+(property?',"'+property+'"':''));
  const stack=id++,layer=id++;
  objects.push('\tAnimationStack: '+stack+', "AnimStack::Break", "" {\n\t}', '\tAnimationLayer: '+layer+', "AnimLayer::Base", "" {\n\t}');connect(layer,stack);
  parts.forEach((part,i)=>{
    const g=part.geometry, geo=id++,model=id++, pos=g.attributes.position, uv=g.attributes.uv;
    const indices=g.index?Array.from(g.index.array):Array.from({length:pos.count},(_,k)=>k);
    const polygon=indices.map((v,k)=>k%3===2?-v-1:v);
    const attr=(attribute)=>Array.from({length:attribute.count},(_,k)=>attribute.itemSize===2?[attribute.getX(k),attribute.getY(k)]:[attribute.getX(k),attribute.getY(k),attribute.getZ(k)]).flat();
    objects.push(['\tGeometry: '+geo+', "Geometry::Part'+i+'", "Mesh" {',vec('Vertices',attr(pos)),vec('PolygonVertexIndex',polygon),
      '\t\tLayerElementUV: 0 {','\t\t\tVersion: 101','\t\t\tName: "UVMap"','\t\t\tMappingInformationType: "ByPolygonVertex"','\t\t\tReferenceInformationType: "IndexToDirect"',vec('UV',attr(uv),3),vec('UVIndex',indices,3),'\t\t}',
      '\t\tLayer: 0 {','\t\t\tVersion: 100','\t\t\tLayerElement:  {','\t\t\t\tType: "LayerElementUV"','\t\t\t\tTypedIndex: 0','\t\t\t}','\t\t}','\t}'].join('\n'));
    objects.push(['\tModel: '+model+', "Model::Part'+i+'", "Mesh" {','\t\tVersion: 232','\t\tProperties70:  {','\t\t\tP: "Lcl Translation", "Lcl Translation", "", "A",'+part.center.toArray().join(','),'\t\t}','\t}'].join('\n'));
    connect(geo,model);connect(model,0);
    if(!part.animated)return;
    const times=Array.from({length:steps},(_,k)=>duration*k/(steps-1));
    for(const channel of ['T','R']){
    const curveNode=id++;objects.push('\tAnimationCurveNode: '+curveNode+', "AnimCurveNode::'+channel+'", "" {\n\t}');connect(curveNode,model,channel==='T'?'Lcl Translation':'Lcl Rotation');connect(curveNode,layer);
    ['X','Y','Z'].forEach((axis,k)=>{
      const values=times.map(t=>channel==='T'?sample(part,i,t).getComponent(k):T.MathUtils.radToDeg(new T.Euler().setFromQuaternion(pose(part,t).q,'ZYX')[axis.toLowerCase()]));
      if(channel==='R')for(let j=1;j<values.length;j++)values[j]-=360*Math.round((values[j]-values[j-1])/360);
      const curve=id++;objects.push(['\tAnimationCurve: '+curve+', "AnimCurve::'+axis+'", "" {',vec('KeyTime',times.map(t=>Math.round(t*46186158000))),vec('KeyValueFloat',values),'\t}'].join('\n'));
      connect(curve,curveNode,'d|'+axis);
    });
    }
  });
  return ['; FBX 7.4.0 project file','FBXHeaderExtension:  {','\tFBXHeaderVersion: 1003','\tFBXVersion: 7400','}','GlobalSettings:  {','\tProperties70:  {','\t\tP: "UnitScaleFactor", "double", "Number", "",100','\t}','}','Objects:  {',...objects,'}','Connections:  {',...connections,'}',''].join('\n');
}

export async function meshFile(parts,material,format,steps,seconds){
  const group=new T.Group(),tracks=[],times=Array.from({length:steps},(_,i)=>seconds*i/(steps-1));
  parts.forEach((part,i)=>{
    const mesh=new T.Mesh(part.geometry,material);mesh.name='Part'+i;mesh.position.copy(part.center);group.add(mesh);
    if(part.animated)tracks.push(new T.VectorKeyframeTrack(mesh.name+'.position',times,times.flatMap(t=>sample(part,i,t).toArray())));
    if(part.animated)tracks.push(new T.QuaternionKeyframeTrack(mesh.name+'.quaternion',times,times.flatMap(t=>pose(part,t).q.toArray())));
  });
  group.updateMatrixWorld(true);
  if(format==='obj')return new OBJExporter().parse(group);
  if(format==='fbx')return fbx(parts,steps,seconds);
  if(format==='glb')return new GLTFExporter().parseAsync(group,{binary:true,animations:tracks.length?[new T.AnimationClip('Break',seconds,tracks)]:[]});
  // One texel per vertex, one row per frame. UV2 binds each vertex to its column.
  const width=parts.reduce((sum,p)=>sum+p.geometry.attributes.position.count,0);
  if(width>16384||width*steps>4000000)throw Error('VAT 크기가 한도를 초과합니다. 메시 분할 수 또는 프레임 수를 줄이세요.');
  const xyz=new Float32Array(width*steps*4),normals=new Float32Array(width*steps*4); let start=0;
  parts.forEach((p,i)=>{
    const position=p.geometry.attributes.position;
    const lookup=new Float32Array(position.count*2);
    for(let v=0;v<position.count;v++)lookup[v*2]=(start+v+.5)/width;
    const g=p.geometry.clone();g.setAttribute('uv1',new T.BufferAttribute(lookup,2));group.children[i].geometry=g;
    for(let frame=0;frame<steps;frame++){
      const f=pose(p,times[frame]),location=f.pos.clone().sub(p.center);
      const bind=new T.Vector3(),delta=new T.Vector3();
      for(let v=0;v<position.count;v++){
        bind.fromBufferAttribute(position,v);delta.copy(bind).applyQuaternion(f.q).sub(bind).add(location);
        const i=(frame*width+start+v)*4;xyz.set([delta.x,delta.y,delta.z,1],i);
        const n=bind.fromBufferAttribute(p.geometry.attributes.normal,v).applyQuaternion(f.q).normalize();normals.set([n.x,n.y,n.z,1],i);
      }
    }
    start+=position.count;
  });
  try{
    const binary=await new GLTFExporter().parseAsync(group,{binary:true});
    return zip({'mesh.glb':new Uint8Array(binary),'offsets.exr':await exr(xyz,width,steps),'normals.exr':await exr(normals,width,steps),'EmberVAT.hlsl':strToU8(vatSource),'layout.json':jsonBytes({width,frames:steps,seconds,space:'mesh local translation delta',column:'TEXCOORD_1.x',time:times,filter:'nearest',rowOrder:'frame 0 first in source buffer'})});
  }finally{group.children.forEach(m=>m.geometry.dispose());}
}

