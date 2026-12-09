import {eases} from './curves.mjs';
export function trackMeta(source){
  const out={};
  if(source.interpolation!==undefined){
    if(!Object.hasOwn(eases,source.interpolation))throw Error('키 보간 방식을 확인하세요.');
    out.interpolation=source.interpolation;
  }
  if(source.muted!==undefined){if(typeof source.muted!=='boolean')throw Error('키 트랙 상태가 잘못되었습니다.');out.muted=source.muted;}
  return out;
}
export function editKeys(doc,track,changed,seek){
  const wrap=doc.createElement('details'),title=doc.createElement('summary');title.textContent='키프레임 편집';wrap.append(title);
  const interpolation=doc.createElement('select');interpolation.setAttribute('aria-label','키 보간 방식');
  for(const [value,label] of [['linear','선형'],['step','계단'],['smooth','부드럽게']])interpolation.add(new Option(label,value));
  interpolation.value=track.interpolation||'linear';interpolation.onchange=()=>{track.interpolation=interpolation.value;changed(false);};wrap.append(interpolation);
  const mute=doc.createElement('button');mute.textContent=track.muted?'트랙 켜기':'트랙 음소거';
  mute.onclick=()=>{track.muted=!track.muted;mute.textContent=track.muted?'트랙 켜기':'트랙 음소거';changed(false);};wrap.append(mute);
  for(const key of track.keys){
    const row=doc.createElement('div'),at=doc.createElement('input');row.className='line';
    at.type='number';at.min=0;at.max=1;at.step=.001;at.value=key[0];at.title='정규화된 시간';
    at.onchange=()=>{const t=Math.max(0,Math.min(1,Number(at.value)||0));if(track.keys.some(k=>k!==key&&k[0]===t)){at.value=key[0];return;}key[0]=t;track.keys.sort((a,b)=>a[0]-b[0]);changed(true);};
    const jump=doc.createElement('button');jump.textContent=String(key[1])+' 이동';jump.onclick=()=>seek(key[0]);
    const del=doc.createElement('button');del.textContent='키 삭제';del.onclick=()=>{track.keys.splice(track.keys.indexOf(key),1);changed(true);};row.append(at,jump,del);wrap.append(row);
  }
  return wrap;
}
