import {TGALoader} from 'three/addons/loaders/TGALoader.js';
import {encode} from 'fast-png';
export async function imageURI(file){
  if(file.size>5e6)throw Error('5 MB 이하 이미지를 선택하세요.');
  let blob=file;
  if(/\.tga$/i.test(file.name)){
    const buffer=await file.arrayBuffer();if(buffer.byteLength<18)throw Error('TGA 헤더를 읽을 수 없습니다.');
    const header=new DataView(buffer),pixels=header.getUint16(12,true)*header.getUint16(14,true);
    if(!pixels||pixels>4194304)throw Error('TGA 최대 419만 픽셀입니다.');
    const {data,width,height}=new TGALoader().parse(buffer);
    blob=new Blob([encode({data,width,height,channels:4})],{type:'image/png'});
    if(blob.size>5e6)throw Error('변환된 PNG가 5 MB를 초과합니다.');
  }else if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('PNG, JPEG, WebP 또는 TGA를 선택하세요.');
  return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(blob);});
}
const limit=v=>Math.max(0,Math.min(255,Math.round(v)));
export function processImage(source,settings){
  const {width:w,height:h}=source,bytes=new Uint8ClampedArray(source.data);
  const key=[1,3,5].map(i=>parseInt(settings.keyColor.slice(i,i+2),16));const channels=['r','g','b','a'];
  for(let i=0;i<bytes.length;i+=4){
    const r=bytes[i],g=bytes[i+1],b=bytes[i+2],luma=limit(.2126*r+.7152*g+.0722*b);
    let alpha=bytes[i+3];
    if(settings.remove!=='off'){
      const distance=settings.remove==='color'?Math.hypot(r-key[0],g-key[1],b-key[2])/Math.sqrt(3):settings.remove==='black'?luma:255-luma;
      alpha*=Math.max(0,Math.min(1,(distance-settings.tolerance)/Math.max(1,settings.softness)));
    }
    const input=[r,g,b,alpha];
    for(let k=0;k<4;k++){
      const channel=settings['out'+'RGBA'[k]],n=channels.indexOf(channel);
      bytes[i+k]=n>=0?input[n]:channel==='luma'?luma:channel==='one'?255:0;
    }
  }
  return {width:w,height:h,data:bytes};
}
export async function readImage(uri){
  const image=new Image();image.src=uri;await image.decode();
  if(image.width*image.height>16777216)throw Error('입력 이미지 최대 1,677만 픽셀입니다.');
  const scale=Math.min(1,2048/Math.max(image.width,image.height)),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(image.width*scale));c.height=Math.max(1,Math.round(image.height*scale));
  const ctx=c.getContext('2d');ctx.drawImage(image,0,0,c.width,c.height);return ctx.getImageData(0,0,c.width,c.height);
}
