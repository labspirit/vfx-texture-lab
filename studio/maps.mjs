export function distances(alpha,w,h,foreground){
  const d=new Float32Array(w*h);
  for(let i=0;i<d.length;i++)d[i]=(alpha[i*4+3]>=(alpha instanceof Uint16Array?32768:128))===foreground?0:w+h;
  function relax(i,x,y,step){
    let v=d[i];const col=x-step,row=y-step;
    if(col>=0&&col<w)v=Math.min(v,d[i-step]+1);
    if(row>=0&&row<h){
      v=Math.min(v,d[i-w*step]+1);
      if(x>0)v=Math.min(v,d[i-w*step-1]+Math.SQRT2);
      if(x<w-1)v=Math.min(v,d[i-w*step+1]+Math.SQRT2);
    }
    d[i]=v;
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)relax(y*w+x,x,y,1);
  for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--)relax(y*w+x,x,y,-1);
  return d;
}
export function finishPixels(bytes,w,h,{sdf,padding}){
  if(sdf>0){
    const inside=distances(bytes,w,h,true),outside=distances(bytes,w,h,false);
    for(let i=0;i<w*h;i++){
      const max=bytes instanceof Uint16Array?65535:255;const v=Math.max(0,Math.min(max,Math.round(max*(.5+(outside[i]-inside[i])/(2*sdf)))));
      bytes.set([v,v,v,max],i*4);
    }
  }
  if(padding>0&&!sdf){
    const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);
    let head=0,tail=0;
    for(let i=0;i<w*h;i++)if(bytes[i*4+3]>0){seen[i]=1;queue[tail++]=i;}
    for(let ring=0;ring<padding;ring++){
      const end=tail;
      while(head<end){
        const p=queue[head++],col=p%w;
        for(const n of [col?p-1:-1,col<w-1?p+1:-1,p-w,p+w]){
          if(n<0||n>=w*h||seen[n])continue;
          seen[n]=1;queue[tail++]=n;for(let c=0;c<3;c++)bytes[4*n+c]=bytes[4*p+c];
        }
      }
    }
  }
  return bytes;
}
export function materialMaps(source,w,h,metallic,cfg={gain:2,normalY:"gl"}){
  const maps=Object.fromEntries(['normal','roughness','metallic','ao'].map(k=>[k,new Uint8ClampedArray(w*h*4)]));
  const height=(x,y)=>source[4*(Math.min(h-1,Math.max(0,y))*w+Math.min(w-1,Math.max(0,x)))+3]/255;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*(y*w+x),a=height(x,y),dx=(height(x-1,y)-height(x+1,y))*cfg.gain,dy=(height(x,y-1)-height(x,y+1))*cfg.gain*(cfg.normalY==="dx"?-1:1);
    const l=Math.hypot(dx,dy,1);maps.normal.set([(dx/l*.5+.5)*255,(dy/l*.5+.5)*255,(.5+.5/l)*255,255],i);
    const cavity=Math.max(0,(height(x-2,y)+height(x+2,y)+height(x,y-2)+height(x,y+2))/4-a);
    for(const [k,v] of [['roughness',1-.65*a],['metallic',metallic],['ao',Math.max(0,1-2*cavity)]])maps[k].set([255*v,255*v,255*v,255],i);
  }
  return maps;
}

