// Estimate one translation per 4x4 neighbourhood from the temporal and spatial gradients.
export function frameMotion(previous,current,width,height){
  const out=new Uint8Array(width*height*4);
  const intensity=(data,p)=>(data[p]*.2126+data[p+1]*.7152+data[p+2]*.0722)*data[p+3]/255;
  const encode=v=>Math.max(0,Math.min(255,Math.round(128+16*v)));
  for(let y=0;y<height;y+=4)for(let x=0;x<width;x+=4){
    let xx=0,xy=0,yy=0,xt=0,yt=0;
    const bottom=Math.min(height,y+4),right=Math.min(width,x+4);
    for(let j=y;j<bottom;j++)for(let i=x;i<right;i++){
      const p=4*(j*width+i);
      const dx=.5*(intensity(current,i===width-1?p:p+4)-intensity(current,i===0?p:p-4));
      const dy=.5*(intensity(current,j===height-1?p:p+4*width)-intensity(current,j===0?p:p-4*width));
      const dt=intensity(previous,p)-intensity(current,p);
      xx+=dx*dx;xy+=dx*dy;yy+=dy*dy;xt+=dx*dt;yt+=dy*dt;
    }
    const ridge=1+.001*(xx+yy);xx+=ridge;yy+=ridge;
    const det=xx*yy-xy*xy,red=encode((yy*xt-xy*yt)/det),green=encode((xx*yt-xy*xt)/det);
    for(let j=y;j<bottom;j++)for(let i=x;i<right;i++){const p=4*(j*width+i);out[p]=red;out[p+1]=green;out[p+2]=128;out[p+3]=current[p+3];}
  }
  return out;
}
