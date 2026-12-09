import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {SimplifyModifier} from 'three/addons/modifiers/SimplifyModifier.js';

export const primitives={sphere:'구',torus:'토러스',disc:'원판',plane:'평면',cylinder:'원통',cone:'원뿔',pyramid:'피라미드',helix:'나선 튜브',arc:'호형 띠',capsule:'캡슐',crystal:'결정',rock:'바위',pillar:'기둥',obelisk:'오벨리스크',statue:'동상',urn:'항아리',barrel:'배럴',cross:'교차 빔',chips:'파편 묶음',panel:'9분할 패널',bar:'게이지 바',progress:'진행 링',radial:'부채꼴',ngon:'다각형 패널',outline:'사각 테두리'};
export function primitive(s){
  const k=s.segments,h=Math.max(3,k>>1),r=s.radius;
  switch(s.form){
    case 'rock':{
      const g=new T.IcosahedronGeometry(1,2),pos=g.attributes.position;
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
        const scale=.84+.13*Math.sin(x*7+s.seed)*Math.cos(z*5-y*4)+.04*Math.cos(y*9+x*6);
        pos.setXYZ(i,x*scale,y*scale*.8,z*scale);
      }
      g.computeVertexNormals();return g;
    }
    case 'obelisk': case 'pillar': case 'statue': case 'urn': case 'barrel':{
      const profiles={
        obelisk:[[.74,-1],[.74,-.8],[.48,-.77],[.33,.65],[0,1]],
        pillar:[[.77,-1],[.77,-.86],[.58,-.82],[.47,-.72],[.45,.72],[.61,.82],[.77,.87],[.77,1]],
        statue:[[.65,-1],[.65,-.83],[.36,-.8],[.42,-.35],[.24,.06],[.45,.36],[.18,.51],[.15,.56],[.26,.68],[.24,.89],[.13,.99]],
        urn:[[.33,-1],[.46,-.89],[.4,-.76],[.68,-.48],[.79,-.05],[.67,.28],[.31,.57],[.25,.8],[.37,.89],[.36,.98],[.23,.98],[.2,.84],[.2,.6]],
        barrel:[[.49,-1],[.62,-.88],[.67,-.61],[.72,0],[.67,.61],[.62,.88],[.49,1]]
      };
      const profile=profiles[s.form],sides=s.form==='obelisk'?4:k;
      return new T.LatheGeometry([[0,profile[0][1]],...profile,[0,profile.at(-1)[1]]].map(([x,y])=>new T.Vector2(x,y)),sides);
    }
    case 'cross':{
      const planes=[0,Math.PI/3,2*Math.PI/3].map(a=>new T.PlaneGeometry(2,.55,h,1).rotateY(a));const g=mergeGeometries(planes);planes.forEach(p=>p.dispose());return g;
    }
    case 'chips':{
      const pieces=Array.from({length:Math.min(32,h)},(_,i)=>{const a=i*2.39996+s.seed,b=.16+Math.sqrt(i/h)*.7;return new T.IcosahedronGeometry(.1+.09*Math.abs(Math.sin(a)),0).scale(.7,1.3,.65).rotateZ(a).translate(b*Math.cos(a),.15*Math.sin(i*5),b*Math.sin(a));});
      const g=mergeGeometries(pieces);pieces.forEach(p=>p.dispose());return g;
    }
    case 'panel':{
      const g=new T.PlaneGeometry(2,1.3,3,3),pos=g.attributes.position,edge=Math.min(.48,r);
      for(let i=0;i<pos.count;i++){const col=i%4,row=i>>2;pos.setXY(i,[-1,-1+edge,1-edge,1][col],[.65,.65-edge,-.65+edge,-.65][row]);}return g;
    }
    case 'bar':return new T.PlaneGeometry(2,.25,h,1);
    case 'progress':return new T.RingGeometry(.7,1,k,1,Math.PI/2,Math.PI*(s.advanced?.dimensions?.sweep??270)/180);
    case 'radial':return new T.CircleGeometry(1,k,0,Math.PI*(s.advanced?.dimensions?.sweep??270)/180);
    case 'ngon':return new T.CircleGeometry(1,Math.min(16,Math.max(3,Math.round(k/4))));
    case 'outline':{
      const shape=new T.Shape();shape.moveTo(-1,-.65);shape.lineTo(1,-.65);shape.lineTo(1,.65);shape.lineTo(-1,.65);shape.closePath();
      const edge=Math.min(.55,r),hole=new T.Path(),x=1-edge,y=.65-edge;hole.moveTo(-x,-y);hole.lineTo(-x,y);hole.lineTo(x,y);hole.lineTo(x,-y);hole.closePath();shape.holes.push(hole);return new T.ShapeGeometry(shape);
    }
    case 'sphere':return new T.SphereGeometry(1,k,h);
    case 'torus':return new T.TorusGeometry(.85,r,h,k);
    case 'disc':return new T.CircleGeometry(1,k);
    case 'plane':return new T.PlaneGeometry(2,2,h,h);
    case 'cylinder':return new T.CylinderGeometry(.7,.7,2,k,h);
    case 'cone':return new T.ConeGeometry(.85,2,k,h);
    case 'pyramid':return new T.ConeGeometry(1,1.8,4,1);
    case 'arc':return new T.RingGeometry(Math.max(.02,1-r),1,k,2,0,Math.PI*1.5);
    case 'capsule':return new T.CapsuleGeometry(.5,1,h,k);
    case 'crystal':return new T.OctahedronGeometry(1,0);
    case 'helix':{
      const path=Array.from({length:k+1},(_,i)=>new T.Vector3(.8*Math.cos(i/k*Math.PI*4),i/k*2-1,.8*Math.sin(i/k*Math.PI*4)));
      return new T.TubeGeometry(new T.CatmullRomCurve3(path),k,r*.5,10,false);
    }
  }
}
export function mapUV(g,s){
  const dims=s.advanced.dimensions;g.scale(dims.width,dims.height,dims.depth);
  const {projection,tileU,tileV,flipU,flipV,turn,swap}=s.advanced.uv;
  const uv=g.attributes.uv,pos=g.attributes.position;
  g.computeBoundingBox();const {min,max}=g.boundingBox,unit=(v,lo,hi)=>(v-lo)/Math.max(.00001,hi-lo);
  for(let i=0;i<pos.count;i++){
    let u=uv.getX(i),v=uv.getY(i);const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    if(projection==='xy'||projection==='xz'){u=unit(x,min.x,max.x);v=projection==='xy'?unit(y,min.y,max.y):unit(z,min.z,max.z);}
    if(projection==='cylinder'){u=.5+Math.atan2(z-(min.z+max.z)/2,x-(min.x+max.x)/2)/(Math.PI*2);v=unit(y,min.y,max.y);}
    if(swap)[u,v]=[v,u];if(flipU)u=1-u;if(flipV)v=1-v;
    if(turn==='90')[u,v]=[1-v,u];if(turn==='180')[u,v]=[1-u,1-v];if(turn==='270')[u,v]=[v,1-u];
    uv.setXY(i,u*tileU,v*tileV);
  }
  uv.needsUpdate=true;return g;
}
export async function lod(source,ratio){
  if(!ratio||ratio>=1)return source.clone();
  const count=source.attributes.position.count;
  if(count>18000)throw Error('현재 LOD 간소화는 정점 18,000개 이하에서 사용할 수 있습니다.');
  const modifier=new SimplifyModifier();
  // A zero-collapse pass welds compatible vertices before choosing the removal count.
  const welded=await modifier.modify(source,0);const n=welded.attributes.position.count;
  try{return await modifier.modify(welded,Math.max(0,n-Math.max(5,Math.ceil(n*ratio))));}finally{welded.dispose();}
}
