import {encodeDDS,downsampleMip} from './dds.mjs';

// The preview consumes the same compressed blocks written by the DDS exporter.
export function inspectTexture(pixels,width,height,mip,compression){
  for(let i=0;i<mip&&(width>1||height>1);i++){
    pixels=downsampleMip(pixels,width,height);width=Math.max(1,width>>1);height=Math.max(1,height>>1);
  }
  if(compression==='rgba')return {pixels:new Uint8ClampedArray(pixels.buffer,pixels.byteOffset,pixels.length),width,height};
  const bytes=encodeDDS(pixels,width,height,compression,false),data=new DataView(bytes.buffer),bc7=compression==='bc7',alpha=compression==='bc3';
  const stride=compression==='bc1'?8:16,result=new Uint8ClampedArray(width*height*4),weights=[0,4,9,13,17,21,26,30,34,38,43,47,51,55,60,64];
  let offset=bc7?148:128;
  for(let y=0;y<height;y+=4)for(let x=0;x<width;x+=4,offset+=stride){
    let bit=0;
    const read=n=>{let v=0;for(let k=0;k<n;k++,bit++)v|=(bytes[offset+(bit>>3)]>>(bit&7)&1)<<k;return v;};
    const palette=[],alphas=[];let indices;
    if(bc7){
      read(7);const a=[],b=[];for(let c=0;c<4;c++){a.push(read(7)*2);b.push(read(7)*2);}
      const pa=read(1),pb=read(1);for(const w of weights)palette.push(a.map((v,c)=>((64-w)*(v+pa)+w*(b[c]+pb)+32)>>6));
    }else{
      const off=offset+(alpha?8:0),rgb=v=>[(v>>11)*255/31,((v>>5)&63)*255/63,(v&31)*255/31,255];
      const a=rgb(data.getUint16(off,true)),b=rgb(data.getUint16(off+2,true));palette.push(a,b,a.map((v,c)=>(2*v+b[c])/3),a.map((v,c)=>(v+2*b[c])/3));indices=data.getUint32(off+4,true);
      if(alpha){const a=read(8),b=read(8),values=[a,b,...Array.from({length:6},(_,i)=>((6-i)*a+(i+1)*b)/7)];for(let j=0;j<16;j++)alphas.push(values[read(3)]);}
    }
    for(let j=0;j<16;j++){const rgba=palette[bc7?read(j===0?3:4):(indices>>>(2*j))&3],px=x+(j&3),py=y+(j>>2);if(px>=width||py>=height)continue;
      const at=4*(py*width+px);result.set(rgba,at);if(alpha)result[at+3]=alphas[j];}
  }
  return {pixels:result,width,height};
}
