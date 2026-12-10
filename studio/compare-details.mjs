import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {referenceFixture} from './reference-fixture.mjs';
const {browser,context,page:reference}=await referenceFixture(process.argv[2]);
const rect=locator=>locator.evaluate(e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height];});
const pairs=[['⚙','prefs'],['⌨','keys'],['📖','guide'],['엔진 연동','engine'],['전체 내보내기','batch'],['▦ 합치기','atlasPack'],['✂ 분할','atlasSplit'],['프리셋','presets'],['기록','history'],['🎨 팔레트','palette'],['🎲 변형','variation']];
try{
  const own=await context.newPage();await own.goto(new URL('../Workbench.html',import.meta.url).href);await own.click('#dismiss');
  for(const [width,height] of [[1280,800],[1440,960],[1920,1080]]){
    await Promise.all([reference,own].map(p=>p.setViewportSize({width,height})));
    for(const [title,id] of pairs){
      const trigger=['palette','variation'].includes(id)?reference.getByRole('button',{name:title,exact:true}):id==='atlasPack'||id==='atlasSplit'?reference.locator('.topbar button[title^="스프라이트 '+(id==='atlasPack'?'합치기':'분할')+'"]'):reference.locator('.topbar').getByRole('button',{name:title,exact:true});
      await trigger.click();await own.click('#'+id);
      const ref=reference.locator('.modal'),dlg=own.locator('#panelDialog');
      const dimensions=await Promise.all([rect(ref),rect(dlg)]);
      const error=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
      const nativeHead=await rect(ref.locator('.modal-head')),ownHead=await rect(dlg.locator('.modalHeader'));
      console.log(width,id,dimensions.map(a=>a.map(Math.round).join(',')).join(' / '));
      if(process.env.REPORT_BOUNDS!=='1'){assert.ok(error(...dimensions)<1.1,title+' window');assert.ok(error(nativeHead,ownHead)<1.1,title+' header');}
      if(id==='atlasPack'||id==='atlasSplit'||id==='guide'||id==='history'){
        const regions=id==='guide'?[['.ref-side','#modalBody>section:first-child']]:id==='history'?[['.history-cols>div:first-child','#modalBody>section:first-child']]:[['.st-cols','.sheetCols'],['.st-main','.sheetStage']];
        for(const [a,b] of regions){const native=ref.locator(a);if(await native.count()){
          const [x,y]=await Promise.all([rect(native.first()),rect(dlg.locator(b))]);
          if(process.env.REPORT_BOUNDS!=='1')assert.ok(error(x,y)<=2,title+' '+b+' '+JSON.stringify([x,y]));}}
      }
      if(width===1440&&id==='atlasPack')await own.screenshot({path:fileURLToPath(new URL('../.qa/sheet-dialog.png',import.meta.url))});
      await reference.keyboard.press('Escape');await own.click('#dismiss');
    }
  }
}finally{await browser.close();}
