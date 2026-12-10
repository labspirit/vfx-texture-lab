// Test harness for the locally installed 0.77.3 build. Never bundled with the editor.
import fs from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright-core';

export async function referenceFixture(asarPath,viewport={width:1440,height:960}){
  const asar=await fs.readFile(asarPath||'C:/Program Files/maxVFX Gen/resources/app.asar');
  const header=JSON.parse(asar.toString('utf8',16,16+asar.readUInt32LE(12))),offset=8+asar.readUInt32LE(4);
  const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(v=>v&&existsSync(v));
  const browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']});
  try{
    const context=await browser.newContext({viewport,deviceScaleFactor:1,locale:'ko-KR'}),page=await context.newPage();
    await page.addInitScript(()=>localStorage.setItem('mvfx.settings',JSON.stringify({lang:'ko',startScreen:false})));
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());if(url.hostname!=='reference.test')return route.abort();
      const path=url.pathname.slice(1)||'index.html';let entry=header.files.dist;
      for(const key of path.split('/'))entry=entry?.files?.[key];
      if(!entry?.size)return route.abort();
      const start=offset+Number(entry.offset);let body=asar.subarray(start,start+entry.size);
      if(/^assets\/index-[\w-]+\.js$/.test(path)){
        body=body.toString()+'\n;globalThis.fixture={make:Yo,nodeTypes:Z1,parameters:id=>Mt(tt(id)),ready:()=>!!bo(),render:(asset,time,w,h)=>Array.from(bo().textures.renderJobPixels(ni(asset,()=>null,time),w,h,{exportWidth:w})),parse:pg};';
      }
      await route.fulfill({contentType:path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'text/html',body});
    });
    await page.goto('http://reference.test');await page.waitForFunction(()=>window.fixture?.ready());
    return {browser,context,page};
  }catch(err){await browser.close();throw err;}
}
