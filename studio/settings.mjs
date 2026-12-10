import {volumeInspector} from './volume-inspector.mjs';
import {volumeOptions} from './native-volume.mjs';
import {readSources} from './fluid-sources.mjs';
const channels=['r','R','g','G','b','B','a','A','luma','밝기','zero','0','one','1'];
const outputChannels=Object.fromEntries(['R','G','B','A'].map(c=>['out'+c,[c+' 출력',[c.toLowerCase(),c,...channels.filter((_,i)=>channels[i-i%2]!==c.toLowerCase())]]]));
export const groups={
  fit:{section:'shape',title:'알파 윤곽 메시',fields:{grid:['샘플 수',32,8,64,1],cutoff:['알파 임계값',64,0,254,1],depth:['두께',.12,.01,2,.01]}},
  dimensions:{section:'shape',title:'메시 치수',fields:{width:['X 배율',1,.02,20,.05],height:['Y 배율',1,.02,20,.05],depth:['Z 배율',1,.02,20,.05],sweep:['부채꼴 각도',270,1,360,1]}},
  uv:{section:'shape',title:'UV 매핑',fields:{
    projection:['투영',['native','원본 UV','xy','정면 XY','xz','상단 XZ','cylinder','원통']],tileU:['U 반복',1,.05,32,.05],tileV:['V 반복',1,.05,32,.05],turn:['회전',['0','0°','90','90°','180','180°','270','270°']],flipU:['U 반전',false],flipV:['V 반전',false],swap:['U/V 교환',false],checker:['UV 체커 보기',false]}},
  physics:{section:'breakPanel',title:'강체 및 충격',fields:{
    gravity:['중력',9.81,0,40,.1],impulse:['방사 속도',2,0,20,.1],lift:['상승 속도',3,0,20,.1],torque:['회전 속도',2,0,15,.1],bounce:['반발',.22,0,1,.01],drag:['감쇠',.01,0,.99,.01],originX:['폭발 중심 X',0,-4,4,.05],originY:['폭발 중심 Y',0,-4,4,.05],originZ:['폭발 중심 Z',0,-4,4,.05]}},
  emit:{section:'particlePanel',title:'입자 움직임',fields:{
    shape:['방출 형태',['cone','원뿔','sphere','구','ring','링','box','상자']],burst:['방출 방식',['stream','연속','burst','버스트']],gravity:['중력',1,-8,8,.1],speed:['속도',1,.05,8,.05],wind:['측풍',0,-4,4,.1],fade:['수명 페이드',true]}},
  flow:{section:'graph',title:'플로맵',fields:{
    mode:['방향',['radial','바깥쪽','inward','안쪽','swirl','회전','fixed','고정','gradient','마스크 기울기','curl','컬 노이즈']],strength:['세기',.8,0,2,.05],angle:['고정 각도',0,-180,180,1],radius:['브러시 반경',.12,.01,.5,.01],flip:['Y 반전',false]}},
  volume:{section:'volumePanel',title:'볼륨 베이크',fields:{
    sourceX:['방출 X',.5,.1,.9,.01],sourceY:['방출 높이',.16,.1,.9,.01],radius:['방출 반경',.1,.04,.25,.01],emission:['방출 방식',['continuous','연속','burst','버스트','orbit','이동']],obstacle:['중앙 장애물',['off','끄기','sphere','구','box','상자']],obstacleSize:['장애물 반경',.16,.05,.3,.01],
    shading:['볼륨 색상',['material','물질 색','tint','프로젝트 색']],light:['조명 방향',['studio','스튜디오','left','왼쪽','right','오른쪽','top','위','bottom','아래','front','앞','back','뒤']],type:['유형',['smoke','연기','fire','불꽃','liquid','액체']],grid:['복셀 해상도',['20','20³','28','28³','36','36³','48','48³','64','64³']],lift:['부력',1.2,-5,12,.1],curl:['난류',1.1,0,3,.1],density:['밀도',1,0,6,.1],wind:['측풍',0,-2,2,.1],angle:['카메라 각도',0,-180,180,5]}},
  source:{section:'graph',title:'입력 이미지 · 배경 제거 및 채널 패킹',fields:{output:['그래프 최종 이미지',['color','원본 RGBA','mask','밝기 마스크']],remove:['제거 기준',['off','끄기','color','선택 색상','black','검정','white','흰색']],tolerance:['색 허용차',12,0,255,1],softness:['경계 부드러움',20,1,255,1],...outputChannels}},
  image:{section:'graph',title:'맵 및 시퀀스 출력',fields:{
    dds:['DDS 압축',['rgba','RGBA8','bc1','BC1 · RGB','bc3','BC3 · RGBA','bc7','BC7 · RGBA']],mips:['DDS 밉맵',false],normalY:['노멀 방향',['gl','OpenGL · Y+','dx','DirectX · Y−']],gain:['노멀 강도',2,.1,12,.1],trim:['투명 테두리 자르기',false],threshold:['알파 임계값',0,0,254,1]}}
};
export function settings(raw={}){
  const out={};
  for(const [group,{fields}] of Object.entries(groups)){
    out[group]={};for(const [id,[label,initial,min,max]] of Object.entries(fields)){
      const choices=Array.isArray(initial)?initial.filter((_,i)=>i%2===0):null;
      const value=raw?.[group]?.[id]??(choices?choices[0]:initial);
      if(choices?!choices.includes(value):typeof initial==='boolean'?typeof value!=='boolean':!Number.isFinite(value)||value<min||value>max)throw Error(label+' 설정 범위를 확인하세요.');
      out[group][id]=value;
    }
  }
  if(raw?.volume?.nativeVolume)out.volume.nativeVolume=volumeOptions(raw.volume.nativeVolume);
  out.volume.sources=readSources(raw?.volume?.sources);return out;
}
export function settingsUI(doc,onChange){
  const elements=[];
  for(const [group,{section,title,fields}] of Object.entries(groups)){
    const panel=doc.createElement('details'),heading=doc.createElement('summary');heading.textContent=title;panel.append(heading);doc.getElementById(section).append(panel);
    for(const [id,[label,initial,min,max,step]] of Object.entries(fields)){
      const row=doc.createElement('label');row.append(label);
      const select=Array.isArray(initial),el=doc.createElement(select?'select':'input');
      if(select)for(let i=0;i<initial.length;i+=2)el.add(new Option(initial[i+1],initial[i]));
      else if(typeof initial==='boolean')el.type='checkbox';
      else Object.assign(el,{type:'number',min,max,step});
      el.id=group+'-'+id;row.append(el);panel.append(row);
      el.onchange=()=>{const v=select?el.value:el.type==='checkbox'?el.checked:Math.min(max,Math.max(min,Number(el.value)||0));if(!select&&el.type!=='checkbox')el.value=v;onChange(group,id,v);};
      elements.push([el,group,id]);
    }
  }
  const nativePanel=volumeInspector(doc.getElementById('volumePanel'),onChange);
  return state=>{nativePanel(state.volume);for(const [el,group,id] of elements){const v=state[group][id];if(el.type==='checkbox')el.checked=v;else el.value=v;}};
}
