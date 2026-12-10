const sat=x=>Math.min(1,Math.max(0,x)), mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t);};
const fract=x=>x-Math.floor(x);
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
function sample(field,n,x,y){
  x=Math.max(0,Math.min(n-1,x));y=Math.max(0,Math.min(n-1,y));const ix=Math.floor(x),iy=Math.floor(y),i=ix+iy*n;
  const r=ix<n-1?1:0,u=iy<n-1?n:0;
  return mix(mix(field[i],field[i+r],x-ix),mix(field[i+u],field[i+u+r],x-ix),y-iy);
}
function noiseField(seed){
  const f=Math.fround;
  const hash=(x,y)=>{
    const a=fract(f(f(x*123.34)+f(seed*.123))),b=fract(f(f(y*456.21)+f(seed*.123)));
    const c=f(f(a*f(a+45.32))+f(b*f(b+45.32))),v=fract(f(f(a+c)*f(b+c)));
    return v;
  };
  return (x,y)=>{
    let total=0,amp=.55;
    for(let octave=0;octave<4;octave++){
      const ix=Math.floor(x),iy=Math.floor(y),a=smooth(0,1,x-ix),b=smooth(0,1,y-iy);
      total+=amp*mix(mix(hash(ix,iy),hash(ix+1,iy),a),mix(hash(ix,iy+1),hash(ix+1,iy+1),a),b);
      x=x*2.03+17.17;y=y*2.03+9.23;amp*=.5;
    }return total;
  };
}
// A projected gas texture evolves on a planar grid. Camera-rotated volume bakes use the 3D solver.
export function bakeGas(cfg,seed,n){
  const p=cfg.nativeVolume,dt=1/p.rate,step=dt*n*.5,noise=noiseField(seed%1009+Math.floor(seed/1009)%97*.013);
  const size=n*n,array=()=>new Float32Array(size);
  let u=array(),v=array(),d=array(),heat=array(),pressure=array(),nextP=array();
  const div=array(),curl=array(),left=new Int32Array(size),right=new Int32Array(size),top=new Int32Array(size),bottom=new Int32Array(size);
  for(let i=0;i<size;i++){left[i]=i-(i%n>0?1:0);right[i]=i+(i%n<n-1?1:0);bottom[i]=i-(i>=n?n:0);top[i]=i+(i+n<size?n:0);}
  const primary={x:cfg.sourceX,y:cfg.sourceY,radius:cfg.radius,amount:1,mode:cfg.emission,start:0,end:1};
  function advect(field,edge){
    const out=array();
    for(let i=0;i<size;i++){
      const x=i%n,y=Math.floor(i/n),px=x-u[i]*step,py=y-v[i]*step;
      let a=sample(field,n,px,py);
      if(p.sharpAdvection){
        const rev=sample(field,n,px+step*sample(u,n,px,py),py+step*sample(v,n,px,py));
        const j=Math.max(0,Math.min(n-1,Math.floor(py)))*n+Math.max(0,Math.min(n-1,Math.floor(px))),b=right[j],c=top[j],e=right[c];
        a=Math.max(Math.min(field[j],field[b],field[c],field[e]),Math.min(Math.max(field[j],field[b],field[c],field[e]),a+(field[i]-rev)*.5));
      }
      out[i]=edge?a*smooth(0,3,.5+Math.min(x,y,n-1-x,n-1-y)):a;
    }return out;
  }
  const drag=Math.exp(-p.drag*dt),cool=Math.exp(-p.cooling*dt),decay=Math.exp(-p.densDecay*dt);
  const duration=p.duration*(p.loop?2:1),total=Math.ceil((p.warmup+duration)*p.rate);
  const frameCount=Math.min(91,Math.ceil(duration*30)+1),frames=[];
  for(let k=0;k<=total;k++){
    const sec=k*dt;
    while(frames.length<frameCount&&sec+.5*dt+1e-8>=p.warmup+duration*frames.length/(frameCount-1))frames.push([d.slice(),heat.slice(),u.slice(),v.slice()]);
    if(frames.length===frameCount)break;
    for(let i=0;i<size;i++)heat[i]*=cool;
    for(const e of [primary,...cfg.sources]){
      const phase=Math.max(0,(sec-p.warmup)/p.duration);
      if(phase<e.start||phase>e.end&&e!==primary||e.mode==='burst'&&sec>p.burstLen)continue;
      const cx=e.x+(e.mode==='orbit'?.25*Math.cos(sec*3):0),cy=e.y+(e.mode==='orbit'?.25*Math.sin(sec*3):0),r=e.radius;
      for(let y=Math.max(0,Math.floor((cy-r)*n));y<Math.min(n,Math.ceil((cy+r)*n));y++)for(let x=Math.max(0,Math.floor((cx-r)*n));x<Math.min(n,Math.ceil((cx+r)*n));x++){
        const X=(x+.5)/n,Y=(y+.5)/n,i=x+y*n;
        const mask=(1-smooth(.55,1,Math.hypot(X-cx,Y-cy)/r))*e.amount*dt;
        if(!mask)continue;
        const feed=mask*mix(1,smooth(.25,.75,noise((2*X-1)*p.eNoiseScale,(2*Y-1)*p.eNoiseScale-sec*2)),p.eNoise);
        d[i]+=feed*5*cfg.density;heat[i]+=feed*p.heat;u[i]+=8*feed*p.eVX;v[i]+=8*feed*p.eVY;
      }
    }
    for(let i=0;i<size;i++)curl[i]=.25*n*(v[right[i]]-v[left[i]]-u[top[i]]+u[bottom[i]]);
    for(let i=0;i<size;i++){
      const gx=Math.abs(curl[right[i]])-Math.abs(curl[left[i]]),gy=Math.abs(curl[top[i]])-Math.abs(curl[bottom[i]]);
      const confinement=.012*p.vorticity*curl[i]/Math.max(.00001,Math.hypot(gx,gy));
      let fx=gy*confinement,fy=-gx*confinement+.25*(heat[i]*cfg.lift-d[i]*p.weight);
      if(cfg.curl&&d[i]+heat[i]>.0001){
        const x=((i%n+.5)/n*2-1)*p.turbScale*.5+sec*p.turbSpeed,y=((Math.floor(i/n)+.5)/n*2-1)*p.turbScale*.5-sec*p.turbSpeed*.73;
        const a=cfg.curl*.08*sat(d[i]+heat[i])/.06;
        fx+=a*(noise(x,y+.03)-noise(x,y-.03));fy-=a*(noise(x+.03,y)-noise(x-.03,y));
      }
      u[i]+=dt*10*fx;v[i]+=dt*10*fy;if(cfg.wind)u[i]=mix(u[i],cfg.wind*.6,1-Math.exp(-1.5*dt));u[i]*=drag;v[i]*=drag;
    }
    const nu=advect(u,false),nv=advect(v,false);u=nu;v=nv;
    for(let i=0;i<size;i++)div[i]=(u[right[i]]-u[left[i]]+v[top[i]]-v[bottom[i]])*.5;
    for(let j=0;j<p.iters;j++){
      for(let i=0;i<size;i++)nextP[i]=(pressure[left[i]]+pressure[right[i]]+pressure[top[i]]+pressure[bottom[i]]-div[i])*.25;
      [pressure,nextP]=[nextP,pressure];
    }
    for(let i=0;i<size;i++){u[i]-=(pressure[right[i]]-pressure[left[i]])*.5;v[i]-=(pressure[top[i]]-pressure[bottom[i]])*.5;}
    d=advect(d,true);heat=advect(heat,true);for(let i=0;i<size;i++)d[i]*=decay;
  }
  const gain=(field,target)=>{
    const values=[];for(const portion of [.15,.35,.5,.65,.85,1])for(const v of frames[Math.round(portion*(frames.length-1))][field])if(v>.001)values.push(v);
    values.sort((a,b)=>a-b);return values.length?target/values[Math.ceil(values.length*.98)-1]:1;
  };
  return {n,frames,gain:p.autoExposure?gain(0,2.3):1,heatGain:gain(1,1.1)};
}
export function renderGas(bake,t,cfg,res,color,shading){
  const {frames,n,gain,heatGain}=bake,p=cfg.nativeVolume,phase=(t+p.phase)%1,span=p.loop ? .5 : 1;
  const first=phase*span*(frames.length-1),last=p.loop?first+(frames.length-1)*.5:first;
  const loopWeight=p.loop?smooth(1-Math.max(.05,p.loopBlend),1,phase):1;
  function pair(clock){
    const frame=Math.floor(clock),a=frames[frame],b=frames[Math.min(frame+1,frames.length-1)],f=clock-frame;
    return (k,x,y)=>{const dt=p.motionBlend?p.duration/(span*(frames.length-1))*n*.5:0;
      const vx=dt*mix(sample(a[2],n,x,y),sample(b[2],n,x,y),f),vy=dt*mix(sample(a[3],n,x,y),sample(b[3],n,x,y),f);
      return mix(sample(a[k],n,x-vx*f,y-vy*f),sample(b[k],n,x+vx*(1-f),y+vy*(1-f)),f);};
  }
  const A=pair(first),B=pair(last),val=(k,x,y)=>loopWeight===1?A(k,x,y):mix(B(k,x,y),A(k,x,y),loopWeight);
  const out=new Uint8ClampedArray(res*res*4),smoke=rgb(shading==='tint'?color:p.smokeColor),shadow=rgb('#2a2a30');
  const density=(x,y)=>sat((1-Math.exp(-Math.max(0,val(0,x,y))*gain*p.exposure)-.02)/.98);
  const colors=[[.55,.04,.01],[1,.32,.03],[1,.72,.18],[1,.97,.85]];
  for(let y=0;y<res;y++)for(let x=0;x<res;x++){
    const i=(x+y*res)*4,X=(x+.5)*n/res-.5,Y=(res-y-.5)*n/res-.5,D=density(X,Y),heat=Math.max(0,val(1,X,Y)*heatGain);
    const alpha=smooth(.02,.52,D),fa=cfg.type==='fire'&&shading!=='tint'?sat(heat*1.6):0,opacity=Math.max(alpha,fa);
    if(['alpha','density','temperature'].includes(p.output)){
      const value=p.output==='alpha'?alpha:p.output==='density'?D:Math.min(1,heat*.5);
      out.fill(255*value,i,i+3);out[i+3]=255;continue;
    }
    if(p.output==='flow'){
      out.set([127.5*(1+.6*val(2,X,Y)),127.5*(1+.6*val(3,X,Y)),128,255],i);continue;
    }
    if(!opacity&&p.output==='color')continue;
    const dx=density(X+1.5,Y)-density(X-1.5,Y),dy=density(X,Y+1.5)-density(X,Y-1.5);
    if(p.output==='normal'){
      const len=Math.hypot(3*dx,3*dy,1);out.set([127.5*(1-3*dx/len),127.5*(1+(p.normalDX?3:-3)*dy/len),127.5*(1+1/len),255],i);continue;
    }
    const shade=sat(.92-.57*D-1.5*(dx*.5+dy*.866)),stops=[smooth(0,.25,heat),smooth(.2,.55,heat),smooth(.5,.85,heat),smooth(.85,1.4,heat)];
    for(let c=0;c<3;c++){
      let flame=0;for(let j=0;j<4;j++)flame=mix(flame,colors[j][c],stops[j]);
      if(p.output==='emission'){out[i+c]=255*1.15*flame*(1+2*smooth(.6,1.4,heat));continue;}
      out[i+c]=255*1.15*mix(alpha*mix(shadow[c],smoke[c],shade),flame*(1+1.5*smooth(.6,1.4,heat)),fa)/opacity;
    }
    out[i+3]=p.output==='emission'?255:255*opacity;
  }return {out,res,planes:[]};
}

