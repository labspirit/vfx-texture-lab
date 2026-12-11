import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import {templates,templateAssets} from './templates.mjs';
import {readState} from './state.mjs';
import {inspectTexture} from './preview-inspection.mjs';
import {frameMotion} from './frame-motion.mjs';
import {saveNative} from './native-save.mjs';
for(const [id] of templates)for(const asset of templateAssets(id))assert.doesNotThrow(()=>readState(asset.state),id);
const pixels=new Uint8ClampedArray(7*5*4);
for(let i=0;i<pixels.length;i++)pixels[i]=(i*7)%256;
for(const format of ['rgba','bc1','bc3','bc7']){
  const v=inspectTexture(pixels,7,5,1,format);
  assert.deepEqual([v.width,v.height,v.pixels.length],[3,2,24]);assert.ok(v.pixels.some(x=>x>0));
}
const staticMotion=frameMotion(pixels,pixels,7,5);assert.ok(staticMotion.every((v,i)=>i%4===3?v===pixels[i]:v===128));
const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p));
const browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:1440,height:960},locale:'ko-KR'}),errors=[];
  page.on('pageerror',err=>errors.push(err.message));page.setDefaultTimeout(10000);
  const native=saveNative({assets:templateAssets('slash'),name:'검기 테스트',active:0,snapshots:[]});
  await page.addInitScript(json=>{
    const handle={name:'검기 테스트.mvfx',getFile:()=>new File([JSON.stringify(json)],'검기 테스트.mvfx'),createWritable:async()=>({write:async d=>window.savedJSON=JSON.parse(new TextDecoder().decode(d)),close:async()=>{}})};
    window.showOpenFilePicker=async()=>[handle];window.showDirectoryPicker=async()=>{const root=await navigator.storage.getDirectory();return root.getDirectoryHandle('unity-test',{create:true});};
  },native);
  await page.goto(new URL('../Workbench.html',import.meta.url).href);await page.waitForSelector('dialog.home[open]');
  const screenshot=name=>page.screenshot({path:fileURLToPath(new URL('../.qa/'+name+'.png',import.meta.url))});
  await page.locator('.startCards').waitFor();await screenshot('editor-home');
  await page.click('#dismiss');
  for(const [width,height,expected] of [[1280,800,[760,537]],[1920,1080,[1350,868]],[1440,960,[870,715]]]){
    await page.setViewportSize({width,height});const box=await page.locator('#viewport').boundingBox();assert.deepEqual([box.width,box.height],expected);
  }
  await page.waitForFunction(()=>document.querySelector('#tex').width>=800);await screenshot('editor-main');
  await page.click('#wrapView');assert.equal(await page.inputValue('#tiles'),'2');await page.click('#wrapView');await page.click('#tileButtons [data-value="1"]');
  await page.selectOption('#inspectCodec','bc3');await page.selectOption('#inspectMip','2');
  await page.waitForFunction(()=>document.querySelector('#tex').width<=256);await page.selectOption('#inspectCodec','rgba');await page.selectOption('#inspectMip','0');
  await page.locator('#bladeFields input[type=number]').first().fill('.55');await page.locator('#bladeFields input[type=number]').first().press('Tab');
  await page.locator('#bladeFields button').first().click();assert.equal(await page.inputValue('#trackTarget'),'0/blade');
  await page.click('#keepPreset');await page.locator('#modalFoot').getByRole('button',{name:'저장',exact:true}).click();
  await page.click('#presets');await page.getByRole('dialog').getByRole('button',{name:'T_Trail_01',exact:true}).click();assert.equal(await page.locator('.assetEntry').count(),4);
  await page.click('#variation');assert.equal(await page.locator('.variantGrid canvas').count(),12);await page.click('#dismiss');
  await page.click('#palette');await page.locator('.swatches button').last().click();await page.getByRole('button',{name:'에셋에 적용'}).click();assert.equal(await page.inputValue('#color'),'#77ffc1');
  await page.click('#toggleDock');assert.equal(await page.locator('.assetEntry').count(),5);assert.ok(await page.locator('#nodeGraph').isVisible());
  await page.click('#atlasPack');assert.ok(await page.getByRole('dialog').getByLabel('간격 (px)').isVisible());await page.click('#dismiss');
  await page.click('#home');await page.locator('.startCards button').filter({hasText:'빈 프로젝트'}).click();assert.equal(await page.locator('.assetEntry').count(),0);
  await page.locator('.assetHead button').filter({hasText:'+ 추가'}).first().click();
  const menu=page.locator('.generatorMenu'),bounds=await menu.boundingBox();
  assert.equal(bounds.x,8);assert.equal(bounds.width,280);
  await menu.getByRole('button',{name:'▦ 썸네일 브라우저'}).click();
  assert.ok(await menu.locator('canvas').count()>=9);
  await menu.getByRole('searchbox').fill('caustics');await menu.locator('.generatorList button').first().click();
  const controls=page.locator('.moduleControls').first();
  for(const [name,value] of [['scale',7],['layer2',.8],['d_repX',2],['d_repY',3],['d_rotSafe','90']]){
    const input=controls.locator('[data-generator="'+name+'"]');
    if(typeof value==='string')await input.selectOption(value);
    else{await input.fill(String(value));await input.press('Tab');}
    assert.equal(await input.inputValue(),String(value));
  }
  await controls.getByTitle('위상 키 기록').click();assert.equal(await page.inputValue('#trackTarget'),'0/fx/phase');
  await page.click('#tileButtons [data-value="2"]');assert.equal(await page.inputValue('#tiles'),'2');
  assert.equal(await page.locator('.assetEntry').count(),1);
  await page.click('#openProject');await page.waitForFunction(()=>document.querySelector('#projectName').textContent==='검기 테스트');
  await page.click('#saveNative');await page.waitForFunction(()=>window.savedJSON?.format==='maxvfx-project');assert.equal((await page.evaluate(()=>window.savedJSON)).assets.length,3);
  // Use a trustworthy loopback origin for Chromium's origin-private test directory.
  await page.route('http://localhost/Workbench.html',r=>r.fulfill({path:fileURLToPath(new URL('../Workbench.html',import.meta.url)),contentType:'text/html'}));
  await page.goto('http://localhost/Workbench.html');await page.click('#dismiss');
  await page.selectOption('#size','64');await page.selectOption('#outputHeight','64');
  await page.fill('#frameCount','2');await page.locator('#frameCount').press('Tab');
  await page.check('#sequenceFrames');await page.check('#sequenceMotion');
  await page.click('#engine');const unity=page.locator('#modalBody .modalGroup').filter({hasText:'Unity'});await unity.getByRole('button',{name:'폴더 선택…'}).click();
  await page.waitForFunction(()=>document.querySelector('#modalBody').textContent.includes('unity-test')).catch(async e=>{throw Error(e.message+' · '+await page.textContent('#status'));});
  await unity.getByRole('button',{name:'내보내기'}).click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('내보내기 파일을 생성'));
  const files=await page.evaluate(async()=>{
    const root=await navigator.storage.getDirectory(),linked=await root.getDirectoryHandle('unity-test'),base=await linked.getDirectoryHandle('EmberFX');
    const result=[];async function walk(dir){for await(const [key,entry] of dir.entries()){if(entry.kind==='directory')await walk(entry);else result.push(key);}}await walk(base);return result;
  });
  for(const name of ['sheet.png','sheet.json','motion.png','frame-000.png','frame-001.png','EmberSheetImporter.cs'])assert.ok(files.includes(name),name);
  assert.deepEqual(errors,[]);console.log('PASS desktop layout at 1280/1440/1920, templates, editable trail, framing, mip and compression, preset restore, graph copy, empty project, native file handle save, linked engine package with motion and individual frames');
}finally{await browser.close();}
