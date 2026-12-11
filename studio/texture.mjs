import {procedural,proceduralImage} from './procedural.mjs';
import {remapTime,effectSettings,effectAt} from './animated-effects.mjs';
import {multiOps,multiImage} from './multi-texture.mjs';
import {mapFilters,renderMap} from './map-filters.mjs';
import {trailFields} from './trail.mjs';
import {coordinateFilters,resample} from './resample.mjs';
import {evaluate as valueAt,colorAt} from './curves.mjs';
export {valueAt};
import * as T from 'three';
import { EXRExporter } from 'three/addons/exporters/EXRExporter.js';

import {generators,blends,pattern,blend} from './patterns.mjs';
import {filters,filterImage,radius as filterRadius} from './filters.mjs';
export const compositeOps=new Set(['add','multiply','subtract','dissolve',...Object.keys(blends),...Object.keys(multiOps),...Object.keys(filters)]);
export const operations=['ring','flare','noise','slash','rays','spiral','advection','add','multiply','subtract','dissolve',...Object.keys(generators),...Object.keys(blends),...Object.keys(multiOps),...Object.keys(filters)];
export const controls={value:['계수',0,64,1],scale:['크기',.05,8,1],angle:['회전',-360,360,0],offsetX:['X 이동',-2,2,0],offsetY:['Y 이동',-2,2,0],opacity:['불투명도',0,1,1]};
export const recipes={
  'Storm':[['lightning',5],['fbm',4],['multiply',1,0,1]],
  'Fault':[['cracks',6],['ridged',4],['screen',.5,0,1]],
  'Signal':[['hex',7],['portal',3],['max',1,0,1]],
  'Flux':[['advection',4]],
  'Orbit':[['ring',3],['rays',12],['multiply',1,0,1],['ring',1],['add',0.8,2,3]],
  'Nebula':[['noise',5],['spiral',2],['multiply',1,0,1],['flare',1],['add',0.55,2,3]],
  'Wake':[['slash',2],['noise',8],['multiply',1,0,1]]
};
export function recipe(name){return recipes[name].map(([op,value,a=0,b=0])=>({op,value,a,b,keys:[]}));}
function noise(x,y,seed){
  const i=Math.floor(x),j=Math.floor(y);
  const hash=(a,b)=>{let h=Math.imul(a,374761393)+Math.imul(b,668265263)+Math.imul(seed,1103515245);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;};
  let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);
  return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v;
}
Object.assign(controls,{...Object.fromEntries(Object.entries(trailFields).map(([k,v])=>[k,v.slice(0,4)])),radius:['링 반경',0,1.5,.6],width:['두께',.002,1,.09],softInner:['안쪽 페더',.001,1,.04],softOuter:['바깥 페더',.001,1,.09],stretchX:['가로 배율',.05,16,1],stretchY:['세로 배율',.05,16,1],gain:['명암 대비',.05,8,1],bias:['밝기 오프셋',-1,1,0],phase:['시간 위상',-1,1,0],nodeSeed:['시드 오프셋',0,99999,0],octaves:['옥타브',1,8,5],flow:['흐름 주파수',.1,12,3],warp:['이류 강도',0,5,1.1]});
function advect(x,y,t,frequency,octaves,flow,warp,seed){
  const bendX=noise(x*flow+Math.cos(t)*.35,y*flow+Math.sin(t)*.35,seed)-.5;
  const bendY=noise(x*flow-Math.sin(t)*.35+13,y*flow+Math.cos(t)*.35,seed+19)-.5;
  let u=(x+warp*bendX)*frequency,v=(y+warp*bendY)*frequency,strength=1,sum=0,total=0;
  for(let o=0;o<octaves;o++){sum+=noise(u,v,seed+o*97)*strength;total+=strength;u=u*2.01+7;v=v*2.01-11;strength*=.5;}
  return Math.min(1,Math.max(0,.5+(.5-sum/total)*1.6+.28*Math.cos(18*sum/total+warp*bendX*4)));
}
export function renderTexture(s,size,t,height=size,start=0,rows=height,depth=8){
  if(s.nodes.some(n=>n.op==='time'))return renderFiltered({...s,graphPixels:s.graphPixels,nodes:timedBranches(s.nodes,t)},size,t,height,start,rows,depth);
  if(s.nodes.some(n=>n.imageUri||procedural(n.op)||Object.hasOwn(multiOps,n.op)||n.op==='distortRG'||n.op==='alphaMask'||n.nativeTarget?.startsWith('blend:')||n.tint||n.tintTrack||Object.hasOwn(filters,n.op)))return renderFiltered(s,size,t,height,start,rows,depth);
  return renderBase(s,size,t,height,start,rows,depth);
}
// A shared input can feed two branches at different times. Only duplicate work for distinct clocks.
function timedBranches(nodes,time){
  const plan=[],memo=new Map();
  function at(index,t){
    const key=index+'@'+t;if(memo.has(key))return memo.get(key);
    const src=nodes[index],n={...src,sampleTime:t,a:0,b:0};
    if(src.op==='time'&&src.inputs?.in!=null){
      const id=at(src.inputs.in,remapTime(t,effectSettings('time',effectAt(src,t))));memo.set(key,id);return id;
    }
    if(plan.length>1024)throw Error('한 프레임의 서로 다른 시간 분기가 너무 많습니다.');
    if(Object.hasOwn(multiOps,src.op))n.inputs=Object.fromEntries(Object.entries(src.inputs||{}).map(([port,idx])=>[port,at(idx,t)]));
    else if(compositeOps.has(src.op)){n.a=at(src.a,t);n.b=Object.hasOwn(filters,src.op)?n.a:at(src.b,t);}
    const id=plan.push(n)-1;memo.set(key,id);return id;
  }
  at(nodes.length-1,time);return plan;
}
function renderFiltered(s,w,t,h,start,rows,depth){
  const max=depth===16?65535:255,Type=depth===16?Uint16Array:Uint8ClampedArray,result=new Type(w*rows*4);
  const values=s.nodes.map(n=>valueAt(n,n.sampleTime??t)),halo=s.nodes.reduce((v,n,i)=>v+filterRadius(n.op,values[i]),0);
  const global=s.nodes.some(n=>n.op==='scatter'||n.op==='shine'||n.op==='maskedBlend'&&Number(n.multiSettings?.mode)===17||Object.hasOwn(mapFilters,n.op)||n.op==='distortRG'||Object.hasOwn(coordinateFilters,n.op)),step=global?h:64;
  if(global&&w*h>16777216)throw Error('좌표 필터의 중간 이미지는 최대 4096² 픽셀입니다. 슈퍼샘플링을 줄이세요.');
  for(let top=start;top<start+rows;top+=step){
    const count=Math.min(step,start+rows-top),y=global?0:Math.max(0,top-halo),total=global?h:Math.min(h,top+count+halo)-y,buffers=[];
    const lastUse=new Map();for(const [i,n] of s.nodes.entries())if(Object.hasOwn(multiOps,n.op)){for(const k of Object.values(n.inputs||{}))lastUse.set(k,i);}else if(compositeOps.has(n.op)){lastUse.set(n.a,i);if(!Object.hasOwn(filters,n.op))lastUse.set(n.b,i);}
    for(const [i,n] of s.nodes.entries()){
      const clock=n.sampleTime??t;
      if(Object.hasOwn(multiOps,n.op)){
        const inputs=Object.fromEntries(Object.entries(n.inputs||{}).map(([k,v])=>[k,buffers[v]]));
        buffers.push(multiImage(n.op,inputs,w*total*4,w,max,effectAt(n,clock),clock));
        for(const v of Object.values(n.inputs||{}))if(lastUse.get(v)===i)buffers[v]=null;
        continue;
      }
      const a=buffers[n.a],b=buffers[n.b],v=values[i];
      if(lastUse.get(n.a)===i)buffers[n.a]=null;if(lastUse.get(n.b)===i)buffers[n.b]=null;
      if(n.layerDisabled){buffers.push(a||new Type(w*total*4));continue;}
      if(procedural(n.op)){
        const params=effectAt(n,clock),tint=n.tintTrack?valueAt({...n.tintTrack,value:n.tint||s.color},clock):s.colorTrack?colorAt(s,clock):n.effectTracks?.out_colorB?params.out_colorB:n.tint;
        buffers.push(proceduralImage({...n,tint,materialParams:params},w,h,y,total,depth,v,s.seed,n.tracks?.opacity?valueAt(n.tracks.opacity,clock):1,clock));continue;
      }
      if(Object.hasOwn(coordinateFilters,n.op)){
        const p=Object.fromEntries(['angle','offsetX','offsetY'].map(k=>[k,n.tracks?.[k]?valueAt(n.tracks[k],clock):0]));
        buffers.push(resample(n.op,a,w,total,v,p));continue;
      }
      if(Object.hasOwn(mapFilters,n.op)){buffers.push(renderMap(n.op,a,w,total,v,max,n.mapSettings));continue;}
      if(Object.hasOwn(filters,n.op)){buffers.push(filterImage(n.op,a,w,total,v,max,n.tracks?.angle?valueAt(n.tracks.angle,clock):0));continue;}
      if(!compositeOps.has(n.op)){buffers.push(renderBase({...s,color:n.tint||colorAt(s,clock),colorTrack:n.tintTrack||null,imagePixels:n.imageUri?s.graphPixels?.get(n.imageUri):s.imagePixels,nodes:[n]},w,clock,h,y,total,depth));continue;}
      const out=new Type(a.length),opacity=n.tracks?.opacity?valueAt(n.tracks.opacity,clock):1;
      if(n.op==='alphaMask'||n.op==='distortRG'){
        const weight=Math.max(0,Math.min(1,v)),amount=n.distort??.05;
        for(let k=0;k<a.length;k+=4){
          let j=k;
          if(n.op==='distortRG'){
            const u=Math.round(k/4%w+(2*b[k]/max-1)*w*amount),row=Math.round(Math.floor(k/4/w)+(2*b[k+1]/max-1)*total*amount);
            j=4*(Math.max(0,Math.min(total-1,row))*w+Math.max(0,Math.min(w-1,u)));
          }
          for(let c=0;c<4;c++){
            const target=n.op==='alphaMask'&&c===3?a[k+3]*b[k+3]/max:a[j+c];out[k+c]=(a[k+c]+(target-a[k+c])*weight)*opacity;
          }
        }
        buffers.push(out);continue;
      }
      for(let k=0;k<a.length;k++){const x=a[k]/max,z=b[k]/max;
        const value=n.nativeTarget?.startsWith('blend:')?x+Math.max(0,Math.min(1,v))*((n.op==='add'?Math.min(1,x+z):n.op==='multiply'?x*z:n.op==='subtract'?Math.max(0,x-z):blend(n.op,x,z,1))-x):n.op==='add'?x+v*z:n.op==='multiply'?x*z*v:n.op==='subtract'?x-v*z:n.op==='dissolve'?(b[k-k%4+3]/max>=v?x:0):blend(n.op,x,z,v);
        out[k]=Math.round(max*Math.max(0,Math.min(1,value*opacity)));}
      buffers.push(out);
    }
    result.set(buffers.at(-1).subarray((top-y)*w*4,(top-y+count)*w*4),(top-start)*w*4);
  }
  return result;
}
function renderBase(s,size,t,height,start,rows,depth){
  const max=depth===16?65535:255;const image=depth===16?new Uint16Array(size*rows*4):new Uint8ClampedArray(size*rows*4),values=new Float32Array(s.nodes.length);
  const params=s.nodes.map(n=>valueAt(n,t)),rgb=[1,3,5].map(i=>parseInt(colorAt(s,t).slice(i,i+2),16));
  const transforms=s.nodes.map(n=>{
    const val=k=>n.tracks?.[k]?valueAt(n.tracks[k],t):controls[k][3];
    const turn=val('angle')*Math.PI/180,scale=val('scale');
    return [Math.cos(turn)/scale,Math.sin(turn)/scale,val('offsetX'),val('offsetY'),val('opacity'),Math.round(val('octaves')),val('flow'),val('warp'),val('stretchX'),val('stretchY'),val('gain'),val('bias'),val('phase')*2*Math.PI,s.seed+Math.round(val('nodeSeed')),val('radius'),val('width'),val('softInner'),val('softOuter'),...Object.keys(trailFields).map(val)];
  });
  const clock=2*Math.PI*t;const source=s.imagePixels,finalImage=source&&s.nodes.at(-1).op==='image'&&s.advanced?.source.output==='color';
  for(let j=0;j<rows;j++)for(let i=0;i<size;i++){
    let sourceOffset=-1;const u=(i+.5)/size*2-1,vv=(start+j+.5)/height*2-1;
    for(let k=0;k<s.nodes.length;k++){
      const n=s.nodes[k],p=params[k],a=values[n.a],b=values[n.b];
      const tr=transforms[k],[c,sn,dx,dy,alpha]=tr,angle=clock+tr[12],seed=tr[13];
      // Re-enter across the canvas boundary before the node's local rotation and stretch.
      let U=u-dx,V=vv-dy;
      if(s.wrap){U-=2*Math.floor((U+1)/2);V-=2*Math.floor((V+1)/2);}
      const x=(U*c-V*sn)/tr[8],y=(U*sn+V*c)/tr[9];
      let v;
      switch(n.op){
        case 'image':{
          if(!source||Math.abs(x)>1||Math.abs(y)>1){v=0;break;}
          const ix=Math.min(source.width-1,Math.max(0,Math.floor((x+1)*.5*source.width))),iy=Math.min(source.height-1,Math.max(0,Math.floor((y+1)*.5*source.height))),j=(ix+iy*source.width)*4;
          if(finalImage&&k===s.nodes.length-1)sourceOffset=j;
          v=source.data[j+3]/255*(.2126*source.data[j]+.7152*source.data[j+1]+.0722*source.data[j+2])/255*p;break;
        }
        case 'trail':{
          const u=(x+1)*.5,edge=(1-y)*.5-tr[18],thick=tr[19];
          const core=Math.exp(-Math.pow(edge/thick,2)),tail=edge<0?Math.exp(edge/tr[20]):0;
          const grain=noise(u*3+angle*.06,y*46,seed),streak=1-tr[25]*.5*(1-grain);
          const outside=edge>=0?Math.exp(-edge/Math.max(.001,tr[22]*.5))*.1:0;
          const head=Math.min(1,Math.max(0,(1-u)/tr[24]));
          const onset=Math.min(.85,tr[26]*(.82+Math.max(0,-edge)*1.65));
          const strength=Math.pow(Math.max(0,(u-onset)/(1-onset)),tr[23]);
          v=Math.max(core,outside,tr[21]*tail*streak)*strength*head*p;break;
        }
        case 'bandRing':{const d=Math.hypot(x,y)-tr[14],edge=Math.max(0,Math.abs(d)-tr[15]/2)/(d<0?tr[16]:tr[17]);v=Math.exp(-edge*edge)*p;break;}
        case 'ring':{const r=Math.hypot(x,y);v=Math.pow(.5+.5*Math.cos(r*p*9),18)*Math.max(0,1-r**6);break;}
        case 'flare':v=Math.exp(-(x*x+y*y)*(3+2*p));break;
        case 'rays':v=(.5+.5*Math.cos(Math.atan2(y,x)*Math.round(p)+angle))**4;break;
        case 'spiral':v=(.5+.5*Math.cos(Math.atan2(y,x)*3+Math.hypot(x,y)*p*12-angle))**4;break;
        case 'slash':v=Math.exp(-(((y-x*x*.65)*p*8)**2))*(1-Math.min(1,Math.abs(x)));break;
        case 'noise':v=noise(x*p+Math.cos(angle)*.4,y*p+Math.sin(angle)*.4,seed);break;
        case 'advection':v=advect(x,y,angle,p,transforms[k][5],transforms[k][6],transforms[k][7],seed);break;
        case 'multiply':v=a*b*p;break;
        case 'subtract':v=a-b*p;break;
        case 'dissolve':v=b>=p?a:0;break;
        case 'add':v=a+b*p;break;
        default:v=compositeOps.has(n.op)?blend(n.op,a,b,p):pattern(n.op,x,y,p,angle,seed,noise);
      }
      values[k]=Math.min(1,Math.max(0,(v-.5)*tr[10]+.5+tr[11]))*alpha;
    }
    const v=values.at(-1),offset=(j*size+i)*4;
    if(finalImage){
      if(sourceOffset>=0){
        const tr=transforms.at(-1),data=source.data;
        for(let c=0;c<3;c++)image[offset+c]=Math.round(max*Math.max(0,Math.min(1,(data[sourceOffset+c]/255-.5)*tr[10]+.5+tr[11])));
        image[offset+3]=Math.round(max*Math.min(1,data[sourceOffset+3]/255*params.at(-1))*tr[4]);
      }
      continue;
    }
    for(let c=0;c<3;c++)image[offset+c]=Math.round(rgb[c]*(max/255)*(.35+.65*v));
    if(s.nodes.length===1&&s.nodes[0].op==='trail'){for(let c=0;c<3;c++)image[offset+c]=Math.round(rgb[c]/255*v*max);image[offset+3]=max;}else image[offset+3]=Math.round(v*max);
  }
  return image;
}
export async function exr(data,width,height){
  const stride=width*4,bottomUp=new Float32Array(data.length);
  for(let y=0;y<height;y++)bottomUp.set(data.subarray(y*stride,(y+1)*stride),(height-1-y)*stride);
  const tex=new T.DataTexture(bottomUp,width,height,T.RGBAFormat,T.FloatType);
  try{return await new EXRExporter().parse(tex,{type:T.FloatType});}finally{tex.dispose();}
}
export async function encodeImage(pixels,size,format,height=size){
  if(format==='exr')return exr(Float32Array.from(pixels,x=>x/255),size,height);
  if(format==='tga'){
    const out=new Uint8Array(18+pixels.length); const header=new DataView(out.buffer);
    out[2]=2; header.setUint16(12,size,true);header.setUint16(14,height,true);out[16]=32;out[17]=40;
    for(let i=0;i<pixels.length;i+=4)out.set([pixels[i+2],pixels[i+1],pixels[i],pixels[i+3]],18+i);
    return out;
  }
  const bytes=new Uint8Array(128+pixels.length),h=new Uint32Array(bytes.buffer,0,32);
  h[0]=0x20534444;h[1]=124;h[2]=0x100f;h[3]=height;h[4]=size;h[5]=size*4;
  h[19]=32;h[20]=0x41;h[22]=32;h[23]=0xff;h[24]=0xff00;h[25]=0xff0000;h[26]=0xff000000;h[27]=0x1000;
  bytes.set(pixels,128);return bytes;
}

