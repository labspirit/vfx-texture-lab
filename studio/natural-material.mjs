const types=['wood','marble','rust','stone','sand','leather','bark','mud','hammered','brushed','terrazzo'];
const names=['나무','대리석','녹','돌','모래','가죽','나무껍질','갈라진 흙','망치 자국 금속','헤어라인 금속','테라조'];
const sat=x=>Math.min(1,Math.max(0,x)),limit=(v,lo,hi,d)=>Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):d;
const hex=(v,d)=>/^#[0-9a-f]{6}$/i.test(v)?v:d;
export function materialSettings(p={}){
  return {type:types.includes(p.type)?p.type:'wood',detail:Math.round(limit(p.detail,1,8,5)),amount:limit(p.amount,0,1,.6),sharp:limit(p.sharp,0,1,.5),
    out_colorA:hex(p.out_colorA,'#000000'),out_colorB:hex(p.out_colorB,'#ffffff'),out_alpha:['opaque','source','mask','white','maxrgb'].includes(p.out_alpha)?p.out_alpha:'opaque',
    out_black:limit(p.out_black,0,1,0),out_white:limit(p.out_white,0,1,1),out_gamma:limit(p.out_gamma,.05,8,1),out_bright:limit(p.out_bright,-1,1,0),out_contrast:limit(p.out_contrast,-1,1,0),out_invert:p.out_invert===true};
}
export function materialControls(root,node,onEdit){
  const p=materialSettings(node.materialParams);
  for(const [key,name] of [['type','자연 재질'],['detail','디테일'],['amount','강도'],['sharp','선명도'],['out_colorA','낮은 값 색'],['out_colorB','높은 값 색']]){
    const label=document.createElement('label'),el=document.createElement(key==='type'?'select':'input');label.textContent=name;
    if(key==='type'){for(const [i,id] of types.entries())el.add(new Option(names[i],id));}
    else if(key.startsWith('out_'))el.type='color';
    else{el.type='number';el.min=key==='detail'?1:0;el.max=key==='detail'?8:1;el.step=key==='detail'?1:.01;}
    el.value=p[key];el.onchange=()=>onEdit(materialSettings({...node.materialParams,[key]:el.type==='number'?el.valueAsNumber:el.value}));label.append(el);root.append(label);
  }
}
function hash(x,y,seed){let v=Math.imul(x+seed,1597334677)^Math.imul(y-seed,3812015801);v=Math.imul(v^(v>>>16),2246822519);return ((v^(v>>>13))>>>0)/4294967296;}
const wrap=(n,k)=>(n%k+k)%k;
function noise(u,v,nx,ny,seed){
  const x=u*nx,y=v*ny,ix=Math.floor(x),iy=Math.floor(y),a=wrap(ix,nx),b=wrap(iy,ny),c=(a+1)%nx,d=(b+1)%ny;
  let fx=x-ix,fy=y-iy;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);
  return (hash(a,b,seed)*(1-fx)+hash(c,b,seed)*fx)*(1-fy)+(hash(a,d,seed)*(1-fx)+hash(c,d,seed)*fx)*fy;
}
function height(u,v,n,p,seed){
  let f=0,amp=.5,total=0;for(let i=0;i<p.detail;i++){f+=amp*noise(u,v,n*2**i,n*2**i,seed+i*13);total+=amp;amp*=.5;}f/=total;
  const grain=noise(u,v,n*12,n*12,seed+73),distort=(f-.5)*p.amount;
  let h;
  switch(p.type){
    case 'wood':h=.54+.19*Math.sin(2*Math.PI*(n*3*v+distort*3))+.28*(noise(u,v,n,n*22,seed+9)-.5);break;
    case 'marble':h=.81-.64*Math.exp(-4*Math.abs(Math.sin(2*Math.PI*(n*.5*(2*u+2*v)+distort*3))));break;
    case 'rust':h=.52+.36*Math.tanh((f-.55)*(3+9*p.amount))+.11*(grain-.5);break;
    case 'stone':h=.42+.94*(f-.5)+.18*(grain-.5);break;
    case 'sand':h=.43+.14*Math.sin(2*Math.PI*(n*2*v+distort*2))+.28*(grain-.5);break;
    case 'brushed':h=.60+.65*(noise(u,v,n,n*28,seed)-.5)+.15*(grain-.5);break;
    case 'bark':h=.48+.46*(noise(u+distort*.12,v,n*8,n,seed)-.5)+.2*Math.sin((u*n*6+distort)*Math.PI*2);break;
    default:{
      const x=(u+distort*.035)*n*2,y=(v+distort*.035)*n*2,ix=Math.floor(x),iy=Math.floor(y);let near=3,second=4,identity=0;
      for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){
        const cx=wrap(ix+a,n*2),cy=wrap(iy+b,n*2),dx=ix+a+.15+.7*hash(cx,cy,seed)-x,dy=iy+b+.15+.7*hash(cx,cy,seed+23)-y,d=dx*dx+dy*dy;
        if(d<near){second=near;near=d;identity=hash(cx,cy,seed+31);}else if(d<second)second=d;
      }
      const edge=Math.sqrt(second)-Math.sqrt(near);
      if(p.type==='mud')h=.71-.55*Math.exp(-edge*(18+p.sharp*14))+.18*(f-.5);
      else if(p.type==='leather')h=.73-.39*Math.exp(-edge*12)+.32*(grain-.5);
      else if(p.type==='hammered')h=.46+.30*Math.min(1,Math.sqrt(near)*1.6)+.10*identity;
      else h=near<.15?.24+.67*identity:.74+.14*(grain-.5);
    }
  }
  return sat((h-.5)*(.65+p.sharp*.7)+.5);
}
export function materialImage(node,w,h,start,rows,depth,scale,seed,opacity=1){
  const p=materialSettings(node.materialParams),max=depth===16?65535:255;
  const out=depth===16?new Uint16Array(w*rows*4):new Uint8ClampedArray(w*rows*4),n=Math.max(1,Math.min(32,Math.round(scale)));
  const rgb=color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255),a=rgb(p.out_colorA),b=rgb(node.tint||p.out_colorB);
  for(let y=0;y<rows;y++)for(let x=0;x<w;x++){const i=(x+y*w)*4;
    let v=sat((height((x+.5)/w,(start+y+.5)/h,n,p,seed)-p.out_black)/Math.max(.001,p.out_white-p.out_black));
    v=sat((v**(1/p.out_gamma)-.5)*(1+p.out_contrast)+.5+p.out_bright);if(p.out_invert)v=1-v;
    for(let c=0;c<3;c++)out[i+c]=Math.round(max*(a[c]+(b[c]-a[c])*v));out[i+3]=Math.round(max*opacity*(['mask','maxrgb'].includes(p.out_alpha)?v:1));
  }return out;
}
