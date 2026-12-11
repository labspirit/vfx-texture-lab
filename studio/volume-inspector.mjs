import {volumeOptions,waterLooks} from './native-volume.mjs';
export function volumeInspector(root,onChange){
  const box=document.createElement('details'),title=document.createElement('summary');title.textContent='유체 렌더링';box.append(title);root.append(box);
  let current;
  const fields=[
    ['duration','시뮬레이션 길이 (초)',.2,8],['exposure','노출',.05,8],['warmup','예열 (초)',0,6,'gas'],['phase','시작 위상',0,1],['loop','반복','checkbox',null,'gas'],['loopBlend','루프 혼합',0,1,'gas'],
    ['smokeColor','연기 색상','color',null,'gas'],['liquidMode','액체 방출',['burst','impact','drop','slash'],null,'water'],
    ['tension','표면 장력',0,1,'water'],['viscosity','점성',0,1,'water'],['chaos','방출 불규칙성',0,1,'water'],['camTilt','카메라 기울기',-85,85,'water'],['fit','전체 움직임에 카메라 맞춤','checkbox',null,'water'],
    ['shape','방출 모양',['circle','ring','box','line','field','none'],null,'gas'],['pulse','방출 리듬',['constant','pulse','burst'],null,'gas'],['pulseRate','초당 맥동',0,30,'gas'],
    ['obstacle','유체 장애물',['none','circle','box'],null,'gas'],['ox','장애물 X',-3,3,'gas'],['oy','장애물 Y',-3,3,'gas'],['oRadius','원 반경',0,2,'gas'],['oW','상자 너비',.001,4,'gas'],['oH','상자 높이',.001,4,'gas'],
    ['lightElev','조명 고도',-1,1,'gas'],['volDepth','연기 두께',.01,2,'gas'],['sixLayout','6방향 채널',['unity','unreal'],null,'gas'],
    ['eVY','방출 수직 속도',-10,10,'gas'],['cooling','냉각률',0,10,'gas'],['densDecay','밀도 감쇠',0,10,'gas'],
    ['speed','방출 속도',0,10,'water'],['gravity','중력',0,20,'water'],['emitTime','방출 시간',.03,1,'water'],['floor','바닥','checkbox',null,'water'],
    ['look','액체 재질',Object.keys(waterLooks),null,'water'],['zoom','카메라 배율',.1,5,'water'],['reflect','반사',0,2,'water'],['refraction','굴절',0,2,'water'],['foam','거품',0,2,'water'],['lightAngle','조명 각도',-360,360],
    ['output','출력',['color','alpha','density','normal','emission','flow','temperature','sixPos','sixNeg']]
  ];
  const controls=fields.map(([key,name,kind,max,show])=>{const label=document.createElement('label'),input=document.createElement(Array.isArray(kind)?'select':'input');label.textContent=name;
    if(Array.isArray(kind))for(const k of kind)input.add(new Option(k,k));else if(typeof kind==='string')input.type=kind;else{input.type='number';input.min=kind;input.max=max;input.step='any';}
    input.dataset.volumeField=key;input.onchange=()=>{const v=input.type==='checkbox'?input.checked:input.type==='number'?input.valueAsNumber:input.value;if(typeof v==='number'&&!Number.isFinite(v))return;
      current=volumeOptions({...current,[key]:v});onChange('volume','nativeVolume',current);};
    label.append(input);box.append(label);return {key,input,label,show};
  });
  return cfg=>{current=cfg.nativeVolume;box.hidden=!current;if(!current)return;
    const water=cfg.type==='liquid';
    for(const {key,input,label,show} of controls){label.hidden=show==='gas'?water:show==='water'?!water:false;
      if(key==='output')for(const option of input.options)option.hidden=water&&!['color','density','alpha','normal'].includes(option.value);
      if(input.type==='checkbox')input.checked=current[key];else input.value=current[key];}
  };
}
