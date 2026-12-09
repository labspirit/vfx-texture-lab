import {sourcesAt} from './fluid-sources.mjs';
export function createLiquid(cfg,seed){
  const n=Number(cfg.grid),length=n**3,points=[],frames=[];
  let tick=0;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  function step(){
    for(const e of sourcesAt(cfg,tick,tick*.12)){
      const count=Math.min(1600-points.length,Math.round(8*e.amount));
      for(let i=0;i<count;i++)points.push({x:e.x+(rand()-.5)*e.radius,y:Math.min(.93,e.y+(rand()-.5)*e.radius),z:e.z+(rand()-.5)*e.radius,u:.007+rand()*.01,v:-.003,w:(rand()-.5)*.006});
    }
    const dt=.8,cell=.059,grid=new Map(),index=(x,y,z)=>x+32*(y+32*z);
    for(const p of points){
      p.px=p.x;p.py=p.y;p.pz=p.z;p.v-=.0018*cfg.lift;p.u+=cfg.wind*.0002;
      p.x+=p.u*dt;p.y+=p.v*dt;p.z+=p.w*dt;
      const id=index(Math.floor(p.x/cell),Math.floor(p.y/cell),Math.floor(p.z/cell));
      if(!grid.has(id))grid.set(id,[]);grid.get(id).push(p);
    }
    // Local pair separation and viscosity with a floor and four container walls.
    for(const p of points){
      const a=Math.floor(p.x/cell),b=Math.floor(p.y/cell),c=Math.floor(p.z/cell);
      for(let k=-1;k<=1;k++)for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
        const bin=grid.get(index(a+i,b+j,c+k));if(!bin)continue;
        for(const q of bin){
          if(p===q)continue;
          const x=p.x-q.x,y=p.y-q.y,z=p.z-q.z,d=Math.hypot(x,y,z);
          if(d<.00001||d>=cell)continue;
          const push=(cell-d)*.11/d;p.x+=x*push;p.y+=y*push;p.z+=z*push;
          p.u+=(q.u-p.u)*.012;p.v+=(q.v-p.v)*.012;p.w+=(q.w-p.w)*.012;
        }
      }
      if(cfg.obstacle==='sphere'||cfg.obstacle==='box'){
        const d=[p.x-.5,p.y-.45,p.z-.5],r=cfg.obstacleSize;
        if(cfg.obstacle==='sphere'){
          const dist=Math.hypot(...d);if(dist<r){const scale=r/(dist||1);p.x=.5+d[0]*scale;p.y=.45+(dist?d[1]*scale:r);p.z=.5+d[2]*scale;}
        }else if(d.every(v=>Math.abs(v)<r)){
          const axis=d.map(Math.abs).indexOf(Math.max(...d.map(Math.abs)));p[['x','y','z'][axis]]=[.5,.45,.5][axis]+(Math.sign(d[axis])||1)*r;
        }
      }
      p.x=Math.min(.92,Math.max(.08,p.x));p.y=Math.min(.94,Math.max(.07,p.y));p.z=Math.min(.92,Math.max(.08,p.z));
      for(const [axis,velocity] of [['x','u'],['y','v'],['z','w']])p[velocity]=Math.max(-.06,Math.min(.06,.78*(p[axis]-p['p'+axis])/dt+.22*p[velocity]));
    }tick++;
  }
  function snapshot(){
    const d=new Float32Array(length),u=new Float32Array(length),v=new Float32Array(length),w=new Float32Array(length);
    for(const p of points){
      const x=p.x*(n-1),y=p.y*(n-1),z=p.z*(n-1),rad=n*.065;
      for(let c=Math.max(0,Math.floor(z-rad));c<=Math.min(n-1,z+rad);c++)for(let b=Math.max(0,Math.floor(y-rad));b<=Math.min(n-1,y+rad);b++)for(let a=Math.max(0,Math.floor(x-rad));a<=Math.min(n-1,x+rad);a++){
        const f=Math.max(0,1-((x-a)**2+(y-b)**2+(z-c)**2)/(rad*rad))*cfg.density;
        const i=a+n*(b+n*c);d[i]+=f;u[i]+=f*p.u*n;v[i]+=f*p.v*n;w[i]+=f*p.w*n;
      }
    }
    for(let i=0;i<length;i++)if(d[i]){u[i]/=d[i];v[i]/=d[i];w[i]/=d[i];}
    return {n,d,u,v,w,type:'liquid'};
  }
  for(let i=0;i<6;i++)step();
  return {at(t){const idx=Math.min(31,Math.max(0,Math.floor(t*31)));while(frames.length<=idx){step();step();frames.push(snapshot());}return frames[idx];}};
}
