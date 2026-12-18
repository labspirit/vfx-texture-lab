// Sample the exported atlas, including its padding, as a single GPU texture.
// Each frame is sampled separately so interpolation never sweeps across the grid.
globalThis.installFlipbookPlayer=function(){
 const $=id=>document.getElementById(id),panel=$('sheet-player'),canvas=$('fp-canvas');
 const vertex=`#version 300 es
 out vec2 uv;
 void main(){
  vec2 p=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
  gl_Position=vec4(2.*p-1.,0.,1.);
  uv=vec2(p.x,1.-p.y);
 }`;
 const fragment=`#version 300 es
 precision highp float;
 uniform highp sampler2D atlas;
 uniform vec4 currentUV,nextUV;
 uniform float weight,margin;
 uniform int mip;
 uniform bool warn;
 in vec2 uv;
 out vec4 color;
 vec4 sampleFrame(vec4 rect,out bool risk){
  vec2 pos=mix(rect.xy,rect.zw,uv);
  vec2 size=vec2(textureSize(atlas,mip));
  vec2 full=vec2(textureSize(atlas,0));
  vec2 pixel=pos*size-.5;
  // Bilinear taps in this mip, converted back to base-level pixel bounds.
  vec2 lo=max(vec2(0.),floor(pixel+.0001))*full/size;
  vec2 hi=min(size,ceil(pixel-.0001)+1.)*full/size;
  risk=any(lessThan(lo,rect.xy*full-margin-.001))||
       any(greaterThan(hi,rect.zw*full+margin+.001));
  return textureLod(atlas,pos,float(mip));
 }
 void main(){
  bool a,b;
  vec4 first=sampleFrame(currentUV,a);
  vec4 second=sampleFrame(nextUV,b);
  color=mix(first,second,weight);
  if(warn&&(a||(b&&weight>0.)))color=mix(color,vec4(1.,.06,.03,1.),.84);
 }`;
 let gl,program,texture,frameId=0,time=0,last=0,playing=false,sheet=null;
 function init(){
  if(program)return;
  gl=canvas.getContext('webgl2',{premultipliedAlpha:false,antialias:false,depth:false,preserveDrawingBuffer:true});
  if(!gl)throw Error('시트 재생에는 WebGL 2가 필요합니다. PNG 내보내기는 그대로 사용할 수 있습니다.');
  const p=gl.createProgram();
  for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(kind);
   gl.shaderSource(shader,source);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   gl.attachShader(p,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  gl.useProgram(p);
  program=Object.fromEntries(['currentUV','nextUV','weight','margin','mip','warn'].map(k=>[k,gl.getUniformLocation(p,k)]));
 }
 function resize(){
  const s=sheet.meta,mip=Number($('fp-mip').value),zoom=Number($('fp-zoom').value);
  const w=Math.max(1,s.frameWidth>>mip),h=Math.max(1,s.frameHeight>>mip);
  canvas.width=w;canvas.height=h;
  gl.viewport(0,0,w,h);
  const scale=zoom||Math.min(($('fp-stage').clientWidth-4)/w,($('fp-stage').clientHeight-4)/h);
  canvas.style.width=w*scale+'px';canvas.style.height=h*scale+'px';
  canvas.style.imageRendering=scale>1?'pixelated':'auto';
  $('fp-info').textContent=w+' × '+h+' · Mip '+mip+' · '+Number(s.fps.toFixed(2))+' FPS';
 }
 function render(){
  if(!sheet)return;
  const s=sheet.meta,loop=$('fp-loop').checked,n=s.frameCount;
  const i=Math.min(n-1,Math.floor(time)),j=i+1<n?i+1:loop?0:i;
  const f=$('fp-blend').checked&&i!==j?time-i:0;
  const uv=k=>[...s.frames[k].uvMin,...s.frames[k].uvMax];
  gl.uniform4fv(program.currentUV,uv(i));gl.uniform4fv(program.nextUV,uv(j));
  gl.uniform1f(program.weight,f);gl.uniform1f(program.margin,s.extrude+s.uvInset);
  gl.uniform1i(program.mip,Number($('fp-mip').value));
  gl.uniform1i(program.warn,$('fp-alert').checked);
  gl.drawArrays(gl.TRIANGLES,0,3);
  $('fp-time').value=time;
  $('fp-frame').textContent=(i+1)+' / '+n+(f>0?' · '+Math.round(f*100)+'%':'');
 }
 function play(value){
  cancelAnimationFrame(frameId);
  playing=value;
  $('fp-play').textContent=value?'Ⅱ':'▶';
  if(value){
   if(time>=sheet.meta.frameCount||(!$('fp-loop').checked&&time===sheet.meta.frameCount-1))time=0;
   last=performance.now();frameId=requestAnimationFrame(tick);
  }
 }
 function tick(now){
  if(!playing||!sheet)return;
  const s=sheet.meta;
  time+=Math.max(0,now-last)*.001*s.fps*Number($('fp-speed').value);
  last=now;
  if(time>=s.frameCount){
   if($('fp-loop').checked)time%=s.frameCount;
   else{time=s.frameCount-1;play(false);}
  }
  render();
  if(playing)frameId=requestAnimationFrame(tick);
 }
 function close(){
  play(false);
  if(texture)gl.deleteTexture(texture);
  texture=null;
  if(sheet)sheet.canvas.width=sheet.canvas.height=1;
  sheet=null;panel.hidden=true;
  $('sheet-preview').hidden=$('sheet-options').hidden||$('export-options').hidden;
 }
 function open(atlas,meta){
  close();init();
  if(Math.max(atlas.width,atlas.height)>gl.getParameter(gl.MAX_TEXTURE_SIZE))throw Error('시트가 미리보기 최대 크기를 초과합니다.');
  texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
  gl.generateMipmap(gl.TEXTURE_2D);
  if(gl.getError()!==gl.NO_ERROR){close();throw Error('시트 텍스처 생성 실패. 크기를 줄여주세요.');}
  sheet={canvas:atlas,meta};panel.hidden=false;time=0;
  $('sheet-preview').hidden=true;
  $('fp-loop').checked=meta.loop;
  $('fp-time').max=meta.frameCount-.001;
  resize();render();play(true);
  if(matchMedia('(max-width:850px)').matches)panel.scrollIntoView({block:'nearest'});
 }
 $('fp-close').onclick=close;
 $('fp-play').onclick=()=>play(!playing);
 $('fp-time').oninput=e=>{play(false);time=Number(e.target.value);render();};
 for(const [id,delta] of [['fp-back',-1],['fp-next',1]])$(id).onclick=()=>{
  play(false);
  const n=sheet.meta.frameCount,t=Math.floor(time)+delta;
  time=$('fp-loop').checked?(t+n)%n:Math.min(n-1,Math.max(0,t));
  render();
 };
 $('fp-bg').onchange=e=>$('fp-stage').dataset.bg=e.target.value;
 for(const id of ['fp-blend','fp-loop','fp-alert'])$(id).onchange=render;
 for(const id of ['fp-mip','fp-zoom'])$(id).onchange=()=>{resize();render();};
 new ResizeObserver(()=>{if(sheet){resize();render();}}).observe($('fp-stage'));
 $('export-dialog').addEventListener('close',close);
 canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();close();program=null;});
 return {open,close,pause:()=>play(false),get sheet(){return sheet;}};
};
