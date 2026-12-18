// Packed maps are data. Never send a packed alpha channel through a canvas.
globalThis.EmberVFX=(()=>{
 const defaults={pack:['r','g','b','a'],source:'a',progress:.45,rim:.09,soft:.035,reverse:false,
  timeline:false,vector:'curl',strength:3,limit:1,flipX:false,flipY:false,warp:.08,
  blend:'add',premultiply:true,background:'dark',normal:3,normalFlip:false};
 const inputs={r:'컬러 R',g:'컬러 G',b:'컬러 B',a:'알파 / 농도',nx:'Normal X',ny:'Normal Y',nz:'Normal Z',
  mask:'디졸브 원본',dissolve:'디졸브 잔여',edge:'디졸브 경계',fx:'Flow X',fy:'Flow Y',zero:'0 (검정)',one:'1 (흰색)'};
 const ranges={progress:[0,1],rim:[0,1],soft:[0,.5],strength:[0,20],limit:[0,1],warp:[0,.5],normal:[.1,20]};
 function validate(raw,count){
  function check(ok){if(!ok)throw Error('게임 VFX 설정을 확인하세요.');}
  check(raw&&typeof raw==='object'&&!Array.isArray(raw));
  const out={...defaults,...raw};
  const layer=k=>typeof k==='string'&&/^layer[0-7]$/.test(k)&&Number(k[5])<count;
  const captures={};
  if(raw.captures!==undefined){
   check(raw.captures&&typeof raw.captures==='object'&&!Array.isArray(raw.captures));
   for(const [id,parts] of Object.entries(raw.captures)){
    check(/^capture[0-3]$/.test(id)&&Array.isArray(parts)&&parts.length>0&&parts.length<=32);
    captures[id]=parts.map(({scene,mode,bypass,weight})=>{
     check(scene&&!scene.game?.captures&&typeof bypass==='boolean'&&Number.isFinite(weight)&&weight>=0&&weight<=1);
     check(typeof mode==='string'&&(['luma','straight','r','g','b','a','mask','edge','dissolve','flow','warp','game','solo0','solo1','solo2','solo3'].includes(mode)||/^(flow|warp|game|mask|edge|dissolve)\.[rgba]$/.test(mode)));
     return {scene:EmberModel.validate(scene),mode,bypass,weight};
    });
   }
  }
  check(Array.isArray(out.pack)&&out.pack.length===4&&out.pack.every(k=>typeof k==='string'&&(Object.hasOwn(inputs,k)||layer(k)||Object.hasOwn(captures,k))));
  check(out.source==='a'||layer(out.source));
  for(const [k,[a,b]] of Object.entries(ranges))check(Number.isFinite(out[k])&&out[k]>=a&&out[k]<=b);
  for(const [k,v] of Object.entries(defaults))if(typeof v==='boolean')check(typeof out[k]==='boolean');
  check(['curl','gradient'].includes(out.vector)&&['add','alpha','premul'].includes(out.blend)&&['dark','light','check'].includes(out.background));
  const clean=Object.fromEntries(Object.keys(defaults).map(k=>[k,k==='pack'?out.pack.slice():out[k]]));
  if(raw.captures)clean.captures=captures;
  return clean;
 }
 // Store frozen procedural inputs, not viewport pixels. This keeps output resolution
 // independent of preview quality and keeps the preset portable. Flatten RGB mixes.
 const luma=[.2126,.7152,.0722];
 // Preview and snapshot must use the same source. Only explicit packing views
 // resolve g.pack. A selected plane is already scalar, so never mask it again.
 const planes=['r','g','b','alpha'];
 function projection(mode,channel){
  const n=planes.indexOf(channel);
  if(mode==='base')return n<0?(channel==='straight'?'straight':'luma'):'rgba'[n];
  if(n<0)return mode;
  return mode==='packedRGB'?'solo'+n:mode+'.'+'rgba'[n];
 }
 function preview(renderer,scene,options,mode,channel){
  return render(renderer,scene,options,projection(mode,channel));
 }
 function capture(state,index,mode,channel,bypass){
  const {captures={},...game}=state.game??defaults;
  const frozen=EmberModel.clone({...state,game:{...game,pack:game.pack.map(k=>captures[k]?'zero':k)}});
  const parts=new Map();
  function add(view,amount){
   const saved=view.startsWith('solo')&&captures[game.pack[Number(view[4])]];
   for(const {scene,mode,bypass:fx,weight} of saved||[{scene:frozen,mode:view,bypass,weight:1}]){
    const key=JSON.stringify([scene,mode,fx]);
    const item=parts.get(key)||{scene,mode,bypass:fx,weight:0};
    item.weight=Math.min(1,item.weight+amount*weight);
    parts.set(key,item);
   }
  }
  const source=projection(mode,channel);
  if(source==='packedRGB')luma.forEach((v,i)=>add('solo'+i,v));
  else add(source,1);
  if(parts.size>32)throw Error('합성한 캡처가 너무 많습니다. 원본 보기에서 패킹하세요.');
  const id='capture'+index;
  const settings=state.game??=EmberModel.clone(defaults);
  settings.captures={...captures,[id]:[...parts.values()]};
  settings.pack[index]=id;
 }
 function remap(settings,old,next){
  function key(k,fallback){
   if(!k.startsWith('layer'))return k;
   const index=next.indexOf(old[Number(k[5])]);
   return index<0?fallback:'layer'+index;
  }
  settings.pack=settings.pack.map(k=>key(k,'zero'));
  settings.source=key(settings.source,'a');
 }
 const crcTable=Uint32Array.from({length:256},(_,c)=>{
  for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;
  return c;
 });
 function chunk(type,data){
  const bytes=new Uint8Array(data.length+12),v=new DataView(bytes.buffer);
  v.setUint32(0,data.length);
  bytes.set(new TextEncoder().encode(type),4);
  bytes.set(data,8);
  let crc=0xffffffff;
  for(let i=4;i<bytes.length-4;i++)crc=crcTable[(crc^bytes[i])&255]^(crc>>>8);
  v.setUint32(bytes.length-4,crc^0xffffffff);
  return bytes;
 }
 async function png({width,height,data}){
  const header=new Uint8Array(13),size=new DataView(header.buffer);
  size.setUint32(0,width);size.setUint32(4,height);header.set([8,6],8);
  const stride=width*4,rows=new Uint8Array((stride+1)*height);
  for(let y=0;y<height;y++)rows.set(data.subarray(y*stride,(y+1)*stride),1+y*(stride+1));
  const stream=new Blob([rows]).stream().pipeThrough(new CompressionStream('deflate'));
  const payload=new Uint8Array(await new Response(stream).arrayBuffer());
  return new Blob([new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',payload),chunk('IEND',new Uint8Array())],{type:'image/png'});
 }
 const clamp=x=>Math.max(0,Math.min(1,x));
 function ramp(x,s){
  if(!s)return Number(x>=0);
  const t=clamp(.5+.5*x/s);
  return t*t*(3-2*t);
 }
 function dissolve(mask,g,time){
  const amount=g.timeline?time:g.progress;
  const dissolve=new Uint8ClampedArray(mask.length),edge=new Uint8ClampedArray(mask.length);
  const level=amount*(1+g.rim+2*g.soft)-g.rim-g.soft;
  for(let i=0;i<mask.length;i++){
   const v=(g.reverse?255-mask[i]:mask[i])/255-level;
   const keep=amount===0?1:amount===1?0:ramp(v,g.soft);
   dissolve[i]=255*keep;
   edge[i]=255*Math.max(0,keep-(amount===0?1:ramp(v-g.rim,g.soft)));
  }
  return {dissolve,edge};
 }
 // Height gradient or its perpendicular. Texture axes are right and down.
 function flow(mask,w,h,g,scene){
  const fx=new Uint8ClampedArray(w*h),fy=new Uint8ClampedArray(w*h);
  const wrapX=scene.tiling&&scene.tileX,wrapY=scene.tiling&&scene.tileY;
  // A fixed UV footprint reduces quantization noise when exporting at 1–2K.
  const radiusX=Math.max(1,Math.round(w/256)),radiusY=Math.max(1,Math.round(h/256));
  const sharedEdge=scene.tileLock===false?1:0;
  const index=(i,n,wrap)=>i>=0&&i<n?i:wrap?
   (i<0?i+n-sharedEdge:i-n+sharedEdge):Math.max(0,Math.min(n-1,i));
  const gain=g.strength/(255*64);
  const left=new Int32Array(w),right=new Int32Array(w);
  for(let x=0;x<w;x++){
   left[x]=index(x-radiusX,w,wrapX);right[x]=index(x+radiusX,w,wrapX);
  }
  for(let y=0;y<h;y++){
   const up=index(y-radiusY,h,wrapY)*w,down=index(y+radiusY,h,wrapY)*w;
   for(let x=0;x<w;x++){
    const i=y*w+x;
    const dx=(mask[y*w+right[x]]-mask[y*w+left[x]])*gain*w/radiusX;
    const dy=(mask[down+x]-mask[up+x])*gain*h/radiusY;
    const len=Math.sqrt(dx*dx+dy*dy);
    const scale=127*Math.min(1,g.limit/Math.max(1e-8,len));
    fx[i]=128+(g.vector==='curl'?dy:dx)*scale*(g.flipX?-1:1);
    fy[i]=128+(g.vector==='curl'?-dx:dy)*scale*(g.flipY?-1:1);
   }
  }
  return {fx,fy};
 }
 const plane=(image,index)=>{
  const out=new Uint8Array(image.width*image.height);
  for(let i=0;i<out.length;i++)out[i]=image.data[4*i+index];
  return out;
 };
 const buffers=new WeakMap();
 function render(renderer,scene,options,mode){
  if(mode.includes('.')){
   const [source,key]=mode.split('.');
   const image=render(renderer,scene,options,source),n='rgba'.indexOf(key),d=image.data;
   for(let j=0;j<d.length;j+=4){
    d[j]=d[j+1]=d[j+2]=d[j+n];d[j+3]=255;
   }
   return image;
  }
  const g=scene.game??defaults,cache=Object.create(null);
  const {resolution:sceneResolution,dimensions:sceneDimensions}=scene;
  const [width,height]=EmberModel.dimensions(scene,options.size);
  let target=buffers.get(renderer);
  if(!target){target=document.createElement('canvas');buffers.set(renderer,target);}
  const read=(state,channel='rgba')=>{
   renderer.render(target,state,{...options,channel,opaque:false});
   return target.getContext('2d').getImageData(0,0,width,height);
  };
  let composite,straight,normal;
  const image=()=>composite??=read(scene);
  function get(k){
   if(cache[k])return cache[k];
   if(k.startsWith('capture')){
    const sums=new Float32Array(width*height);
    for(const part of g.captures[k]){
     const scene={...part.scene,resolution:sceneResolution};
     if(sceneDimensions)scene.dimensions=sceneDimensions;else delete scene.dimensions;
     const opts={...options,time:scene.time,bypass:part.bypass};
     const pixels=render(renderer,scene,opts,part.mode).data;
     for(let i=0,j=0;i<sums.length;i++,j+=4)
      sums[i]+=part.weight*(pixels[j]*luma[0]+pixels[j+1]*luma[1]+pixels[j+2]*luma[2])*pixels[j+3]/255;
    }
    return cache[k]=new Uint8ClampedArray(sums);
   }
   if(k.startsWith('layer')){
    // Preserve GPU slots across isolated draws so layers reuse their field cache.
    const index=Number(k[5]);
    const layers=scene.layers.map((l,i)=>({...l,blend:'normal',visible:i===index}));
    renderer.render(target,{...scene,gradient:false,layers},{...options,channel:'alpha',bypass:true,opaque:true});
    return cache[k]=plane(target.getContext('2d').getImageData(0,0,width,height),0);
   }
   if(k==='mask')return cache[k]=get(g.source);
   if(k==='edge'||k==='dissolve'){
    Object.assign(cache,dissolve(get('mask'),g,options.time??scene.time));
    return cache[k];
   }
   if(k==='fx'||k==='fy'){
    Object.assign(cache,flow(get('mask'),width,height,g,scene));
    return cache[k];
   }
   if(k==='one'||k==='zero')return cache[k]=new Uint8Array(width*height).fill(k==='one'?255:0);
   if(k.startsWith('n')){
    normal??=EmberModel.normalMap(image(),g.normal,g.normalFlip,scene.tiling?scene:false);
    return cache[k]=plane(normal,'xyz'.indexOf(k[1]));
   }
   if(k==='a')return cache[k]=plane(image(),3);
   // Never round-trip RGB data through a canvas with a transparent alpha.
   straight??=read(scene,'straight');
   return cache[k]=plane(straight,'rgb'.indexOf(k));
  }
  const data=new Uint8ClampedArray(width*height*4);
  function write(keys){
   const channels=keys.map(get);
   for(let i=0,j=0;i<width*height;i++,j+=4){
    data[j]=channels[0][i];data[j+1]=channels[1][i];data[j+2]=channels[2][i];data[j+3]=channels[3][i];
   }
  }
  const mono=k=>write([k,k,k,'one']);
  if(mode==='luma')return image();
  if(mode==='straight')return read(scene,'straight');
  if(mode==='pack')write(g.pack);
  else if(mode==='packedRGB')write([...g.pack.slice(0,3),'one']);
  else if(mode.startsWith('solo'))mono(g.pack[Number(mode[4])]);
  else if(mode==='flow')write(['fx','fy','zero','one']);
  else if(mode==='warp'){
   const fx=get('fx'),fy=get('fy');
   const tile=Math.max(4,Math.min(width,height)/12);
   for(let i=0;i<fx.length;i++){
    const x=i%width+(fx[i]-128)*g.warp*width/127,y=Math.floor(i/width)+(fy[i]-128)*g.warp*height/127;
    const c=(Math.floor(x/tile)+Math.floor(y/tile))&1?178:63;
    data[4*i]=data[4*i+1]=data[4*i+2]=c;data[4*i+3]=255;
   }
  }else if(mode==='game'||mode==='pma'){
   const pixels=image().data;
   for(let j=0;j<data.length;j+=4){
    const a=pixels[j+3]/255,i=j/4;
    const bg=g.background==='light'?205:g.background==='dark'?24:
     ((Math.floor(i%width/16)+Math.floor(i/width/16))&1?110:60);
    for(let c=0;c<3;c++){
     const v=pixels[j+c];
     data[j+c]=mode==='pma'?v*a:g.blend==='add'?bg+v*a:bg*(1-a)+(g.blend==='premul'?(g.premultiply?Math.round(v*a):v):v*a);
    }
    data[j+3]=mode==='pma'?pixels[j+3]:255;
   }
  }else mono(mode);
  return {width,height,data};
 }
 return {defaults,inputs,ranges,validate,planes,preview,capture,remap,png,dissolve,flow,render};
})();
