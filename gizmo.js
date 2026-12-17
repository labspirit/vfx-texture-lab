/* Viewport controls stay outside the render targets used for export. */
'use strict';
globalThis.installGizmo = function installGizmo({viewer, layer, begin, finish, refresh, locked, effective, repetitions}) {
  const {stage} = viewer;
  const tools = document.createElement('div');
  tools.id = 'transform-tools';
  tools.setAttribute('role', 'group');
  tools.setAttribute('aria-label', '레이어 변환');
  tools.innerHTML = `
    <button data-mode="w" aria-label="이동" aria-keyshortcuts="W" title="이동 (W)"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/></svg></button>
    <button data-mode="e" aria-label="회전" aria-keyshortcuts="E" title="회전 (E) · Shift로 15° 단위"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/></svg></button>
    <button data-mode="r" aria-label="스케일" aria-keyshortcuts="R" title="축별 크기 또는 중앙에서 비율 유지 (R)"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13h8v8H3zM10 14 21 3M14 3h7v7"/></svg></button>
    <button title="이동·회전·스케일 초기화" aria-label="변환 초기화">↺</button>`;
  const style = document.createElement('style');
  style.textContent = `
    #transform-tools {position:absolute;left:8px;top:8px;display:flex;gap:2px;
      padding:3px;border:1px solid #ffffff25;border-radius:6px;background:#151518e8;z-index:2}
    #tc-layout-proposals #studio #transform-tools button {padding:4px 7px;font-size:11px;
      color:#ddd;background:transparent;border:0;border-radius:3px}
    #tc-layout-proposals #studio #transform-tools button:hover {background:#3c3d43}
    #tc-layout-proposals #studio #transform-tools button[aria-pressed=true] {background:#2966d9;color:white}
    #transform-widget {position:absolute;width:176px;height:176px;pointer-events:none;
      overflow:visible;filter:drop-shadow(0 1px 2px #000b);user-select:none;touch-action:none}
    #transform-widget [data-axis] {pointer-events:all;cursor:move;touch-action:none}
    #transform-widget [data-axis]:hover {color:#ffdf54}
    #transform-widget [data-axis=x] {cursor:ew-resize}
    #transform-widget [data-axis=y] {cursor:ns-resize}
    #transform-widget [data-axis=angle] {pointer-events:stroke;cursor:crosshair}
    #transform-widget text {font:600 11px monospace;paint-order:stroke;stroke:#131313;stroke-width:3}
  `;
  const widget = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  widget.id = 'transform-widget';
  widget.setAttribute('viewBox', '-88 -88 176 176');
  widget.setAttribute('aria-hidden', 'true');
  stage.append(style, widget, tools);
  const buttons = tools.querySelectorAll('[data-mode]');
  let mode = '';
  let drag = null;

  const endpoints=document.createElement('div');
  endpoints.id='bolt-endpoints';
  endpoints.innerHTML='<button type="button" aria-label="번개 시작점" title="시작점 · 드래그 또는 방향키">A</button><button type="button" aria-label="번개 끝점" title="끝점 · 드래그 또는 방향키">B</button>';
  const bar=document.createElement('div');
  bar.id='bolt-tools';
  bar.innerHTML='<button type="button" aria-pressed="true">A · B 표시</button><button type="button" title="시작점과 끝점 초기화">↺ 위치</button>';
  stage.append(endpoints,bar);
  const [toggle,reset]=bar.children;
  let pointsVisible=true,pointDrag=null;
  // Inverse of the layer-local UV transform in the field shader.
  function pointFrame(){
    const l=effective(),a=l.rotation*Math.PI/180,[nx,ny]=repetitions();
    return {c:Math.cos(a),s:Math.sin(a),px:l.mods?.pivotX??0,py:l.mods?.pivotY??0,
      w:viewer.resolution*viewer.view.zoom/nx,h:viewer.imageHeight*viewer.view.zoom/ny,l};
  }
  function placePoints(){
    const l=layer();
    bar.hidden=!EmberPaths.hasEndpoints(l)||!l.visible||l.polar;
    endpoints.hidden=bar.hidden||!pointsVisible;
    if(endpoints.hidden)return;
    const {c,s,px,py,w,h,l:tr}=pointFrame();
    Array.from(endpoints.children).forEach((button,i)=>{
      const x=(l.values[21+2*i]-.5-px)*tr.scaleX,y=(l.values[22+2*i]-.5-py)*tr.scaleY;
      button.style.left=viewer.width/2+viewer.view.x+w*(c*x-s*y+px+tr.offsetX)+'px';
      button.style.top=viewer.height/2+viewer.view.y-h*(s*x+c*y+py+tr.offsetY)+'px';
    });
  }
  toggle.onclick=()=>{
    pointsVisible=!pointsVisible;
    toggle.setAttribute('aria-pressed',String(pointsVisible));placePoints();
  };
  reset.onclick=()=>{
    begin();layer().values.splice(21,4,0,.5,1,.5);placePoints();refresh();finish();
  };
  function movePoint(d,dx,dy){
    const {w,h,s,c,l}=d.frame;
    const unit=x=>Math.round(Math.min(1,Math.max(0,x))*1000)/1000;
    const u=unit(d.u+(c*dx/w-s*dy/h)/l.scaleX);
    const v=unit(d.v+(-s*dx/w-c*dy/h)/l.scaleY);
    const other=d.slot===21?23:21;
    if(u===d.values[other]&&v===d.values[other+1])return;
    d.values[d.slot]=u;d.values[d.slot+1]=v;
    placePoints();refresh();
  }
  function releasePoint(cancel){
    const d=pointDrag;if(!d)return;
    pointDrag=null;
    if(cancel){d.values[d.slot]=d.u;d.values[d.slot+1]=d.v;}
    if(d.el.hasPointerCapture(d.id))d.el.releasePointerCapture(d.id);
    placePoints();refresh();finish();
  }
  Array.from(endpoints.children).forEach((el,i)=>{
    const slot=21+2*i;
    function start(){
      const values=layer().values;
      begin();
      return {el,slot,values,u:values[slot],v:values[slot+1],frame:pointFrame()};
    }
    el.onpointerdown=e=>{
      if(e.button||drag||pointDrag)return;
      e.preventDefault();e.stopPropagation();
      pointDrag={...start(),id:e.pointerId,x:e.clientX,y:e.clientY};
      el.setPointerCapture(e.pointerId);
    };
    el.onpointermove=e=>{
      if(e.pointerId===pointDrag?.id)movePoint(pointDrag,e.clientX-pointDrag.x,e.clientY-pointDrag.y);
    };
    for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,e=>{
      if(e.pointerId===pointDrag?.id)releasePoint(type==='pointercancel');
    });
    el.onkeydown=e=>{
      const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if(!delta||drag||pointDrag)return;
      e.preventDefault();e.stopPropagation();
      const step=e.shiftKey?10:1;
      movePoint(start(),delta[0]*step,delta[1]*step);finish();
    };
  });
  function update() {
    placePoints();
    if (!mode) return;
    const current = effective();
    const side = viewer.resolution * viewer.view.zoom;
    const [nx,ny]=repetitions();
    widget.style.left = viewer.width / 2 + viewer.view.x + current.offsetX * side / nx - 88 + 'px';
    widget.style.top = viewer.height / 2 + viewer.view.y - current.offsetY * viewer.imageHeight * viewer.view.zoom / ny - 88 + 'px';
    const spoke = widget.querySelector('#angle-spoke');
    if (spoke) spoke.setAttribute('transform', 'rotate(' + -current.rotation + ')');
    const label = widget.querySelector('#transform-value');
    if (mode === 'e') label.textContent = current.rotation.toFixed(1) + '°';
    else if (mode === 'r') label.textContent = current.scaleX.toFixed(2) + ' × ' + current.scaleY.toFixed(2);
    else label.textContent = current.offsetX.toFixed(3) + ', ' + current.offsetY.toFixed(3);
  }
  const previousChange = viewer.onChange;
  viewer.onChange = view => {
    previousChange?.(view);
    update();
  };

  function axis(name, color, rotation) {
    const tip = mode === 'w' ? '<path d="M54 -7 L71 0 L54 7Z"/>' :
      '<rect x="55" y="-6" width="12" height="12" rx="1"/>';
    return `<g data-axis="${name}" color="${color}" transform="rotate(${rotation})" fill="currentColor">
      <path d="M9 0 H61" stroke="currentColor" stroke-width="3"/>
      ${tip}<rect x="10" y="-11" width="64" height="22" fill="transparent"/>
    </g>`;
  }
  function choose(key) {
    if (drag) return;
    mode = key;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    widget.style.display = mode ? 'block' : 'none';
    if (!mode) return;
    document.querySelector('[data-prop="1"]').click();
    const handles = mode === 'e' ? `
      <circle r="59" fill="none" stroke="#ffcb47" stroke-width="3"/>
      <path id="angle-spoke" d="M0 0 H59" stroke="#ffcb47" stroke-width="2"/>
      <circle data-axis="angle" r="59" fill="none" stroke="transparent" stroke-width="21"/>
      <circle r="4" fill="#ffcb47"/>` : `
      ${axis('x', '#ff5454', 0)}${axis('y', '#54db82', -90)}
      <text x="75" y="4" fill="#ff6969">X</text><text x="-3" y="-74" fill="#63ed93">Y</text>
      <rect data-axis="both" x="-10" y="-10" width="20" height="20" rx="${mode === 'w' ? 10 : 2}"
        fill="#ffc83f" stroke="#332708" stroke-width="1.5"/>`;
    widget.innerHTML = handles + '<text id="transform-value" text-anchor="middle" y="84" fill="white"></text>';
    update();
  }
  for (const button of buttons) {
    button.onclick = () => choose(mode === button.dataset.mode ? '' : button.dataset.mode);
  }
  const initial = {offsetX:0, offsetY:0, rotation:0, scaleX:1, scaleY:1};
  tools.lastElementChild.onclick = () => {
    if (drag) return;
    begin();
    Object.assign(layer(), initial);
    refresh();
    finish();
  };
  document.addEventListener('keydown', event => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.isComposing ||
        document.querySelector('dialog[open]') || event.target.isContentEditable ||
        event.target.matches('textarea, select, input:not([type=range]):not([type=checkbox])')) return;
    if(pointDrag){if(event.key==='Escape')releasePoint(true);return;}
    if (event.key === 'Escape') {
      if (drag) endDrag(true);
      else choose('');
      return;
    }
    const key = event.key.toLowerCase();
    if (['w', 'e', 'r'].includes(key)) {
      event.preventDefault();
      choose(key);
    }
  });
  widget.addEventListener('pointerdown', event => {
    const handle = event.target.closest('[data-axis]');
    if (drag || event.button !== 0 || !handle) return;
    event.preventDefault();
    const box = widget.getBoundingClientRect();
    const target = layer();
    begin();
    drag = {
      id:event.pointerId, axis:handle.dataset.axis, target,
      applied:{...effective()},
      start:Object.fromEntries(Object.keys(initial).map(key => [key, target[key]])),
      x:event.clientX, y:event.clientY, cx:box.left + box.width/2, cy:box.top + box.height/2,
      counts:repetitions(), tall:viewer.imageHeight*viewer.view.zoom, side:viewer.resolution * viewer.view.zoom
    };
    widget.setPointerCapture(drag.id);
  });
  function clamp(key, value) {
    if(locked()&&key.startsWith('offset'))return value-Math.floor(value+.5);
    const [min, max] = EmberModel.bounds[key];
    return Math.max(min, Math.min(max, value));
  }
  widget.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const {axis, target, side, cx, cy} = drag;
    const start=drag.applied;
    const dx = event.clientX - drag.x;
    const dy = drag.y - event.clientY;
    if (mode === 'w') {
      if (axis !== 'y') target.offsetX = clamp('offsetX', start.offsetX + dx * drag.counts[0] / side);
      if (axis !== 'x') target.offsetY = clamp('offsetY', start.offsetY + dy * drag.counts[1] / drag.tall);
    } else if (mode === 'e') {
      const delta = Math.atan2(cy-event.clientY, event.clientX-cx) - Math.atan2(cy-drag.y, drag.x-cx);
      const angle = start.rotation + delta * 180 / Math.PI;
      const snapped = locked()?Math.round(angle/90)*90:event.shiftKey ? Math.round(angle / 15) * 15 : angle;
      target.rotation = (snapped + 540) % 360 - 180;
    } else if (axis === 'both') {
      const [min, max] = EmberModel.bounds.scaleX;
      const factor = Math.max(min / Math.min(start.scaleX, start.scaleY),
        Math.min(max / Math.max(start.scaleX, start.scaleY), 2 ** ((dx + dy) / 100)));
      target.scaleX = clamp('scaleX', start.scaleX * factor);
      target.scaleY = clamp('scaleY', start.scaleY * factor);
    } else if (axis === 'x') target.scaleX = clamp('scaleX', start.scaleX * (1 + dx/61));
    else target.scaleY = clamp('scaleY', start.scaleY * (1 + dy/61));
    update();
    refresh();
  });
  function endDrag(cancel) {
    if (!drag) return;
    const {id, target, start} = drag;
    drag = null;
    if (widget.hasPointerCapture(id)) widget.releasePointerCapture(id);
    if (cancel) Object.assign(target, start);
    refresh();
    finish();
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    widget.addEventListener(type, event => {
      if (event.pointerId === drag?.id) endDrag(type === 'pointercancel');
    });
  }
  choose('');
  placePoints();
  return update;
};
