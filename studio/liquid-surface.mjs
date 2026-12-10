import {liquidSetup,simulateLiquid} from './liquid-particles.mjs';
import {waterLooks} from './native-volume.mjs';

const dotRGB=v=>.299*v[0]+.587*v[1]+.114*v[2];
const mix=(a,b,t)=>a+(b-a)*t,sat=x=>Math.max(0,Math.min(1,x)),tan=Math.tan(Math.PI/12);
function camera(shots,angle,setup,p){
  const tilt=p.camTilt*Math.PI/180,turn=angle*Math.PI/180,c=Math.cos(turn),s=Math.sin(turn),cy=Math.cos(tilt),sy=Math.sin(tilt);
  const coords=(x,y,z)=>[c*x-s*z,cy*y-sy*(s*x+c*z),-sy*y-cy*(s*x+c*z)];
  const radius=(.75+.7*p.smooth)*.5*setup.step;
  if(!p.fit)return {coords,target:[0,0,0],dist:1/(tan*p.zoom),radius};
  const axis=[[],[],[]],stride=Math.max(1,Math.floor(shots.length*setup.birth.length/240000));
  for(const [k,frame] of shots.entries())for(let j=k*7919%stride;j<frame.length/4;j+=stride){
    const i=j*4;if(frame[i+3]<0)continue;
    coords(frame[i],frame[i+1],frame[i+2]).forEach((v,c)=>axis[c].push(v));
  }
  const quant=(arr,f)=>arr[Math.round(f*(arr.length-1))]||0;
  const extent=axis.map(src=>{const a=Float32Array.from(src).sort();return [quant(a,.001),quant(a,.999)];});
  const target=extent.map(([a,b])=>(a+b)/2),usable=tan*Math.max(.2,1-2*p.margin);
  const distance=Float32Array.from(axis[0],(x,i)=>(Math.max(Math.abs(x-target[0]),Math.abs(axis[1][i]-target[1]))+radius)/usable-(axis[2][i]-target[2])).sort();
  return {coords,target,dist:Math.max(quant(distance,.998),(extent[2][1]-extent[2][0])/2+3*radius,4*radius/tan)/p.zoom,radius};
}
export function liquidSurface(cfg,seed){
  const p=cfg.nativeVolume,setup=liquidSetup(cfg,seed),shots=simulateLiquid(setup,p),cameras=new Map();
  return (time,angle,color,shading,res)=>{
    if(!cameras.has(angle))cameras.set(angle,camera(shots,angle,setup,p));
    const {coords,target,dist,radius}=cameras.get(angle),phase=Math.min(1,Math.max(0,time+p.phase))*(shots.length-1);
    const a=shots[Math.floor(phase)],b=shots[Math.ceil(phase)],f=phase%1;
    const zbuf=new Float32Array(res*res).fill(Infinity),back=new Float32Array(res*res).fill(-Infinity),weight=new Float32Array(res*res),foam=new Float32Array(res*res);
    const out=new Uint8ClampedArray(res*res*4),pigment=shading==='tint'?color:waterLooks[p.look];
    const rgb=[1,3,5].map(i=>parseInt(pigment.slice(i,i+2),16)/255);
    for(let i=0;i<a.length;i+=4){
      if((f<.5?a:b)[i+3]<0)continue;
      const [xx,yy,zz]=coords(mix(a[i],b[i],f),mix(a[i+1],b[i+1],f),mix(a[i+2],b[i+2],f));
      const depth=dist+zz-target[2];if(depth<=.001)continue;
      const scale=res/(2*tan*depth),x=res/2+(xx-target[0])*scale,y=res/2-(yy-target[1])*scale;
      const density=sat(mix(a[i+3],b[i+3],f)/8),skin=radius*(.48+.65*smoothDensity(density)+p.meshThick*.35),r=Math.max(.25,skin*scale),box=r+.55;
      for(let v=Math.max(0,Math.floor(y-box));v<=Math.min(res-1,Math.ceil(y+box));v++)for(let u=Math.max(0,Math.floor(x-box));u<=Math.min(res-1,Math.ceil(x+box));u++){
        const dx=u+.5-x,dy=v+.5-y,ds=Math.hypot(dx,dy),coverage=sat(r+.5-ds);if(!coverage)continue;
        const k=u+v*res;weight[k]=Math.max(weight[k],coverage);
        const dz=skin*Math.sqrt(Math.max(0,1-(ds/r)**2));
        if(zbuf[k]>depth-dz){zbuf[k]=depth-dz;foam[k]=1-density;}
        back[k]=Math.max(back[k],depth+dz);
      }
    }
    const opticalDepth=[1.15,.42,.22],scatter=[.035,.24,.34];
    const az=p.lightAngle*Math.PI/180,lx=.55*Math.cos(az),ly=.65+.18*Math.sin(az);
    for(let i=0;i<weight.length;i++){
      const a=weight[i],j=4*i;if(!a){
        if(p.output!=='color'){out[j+3]=255;if(p.output==='normal')out.set([128,128,255,255],j);}continue;
      }
      const z=zbuf[i],pixel=z*2*tan/res,adj=k=>Number.isFinite(zbuf[k])?zbuf[k]:z;
      const dx=(adj(i-1)-adj(i+1))/(2*pixel),dy=(adj(i+res)-adj(i-res))/(2*pixel),length=Math.hypot(dx,dy,1);
      const nx=dx/length,ny=dy/length,nz=1/length,thickness=Math.max(radius*.4,(back[i]-z)*4);
      const reflection=.02+.45*p.reflect+(1-.02-.45*p.reflect)*(1-nz)**5;
      const gleam=Math.max(0,nx*lx*.4+ny*ly*.50+nz*.92)**80*.55;
      const bubbles=p.foam*foam[i]*.18,depth=p.output==='density'?sat(thickness/(10*radius)):0;
      const trans=opticalDepth.map(k=>Math.exp(-2.2*k*thickness)*(1-reflection)*(1-bubbles));
      const alpha=mix(Math.max(.06+.1*(1-nz),1-dotRGB(trans),gleam),1,sat(p.refraction));
      for(let c=0;c<3;c++){
        const absorbed=1-Math.exp(-2.2*opticalDepth[c]*thickness);
        const body=p.look==='clear'&&shading!=='tint'?scatter[c]:rgb[c];
        const room=.22+.38*sat(ny+.2)+.15*sat(nx),light=reflection*room+gleam+bubbles*.8;
        const pre=body*absorbed*(1-reflection)+light+(trans[c]-dotRGB(trans))*.4;
        const seen=body*absorbed*(1-reflection)+light+.24*trans[c];
        out[j+c]=255*p.exposure*mix(pre,seen,sat(p.refraction))/Math.max(.001,alpha);
      }
      out[j+3]=255*a*alpha;
      if(p.output==='density'||p.output==='alpha'){out.fill(255*(p.output==='density'?depth:a),j,j+3);out[j+3]=255;}
      if(p.output==='normal'){
        const sign=p.normalDX?-1:1;out.set([127.5*(1+nx*a),127.5*(1+sign*ny*a),127.5*(1+mix(1,nz,a)),255],j);
      }
    }
    return {out,res,planes:[]};
  };
}
function smoothDensity(d){const t=sat((d-.04)/.5);return t*t*(3-2*t);}

