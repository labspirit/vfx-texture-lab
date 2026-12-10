import fs from 'node:fs';
import {referenceFixture} from './reference-fixture.mjs';
import {renderTexture} from './texture.mjs';
import {importNative} from './native-project.mjs';
import {createVolume,projectVolume} from './volume.mjs';
import {encode} from 'fast-png';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const size=48,frames=24, cases=[];
for(const seed of [1,17])for(const type of ['wood','marble','rust','stone','sand','leather','bark','mud','hammered','brushed','terrazzo'])
  cases.push({id:'tex.material',name:type+'-'+seed,p:{type,seed,...(seed===17?{scale:3,detail:3,amount:.8,sharp:.7}:{})}});
cases.push({id:'tex.material',name:'wood-color',p:{type:'wood',seed:4,out_color:'custom',out_grad:'0:#27140b,0.48:#89552b,1:#f2cf86'}});
cases.push({id:'tex.material',name:'marble-keyed',p:{type:'marble',seed:23}});
for(const seed of [1,17]){
  for(const style of ['fire','smoke'])cases.push({id:'tex.fluid',name:style+'-'+seed,p:{style,grid:'96',rate:'30',duration:1,warmup:.25,loop:false,seed,...(seed===17?{ex:.12,windX:.3}:{})}});
  cases.push({id:'tex.liquid',name:'liquid-'+seed,p:{quality:'40',seed,...(seed===17?{mode:'impact',gravity:3}:{})}});
}
for(const mode of ['drop','slash'])cases.push({id:'tex.liquid',name:'liquid-'+mode,p:{quality:'40',mode,seed:7}});
for(const [surface,normalFormat,profile,output] of [['raised','opengl','soft','composite'],['engraved','directx','double','whiteAdd'],['raised','directx','streaks','light'],['engraved','opengl','sharp','composite'],['raised','directx','sharp','composite']])
  cases.push({id:'shine',name:[surface,normalFormat,profile].join('-'),p:{surface,normalFormat,profile,output,fit:'frame',angle:35,width:.24,relief:.72,follow:.25,cavity:.3,halo:.4,sparkle:profile==='sharp'?.35:0,shade:.75,flash:.12}});

