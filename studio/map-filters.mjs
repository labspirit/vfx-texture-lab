import {distances} from './maps.mjs';

const heightChannels=['l','la','a','r','g','b'],maskChannels=['shape','a','l','r','g','b'];
export const mapFilters={
  normal:{label:'노멀맵 생성',field:'strength',value:4,settings:{ch:heightChannels,radius:1.5,invert:false,format:['opengl','directx']}},
  flow:{label:'플로우맵 생성',field:'strength',value:6,settings:{ch:heightChannels,radius:4,mode:['downhill','uphill','around','aroundCcw','direction'],angle:0,normalize:false,flipG:false,blue:['zero','speed','height']}},
  sdf:{label:'거리장 (SDF)',field:'range',value:.15,settings:{ch:maskChannels,thresh:.5,mode:['inside','outside','signed'],invert:false}},
  remap:{label:'마스크 리맵',field:'position',value:.5,settings:{ch:maskChannels,contrast:.5,invert:false,out:['mask','alpha']}},
  equalize:{label:'히스토그램 균등화',field:null,value:1,settings:{ch:['l','shape','a','r','g','b']}}
};
const bounds={radius:[.5,32],angle:[-180,180],thresh:[.01,.99],contrast:[0,1]};
const labels={ch:'입력 채널',radius:'샘플 간격 (px)',invert:'반전',format:'노멀 형식',mode:'방향',angle:'회전 각도',normalize:'방향 정규화',flipG:'G 채널 반전',blue:'B 채널',thresh:'경계 기준',contrast:'대비',out:'출력'};
const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v));
export function mapSettings(op,p={}){
  const result={};for(const [key,spec] of Object.entries(mapFilters[op].settings)){
    const v=p?.[key];result[key]=Array.isArray(spec)?(spec.includes(v)?v:spec[0]):typeof spec==='boolean'?(typeof v==='boolean'?v:spec):Number.isFinite(v)?clamp(v,...bounds[key]):spec;
  }return result;
}
export function mapControls(root,node,onEdit){
  const props=mapSettings(node.op,node.mapSettings);
  for(const [key,spec] of Object.entries(mapFilters[node.op].settings)){
    const label=document.createElement('label'),el=document.createElement(Array.isArray(spec)?'select':'input');
    label.textContent=labels[key];el.setAttribute('aria-label',labels[key]);
    if(Array.isArray(spec)){for(const v of spec)el.add(new Option(v,v));el.value=props[key];}
    else if(typeof spec==='boolean'){el.type='checkbox';el.checked=props[key];}
    else{el.type='number';[el.min,el.max]=bounds[key];el.step='any';el.value=props[key];}
    el.onchange=()=>{const v=Array.isArray(spec)?el.value:typeof spec==='boolean'?el.checked:el.valueAsNumber;
      if(typeof v==='number'&&!Number.isFinite(v))return;onEdit(mapSettings(node.op,{...node.mapSettings,[key]:v}));};
    label.append(el);root.append(label);
  }
}
export function renderMap(op,src,w,h,value,max,settings){
  const p=mapSettings(op,settings),out=new src.constructor(src.length),levels=new Float32Array(w*h);
  const byte=k=>Math.round(clamp(k)*max);
  for(let i=0;i<levels.length;i++){
    const j=i*4,a=src[j+3]/max,y=(.2126*src[j]+.7152*src[j+1]+.0722*src[j+2])/max;
    levels[i]=p.ch==='l'?y:p.ch==='la'?y*a:p.ch==='shape'?Math.max(src[j],src[j+1],src[j+2])*a/max:src[j+'rgba'.indexOf(p.ch)]/max;
  }
  if(op==='normal'||op==='flow'){
    const at=(x,y)=>levels[((y%h+h)%h)*w+(x%w+w)%w];
    function sample(x,y){const ix=Math.floor(x),iy=Math.floor(y),dx=x-ix,dy=y-iy;
      return (at(ix,iy)*(1-dx)+at(ix+1,iy)*dx)*(1-dy)+(at(ix,iy+1)*(1-dx)+at(ix+1,iy+1)*dx)*dy;}
    const r=p.radius,angle=(p.angle||0)*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=y*w+x,j=4*i;let dx=(sample(x-r,y)-sample(x+r,y))*value/(2*r),dy=(sample(x,y+r)-sample(x,y-r))*value/(2*r),z=1;
      if(op==='normal'){
        dx=dy=0;const gain=h*.01*value/(8*r);
        for(const [offset,weight] of [[-r,1],[0,2],[r,1]]){
          dx+=weight*gain*(sample(x-r,y+offset)-sample(x+r,y+offset));
          dy+=weight*gain*(sample(x+offset,y+r)-sample(x+offset,y-r));
        }
        const sign=p.invert?-1:1,len=Math.hypot(dx,dy,1);dx=sign*dx/len;dy=sign*(p.format==='directx'?-1:1)*dy/len;z=.5+.5/len;}
      else{
        if(p.mode==='direction'){dx=levels[i]*value;dy=0;}else if(p.mode==='uphill'){dx=-dx;dy=-dy;}else if(p.mode==='around')[dx,dy]=[-dy,dx];else if(p.mode==='aroundCcw')[dx,dy]=[dy,-dx];
        [dx,dy]=[dx*cos-dy*sin,dx*sin+dy*cos];const speed=Math.hypot(dx,dy);
        if(speed&&(p.normalize||speed>1)){dx/=speed;dy/=speed;}if(p.flipG)dy=-dy;z=p.blue==='height'?levels[i]:p.blue==='speed'?clamp(speed):0;
      }
      out[j]=byte(.5+.5*dx);out[j+1]=byte(.5+.5*dy);out[j+2]=byte(z);out[j+3]=max;
    }
    return out;
  }
  let inside,outside,lut;
  if(op==='sdf'){
    for(let i=0;i<levels.length;i++)out[4*i+3]=levels[i]>=p.thresh?max:0;
    inside=distances(out,w,h,true);outside=distances(out,w,h,false);
  }else if(op==='equalize'){
    lut=new Float32Array(256);for(const h of levels)lut[Math.round(h*255)]++;
    const min=lut.find(n=>n>0);let sum=0;for(let i=0;i<256;i++){sum+=lut[i];lut[i]=levels.length===min?i/255:clamp((sum-min)/(levels.length-min));}
  }
  const range=Math.max(.005,value)*Math.min(w,h),soft=(1-(p.contrast??0))**2;
  for(let i=0;i<levels.length;i++){
    const j=i*4;let k;
    if(op==='sdf')k=p.mode==='signed'?.5+(outside[i]-inside[i])/(2*range):p.mode==='outside'?inside[i]/range:outside[i]/range;
    else if(op==='equalize')k=lut[Math.round(levels[i]*255)];
    else{k=soft?clamp(.5+(levels[i]-value)/(2*soft)):Number(levels[i]>=value);k=k*k*(3-2*k);}
    k=byte(p.invert?1-k:k);
    if(op==='remap'&&p.out==='alpha'){out[j]=src[j];out[j+1]=src[j+1];out[j+2]=src[j+2];out[j+3]=k;}
    else{out[j]=out[j+1]=out[j+2]=k;out[j+3]=max;}
  }
  return out;
}
