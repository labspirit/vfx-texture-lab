const tau=Math.PI*2;
const sat=v=>Math.max(0,Math.min(1,v));
const fract=v=>v-Math.floor(v);
const ridge=(x,width)=>Math.exp(-x*x/(width*width));
function hash(a,b,seed){let h=Math.imul(a,0x45d9f3b)^Math.imul(b,0x27d4eb2d)^seed;h=Math.imul(h^(h>>>16),0x45d9f3b);return ((h^(h>>>16))>>>0)/4294967296;}
function cells(x,y,seed){
  const ix=Math.floor(x),iy=Math.floor(y);let first=4,second=4;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
    const a=ix+i,b=iy+j,dx=a+hash(a,b,seed)-x,dy=b+hash(a,b,seed+531)-y,d=dx*dx+dy*dy;
    if(d<first){second=first;first=d;}else if(d<second)second=d;
  }
  return [Math.sqrt(first),Math.sqrt(second)];
}
export const generators={naturalMaterial:'자연 재질',
  trail:'트레일 / 검기',bandRing:'반경 · 두께 링',image:'입력 이미지',caustics:'코스틱 (물빛)',saber:'광선검',sigil:'마법진',glyphs:'격자 문자',chevron:'V자',bolt:'분기 번개',spray:'입자 분사',pathSpray:'경로 입자',splash:'비말',lens:'렌즈 플레어',digital:'디지털 신호',pyramidGrid:'각뿔 그리드 (피라미드 타일)',facet:'보로노이 다면체 / 평면 셀',streak:'흐름 섬유',wisp:'연기 실선',auraBeam:'오라 빔',smokeRamp:'상승 연기',gradient:'선형 그라데이션',solid:'단색',voronoi:'보로노이 (셀)',cracks:'셀 · 크리스털 · 균열 (Cells / Crystal)',fbm:'펄린 노이즈',billow:'빌로우',ridged:'능선 노이즈',marble:'대리석',wood:'나뭇결',
  hex:'육각 격자',weave:'직조',dots:'하프톤',checker:'패턴 (줄/격자/점…)',warpLines:'왜곡 라인 / 무아레',stripes:'평행선',truchet:'곡선 타일',
  star:'별',pie:'쿨다운 부채꼴',gauge:'게이지',panel:'패널 테두리',polygon:'다각형',cross:'십자 섬광',
  beam:'빔',lightning:'번개',flame:'화염',smoke:'연기',ripples:'동심 파문',portal:'포털'
};
export const blends={distortRG:'왜곡 (RG)',alphaMask:'알파 마스크',softLight:'소프트 라이트',hardLight:'하드 라이트',dodge:'컬러 닷지',burn:'컬러 번',exclude:'제외',linearBurn:'리니어 번',linearLight:'리니어 라이트',min:'어둡게',max:'밝게',screen:'스크린',overlay:'오버레이',difference:'차이',divide:'나누기',power:'거듭제곱',mix:'보간'};
export function blend(op,a,b,k){
  const t=sat(k);
  switch(op){
    case 'softLight':{const d=a<=.25?((16*a-12)*a+4)*a:Math.sqrt(a);return a+t*(b<=.5?-(1-2*b)*a*(1-a):(2*b-1)*(d-a));}
    case 'hardLight':return a*(1-t)+t*(b<.5?2*a*b:1-2*(1-a)*(1-b));
    case 'dodge':return a*(1-t)+t*(b>=1?1:sat(a/(1-b)));
    case 'burn':return a*(1-t)+t*(b<=0?0:1-sat((1-a)/b));
    case 'exclude':return a+t*(b-2*a*b);
    case 'linearBurn':return a*(1-t)+t*sat(a+b-1);
    case 'linearLight':return a*(1-t)+t*sat(a+2*b-1);
    case 'min':return Math.min(a,b*k);case 'max':return Math.max(a,b*k);
    case 'screen':return 1-(1-a)*(1-sat(b*k));
    case 'overlay':return a*(1-t)+t*(a<.5?2*a*b:1-2*(1-a)*(1-b));
    case 'difference':return Math.abs(a-b*k);case 'divide':return sat(a/Math.max(.001,b*k));
    case 'power':return Math.pow(a,Math.max(.01,b*k));case 'mix':return a*(1-t)+b*t;
  }
}
export function pattern(op,x,y,k,t,seed,noise){
  const p=Math.max(.1,k),r=Math.hypot(x,y),theta=Math.atan2(y,x),n=Math.max(3,Math.min(32,Math.round(p)));
  const a=x*p,b=y*p;
  const fractal=()=>{let sum=0,amp=.53,u=a,v=b;for(let j=0;j<5;j++){sum+=amp*noise(u+Math.cos(t)*.3,v+Math.sin(t)*.3,seed+j*91);u=2.04*u+1.7;v=2.04*v-.4;amp*=.5;}return sum;};
  switch(op){
    case 'caustics':{const dx=Math.sin(3*b+t)+Math.cos(1.7*a-b),dy=Math.cos(2*a-t)+Math.sin(1.8*b+a);return Math.exp(-6*Math.abs(Math.sin(a+dx)+.65*Math.cos(b+dy)));}
    case 'saber':return sat((ridge(y,.012)+.6*ridge(y,.07))*sat((.92-Math.abs(x))*18));
    case 'sigil':return sat(ridge(r-.7,.018)+ridge(r-.79,.012)+ridge(r-.43-.15*Math.cos(theta*n+t),.02)+ridge(Math.sin(theta*6),.1)*ridge(r-.74,.07));
    case 'glyphs':{const u=fract(a)-.5,v=fract(b)-.5,bits=hash(Math.floor(a),Math.floor(b),seed);return sat((ridge(u+.2,.04)+ridge(v-.21,.045)*(bits>.32)+ridge(u+v,.05)*(bits>.54))*sat((.42-Math.abs(v))*30));}
    case 'chevron':return ridge(y-.8*Math.abs(x)+.25,.035+.02/p)*sat((1-Math.abs(x))*4);
    case 'bolt':{const center=(noise(a,Math.sin(t),seed)-.5)*.7+(noise(a*4,0,seed)-.5)*.18,branch=(x+.15)*.62;return sat(ridge(y-center,.022)+.65*ridge(y-center-branch,.013)*sat((x+.15)*10)*sat((.7-x)*5));}
    case 'spray':case 'pathSpray':case 'splash':{
      let value=0;const count=Math.min(42,6+Math.round(p*2));
      for(let i=0;i<count;i++){const phase=fract(t/tau+hash(i,0,seed)),angle=hash(i,1,seed)*tau,speed=.18+.75*hash(i,2,seed);
        let px=Math.cos(angle)*phase*speed,py=Math.sin(angle)*phase*speed;
        if(op==='pathSpray'){px+=phase*1.5-.75;py+=.32*Math.sin(px*3+t);}
        if(op==='splash'){py=-Math.abs(py)*2+phase*phase*.9;px*=1.2;}
        const rr=.018+.08*(1-phase);value+=Math.exp(-((x-px)**2+(y-py)**2)/(rr*rr))*(1-phase);}
      return sat(value);}
    case 'lens':{const shift=.25*Math.sin(t);let v=ridge(Math.hypot(x-shift,y+.22),.13)+.28*ridge(y+.22,.025);for(let i=1;i<5;i++)v+=.25*ridge(Math.hypot(x-shift*(1-i*.55),y+.22-i*.11)-.035*i,.018);return sat(v);}
    case 'digital':{const row=Math.floor(b*4),scroll=Math.floor(t*2+hash(row,2,seed)*12);return hash(Math.floor(a*4)+scroll,row,seed)>.7?(.5+.5*hash(row,0,seed)):0;}
    case 'pyramidGrid':return sat(1-2*Math.max(Math.abs(fract(a)-.5),Math.abs(fract(b)-.5)));
    case 'facet':{const [f1,f2]=cells(a,b,seed);return sat(.3+.9*(f2-f1)+.15*Math.sin(a-b));}
    case 'streak':return noise(a*.4+Math.sin(t),b*7+2*noise(a,b,seed),seed)**2;
    case 'wisp':return ridge(y-.35*Math.sin(3*x+t)-.16*Math.sin(9*x-t),.035+.12*noise(a,b,seed))*sat(1-Math.abs(x));
    case 'auraBeam':return sat(ridge(y,.08)+.55*ridge(Math.abs(y)-.13-.08*Math.cos(a*2+t),.05))*sat(1-Math.abs(x));
    case 'smokeRamp':return sat(1-Math.abs(x-.22*Math.sin(b+t))*(2.5+y))*sat(.8-.4*y)*fractal();
    case 'gradient':return sat(.5+x*.5*p);case 'solid':return sat(p);
    case 'voronoi':return sat(1-cells(a,b,seed)[0]);
    case 'cracks':{const [d,e]=cells(a,b,seed);return ridge(e-d,.09);}
    case 'fbm':return fractal();case 'billow':return Math.abs(fractal()*2-1);case 'ridged':return (1-Math.abs(fractal()*2-1))**3;
    case 'marble':return .5+.5*Math.cos(a*3+fractal()*12);case 'wood':return fract(r*p*2+noise(a,b,seed)*.5);
    case 'hex':{const q=(2/3)*a,z=-a/3+b/Math.sqrt(3);let nearest=10,second=10;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const u=Math.round(q)+i,v=Math.round(z)+j,d=Math.hypot(1.5*u-a,Math.sqrt(3)*(v+u/2)-b);if(d<nearest){second=nearest;nearest=d;}else second=Math.min(second,d);}return ridge(second-nearest,.13);}
    case 'weave':return ((Math.floor(a)+Math.floor(b))&1)?Math.sin(fract(a)*Math.PI):.65*Math.sin(fract(b)*Math.PI);
    case 'dots':return sat((.32-Math.hypot(fract(a)-.5,fract(b)-.5))*15);
    case 'checker':return (Math.floor(a)+Math.floor(b))&1;
    case 'stripes':return .5+.5*Math.cos(a*tau+t);
    case 'truchet':{const u=fract(a),v=hash(Math.floor(a),Math.floor(b),seed)>.5?fract(b):1-fract(b);return ridge(Math.min(Math.abs(Math.hypot(u,v)-.5),Math.abs(Math.hypot(1-u,1-v)-.5)),.07);}
    case 'star':return sat((.48+.33*Math.cos(theta*n)-r)*40);
    case 'pie':return sat((.88-r)*50)*(fract(theta/tau+.25)<=Math.min(1,p/10)?1:0);
    case 'gauge':return sat((.85-Math.abs(x))*60)*sat((.2-Math.abs(y))*60)*(x<Math.min(.85,p/5-1)?1:.12);
    case 'panel':return ridge(Math.max(Math.abs(x),Math.abs(y)*1.6)-.8,.03+.015/p);
    case 'polygon':return sat((.72-r*Math.cos((fract(theta/tau*n+.5)-.5)*tau/n))*50);
    case 'cross':return sat((ridge(x,.03)+ridge(y,.03))*Math.exp(-r*p));
    case 'beam':return ridge(y,.1/(1+.3*p))*sat(1-x*x);
    case 'lightning':return ridge(y-(noise(a,Math.sin(t),seed)-.5)*.7-(noise(a*4,Math.cos(t),seed)-.5)*.2,.025);
    case 'flame':return sat((1-Math.abs(x)*2+(y-.5)*.5-(1-y)*.25+fractal()*.8-.45)*2)*sat((1-y)*5);
    case 'smoke':return sat(fractal()*1.7-.25)*sat(1-r*r);
    case 'ripples':return (.5+.5*Math.cos(tau*p*r-t))**4*sat(1-r);
    case 'portal':return ridge(r-.63-(noise(a+Math.cos(t),b+Math.sin(t),seed)-.5)*.22,.1);
  }
}
