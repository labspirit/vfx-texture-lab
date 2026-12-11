import {types,names,height,lattice,hash,pcg,wrap,materialSettings,materialImage} from './natural-material.mjs';

const field=(key,label,initial,min,max,step=.01)=>({key,label,initial,min,max,step});
const menu=(key,label,choices)=>({key,label,initial:Object.keys(choices)[0],choices});
const axes=n=>[field('scaleX','스케일 X',n,1,64,1),field('scaleY','스케일 Y',n,1,64,1)];
export const primaryKey=op=>({fbm:'scaleX',voronoi:'scaleX',facet:'scaleX',checker:'countX',pyramidGrid:'cellsX',warpLines:'warpScale'})[op]||'scale';
export const modules={
  fbm:['펄린 노이즈','T_Noise','노이즈',[
    menu('mode','타입',{fbm:'FBM (구름)',turb:'Turbulence (연기)',ridged:'Ridged (번개/균열)',value:'Value (부드러움)'}),
    ...axes(4),field('octaves','옥타브',5,1,10,1),field('persistence','거칠기',.5,0,1),field('warp','도메인 워프',0,0,2)]],
  voronoi:['보로노이 (셀)','T_Voronoi','셀',[
    menu('mode','타입',{f1:'F1 거리 (점)',f2:'F2 거리',edge:'경계선 (균열/전기망)',cells:'셀 랜덤 값 (타일)',bevel:'셀 볼록 (F2 − F1)'}),
    menu('metric','거리 방식',{euclid:'원형 (Euclidean)',manhattan:'마름모 (Manhattan)',cheby:'사각 (Chebyshev)'}),
    ...axes(6),field('jitter','불규칙도',1,0,1),field('edgeWidth','경계 두께',.06,.001,.5,.001),field('octaves','레이어 수',1,1,4,1),field('persistence','레이어 감쇠',.5,0,1)]],
  cracks:['셀 · 크리스털 · 균열 (Cells / Crystal)','T_Cells','셀',[
    menu('type','타입',{cracks:'균열 (고른 굵기 선)',cells:'셀 (틈이 있는 조각)',crystal:'크리스털 (면마다 기울기)',blocks:'블록 (돌 · 타일)',voronoi:'보로노이 (거리)'}),
    field('scale','셀 수 (가로)',6,1,64,1),field('aspectY','세로 셀 비율',1,.25,4),field('jitter','불규칙도',.9,0,1),
    field('width','선 · 틈 굵기',.04,.002,.4,.001),field('soft','부드러움',.03,0,.4,.001),field('glow','선 글로우',.25,0,1),
    field('jag','들쭉날쭉 (경계 왜곡)',.3,0,1),field('randBright','셀마다 밝기 무작위',.35,0,1),field('facet','면 기울기',1,0,2),field('contrast','대비',1,.2,4)]],
  caustics:['코스틱 (물빛)','T_Caustics','코스틱',[
    field('scale','스케일',4,1,32,1),field('warp','일렁임',.35,0,1),field('width','선 두께',.25,.01,1),field('sharp','선명도',2.5,.5,8),
    field('layer2','두 번째 레이어',.5,0,1),field('phase','위상',0,0,1,.001)]],
  facet:['보로노이 다면체 / 평면 셀','T_VoronoiFacet','셀',[
    menu('mode','타입',{facet:'다면체 (가장자리 거리 각뿔)',flat:'평면 셀',flatEdge:'평면 셀 + 테두리 선',edge:'테두리 선만',facetFlat:'다면체 × 셀 밝기'}),
    ...axes(6),field('jitter','불규칙도',1,0,1),field('slope','다면체 경사',2.2,.2,12),field('curve','경사 곡선',1,.1,6),
    field('width','선 두께',.03,.001,.3,.001),field('vMin','셀 밝기 최소',.15,0,1),field('vMax','셀 밝기 최대',.9,0,1),field('invert','반전',false)]],
  warpLines:['왜곡 라인 / 무아레','T_WarpLines','라인',[
    menu('mode','선 방향',{grid:'격자',x:'세로 줄',y:'가로 줄',contour:'등고선',gridContour:'격자 + 등고선'}),
    field('freq','선 개수',48,1,256,1),field('sharp','선 가늘기',3,.5,32,.1),menu('combine','격자 합성',{add:'더하기',max:'최대',mul:'곱하기'}),
    field('warpScale','왜곡 크기 (셀 수)',2,1,16,1),field('warpAmt','왜곡 양',.18,0,1,.001),field('warpOct','왜곡 디테일',3,1,6,1),
    field('warp2','2차 왜곡 (소용돌이)',.06,0,1,.001),field('dark','어두운 영역',.5,0,1)]],
  naturalMaterial:['자연 재질','T_Material','재질',[
    menu('type','자연 재질',Object.fromEntries(types.map((t,i)=>[t,names[i]]))),
    field('scale','크기 (반복 수)',4,1,32,1),field('detail','디테일',5,1,8,1),field('amount','특징 세기',.6,0,1),field('sharp','선명도',.5,0,1)]],
  checker:['패턴 (줄/격자/점…)','T_Pattern','패턴',[
    menu('mode','패턴',{stripesX:'세로 줄',stripesY:'가로 줄',grid:'격자',dots:'점',checker:'체커',diagonal:'사선',wave:'물결',zigzag:'지그재그',hex:'육각 격자'}),
    field('countX','개수 X',8,1,64,1),field('countY','개수 Y',8,1,64,1),field('width','선 두께 / 점 크기',.2,0,1,.001),
    field('soft','부드러움',.03,0,.5,.001),field('amp','물결/지그재그 진폭',.25,0,2)]],
  pyramidGrid:['각뿔 그리드 (피라미드 타일)','T_PyramidGrid','격자',[
    field('cellsX','셀 수 X',4,1,64,1),field('cellsY','셀 수 Y',4,1,64,1),menu('shape','모양',{square:'사각 각뿔',diamond:'마름모',round:'원뿔',ridge:'십자 능선'}),
    field('curve','경사 곡선',1,.1,6),field('line','가장자리 선 강조',0,0,.5,.001),field('cellHeight','셀별 높이 차이',0,0,1),field('invert','반전 (중심 밝게)',false)]]
};
// Integer basis vectors keep rotations exactly periodic even at the largest repeat count.
const basis={'0':[1,0],'90':[0,1],'-90':[0,-1],'180':[-1,0]};
for(const [a,b] of [[1,1],[2,1],[3,1],[3,2],[4,1],[4,3],[5,12],[8,15],[7,24],[20,21]])
  for(const [x,y] of [[a,b],[b,a]])for(const sign of [1,-1])basis[+((180/Math.PI)*Math.atan2(sign*y,x)).toFixed(3)]=[x,sign*y];
