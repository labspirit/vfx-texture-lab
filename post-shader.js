/* Filters operate in premultiplied color; output is converted to straight alpha. */
globalThis.EmberPostShader = `precision highp float;
varying vec2 uv;uniform sampler2D src;
uniform vec4 stops[8];uniform float stopCount;uniform vec2 resolution;
uniform vec4 fx1,fx2,fx3;
uniform vec2 directional,tileAxes,repetitions;
uniform float edgeFade,tileLock,imageAlpha;
uniform float blur,bloom,sharp,mask,gradient,channel,bypass,opaque,seamless,blendWidth;
vec3 bandsAt(vec2 p){if(seamless>.5)p=mix(p,fract(p),tileAxes);return texture2D(src,clamp(p,.0001,.9999)).rgb;}
float val(vec2 p){return bandsAt(p).g;}
vec3 color(float v){if(gradient<.5)return vec3(1.);vec3 result=stops[0].rgb;for(int i=1;i<8;i++){if(float(i)<stopCount){float t=clamp((v-stops[i-1].w)/max(.0001,stops[i].w-stops[i-1].w),0.,1.);result=mix(result,stops[i].rgb,t);}}return result;}
#ifdef NO_EFFECTS
vec4 samplePost(vec2 q){
 vec3 v=bandsAt(q);
 return vec4(vec3(color(v.r).r,color(v.g).g,color(v.b).b)*v,imageAlpha>.5?texture2D(src,q).a:max(v.r,max(v.g,v.b)));
}
#else
float gaussian(vec2 p,float radius){vec2 d=vec2(radius,0.)/resolution,dy=vec2(0.,radius)/resolution;return (val(p)*4.+2.*(val(p+d)+val(p-d)+val(p+dy)+val(p-dy))+val(p+d+dy)+val(p+d-dy)+val(p-d+dy)+val(p-d-dy))/16.;}
float sobel(vec2 p){vec2 d=vec2(1.,0.)/resolution,dy=vec2(0.,1.)/resolution;float a=val(p-d-dy),b=val(p-dy),c=val(p+d-dy),e=val(p-d),f=val(p+d),g=val(p-d+dy),h=val(p+dy),i=val(p+d+dy);return length(vec2(-a-2.*e-g+c+2.*f+i,-a-2.*b-c+g+2.*h+i));}
vec2 mapped(vec2 p){if(bypass>.5)return p;if(fx2.z>.5)p=abs(p-.5)*2.;vec2 z=p-.5;float r=length(z),a=atan(z.y,z.x);if(abs(fx3.x)>.001)a+=fx3.x*(1.-smoothstep(0.,.75,r))*3.;if(fx2.y>1.){float sector=6.2831853/fx2.y;a=abs(mod(a,sector)-sector*.5);}p=vec2(cos(a),sin(a))*r+.5;if(fx1.x>1.)p=(floor(p*(resolution/fx1.x))+.5)/(resolution/fx1.x);return p;}
float softened(vec2 p){return blur>.001?gaussian(p,blur):val(p);}
float directionalBlur(vec2 p){vec2 d=vec2(cos(directional.y),sin(directional.y))*directional.x/resolution;float v=0.;for(int i=0;i<13;i++)v+=softened(p+d*(float(i)/12.-.5));return v/13.;}
float filtered(vec2 p){float v=val(p);if(bypass>.5)return v;v=directional.x>.001?directionalBlur(p):softened(p);if(sharp>.001)v=clamp(v+(v-gaussian(p,1.5))*sharp*3.,0.,1.);if(bloom>.001)v=clamp(v+gaussian(p,3.+bloom*4.)*bloom*.9,0.,1.);if(fx3.y>.001)v=clamp(sobel(p)*fx3.y,0.,1.);if(fx3.z>1.){float levels=max(1.,floor(fx3.z)-1.);v=floor(clamp(v,0.,1.)*levels+.5)/levels;}return clamp(v,0.,1.);}
vec4 samplePost(vec2 q){vec2 p=mapped(q);float v=filtered(p);float vr=v,vb=v;if(bypass<.5&&fx1.y>.001){vec2 d=vec2(fx1.y/resolution.x,0.);vr=filtered(p+d);vb=filtered(p-d);}vec3 bands=bandsAt(p);vr=clamp(vr+(bands.r-bands.g),0.,1.);vb=clamp(vb+(bands.b-bands.g),0.,1.);float a=max(v,max(vr,vb));if(imageAlpha>.5)a=max(a,texture2D(src,p).a+v-bands.g);vec3 premul=vec3(color(vr).r*vr,color(v).g*v,color(vb).b*vb);if(bypass<.5){float attenuation=1.-fx1.z*smoothstep(.15,.7,length(q-.5));if(fx2.x>.001)attenuation*=1.-fx2.x*(1.-step(1.,mod(floor(q.y*min(resolution.y,512.)),3.)));if(mask>.5)attenuation*=1.-smoothstep(.32,.68,length(q-.5));premul*=attenuation;a*=attenuation;}return vec4(premul,a);}
#endif
void main(){
 vec4 result;
 if(seamless>.5){
  // Use exact pixel indices so both edge samples coincide even at thumbnail sizes.
  vec2 domain=tileLock>.5?gl_FragCoord.xy/resolution:mod(floor(gl_FragCoord.xy),resolution-1.)/(resolution-1.);
  vec2 p=mix(uv,fract((domain-.5)*repetitions+.5),tileAxes);
  vec2 distanceToEdge=min(p,1.-p);
  vec2 other=1.-p;
  vec2 seamWidth=min(vec2(blendWidth),2.*repetitions/resolution);
  vec2 w=tileAxes*.5*(1.-smoothstep(vec2(0.),seamWidth,distanceToEdge));
  if(tileLock>1.5)w=vec2(0.);
  result=samplePost(p);
  if(w.x>0.)result=mix(result,samplePost(vec2(other.x,p.y)),w.x);
  if(w.y>0.){
   vec4 row=samplePost(vec2(p.x,other.y));
   if(w.x>0.)row=mix(row,samplePost(other),w.x);
   result=mix(result,row,w.y);
  }
  if(edgeFade>0.){
   vec2 fade=mix(vec2(1.),smoothstep(vec2(0.),vec2(edgeFade),distanceToEdge),tileAxes);
   result*=fade.x*fade.y;
  }
 }else result=samplePost(uv);
 float alpha=clamp(result.a,0.,1.);
 vec3 rgb=alpha>.00001?clamp(result.rgb/alpha,0.,1.):vec3(0.);
 if(channel==1.){rgb=vec3(alpha);alpha=1.;}
 else if(channel>=3.){
  if(channel>=4.)rgb=vec3(channel==4.?rgb.r:channel==5.?rgb.g:rgb.b);
  alpha=1.;
 }else if(channel==2.||opaque>.5){rgb=result.rgb;alpha=1.;}
 gl_FragColor=vec4(rgb,alpha);
}`;
