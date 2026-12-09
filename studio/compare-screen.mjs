import fs from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {decode} from 'fast-png';

const asar=await fs.readFile(process.argv[2]||'C:/Program Files/maxVFX Gen/resources/app.asar');
const header=JSON.parse(asar.toString('utf8',16,16+asar.readUInt32LE(12))),start=8+asar.readUInt32LE(4);
const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p));
const browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']});
const regions={header:['.topbar','header'],library:['.assets','#library'],viewport:['.viewport','#viewport'],timeline:['.timeline','#animation'],inspector:['.inspector','#inspector'],footer:['.statusbar','footer']};
const measure=locator=>locator.evaluate(e=>{const {x,y,width,height}=e.getBoundingClientRect();return [x,y,width,height].map(Math.round);});
function difference(a,b,[x,y,w,h]){
  let sum=0;for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)for(let c=0;c<3;c++)sum+=Math.abs(a.data[(j*a.width+i)*a.channels+c]-b.data[(j*b.width+i)*b.channels+c]);
  return +(sum/(3*w*h)).toFixed(2);
}
try{
  for(const [width,height,home] of [[1280,800,false],[1920,1080,false],[1440,960,false],[1440,960,true]]){
    const context=await browser.newContext({viewport:{width,height},locale:'ko-KR',deviceScaleFactor:1});
    const reference=await context.newPage(),workbench=await context.newPage();
    await reference.addInitScript(startScreen=>localStorage.setItem('mvfx.settings',JSON.stringify({lang:'ko',startScreen})),home);
    await reference.route('**/*',async route=>{
      const url=new URL(route.request().url());if(url.hostname!=='reference.test')return route.abort();
      const path=url.pathname==='/'?'index.html':url.pathname.slice(1);
      let entry=header.files.dist;for(const key of path.split('/'))entry=entry?.files?.[key];
      if(!entry?.size)return route.abort();
      const pos=start+Number(entry.offset);await route.fulfill({contentType:path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'text/html',body:asar.subarray(pos,pos+entry.size)});
    });
    await workbench.addInitScript(value=>localStorage.setItem('ember.ui.home',JSON.stringify(value)),home);
    await Promise.all([reference.goto('http://reference.test/'),workbench.goto(new URL('../Workbench.html',import.meta.url).href)]);
    await Promise.all([reference.locator(home?'.start-screen':'.viewport canvas').waitFor(),workbench.waitForFunction(()=>document.getElementById('tex')?.width>=512)]);
    const actual={};for(const [key,[a,b]] of Object.entries(regions)){
      const expected=await measure(reference.locator(a)),got=await measure(workbench.locator(b));assert.deepEqual(got,expected,width+' '+key);actual[key]=got;
    }
    console.log(width+'x'+height,JSON.stringify(actual));
    if(width===1440){
      const name=home?'home':'editor',local=home?'home':'main',shot=(page,file)=>page.screenshot({path:fileURLToPath(new URL('../.qa/'+file+'.png',import.meta.url))});
      const [ref,own]=await Promise.all([shot(reference,'reference-'+name),shot(workbench,'editor-'+local)]);
      if(home){const expected=await measure(reference.locator('.start-screen')),got=await measure(workbench.locator('dialog'));assert.deepEqual(got,expected);console.log('Start dialog',got);}
      else{const a=decode(ref),b=decode(own);console.log('Mean absolute RGB difference (0-255)',Object.fromEntries(Object.entries(actual).map(([k,box])=>[k,difference(a,b,box)])));}
    }
    await context.close();
  }
}finally{await browser.close();}
