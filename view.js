/* Display-only artboard navigation. Export paths never include borders or repeats. */
(() => {
'use strict';
const zoomAt=(view,next,point)=>{const zoom=Math.min(16,Math.max(.02,next)),ratio=zoom/view.zoom;return{zoom,x:point.x-(point.x-view.x)*ratio,y:point.y-(point.y-view.y)*ratio};};
class Viewport {
 constructor(stage,source,onChange){
  this.stage=stage;this.source=source;this.onChange=onChange;this.imageHeight=this.resolution=512;this.repeat=false;this.checker=true;this.boundary=false;this.view={zoom:1,x:0,y:0};this.fitMode=true;this.width=1;this.height=1;this.drag=null;
  this.canvas=document.createElement('canvas');this.canvas.id='view-canvas';this.canvas.tabIndex=0;this.canvas.setAttribute('role','img');this.canvas.setAttribute('aria-label','텍스처 작업 영역. 휠로 확대·축소하고 왼쪽 또는 가운데 버튼으로 드래그해 이동합니다.');stage.prepend(this.canvas);this.ctx=this.canvas.getContext('2d');
  const pattern=document.createElement('canvas');pattern.width=pattern.height=24;const p=pattern.getContext('2d');p.fillStyle='#181818';p.fillRect(0,0,24,24);p.fillStyle='#303030';p.fillRect(0,0,12,12);p.fillRect(12,12,12,12);this.pattern=this.ctx.createPattern(pattern,'repeat');
  this.canvas.addEventListener('wheel',e=>{e.preventDefault();const r=this.canvas.getBoundingClientRect(),factor=e.deltaMode===1?16:e.deltaMode===2?this.height:1;this.view=zoomAt(this.view,this.view.zoom*Math.exp(-e.deltaY*factor*.0015),{x:e.clientX-r.left-this.width/2,y:e.clientY-r.top-this.height/2});this.fitMode=false;this.paint();},{passive:false});
  this.canvas.addEventListener('pointerdown',e=>{if(e.button!==0&&e.button!==1)return;e.preventDefault();this.canvas.focus({preventScroll:true});this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,panX:this.view.x,panY:this.view.y};this.canvas.setPointerCapture(e.pointerId);this.canvas.classList.add('panning');});
  this.canvas.addEventListener('pointermove',e=>{if(!this.drag||this.drag.id!==e.pointerId)return;this.view.x=this.drag.panX+e.clientX-this.drag.x;this.view.y=this.drag.panY+e.clientY-this.drag.y;this.fitMode=false;this.paint();});
  const end=e=>{if(!this.drag||e.pointerId!==this.drag.id)return;if(this.canvas.hasPointerCapture(e.pointerId))this.canvas.releasePointerCapture(e.pointerId);this.drag=null;this.canvas.classList.remove('panning');};
  for(const type of ['pointerup','pointercancel','lostpointercapture'])this.canvas.addEventListener(type,end);
  this.canvas.addEventListener('mousedown',e=>{if(e.button===1)e.preventDefault();});this.canvas.addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault();});this.canvas.addEventListener('dblclick',()=>this.fit());
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(stage);this.resize();
 }
 resize(){const rect=this.stage.getBoundingClientRect();this.width=Math.max(1,rect.width);this.height=Math.max(1,rect.height);this.dpr=Math.min(2,window.devicePixelRatio||1);this.canvas.width=Math.max(1,Math.round(this.width*this.dpr));this.canvas.height=Math.max(1,Math.round(this.height*this.dpr));if(this.fitMode)this.fit(false);this.paint();}
 fit(paint=true){this.view={zoom:Math.max(.02,Math.min(1,Math.min((this.width-72)/this.resolution,(this.height-72)/this.imageHeight))),x:0,y:0};this.fitMode=true;if(paint)this.paint();}
 actual(){this.view={zoom:1,x:0,y:0};this.fitMode=false;this.paint();}
 setRepeat(value){this.repeat=value;this.paint();}
 update(resolution,height=resolution){if(this.resolution!==resolution||height!==this.imageHeight){this.imageHeight=height;this.resolution=resolution;this.fit();}else this.paint();}
 paint(){
  const ctx=this.ctx,w=this.width,h=this.height;ctx.setTransform(this.dpr,0,0,this.dpr,0,0);ctx.clearRect(0,0,w,h);
  const tall=this.imageHeight*this.view.zoom,size=this.resolution*this.view.zoom,cx=w/2+this.view.x,cy=h/2+this.view.y,left=cx-size/2,top=cy-tall/2;
  ctx.imageSmoothingEnabled=this.view.zoom<2;
  // Keep the central tile fixed. One pattern covers the viewport even at tiny zoom.
  ctx.save();
  ctx.fillStyle=this.checker?this.pattern:'#07090d';
  const fillViewport=()=>ctx.fillRect(0,0,this.canvas.width/this.dpr,this.canvas.height/this.dpr);
  if(this.repeat)fillViewport();
  else ctx.fillRect(left,top,size,tall);
  if(this.source.width&&this.source.height){
   if(this.repeat){
    const pattern=ctx.createPattern(this.source,'repeat');
    pattern.setTransform(new DOMMatrix([size/this.source.width,0,0,tall/this.source.height,left,top]));
    ctx.fillStyle=pattern;
    fillViewport();
   }else ctx.drawImage(this.source,left,top,size,tall);
  }
  if(this.boundary){
   ctx.lineWidth=1/this.dpr;
   ctx.strokeStyle='rgba(255,172,77,.85)';
   const align=v=>(Math.floor(v*this.dpr)+.5)/this.dpr;
   ctx.beginPath();
   if(this.repeat){
    // Skip intermediate lines when zoomed so far out that tiles are subpixel.
    const stepX=size*Math.ceil(4/size),stepY=tall*Math.ceil(4/tall);
    for(let x=left%stepX;x<=w;x+=stepX){ctx.moveTo(align(x),0);ctx.lineTo(align(x),h);}
    for(let y=top%stepY;y<=h;y+=stepY){ctx.moveTo(0,align(y));ctx.lineTo(w,align(y));}
   }else ctx.rect(align(left),align(top),align(left+size)-align(left),align(top+tall)-align(top));
   ctx.stroke();
  }
  ctx.restore();
  this.onChange?.({...this.view,repeat:this.repeat});
 }
}
Viewport.zoomAt=zoomAt;globalThis.EmberViewport=Viewport;
})();
