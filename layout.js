/* Workspace preferences are independent of texture presets and exported pixels. */
(() => {
'use strict';
const defaults={scale:1,left:292,right:326,collapsed:false},key='ember-ui-layout-v2';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function dimensions(width,prefs){
 const budget=Math.max(470,width-12-Math.min(480,Math.max(230,width-575)));
 let left=prefs.left*prefs.scale,right=prefs.right*prefs.scale;
 if(!prefs.collapsed&&left+right>budget){
  left=clamp(budget*left/(left+right),210,budget-260);
  right=budget-left;
 }
 return {rail:0,left:Math.max(210,left),right:clamp(right,260,Math.max(260,width-365))};
}
class Layout {
 constructor(root){this.root=root;this.prefs={...defaults};try{const saved=JSON.parse(localStorage.getItem(key));if(saved&&[saved.scale,saved.left,saved.right].every(Number.isFinite)){this.prefs={collapsed:saved.collapsed===true,scale:clamp(saved.scale,.8,1.4),left:clamp(saved.left,140,440),right:clamp(saved.right,170,460)};}}catch{}
  const byId=id=>document.getElementById(id);
  const toggleLibrary=()=>{
   this.prefs.collapsed=!this.prefs.collapsed;
   this.apply();this.save();
   if(this.prefs.collapsed)byId('browse-types').focus();
   else if(matchMedia('(max-width:840px)').matches)byId('library').scrollIntoView({block:'nearest'});
  };
  byId('collapse-library').onclick=byId('browse-types').onclick=toggleLibrary;
  const tabs=[...root.querySelectorAll('[data-prop]')];
  const pages=[...root.querySelectorAll('[data-page]')];
  for(const button of tabs)button.onclick=()=>{
   tabs.forEach(b=>b.setAttribute('aria-pressed',String(button===b)));
   pages.forEach(p=>p.hidden=p.dataset.page!==button.dataset.prop);
   byId('prop-title').textContent=button.title;
   byId('prop-scope').textContent=button.dataset.prop==='0'?'선택 레이어':['1','5'].includes(button.dataset.prop)?'프로젝트 · 레이어':'프로젝트';
   root.querySelector('.prop-scroll').scrollTop=0;
  };
  const menus=root.querySelectorAll('.menu');
  document.addEventListener('click',event=>{
   for(const menu of menus)if(!menu.contains(event.target)||event.target.closest('button'))menu.open=false;
  });
  document.addEventListener('keydown',event=>{
   if(event.key==='Escape')for(const menu of menus)menu.open=false;
   if(event.repeat||event.isComposing||event.ctrlKey||event.metaKey||event.altKey||
      event.target.matches('input:not([type=range]):not([type=checkbox]),textarea')||document.querySelector('dialog[open]'))return;
   if(event.key.toLowerCase()==='t'){event.preventDefault();toggleLibrary();}
  });
  this.scale=document.getElementById('ui-scale');this.scale.oninput=()=>{this.prefs.scale=Number(this.scale.value)/100;this.apply();this.save();};document.getElementById('reset-ui').onclick=()=>{this.prefs={...defaults};this.apply();this.save();};
  for(const side of ['left','right']){const separator=document.getElementById(side+'-splitter');separator.setAttribute('aria-valuemin','0');separator.setAttribute('aria-valuemax','1000');let drag;
   separator.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();drag={id:e.pointerId,x:e.clientX,width:this.sizes[side]};separator.setPointerCapture(e.pointerId);document.body.classList.add('resizing-panels');});
   separator.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const delta=(e.clientX-drag.x)*(side==='left'?1:-1);this.prefs[side]=clamp((drag.width+delta)/this.prefs.scale,side==='left'?210:260,side==='left'?440:460);this.apply();});
   const finish=e=>{if(!drag||e.pointerId!==drag.id)return;drag=null;if(separator.hasPointerCapture(e.pointerId))separator.releasePointerCapture(e.pointerId);document.body.classList.remove('resizing-panels');this.save();};for(const event of ['pointerup','pointercancel','lostpointercapture'])separator.addEventListener(event,finish);
   separator.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home'].includes(e.key))return;e.preventDefault();if(e.key==='Home')this.prefs[side]=defaults[side];else{const delta=(e.key==='ArrowRight'?1:-1)*(side==='left'?1:-1)*(e.shiftKey?32:8);this.prefs[side]=clamp((this.sizes[side]+delta)/this.prefs.scale,side==='left'?210:260,side==='left'?440:460);}this.apply();this.save();});
   separator.addEventListener('dblclick',()=>{this.prefs[side]=defaults[side];this.apply();this.save();});
  }
  this.observer=new ResizeObserver(()=>this.apply());this.observer.observe(root);this.apply();
 }
 apply(){const dock=document.getElementById('library');
  dock.hidden=this.prefs.collapsed;
  document.getElementById('left-splitter').hidden=dock.hidden;
  document.getElementById('browse-types').setAttribute('aria-expanded',String(!dock.hidden));
  this.root.classList.toggle('collapsed',dock.hidden);
  this.sizes=dimensions(this.root.getBoundingClientRect().width,this.prefs);this.root.style.setProperty('--ui-scale',this.prefs.scale);this.root.style.setProperty('--left-panel',this.sizes.left.toFixed(1)+'px');this.root.style.setProperty('--right-panel',this.sizes.right.toFixed(1)+'px');this.scale.value=Math.round(this.prefs.scale*100);document.getElementById('ui-scale-value').textContent=Math.round(this.prefs.scale*100)+'%';for(const side of ['left','right'])document.getElementById(side+'-splitter').setAttribute('aria-valuenow',String(Math.round(this.sizes[side])));}
 save(){try{localStorage.setItem(key,JSON.stringify(this.prefs));}catch{}}
}
Layout.dimensions=dimensions;globalThis.EmberLayout=Layout;
})();
