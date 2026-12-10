import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import {readRecipe} from './png-recipe.mjs';

const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p));
const browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:1440,height:960},locale:'ko-KR'}),errors=[];
  page.on('pageerror',err=>errors.push(err.message));page.setDefaultTimeout(8000);
  const screenshot=name=>page.screenshot({path:fileURLToPath(new URL('../.qa/'+name+'.png',import.meta.url))});
  const button=(scope,name)=>scope.getByRole('button',{name,exact:true});
  const dialog=page.getByRole('dialog'),rows=page.locator('.stackLayer'),fields=page.locator('#networkFields');
  async function download(action){const [d]=await Promise.all([page.waitForEvent('download'),action()]);return readFile(await d.path());}
  async function commitField(input,value){await input.fill(value);await input.press('Tab');}
  await page.goto(new URL('../Workbench.html',import.meta.url).href);await page.click('#dismiss');
  async function addLayer(op){
    await button(page.locator('#layerBox'),'+ 레이어').click();await dialog.locator('select').first().selectOption(op);await button(dialog,'추가').click();
  }
  await addLayer('ring');await addLayer('noise');
  await commitField(rows.first().getByLabel('레이어 이름'),'Test Ring');
  await rows.first().getByLabel('레이어 표시').uncheck();await rows.first().getByLabel('레이어 합성').selectOption('alphaMask');
  await button(rows.first(),'↓').click();await button(rows.last(),'복제').click();await button(rows.first(),'삭제').click();
  assert.equal(await rows.count(),2);await screenshot('authoring-layers');
  const layered=JSON.parse(await download(()=>page.click('#saveNative')));
  assert.equal(layered.assets[0].layers[0].name,'Test Ring');assert.equal(layered.assets[0].layers[0].enabled,false);assert.equal(layered.assets[0].layers[0].blend,18);
  const addMenu=page.locator('#assetGroups .assetHead').last();
  await button(addMenu,'+ 추가').click();await button(dialog,'새 메시 노드 그래프').click();
  await page.selectOption('#nodeKind','m.star');await page.click('#insertNode');
  await page.selectOption('#nodeKind','m.extrude');await page.click('#insertNode');
  await commitField(fields.locator('[data-field=amount]'),'.77');
  const source=fields.locator('[data-port=in]');assert.match(await source.locator('option:checked').textContent(),/별/);
  const star=page.locator('#nodeGraph g').filter({has:page.getByText('m.star',{exact:true})});
  await star.locator('rect').first().click();await button(fields,'편집 가능한 라인으로 변환').click();
  await fields.getByLabel('정점 종류').selectOption('k');await commitField(fields.getByLabel('나가는 핸들 X'),'.12');
  await button(fields,'정점 추가').click();await screenshot('authoring-mesh');
  const edited=JSON.parse(await download(()=>page.click('#saveNative')));
  const mesh=edited.assets.find(a=>a.name==='Mesh Graph');assert.equal(mesh.generator,'graph.mesh');
  const line=mesh.graph.nodes.find(n=>n.op==='m.line');assert.equal(JSON.parse(line.params.spline)[0][1][0][7],.12);
  assert.ok(mesh.graph.nodes.some(n=>n.op==='m.extrude'&&n.params.amount===.77));
  const gallery=async()=>{await button(addMenu,'+ 추가').click();await button(dialog,'📁 갤러리').click();};
  await gallery();const png=await download(()=>button(dialog,'현재 에셋을 PNG 레시피로 저장').click());
  assert.equal((await readRecipe(png)).assets.at(-1).generator,'graph.mesh');
  const count=await page.locator('.assetEntry').count();
  await dialog.getByLabel('PNG 레시피 파일').setInputFiles({name:'Mesh Graph.png',mimeType:'image/png',buffer:png});
  await page.waitForFunction(n=>document.querySelectorAll('.assetEntry').length===n+1,count);
  assert.equal(await page.locator('#nodeGraph g').filter({has:page.getByText('m.line',{exact:true})}).count(),1);
  edited.assets.forEach(a=>delete a.emberWorkspace);
  await page.setInputFiles('#projectFile',{name:'Native authoring.mvfx',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(edited))});
  await page.waitForFunction(n=>document.querySelectorAll('.assetEntry').length===n,count);
  await page.locator('.assetEntry').filter({hasText:'Mesh Graph'}).click();
  assert.equal(await page.locator('#nodeGraph g').filter({has:page.getByText('m.line',{exact:true})}).count(),1);
  await page.locator('.assetEntry').first().click();await page.click('#toggleDock');
  await page.selectOption('#nodeKind','normal');await page.click('#insertNode');
  await page.locator('#nodes').getByLabel('노멀 형식').selectOption('directx');
  await page.locator('#nodes').getByLabel('입력 채널').selectOption('a');
  await page.selectOption('#nodeKind','channels');await page.click('#insertNode');
  const inputs=page.locator('#nodes [data-texture-port]');
  assert.equal(await inputs.count(),4);await page.locator('#nodes [data-texture-port=g]').selectOption('0');
  await page.locator('#nodes [data-texture-port=a]').selectOption('0');
  const mapped=JSON.parse(await download(()=>page.click('#saveNative')));
  const normal=mapped.assets.flatMap(a=>a.graph?.nodes||[]).find(n=>n.op==='normal');
  const mapGraph=mapped.assets.find(a=>a.graph?.nodes.some(n=>n.id===normal.id)).graph;
  const packed=mapGraph.nodes.find(n=>n.op==='channels');
  assert.deepEqual(mapGraph.links.filter(l=>l.to===packed.id).map(l=>l.input).sort(),['a','g','r']);
  assert.equal(normal.params.format,'directx');assert.equal(normal.params.ch,'a');
  assert.deepEqual(errors,[]);console.log('PASS native layer controls, typed spline extrusion, Bezier edit, PNG gallery save/reopen, native-only graph reopen and normal map controls');
}finally{await browser.close();}
