import fs from 'node:fs';
import assert from 'node:assert/strict';
import {referenceFixture} from './reference-fixture.mjs';
import {importNative} from './native-project.mjs';
import {renderTexture} from './texture.mjs';
import {createVolume,projectVolume} from './volume.mjs';
import {encode} from 'fast-png';
import {fileURLToPath} from 'node:url';

const size=128, rows=[], pictures=[];
const gas={grid:'96',rate:'30',duration:1,warmup:.25,loop:false,seed:37};
const cases=[
  ['wood','tex.material',{type:'wood',scale:7,seed:29}],
  ['marble','tex.material',{type:'marble',scale:3,seed:73,amount:.86}],
  ['shine','shine',{normalFormat:'directx',surface:'raised',angle:-26,fit:'content',relief:1,halo:.6,sparkle:0,width:.23}],
  ['smoke','tex.fluid',{...gas,style:'smoke'}],
  ['fire','tex.fluid',{...gas,style:'fire'}],
  ['twin','tex.fluid',{...gas,style:'fire',shape:'ring',count:2,spread:.61,pulse:'pulse',pulseRate:3}],
  ['obstacle','tex.fluid',{...gas,style:'smoke',obstacle:'circle',oy:-.31,oRadius:.13}],
  ['sixPos','tex.fluid',{...gas,style:'smoke',output:'sixPos'}],
  ['sixNeg','tex.fluid',{...gas,style:'smoke',output:'sixNeg'}],
  ['burst','tex.liquid',{quality:'40',mode:'burst',seed:22}],
  ['impact','tex.liquid',{quality:'40',mode:'impact',seed:3,look:'blood'}],
  ['slash','tex.liquid',{quality:'40',mode:'slash',seed:10,look:'pool'}],
  ['drop','tex.liquid',{quality:'40',mode:'drop',seed:2,look:'milk'}]
];
const {page,browser}=await referenceFixture(process.argv[2]);
try{
  for(const [label,id,params] of cases){
    const asset=await page.evaluate(({id,params})=>{
      if(id!=='shine'){const a=fixture.make(id,[]);Object.assign(a.params,params);return a;}
      const a=fixture.make('tex.material',[]);a.generator='graph.texture';
      a.graph={nodes:[
        {id:'base',op:'gen',gen:'tex.material',params:{...a.params,type:'marble',seed:13}},
        {id:'mask',op:'gen',gen:'tex.material',params:{...a.params,type:'stone',seed:21,out_alpha:'mask'}},
        {id:'normal',op:'normal',params:{ch:'l',strength:9,radius:2,format:'directx'}},
        {id:'shine',op:'shine',params},{id:'out',op:'output',params:{}}
      ],links:[['base','normal','in'],['base','shine','in'],['mask','shine','mask'],['normal','shine','normal'],['shine','out','in']].map(([from,to,input])=>({from,to,input}))};
      return a;
    },{id,params});
    const {state,view}=importNative({format:'maxvfx-project',assets:[asset]}).assets[0];
    const cfg=state.advanced.volume,sim=view==='volume'&&createVolume(cfg,state.seed);
    const series=[];
    for(const frame of [0,4,8,12,16,20,23]){
      const time=frame/24;
      const ref=await page.evaluate(({asset,time,size})=>fixture.render(asset,time,size,size),{asset,time,size});
      const our=sim?projectVolume(sim.at(time),cfg.angle,state.color,false,cfg.light,size,cfg.shading).out:renderTexture(state,size,time);
      let color=0,alpha=0,raw=0;
      for(let i=0;i<our.length;i+=4){
        for(let c=0;c<3;c++){
          color+=Math.abs(our[i+c]*our[i+3]-ref[i+c]*ref[i+3])/765;
          raw+=Math.abs(our[i+c]-ref[i+c])/3;
        }
        alpha+=Math.abs(our[i+3]-ref[i+3]);
      }
      const metrics=[color,alpha,raw].map(v=>Number((v/size**2).toFixed(4)));
      assert.ok(metrics.every(Number.isFinite));series.push(metrics);
      rows.push([label,frame,...metrics].join(','));
      if(frame===12){
        const image=data=>Buffer.from(encode({width:size,height:size,channels:4,data:Uint8Array.from(data)})).toString('base64');
        pictures.push([label,image(ref),image(our)]);
      }
    }
    const means=[0,1,2].map(k=>series.reduce((v,m)=>v+m[k],0)/series.length);
    const limit={wood:.15,marble:.15,shine:.5,smoke:5,fire:5,twin:8,obstacle:5,sixPos:5,sixNeg:2,burst:2,impact:6,slash:5,drop:8};
    assert.ok(means[0]<limit[label],label+' premultiplied RGB drift: '+means[0]);
    if(label.startsWith('six'))assert.ok(means[2]<5,label+' packed RGB drift');
    console.log(label,...means.map(v=>v.toFixed(3)));
  }
  const sheet=await browser.newPage({viewport:{width:1024,height:1100}});
  await sheet.setContent('<style>body{margin:0;color:#eee;background:#242426;font:13px system-ui}main{padding:18px;width:max-content}section{display:grid;grid-template-columns:repeat(3,256px);gap:12px}figure{margin:0}img{display:block}div{display:flex;background:repeating-conic-gradient(#474748 0 25%,#353535 0 50%) 0 0/16px 16px}span{display:inline-block;width:128px;text-align:center;color:#bbb}h2{margin:0 0 12px;font-size:16px}</style><main><h2>128 × 128 · 12 / 24</h2><section>'+pictures.map(([name,a,b])=>'<figure>'+name+'<div><img src="data:image/png;base64,'+a+'"><img src="data:image/png;base64,'+b+'"></div><span>maxVFX Gen</span><span>Workbench</span></figure>').join('')+'</section></main>');
  await sheet.locator('main').screenshot({path:fileURLToPath(new URL('../.qa/detail-frames.png',import.meta.url))});
  fs.writeFileSync(new URL('../.qa/detail-frames.csv',import.meta.url),['case,frame,rgb_mae,alpha_mae,straight_rgb_mae',...rows].join('\n')+'\n');
}finally{await browser.close();}
