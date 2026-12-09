import {assetGeometry} from './combine.mjs';
import {renderTexture} from './texture.mjs';

function hueShift(hex,angle){
  const r=parseInt(hex.slice(1,3),16)/255,g=parseInt(hex.slice(3,5),16)/255,b=parseInt(hex.slice(5),16)/255;
  const hi=Math.max(r,g,b),lo=Math.min(r,g,b),delta=hi-lo;if(!delta)return hex;
  const hue=((hi===r?(g-b)/delta:hi===g?(b-r)/delta+2:(r-g)/delta+4)+angle/60+12)%6;
  const x=delta*(1-Math.abs(hue%2-1));
  const rgb=[[delta,x,0],[x,delta,0],[0,delta,x],[0,x,delta],[x,0,delta],[delta,0,x]][Math.floor(hue)];
  return '#'+rgb.map(v=>Math.round(255*(v+lo)).toString(16).padStart(2,'0')).join('');
}
export function variation(asset,amount,hues,integers){
  const result=structuredClone(asset),s=result.state,adjust=v=>v*(1+(Math.random()-.5)*amount);
  const angle=(Math.random()-.5)*hues;
  s.seed=Math.floor(Math.random()*1000000);s.color=hueShift(s.color,angle);
  for(const n of s.nodes){if(n.tint)n.tint=hueShift(n.tint,angle);n.value=Math.min(64,Math.max(0,adjust(n.value)));
    for(const key of ['bladeWidth','radius','bodyLength','tailPower'])if(n.tracks?.[key]){const track=n.tracks[key],bounds={bladeWidth:[.001,.5],radius:[0,1.5],bodyLength:[.001,1],tailPower:[.1,6]}[key];track.value=Math.min(bounds[1],Math.max(bounds[0],adjust(track.value)));}}
  s.radius=Math.min(2,Math.max(.03,adjust(s.radius)));
  if(integers){s.segments=Math.max(6,Math.min(96,Math.round(adjust(s.segments))));s.count=Math.max(1,Math.min(2000,Math.round(adjust(s.count))));}
  return result;
}
export function previewAsset(canvas,asset){
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  if(!['mesh','fracture'].includes(asset.view)){ctx.putImageData(new ImageData(renderTexture(asset.state,w,0,h),w,h),0,0);return;}
  const mesh=assetGeometry(asset.state);
  try{
    mesh.computeBoundingSphere();const {center,radius}=mesh.boundingSphere,pos=mesh.getAttribute('position'),index=mesh.index;
    const n=index?.count||pos.count,step=3*Math.max(1,Math.ceil(n/3600)),scale=.42*Math.min(w,h)/Math.max(radius,.001);
    ctx.strokeStyle=asset.state.color;ctx.lineWidth=.6;ctx.beginPath();
    for(let i=0;i<n-2;i+=step){for(let c=0;c<4;c++){const j=index?index.getX(i+c%3):i+c%3,x=pos.getX(j)-center.x,y=pos.getY(j)-center.y,z=pos.getZ(j)-center.z;
      const u=w/2+(x*.8-z*.6)*scale,v=h/2+(-y*.91+(x*.6+z*.8)*.42)*scale;if(c)ctx.lineTo(u,v);else ctx.moveTo(u,v);}}
    ctx.stroke();
  }finally{mesh.dispose();}
}
