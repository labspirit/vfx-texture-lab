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
const materialFields=[{key:'detail',label:'디테일',initial:5,min:1,max:8},{key:'amount',label:'특징 세기',initial:.6,min:0,max:1},{key:'sharp',label:'선명도',initial:.5,min:0,max:1}];
export const animatedFields=op=>(op==='naturalMaterial'?materialFields:effectFields[op]||[]).filter(f=>typeof f.initial==='number'||(!f.choices&&typeof f.initial==='string'));
export function effectAt(node,t){
  const settings=node.multiSettings??node.materialParams;
  if(!node.effectTracks)return settings;
  const p={...settings};for(const [key,track] of Object.entries(node.effectTracks))if(!track.muted&&track.keys.length)p[key]=evaluate(track,t);return p;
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
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,v)=>{const u=sat((v-a)/(b-a));return u*u*(3-2*u);};
const luma=(r,g,b)=>.2126*r+.7152*g+.0722*b;
function samplePlane(data,w,h,x,y){
  x=Math.min(w-1,Math.max(0,x));y=Math.min(h-1,Math.max(0,y));
  const ix=Math.floor(x),iy=Math.floor(y),k=ix+iy*w,right=ix<w-1?1:0,down=iy<h-1?w:0;
  return mix(mix(data[k],data[k+right],x-ix),mix(data[k+down],data[k+down+right],x-ix),y-iy);
}
function shineBlur(data,w,h,radius){
  const n=Math.min(48,Math.max(2,Math.ceil(radius))),weights=[],offsets=[];
  let sum=0;for(let k=-n;k<=n;k++){const u=k/n;weights.push(Math.exp(-2*u*u));offsets.push(u*radius);sum+=weights.at(-1);}
  const pass=(src,vertical)=>{
    const dest=new Float32Array(w*h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      let value=0;for(let k=0;k<weights.length;k++)value+=weights[k]*samplePlane(src,w,h,x+(vertical?0:offsets[k]),y+(vertical?offsets[k]:0));
      dest[x+y*w]=value/sum;
    }return dest;
  };return pass(pass(data,false),true);
}
function sweepProfile(delta,across,p){
  const u=2*delta/p.width,g=Math.exp(-3*u*u);
  if(p.profile==='sharp')return 1-smooth(1-Math.max(.02,p.soft),1,Math.abs(u));
  if(p.profile==='double')return g+.75*Math.exp(-3*((u+1.9)/.28)**2);
  if(p.profile==='streaks')return g*(.825+.375*Math.sin(53*across+2.3*Math.sin(17*across))*Math.sin(23*across+1.7));
  return g;
}
export function shineImage(inputs,w,h,p,t,max){
  const src=inputs.in,after=inputs.after||src,normal=inputs.normal,pixels=w*h,out=new src.constructor(src.length);
  const angle=p.angle*rad,c=Math.cos(angle),s=Math.sin(angle),aspect=w/h,half=(aspect*Math.abs(c)+Math.abs(s))/2;
  const height=new Float32Array(pixels),alpha=new Float32Array(pixels),reveal=new Float32Array(pixels),shading=new Float32Array(pixels);
  const lights=Array.from({length:3},()=>new Float32Array(pixels)),color=rgb(p.color),haloColor=rgb(p.haloColor);
  let lo=Infinity,hi=-Infinity,side=0;
  for(let i=0;i<pixels;i++){
    const j=i*4;alpha[i]=src[j+3]/max;height[i]=luma(src[j],src[j+1],src[j+2])/max*alpha[i];
    if(p.fit!=='frame'&&alpha[i]>=.05){
      const x=((i%w+.5)/w-.5)*aspect,y=.5-(Math.floor(i/w)+.5)/h,d=x*c+y*s,pad=(Math.abs(c)+Math.abs(s))/(2*h);
      lo=Math.min(lo,d-pad);hi=Math.max(hi,d+pad);side=Math.max(side,Math.abs(y*c-x*s)+pad);
    }
  }
  const fitted=Number.isFinite(lo),follow=p.follow*p.width*.7,surface=p.surface==='flat'?0:p.surface==='engraved'?-1:1;
  if(!fitted){lo=-half;hi=half;side=(aspect*Math.abs(s)+Math.abs(c))/2;}
  const margin=.75*p.width+follow+(surface ? .264*p.relief : 0),bend0=-p.bend*.25,bend1=bend0+2*p.bend*side**2;
  lo-=(fitted ? .15*p.width+follow : margin)+Math.max(bend0,bend1);
  hi+=(fitted ? .8*p.width+follow : margin)-Math.min(bend0,bend1);
  const clock=t+p.phase,phase=clock>1?clock%1:clock,local=(phase-p.start)/Math.max(.01,p.duration),active=local>=0&&local<1;
  const cycle=Math.min(p.passes-1,Math.floor(sat(local)*p.passes));
  let progress=sat(local)*p.passes-cycle;if(p.pingpong)progress=1-Math.abs(2*progress-1);
  if(p.ease==='smooth')progress=smooth(0,1,progress);else if(p.ease==='out')progress=1-(1-progress)**3;else if(p.ease==='in')progress=progress**3;
  const center=local>=1?hi:mix(lo,hi,progress),r=p.bumpRadius,flash=active?p.flash*Math.sin(Math.PI*progress)**6:0;
  const get=(x,y)=>samplePlane(height,w,h,x,y);
  const cavities=[[1,0],[-1,0],[0,1],[0,-1],[.7071,.7071],[-.7071,.7071],[.7071,-.7071],[-.7071,-.7071]];
  const bandAt=(along,across,z)=>along-center-p.bend*(2*across*across-.25)-1.4*p.follow*(z-.5)*p.width;
  const starHash=(x,y)=>{const a=Math.sin(x*127.1+y*311.7+(p.seed%1000)*17.13)*43758.5453;return a-Math.floor(a);};
  const stars=new Map();
  function sparkleAt(x,y){
    const scale=Math.max(.01,p.sparkleSize),gx=(x+.5)/h/scale,gy=(h-y-.5)/h/scale;
    let intensity=0;
    for(let j=Math.floor(gy)-1;j<=Math.floor(gy)+1;j++)for(let i=Math.floor(gx)-1;i<=Math.floor(gx)+1;i++){
      const key=i+','+j;
      if(!stars.has(key)){
        const px=(i+starHash(i,j))*scale,py=(j+starHash(i+9.7,j+9.7))*scale;
        const u=px-aspect*.5,v=py-.5,at=u*c+v*s,across=v*c-u*s,z=get(px*h-.5,(1-py)*h-.5);
        const strength=starHash(i+3.1,j+3.1)<=.5?smooth(.4,.8,z)*smooth(.25,.9,sweepProfile(bandAt(at,across,z),across,p)):0;
        stars.set(key,{px:px/scale,py:py/scale,r:(.35+.4*starHash(i+5.3,j+5.3))*p.sparkleScale,strength});
      }
      const star=stars.get(key);if(!star.strength)continue;
      const dx=(gx-star.px)/star.r,dy=(gy-star.py)/star.r;
      const arms=(a,b)=>Math.max(0,1-Math.abs(a))**3*Math.exp(-28*Math.abs(b))+Math.max(0,1-Math.abs(b))**3*Math.exp(-28*Math.abs(a));
      intensity+=star.strength*(.9*(arms(dx,dy)+(p.sparkleRays==='8'?.6*arms((dx+dy)*1.1314,(dx-dy)*1.1314):0))+1.5*Math.exp(-30*(dx*dx+dy*dy)));
    }return intensity;
  }
  for(let i=0;i<pixels;i++){
    const x=i%w,y=Math.floor(i/w),j=i*4,qx=(x+.5-w/2)/h,qy=.5-(y+.5)/h,across=qy*c-qx*s;
    let nx=0,ny=0,nz=1;
    if(surface){
      if(normal){nx=2*normal[j]/max-1;ny=(2*normal[j+1]/max-1)*(p.normalFormat==='directx'?-1:1);nz=Math.max(.05,2*normal[j+2]/max-1);}
      else{
        const strength=.01*p.bumpStrength*h/(8*r);
        for(const [k,v] of [[-1,1],[0,2],[1,1]]){
          nx+=(get(x-r,y+k*r)-get(x+r,y+k*r))*v*strength;
          ny+=(get(x+k*r,y+r)-get(x+k*r,y-r))*v*strength;
        }
      }
      const length=Math.hypot(nx,ny,nz);nx*=surface/length;ny*=surface/length;nz/=length;
    }
    const slope=nx*c+ny*s,d=bandAt(qx*c+qy*s,across,height[i])+.22*p.relief*slope/Math.max(.3,nz);
    const blend=inputs.after?(local>=1||cycle>=1?1:local<0?0:1-smooth(-.225*p.width,.225*p.width,d)):0;
    reveal[i]=blend;const facing=Math.min(1,Math.max(-1,d/p.width));
    shading[i]=active?Math.max(0,1-4*p.shade*slope*facing/Math.hypot(facing,.75)*Math.exp(-1.4*(d/p.width)**2)):1;
    if(!active)continue;
    const band=sweepProfile(d,across,p),m=inputs.mask?Math.min(luma(inputs.mask[j],inputs.mask[j+1],inputs.mask[j+2]),inputs.mask[j+3])/max:1;
    const a=mix(alpha[i],after[j+3]/max,blend),base=[0,1,2].map(k=>mix(src[j+k],after[j+k],blend)/max);
    const gloss=p.gloss?smooth(p.gloss-.22,p.gloss+.22,luma(...base)):1;
    let occlusion=1;if(p.cavity&&surface){
      let rim=0;for(const [dx,dy] of cavities)rim+=get(x+dx*5*r,y+dy*5*r);
      occlusion-=p.cavity*smooth(0,.18,(rim/8-height[i])*surface);
    }
    const edge=p.edgeGlow?sat(Math.hypot(samplePlane(alpha,w,h,x+1.5*r,y)-samplePlane(alpha,w,h,x-1.5*r,y),samplePlane(alpha,w,h,x,y+1.5*r)-samplePlane(alpha,w,h,x,y-1.5*r))):0;
    const spec=band*gloss*(p.clip?a:1)*occlusion,extra=p.edgeGlow*edge*sweepProfile(.7*d,across,p)+(p.sparkle?p.sparkle*sparkleAt(x,y):0);
    const peak=Math.max(.06,...base),srcPeak=Math.max(.06,src[j]/max,src[j+1]/max,src[j+2]/max);
    for(let k=0;k<3;k++)lights[k][i]=p.intensity*m*color[k]*(spec*mix(1,base[k]/peak,p.tintImage)+extra*mix(1,src[j+k]/max/srcPeak,p.tintImage));
  }
  const glow=p.halo&&active?lights.map(l=>shineBlur(l,w,h,Math.max(.5,w*p.haloRadius/100))):null;
  for(let i=0;i<pixels;i++){
    const j=i*4,f=reveal[i],a=mix(src[j+3],after[j+3],f)/max,channels=[];
    for(let k=0;k<3;k++){
      const base=mix(src[j+k],after[j+k],f)/max*a*shading[i],boost=(base*2.2+color[k]*a*.6)*flash;
      const light=lights[k][i]+(glow?p.halo*haloColor[k]*glow[k][i]:0);
      channels.push(p.output==='composite'?(base+boost)*(p.blend==='screen'?1-sat(light):1)+light:light+boost*.5);
    }
    const peak=Math.max(...channels),opacity=sat(p.output==='composite'?Math.max(a,peak):peak),hot=.8*smooth(.85,1.8,luma(...channels));
    for(let k=0;k<3;k++)out[j+k]=Math.round(max*(p.output==='white'?1:p.output==='whiteAdd'?opacity:opacity?sat(mix(channels[k],peak,hot)/opacity):0));
    out[j+3]=Math.round(max*(p.output==='whiteAdd'?1:opacity));
  }return out;
}
