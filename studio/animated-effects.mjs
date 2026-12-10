import {evaluate} from './curves.mjs';
import {effectFields} from './effect-fields.mjs';

const sat=x=>Math.min(1,Math.max(0,x)),rad=Math.PI/180;
export const effectOps=Object.fromEntries(Object.entries(effectFields).map(([op,fields])=>[op,{
  label:{time:'시간 (배속 · 지연 · 왕복 · 정지)',scatter:'흩뿌리기 (원형 · 격자 · 무작위)',shine:'광택 스윕 (Light Sweep)'}[op],
  ports:op==='shine'?['in','after','mask','normal']:['in'],settings:Object.fromEntries(fields.map(f=>[f.key,f.initial]))
}]));
export function effectSettings(op,params={}){
  return Object.fromEntries(effectFields[op].map(f=>{
    let v=params[f.key]??f.initial;
    if(f.choices)v=f.choices.some(([key])=>key===v)?v:f.initial;
    else if(typeof f.initial==='number'){v=Number.isFinite(v)?Math.max(f.min,Math.min(f.max,v)):f.initial;if(f.step===1)v=Math.round(v);}
    else if(typeof f.initial==='boolean')v=typeof v==='boolean'?v:f.initial;
    else v=/^#[0-9a-f]{6}$/i.test(v)?v:f.initial;
    return [f.key,v];
  }));
}
export const animatedFields=op=>(effectFields[op]||[]).filter(f=>typeof f.initial==='number'||(!f.choices&&typeof f.initial==='string'));
export function effectAt(node,t){
  if(!node.effectTracks)return node.multiSettings;
  const p={...node.multiSettings};for(const [key,track] of Object.entries(node.effectTracks))if(!track.muted&&track.keys.length)p[key]=evaluate(track,t);return p;
}
export function effectControls(root,node,onEdit){
  const p=effectSettings(node.op,node.multiSettings),groups=new Map();
  for(const f of effectFields[node.op]){
    const cond=f.when,v=p[cond?.key];
    if(cond&&(cond.in&&!cond.in.includes(v)||cond.notIn?.includes(v)))continue;
    let section=groups.get(f.group);if(!section){section=document.createElement('fieldset');const title=document.createElement('legend');title.textContent=f.group;section.append(title);root.append(section);groups.set(f.group,section);}
    const label=document.createElement('label'),input=document.createElement(f.choices?'select':'input');input.dataset.effectField=f.key;label.textContent=f.label;
    if(f.choices){for(const [value,name] of f.choices)input.add(new Option(name,value));input.value=p[f.key];}
    else if(typeof f.initial==='boolean'){input.type='checkbox';input.checked=p[f.key];}
    else{input.type=typeof f.initial==='number'?'number':'color';if(input.type==='number'){input.step=f.step||'any';input.min=f.min;input.max=f.max;}input.value=p[f.key];}
    input.onchange=()=>{const v=input.type==='number'?input.valueAsNumber:input.type==='checkbox'?input.checked:input.value;if(typeof v==='number'&&!Number.isFinite(v))return;onEdit({...node.multiSettings,[f.key]:v});};label.append(input);section.append(label);
  }
}
export function remapTime(t,p){
  if(p.mode==='hold')return Math.min(.999999,p.offset);
  const lo=Math.min(p.from,p.to),hi=Math.max(p.from,p.to),span=hi-lo;
  const phase=(span>1e-6?sat((t-lo)/span):Number(t>=hi))*p.speed+p.offset;
  if(p.mode==='once')return Math.min(.999999,phase);
  const f=phase-Math.floor(phase);return p.mode==='pingpong'?Math.min(.999999,1-Math.abs(1-2*f)):f;
}
// Mulberry32 keeps stamp placement repeatable between the editor, worker and exported frames.
function scatterRandom(seed){
  let cursor=((seed*131+17)*2654435761+7)>>>0||1;
  return ()=>{cursor=(cursor+0x6d2b79f5)>>>0;let n=Math.imul(cursor^(cursor>>>15),cursor|1);
    n^=n+Math.imul(n^(n>>>7),n|61);return ((n^(n>>>14))>>>0)/4294967296;};
}
export function scatterImage(src,w,h,p,max){
  const out=new src.constructor(src.length),rand=scatterRandom(p.seed),centers=[],aspect=w/h;
  const count=Math.min(64,p.layout==='grid'?p.rows*p.cols:p.count),center=[w*.5+p.posX*h*.5,h*.5-p.posY*h*.5];
  const sourceW=w/p.cellCols,sourceH=h/p.cellRows,spriteAspect=sourceW/sourceH;
  if(p.layout==='random'){
    for(let attempt=0;centers.length<count&&attempt<count*60;attempt++){
      const x=(2*rand()-1)*aspect*p.area,y=(1-2*rand())*p.area;
      if(attempt>=count*59||centers.every(([a,b])=>Math.hypot(a-x,b-y)>=2*p.size*p.spacing))centers.push([x,y,0]);
    }
  }else for(let i=0;i<count;i++){
    if(p.layout==='grid'){
      const col=i%p.cols,row=Math.floor(i/p.cols),shift=p.stagger?(row%2?.25:-.25):0;
      centers.push([((col+.5+shift+(rand()-.5)*p.jitter)/p.cols*2-1)*aspect*p.widthRatio,(row+.5+(.5-rand())*p.jitter)/p.rows*2-1,0]);
    }else{
      const turn=(p.arcStart+i*p.arc/(p.arc===360?count:Math.max(1,count-1)))*rad;
      const facing=p.face==='up'?0:turn+(p.face==='along'?Math.PI/2:p.face==='in'?Math.PI:0);
      centers.push([p.radius*Math.sin(turn),-p.radius*Math.cos(turn),facing]);
    }
  }
  const sample=[0,0,0,0];
  for(const [i,[x,y,facing]] of centers.entries()){
    const theta=facing-(p.rot+(rand()*2-1)*p.rotRand)*rad;
    const hh=Math.max(.001,p.size*.5*h*(1+(rand()*2-1)*p.sizeRand)),hw=hh*spriteAspect;
    const cell=(p.cellPick==='order'?i:Math.floor(rand()*p.cellRows*p.cellCols))%(p.cellRows*p.cellCols),brightness=1-rand()*p.brightRand;
    const cx=center[0]+x*h*.5,cy=center[1]+y*h*.5,c=Math.cos(theta),s=Math.sin(theta);
    const bx=Math.abs(c)*hw+Math.abs(s)*hh,by=Math.abs(c)*hh+Math.abs(s)*hw;
    for(let py=Math.max(0,Math.floor(cy-by));py<Math.min(h,cy+by);py++)for(let px=Math.max(0,Math.floor(cx-bx));px<Math.min(w,cx+bx);px++){
      const dx=px+.5-cx,dy=py+.5-cy,u=.5+(dx*c+dy*s)/(2*hw),v=.5+(-dx*s+dy*c)/(2*hh);
      if(u<0||v<0||u>=1||v>=1)continue;
      const sx=Math.max(0,Math.min(w-1,(cell%p.cellCols+u)*sourceW-.5)),sy=Math.max(0,Math.min(h-1,(Math.floor(cell/p.cellCols)+v)*sourceH-.5));
      const ix=Math.floor(sx),iy=Math.floor(sy),dx1=sx-ix,dy1=sy-iy,j=4*(iy*w+ix),right=ix+1<w?4:0,down=iy+1<h?4*w:0;
      for(let ch=0;ch<4;ch++){const k=j+ch;sample[ch]=((1-dx1)*src[k]+dx1*src[k+right])*(1-dy1)+((1-dx1)*src[k+down]+dx1*src[k+down+right])*dy1;}
      const k=4*(py*w+px),a=sample[3]/max,prev=out[k+3]/max;
      const weight=p.combine==='add'?1:1-a,alpha=Math.min(1,a+prev*weight);
      for(let ch=0;ch<3;ch++){
        const value=brightness*sample[ch];out[k+ch]=Math.round(p.combine==='max'?Math.max(out[k+ch],value):alpha?Math.min(max,(value*a+out[k+ch]*prev*weight)/alpha):0);
      }out[k+3]=Math.round(p.combine==='max'?Math.max(out[k+3],sample[3]):max*alpha);
    }
  }return out;
}
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
function blurLight(arr,w,h,r){
  const pass=(source,vertical)=>{const dest=new Float32Array(source.length),lines=vertical?w:h,len=vertical?h:w,step=vertical?w:1;
    for(let l=0;l<lines;l++){const base=vertical?l:l*w;let sum=0;
      for(let k=0;k<=Math.min(r,len-1);k++)sum+=source[base+k*step];
      for(let k=0;k<len;k++){dest[base+k*step]=sum/(2*r+1);if(k>=r)sum-=source[base+(k-r)*step];if(k+r+1<len)sum+=source[base+(k+r+1)*step];}
    }return dest;};return pass(pass(arr,false),true);
}
export function shineImage(inputs,w,h,p,t,max){
  const src=inputs.in,out=new src.constructor(src.length),light=new Float32Array(w*h),cross=new Float32Array(w*h),heights=new Float32Array(w*h);
  const color=rgb(p.color),haloColor=rgb(p.haloColor),c=Math.cos(p.angle*rad),s=-Math.sin(p.angle*rad),aspect=w/h;
  const luma=(data,i)=>(.2126*data[i]+.7152*data[i+1]+.0722*data[i+2])/max;
  let lo=Infinity,hi=-Infinity;const position=(x,y)=>((x+.5)/w-.5)*aspect*c+((y+.5)/h-.5)*s;
  for(let i=0;i<heights.length;i++){heights[i]=luma(src,4*i)*src[4*i+3]/max;if(p.fit==='frame'||src[4*i+3]>max*.01){const dot=position(i%w,Math.floor(i/w));lo=Math.min(lo,dot);hi=Math.max(hi,dot);}}
  if(!Number.isFinite(lo)){lo=-.5;hi=.5;}
  const phase=(t+p.phase)%1,local=(phase-p.start)/p.duration,active=local>=0&&local<=1;
  const passes=sat(local)*p.passes,pass=Math.min(p.passes-1,Math.floor(passes));let progress=passes-pass;
  if(p.pingpong)progress=1-Math.abs(2*progress-1);
  if(p.ease==='smooth')progress=progress*progress*(3-2*progress);else if(p.ease==='out')progress=1-(1-progress)**2;else if(p.ease==='in')progress*=progress;
  const center=lo-p.width/6+(hi-lo+p.width)*progress,r=Math.max(1,Math.round(p.bumpRadius));
  const get=(x,y)=>heights[Math.max(0,Math.min(h-1,y))*w+Math.max(0,Math.min(w-1,x))];
  for(let i=0;i<light.length;i++){
    const x=i%w,y=Math.floor(i/w),j=4*i,height=heights[i],alpha=src[j+3]/max;
    let nx=0,ny=0;
    if(p.surface!=='flat'){
      nx=inputs.normal?inputs.normal[j]/max*2-1:(get(x-r,y)-get(x+r,y))*p.bumpStrength/(2*r);
      ny=inputs.normal?(inputs.normal[j+1]/max*2-1)*(p.normalFormat==='directx'?1:-1):(get(x,y-r)-get(x,y+r))*p.bumpStrength/(2*r);
      if(p.surface==='engraved'){nx=-nx;ny=-ny;}
    }
    const slope=(nx*c+ny*s)/Math.max(1,Math.hypot(nx,ny));
    const ortho=((x+.5-w/2)/h)*s-((y+.5-h/2)/h)*c;
    const delta=(position(x,y)-center+p.bend*ortho*ortho+(height-.5)*p.follow*.12+slope*p.relief*.04)/p.width;
    cross[i]=sat(.5-delta);
    if(!active)continue;
    const d=Math.abs(delta);let band=Math.exp(-d*d/.080);
    if(p.profile==='sharp')band=sat((.36-d)/(.012+.32*p.soft));else if(p.profile==='double')band=Math.exp(-((d-.25)**2)/.015);else if(p.profile==='streaks')band*=.4+.6*Math.cos(24*delta)**4;
    const mask=inputs.mask?Math.min(luma(inputs.mask,j),inputs.mask[j+3]/max):1;
    const step=Math.max(2,h*p.sparkleSize),sx=x/step,sy=y/step,dx=sx-Math.floor(sx)-.5,dy=sy-Math.floor(sy)-.5;
    const gate=.5+.5*Math.sin(Math.floor(sx)*47+Math.floor(sy)*83+p.seed*11);
    const ray=Math.min(Math.abs(dx),Math.abs(dy),p.sparkleRays==='8'?Math.abs(Math.abs(dx)-Math.abs(dy)):1);
    const star=p.sparkle*gate**6*Math.exp(-ray*65/p.sparkleScale-5*Math.hypot(dx,dy)/p.sparkleScale);
    const edge=Math.max(Math.abs(alpha-src[4*(y*w+Math.min(x+1,w-1))+3]/max),Math.abs(alpha-src[4*(Math.min(y+1,h-1)*w+x)+3]/max));
    light[i]=mask*(p.clip?alpha:1)*(p.intensity*band*(1-p.gloss+p.gloss*height)*Math.max(0,1+p.shade*slope-p.cavity*Math.max(0,-slope))+band*(star+p.edgeGlow*edge)+p.flash*Math.sin(progress*Math.PI)**8);
  }
  const halo=p.halo?blurLight(light,w,h,Math.max(1,Math.round(w*p.haloRadius/100))):null;
  for(let i=0;i<light.length;i++){
    const j=i*4,mix=inputs.after?cross[i]:0,b=inputs.after||src,glow=(halo?.[i]||0)*p.halo;
    let brightest=0;
    for(let k=0;k<3;k++){const base=(src[j+k]*(1-mix)+b[j+k]*mix)/max,v=sat(light[i]*color[k]*(1-p.tintImage+p.tintImage*base)+glow*haloColor[k]);brightest=Math.max(brightest,v);
      out[j+k]=Math.round(max*(p.output==='composite'?(p.blend==='screen'?1-(1-base)*(1-v):sat(base+v)):v));}
    const a=(src[j+3]*(1-mix)+b[j+3]*mix)/max;
    out[j+3]=Math.round(max*(p.output==='whiteAdd'?1:p.output==='composite'?Math.max(a,brightest):brightest));
    if(p.output==='white'||p.output==='whiteAdd')out.fill(p.output==='white'?max:Math.round(max*brightest),j,j+3);
  }return out;
}
