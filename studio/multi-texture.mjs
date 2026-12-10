import {effectOps,effectSettings,effectControls,scatterImage,shineImage} from './animated-effects.mjs';
import {blend} from './patterns.mjs';

export const blendModes=['mix','multiply','add','subtract','screen','overlay','softLight','hardLight','difference','min','max','divide','dodge','burn','exclude','linearBurn','linearLight','distortRG','alphaMask'];
const rgba=Array.from('rgba'),layers=Array.from({length:8},(_,i)=>'l'+(i+1)),channels=['l','r','g','b','a'];
const modeList=blendModes.map((_,i)=>String(i)),mask={maskCh:['auto',...channels],maskInv:false};
export const multiOps={
  ...effectOps,
  channels:{label:'채널 합치기 (RGBA)',ports:rgba,settings:Object.fromEntries(rgba.flatMap(c=>[[c+'Ch',channels],[c+'Inv',false],[c+'Const',Number(c==='a')]]))},
  stack:{label:'레이어 쌓기 (최대 8장)',ports:layers,settings:{mode:['2',...modeList.slice(0,17).filter(n=>n!=='2')],...Object.fromEntries(layers.map((_,i)=>['op'+(i+1),1]))}},
  mask:{label:'마스크 적용',ports:['in','mask'],settings:{...mask,target:['both','alpha','rgb'],amount:1}},
  maskedBlend:{label:'마스크 블렌드',ports:['a','b','mask'],settings:{mode:modeList,...mask,alpha:['over','mix'],distort:.05,opacity:1}},
  background:{label:'배경색 합성',ports:['in'],settings:{color:'#000000'}}
};
const clamp=v=>Math.max(0,Math.min(1,v));
export function multiSettings(op,p={}){
  if(Object.hasOwn(effectOps,op))return effectSettings(op,p);
  const out={};for(const [k,def] of Object.entries(multiOps[op].settings)){
    const v=p?.[k];out[k]=Array.isArray(def)?(def.includes(String(v))?String(v):def[0]):typeof def==='boolean'?(v??def)===true:typeof def==='number'?(Number.isFinite(v)?clamp(v):def):/^#[0-9a-f]{6}$/i.test(v)?v:def;
  }return out;
}
function channel(img,i,ch,max){
  if(!img)return 0;
  if('rgba'.includes(ch)&&ch.length===1)return img[i+'rgba'.indexOf(ch)]/max;
  const l=(img[i]*.2126+img[i+1]*.7152+img[i+2]*.0722)/max;
  return ch==='auto'?Math.min(img[i+3]/max,l):l;
}
function mixValue(mode,x,y){
  return mode==='add'?clamp(x+y):mode==='subtract'?clamp(x-y):mode==='multiply'?x*y:blend(mode,x,y,1);
}
export function multiImage(op,images,size,w,max,settings,time=0){
  if(Object.hasOwn(effectOps,op)){
    if(!images.in)return max===255?new Uint8ClampedArray(size):new Uint16Array(size);
    const cfg=effectSettings(op,settings),h=size/(4*w);
    return op==='scatter'?scatterImage(images.in,w,h,cfg,max):op==='shine'?shineImage(images,w,h,cfg,time,max):images.in;
  }
  const p=multiSettings(op,settings),out=max===255?new Uint8ClampedArray(size):new Uint16Array(size);
  const maskValue=i=>{const n=channel(images.mask,i,p.maskCh,max);return p.maskInv?1-n:n;};
  if(op==='channels'){
    for(const [j,c] of rgba.entries())for(let i=0;i<size;i+=4){
      const v=images[c]?channel(images[c],i,p[c+'Ch'],max):p[c+'Const'];out[i+j]=Math.round(max*(p[c+'Inv']?1-v:v));
    }return out;
  }
  if(op==='background'||op==='mask'){
    const src=images.in;if(!src)return out;
    const bg=op==='background'?rgba.slice(0,3).map((_,i)=>parseInt(p.color.slice(1+2*i,3+2*i),16)/255):null;
    for(let i=0;i<size;i+=4){const alpha=src[i+3]/max;
      if(bg){for(let c=0;c<3;c++)out[i+c]=Math.round(src[i+c]*alpha+bg[c]*max*(1-alpha));out[i+3]=max;continue;}
      const k=images.mask?1-p.amount+p.amount*maskValue(i):1;
      for(let c=0;c<4;c++)out[i+c]=Math.round(src[i+c]*((c===3?p.target==='rgb':p.target==='alpha')?1:k));
    }return out;
  }
  const mode=blendModes[Number(p.mode)];
  function composite(src,opacity,useMask,first=false){
    if(!src||opacity<=0)return;
    if(first&&opacity>=1){out.set(src);return;}
    const before=mode==='distortRG'?out.slice():out,h=size/(4*w);
    for(let i=0;i<size;i+=4){
      const k=opacity*(useMask?maskValue(i):1),a=before[i+3]/max,b=src[i+3]/max;
      if(mode==='alphaMask'){out[i+3]=Math.round(max*a*(1-k+k*b));continue;}
      if(mode==='distortRG'){const x=i/4%w,y=Math.floor(i/(4*w));
        const nx=Math.max(0,Math.min(w-1,Math.round(x+(2*src[i]/max-1)*w*p.distort))),ny=Math.max(0,Math.min(h-1,Math.round(y+(2*src[i+1]/max-1)*h*p.distort)));
        for(let c=0;c<4;c++)out[i+c]=Math.round(before[i+c]*(1-k)+before[(ny*w+nx)*4+c]*k);continue;}
      const over=p.alpha!=='mix',alpha=over?b*k+a*(1-b*k):a+(b-a)*k;
      for(let c=0;c<3;c++){
        const x=before[i+c]/max,y=src[i+c]/max,z=first?y:mixValue(mode,x,y);
        const v=over?(alpha?(a*x*(1-b*k)+b*k*((1-a)*y+a*z))/alpha:0):x+k*(z-x);
        out[i+c]=Math.round(max*clamp(v));
      }out[i+3]=Math.round(max*alpha);
    }
  }
  if(op==='stack'){let first=true;for(const [i,l] of layers.entries())if(images[l]&&p['op'+(i+1)]>0){composite(images[l],p['op'+(i+1)],false,first);first=false;}}
  else{if(images.a)out.set(images.a);
    if(images.b)composite(images.b,p.opacity,!!images.mask);
    else if(images.mask)for(let i=0;i<size;i+=4){const k=1-p.opacity+p.opacity*maskValue(i);for(let c=0;c<4;c++)out[i+c]=Math.round(out[i+c]*k);}
  }return out;
}
const fieldLabels={mode:'블렌드 방식',maskCh:'마스크 채널',maskInv:'마스크 반전',alpha:'알파 합성',amount:'세기',target:'적용 대상',opacity:'불투명도',distort:'왜곡량',color:'배경색'};
export function multiControls(root,node,onEdit){
  if(Object.hasOwn(effectOps,node.op))return effectControls(root,node,onEdit);
  const settings=multiSettings(node.op,node.multiSettings);
  for(const [k,def] of Object.entries(multiOps[node.op].settings)){
    const label=document.createElement('label'),input=document.createElement(Array.isArray(def)?'select':'input');
    label.textContent=fieldLabels[k]||(/^op\d$/.test(k)?k.slice(2)+' 불투명도':k[0].toUpperCase()+' '+({Ch:'입력 채널',Inv:'반전',Const:'기본값'}[k.slice(1)]||k));
    if(Array.isArray(def)){for(const opt of def)input.add(new Option(k==='mode'?blendModes[Number(opt)]:opt,opt));input.value=settings[k];}
    else if(typeof def==='boolean'){input.type='checkbox';input.checked=settings[k];}
    else{input.type=k==='color'?'color':'number';if(input.type==='number'){input.min=0;input.max=1;input.step=.01;}input.value=settings[k];}
    input.onchange=()=>{const v=input.type==='checkbox'?input.checked:input.type==='number'?input.valueAsNumber:input.value;if(typeof v==='number'&&!Number.isFinite(v))return;onEdit({...node.multiSettings,[k]:v});};label.append(input);root.append(label);
  }
}