export const tiling=[field('d_tileSafe','타일 유지',true),field('d_scaleX','스케일 X',1,.05,8),field('d_scaleY','스케일 Y',1,.05,8),
  field('d_rot','자유 회전',0,-360,360,.1),field('d_repX','반복 X',1,1,16,1),field('d_repY','반복 Y',1,1,16,1),
  menu('d_rotSafe','회전 (타일 안전)',Object.fromEntries(Object.keys(basis).map(k=>[k,k+'°']))),field('d_offX','이동 X',0,-2,2,.001),field('d_offY','이동 Y',0,-2,2,.001)];
export const levels=[field('out_black','블랙',0,0,1),field('out_white','화이트',1,0,1),field('out_gamma','감마',1,.05,8),
  field('out_bright','밝기',0,-1,1),field('out_contrast','대비',0,-1,1),field('out_colorA','낮은 값 색','#000000'),field('out_colorB','높은 값 색','#ffffff'),
  menu('out_alpha','알파',{opaque:'불투명',mask:'마스크',source:'원본',maxrgb:'RGB 최대',white:'흰색'})];
export const procedural=op=>Object.hasOwn(modules,op);
export const fieldsFor=op=>[...modules[op][3],...tiling,...levels];
export function settingsFor(op,p={}){
  const {detail,amount,sharp,type,...settings}=materialSettings(p);
  if(op==='fbm'){settings.out_black=p.out_black??.2;settings.out_white=p.out_white??.8;}
  for(const f of fieldsFor(op)){
    const v=p[f.key]??settings[f.key];
    if(typeof f.initial==='boolean')settings[f.key]=typeof v==='boolean'?v:f.initial;
    else if(f.choices)settings[f.key]=Object.hasOwn(f.choices,v)?String(v):f.initial;
    else if(typeof f.initial==='number')settings[f.key]=Number.isFinite(v)?Math.min(f.max,Math.max(f.min,f.step===1?Math.round(v):v)):f.initial;
  }
  return settings;
}
const tau=Math.PI*2,sat=x=>Math.max(0,Math.min(1,x)),frac=x=>x-Math.floor(x);
const smooth=x=>{x=sat(x);return x*x*(3-2*x);};
const random=(x,y,s)=>hash(x,y,s)/4294967295;

