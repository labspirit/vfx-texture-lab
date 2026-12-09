const factors=[0,4,9,13,17,21,26,30,34,38,43,47,51,55,60,64];
function endpoints(block,alpha){
  // Choose distant observed endpoints along the dominant colour direction.
  let a=block[0],b=a,far=-1;
  for(const p of block)for(const q of block){let d=0;for(let c=0;c<(alpha?4:3);c++)d+=(p[c]-q[c])**2;if(d>far){far=d;a=p;b=q;}}
  return [a.slice(),b.slice()];
}
function nearest(p,table,channels=3){
  let best=0,error=Infinity;table.forEach((q,k)=>{let d=0;for(let c=0;c<channels;c++)d+=(p[c]-q[c])**2;if(d<error){best=k;error=d;}});return best;
}
function bcColor(block,view,off){
  let [a,b]=endpoints(block,false);
  const pack=p=>(p[0]>>3)<<11|(p[1]>>2)<<5|(p[2]>>3);
  let hi=Math.max(pack(a),pack(b)),lo=Math.min(pack(a),pack(b));if(hi===lo){if(hi<65535)hi++;else lo--;}
  const rgb=v=>[(v>>11)*255/31,((v>>5)&63)*255/63,(v&31)*255/31];
  a=rgb(hi);b=rgb(lo);const table=[a,b,a.map((x,c)=>(2*x+b[c])/3),b.map((x,c)=>(2*x+a[c])/3)];
  let indices=0;block.forEach((p,i)=>{indices|=nearest(p,table)<<(2*i);});
  view.setUint16(off,hi,true);view.setUint16(off+2,lo,true);view.setUint32(off+4,indices>>>0,true);
}
function bcAlpha(block,bytes,off){
  const vals=block.map(p=>p[3]),hi=Math.max(...vals),lo=Math.min(...vals);bytes[off]=hi;bytes[off+1]=lo;
  const palette=[hi,lo,...Array.from({length:6},(_,i)=>((6-i)*hi+(i+1)*lo)/7)];
  vals.forEach((v,i)=>{let best=0;for(let j=1;j<8;j++)if(Math.abs(v-palette[j])<Math.abs(v-palette[best]))best=j;
    const bit=i*3;bytes[off+2+(bit>>3)]|=(best<<(bit%8))&255;if(bit%8>5)bytes[off+3+(bit>>3)]|=best>>(8-bit%8);});
}
function bc7(block,bytes,off){
  let [a,b]=endpoints(block,true);
  function quant(p){const parity=p.reduce((n,x)=>n+(x&1),0)>=2?1:0;return p.map(x=>(x&254)|parity);}
  a=quant(a);b=quant(b);
  const table=factors.map(w=>a.map((v,c)=>((64-w)*v+w*b[c]+32)>>6));
  let idx=block.map(p=>nearest(p,table,4));if(idx[0]>=8){[a,b]=[b,a];idx=idx.map(i=>15-i);}
  let bit=0;function write(v,n){for(let k=0;k<n;k++,bit++)bytes[off+(bit>>3)]|=((v>>k)&1)<<(bit&7);}
  write(64,7);for(let c=0;c<4;c++){write(a[c]>>1,7);write(b[c]>>1,7);}write(a[0]&1,1);write(b[0]&1,1);
  idx.forEach((v,i)=>write(v,i===0?3:4));
}
export function downsampleMip(data,w,h){
  const nw=Math.max(1,w>>1),nh=Math.max(1,h>>1),out=new Uint8Array(nw*nh*4);
  for(let y=0;y<nh;y++)for(let x=0;x<nw;x++)for(let c=0;c<4;c++){
    let sum=0;for(let j=0;j<2;j++)for(let i=0;i<2;i++)sum+=data[(Math.min(h-1,2*y+j)*w+Math.min(w-1,2*x+i))*4+c];
    out[(y*nw+x)*4+c]=Math.round(sum/4);
  }return out;
}
export function encodeDDS(data,w,h,fmt,mips){
  const compressed=fmt!=='rgba',stride=fmt==='bc1'?8:16,dx10=fmt==='bc7';
  const levels=[];let width=w,height=h;
  while(true){
    let level=data;
    if(compressed){
      const cols=Math.ceil(width/4),rows=Math.ceil(height/4);level=new Uint8Array(cols*rows*stride);const view=new DataView(level.buffer);
      for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
        const block=Array.from({length:16},(_,i)=>{const idx=(Math.min(height-1,y*4+(i>>2))*width+Math.min(width-1,x*4+(i&3)))*4;return data.subarray(idx,idx+4);});
        const off=(y*cols+x)*stride;if(dx10)bc7(block,level,off);else{if(fmt==='bc3')bcAlpha(block,level,off);bcColor(block,view,off+(fmt==='bc3'?8:0));}
      }
    }
    levels.push(level);if(!mips||(width===1&&height===1))break;
    data=downsampleMip(data,width,height);width=Math.max(1,width>>1);height=Math.max(1,height>>1);
  }
  const offset=dx10?148:128,out=new Uint8Array(offset+levels.reduce((a,v)=>a+v.length,0)),H=new Uint32Array(out.buffer,0,32);
  H[0]=0x20534444;H[1]=124;H[2]=0x1007|(compressed?0x80000:8)|(mips?0x20000:0);H[3]=h;H[4]=w;H[5]=compressed?levels[0].length:w*4;H[7]=levels.length;H[19]=32;
  if(compressed){H[20]=4;H[21]=dx10?0x30315844:fmt==='bc3'?0x35545844:0x31545844;}else{H[20]=65;H[22]=32;H[23]=255;H[24]=65280;H[25]=16711680;H[26]=4278190080;}
  H[27]=0x1000|(levels.length>1?0x400008:0);if(dx10){const d=new Uint32Array(out.buffer,128,5);d.set([98,3,0,1,0]);}
  let p=offset;for(const level of levels){out.set(level,p);p+=level.length;}return out;
}
