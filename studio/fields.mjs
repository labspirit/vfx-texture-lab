export function flowMap(source,w,h,cfg,strokes){
  const vectors=new Float32Array(w*h*2),encoded=new Uint8ClampedArray(w*h*4);
  const alpha=(x,y)=>source[(Math.max(0,Math.min(h-1,y))*w+Math.max(0,Math.min(w-1,x)))*4+3]/255;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const dx=(x+.5)/w-.5,dy=.5-(y+.5)/h,len=Math.hypot(dx,dy)||1,i=2*(y*w+x);
    let u=dx/len,v=dy/len;
    if(cfg.mode==='inward'){u=-u;v=-v;}
    if(cfg.mode==='swirl')[u,v]=[-v,u];
    if(cfg.mode==='fixed'){u=Math.cos(cfg.angle*Math.PI/180);v=Math.sin(cfg.angle*Math.PI/180);}
    if(cfg.mode==='gradient'||cfg.mode==='curl'){u=4*(alpha(x+1,y)-alpha(x-1,y));v=4*(alpha(x,y-1)-alpha(x,y+1));}
    if(cfg.mode==='curl')[u,v]=[-v,u];
    vectors[i]=u*cfg.strength;vectors[i+1]=v*cfg.strength;
  }
  for(const [cx,cy,vx,vy,r] of strokes){
    const left=Math.max(0,Math.floor((cx-r)*w)),top=Math.max(0,Math.floor((cy-r)*h));
    for(let y=top;y<Math.min(h,Math.ceil((cy+r)*h));y++)for(let x=left;x<Math.min(w,Math.ceil((cx+r)*w));x++){
      const a=Math.max(0,1-Math.hypot((x+.5)/w-cx,(y+.5)/h-cy)/Math.max(r,.001)),i=2*(y*w+x);
      vectors[i]+=(vx-vectors[i])*a;vectors[i+1]+=(vy-vectors[i+1])*a;
    }
  }
  for(let i=0;i<w*h;i++)encoded.set([128+127*vectors[2*i],128+127*vectors[2*i+1]*(cfg.flip?-1:1),source[i*4+3],255],4*i);
  return encoded;
}
export function cropAlpha(data,w,h,threshold){
  const BufferType=data.constructor;let xmin=w,xmax=-1,ymin=h,ymax=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>threshold){xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);}
  if(xmax<0)return {data:new BufferType(4),w:1,h:1};
  const width=xmax-xmin+1,height=ymax-ymin+1,buf=new BufferType(width*height*4);
  for(let y=0;y<height;y++){const i=((ymin+y)*w+xmin)*4;buf.set(data.subarray(i,i+4*width),y*4*width);}
  return {data:buf,w:width,h:height};
}
