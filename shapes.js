// Scalar fields use the editor's centered coordinates. Radius in UV units is r/2.
(() => {
  const softDisk = (distance, width) => `
    float feather=max(.000001,${width});
    return pow(smoothstep(-feather,feather,P[0]-${distance}),P[2]);`;
  const wave = (radius, exponent=4) => `
    float edge=max(.000001,.5*P[1]);
    return pow(smoothstep(-edge,edge,(${radius})-r),P[${exponent}]);`;
  const sinusoid='P[0]+P[3]*sin(2.*t+a*max(1.,floor(.5+P[2])))';
  const outline = (glow, stroke) => `
    float mask=P[${stroke}]>0. ? 1.-smoothstep(0.,P[${stroke}],abs(d)) : smoothstep(0.,max(.000001,P[2]),-d);
    if(P[${glow}]>0.) mask+=.6*exp(-5.*P[${glow}]*max(d,0.));
    return mask;`;
  const tiles = `
    vec2 q=(p+1.)*.5*vec2(P[0],P[1]);
    float parity=mod(dot(floor(q),vec2(1.)),2.);
    vec2 cell=abs(fract(q)-.5);`;
  const hashPair = key => `fract(43758.5453*sin(mat2(127.1,269.5,311.7,183.3)*${key}))`;
  const cells = (scale,adjust,output) => `
    vec2 samplePos=.5*(1.+p)*${scale};
    float nearest=9.;
    for(int k=0;k<9;k++){
      vec2 id=floor(samplePos)+vec2(mod(float(k),3.),floor(float(k)/3.))-1.;
      gridPeriod=vec2(max(1.,P[0]));
      vec2 jitter=${hashPair('(lockedGrid>.5?periodicId(id):id)')};
      ${adjust}
      vec2 delta=(id-floor(samplePos))+jitter-fract(samplePos);
      nearest=min(nearest,dot(delta,delta));
    }
    return ${output};`;

  globalThis.EmberShapes={
    Circle:'if(gen_fill>0.)return shapeMask(r-P[0],.3*P[1],P[2]);'+softDisk('r','.3*P[1]'),
    Vignette:softDisk('length(vec2(p.x,p.y*(1.+.5*P[3])))','.5*P[1]'),
    LensFlare:`
      float core=1.-smoothstep(0.,max(.00001,P[0]),r);
      return pow(max(exp(-r*P[2]),core),P[1]);`,
    Sun:'return max(.8*exp(-P[1]*r),1.-smoothstep(0.,max(P[0],.00001),r));',
    SolarGlow:'return P[1]*pow(max(1.-r,0.),P[0]);',
    Ring:`
      float d=r-P[0], feather=max(.000001,P[2]*.1);
      float band=smoothstep(-feather,0.,d+P[1])*(1.-smoothstep(0.,max(P[1],.00001),d-feather));
      return pow(band,P[3]);`,
    Crescent:`
      float theta=radians(P[2]),blur=max(.00001,P[3]);
      float cut=.5*length(p-(P[0]-P[1])*vec2(cos(theta),sin(theta)))-P[1];
      float depth=P[0]-.5*r;
      if(gen_fill>0.)return shapeMask(2.*max(-depth,-cut),2.*blur,1.);
      float light=smoothstep(-blur,0.,cut);
      if(P[4]>0.) light+=.8*exp(-10.*P[4]*abs(cut));
      float trim=P[5]>0.?1.-smoothstep(0.,P[5],abs(depth-P[5])):0.;
      return trim+light*smoothstep(0.,blur,depth);`,
    Flash:'return pow(max(0.,.5*(1.-r)*(1.+sin(P[0]*r-5.*t))),P[1]);',
    EnergyRing:`
      float jitter=(.5+.5*simplex(P[2]*vec2(cos(a),sin(a))+2.*t));
      float gap=abs(.5*r-P[0]-jitter*P[1]);
      return pow(1.+10.*gap/max(.00001,P[1]),-P[3]);`,
    AuraRing:`
      float distortion=.1*simplex(.5*P[2]*vec2(cos(a),sin(a))+t);
      vec2 fireUV=vec2(a,.5*r)*P[2]-vec2(0.,2.*t);
      float flame=octave(fireUV,3.);
      float rays=hash1(floor(a*30.)/30.)*P[3]*(1.-.5*r);
      return rays*smoothstep(.5,1.,flame)+2.*flame/(1.+10.*abs((.5*r-P[0])/max(.00001,P[1])-distortion));`,
    Halo:`
      float band=max(0.,1.-abs(P[0]-r)/max(P[1],.001));
      return pow(band,P[3])+P[2]*max(0.,1.-r/max(P[0],.001));`,
    Ripple:`
      float d=distance(.5*(p+1.),vec2(P[3],P[4]));
      return .5*P[2]*(1.-smoothstep(0.,max(.00001,P[0]),d))*(1.+sin(P[1]*d-3.*t));`,
    Concentric:`
      float wave=.5*sin(PI*P[0]*(r+P[1]-.3*t)), edge=max(.000001,P[2]);
      return (1.-.5*r)*smoothstep(-edge,edge,wave);`,
    Pulse:'return 1.-smoothstep(0.,max(.00001,P[1]),abs(fract(P[2]*r-P[0]*t)-.5));',
    MetaBalls:`
      float fieldSum=0.;
      for(int j=0;j<8;j++){
        if(float(j)>=P[0])break;
        float phase=.5*t+2.*PI*float(j)/min(8.,P[0]);
        vec2 delta=.5*p-.3*vec2(cos(phase),sin(phase));
        fieldSum+=1./max(dot(delta,delta),.0001);
      }
      return fieldSum*P[2]*P[2]/max(.0001,P[1])-1.;`,
    WaveRingSine:wave(sinusoid),
    WaveRingNoisy:wave('P[0]+P[2]*simplex(vec2(sin(a),cos(a))*P[4]+vec2(0.,.5*t))',3),
    WaveRingSquare:wave('P[0]+P[3]*mix(-1.,1.,step(.5,fract(a*max(1.,floor(P[2]+.5))/(2.*PI)+.3*t)))'),
    WaveRingDouble:wave(`max(${sinusoid},1.4*P[0]+P[3]*sin(1.5*t+a*max(1.,floor(.7*P[2]+.5))))`),
    Star:`
      float halfArc=PI/max(3.,floor(P[0]));
      float angle=abs(mod(a+radians(P[5])+.5*PI+halfArc,2.*halfArc)-halfArc);
      float tip=max(P[2],P[1]+.01);
      float shift=(P[3]-P[4])*min(1.,.99*(tip-P[1])/max(.000001,P[3]+P[4]));
      vec2 start=vec2(max(.01,tip+shift),0.);
      vec2 edge=vec2(cos(halfArc),sin(halfArc))*max(.005,P[1]+shift)-start;
      vec2 rel=r*vec2(cos(angle),sin(angle))-start;
      float proj=clamp(dot(edge,rel)/max(.000001,dot(edge,edge)),0.,1.);
      float d=shift+sign(dot(rel,vec2(edge.y,-edge.x)))*length(rel-proj*edge);
      if(gen_fill>0.)return shapeMask(d,.005,1.);
      float fill=P[7]>0.?1.-smoothstep(0.,P[7],abs(d)):1.-smoothstep(-.005,.005,d);
      return fill+(P[6]>0.?.7*exp(-8.*P[6]*max(0.,d)):0.);`,
    Polygon:`
      float sector=2.*PI/max(3.,floor(P[0]));
      float d=r*cos(mod(a+radians(P[3])-.5*PI+.5*sector,sector)-.5*sector)-P[1];
      if(gen_fill>0.)return shapeMask(d,P[2],1.);
      ${outline(4,5)}`,
    HexGridRadial:`
      float x=.5*r*P[0]*cos(mod(a,PI/3.)-PI/6.);
      float edge=max(.000001,.1*P[2]);
      return smoothstep(-edge,edge,P[1]-abs(2.*fract(x)-1.));`,
    Rectangle:`
      float theta=a+radians(P[3]);
      float rounding=.5*min(P[4],min(P[0],P[1]));
      vec2 q=r*abs(vec2(cos(theta),sin(theta)))+rounding-.5*vec2(P[0],P[1]);
      float d=length(max(vec2(0.),q))-rounding+min(0.,max(q.x,q.y));
      if(gen_fill>0.)return shapeMask(d,P[2],1.);
      ${outline(5,6)}`,
    Checker:tiles+'return parity;',
    GradientChecker:tiles+'return mix(2.*length(cell),1.-2.*length(cell),parity);',
    RoundChecker:tiles+'return abs(parity-smoothstep(-.05,0.,2.*length(cell)-.5*(1.+P[2])));',
    DiamondChecker:tiles+'return abs(parity-smoothstep(-.02,0.,cell.x+cell.y-.3-.2*P[2]));',
    Spark:'return P[0]*(1.-r)*pow(abs(cos(P[2]*a)),P[1]);',
    Flare:'return P[0]*(1.-r)*pow(max(0.,1.-2.*min(abs(p.x),abs(p.y))/(r+.002)),P[1]);',
    Cross:`
      float d=min(abs(p.x),abs(p.y));
      return pow(clamp(P[0]*(1.-.5*r)*exp(-d/max(.002,.2*P[2])),0.,1.),P[1]);`,
    Glare:`
      float peaks=0.;
      for(int k=0;k<8;k++){
        if(float(k)>=P[0])break;
        peaks+=1./(1.+50.*r*abs(sin(a+PI*float(k)/P[0]))/max(.000001,P[1]));
      }
      return peaks*max(0.,1.-.5*r/max(.0001,P[2]))+P[3]*clamp(1./(1.+r*(100.-50.*P[3])),0.,1.);`,
    StarFlare:`
      vec2 streak=max(vec2(0.),1.-abs(p)*.5/max(.00001,P[2]))/(1.+25.*abs(p.yx)/max(.00001,P[1]));
      float light=min(1.,.08/(r*r+.004))+.3*(1.-smoothstep(0.,max(.00001,P[3]),.5*r));
      return (light+2.*(streak.x+streak.y))*P[0]*(.9+.1*simplex(vec2(5.*t,0.)));`,
    RayBurst:`
      float direction=abs(sin(.5*P[0]*(a+radians(P[3]))));
      return pow(direction,P[1]*P[4])*pow(max(0.,1.-P[2]*r),.5*P[4]);`,
    Burst:`
      float wobble=.5+.5*simplex(vec2(a*P[1],t));
      return (1.-r+.2*wobble)*pow(abs(sin(.5*a*P[0]+wobble)),P[2]);`,
    ImpactLines:`
      float id=a*P[0];
      float rand=hash1(hash1(floor(id)/P[0])+floor(15.*t));
      float beam=1.-smoothstep(0.,max(.000001,.1*P[2]),abs(fract(id)-.5));
      return beam*(.5+.5*rand)*smoothstep(-.05,.05,.5*r-P[3]-P[1]*rand);`,
    RadialLines:`
      float wave=abs(2.*fract(P[0]*(a+P[3]*t)/(2.*PI))-1.);
      float edge=max(.000001,.1*P[2]);
      return smoothstep(-edge,edge,P[1]-wave);`,
    SpiralV2:'return .5+.5*sin(a*P[0]+10.*P[1]*log(max(.000001,.5*r))+t*P[2]);',
    Swirl:'return .5*pow(max(r,.000001),P[2])*(1.+sin(P[0]*a+5.*r*P[1]-2.*t));',
    GodRay:`
      float spread=P[2]*(1.1+.1*simplex((p+1.)*(2.5*P[4]+1.)+.2*t));
      float brightest=0.;
      for(int j=0;j<8;j++){
        if(float(j)>=P[0])break;
        float angle=a-radians(P[1])-2.*PI*float(j)/P[0];
        float weight=max(0.,1.-abs(.5*r*sin(angle))/max(.001,spread));
        brightest=max(brightest,.5*(1.+r*cos(angle))*weight);
      }
      return brightest*pow(max(0.,1.-r),P[3]);`,
    StarBurst:'return pow(abs(cos(.5*a*P[0])),P[2])*(1.-smoothstep(0.,max(.00001,P[1]),r));',
    Flower:`
      float envelope=1.-smoothstep(0.,max(.00001,P[1]),r);
      return pow(min(1.,.5*P[3]*envelope*(1.+cos(P[0]*a+PI*P[2]))),P[4]);`,
    Spiral:`
      float phase=fract(P[0]*(a/(2.*PI)+.5*r*P[1]-.3*t));
      return (1.-smoothstep(0.,max(.00001,P[3]),phase))*(1.-smoothstep(0.,max(.00001,P[2]),r));`,
    Energy:`
      float d=r*P[3];
      float wave=.5+.5*sin(.5*d*P[1]+3.*a-2.*t);
      return pow(wave,P[0]*P[2])*pow(1.-smoothstep(0.,1.,d),P[0]);`,
    Crack:cells('P[0]','','1.-P[2]*smoothstep(-.05,0.,sqrt(nearest)-P[1])'),
    Bokeh:`
      float result=0.;
      for(int j=0;j<20;j++){
        if(float(j)>=P[0])break;
        vec2 center=.8*(${hashPair('vec2(float(j),P[3]+1.)')}-.5);
        float d=distance(.5*p,center);
        float glow=P[4]*(1.-d/max(.00001,2.*P[1]));
        float rim=.5*max(0.,1.-abs(d-.45*P[1])/(.001+.15*P[1]));
        float disc=smoothstep(0.,max(.00001,P[2]*P[1]),.5*P[1]-d);
        result=max(result,max(glow,rim+disc));
      }
      return result;`,
    Shimmer:`
      float result=0.;
      for(int j=0;j<30;j++){
        if(float(j)>=P[0])break;
        vec2 center=P[4]*(${hashPair('vec2(float(j),42.)')}-.5);
        vec2 q=abs(p*.5-center);
        float glow=1.-smoothstep(0.,max(.00001,.04*P[1]),length(q));
        float spike=exp(-min(q.x,q.y)/max(.001,.02*P[1])-max(q.x,q.y)/max(.001,.1*P[1]));
        result=max(result,(glow+spike)*pow(.5+.5*sin(3.7*float(j)+P[2]*t),3.));
      }
      return P[3]*result;`,
    VoronoiFluid:cells('P[0]','jitter=.5+.5*sin(6.2831*jitter+t*P[1]);','1.-smoothstep(0.,max(.000001,P[2]),nearest)'),
    Speckle:cells('P[1]',`
      if(hash1v2(id+999.)<=1.-P[2])continue;`,
      '1.-smoothstep(0.,max(.00001,.3*P[0]),sqrt(nearest))')
  };
})();
