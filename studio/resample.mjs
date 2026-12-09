export const coordinateFilters={transform:'이동·회전·스케일',swirl:'소용돌이',polar:'극좌표 링',zoomBlur:'줌 블러',spinBlur:'회전 블러'};
export function resample(op,src,w,h,amount,params){
  const dst=new src.constructor(src.length),turn=params.angle*Math.PI/180,co=Math.cos(turn),sn=Math.sin(turn),tau=2*Math.PI;
  function tap(u,v,out,weight){
    if(u<0||v<0||u>1||v>1)return;
    const x=Math.max(0,Math.min(w-1,u*w-.5)),y=Math.max(0,Math.min(h-1,v*h-.5)),i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j;
    const a=4*(j*w+i),b=4*(j*w+Math.min(w-1,i+1)),c=4*(Math.min(h-1,j+1)*w+i),d=4*(Math.min(h-1,j+1)*w+Math.min(w-1,i+1));
    for(let k=0;k<4;k++)out[k]+=weight*((1-fy)*(src[a+k]*(1-fx)+src[b+k]*fx)+fy*(src[c+k]*(1-fx)+src[d+k]*fx));
  }
  const result=new Float64Array(4);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=(i+.5)/w-.5-params.offsetX/2,y=(j+.5)/h-.5-params.offsetY/2,r=Math.hypot(x,y),angle=Math.atan2(y,x);
    result.fill(0);
    if(op==='transform'){const scale=Math.max(.01,amount);tap(.5+(x*co-y*sn)/scale,.5+(x*sn+y*co)/scale,result,1);}
    if(op==='swirl'){const a=angle+amount*Math.max(0,1-2*r)**2;tap(.5+r*Math.cos(a),.5+r*Math.sin(a),result,1);}
    if(op==='polar')tap(((angle/tau+1+turn/tau)%1+1)%1,2*r/Math.max(.01,amount),result,1);
    if(op==='zoomBlur'||op==='spinBlur')for(let n=0;n<9;n++){
      const k=(n-4)/4*amount/64,a=angle+(op==='spinBlur'?k:0),rad=r*(op==='zoomBlur'?1+k:1);tap(.5+rad*Math.cos(a),.5+rad*Math.sin(a),result,1/9);
    }
    const offset=(j*w+i)*4;for(let k=0;k<4;k++)dst[offset+k]=Math.round(result[k]);
  }
  return dst;
}
