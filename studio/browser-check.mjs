import {chromium} from 'playwright-core';
import fs from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {unzipSync} from 'three/addons/libs/fflate.module.js';
import assert from 'node:assert/strict';
import {decode} from 'fast-png';
const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x));
const browser=await chromium.launch({executablePath,headless:true,args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:1440,height:960},acceptDownloads:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(12000);
  await page.goto(new URL('../Workbench.html',import.meta.url).href);
  await page.waitForFunction(()=>document.querySelector('#tex').width===160);
  await page.screenshot({path:new URL('../.qa/workbench-texture.png',import.meta.url).pathname.replace(/^\/(.:)/,'$1').split('/').map(decodeURIComponent).join('/')});
  await page.click('#cloneAsset');assert.equal(await page.locator('#assetList option').count(),2);
  await page.click('#undoEdit');assert.equal(await page.locator('#assetList option').count(),1);
  await page.click('#redoEdit');assert.equal(await page.locator('#assetList option').count(),2);
  async function save(format){
    await page.selectOption('#format',format);
    const [d]=await Promise.all([page.waitForEvent('download',{timeout:18000}),page.click('#saveAsset')]);
    const bytes=await fs.readFile(await d.path());assert.ok(bytes.length>64,d.suggestedFilename());
    return bytes;
  }
  await page.selectOption('#recipe','Nebula');await page.click('#dissolve');await page.selectOption('#size','128');
  await page.selectOption('#outputHeight','256');await page.selectOption('#padding','2');await page.selectOption('#aa','2');
  const mapZip=unzipSync(await save('pbr'));assert.deepEqual(Object.keys(mapZip).sort(),['ao.png','base.png','metallic.png','normal.png','roughness.png']);
  const normal=decode(mapZip['normal.png']);assert.equal(normal.width,128);assert.equal(normal.height,256);
  await page.selectOption('#sdf','8');
  await page.fill('#frames','4');await page.locator('#frames').press('Tab');
  for(const fmt of ['png','tga','dds','exr'])await save(fmt);
  const sheet=unzipSync(await save('sheet'));assert.equal(JSON.parse(new TextDecoder().decode(sheet['sheet.json'])).frames,4);
  const [split]=await Promise.all([page.waitForEvent('download'),page.setInputFiles('#splitFile',{name:'sheet.png',mimeType:'image/png',buffer:Buffer.from(sheet['sheet.png'])})]);
  const frames=unzipSync(await fs.readFile(await split.path()));assert.equal(Object.keys(frames).length,4);
  const pngFiles=Object.entries(frames).map(([name,bytes])=>({name,mimeType:'image/png',buffer:Buffer.from(bytes)}));
  const [atlas]=await Promise.all([page.waitForEvent('download'),page.setInputFiles('#packFiles',pngFiles)]);
  assert.ok(unzipSync(await fs.readFile(await atlas.path()))['atlas.json']);
  const [batch]=await Promise.all([page.waitForEvent('download'),page.click('#batch')]);
  const batchFiles=unzipSync(await fs.readFile(await batch.path()));assert.equal(Object.keys(batchFiles).filter(path=>path.endsWith('.glb')).length,2);
  assert.ok(unzipSync(await save('unity'))['Editor/EmberSheetImporter.cs']);
  assert.ok(unzipSync(await save('unreal'))['import_sheet.py']);
  const [proj]=await Promise.all([page.waitForEvent('download'),page.click('#saveProject')]);const project=await fs.readFile(await proj.path());
  await page.setInputFiles('#projectFile',{name:'study.json',mimeType:'application/json',buffer:project});
  await page.click('[data-mode=mesh]');await page.selectOption('#form','loft');await page.click('#addMod');await save('obj');
  await page.selectOption('#form','box');await page.click('[data-mode=fracture]');await page.click('#fracture');
  assert.match(await page.textContent('#stats'),/8 조각/);
  await page.click('#play');await page.locator('#time').fill('0.28');
  await page.screenshot({path:new URL('../.qa/workbench-fracture.png',import.meta.url).pathname.replace(/^\/(.:)/,'$1').split('/').map(decodeURIComponent).join('/')});
  const glb=await save('glb');assert.equal(glb.readUInt32LE(),0x46546c67);
  const desc=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)));assert.ok(desc.animations.length);
  await save('fbx');const vat=unzipSync(await save('vat'));assert.ok(vat['mesh.glb']&&vat['offsets.exr']&&vat['layout.json']);
  await page.setInputFiles('#meshFile',{name:'example.glb',mimeType:'model/gltf-binary',buffer:glb});await page.waitForFunction(()=>document.querySelector('#form').value==='import');
  await page.click('[data-mode=surface]');await page.selectOption('#material','flow');await save('png');
  await page.click('[data-mode=particle]');await save('png');await save('sheet');await save('settings');
  await page.click('a[href="Ember.html"]');await page.waitForSelector('#material');
  assert.deepEqual(errors,[]);console.log('PASS offline UI, geometry modifiers, fracture preview, animated GLB, FBX, VAT, GLB reimport, textures, particle sheet and project roundtrip');
}finally{await browser.close();}

