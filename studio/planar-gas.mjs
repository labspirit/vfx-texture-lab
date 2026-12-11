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
  const solid=new Uint8Array(size);
  for(let i=0;i<size;i++){
    const x=2*(i%n+.5)/n-1-p.ox,y=2*(Math.floor(i/n)+.5)/n-1-p.oy;
    solid[i]=p.obstacle==='circle'?x*x+y*y<p.oRadius**2:p.obstacle==='box'&&Math.abs(x)<p.oW/2&&Math.abs(y)<p.oH/2;
  }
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
      if(solid[i])continue;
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
    const mask=array(),phase=Math.max(0,(sec-p.warmup)/p.duration),cycle=p.loop?phase%1:phase;
    const angle=p.eAngle*Math.PI/180,ca=Math.cos(angle),sa=Math.sin(angle);
    const gate=p.pulse==='pulse'?.5+.5*Math.sin(sec*p.pulseRate*2*Math.PI):1;
    for(const [index,e] of [primary,...cfg.sources].entries()){
      if(cycle<e.start||cycle>e.end||p.shape==='none')continue;
      if((e.mode==='burst'||p.pulse==='burst')&&sec>=e.start*p.duration+p.burstLen)continue;
      let cx=e.x,cy=e.y;
      if(e.mode==='orbit'){cx+=p.moveX*.5*Math.cos(sec*3+index);cy+=p.moveY*.5*Math.sin(sec*3+index);}
      if(p.move==='wave'){cx+=p.moveX*.5*Math.sin(4*sec+index*1.7);cy+=p.moveY*.5*Math.sin(2.3*sec+index);}
      if(p.move==='linear'){const q=sec/(duration+p.warmup)-.5;cx+=p.moveX*q;cy+=p.moveY*q;}
      const r=e.radius,bound=p.shape==='field'?2:p.shape==='circle'||p.shape==='ring'?1.36*r:Math.hypot(p.eW,p.eH)/4+r;
      for(let y=Math.max(0,Math.floor((cy-bound)*n));y<Math.min(n,Math.ceil((cy+bound)*n));y++)for(let x=Math.max(0,Math.floor((cx-bound)*n));x<Math.min(n,Math.ceil((cx+bound)*n));x++){
        const dx=(x+.5)/n-cx,dy=(y+.5)/n-cy,i=x+n*y;
        let m;
        if(p.shape==='field')m=smooth(.5,.78,noise((2*dx+2*cx-1)*p.eNoiseScale*.25+sec*.21+seed,(2*dy+2*cy-1)*p.eNoiseScale*.25-sec*.17));
        else if(p.shape==='ring')m=1-smooth(0,.35,Math.abs(Math.hypot(dx,dy)/r-1));
        else if(p.shape==='circle')m=1-smooth(.55,1,Math.hypot(dx,dy)/r);
        else{
          const halfY=p.shape==='line'?Math.max(.0075,.15*r):p.eH*.25;
          m=1-smooth(.7,1,Math.max(Math.abs(dx*ca+dy*sa)*4/p.eW,Math.abs(dy*ca-dx*sa)/halfY));
        }
        mask[i]=Math.max(mask[i],m*e.amount);
      }
    }
    for(let i=0;i<size;i++)if(mask[i]){
      const x=2*(i%n+.5)/n-1,y=2*(Math.floor(i/n)+.5)/n-1;
      const modulation=p.shape==='field'?1:mix(1,smooth(.25,.75,noise(x*p.eNoiseScale,y*p.eNoiseScale-sec*2)),p.eNoise);
      const feed=mask[i]*dt*gate*modulation;
      d[i]+=feed*5*cfg.density;heat[i]+=feed*p.heat;u[i]+=8*feed*p.eVX;v[i]+=8*feed*p.eVY;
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
    for(let i=0;i<size;i++){if(solid[i]){u[i]=v[i]=0;continue;}u[i]-=(pressure[right[i]]-pressure[left[i]])*.5;v[i]-=(pressure[top[i]]-pressure[bottom[i]])*.5;}
    d=advect(d,true);heat=advect(heat,true);for(let i=0;i<size;i++)d[i]*=decay;
  }
  const gain=(field,target)=>{
    const values=[];for(const portion of [.15,.35,.5,.65,.85,1])for(const v of frames[Math.round(portion*(frames.length-1))][field])if(v>.001)values.push(v);
    values.sort((a,b)=>a-b);return values.length?target/values[Math.ceil(values.length*.98)-1]:1;
  };
  return {n,frames,gain:p.autoExposure?gain(0,2.3):1,heatGain:gain(1,1.1)};
}
// Integrate a parabolic smoke column against a directional light in field space.
function lightMap(od,n,p,dx,dy,dz){
  const radiance=new Float32Array(n*n).fill(1);
  const half=d=>Math.max(.001,.5*p.volDepth*(.25+.75*Math.sqrt(1-Math.exp(-d))));
  for(let i=0;i<od.length;i++){
    if(od[i]<.0001)continue;
    const x=i%n,y=Math.floor(i/n),h=half(od[i]);let trans=1,light=0;
    for(let j=0;j<8;j++){
      const z=h*(.875-j*.25),a=1-Math.exp(-od[i]*.1875*(1-(z/h)**2));
      let depth=0,dist=0,step=1/n;
      for(let k=0;k<24;k++,step*=1.12){
        dist+=step;
        const u=x+dx*n*dist,v=y+dy*n*dist,w=z+dz*dist;
        if(u<0||u>n-1||v<0||v>n-1||Math.abs(w)>.5*p.volDepth)break;
        const d=sample(od,n,u,v),r=half(d);
        if(Math.abs(w)<r)depth+=d*.75/r*(1-(w/r)**2)*step;
      }
      light+=trans*a*mix(Math.exp(-depth),Math.exp(-depth*.25),p.scatter);
      trans*=1-a;
    }
    radiance[i]=light/(1-trans);
  }
  return radiance;
}
export function renderGas(bake,t,cfg,res,color,shading,extra=false,direction='studio'){
  const {frames,n,gain,heatGain}=bake,p=cfg.nativeVolume,phase=p.loop?(t+p.phase)%1:sat(t+p.phase),span=p.loop ? .5 : 1;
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
  const fields=Array.from({length:4},()=>new Float32Array(n*n)),od=new Float32Array(n*n);
  for(let i=0;i<n*n;i++){
    for(let k=0;k<4;k++)fields[k][i]=val(k,i%n,Math.floor(i/n));
    od[i]=Math.max(0,fields[0][i])*gain*p.exposure*p.sixAbsorb;
  }
  const read=(k,x,y)=>sample(fields[k],n,x,y);
  const density=(x,y)=>sat((1-Math.exp(-Math.max(0,read(0,x,y))*gain*p.exposure)-p.black)/Math.max(.0001,p.white-p.black))**(1/p.gamma);
  const planes=extra?Array.from({length:3},()=>new Uint8ClampedArray(out.length)):[];
  const angle=p.lightAngle*Math.PI/180,lx=Math.cos(angle),ly=Math.sin(angle),lz=1.2*p.lightElev,len=Math.hypot(1,lz);
  const lit=p.output==='color'&&direction==='studio'?lightMap(od,n,p,lx/len,ly/len,lz/len):null;
  const side=['right','left','top','bottom','front','back'].indexOf(direction);
  const maps=extra||p.output.startsWith('six')||side>=0?[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]].map(d=>lightMap(od,n,p,...d)):null;
  const colors=[[.55,.04,.01],[1,.32,.03],[1,.72,.18],[1,.97,.85]];
  for(let y=0;y<res;y++)for(let x=0;x<res;x++){
    const i=(x+y*res)*4,X=(x+.5)*n/res-.5,Y=(res-y-.5)*n/res-.5,D=density(X,Y),heat=Math.max(0,read(1,X,Y)*heatGain*p.flameTemp);
    const alpha=smooth(p.alphaThresh,p.alphaThresh+p.alphaSoft,D)**p.alphaPow,fa=cfg.type==='fire'&&shading!=='tint'?sat(heat*1.6):0,opacity=Math.max(alpha,fa);
    if(maps){
      const [r,l,u,b,f,z]=maps.map(m=>255*sample(m,n,X,Y));
      const pos=p.sixLayout==='unity'?[r,u,z]:[r,l,u],neg=p.sixLayout==='unity'?[l,b,f]:[f,z,b];
      pos.push(255*alpha);neg.push(p.sixEmit?255*sat(.6*heat):255);
      if(extra){
        planes[0].set(neg,i);planes[1].set(pos,i);
        planes[2].set([128+32*read(2,X,Y),128-32*read(3,X,Y),0,255*opacity],i);
      }
      if(side>=0){out.fill(255*sample(maps[side],n,X,Y),i,i+3);out[i+3]=255*alpha;continue;}
      if(p.output.startsWith('six')){out.set(p.output==='sixPos'?pos:neg,i);continue;}
    }
    if(['alpha','density','temperature'].includes(p.output)){
      const value=p.output==='alpha'?alpha:p.output==='density'?D:Math.min(1,heat*.5);
      out.fill(255*value,i,i+3);out[i+3]=255;continue;
    }
    if(p.output==='flow'){
      out.set([127.5*(1+.6*read(2,X,Y)),127.5*(1+.6*read(3,X,Y)),128,255],i);continue;
    }
    if(!opacity&&p.output==='color')continue;
    const dx=density(X+1.5,Y)-density(X-1.5,Y),dy=density(X,Y+1.5)-density(X,Y-1.5);
    if(p.output==='normal'){
      const len=Math.hypot(3*dx,3*dy,1);out.set([127.5*(1-3*dx/len),127.5*(1+(p.normalDX?3:-3)*dy/len),127.5*(1+1/len),255],i);continue;
    }
    const volume=lit?mix(1,sample(lit,n,X,Y)**(1+1.5*p.shade),sat(1.5*p.shade)):1;
    const shade=mix(p.ambient,1,volume*mix(1,Math.min(1.25,Math.max(.35,.8-3*(dx*lx+dy*ly))),p.detail)),stops=[smooth(0,.25,heat),smooth(.2,.55,heat),smooth(.5,.85,heat),smooth(.85,1.4,heat)];
    for(let c=0;c<3;c++){
      let flame=0;for(let j=0;j<4;j++)flame=mix(flame,colors[j][c],stops[j]);
      if(p.output==='emission'){out[i+c]=255*p.intensity*flame*(1+2*smooth(.6,1.4,heat));continue;}
      out[i+c]=255*p.intensity*mix(alpha*mix(shadow[c],smoke[c],shade),flame*(1+1.5*smooth(.6,1.4,heat)),fa)/opacity;
    }
    out[i+3]=p.output==='emission'?255:255*opacity;
  }return {out,res,planes};
}

