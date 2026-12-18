// Resolve each layer independently, before blending it with other layers.
globalThis.EmberTileShader = `
precision highp float;
varying vec2 uv;
uniform sampler2D currentFrame, previousFrame;
uniform vec2 axes, beamFade;
uniform float method, transition, width;uniform vec2 pixels;

uniform vec2 trailStep;
uniform vec4 trailGrade;
vec3 rawFrame(vec2 p){
 vec3 current=texture2D(currentFrame,p).rgb;
 if(transition<=0.)return current;
 return mix(current,texture2D(previousFrame,p).rgb,transition);
}
vec3 frame(vec2 p){
 vec3 center=rawFrame(p);
 if(trailStep==vec2(0.))return center;
 float sum=center.r*center.r;
 for(int j=-2;j<=2;j++){
  if(j==0)continue;
  vec2 q=p+float(j)*trailStep;
  q=mix(q,fract(q),axes);
  if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.))))continue;
  float v=rawFrame(q).r;
  sum+=v*v;
 }
 float value=4.*(sum*.2+center.g*center.g)*center.b;
 float level=clamp((value-.5)*trailGrade.y+.5,0.,1.);
 float light=clamp(trailGrade.x*pow(level,trailGrade.z),0.,1.);
 return vec3(mix(light,1.-light,trailGrade.w));
}
float random4(vec4 cell){
 vec4 k=fract(cell*vec4(.1031,.11369,.13787,.1099));
 k+=dot(k,k.wzxy+19.19);
 return fract((k.x+k.z)*(k.y+k.w));
}
float plane(vec4 base,vec2 f){
 vec4 dx=vec4(1,0,0,0),dy=vec4(0,1,0,0);
 return mix(mix(random4(base),random4(base+dx),f.x),
            mix(random4(base+dy),random4(base+dx+dy),f.x),f.y);
}
float noise4(vec4 point){
 vec4 base=floor(point),f=smoothstep(0.,1.,fract(point));
 vec4 dz=vec4(0,0,1,0),dw=vec4(0,0,0,1);
 return mix(mix(plane(base,f.xy),plane(base+dz,f.xy),f.z),
            mix(plane(base+dw,f.xy),plane(base+dw+dz,f.xy),f.z),f.w);
}
float torus(vec2 p){
 vec2 angle=p*6.28318530718;
 vec2 x=mix(vec2(6.2831853*p.x,0.),vec2(cos(angle.x),sin(angle.x)),axes.x);
 vec2 y=mix(vec2(6.2831853*p.y,0.),vec2(cos(angle.y),sin(angle.y)),axes.y);
 return noise4(vec4(x,y)*1.6);
}
// Displace the sampling coordinates with a periodic lattice.
float lattice(vec2 p){
 vec2 id=floor(p),f=smoothstep(0.,1.,fract(p));
 vec2 period=mix(vec2(4096.),vec2(6.),axes);
 vec2 a=mod(id,period),b=mod(id+1.,period);
 return mix(mix(random4(vec4(a,0,1)),random4(vec4(b.x,a.y,0,1)),f.x),
            mix(random4(vec4(a.x,b.y,0,1)),random4(vec4(b,0,1)),f.x),f.y);
}
float cellular(vec2 p){
 float nearest=8.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  vec2 id=floor(p)+vec2(float(i),float(j));
  vec2 key=mix(id,mod(id,6.),axes);
  vec2 seed=vec2(random4(vec4(key,0,1)),random4(vec4(key,1,0)));
  nearest=min(nearest,length(id+seed-p));
 }
 return nearest;
}
vec3 crossfade(vec2 pos,float span){
 vec2 dist=min(pos,1.-pos);
 vec2 weight=axes*.5*(1.-smoothstep(vec2(0.),vec2(span),dist));
 vec2 other=1.-pos;
 vec3 first=mix(frame(pos),frame(vec2(other.x,pos.y)),weight.x);
 if(weight.y==0.)return first;
 return mix(first,mix(frame(vec2(pos.x,other.y)),frame(other),weight.x),weight.y);
}
void main(){
 vec2 p=mix(uv,(uv*pixels-.5)/(pixels-1.),axes);
 vec3 intensity;
 if(method==0.)intensity=frame(uv);
 else if(method==1.)intensity=frame(mix(p,abs(p*2.-1.),axes));
 else if(method==2.||method==3.)intensity=frame(p);
 else {
  vec2 warp=vec2(0.);
  if(method==4.)warp=vec2(torus(p),torus(p+.37))-.5;
  if(method==5.)warp=vec2(lattice(6.*p),lattice(6.*p+2.7))-.5;
  if(method==6.)warp=vec2(cellular(6.*p),cellular(6.*p+2.7))-.5;
  vec2 coord=mix(p,fract(p+warp*.09),axes);
  intensity=crossfade(coord,width);
 }
 vec2 fade=mix(vec2(1.),smoothstep(vec2(0.),vec2(width),min(p,1.-p)),beamFade);
 gl_FragColor=vec4(vec3(intensity*fade.x*fade.y),1.);
}`;
