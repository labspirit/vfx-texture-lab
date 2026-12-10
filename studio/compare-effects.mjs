import {fileURLToPath} from 'node:url';
import {encode} from 'fast-png';
import {importNative} from './native-project.mjs';
import assert from 'node:assert/strict';
import {saveNative} from './native-save.mjs';
import {shineImage,effectSettings} from './animated-effects.mjs';
import {fixtureGraph} from './effect-fixture.mjs';
import {renderTexture} from './texture.mjs';
import {createVolume,projectVolume} from './volume.mjs';
import {referenceFixture} from './reference-fixture.mjs';

const {page,browser}=await referenceFixture(process.argv[2]);
const size=64,material=['wood','marble','rust','stone','sand','leather','bark','mud','hammered','brushed','terrazzo'];
const cases=material.map(type=>['tex.material',type,{type,seed:1},0]);
for(const t of [.25,.5]){
  for(const style of ['fire','smoke'])cases.push(['tex.fluid',style,{style,grid:'96',rate:'30',duration:1,warmup:.25,loop:false,seed:1},t]);
  cases.push(['tex.liquid','liquid',{quality:'40',seed:1},t]);
}
const raster=new Uint8Array(size*2*size*cases.length*4),results=[];
try{
  for(const [id,label,params,t] of cases){
    const {asset,ref}=await page.evaluate(({id,params,t,size})=>{const asset=fixture.make(id,[]);Object.assign(asset.params,params);
      return {asset,ref:fixture.render(asset,t,size,size)};},{id,params,t,size});
    const {state:s,view}=importNative({format:'maxvfx-project',assets:[asset]}).assets[0];
    const cfg=s.advanced.volume,ours=view==='volume'?projectVolume(createVolume(cfg,s.seed).at(t),cfg.angle,s.color,false,cfg.light,size,cfg.shading).out:renderTexture(s,size,t);
    let diff=0,alpha=0,coverage=[0,0],means=[0,0];
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=4*(y*size+x);
      for(const [k,img] of [ref,ours].entries()){
        const a=img[i+3]/255;coverage[k]+=a;means[k]+=a*(img[i]+img[i+1]+img[i+2])/3;
        raster.set(img.slice(i,i+4),4*((results.length*size+y)*size*2+k*size+x));
      }
      for(let c=0;c<3;c++)diff+=Math.abs(ref[i+c]*ref[i+3]-ours[i+c]*ours[i+3])/255;
      alpha+=Math.abs(ref[i+3]-ours[i+3]);
    }
    const r=n=>+(n/(size*size)).toFixed(2);
    results.push({label,t,rgb:r(diff/3),alpha:r(alpha),coverage:coverage.map(v=>r(v*100)),brightness:means.map(r)});console.log(JSON.stringify(results.at(-1)));
  }
  const project=importNative(fixtureGraph()),s=project.assets[0].state;
  s.nodes.find(n=>n.op==='scatter').multiSettings.size=.25;s.nodes.find(n=>n.op==='shine').multiSettings.haloRadius=4;
  Object.assign(s.nodes.find(n=>n.op==='time').multiSettings,{mode:'hold',offset:.37});
  const saved=saveNative(project);delete saved.assets[0].emberWorkspace;
  const refCheck=await page.evaluate(doc=>{
    const {project,warnings}=fixture.parse(JSON.stringify(doc)),asset=project.assets[0];
    const at=t=>fixture.render(asset,t,48,48),first=at(.1),second=at(.8);
    return {warnings,ops:asset.graph.nodes.map(n=>n.op),delta:first.reduce((v,x,i)=>v+Math.abs(x-second[i]),0)};
  },saved);
  assert.equal(refCheck.delta,0);assert.deepEqual(refCheck.warnings,[]);assert.ok(['scatter','shine','time'].every(op=>refCheck.ops.includes(op)));console.log('Reference parsed saved effects',refCheck);
  const stamp=await page.evaluate(()=>{
    const a=fixture.make('tex.solid',[]);a.generator='graph.texture';a.graph={nodes:[
      {id:'source',op:'gen',gen:'tex.solid',params:{out_alpha:'opaque'}},{id:'stamp',op:'scatter',params:{layout:'grid',cols:1,rows:1,size:.25}},{id:'out',op:'output',params:{}}],links:[{from:'source',to:'stamp',input:'in'},{from:'stamp',to:'out',input:'in'}]};
    return {asset:a,pixels:fixture.render(a,.5,64,64)};
  });
  const stampState=importNative({format:'maxvfx-project',assets:[stamp.asset]}).assets[0].state;
  const pixels=renderTexture(stampState,64,.5),alpha=(img)=>Array.from(img).filter((_,i)=>i%4===3);
  assert.deepEqual(alpha(stamp.pixels),alpha(pixels));console.log('Native scatter control: identical alpha at all 4096 pixels.');
  for(const p of [{layout:'grid',cols:4,rows:3,stagger:true,jitter:.25,size:.11},{layout:'random',area:.8,spacing:.7,size:.12,seed:41,count:12,rotRand:55,sizeRand:.45},{layout:'radial',face:'along',arc:250,arcStart:-35,size:.18,count:6}]){
    const a=structuredClone(stamp.asset);a.graph.nodes[1].params=p;const ref=await page.evaluate(a=>fixture.render(a,.5,64,64),a);
    const s=importNative({format:'maxvfx-project',assets:[a]}).assets[0].state,own=renderTexture(s,64,.5);
    const difference=alpha(ref).filter((v,i)=>Math.abs(v-own[4*i+3])>1).length;console.log('Native scatter alpha mismatch',p.layout,difference);assert.ok(difference<=2);
  }
  const sweep=await page.evaluate(()=>{
    const a=fixture.make('tex.solid',[]),pixels=fixture.render(a,0,64,64);
    const params={output:'whiteAdd',surface:'flat',angle:0,bend:0,follow:0,gloss:0,tintImage:0,halo:0,sparkle:0,phase:0,ease:'linear',intensity:1,width:.2,profile:'soft',color:'#ffffff'};
    a.generator='graph.texture';a.graph={nodes:[{id:'s',op:'gen',gen:'tex.solid',params:{}},{id:'fx',op:'shine',params},{id:'o',op:'output',params:{}}],
      links:[{from:'s',to:'fx',input:'in'},{from:'fx',to:'o',input:'in'}]};
    return {params,pixels,frames:[.25,.5,.75].map(t=>fixture.render(a,t,64,64))};
  });
  for(const [i,t] of [.25,.5,.75].entries()){
    const result=shineImage({in:Uint8Array.from(sweep.pixels)},64,64,effectSettings('shine',sweep.params),t,255);
    const ridge=img=>{const row=Array.from({length:64},(_,i)=>img[(32*64+i)*4]);return [row.indexOf(Math.max(...row)),row.filter(v=>v>=128).length];};
    const a=ridge(sweep.frames[i]),b=ridge(result);console.log('Shine peak and half-maximum width',t,a,b);assert.ok(a.every((v,j)=>Math.abs(v-b[j])<=1));
  }
  const plate=await browser.newPage({viewport:{width:840,height:1000},deviceScaleFactor:1}),names={wood:'나무',marble:'대리석',rust:'녹',stone:'돌',sand:'모래',leather:'가죽',bark:'나무껍질',mud:'갈라진 흙',hammered:'망치 자국 금속',brushed:'헤어라인 금속',terrazzo:'테라조',fire:'불꽃',smoke:'연기',liquid:'액체'};
  const pairs=results.map(({label,t},i)=>{const data=raster.subarray(i*size*size*8,(i+1)*size*size*8),png=encode({width:size*2,height:size,channels:4,data});
    return '<figure><figcaption>'+names[label]+(t?' · '+t:'')+'</figcaption><img src="data:image/png;base64,'+Buffer.from(png).toString('base64')+'"><div><span>maxVFX Gen</span><span>Workbench</span></div></figure>';});
  await plate.setContent('<style>*{box-sizing:border-box}body{margin:0;font:14px system-ui;color:#eaeaea;background:#1d1e20}main{padding:18px;width:840px}h2{font-size:17px;margin:0 0 12px}section{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:18px}figure{margin:0}figcaption{margin-bottom:5px}img{display:block;width:100%;image-rendering:pixelated;background:repeating-conic-gradient(#37383b 0 25%,#303134 0 50%) 0 0/12px 12px}figure div{display:flex;text-align:center;color:#bbb;font-size:11px}span{flex:1}</style><main><h2>자연 재질 · 64 × 64</h2><section>'+pairs.slice(0,11).join('')+'</section><h2>유체 · 재생 구간 25% / 50%</h2><section>'+pairs.slice(11).join('')+'</section></main>');
  await plate.locator('main').screenshot({path:fileURLToPath(new URL('../.qa/material-fluid-comparison.png',import.meta.url))});
}finally{await browser.close();}
