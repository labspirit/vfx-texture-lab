import {coordinateFilters} from './resample.mjs';
import {mapFilters} from './map-filters.mjs';
export const filters={...Object.fromEntries(Object.entries(mapFilters).map(([op,s])=>[op,s.label])),...coordinateFilters,output:'최종 출력',gaussian:'가우시안 블러',boxBlur:'박스 블러',motionBlur:'방향 블러',bloom:'블룸',dilate:'팽창',erode:'침식',rgbSplit:'RGB 분리',edge:'외곽선',emboss:'엠보스',threshold:'임계값',gamma:'감마',invert:'반전',posterize:'포스터화',extract:'채널 추출'};
const spatial=new Set(['gaussian','boxBlur','motionBlur','bloom','dilate','erode','rgbSplit','edge','emboss']);
export function radius(op,v){return spatial.has(op)?Math.min(32,Math.max(1,Math.round(v))):0;}
export function filterImage(op,input,w,h,v,max,angle=0){
  if(op==='output')return input;
  const out=new input.constructor(input.length),r=radius(op,v),theta=angle*Math.PI/180;
  const sat=n=>Math.max(0,Math.min(max,Math.round(n)));
  const at=(x,y)=>4*(Math.min(h-1,Math.max(0,y))*w+Math.min(w-1,Math.max(0,x)));
  if(['gaussian','boxBlur','bloom','dilate','erode'].includes(op)){
    const tmp=new input.constructor(input.length),kernel=Array.from({length:2*r+1},(_,i)=>op==='boxBlur'?1:Math.exp(-.5*((i-r)/Math.max(.5,r/2))**2)),sum=kernel.reduce((a,b)=>a+b);
    for(const vertical of [false,true]){
      const src=vertical?tmp:input,dest=vertical?out:tmp;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const idx=(y*w+x)*4,acc=[0,0,0,0];let best=idx;
        for(let j=-r;j<=r;j++){
          const k=at(x+(vertical?0:j),y+(vertical?j:0));
          if(op==='dilate'||op==='erode'){if(op==='dilate'?src[k+3]>src[best+3]:src[k+3]<src[best+3])best=k;}
          else for(let c=0;c<4;c++)acc[c]+=src[k+c]*kernel[j+r];
        }
        for(let c=0;c<4;c++)dest[idx+c]=op==='dilate'||op==='erode'?src[best+c]:sat(acc[c]/sum+(vertical&&op==='bloom'?input[idx+c]:0));
      }
    }
    return out;
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=at(x,y),a=input[i+3]/max,dx=Math.round(r*Math.cos(theta)),dy=Math.round(r*Math.sin(theta));
    for(let c=0;c<4;c++){
      const base=input[i+c]/max;let q=base;
      if(op==='motionBlur'){let sum=0;for(let k=-r;k<=r;k++)sum+=input[at(x+Math.round(k*Math.cos(theta)),y+Math.round(k*Math.sin(theta)))+c];q=sum/((2*r+1)*max);}
      if(op==='rgbSplit'&&(c===0||c===2)){const sign=c===0?1:-1;q=input[at(x+sign*dx,y+sign*dy)+c]/max;}
      if(op==='threshold')q=a>=v?1:0;
      if(op==='gamma')q=base**(1/Math.max(.05,v));
      if(op==='invert')q=1-base;
      if(op==='posterize'){const n=Math.max(2,Math.round(v));q=Math.round(base*(n-1))/(n-1);}
      if(op==='extract')q=input[i+Math.max(0,Math.min(3,Math.round(v)))]/max;
      if(op==='edge'||op==='emboss'){
        const gx=(input[at(x+r,y)+3]-input[at(x-r,y)+3])/max,gy=(input[at(x,y+r)+3]-input[at(x,y-r)+3])/max;
        q=op==='edge'?Math.hypot(gx,gy):c===3?a:.5+(gx-gy)*.5;
      }
      out[i+c]=sat(q*max);
    }
  }
  return out;
}
