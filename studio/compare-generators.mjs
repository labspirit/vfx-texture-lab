import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {encode} from 'fast-png';
import {saveNative} from './native-save.mjs';
import {makeAsset} from './templates.mjs';
import {modules} from './procedural.mjs';
import assert from 'node:assert/strict';
import {referenceFixture} from './reference-fixture.mjs';
import {importNative} from './native-project.mjs';
import {renderTexture} from './texture.mjs';
const {page,browser}=await referenceFixture(process.argv[2]);
const cases=[
  ['perlin',{}],['perlin',{scaleX:7,scaleY:3,seed:77,octaves:6,persistence:.67,warp:.8,mode:'ridged'}],
  ['perlin',{mode:'value'}],['perlin',{mode:'turb'}],['perlin',{d_repX:2,d_repY:3,d_offX:.12,d_rotSafe:'90'}],
  ['perlin',{d_tileSafe:false,d_scaleX:2,d_scaleY:.75,d_rot:37}],
  ['voronoi',{}],['voronoi',{mode:'cells',metric:'manhattan',seed:19}],['voronoi',{mode:'edge',metric:'cheby',octaves:3}],
  ...['cracks','cells','crystal','blocks','voronoi'].map(type=>['cells',{type,aspectY:1.4,seed:42}]),
  ...['stripesX','stripesY','grid','dots','checker','diagonal','wave','zigzag','hex'].map(mode=>['pattern',{mode}]),
  ...['facet','flat','edge','flatEdge','facetFlat'].map(mode=>['voronoiFacet',{mode}]),
  ...['square','diamond','ridge','round'].map(shape=>['pyramidGrid',{shape,cellHeight:.5,line:.16,invert:true}]),
  ['warpLines',{}],['warpLines',{mode:'gridContour',seed:28}],
  ['material',{type:'wood',d_repX:3,d_repY:2,d_rotSafe:'90',seed:23}],
  ['caustics',{}],['caustics',{},.25],['caustics',{phase:.125},.5],['caustics',{phase:.375,seed:8}],['caustics',{phase:.75,layer2:1}]
];
try{
  const errors=[],samples=[],report=[];
  const tile=data=>Buffer.from(encode({width:96,height:96,channels:4,data:Uint8Array.from(data)})).toString('base64');
  const examples=new Map([['perlin','ridged'],['voronoi','edge'],['cells','crystal'],['caustics',''],['pattern','hex'],['warpLines','gridContour'],['material','wood'],['pyramidGrid','diamond'],['voronoiFacet','facetFlat']]);
  for(const [key,params,time=0] of cases){
    const [asset,pixels]=await page.evaluate(([key,params,time])=>{
      const a=fixture.make('tex.'+key,[]);Object.assign(a.params,params);
      return [a,fixture.render(a,time,96,96)];
    },[key,params,time]);
    const {state}=importNative({format:'maxvfx-project',assets:[asset]}).assets[0];
    const ours=renderTexture(state,96,time);
    const mae=pixels.reduce((sum,v,i)=>sum+Math.abs(v-ours[i]),0)/(96*96*3);
    report.push({key,params,time,mae:+mae.toFixed(5)});
    if(examples.get(key)===(params.type??params.mode??params.shape??'')){
      samples.push([key,tile(pixels),tile(ours)]);examples.delete(key);
    }
    errors.push(mae);console.log(key,JSON.stringify(params),mae.toFixed(4));
  }
  const assets=Object.keys(modules).map(op=>makeAsset(op,op));
  for(const {state} of assets)Object.assign(state.nodes[0].materialParams,{d_repX:3,d_repY:2,d_rotSafe:'90'});
  const doc=saveNative({assets,active:0,snapshots:[]});
  for(const a of doc.assets)delete a.emberWorkspace;
  const parsed=await page.evaluate(doc=>{
    const {project,warnings}=fixture.parse(JSON.stringify(doc));
    return {warnings,values:project.assets.map(a=>[a.generator,a.params.d_repX,a.params.d_repY,a.params.d_rotSafe])};
  },doc);
  assert.deepEqual(parsed.warnings,[]);
  assert.deepEqual(parsed.values,doc.assets.map(a=>[a.generator,3,2,'90']));
  console.log('PASS',report.length,'renders and',parsed.values.length,'native generator records');
  fs.writeFileSync(new URL('../.qa/generators.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
  const sheet=await browser.newPage({viewport:{width:1350,height:1000}});
  const frame=(image,label)=>'<figure><div style="background-image:url(data:image/png;base64,'+image+')"></div><figcaption>'+label+'</figcaption></figure>';
  await sheet.setContent('<style>body{margin:0;font:13px system-ui;color:#eee}main{width:max-content;background:#212326;padding:18px}h2{font-size:17px;margin:0 0 16px}section{display:grid;grid-template-columns:repeat(3,392px);gap:16px}figure{margin:6px 8px 0 0;display:inline-block;text-align:center;color:#bbc0ca}figure:last-child{margin-right:0}div{width:192px;height:192px;margin-bottom:4px}</style><main><h2>2 × 2 · 96 px</h2><section>'+samples.map(([k,a,b])=>'<article>'+k+'<br>'+frame(a,'maxVFX Gen 0.77.3')+frame(b,'Ember Workbench')+'</article>').join('')+'</section></main>');
  await sheet.locator('main').screenshot({path:fileURLToPath(new URL('../.qa/generator-tiles.png',import.meta.url))});
  assert.ok(errors.every(v=>v<1),'generator error exceeds 1/255');
}finally{await browser.close();}
