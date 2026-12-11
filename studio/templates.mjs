import {primaryKey,procedural,settingsFor} from './procedural.mjs';
import {defaults} from './state.mjs';
import {recipe} from './texture.mjs';

export const templates=[
  ['blank','◻','빈 프로젝트','에셋 없이 시작',[]],
  ['slash','⚔','검기 세트','트레일 텍스처 + 노이즈 + 슬래시 메시 (기본 프로젝트)',[
    ['T_Trail_01','trail','#ffffff'],['T_Noise_01','fbm','#ffffff'],['SM_SwordSlash_01','mesh:arc']]],
  ['impact','💥','임팩트 · 히트','쇼크웨이브 링 · 방사형 스트릭 · 스파크 파티클 + 링 메시',[
    ['T_Shockwave','bandRing','#ffac53'],['T_Streak','rays','#ffe9ab'],['T_Sparks','particle:spray','#ffac53'],['SM_Ring','mesh:torus']]],
  ['portal','✶','마법진 · 포털','마법진 · 포털 소용돌이 텍스처 + 마법진 디스크 메시',[
    ['T_Sigil','sigil','#abc5ff'],['T_Portal','portal','#ae78ff'],['SM_Disc','mesh:disc']]],
  ['fire','🔥','불꽃 · 연기','불꽃 코어 · 연기 퍼프 텍스처 + 파티클 미리보기',[
    ['T_Fire','flame','#ff8c34'],['T_Smoke','smoke','#adb2bd'],['T_Embers','particle:spray','#ffb160']]],
  ['lens','☀','렌즈 플레어','프라임 · 아나모픽 플레어 + 엔진용 요소 아틀라스',[
    ['T_Lens','lens','#ffe6b0'],['T_Anamorphic','beam','#799cff'],['T_Flare','flare','#ffffff']]],
  ['beam','⚡','빔 · 오라','전기 빔 · 오라 기둥 텍스처 + 빔 튜브 · 오라 실린더 메시',[
    ['T_Beam','lightning','#8ccaff'],['T_Aura','auraBeam','#a282ff'],['SM_Beam','mesh:spline'],['SM_Aura','mesh:cylinder']]],
  ['ui','▣','UI 이펙트','발광 테두리 · 쿨다운 링 메시 + 빛 라인 램프',[
    ['SM_Frame','mesh:outline'],['SM_Cooldown','mesh:progress'],['T_Ramp','gradient','#91eaff']]]
];
export function makeAsset(name,source,color){
  const state=defaults(),[kind,variant]=source.split(':'),view=variant?kind:'texture';
  if(view==='mesh')state.form=variant;
  else if(source==='Flux')state.nodes=recipe('Flux');
  else state.nodes=[{op:variant||kind,value:source==='fbm'?5:1,a:0,b:0,keys:[]}];
  if(procedural(source)){
    const p=state.nodes[0].materialParams=settingsFor(source);state.nodes[0].value=p[primaryKey(source)];
    state.size=1024;state.seed=1;state.color='#ffffff';state.seconds=16/24;state.columns=4;
  }
  if(color)state.color=color;
  if(source==='trail'){state.size=1024;state.outputHeight=256;state.seconds=16/24;state.columns=4;}
  return {name,view,state,layerView:view==='texture'};
}
export function templateAssets(id){
  return templates.find(t=>t[0]===id)[4].map(entry=>makeAsset(...entry));
}
