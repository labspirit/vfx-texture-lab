const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const plus=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]);
const times=(a,k)=>a.map(v=>v*k);
const vector=()=>[0,0,0];
const quantile=(sorted,q)=>sorted[Math.min(sorted.length-1,Math.floor(q*sorted.length))];
function rng(seed){
  let state=((seed*13+7)*2654435761+2654435769)>>>0;
  return ()=>{state=(state+0x6d2b79f5)>>>0;let a=Math.imul(state^state>>>15,state|1);a^=a+Math.imul(a^a>>>7,a|61);return ((a^a>>>14)>>>0)/4294967296;};
}
// Particle positions and velocities are stored in grid cells and substeps.
function seedParticles(cfg,seed,n,area,center){
  const p=cfg.nativeVolume,mode=p.liquidMode,rand=rng(seed),step=2*area/(n-4),rate=20/step;
  const ox=(cfg.sourceX-.5)*4,oy=(cfg.sourceY-.76)*4,amount=.3*cfg.density,impact=mode==='impact',drop=mode==='drop';
  const floor=impact||drop||p.floor,floorY=impact||drop?oy:p.floorY;
  const middle=center||[clamp(0,ox-.75*area,ox+.75*area),clamp(0,oy-.75*area,oy+.75*area),0];
  const origin=[middle[0]-area-2*step,(floor?floorY-.6*step:middle[1]-area*(center?1:1.1))-2*step,middle[2]-area-2*step];
  const waves=Array.from({length:10},(_,i)=>{
    const az=rand()*2*Math.PI,el=Math.acos(2*rand()-1),freq=(i<6?1.2+2.2*rand():5+4*rand())/Math.max(.05,amount);
    return {dir:times([Math.sin(el)*Math.cos(az),Math.cos(el),Math.sin(el)*Math.sin(az)],freq),amp:vector().map(()=>2*rand()-1),phase:rand()*Math.PI*2};
  });
  function noise(point){const result=vector();for(const wave of waves){const a=Math.sin(dot(wave.dir,point)+wave.phase)/2.4;for(let i=0;i<3;i++)result[i]+=a*wave.amp[i];}return result;}
  const pos=[],vel=[],birth=[],mean=vector();let noisy=0;
  const noisyVelocity=(v,point,mult=1)=>{const jitter=times(noise(point),p.chaos*p.speed*.75*mult);for(let i=0;i<3;i++)mean[i]+=jitter[i];noisy++;return plus(v,jitter);};
  const jitter=()=>(rand()-.5)*.3;
  function fill(bounds,keep,velocity){
    const [low,high]=bounds.map(edge=>edge.map((v,i)=>(v-origin[i])/step));
    for(let y=Math.max(2.7,low[1]);y<Math.min(n-2.7,high[1]);y+=.5)for(let x=Math.max(2.7,low[0]);x<Math.min(n-2.7,high[0]);x+=.5)for(let z=Math.max(2.7,low[2]);z<Math.min(n-2.7,high[2]);z+=.5){
      const grid=[x+jitter(),y+jitter(),z+jitter()],point=plus(origin,grid,step);
      if(!keep(point))continue;pos.push(...grid);vel.push(...times(velocity(point),1/20));birth.push(0);
    }
  }
  const dir=p.angle*Math.PI/180,axis=[Math.cos(dir),Math.sin(dir),0],cone=Math.min(180,p.cone)/180;
  const sphere=(y,fn)=>fill([[ox-amount,y-amount,-amount],[ox+amount,y+amount,amount]],v=>Math.hypot(v[0]-ox,v[1]-y,v[2])<=amount,fn);
  if(mode==='burst')sphere(oy,point=>{
    const v=times(plus(point,[ox,oy,0],-1),1/amount),r=Math.max(.000001,Math.hypot(...v)),unit=times(v,1/r),wave=noise(plus([ox,oy,0],unit,2.6*amount));
    const speed=p.speed*(.25+.75*r**1.5)*Math.max(.35,1+p.chaos*.75*.577*(wave[0]+wave[1]+wave[2]));
    return noisyVelocity(unit.map((v,i)=>speed*(cone*v+(1-cone)*(axis[i]+v*.4))),point,1.3);
  });
  else if(impact||drop){
    const radius=amount*(impact?2.2:3),depth=impact?amount*.5:Math.max(amount*.3,3*step);
    fill([[ox-radius,oy,-radius],[ox+radius,oy+depth,radius]],v=>Math.hypot(v[0]-ox,v[2])<=radius,point=>{
      if(drop)return vector();
      const r=Math.hypot(point[0]-ox,point[2])/radius,h=(point[1]-oy)/depth;
      return noisyVelocity([p.speed*.55*(point[0]-ox)/radius,p.speed*(1.05*(1-r*r)+.25)*(.75+.5*h),p.speed*.55*point[2]/radius],point);
    });
    if(drop)sphere(oy+depth+1.05*amount,point=>noisyVelocity([0,-p.speed,0],point,.25));
  }else{
    const width=Math.max(amount*.35,1.5*step),half=Math.max(p.cutLen*.5,width),emit=Math.max(.02,p.emitTime*p.duration),spacing=.5*step;
    const spread=Math.min(150,p.cone)*Math.PI/360,cut=p.cutAngle*Math.PI/180;
    for(let a=0;a<p.speed*emit;a+=spacing)for(let b=-half;b<=half;b+=spacing)for(let c=-width;c<=width;c+=spacing){
      if(Math.abs(c)>width*Math.sqrt(1-.6*(b/half)**2))continue;
      const q=clamp((a+(rand()-.5)*.9*spacing)/Math.max(.00001,p.speed*emit),0,1),length=b+(rand()-.5)*.5*spacing,depth=c+(rand()-.5)*.5*spacing;
      const u=clamp(length/half,-1,1),wave=noise([ox+q*amount*3,oy+u*amount*1.5,.3]),angle=dir+((q-.5)*1.2*p.swing+wave[0]*p.chaos*.3+u+(rand()-.5)*.1)*spread;
      const yaw=c/width*spread*.9+wave[1]*p.chaos*.3*spread,detail=noise([ox+u*amount*5,oy+q*amount*1.2,.71]);
      const speed=p.speed*(1-.2*u*u)*Math.max(.35,1+wave[2]*p.chaos*.3+detail[0]*p.chaos*.7);
      const grid=times(plus([ox+Math.cos(cut)*length,oy+Math.sin(cut)*length,depth],origin,-1),1/step);
      if(grid.some(v=>v<2.7||v>n-2.7))continue;pos.push(...grid);vel.push(...times([Math.cos(angle)*Math.cos(yaw),Math.sin(angle)*Math.cos(yaw),Math.sin(yaw)],speed/20));birth.push(Math.round(q*emit*rate));
    }
  }
  if(mode==='burst'&&cone===1||noisy===birth.length&&noisy){
    const correction=times(mean,1/(20*noisy));
    if(mode==='burst'&&cone===1){correction.fill(0);vel.forEach((v,j)=>correction[j%3]+=v/birth.length);}
    vel.forEach((v,j)=>vel[j]=v-correction[j%3]);
  }
  return {n,area,origin,step,rate,floor,pos:Float32Array.from(pos),vel:Float32Array.from(vel),birth};
}
export function liquidSetup(cfg,seed){
  const p=cfg.nativeVolume,n=clamp(p.quality,24,48);
  if(!p.autoArea){
    let resolution=n,setup=seedParticles(cfg,seed,resolution,p.area,null);
    while(setup.birth.length>20000&&resolution>12){
      resolution=Math.max(12,Math.floor(resolution*Math.cbrt(19000/setup.birth.length)));setup=seedParticles(cfg,seed,resolution,p.area,null);
    }
    return setup;
  }
  const pilot=seedParticles(cfg,seed,40,3,null),axes=[[],[],[]],low=[Infinity,Infinity,Infinity],high=low.map(a=>-a),amount=.3*cfg.density;
  if(!pilot.birth.length)return pilot;
  for(let j=0;j<pilot.birth.length;j++){
    const pt=[0,1,2].map(c=>pilot.origin[c]+pilot.pos[3*j+c]*pilot.step);
    for(let c=0;c<3;c++){low[c]=Math.min(low[c],pt[c]);high[c]=Math.max(high[c],pt[c]);}
    for(let k=0;k<=8;k++){
      const t=p.duration*k/8-pilot.birth[j]/pilot.rate;if(t<0)continue;
      for(let c=0;c<3;c++){
        let x=pt[c]+20*pilot.vel[3*j+c]*t-(c===1?.5*p.gravity*t*t:0);
        if(pilot.floor&&c===1)x=Math.max(pilot.origin[1]+2.6*pilot.step,x);axes[c].push(x);
      }
    }
  }
  const pad=Math.max(.3*amount,.75*pilot.step),reserve=6.4/(n-4);
  const range=axes.map((a,c)=>{a.sort((x,y)=>x-y);return [Math.min(quantile(a,.05),low[c]-pad),Math.max(quantile(a,.95),high[c]+pad)];});
  const min=(Math.max(...high.map((x,c)=>(x-low[c])/2))+pad)/(1-reserve);
  const target=Math.max(...range.map(([a,b])=>(b-a)*.46+amount*.2),p.liquidMode==='drop'?5.5*amount:0);
  let area=Math.min(4,Math.max(min,Math.min(target,Math.max(min,5.5*amount))));
  const border=pad+reserve*area,center=range.map(([a,b],c)=>clamp((a+b)/2,high[c]+border-area,low[c]-border+area));
  if(pilot.floor)center[1]=pilot.origin[1]+2*pilot.step+area;
  let result=seedParticles(cfg,seed,n,area,center);
  while(result.birth.length>20000){area*=Math.cbrt(result.birth.length/20000)*1.03;result=seedParticles(cfg,seed,n,area,center);}
  return result;
}
function spline(x){const a=Math.abs(x);return a<.5?.75-x*x:.5*(1.5-a)**2;}
// Moving least squares MPM with quadratic B-spline mass and momentum transfers.
export function simulateLiquid(setup,p){
  const {n,rate,pos,vel,birth,step}=setup,N=birth.length,cells=n**3,grid=new Float32Array(cells*4),affine=new Float32Array(9*N);
  const density=new Float32Array(N).fill(8),state=new Int8Array(N),stencil=new Int32Array(27*N),weights=new Float32Array(27*N);
  const stress=new Float64Array(9),corner=new Float64Array(9),gravity=p.gravity/(rate*rate*step),viscosity=.24*p.viscosity**2;
  const shots=[],shotCount=Math.min(181,Math.max(8,Math.round(p.duration*60)+1)),steps=Math.max(1,Math.round(p.duration*rate));
  const snapshot=()=>{const shot=new Float32Array(4*N);for(let j=0;j<N;j++){for(let c=0;c<3;c++)shot[j*4+c]=setup.origin[c]+pos[j*3+c]*step;shot[j*4+3]=state[j]===-1?-1:density[j];}return shot;};
  for(let j=0;j<N;j++)if(birth[j])state[j]=-1;
  let tick=0;
  for(let frame=0;frame<shotCount;frame++){
    const until=Math.round(frame*steps/(shotCount-1));
    while(tick<until){
      grid.fill(0);
      for(let j=0;j<N;j++){
        if(state[j])continue;
        const q=j*3,m=j*9,rho=Math.max(.1,density[j]),strain=1-rho/8,t=clamp((strain-.45)/.35,0,1);
        const pressure=strain<=0?-.72*strain:-.72*.06*p.tension*Math.min(1,strain/.2)*(1-t*t*(3-2*t));
        for(let a=0;a<3;a++)for(let b=0;b<3;b++)stress[3*a+b]=affine[m+3*a+b]-4/rho*(viscosity*(affine[m+3*a+b]+affine[m+3*b+a])-(a===b?pressure:0));
        const ix=Math.floor(pos[q]-.5),iy=Math.floor(pos[q+1]-.5),iz=Math.floor(pos[q+2]-.5);
        for(let a=0;a<3;a++){corner[a]=spline(ix+a-pos[q]);corner[a+3]=spline(iy+a-pos[q+1]);corner[a+6]=spline(iz+a-pos[q+2]);}
        let k=27*j;
        for(let z=0;z<3;z++)for(let y=0;y<3;y++)for(let x=0;x<3;x++,k++){
          const dx=ix+x-pos[q],dy=iy+y-pos[q+1],dz=iz+z-pos[q+2],w=corner[x]*corner[3+y]*corner[6+z],g=4*(ix+x+n*(iy+y+n*(iz+z)));
          stencil[k]=g;weights[k]=w;grid[g+3]+=w;
          for(let a=0;a<3;a++)grid[g+a]+=w*(vel[q+a]+stress[a*3]*dx+stress[a*3+1]*dy+stress[a*3+2]*dz);
        }
      }
      for(let i=0;i<cells;i++){
        const g=i*4,mass=grid[g+3];if(mass<=.000001)continue;
        for(let a=0,index=i;a<3;a++,index=Math.floor(index/n)){
          const c=index%n;let v=grid[g+a]/mass-(a===1?gravity:0);
          if(c<2&&v<0||c>n-3&&v>0)v=0;
          if(setup.floor&&a!==1&&Math.floor(i/n)%n<3)v*=.995;grid[g+a]=v;
        }
      }
      for(let j=0;j<N;j++){
        const q=3*j,m=9*j;
        if(state[j]===-1){if(tick+1>=birth[j])state[j]=0;continue;}
        if(state[j]===1){
          vel[q+1]-=gravity;for(let a=0;a<3;a++)pos[q+a]+=vel[q+a];
          if(pos[q]>4&&pos[q]<n-4&&pos[q+1]>4&&pos[q+1]<n-4&&pos[q+2]>4&&pos[q+2]<n-4)state[j]=0;
          continue;
        }
        vel.fill(0,q,q+3);affine.fill(0,m,m+9);let rho=0;
        const ix=Math.floor(pos[q]-.5),iy=Math.floor(pos[q+1]-.5),iz=Math.floor(pos[q+2]-.5);let k=27*j;
        for(let z=0;z<3;z++)for(let y=0;y<3;y++)for(let x=0;x<3;x++,k++){
          const g=stencil[k],w=weights[k];rho+=w*grid[g+3];
          for(let a=0;a<3;a++){const u=w*grid[g+a];vel[q+a]+=u;affine[m+3*a]+=4*u*(ix+x-pos[q]);affine[m+3*a+1]+=4*u*(iy+y-pos[q+1]);affine[m+3*a+2]+=4*u*(iz+z-pos[q+2]);}
        }
        density[j]=rho;if(setup.floor)vel[q+1]+=Math.max(0,2.6-pos[q+1]-vel[q+1]);
        const speed=Math.hypot(vel[q],vel[q+1],vel[q+2]),lim=Math.min(1,.6/Math.max(.00001,speed));
        for(let a=0;a<3;a++){
          vel[q+a]*=lim;pos[q+a]+=vel[q+a];
          const base=m+3*a,k=Math.max(1,Math.hypot(affine[base],affine[base+1],affine[base+2]));
          for(let b=0;b<3;b++)affine[base+b]/=k;
        }
        if(pos[q]<3||pos[q+2]<3||(!setup.floor&&pos[q+1]<3)||Math.max(pos[q],pos[q+1],pos[q+2])>n-3){state[j]=1;affine.fill(0,m,m+9);}
      }tick++;
    }shots.push(snapshot());
  }return shots;
}

