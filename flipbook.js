// One layout drives the export summary, pixel placement and playback metadata.
globalThis.EmberFlipbook=(()=>{
 const maxPadding=32,maxSide=4096;
 function layout({width:w,height:h,frames,columns,padding,expand,protect}){
  if(!Number.isInteger(padding)||padding<0||padding>maxPadding)
   throw Error('한쪽 여백에 0~'+maxPadding+' 사이의 정수를 입력하세요.');
  const rows=Math.ceil(frames/columns);
  const cellWidth=w+2*padding,cellHeight=h+2*padding;
  const width=columns*cellWidth,height=rows*cellHeight;
  if(width>maxSide||height>maxSide){
   const max=Math.floor(Math.min(maxSide/columns-w,maxSide/rows-h)/2);
   const hint=max>=0?'한쪽 여백을 '+max+'px 이하로 줄이세요.':'프레임 크기나 수를 줄이거나 열 수를 바꾸세요.';
   throw Error(width+' × '+height+'px · 시트는 각 변이 '+maxSide+'px 이하여야 합니다. '+hint);
  }
  const inset=protect ? .5 : 0;
  const left=padding+inset;
  return {
   width,height,cellWidth,cellHeight,columns,rows,frameCount:frames,
   frameWidth:w,frameHeight:h,padding,extrude:expand?padding:0,
   uvOrigin:'top-left',uvInset:inset,
   // Apply to local 0..1 UVs before adding the cell index and dividing by the grid.
   cellUV:{offset:[left/cellWidth,left/cellHeight],
    scale:[(w-2*inset)/cellWidth,(h-2*inset)/cellHeight]}
  };
 }
 function frame(sheet,index,duration){
  const {columns,cellWidth,cellHeight,padding,width,height,frameWidth:w,frameHeight:h,uvInset:d}=sheet;
  const x=index%columns*cellWidth+padding,y=Math.floor(index/columns)*cellHeight+padding;
  return {index,x,y,time:index/sheet.frameCount*duration,
   uvMin:[(x+d)/width,(y+d)/height],uvMax:[(x+w-d)/width,(y+h-d)/height]};
 }
 function draw(ctx,source,sheet,{x,y}){
  const {frameWidth:w,frameHeight:h,extrude:p}=sheet;
  ctx.drawImage(source,x,y);
  if(!p)return;
  // Sample only this frame. Stretch each outer texel into its own gutter.
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  for(const [sx,dx] of [[0,x-p],[w-1,x+w]]){
   ctx.drawImage(source,sx,0,1,h,dx,y,p,h);
   ctx.drawImage(source,sx,0,1,1,dx,y-p,p,p);
   ctx.drawImage(source,sx,h-1,1,1,dx,y+h,p,p);
  }
  ctx.drawImage(source,0,0,w,1,x,y-p,w,p);
  ctx.drawImage(source,0,h-1,w,1,x,y+h,w,p);
  ctx.restore();
 }
 return {layout,frame,draw};
})();
