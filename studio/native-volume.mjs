const bounded=(v,lo,hi,d)=>Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):d;
const choice=(v,list,d)=>list.includes(v)?v:d;
export function volumeOptions(p={}){
  return {
    shape:choice(p.shape,['circle','ring','box','line','none','field'],'circle'),eW:bounded(p.eW,.01,4,.5),eH:bounded(p.eH,.01,4,.12),eAngle:bounded(p.eAngle,-360,360,0),
    pulse:choice(p.pulse,['pulse','constant','burst'],'constant'),pulseRate:bounded(p.pulseRate,0,30,2),spread:bounded(p.spread,0,4,.4),
    move:choice(p.move,['linear','none','orbit','wave'],'none'),moveX:bounded(p.moveX,-4,4,.5),moveY:bounded(p.moveY,-4,4,0),
    obstacle:choice(p.obstacle,['box','circle','none'],'none'),ox:bounded(p.ox,-3,3,0),oy:bounded(p.oy,-3,3,.1),
    oRadius:bounded(p.oRadius,0,2,.18),oW:bounded(p.oW,.001,4,.6),oH:bounded(p.oH,.001,4,.08),
    sixAbsorb:bounded(p.sixAbsorb,0,10,1.5),sixLayout:p.sixLayout==='unreal'?'unreal':'unity',sixEmit:p.sixEmit!==false,
    lightElev:bounded(p.lightElev,-1,1,.15),scatter:bounded(p.scatter,0,1,.3),volDepth:bounded(p.volDepth,.01,2,.3),
    shade:bounded(p.shade,0,1,.65),ambient:bounded(p.ambient,0,1,.2),detail:bounded(p.detail,0,1,.6),intensity:bounded(p.intensity,0,10,1.15),
    alphaThresh:bounded(p.alphaThresh,0,1,.02),alphaSoft:bounded(p.alphaSoft,.001,1,.5),alphaPow:bounded(p.alphaPow,.01,10,1),
    black:bounded(p.black,0,1,.02),white:bounded(p.white,0,1,1),gamma:bounded(p.gamma,.01,10,1),flameTemp:bounded(p.flameTemp,0,5,1),
    meshFill:bounded(p.meshFill,0,1,.6),meshDetail:choice(String(p.meshDetail),['1','2','3'],'2'),tint:bounded(p.tint,0,5,1),
    rate:Math.round(bounded(Number(p.rate),15,60,60)),gasGrid:Math.round(bounded(Number(p.gasGrid??p.grid),48,512,256)),
    iters:Math.round(bounded(p.iters,4,64,24)),drag:bounded(p.drag,0,5,.15),cooling:bounded(p.cooling,0,10,1.4),densDecay:bounded(p.densDecay,0,10,.35),
    eVX:bounded(p.eVX,-10,10,0),eVY:bounded(p.eVY,-10,10,.8),heat:bounded(p.heat,0,20,4),weight:bounded(p.weight,0,5,.25),
    eNoise:bounded(p.eNoise,0,1,.5),eNoiseScale:bounded(p.eNoiseScale,1,64,9),vorticity:bounded(p.vorticity,0,10,2.5),
    turbScale:bounded(p.turbScale,.1,30,5),turbSpeed:bounded(p.turbSpeed,0,10,.6),motionBlend:p.motionBlend!==false,
    autoExposure:p.autoExposure!==false,sharpAdvection:p.sharpAdvection??((p.advect??'sharp')==='sharp'),burstLen:bounded(p.burstLen,.01,6,.25),
    style:choice(p.style,['fire','smoke','gradient','energy'],'fire'),reflect:bounded(p.reflect,0,2,.35),refraction:bounded(p.refraction,0,2,.35),foam:bounded(p.foam,0,2,.5),lightAngle:bounded(p.lightAngle,-360,360,0),normalDX:p.normalDX===true,
    phase:bounded(p.phase,0,1,0),loopBlend:bounded(p.loopBlend,0,1,.5),duration:bounded(p.duration,.2,8,2),warmup:bounded(p.warmup,0,6,1),loop:p.loop!==false,
    exposure:bounded(p.exposure,.05,8,1),smokeColor:/^#[0-9a-f]{6}$/i.test(p.smokeColor)?p.smokeColor:'#c9c6c2',
    liquidMode:choice(p.liquidMode??p.mode,['burst','impact','drop','slash'],'burst'),emitTime:bounded(p.emitTime,.03,1,.3),
    speed:bounded(p.speed,0,10,2.6),gravity:bounded(p.gravity,0,20,4),floor:p.floor===true,angle:bounded(p.angle,-360,360,90),
    cone:bounded(p.cone,0,360,180),floorY:bounded(p.floorY,-2,2,-.9),look:choice(p.look,['clear','pool','ocean','cyan','emerald','wine','blood','milk','slime','ink'],'clear'),
    quality:Math.round(bounded(Number(p.quality),24,192,128)),autoArea:p.autoArea!==false,area:bounded(p.area,.2,6,1.1),fit:p.fit!==false,margin:bounded(p.margin,0,.4,.06),smooth:bounded(p.smooth,0,1,.5),meshThick:bounded(p.meshThick,0,2,.3),dropMin:bounded(p.dropMin,0,2,.35),cutLen:bounded(p.cutLen,0,5,1),cutAngle:bounded(p.cutAngle,-180,180,0),swing:bounded(p.swing,0,2,.6),chaos:bounded(p.chaos,0,1,.55),tension:bounded(p.tension,0,1,.6),viscosity:bounded(p.viscosity,0,1,.1),camTilt:bounded(p.camTilt,-85,85,12),zoom:bounded(p.zoom,.1,5,1),output:choice(p.output,['color','alpha','density','normal','emission','flow','temperature','sixPos','sixNeg'],'color')};
}
export function loadVolume(id,p,cfg){
  const liquid=id==='liquid',opts=volumeOptions({lightAngle:liquid?0:60,...p,duration:p.duration??(liquid?1:2)});
  cfg.nativeVolume=opts;cfg.type=liquid?'liquid':p.style==='smoke'?'smoke':'fire';
  if(liquid){
    cfg.sourceX=bounded(.5+(p.ox||0)*.25,.1,.9,.5);cfg.sourceY=bounded(.76+(p.oy||0)*.25,.1,.9,.76);
    cfg.density=bounded((p.amount??.3)/.3,.1,3,1);cfg.angle=bounded(p.camTurn,-180,180,0);return;
  }
  cfg.sourceX=bounded(.5+(p.ex??0)/2,.1,.9,.5);cfg.sourceY=bounded(.5+(p.ey??-.72)/2,.1,.9,.14);
  cfg.radius=bounded((p.eRadius??.14)/2,.04,.25,.07);cfg.density=bounded((p.amount??5)/5,0,6,1);
  cfg.lift=bounded(p.buoyancy,-5,12,2.5);cfg.curl=bounded(p.turb,0,3,1.5);cfg.wind=bounded(p.windX,-2,2,0);
}
export function saveVolume(v,p,color){
  const n=v.nativeVolume;
  if(v.type==='liquid'&&n)return {...p,mode:n.liquidMode,ox:(v.sourceX-.5)*4,oy:(v.sourceY-.76)*4,amount:v.density*.3,camTurn:v.angle,
    quality:String(n.quality),autoArea:n.autoArea,area:n.area,fit:n.fit,margin:n.margin,camTilt:n.camTilt,smooth:n.smooth,meshThick:n.meshThick,dropMin:n.dropMin,chaos:n.chaos,tension:n.tension,viscosity:n.viscosity,cutAngle:n.cutAngle,cutLen:n.cutLen,swing:n.swing,
    emitTime:n.emitTime,speed:n.speed,gravity:n.gravity,floor:n.floor,floorY:n.floorY,angle:n.angle,cone:n.cone,look:n.look,phase:n.phase,duration:n.duration,zoom:n.zoom,output:n.output,exposure:n.exposure,reflect:n.reflect,refraction:n.refraction,foam:n.foam,lightAngle:n.lightAngle,normalDX:n.normalDX};
  return {...p,style:n&&v.type==='fire'&&['gradient','energy'].includes(n.style)?n.style:v.type,ex:v.sourceX*2-1,ey:v.sourceY*2-1,eRadius:2*v.radius,amount:v.density*(n?5:1),buoyancy:v.lift,windX:v.wind,turb:v.curl,count:1+v.sources.length,
    pulse:v.emission==='burst'?'burst':(n?(p?.pulse==='burst'?'constant':p?.pulse||'constant'):'continuous'),move:v.emission==='orbit'?'orbit':'none',out_colorB:color,
    ...(n?{shape:n.shape,pulse:v.emission==='burst'?'burst':n.pulse==='pulse'?'pulse':'constant',pulseRate:n.pulseRate,
      move:v.emission==='orbit'?'orbit':n.move==='orbit'?'none':n.move,obstacle:n.obstacle,ox:n.ox,oy:n.oy,oRadius:n.oRadius,oW:n.oW,oH:n.oH,
      lightAngle:n.lightAngle,lightElev:n.lightElev,sixLayout:n.sixLayout,sixEmit:n.sixEmit,volDepth:n.volDepth,sixAbsorb:n.sixAbsorb,
      grid:String(n.gasGrid),rate:String(n.rate),heat:n.heat,eVX:n.eVX,eVY:n.eVY,drag:n.drag,cooling:n.cooling,densDecay:n.densDecay,vorticity:n.vorticity,weight:n.weight,eNoise:n.eNoise,eNoiseScale:n.eNoiseScale,turbScale:n.turbScale,turbSpeed:n.turbSpeed,autoExposure:n.autoExposure,motionBlend:n.motionBlend,iters:n.iters,burstLen:n.burstLen,duration:n.duration,warmup:n.warmup,loop:n.loop,phase:n.phase,loopBlend:n.loopBlend,exposure:n.exposure,smokeColor:n.smokeColor,output:n.output}:{})};
}
// Evaluate the same seeded spray for arbitrary sample times, including backwards timeline seeks.
export function liquidBurst(cfg,seed){
  const options=cfg.nativeVolume,n=Number(cfg.grid),count=Math.max(1,Math.round(220*cfg.density)),drops=[];
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<count;i++){
    const phi=random()*2*Math.PI,r=Math.sqrt(random()),angle=options.angle*Math.PI/180,spread=(random()-.5)*options.cone*Math.PI/180;
    const velocity=(.04+.13*r)*options.speed,mode=options.liquidMode;
    drops.push({born:random()*options.emitTime,x:(random()-.5)*cfg.radius*(mode==='slash'?5:1),y:(random()-.5)*cfg.radius,
      z:(random()-.5)*cfg.radius,vx:velocity*(mode==='impact'?Math.cos(phi):Math.cos(angle+spread))*.65,
      vy:mode==='drop'?-.25:velocity*(mode==='impact'?.3:Math.sin(angle+spread)),vz:.35*velocity*Math.sin(phi),r:.019+.028*random()});
  }
  const emitters=[{x:cfg.sourceX,y:cfg.sourceY,z:.5,start:0,end:1,amount:1,radius:cfg.radius,mode:cfg.emission},...(cfg.sources||[])];
  return {at(t){t=Math.min(1,t+options.phase);const len=n**3,d=new Float32Array(len),u=new Float32Array(len),v=new Float32Array(len),w=new Float32Array(len);
    for(const source of emitters)for(const drop of drops){
      const age=(t-source.start)*options.duration-drop.born;if(age<0||source.start+drop.born/options.duration>source.end||!source.amount)continue;
      const vx=drop.vx+cfg.wind*.03,vy=drop.vy-options.gravity*.42*age,zoom=options.zoom;
      const orbit=source.mode==='orbit'?.14:0,travel=age/(1+.55*age);
      const x=.5+(source.x+orbit*Math.sin(t*2*Math.PI)+drop.x+vx*travel-.5)*zoom,z=.5+(source.z-.5+orbit*Math.cos(t*2*Math.PI)+drop.z+drop.vz*travel)*zoom;
      let y=source.y+drop.y+drop.vy*age-.27*options.gravity*age*age;
      if(options.floor)y=Math.max(.5+.44*options.floorY,y);y=.5+(y-.5)*zoom;
      const xx=x*(n-1),yy=y*(n-1),zz=z*(n-1),radius=Math.max(.6,drop.r*n*zoom*(source.radius/cfg.radius)/(1+1.2*age));
      for(let k=Math.max(0,Math.ceil(zz-radius));k<=Math.min(n-1,zz+radius);k++)for(let j=Math.max(0,Math.ceil(yy-radius));j<=Math.min(n-1,yy+radius);j++)for(let i=Math.max(0,Math.ceil(xx-radius));i<=Math.min(n-1,xx+radius);i++){
        const weight=source.amount*(1-((xx-i)**2+(yy-j)**2+(zz-k)**2)/radius**2);if(weight<=0)continue;const q=i+n*(j+n*k);d[q]+=weight;u[q]+=vx*weight;v[q]+=vy*weight;w[q]+=drop.vz*weight;
      }
    }for(let i=0;i<len;i++)if(d[i]){u[i]/=d[i];v[i]/=d[i];w[i]/=d[i];}
    return {n,d,u,v,w,type:'liquid',nativeVolume:options};}};
}
export const waterLooks={clear:'#478599',pool:'#59a8c1',ocean:'#267595',cyan:'#20bccb',emerald:'#178b67',wine:'#822446',blood:'#8e2021',milk:'#eee8de',slime:'#70b240',ink:'#262335'};
