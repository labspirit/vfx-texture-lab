import {defaults} from './state.mjs';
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
  await page.waitForSelector('dialog.home[open]');
  assert.equal(await page.locator('.startCards button').count(),10);
  await page.click('#dismiss');
  for(const [id,w,h] of [['#viewport',870,715],['#animation',870,175],['#library',240,890],['#inspector',330,890]]){
    const box=await page.locator(id).boundingBox();assert.deepEqual([box.width,box.height],[w,h],id);
  }
  assert.equal(await page.locator('.assetEntry').count(),3);
  await page.click('#emptyProject');assert.equal(await page.locator('.assetEntry').count(),0);
  await page.click('#undoEdit');assert.equal(await page.locator('.assetEntry').count(),3);
  const fixture={type:'ember-workspace',version:1,active:0,assets:[{name:'연구 1',graphView:true,state:defaults()}]};
  await page.setInputFiles('#projectFile',{name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
  await page.waitForFunction(()=>document.querySelector('#assetName').value==='연구 1');
  await page.locator('#library details summary').click();await page.click('#editTracks');
  await page.waitForFunction(()=>document.querySelector('#tex').width>=512);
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
  assert.equal(await page.inputValue('#color'),'#77ffc1');
  const library=await page.locator('#library').boundingBox(),stage=await page.locator('.stage').boundingBox(),inspector=await page.locator('#inspector').boundingBox();
  assert.equal(library.width,240);assert.equal(inspector.width,330);assert.ok(library.x<stage.x&&stage.x<inspector.x);
  await page.locator('#nodes .node select').first().selectOption('solid');
  await page.selectOption('#size','512');await page.selectOption('#outputHeight','256');await page.selectOption('#quality','high');
  await page.waitForFunction(()=>document.querySelector('#tex').width===2048&&document.querySelector('#tex').height===1024,{},{timeout:30000});
  const rgba=await page.locator('#tex').evaluate(c=>Array.from(c.getContext('2d').getImageData(300,300,1,1).data));assert.notEqual(rgba[0],rgba[1]);
  await page.selectOption('#quality','fast');await page.waitForFunction(()=>document.querySelector('#tex').width===1024&&document.querySelector('#tex').height===512);
  await page.selectOption('#quality','auto');await page.selectOption('#outputHeight','0');
  await page.selectOption('#nodeKind','threshold');await page.click('#insertNode');
  if(!await page.locator('#trackTarget').isVisible())await page.click('#editTracks');await page.selectOption('#trackTarget','1/value');await page.fill('#keyValue','.4');await page.getByRole('button',{name:'키 기록',exact:true}).click();
  const [nativeSave]=await Promise.all([page.waitForEvent('download'),page.click('#saveNative')]);
  const nativeDoc=JSON.parse(await fs.readFile(await nativeSave.path(),'utf8'));assert.equal(nativeDoc.format,'maxvfx-project');
  const currentNative=nativeDoc.assets.at(-1);assert.ok(currentNative.graph.nodes.some(n=>n.op==='threshold'));assert.ok(currentNative.anim.tracks.some(t=>t.key==='level'));
  await page.setInputFiles('#projectFile',{name:'roundtrip.mvfx',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(nativeDoc))});await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('부분 변환'));
  await page.selectOption('#recipe','Flux');

  await page.locator('#exportPanel details summary').click();await page.selectOption('#size','64');await page.fill('#frames','4');await page.locator('#frames').press('Tab');
  const high=decode(await save('png16'));assert.equal(high.depth,16);assert.ok(high.data.some(v=>v%257!==0));
  await page.locator('details').filter({has:page.locator('#image-dds')}).locator('summary').click();
  await page.selectOption('#image-dds','bc7');await page.check('#image-mips');const dds=await save('dds');assert.equal(dds.readUInt32LE(128),98);assert.equal(dds.readUInt32LE(28),7);
  const ddsCodecs=[];
  for(const format of ['bc1','bc3','bc7']){
    await page.selectOption('#image-dds',format);const encoded=await save('dds');
    const result=await page.evaluate(({format,bytes})=>{
      const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
      const gl=canvas.getContext('webgl2'),ext=gl.getExtension(format==='bc7'?'EXT_texture_compression_bptc':'WEBGL_compressed_texture_s3tc');
      if(!ext)return false;
      const type=format==='bc7'?ext.COMPRESSED_RGBA_BPTC_UNORM_EXT:format==='bc3'?ext.COMPRESSED_RGBA_S3TC_DXT5_EXT:ext.COMPRESSED_RGB_S3TC_DXT1_EXT;
      const program=gl.createProgram();
      for(const [kind,source] of [[gl.VERTEX_SHADER,'#version 300 es\nvoid main(){vec2 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}'],[gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;uniform sampler2D tex;out vec4 outColor;void main(){outColor=texelFetch(tex,ivec2(gl_FragCoord.xy),0);}']]){
        const shader=gl.createShader(kind);gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);
      }
      gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.compressedTexImage2D(gl.TEXTURE_2D,0,type,64,64,0,new Uint8Array(bytes));
      gl.drawArrays(gl.TRIANGLES,0,3);const out=new Uint8Array(64*64*4);gl.readPixels(0,0,64,64,gl.RGBA,gl.UNSIGNED_BYTE,out);
      if(gl.getError()!==0||!out.some((v,i)=>i%4===0&&v>32))throw Error(format+' GPU decode');
      gl.getExtension('WEBGL_lose_context')?.loseContext();return true;
    },{format,bytes:Array.from(encoded.subarray(format==='bc7'?148:128,(format==='bc7'?148:128)+encoded.readUInt32LE(20)))});
    if(result)ddsCodecs.push(format);
  }
  console.log('DDS GPU readback:',ddsCodecs.join(', ')||'extensions unavailable');
  await page.click('#paintFlow');const rect=await page.locator('#tex').boundingBox();
  await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);await page.mouse.down();await page.mouse.move(rect.x+rect.width/2+40,rect.y+rect.height/2+20,{steps:8});await page.mouse.up();
  const field=decode(await save('flow'));assert.equal(field.width,64);await page.click('#paintFlow');
  const tga=Buffer.alloc(26);tga[2]=2;tga.writeUInt16LE(2,12);tga.writeUInt16LE(1,14);tga[16]=32;tga[17]=40;tga.set([0,0,255,255,255,0,0,255],18);
  await page.setInputFiles('#sourceImage',{name:'strip.tga',mimeType:'application/octet-stream',buffer:tga});
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('strip.tga'));const repacked=decode(await save('sourcePng'));assert.deepEqual(Array.from(repacked.data),[255,0,0,255,0,0,255,255]);
  await page.click('#views');await page.click('[data-mode=volume]');const lightPack=unzipSync(await save('six'));assert.ok(lightPack['negative.png']&&lightPack['positive.png']);
  const vectors=unzipSync(await save('motion'));assert.ok(vectors['velocity.png']);
  await page.locator('#volumePanel').getByText('볼륨 베이크',{exact:true}).click();await page.selectOption('#volume-type','liquid');const liquid=decode(await save('png'));assert.ok(liquid.data.some((v,i)=>i%4===3&&v>0));
  await page.click('#addSource');assert.equal(await page.locator('#sources details').count(),1);
  await page.click('#views');await page.click('[data-mode=mesh]');await page.selectOption('#form','spline');
  await page.locator('#points select').first().selectOption('k');await page.selectOption('#plane','XZ');await page.check('#splineClosed');await page.uncheck('#splineClosed');
  await page.click('#startNetwork');await page.selectOption('#nodeKind','m.xform');await page.click('#insertNode');
  await page.selectOption('#form','sphere');const levels=unzipSync(await save('lod'));
  assert.equal(Object.keys(levels).length,3);assert.ok(levels['LOD0.glb'].length>levels['LOD2.glb'].length);
  await page.locator('details').filter({has:page.locator('#combineMesh')}).locator('summary').click();await page.click('#combineMesh');await page.waitForFunction(()=>document.querySelector('#form').value==='import');
  await page.click('#fitMesh');await page.waitForFunction(()=>document.querySelector('#form').value==='import');await save('obj');
  await page.click('#views');await page.click('[data-mode=texture]');const directNormal=decode(await save('normal'));assert.ok(directNormal.data.some((v,i)=>i%4===2&&v>190));
  const native=Buffer.from(JSON.stringify({format:'maxvfx-project',version:7,assets:[{name:'흐름',generator:'tex.smokeWarp',params:{scale:7,seed:65}},{name:'토러스',generator:'mesh.torus'}]}));
  await page.setInputFiles('#projectFile',{name:'example.mvfx',mimeType:'application/json',buffer:native});
  await page.waitForFunction(()=>document.querySelector('#assetName').value==='흐름');assert.equal(await page.inputValue('#seed'),'65');
  await page.click('#history');await page.click('#saveSnap');await page.click('#dismiss');await page.fill('#assetName','다른 이름');await page.locator('#assetName').press('Tab');await page.click('#history');await page.click('#restoreSnap');await page.click('#dismiss');assert.equal(await page.inputValue('#assetName'),'흐름');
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
  await page.click('#batch');const [batch]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'선택 내보내기'}).click()]);
  const batchFiles=unzipSync(await fs.readFile(await batch.path()));assert.equal(Object.keys(batchFiles).filter(path=>path.endsWith('.glb')).length,2);
  assert.ok(unzipSync(await save('unity'))['Editor/EmberSheetImporter.cs']);
  assert.ok(unzipSync(await save('unreal'))['import_sheet.py']);
  const [proj]=await Promise.all([page.waitForEvent('download'),page.click('#saveProject')]);const project=await fs.readFile(await proj.path());
  await page.setInputFiles('#projectFile',{name:'study.json',mimeType:'application/json',buffer:project});
  await page.click('#views');await page.click('[data-mode=mesh]');await page.selectOption('#form','loft');await page.click('#addMod');await save('obj');
  await page.selectOption('#form','box');await page.click('#views');await page.click('[data-mode=fracture]');await page.click('#fracture');
  assert.match(await page.textContent('#stats'),/8 조각/);
  await page.click('#play');await page.locator('#frameTicks button').nth(1).click();
  await page.screenshot({path:new URL('../.qa/workbench-fracture.png',import.meta.url).pathname.replace(/^\/(.:)/,'$1').split('/').map(decodeURIComponent).join('/')});
  const glb=await save('glb');assert.equal(glb.readUInt32LE(),0x46546c67);
  const desc=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)));assert.ok(desc.animations.length);
  await save('fbx');const vat=unzipSync(await save('vat'));assert.ok(vat['mesh.glb']&&vat['offsets.exr']&&vat['normals.exr']&&vat['EmberVAT.hlsl']&&vat['layout.json']);
  await page.setInputFiles('#meshFile',{name:'example.glb',mimeType:'model/gltf-binary',buffer:glb});await page.waitForFunction(()=>document.querySelector('#form').value==='import');
  await page.click('#views');await page.click('[data-mode=surface]');await page.selectOption('#material','flow');await save('png');
  await page.click('#views');await page.click('[data-mode=particle]');await save('png');await save('sheet');await save('settings');
  await page.click('a[href="Ember.html"]');await page.waitForSelector('#material');
  assert.deepEqual(errors,[]);console.log('PASS offline editor: UI layout, preview resolution, material colours, PNG16, compressed DDS, painted flow, liquid, directional lights, motion vectors, alpha mesh, normals, LOD, snapshots, native import, FBX/GLB/VAT, sheets and project roundtrip');
}finally{await browser.close();}