// Wrapped indices select the same feature on either side, while distances stay in local cell units.
function sites(x,y,n,m,seed,jitter,metric,phase,edge){
  let first=Infinity,second=Infinity,dx,dy,cx,cy;
  const ix=Math.floor(x),iy=Math.floor(y);
  function visit(i,j,measure){
    const a=wrap(i,n),b=wrap(j,m),bits=hash(a,b,seed),u=(bits&65535)/65535,v=(bits>>>16)/65535;
    const X=i+.5-x+(phase==null?(u-.5)*jitter:.38*Math.sin(tau*(u+phase)));
    const Y=j+.5-y+(phase==null?(v-.5)*jitter:.38*Math.cos(tau*(v+phase)));
    if(measure){
      const distance=Math.hypot(X-dx,Y-dy);
      if(distance>.0001)border=Math.min(border,(X*X+Y*Y-first*first)/(2*distance));
      return;
    }
    const d=metric==='manhattan'?Math.abs(X)+Math.abs(Y):metric==='cheby'?Math.max(Math.abs(X),Math.abs(Y)):Math.sqrt(X*X+Y*Y);
    if(d<first){second=first;first=d;dx=X;dy=Y;cx=i;cy=j;}else if(d<second)second=d;
  }
  for(let j=iy-1;j<=iy+1;j++)for(let i=ix-1;i<=ix+1;i++)visit(i,j,false);
  let border=Infinity;
  if(edge)for(let j=cy-2;j<=cy+2;j++)for(let i=cx-2;i<=cx+2;i++)visit(i,j,true);
  return {dx,dy,first,second,border,id:random(wrap(cx,n),wrap(cy,m),seed+7)};
}
function cells(u,v,p,s){
  const n=p.scale,m=Math.max(1,Math.round(n*p.aspectY));
  const x=u*n+.35*p.jag*lattice(u,v,n*2,m*2,s+31),y=v*m+.35*p.jag*lattice(u+8.65/n,v+8.65/m,n*2,m*2,s+57);
  let d,id,value;
  if(p.type==='blocks'){
    const row=wrap(Math.floor(y),m),a=x+random(row,3,s)*p.jitter;
    d=Math.min(frac(a),1-frac(a),frac(y),1-frac(y));id=random(wrap(Math.floor(a),n),row,s+7);
  }else{
    const f=sites(x,y,n,m,s,p.jitter,null,null,p.type!=='voronoi');
    id=f.id;d=Math.max(0,f.border);
    if(p.type==='voronoi')return sat(f.first)**(1/p.contrast);
    if(p.type==='crystal'){
      const angle=tau*random(Math.floor(id*9973),11,s);
      value=1-.75*sat(p.facet)*(1-sat(.5-.9*p.facet*(f.dx*Math.cos(angle)+f.dy*Math.sin(angle))));
    }
  }
  const fill=smooth((d-p.width*.5)/Math.max(.001,p.soft));
  return (p.type==='cracks'?Math.max(1-fill,p.glow*Math.exp(-d/(2.5*p.width))):fill*(1-.65*p.randBright*(1-id))*(value??1))**(1/p.contrast);
}
function wave(x,y,z,n,seed){
  const fade=v=>v**3*(10-15*v+6*v*v);
  let sum=0;
  for(let k=0;k<8;k++){
    const a=Math.floor(x)+(k&1),b=Math.floor(y)+((k>>1)&1),c=Math.floor(z)+(k>>2);
    const bits=pcg(hash(wrap(a,n),wrap(b,n),wrap(c,2))^pcg(seed+0x9e3779b9));
    const h=(bits&65535)/32767.5-1,angle=tau*(bits>>>16)/65535;
    const dot=h*(z-c)+Math.sqrt(1-h*h)*((x-a)*Math.cos(angle)+(y-b)*Math.sin(angle));
    sum+=dot*fade(1-Math.abs(x-a))*fade(1-Math.abs(y-b))*fade(1-Math.abs(z-c));
  }
  return sum*1.1547;
}
function water(u,v,n,s,p,t){
  const x=u*n,y=v*n;
  const f=sites(x+p.warp*wave(x,y,t*2,n,s+11),y+p.warp*wave(x+3.7,y+3.7,t*2,n,s+23),n,n,s,1,null,t);
  return sat(1-(f.second-f.first)/p.width)**p.sharp;
}
function pattern(x,y,p){
  const center=v=>Math.abs(frac(v)-.5),a=center(x),b=center(y);
  const mask=d=>smooth(.5+(.5*p.width-d)/Math.max(.0001,p.soft));
  switch(p.mode){
    case 'stripesX':return mask(a);
    case 'stripesY':return mask(b);
    case 'grid':return mask(Math.min(a,b));
    case 'dots':return mask(Math.hypot(a,b));
    case 'diagonal':return mask(center(x+y));
    case 'wave':return mask(center(y+p.amp*Math.sin(tau*x)));
    case 'zigzag':return mask(center(y+p.amp*(4*a-1)));
    case 'checker':return smooth(.5+.5*Math.sin(Math.PI*x)*Math.sin(Math.PI*y)/Math.max(.001,p.soft));
    case 'hex':{
      const u=.5-a,v=.5-b,outer=a*a+3*b*b<u*u+3*v*v;
      return mask(.5-(outer?Math.max(a,.5*a+1.5*b):Math.max(u,.5*u+1.5*v)));
    }
  }
}
function pyramid(x,y,p,s){
  const u=Math.abs(frac(x)-.5),v=Math.abs(frac(y)-.5);
  const height=sat(p.shape==='round'?2*Math.hypot(u,v):p.shape==='diamond'?u+v:p.shape==='ridge'?1-2*Math.min(u,v):2*Math.max(u,v));
  const r=random(wrap(Math.floor(x),p.cellsX),wrap(Math.floor(y),p.cellsY),s);
  const value=Math.max((height*(1-.75*(1-r)*p.cellHeight))**p.curve,p.line?smooth(1-(1-height)/p.line):0);
  return p.invert?1-value:value;
}
function contour(u,v,p,s){
  function fractal(x,y,offset,count,scale=p.warpScale,fall=.5){
    let sum=0,norm=0,weight=1;
    for(let i=0;i<count;i++,weight*=fall,scale*=2){sum+=weight*lattice(x,y,scale,scale,s+offset+31*i);norm+=weight;}
    return sum/norm;
  }
  let x=u+p.warpAmt*fractal(u,v,0,p.warpOct),y=v+p.warpAmt*fractal(u,v,13,p.warpOct);
  const a=x+p.warp2*fractal(x,y,29,2),b=y+p.warp2*fractal(x,y,41,2);
  const line=t=>(.5+.5*Math.cos(tau*p.freq*t))**p.sharp,l=line(a),r=line(b);
  const grid=p.combine==='max'?Math.max(l,r):p.combine==='mul'?Math.sqrt(l*r):.5*(l+r);
  const z=line(.25+.25*fractal(a,b,57,3));
  const val=p.mode==='x'?l:p.mode==='y'?r:p.mode==='grid'?grid:p.mode==='contour'?z:Math.max(grid,.8*z);
  return sat(val*(1-p.dark+1.4*p.dark*smooth(.5+fractal(u,v,71,4,p.warpScale*2,.55))));
}
export function sampler(op,p,seed,time=0){
  const s=p.seed??seed,theta=p.d_rot*Math.PI/180;
  const [a,b]=p.d_tileSafe?basis[p.d_rotSafe]:[Math.cos(theta),Math.sin(theta)];
  const repeatX=p.d_tileSafe?p.d_repX:1/p.d_scaleX,repeatY=p.d_tileSafe?p.d_repY:1/p.d_scaleY;
  return (u,v,px,py)=>{
    const x=u-.5-p.d_offX,y=v-.5-p.d_offY;
    u=.5+(a*x+b*y)*repeatX;v=.5+(a*y-b*x)*repeatY;
    if(op==='naturalMaterial')return height(u,v,p.scale,p,s,px,py);
    if(op==='checker')return pattern(u*p.countX,v*p.countY,p);
    if(op==='pyramidGrid')return pyramid(u*p.cellsX,v*p.cellsY,p,s);
    if(op==='warpLines')return contour(u,v,p,s);
    if(op==='facet'){
      const f=sites(u*p.scaleX,v*p.scaleY,p.scaleX,p.scaleY,s,p.jitter,null,null,true);
      const h=sat(1-f.border*p.slope)**p.curve,flat=p.vMin+(p.vMax-p.vMin)*f.id,edge=1-smooth((f.border-p.width*.5)/.015);
      const val=p.mode==='edge'?edge:p.mode==='flatEdge'?Math.max(flat,edge):p.mode==='flat'?flat:p.mode==='facetFlat'?h*flat:h;
      return p.invert?1-val:val;
    }
    if(op==='cracks')return cells(u,v,p,s);
    if(op==='caustics'){
      const t=frac(time+p.phase);
      return sat(water(u,v,p.scale,s,p,t)+.6*p.layer2*water(u,v,p.scale*2,s+101,p,t));
    }
    let n=p.scaleX,m=p.scaleY;
    if(op==='fbm'&&p.warp){
      const a=lattice(u,v,n,m,s+101),b=lattice(u+17.3/n,v+17.3/m,n,m,s+202);
      u+=.15*p.warp*a;v+=.15*p.warp*b;
    }
    let sum=0,norm=0,weight=1;
    for(let k=0;k<p.octaves;k++,n*=2,m*=2,weight*=p.persistence){
      let sample;
      if(op==='fbm'){
        const f=lattice(u,v,n,m,s+31*k,p.mode==='value');
        sample=p.mode==='value'?f:p.mode==='ridged'?(1-Math.abs(f))**2:p.mode==='turb'?Math.abs(f):.5+.5*f;
      }else{
        const {first,second,id}=sites(u*n,v*m,n,m,s+k*19,p.jitter,p.metric);
        sample=p.mode==='cells'?id:p.mode==='edge'?1-smooth((second-first)/p.edgeWidth):p.mode==='f2'?sat(second*.75):p.mode==='bevel'?sat(1.5*(second-first)):sat(first);
      }
      norm+=weight;sum+=weight*sample;
    }
    return sum/norm;
  };
}
export function proceduralImage(node,w,h,y,rows,depth,scale,seed,opacity,t){
  const p=settingsFor(node.op,node.materialParams);
  const primary=primaryKey(node.op),limit=modules[node.op][3].find(f=>f.key===primary).max;
  p[primary]=Math.min(limit,Math.max(1,Math.round(scale)));
  const sample=sampler(node.op,p,seed,node.effectTracks?.phase?.keys?.length?0:t);
  return materialImage({...node,materialParams:p},w,h,y,rows,depth,scale,seed,opacity,sample);
}
