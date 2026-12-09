import {inspectTexture} from './preview-inspection.mjs';
import {colorAt} from './curves.mjs';
import {renderTexture} from './texture.mjs';
import {flowMap} from './fields.mjs';
import {createVolume,projectVolume} from './volume.mjs';
let volumeKey,volume;
self.onmessage=({data})=>{
  const {id,state,w,h,time,mode,paint,sheet}=data,start=performance.now();
  try{
    let pixels,width=w,height=h;
    if(mode==='volume'){
      const {angle,light,shading,...cfg}=state.advanced.volume,key=JSON.stringify([cfg,state.seed]);
      if(key!==volumeKey){volume=createVolume(cfg,state.seed);volumeKey=key;}
      pixels=projectVolume(volume.at(time),angle,colorAt(state,time),false,light,w,shading).out;
    }else if(sheet){
      const cols=Math.min(state.frames,state.columns||Math.ceil(Math.sqrt(state.frames))),rows=Math.ceil(state.frames/cols);
      const cw=Math.max(1,Math.floor(w/cols)),ch=Math.max(1,Math.round(cw*h/w));width=cw*cols;height=ch*rows;pixels=new Uint8ClampedArray(width*height*4);
      for(let i=0;i<state.frames;i++){const cell=renderTexture(state,cw,i/state.frames,ch);
        for(let y=0;y<ch;y++)pixels.set(cell.subarray(y*cw*4,(y+1)*cw*4),((Math.floor(i/cols)*ch+y)*width+i%cols*cw)*4);}
    }else{
      pixels=renderTexture(state,w,time,h);if(paint)pixels=flowMap(pixels,w,h,state.advanced.flow,state.strokes);
    }
    if(mode==='texture'&&!paint&&(data.mip||data.compression!=='rgba'))({pixels,width,height}=inspectTexture(pixels,width,height,data.mip,data.compression));
    self.postMessage({id,pixels,width,height,elapsed:performance.now()-start},[pixels.buffer]);
  }catch(e){self.postMessage({id,error:e.message});}
};