const subset=process.env.FRAME_CASE;
const {browser,page}=await referenceFixture(process.argv[2]),rows=[],plates=[];
const selected=cases.filter(test=>!subset||test.name.includes(subset));
function centroid(img){
  let a=0,x=0,y=0;for(let i=0;i<img.length;i+=4){const w=img[i+3];a+=w;x+=(i/4%size+.5)*w;y+=(Math.floor(i/4/size)+.5)*w;}
  return a?[x/a,y/a,a/(size*size*255)]:[null,null,0];
}
try{
  assert.ok(selected.length,'No matching frame series');
  for(const {id,name,p} of selected){
    const asset=await page.evaluate(({id,p,name})=>{
      if(id!=='shine'){const a=fixture.make(id,[]);Object.assign(a.params,p);if(name==='marble-keyed')a.anim={tracks:[{id:'strength',target:'base',key:'amount',keys:[{t:0,v:.05,ease:'linear'},{t:1,v:.95,ease:'linear'}]}]};return a;}
      const a=fixture.make('tex.material',[]),nodes=[],links=[];
      for(const [port,type,low,high] of [['in','wood','#193050','#dfc295'],['after','marble','#401020','#d3a5a5'],['mask','stone','#000000','#ffffff'],['normal','brushed','#327dfa','#d2c2e8']]){
        const source={id:port,op:'gen',gen:'tex.material',params:{...a.params,type,out_colorA:low,out_colorB:high,...(p.profile==='sharp'&&port==='mask'?{out_alpha:'mask'}:{})}};
        nodes.push(source);links.push({from:port,to:'shine',input:port});
      }
      if(p.profile==='sharp'&&p.normalFormat==='directx'){
        nodes.push({id:'relief',op:'normal',params:{ch:'l',strength:10,radius:2.5,format:'directx'}});
        links.find(link=>link.input==='normal').from='relief';links.push({from:'in',to:'relief',input:'in'});
      }
      a.generator='graph.texture';a.graph={nodes:[...nodes,{id:'shine',op:'shine',params:p},{id:'out',op:'output',params:{}}],links:[...links,{from:'shine',to:'out',input:'in'}]};return a;
    },{id,p,name});
    const imported=importNative({format:'maxvfx-project',assets:[asset]}).assets[0],s=imported.state,cfg=s.advanced.volume;
    const sim=imported.view==='volume'?createVolume(cfg,s.seed):null;
    let oldRef,oldOurs,firstFrame;
    for(let frame=0;frame<frames;frame++){
      const t=frame/frames;
      const ref=await page.evaluate(({asset,t,size})=>fixture.render(asset,t,size,size),{asset,t,size});
      const ours=sim?projectVolume(sim.at(t),cfg.angle,s.color,false,cfg.light,size,cfg.shading).out:renderTexture(s,size,t);
      if(!frame)firstFrame=ours.slice();
      if(frame%4===0&&(name==='marble-keyed'||id==='shine'||id==='tex.liquid'||id==='tex.fluid'&&p.seed===1)){
        const png=data=>Buffer.from(encode({width:size,height:size,channels:4,data:Uint8Array.from(data)})).toString('base64');
        plates.push({name,frame,source:png(ref),workbench:png(ours)});
      }
      let rgb=0,alpha=0,motion=0;
      for(let i=0;i<ours.length;i+=4){
        const a=ref[i+3]/255,b=ours[i+3]/255;alpha+=255*Math.abs(a-b);
        for(let c=0;c<3;c++)rgb+=Math.abs(ref[i+c]*a-ours[i+c]*b)/3;
        if(oldRef)motion+=Math.abs((ref[i+3]-oldRef[i+3])-(ours[i+3]-oldOurs[i+3]));
      }
      const [rx,ry,ra]=centroid(ref),[x,y,a]=centroid(ours),round=n=>n===null?'':Number(n.toFixed(4));
      rows.push([id,name,frame,...[rgb/size**2,alpha/size**2,motion/size**2,rx,ry,x,y,ra,a].map(round)]);
      oldRef=ref;oldOurs=ours;
    }
    const series=rows.slice(-frames),mean=k=>series.reduce((n,r)=>n+r[k],0)/frames;
    if(subset)console.table(series.filter(r=>r[2]%4===0).map(r=>({frame:r[2],rgb:r[3],motion:r[5],refY:r[7],ourY:r[9],refArea:r[10],ourArea:r[11]})));
    console.log(name,mean(3).toFixed(3),mean(4).toFixed(3),mean(5).toFixed(3));
    const limits=id==='tex.material'?[.2,.1,.1]:id==='shine'?[1.5,1.5,1.5]:id==='tex.fluid'?[4,3,2]:[7,5,4.5];
    for(const [k,limit] of limits.entries()){
      assert.ok(mean(k+3)<limit,name+' exceeded frame-series error limit '+limit);
      for(const row of series)assert.ok(row[k+3]<2*limit,name+' frame '+row[2]+' exceeded individual frame error limit');
    }
    if(sim){
      const again=projectVolume(sim.at(0),cfg.angle,s.color,false,cfg.light,size,cfg.shading).out;
      assert.deepEqual(again,firstFrame,name+' changed after seeking backwards');
    }
  }
  if(!subset)fs.writeFileSync(new URL('../.qa/frame-comparison.csv',import.meta.url),['kind,case,frame,rgb_mae,alpha_mae,alpha_motion_mae,reference_x,reference_y,workbench_x,workbench_y,reference_coverage,workbench_coverage',...rows.map(r=>r.join(','))].join('\n')+'\n');
  if(!subset){
    const sheet=await browser.newPage({viewport:{width:920,height:1000}});
    const table=[...new Set(plates.map(r=>r.name))].map(name=>{
      const frames=plates.filter(r=>r.name===name);
      return ['source','workbench'].map((key,i)=>'<tr><th>'+(i?'':name)+'</th><th>'+(i?'Workbench':'maxVFX Gen')+'</th>'+frames.map(r=>'<td><img src="data:image/png;base64,'+r[key]+'"></td>').join('')+'</tr>').join('');
    }).join('');
    await sheet.setContent('<style>*{box-sizing:border-box}body{margin:0;background:#212326;color:#eee;font:13px system-ui}main{padding:16px;width:max-content}table{border-spacing:3px}th{text-align:left;font-weight:500;padding:0 8px}td{background:repeating-conic-gradient(#383a3f 0 25%,#303237 0 50%) 0 0/14px 14px}img{display:block;width:72px;image-rendering:pixelated}h2{font-size:16px}tr:nth-child(even) td{border-bottom:3px solid #505257}</style><main><h2>유체와 복합 광택 · 24fps</h2><table><thead><tr><th>설정</th><th>렌더러</th>'+[0,4,8,12,16,20].map(i=>'<th>'+i+'프레임</th>').join('')+'</tr></thead><tbody>'+table+'</tbody></table></main>');
    await sheet.locator('main').screenshot({path:fileURLToPath(new URL('../.qa/frame-sequences.png',import.meta.url))});
  }
  assert.equal(rows.length,selected.length*frames);
}finally{await browser.close();}

