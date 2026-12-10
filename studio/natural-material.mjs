const types=['wood','marble','rust','stone','sand','leather','bark','mud','hammered','brushed','terrazzo'];
const names=['나무','대리석','녹','돌','모래','가죽','나무껍질','갈라진 흙','망치 자국 금속','헤어라인 금속','테라조'];
const sat=x=>Math.min(1,Math.max(0,x)),limit=(v,lo,hi,d)=>Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):d;
const hex=(v,d)=>/^#[0-9a-f]{6}$/i.test(v)?v:d;
export function materialSettings(p={}){
  const ramp=p.out_color==='custom'&&typeof p.out_grad==='string'&&p.out_grad.length<=2048?{out_color:'custom',out_grad:p.out_grad}:{};
  return {...ramp,...(Number.isInteger(p.seed)?{seed:p.seed}:{}),type:types.includes(p.type)?p.type:'wood',detail:Math.round(limit(p.detail,1,8,5)),amount:limit(p.amount,0,1,.6),sharp:limit(p.sharp,0,1,.5),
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
const tau=Math.PI*2, mix=(a,b,t)=>a+(b-a)*t, frac=v=>v-Math.floor(v);
const smooth=(a,b,v)=>{const t=sat((v-a)/(b-a));return t*t*(3-2*t);};
function pcg(value){
  const s=(Math.imul(value,747796405)+2891336453)>>>0;
  const r=Math.imul(s^(s>>>((s>>>28)+4)),277803737);
  return (r^(r>>>22))>>>0;
}
const hash=(x,y,seed)=>pcg(x^pcg(y^pcg(seed)));
const wrap=(x,n)=>Math.trunc(x-n*Math.floor(x/n));
function lattice(u,v,nx,ny,seed,value=false){
  const ix=Math.floor(u*nx),iy=Math.floor(v*ny),x=u*nx-ix,y=v*ny-iy;
  function corner(dx,dy){
    const r=hash(wrap(ix+dx,nx),wrap(iy+dy,ny),seed)/4294967295;
    return value?r:Math.SQRT2*((x-dx)*Math.cos(r*tau)+(y-dy)*Math.sin(r*tau));
  }
  const fade=t=>value?t*t*(3-2*t):t*t*t*(10+t*(6*t-15));
  return mix(mix(corner(0,0),corner(1,0),fade(x)),mix(corner(0,1),corner(1,1),fade(x)),fade(y));
}
function octaves(u,v,x,y,seed,count,ridge=false){
  let sum=0;
  for(let k=0;k<count;k++){
    const frequency=2**k,noise=lattice(u,v,x*frequency,y*frequency,seed+k*(ridge?13:31));
    sum+=(ridge?1-Math.abs(noise):.5+.5*noise)/frequency;
  }
  return sum/(2-2**(1-count));
}
function cell(u,v,period,seed,jitter=1,offset=0){
  const X=u*period+offset,Y=v*period+offset,ix=Math.floor(X),iy=Math.floor(Y);
  let first=Infinity,second=Infinity,id=0;
  for(let y=iy-1;y<=iy+1;y++)for(let x=ix-1;x<=ix+1;x++){
    const cx=wrap(x,period),cy=wrap(y,period),bits=hash(cx,cy,seed);
    const dx=x+.5+((bits&65535)/65535-.5)*jitter-X,dy=y+.5+((bits>>>16)/65535-.5)*jitter-Y,dist=dx*dx+dy*dy;
    if(dist<first){second=first;first=dist;id=hash(cx,cy,seed+7)/4294967295;}else second=Math.min(second,dist);
  }
  const radius=Math.sqrt(first);return {radius,gap:Math.sqrt(second)-radius,id};
}
function height(u,v,n,p,seed,px,py){
  const {amount,sharp,detail}=p;
  const cloud=(freq=1,s=0,shift=0)=>octaves(u+shift,v+shift,n*freq,n*freq,seed+s,detail);
  switch(p.type){
    case 'wood':{
      const warp=octaves(u,v,n,n,seed,2)-.5,stripe=frac((u+warp*(.02+.1*amount))*n*3);
      const shoulder=smooth(0,.85,stripe)*(1-smooth(.85,1,stripe));
      return .25+.6*mix(stripe,shoulder,sharp)+.2*(lattice(u,v,n*24,n*2,seed+5,true)-.5);
    }
    case 'marble':return .55+.35*Math.abs(Math.sin(Math.PI*((u+v)*n+5*amount*cloud())))**mix(.6,6,sharp)+.25*(cloud(2,3,7.3)-.5);
    case 'rust':{
      const threshold=.62-.3*amount,coverage=smooth(threshold-.06*(1-sharp),threshold+.06,cloud()),fine=cloud(8,9);
      return mix(.75+.1*fine,.25+.35*fine*smooth(0,.35,cell(u,v,n*6,seed+2).radius),coverage);
    }
    case 'stone':{
      const c=cell(u,v,n*1.5,seed,.9);
      return smooth(0,mix(.4,.08,sharp),c.gap)*(.45+.35*c.id+.4*(cloud(2,4)-.5)*(.5+amount));
    }
    case 'sand':{
      const coarse=cloud(),ridge=Math.sin(tau*(3*n*v+1.5*amount*coarse+.3*Math.sin(tau*n*u)));
      return .45+.35*(mix(.5+.5*ridge,smooth(-.2,.9,ridge),sharp)-.5)*(.4+amount)+.15*(hash(px,py,seed+11)/4294967295-.5)+.2*(coarse-.5);
    }
    case 'leather':{
      const {radius,gap}=cell(u,v,n*5,seed);
      return mix(.65,(.85-.36*radius**2)*smooth(0,mix(.45,.12,sharp),gap)+.1,amount)+.15*(cloud(3,1)-.5);
    }
    case 'bark':{
      const ridge=octaves(u+.08*(cloud()-.5),v,n*3,Math.max(1,n>>1),seed+2,detail,true);
      return mix(.5,ridge**(1+3*sharp),.4+.6*amount)+.15*(cloud(4,6)-.5);
    }
    case 'mud':{
      const c=cell(u+.03*(cloud()-.5),v+.03*(cloud(1,0,3.1)-.5),2*n,seed+3);
      return smooth(0,mix(.08,.015,sharp)+.06*amount,c.gap)*(.8-.1925*c.radius+.2*(cloud(6,5)-.5));
    }
    case 'hammered':{
      const c=cell(u,v,4*n,seed,.8);
      return .85-.55*amount*(1-sat(c.radius*1.25)**mix(1.5,.6,sharp))*smooth(0,.12,c.gap)+.08*(cloud(8,2)-.5);
    }
    case 'brushed':{
      const lines=mix(lattice(u,v,2*n,160*n,seed,true),lattice(u,v,4*n,320*n,seed+1,true),.4);
      return .6+(lines-.5)*(.3+.7*amount)*mix(.6,1.4,sharp)+.15*(cloud(1,4)-.5);
    }
    default:{
      let chips=0;
      for(let k=0;k<3;k++){
        const c=cell(u,v,n*3*(k+1),seed+17*k,1,.37*k);
        if(c.id>=1-amount*(.55-.12*k))chips=Math.max(chips,smooth(0,mix(.12,.02,sharp),c.gap)*(.35+.65*frac(c.id*7.13)));
      }
      return chips||.55+.1*(cloud(4,3)-.5);
    }
  }
}
export function materialImage(node,w,h,start,rows,depth,scale,seed,opacity=1){
  const p=materialSettings(node.materialParams),max=depth===16?65535:255;
  const out=depth===16?new Uint16Array(w*rows*4):new Uint8ClampedArray(w*rows*4),n=Math.max(1,Math.min(32,Math.round(scale)));
  const rgb=color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255),a=rgb(p.out_colorA),b=rgb(node.tint||p.out_colorB);
  const stops=(p.out_grad||'').split(',').map(s=>s.trim().split(':')).filter(([t,hex])=>Number.isFinite(Number(t))&&/^#[0-9a-f]{6}$/i.test(hex)).map(([t,hex])=>[sat(Number(t)),rgb(hex)]).sort(([x],[y])=>x-y);
  for(let y=0;y<rows;y++)for(let x=0;x<w;x++){const i=(x+y*w)*4;
    let v=sat((height((x+.5)/w,1-(start+y+.5)/h,n,p,p.seed??seed,x,h-1-start-y)-p.out_black)/Math.max(.001,p.out_white-p.out_black));
    v=sat((v**(1/p.out_gamma)-.5)*(1+p.out_contrast)+.5+p.out_bright);if(p.out_invert)v=1-v;
    let low=a,high=b,weight=v;
    if(stops.length){
      let k=0;while(k<stops.length-1&&stops[k][0]<v)k++;
      const l=stops[Math.max(0,k-1)],r=stops[k];low=l[1];high=r[1];weight=sat((v-l[0])/Math.max(.00001,r[0]-l[0]));
    }
    for(let c=0;c<3;c++)out[i+c]=Math.round(max*mix(low[c],high[c],weight));out[i+3]=Math.round(max*opacity*(['mask','maxrgb'].includes(p.out_alpha)?v:1));
  }return out;
}
