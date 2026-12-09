import * as T from 'three';
import { EXRExporter } from 'three/addons/exporters/EXRExporter.js';

export const operations=['ring','flare','noise','slash','rays','spiral','advection','add','multiply','subtract','dissolve'];
export const controls={value:['계수',0,64,1],scale:['크기',.05,8,1],angle:['회전',-360,360,0],offsetX:['X 이동',-2,2,0],offsetY:['Y 이동',-2,2,0],opacity:['불투명도',0,1,1]};
export const recipes={
  'Flux':[['advection',4]],
  'Orbit':[['ring',3],['rays',12],['multiply',1,0,1],['ring',1],['add',0.8,2,3]],
  'Nebula':[['noise',5],['spiral',2],['multiply',1,0,1],['flare',1],['add',0.55,2,3]],
  'Wake':[['slash',2],['noise',8],['multiply',1,0,1]]
};
export function recipe(name){return recipes[name].map(([op,value,a=0,b=0])=>({op,value,a,b,keys:[]}));}
export function valueAt(node,t){
  const k=node.keys;
  if(!k.length)return node.value;
  if(t<=k[0][0])return k[0][1];
  for(let i=1;i<k.length;i++)if(t<=k[i][0]){
    const f=(t-k[i-1][0])/(k[i][0]-k[i-1][0]);
    return k[i-1][1]*(1-f)+k[i][1]*f;
  }
  return k.at(-1)[1];
}
function noise(x,y,seed){
  const i=Math.floor(x),j=Math.floor(y);
  const hash=(a,b)=>{let h=Math.imul(a,374761393)+Math.imul(b,668265263)+Math.imul(seed,1103515245);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;};
  let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);
  return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v;
}
Object.assign(controls,{octaves:['옥타브',1,8,5],flow:['흐름 주파수',.1,12,3],warp:['이류 강도',0,5,1.1]});
function advect(x,y,t,frequency,octaves,flow,warp,seed){
  const bendX=noise(x*flow+Math.cos(t)*.35,y*flow+Math.sin(t)*.35,seed)-.5;
  const bendY=noise(x*flow-Math.sin(t)*.35+13,y*flow+Math.cos(t)*.35,seed+19)-.5;
  let u=(x+warp*bendX)*frequency,v=(y+warp*bendY)*frequency,strength=1,sum=0,total=0;
  for(let o=0;o<octaves;o++){sum+=noise(u,v,seed+o*97)*strength;total+=strength;u=u*2.01+7;v=v*2.01-11;strength*=.5;}
  return Math.min(1,Math.max(0,.5+(.5-sum/total)*1.6+.28*Math.cos(18*sum/total+warp*bendX*4)));
}
export function renderTexture(s,size,t,height=size){
  const image=new Uint8ClampedArray(size*height*4),values=new Float32Array(s.nodes.length);
  const params=s.nodes.map(n=>valueAt(n,t)),rgb=[1,3,5].map(i=>parseInt(s.color.slice(i,i+2),16));
  const transforms=s.nodes.map(n=>{
    const val=k=>n.tracks?.[k]?valueAt(n.tracks[k],t):controls[k][3];
    const turn=val('angle')*Math.PI/180,scale=val('scale');
    return [Math.cos(turn)/scale,Math.sin(turn)/scale,val('offsetX'),val('offsetY'),val('opacity'),Math.round(val('octaves')),val('flow'),val('warp')];
  });
  const angle=2*Math.PI*t;
  for(let j=0;j<height;j++)for(let i=0;i<size;i++){
    const u=(i+.5)/size*2-1,vv=(j+.5)/height*2-1;
    for(let k=0;k<s.nodes.length;k++){
      const n=s.nodes[k],p=params[k],a=values[n.a],b=values[n.b];
      const [c,sn,dx,dy,alpha]=transforms[k],x=(u-dx)*c-(vv-dy)*sn,y=(u-dx)*sn+(vv-dy)*c;
      let v;
      switch(n.op){
        case 'ring':{const r=Math.hypot(x,y);v=Math.pow(.5+.5*Math.cos(r*p*9),18)*Math.max(0,1-r**6);break;}
        case 'flare':v=Math.exp(-(x*x+y*y)*(3+2*p));break;
        case 'rays':v=(.5+.5*Math.cos(Math.atan2(y,x)*Math.round(p)+angle))**4;break;
        case 'spiral':v=(.5+.5*Math.cos(Math.atan2(y,x)*3+Math.hypot(x,y)*p*12-angle))**4;break;
        case 'slash':v=Math.exp(-(((y-x*x*.65)*p*8)**2))*(1-Math.min(1,Math.abs(x)));break;
        case 'noise':v=noise(x*p+Math.cos(angle)*.4,y*p+Math.sin(angle)*.4,s.seed);break;
        case 'advection':v=advect(x,y,angle,p,transforms[k][5],transforms[k][6],transforms[k][7],s.seed);break;
        case 'multiply':v=a*b*p;break;
        case 'subtract':v=a-b*p;break;
        case 'dissolve':v=b>=p?a:0;break;
        default:v=a+b*p;
      }
      values[k]=Math.min(1,Math.max(0,v))*alpha;
    }
    const v=values.at(-1),offset=(j*size+i)*4;
    for(let c=0;c<3;c++)image[offset+c]=rgb[c]*(.35+.65*v);
    image[offset+3]=Math.round(v*255);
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

