// Material functions operate on layer-local coordinates. Each P slot mirrors
// the corresponding control, including non-contiguous parameter layouts.
(() => {
  'use strict';
  const cell = 'vec2 q = (p + 1.) * (.5 * P[0]);';
  const grid = cell + 'vec2 d = abs(fract(q) - .5);';
  const tile = 'vec2 q = (p + 1.) * .5 * vec2(P[0], P[2]);';
  const spin = `
    float angle = radians(P[1]);
    vec2 q = mat2(cos(angle),sin(angle),-sin(angle),cos(angle)) * ((p+1.) * (.5*P[0]));
  `;
  function feather(distance, radius, softness) {
    return `
      float edge = max(.000001, ${softness});
      return 1. - smoothstep((${radius}) - edge, (${radius}) + edge, ${distance});
    `;
  }
  function gradient(value) {
    return `
      float axis = radians(P[0]);
      float pos = dot(vec2(cos(axis),sin(axis)), p+1.) * (.5*P[1]) + P[2];
      return pow(${value}, max(.001, P[3]));
    `;
  }
  function voronoi(position, jitter, output) {
    return `
      vec2 point = ${position};
      float span=max(.0001,${position.includes('P[1]')?'P[1]':'P[0]'});
      gridPeriod=vec2(max(1.,floor(span+.5)));
      point*=mix(vec2(1.),gridPeriod/span,periodAxes);
      float nearest = 10.;
      vec2 winner = vec2(0.);
      for (int i = 0; i < 9; ++i) {
        vec2 tileId = floor(point) + vec2(mod(float(i),3.),floor(float(i)/3.)) - 1.;
        vec2 randomPair = fract(sin(mat2(127.1,269.5,311.7,183.3) * periodicId(tileId)) * 43758.5453);
        vec2 delta = tileId - point + randomPair * ${jitter};
        float squared = dot(delta,delta);
        if (squared < nearest) {
          winner = randomPair;
          nearest = squared;
        }
      }
      return ${output};
    `;
  }
  globalThis.EmberPatterns = {
    CrossGrid: grid + feather('min(d.x,d.y)', 'P[1]', '.05*P[2]'),
    SquareGrid: grid + feather('max(d.x,d.y)', '.5-P[1]', '.1*P[2]'),
    PyramidPattern: grid + 'return 1. - 2.*P[1]*max(d.x,d.y);',
    RandomTiles: tile + `
      vec2 margin = .5 - abs(fract(q)-.5);
      float variation = hash1v2(floor(q)) * P[3] * .1;
      return smoothstep(.5*P[1], P[1]+variation, min(margin.x,margin.y));
    `,
    SquareGridDash: grid + feather('fract(q.x*2.) < .5 ? d.x : min(d.x,d.y)', 'P[1]', '.05*P[2]'),
    Dots: grid + feather('length(d)', 'P[2]', '.1*P[1]'),
    SquareGridPolka: grid + feather('min(length(d),length(.5-d))', 'P[2]', '.1*P[1]'),
    DotMatrix: tile + `
      float visible = step(P[3], hash1v2(floor(q)+vec2(.2*t,0.)));
      return visible * (1.-smoothstep(P[1]-.001,P[1]+.001,length(fract(q)-.5)));
    `,
    Zigzag: spin + `
      vec2 phase = fract(q)-.5;
      float wave = (2.*abs(phase.x)-.5)*P[4];
      ${feather('2.*abs(phase.y-wave)', 'P[2]', '.1*P[3]')}
    `,
    Crosshatch: cell + `
      vec2 angles = radians(vec2(P[1],P[3]));
      vec2 direction=q.x*cos(angles)+q.y*sin(angles);
      if(lockedGrid>.5)direction=(q.x*floor(P[0]*cos(angles)+.5)+q.y*floor(P[0]*sin(angles)+.5))/P[0];
      vec2 distanceToLine = abs(2.*fract(direction)-1.);
      return step(min(distanceToLine.x,distanceToLine.y), P[2]);
    `,
    TriGrid: cell + `
      vec3 phase = vec3(q.y, .5*q.y + .8660254*q.x, .5*q.y - .8660254*q.x);
      if(lockedGrid>.5){
       float dx=floor(.8660254*P[0]+.5)*q.x/P[0];
       phase.yz=.5*q.y+vec2(dx,-dx);
      }
      vec3 dist = abs(2.*fract(phase)-1.);
      return 1.-smoothstep(P[1],P[1]+.05,min(dist.x,min(dist.y,dist.z)));
    `,
    Bricks: `
      vec2 brick = .5*(p+1.)*vec2(P[0],P[1]);
      brick.x += P[3]*mod(floor(brick.y),2.);
      vec2 gap = .5-abs(fract(brick)-.5);
      return smoothstep(0.,max(.000001,P[2]),min(gap.y,gap.x*P[1]/P[0]));
    `,
    Scanline: 'return .5*P[2]*(1.+sin(.5*(p.y+1.)*P[0]+P[1]*t));',
    FlowLines: cell + `
      float phase = .5*(1.+p.y)*P[1] + octave(q+t*P[2],4.);
      float band = .5+.5*sin(2.*PI*phase);
      return band*band;
    `,
    Fabric: `
      vec2 yarn = sin(PI*(p.yx+1.)*vec2(P[0],P[1]));
      return .5+.5*mix(yarn.x,yarn.y,P[2]);
    `,
    PolarDots: `
      float spacing = 2.*PI/P[1];
      float theta = (floor(a/spacing)+.5)*spacing;
      float orbit = (2.*floor(.5*r*P[0])+1.)/P[0];
      float gap = distance(p,orbit*vec2(cos(theta),sin(theta)));
      return step(r,1.)*(1.-smoothstep(P[2]/P[0]-.02,P[2]/P[0],gap));
    `,
    Weave: grid + `
      if (mod(dot(floor(q),vec2(1.)),2.)<.5) d=d.yx;
      d *= 2.;
      if (d.x<P[1]) return 1.-d.x*P[2];
      return d.y<P[1] ? .5-d.y*P[2] : 0.;
    `,
    Halftone: spin + `
      float ramp=.25*(p.x+p.y);
      if(lockedGrid>.5){
       vec2 cycles=floor(vec2(cos(angle),sin(angle))*P[0]/(2.*PI)+.5);
       q=PI*mat2(cycles,vec2(-cycles.y,cycles.x))*(p+1.);
       ramp=.125*dot(sin(PI*p),vec2(1.));
      }
      float value = .5*sin(q.x)*sin(q.y)-ramp;
      return smoothstep(-.1*P[2],.1*P[2],value);
    `,
    SweepGradient: 'return fract(P[0]*(.5+a/(2.*PI)+P[1]/360.));',
    GradationLinear: gradient('clamp(pos+.5,0.,1.)'),
    GradationReflect: gradient('abs(2.*fract(pos)-1.)'),
    GradationRepeat: gradient('fract(pos)'),
    BevelSquare: `
      vec2 border = abs(p)-P[0];
      float sdf = max(border.x,border.y);
      vec2 slope = sign(p)*max(vec2(0.),border+P[1]);
      float theta = radians(P[2]);
      float diffuse = dot(slope,vec2(cos(theta),sin(theta)))/max(length(slope),.000001);
      float edge = smoothstep(-max(.00001,P[1]),0.,sdf);
      return (1.-smoothstep(0.,.05,sdf))*(1.+.5*edge*(diffuse-1.));
    `,
    PixelNoise: cell + 'return hash1v2(floor(q)+floor(t*10.*P[1]));',
    AnalogGlitch: `
      float y = floor(.5*(p.y+1.)*P[0])/P[0];
      float clock = 1.+P[1]*t;
      float offset = P[2]*(hash1v2(vec2(1.3*y,.1*floor(5.*clock)))-.5);
      float scan = .3+.5*hash1v2(vec2(5.*y,.05*clock));
      vec2 point = vec2(1.5*(1.+p.x)+3.*offset,5.*y+.3*clock);
      float signal = simplex(point);
      return pow(clamp(mix(scan,.5+.5*signal,.7),0.,1.),1./max(.1,P[3]));
    `,
    CyberBlock: grid + `
      float wave = .5+.5*sin(t*P[1]+2.*PI*hash1v2(floor(q)));
      float envelope = smoothstep(0.,max(.01,P[3]),.5-max(d.x,d.y));
      return envelope*smoothstep(1.-P[2],1.,wave);
    `,
    Mosaic: `
      vec2 resolution = vec2(P[0],P[1]);
      vec2 center = floor(.5*(1.+p)*resolution)/resolution;
      return octave(center*P[2]+.1*t,4.);
    `,
    LaserBeam: `
      float row = .5*(1.+p.y)*P[0];
      float indexY = floor(row)/P[0];
      float phase = hash1(indexY);
      float thickness = max(.000001, (.1+.9*phase)*P[2]);
      float travel = fract(.5*(1.+p.x)-t*P[1]*(2.*phase-1.));
      float light = smoothstep(.4,.6,hash1v2(vec2(floor(5.*travel),indexY)));
      float falloff = abs(fract(row)-.5);
      return light*(thickness/(500.*falloff+thickness)+P[3]*(1.-smoothstep(0.,.5,falloff)));
    `,
    GlitchBlock: `
      vec2 id = floor(.5*(1.+p)*vec2(P[0],P[1]));
      float phase = floor(10.*P[2]*t);
      float value = hash1v2(id+vec2(.01,.1)*phase);
      return step(1.-P[3],value)+.5*smoothstep(1.-1.5*P[3],1.,value);
    `,
    VoronoiCell: voronoi('.5*(1.+p)*P[0]', 'P[1]', 'hash1v2(winner)'),
    Matrix: `
      float column = floor(.5*(1.+p.x)*P[1]);
      float delta = fract(.3*t*P[0]+10.*hash1(column))-.5*(1.+p.y);
      return .4*step(0.,delta)*(1.+5.*delta)+P[2]*(1.-smoothstep(0.,.04,abs(delta)));
    `,
    Wood: `
      float grain = octave(1.5*(p+1.)+.05*t,5.);
      return pow(fract(.5*r*P[0]+grain*P[2]),max(.001,P[1]));
    `,
    SparkBurst: `
      float sector = a*P[0]/(2.*PI);
      float phase = hash1(floor(sector));
      float age = fract(.5*t*P[1]*(1.+phase)+10.*phase);
      float transverse = abs(fract(sector)-.5)*PI*r/P[0];
      float axial = abs(.5*r-1.5*age);
      float shape = (1.-smoothstep(0.,P[3],transverse))*(1.-smoothstep(0.,P[2],axial));
      return shape*(1.-age)*smoothstep(0.,.2,r);
    `,
    VoronoiNoise: voronoi('.5*(p+1.)*P[0]+.1*t','P[1]', 'pow(min(1.,nearest),.5*max(.001,P[2]))'),
    Cell: voronoi('.5*(p+1.)*P[1]+.05*t','1.', 'pow(clamp((1.-sqrt(nearest))*P[0],0.,1.),max(.001,P[2]))'),
    Lightning: `
      float bend = octave(vec2(.5*(p.y+1.)*P[1],t),5.)-.5;
      return P[0]*(1.-smoothstep(0.,max(.000001,.1*P[2]),abs(p.x-.8*bend)));
    `,
    Kaleido: `
      float fold = abs(fract(a*P[0]/(2.*PI))-.5)*(2.*PI/P[0]);
      vec2 point = vec2(cos(fold),sin(fold))*(.5*r*P[1])+t*P[2];
      float signal = simplex(point);
      return .5+.5*signal;
    `,
    SymmetricNoise: `
      float wedge = PI/max(1.,P[1]);
      float angle = abs(mod(a+.5*wedge,wedge)-.5*wedge);
      vec2 point = .5*r*P[0]*vec2(cos(angle),sin(angle));
      return octave(point+t*P[2],5.);
    `
  };
})();
