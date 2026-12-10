import {liquidSurface} from './liquid-surface.mjs';
import {bakeGas,renderGas} from './planar-gas.mjs';
import {liquidBurst,volumeOptions,waterLooks} from './native-volume.mjs';
import {sourcesAt} from './fluid-sources.mjs';
import {createLiquid} from './liquid.mjs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function sample(a,n,x,y,z){
  x=clamp(x,0,n-1.001);y=clamp(y,0,n-1.001);z=clamp(z,0,n-1.001);
  const i=x|0,j=y|0,k=z|0,dx=x-i,dy=y-j,dz=z-k,idx=i+n*j+n*n*k,plane=n*n;
  function xy(o){return (1-dy)*((1-dx)*a[o]+dx*a[o+1])+dy*((1-dx)*a[o+n]+dx*a[o+n+1]);}
  return xy(idx)*(1-dz)+xy(idx+plane)*dz;
}
export function createVolume(cfg,seed){
  if(cfg.nativeVolume)cfg={...cfg,nativeVolume:volumeOptions(cfg.nativeVolume)};
  if(cfg.type==='liquid'){
    if(!cfg.nativeVolume)return createLiquid(cfg,seed);
    const volume=liquidBurst(cfg,seed);
    if(cfg.sources.length||cfg.emission==='orbit'||cfg.wind||cfg.obstacle!=='off'||!['color','density','alpha','normal'].includes(cfg.nativeVolume.output))return volume;
    let surface;
    return {at:t=>({n:Number(cfg.grid),waterAt:(angle,color,shading,res)=>{
      surface??=liquidSurface(cfg,seed);return surface(t,angle,color,shading,res);
    },volumeAt:()=>volume.at(t)})};
  }
  const native=cfg.nativeVolume;
  if(native&&['fire','smoke'].includes(native.style)&&['color','alpha','density','temperature','flow','normal','emission'].includes(native.output)&&cfg.obstacle==='off'){
    let bake,fallback;
    const getBake=res=>{
      const limit=Math.min(96,native.gasGrid,Math.max(48,res));
      const n=[48,64,96].filter(k=>k<=limit).at(-1);
      if(bake?.n!==n)bake=bakeGas(cfg,seed,n);
      return bake;
    };
    return {at:t=>({n:Number(cfg.grid),gasAt:(res,color,shading)=>renderGas(getBake(res),t,cfg,res,color,shading),
      volumeAt:()=>{fallback??=voxelGas(cfg,seed);return fallback.at(t);}})};
  }
  return voxelGas(cfg,seed);
}
function voxelGas(cfg,seed){
  const native=cfg.nativeVolume;
  const n=Number(cfg.grid),nn=n*n,len=n**3;
  let current=Array.from({length:5},()=>new Float32Array(len)),next=current.map(()=>new Float32Array(len)),tick=0;
  const divergence=new Float32Array(len),pressure=new Float32Array(len),temp=new Float32Array(len);
  const blocked=new Uint8Array(len);
  for(let i=0;i<len;i++){
    const x=(i%n)/n-.5,y=(Math.floor(i/n)%n)/n-.45,z=Math.floor(i/nn)/n-.5;
    blocked[i]=cfg.obstacle==='sphere'?Math.hypot(x,y,z)<cfg.obstacleSize:cfg.obstacle==='box'&&Math.max(Math.abs(x),Math.abs(y),Math.abs(z))<cfg.obstacleSize;
  }
  function advance(){
    const [d,u,v,w,heat]=current,[D,U,V,W,H]=next,phase=tick*.13+seed%97,sources=sourcesAt(cfg,tick,phase);
    for(let z=1;z<n-1;z++)for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){
      const i=x+y*n+z*nn,px=x-.64*u[i],py=y-.64*v[i],pz=z-.64*w[i],h=y/n;
      if(blocked[i]){D[i]=U[i]=V[i]=W[i]=H[i]=0;continue;}
      let feed=0;
      for(const e of sources){const dx=x/n-e.x,dy=h-e.y,dz=z/n-e.z;feed+=e.amount*Math.exp(-(dx*dx+dy*dy*2+dz*dz)/(e.radius*e.radius));}
      H[i]=cfg.type==='fire'?Math.min(2,.91*sample(heat,n,px,py,pz)+feed*.65):0;
      D[i]=Math.min(4,sample(d,n,px,py,pz)*(cfg.type==='fire'?.94:.976)+feed*cfg.density*.35);
      const curl=cfg.curl*Math.min(1,D[i]);
      U[i]=sample(u,n,px,py,pz)*.96+.11*curl*Math.sin(y*.55+z*.4+phase)+.025*cfg.wind;
      V[i]=sample(v,n,px,py,pz)*.96+(native ? .035 : .14)*cfg.lift*D[i]+feed*(native ? .12 : .3)+.12*H[i];
      W[i]=sample(w,n,px,py,pz)*.96+.11*curl*Math.cos(x*.55-y*.3+phase*.85);
    }
    pressure.fill(0);
    for(let z=1;z<n-1;z++)for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){
      const i=x+n*y+nn*z;divergence[i]=.5*(U[i+1]-U[i-1]+V[i+n]-V[i-n]+W[i+nn]-W[i-nn]);
    }
    let a=pressure,b=temp;
    for(let j=0;j<6;j++){
      for(let z=1;z<n-1;z++)for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){
        const i=x+n*y+nn*z;b[i]=(a[i+1]+a[i-1]+a[i+n]+a[i-n]+a[i+nn]+a[i-nn]-divergence[i])/6;
      }[a,b]=[b,a];
    }
    for(let z=1;z<n-1;z++)for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){
      const i=x+n*y+nn*z;if(blocked[i])continue;U[i]-=.5*(a[i+1]-a[i-1]);V[i]-=.5*(a[i+n]-a[i-n]);W[i]-=.5*(a[i+nn]-a[i-nn]);
    }
    [current,next]=[next,current];tick++;
  }
  const frames=[];for(let i=0;i<(native?Math.round(native.warmup*9):8);i++)advance();
  function frameAt(t){const index=clamp(Math.floor(t*31),0,31);while(frames.length<=index){
      const steps=native?Math.round((frames.length+1)*native.duration*27/32)-Math.round(frames.length*native.duration*27/32):2;
      for(let k=0;k<steps;k++)advance();frames.push({n,nativeVolume:native,d:current[0].slice(),u:current[1].slice(),v:current[2].slice(),w:current[3].slice(),type:cfg.type,heat:cfg.type==='fire'?current[4].slice():null});}return frames[index];}
  return {at(t){
    if(!native)return frameAt(t);
    const phase=native.loop?(t+native.phase)%1:Math.min(1,t+native.phase),frame=frameAt(phase);
    if(!native.loop||!native.loopBlend||phase<=1-native.loopBlend)return frame;
    const f=(phase-1+native.loopBlend)/native.loopBlend,smooth=f*f*(3-2*f),first=frameAt(0),mixed={...frame};
    for(const field of ['d','u','v','w','heat'])if(frame[field])mixed[field]=Float32Array.from(frame[field],(v,i)=>v+(first[field][i]-v)*smooth);
    return mixed;
  }};
}
export function projectVolume(frame,angle,color,extra=false,direction="studio",resolution=frame.n*2,shading='material'){
  if(frame.waterAt){
    if(direction==='studio'){
      const image=frame.waterAt(angle,color,shading,resolution);
      if(extra)image.planes=projectVolume(frame.volumeAt(),angle,color,true,direction,resolution,shading).planes;
      return image;
    }
    frame=frame.volumeAt();
  }
  if(frame.gasAt){
    if(angle===0&&direction==='studio'){
      const front=frame.gasAt(resolution,color,shading);
      if(extra)front.planes=projectVolume(frame.volumeAt(),angle,color,true,direction,resolution,shading).planes;
      return front;
    }
    frame=frame.volumeAt();
  }
  const {n,d,u,v}=frame,nn=n*n;
  const light=Array.from({length:6},()=>new Float32Array(n**3));
  for(let axis=0;axis<3;axis++)for(let sign=0;sign<2;sign++){
    const a=light[axis*2+sign];
    for(let p=0;p<n;p++)for(let q=0;q<n;q++){
      let depth=0;
      for(let k=0;k<n;k++){
        const s=sign?n-1-k:k,i=axis===0?s+n*p+nn*q:axis===1?p+n*s+nn*q:p+n*q+nn*s;
        a[i]=Math.exp(-depth*.22);depth+=d[i]*28/n;
      }
    }
  }
  const res=resolution,out=new Uint8ClampedArray(res*res*4),planes=extra?Array.from({length:3},()=>new Uint8ClampedArray(out.length)):[];
  const theta=angle*Math.PI/180,c=Math.cos(theta),sn=Math.sin(theta);
  const native=frame.nativeVolume,pigment=shading==='tint'?color:frame.type==='liquid'?(waterLooks[native?.look]||'#55a8df'):(native?.smokeColor||'#c5ccd3');
  const rgb=[1,3,5].map(i=>parseInt(pigment.slice(i,i+2),16)/255);const side=['left','right','bottom','top','front','back'].indexOf(direction);
  const waterDepth=native&&frame.type==='liquid'?new Float32Array(res*res):null;
  const brightness=side<0?Float32Array.from(light[0],(v,i)=>light[3][i]*.55+v*.25+light[4][i]*.2):light[side],shades=new Float32Array(6);
  for(let y=0;y<res;y++)for(let x=0;x<res;x++){
    let opacity=0,mx=0,my=0,emission=0,luminance=0,depthMoment=0;shades.fill(0);
    for(let z=0;z<n;z++){
      const px=(x+.5)/res*n-n/2,pz=z-n/2,xx=n/2+c*px-sn*pz,zz=n/2+sn*px+c*pz,yy=(1-(y+.5)/res)*(n-1);
      if(xx<0||zz<0||xx>=n-1||zz>=n-1)continue;
      const density=sample(d,n,xx,yy,zz);if(density<.001)continue;
      const i=(xx|0)+n*(yy|0)+nn*(zz|0),w=(1-opacity)*(1-Math.exp(-density*(native && frame.type!=='liquid' ? .54 : .34)*28/n));opacity+=w;
      if(waterDepth)depthMoment+=w*z/n;
      luminance+=sample(brightness,n,xx,yy,zz)*w;
      if(extra||native?.output==='sixPos'||native?.output==='sixNeg')for(let k=0;k<6;k++)shades[k]+=sample(light[k],n,xx,yy,zz)*w;
      emission+=(frame.heat?.[i]||0)*w;mx+=(c*u[i]+sn*(frame.w?.[i]||0))*w;my+=v[i]*w;
    }
    const i=(x+y*res)*4,alpha=255*opacity,inv=1/Math.max(.0001,opacity);

    if(waterDepth)waterDepth[i/4]=depthMoment*inv;
    const lit=.16+.84*luminance*inv;
    const heat=shading==='material'&&frame.heat?Math.min(1,emission*inv*1.8):0;
    for(let k=0;k<3;k++){const fire=k===0?1:k===1?(native ? .12+.65*heat : .19+.76*heat):(native ? .015+.28*heat**3 : .05+.54*heat**3);out[i+k]=255*(native?.exposure??1)*((1-heat)*rgb[k]*Math.min(1,lit+emission*inv)+heat*fire);}out[i+3]=alpha;
    if(native&&shading==='material'&&['gradient','energy'].includes(native.style)&&frame.type==='fire'){
      const level=Math.min(1,emission*inv),palette=native.style==='energy'?[.27+.7*level,.29+.64*level,1]:[.92,level*.72+.12,.2+.45*(1-level)];
      for(let k=0;k<3;k++)out[i+k]=255*native.exposure*palette[k]*Math.min(1,.35+level);
    }
    if(native&&opacity<.002)out.fill(0,i,i+4);
    if(native&&['alpha','density','temperature','emission'].includes(native.output)){
      const level=native.output==='temperature'||native.output==='emission'?Math.min(1,emission):opacity;out.fill(255*level,i,i+3);out[i+3]=255;
    }else if(native?.output==='flow'){out[i]=128+32*mx*inv;out[i+1]=128-32*my*inv;out[i+2]=0;}
    if(native?.output==='sixPos'||native?.output==='sixNeg')for(let k=0;k<3;k++)out[i+k]=255*shades[k*2+Number(native.output==='sixNeg')]*inv;
    if(extra){
      for(let k=0;k<3;k++){planes[0][i+k]=255*shades[k*2]*inv;planes[1][i+k]=255*shades[k*2+1]*inv;}
      planes[0][i+3]=planes[1][i+3]=alpha;planes[2].set([128+32*mx*inv,128-32*my*inv,0,alpha],i);
    }
  }
  if(waterDepth&&native.output==='color'&&shading==='material'){
    const a=native.lightAngle*Math.PI/180,lx=Math.cos(a)*.55,ly=-.63,lz=.55;
    for(let y=1;y<res-1;y++)for(let x=1;x<res-1;x++){
      const i=y*res+x,j=i*4,alpha=out[j+3]/255;if(alpha<.01)continue;
      const depth=(k)=>out[4*k+3]>8?waterDepth[k]:waterDepth[i];
      const nx=(depth(i-1)-depth(i+1))*res*.45,ny=(depth(i-res)-depth(i+res))*res*.45,len=Math.hypot(nx,ny,1);
      const facing=1/len,dot=Math.max(0,(nx*lx+ny*ly+lz)/len),fresnel=(1-facing)**3;
      const highlight=native.reflect*(.7*fresnel+1.8*dot**10)+native.foam*.12*(1-alpha)*dot;
      for(let k=0;k<3;k++)out[j+k]=out[j+k]*(.82+.2*dot+.2*native.refraction*facing)+255*highlight*native.exposure;
    }
  }
  if(native?.output==='normal'){
    const height=(x,y)=>out[4*(Math.max(0,Math.min(res-1,y))*res+Math.max(0,Math.min(res-1,x)))+3]/255;
    for(let y=0;y<res;y++)for(let x=0;x<res;x++){const i=4*(y*res+x),dx=(height(x-1,y)-height(x+1,y))*2,dy=(height(x,y+1)-height(x,y-1))*2,z=Math.hypot(1,dx,dy);out[i]=127.5*(1+dx/z);out[i+1]=127.5*(1+(native.normalDX?-dy:dy)/z);out[i+2]=127.5*(1+1/z);}
  }
  return {res,out,planes};
}
