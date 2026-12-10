// Node ports are part of the .mvfx format. The inspector uses the same catalog as the evaluator.
const mesh='mesh', spline='spline', axis=['x','y','z'];
const catalog={};
function node(id,label,out,inputs,fields={}){
  catalog['m.'+id]={label,out,inputs,fields};
}
const curve=(id,label,fields)=>node(id,label,spline,{},{...fields,steps:6,plane:id==='helix'?['xz','xy','yz']:['xy','xz','yz']});
curve('line','라인',{steps:6});
curve('rect','사각형',{length:1,width:1,corner:0});
curve('circle','원',{radius:.5});
curve('ellipse','타원',{length:1,width:.6,outline:false,thickness:.05});
curve('arc','호',{radius:1,from:0,to:180,pie:false,reverse:false});
curve('donut','도넛',{r1:.6,r2:.4});
curve('ngon','정다각형',{radius:.5,sides:6,circum:false,corner:0,circular:false});
curve('star','별',{r1:.6,r2:.3,points:6,distortion:0,fillet1:0,fillet2:0});
curve('helix','나선',{r1:.6,r2:.6,height:1,turns:3,bias:0,cw:false});
curve('egg','달걀',{length:1,width:.7});
node('sxform','스플라인 변형',spline,{in:spline},{mx:0,my:0,mz:0,rot:0,sx:1,sy:1,reverse:false,plane:['keep','xy','xz','yz']});
node('attach','스플라인 연결',spline,{a:spline,b:spline,c:spline,d:spline});
node('fillet','모깎기 · 모따기',spline,{in:spline},{mode:['fillet','chamfer'],radius:.1});
node('normalize','균등 분할',spline,{in:spline},{seg:.1});
node('extrude','돌출',mesh,{in:spline},{amount:.3,segments:1,capStart:true,capEnd:true});
node('lathe','회전체',mesh,{in:spline},{degrees:360,segments:16,direction:['y','x','z'],align:['min','pivot','center','max'],axisOffset:0,axisAngle:0});
node('renderable','튜브 · 사각 단면',mesh,{in:spline},{mode:['radial','rect'],thickness:.1,sides:12,length:.1,width:.1,angle:0,cap:true});
node('loft','로프트',mesh,{path:spline,shape:spline,shape2:spline},{pathSteps:5,shapeSteps:5,shapeRot:0,shapeMirror:false,shape2At:1,dTwist:false,twistAmt:360,dScale:false,scaleX:'0:1,1:1',scaleSym:true,scaleY:'0:1,1:1'});
node('sweep','스윕',mesh,{path:spline,shape:spline},{section:['bar','cylinder','pipe','tube','angle','channel','tee','flange','half','quarter'],length:.2,width:.2,radius:.1,thickness:.03,angle:0,offX:0,offY:0,pathSteps:5,secSteps:4,mirrorXZ:false,mirrorXY:false});
node('gen','메시 생성',mesh,{}, {width:2,height:2,depth:2,radius:.32,segAround:32,seed:21});
node('xform','메시 변형',mesh,{in:mesh},{mx:0,my:0,mz:0,rx:0,ry:0,rz:0,s:1,sx:1,sy:1,sz:1});
node('bend','벤드',mesh,{in:mesh},{m_bendAngle:90,m_bendAxis:['z','x','y'],m_bendDir:['y','x','z']});
node('twist','비틀기',mesh,{in:mesh},{m_twistAngle:180,m_twistAxis:['y','x','z'],m_twistMode:['start','center'],m_twistBias:0});
node('taper','테이퍼',mesh,{in:mesh},{m_taperAmount:-.5,m_taperAxis:['y','x','z'],m_taperBias:0});
node('profile','반경 프로파일',mesh,{in:mesh},{m_profAxis:['y','x','z'],m_prof0:1,m_prof1:1,m_prof2:1,m_prof3:1,m_profSmooth:1});
node('wave','웨이브',mesh,{in:mesh},{m_waveAxis:axis,m_waveDir:['y','z','x'],m_waveAmp:.1,m_waveCycles:2,m_wavePhase:0});
node('noise','표면 노이즈',mesh,{in:mesh},{m_noiseScale:.5,m_noiseX:.05,m_noiseY:.05,m_noiseZ:.05,m_noiseSeed:1,m_noiseFractal:true});
node('alpha','정점 알파',mesh,{in:mesh},{m_aMode:['u','v','border','axisX','axisY','axisZ','radial','off'],m_aStart:.15,m_aEnd:.15,m_aPower:1,m_aStrength:1,m_aInvert:false,m_aCurve:false,m_aCurveU:'0:1,1:1',m_aCurveV:'0:1,1:1'});
node('fracture','파괴 · 조각',mesh,{in:mesh},{pattern:['voronoi','uniform','radial','slice','brick','wood'],count:16,rings:4,spokes:12,cols:6,rows:4,layers:1,splinter:4,seed:1,mode:['auto','volume','surface'],focus:0,ix:0,iy:0,iz:0,stX:1,stY:1,stZ:1,innerColor:'#ffffff',innerUV:1,gap:0,explode:0});
node('normal','법선',mesh,{in:mesh},{flip:true});
node('mirror','미러',mesh,{in:mesh},{axis,offset:0,copy:true});
node('shell','셸',mesh,{in:mesh},{outer:.05,inner:0});
node('uvw','UVW 매핑',mesh,{in:mesh},{type:['cyl','planar','sph','box','radial'],axis:['y','x','z'],fit:true,width:1,height:1,length:1,uTile:1,vTile:1,flipU:false,flipV:false,rot:0,biasU:0,biasV:0});
node('merge','메시 합치기',mesh,{a:mesh,b:mesh,c:mesh,d:mesh});
node('boolean','불리언',mesh,{a:mesh,b:mesh},{op:['subtract','union','intersect']});
node('output','최종 메시',mesh,{in:mesh});
export const meshOps=Object.freeze(catalog);
export function nodeParams(n){
  const out={...n.params};
  for(const [key,base] of Object.entries(meshOps[n.op].fields)){
    const v=out[key];
    if(Array.isArray(base)){out[key]=base.includes(v)?v:base[0];}
    else if(typeof base==='number')out[key]=Number.isFinite(v)?Math.max(-100000,Math.min(100000,v)):base;
    else out[key]=typeof v===typeof base?v:base;
  }
  return out;
}
export function checkMeshLinks(graph){
  if(!graph?.nodes?.length||graph.nodes.length>64||!Array.isArray(graph.links)||graph.links.length>256)throw Error('메시 그래프 크기 또는 형식');
  const byId=new Map(graph.nodes.map(n=>[n.id,n])),used=new Set(),visiting=new Set(),done=new Set();
  if(graph.nodes.some(n=>!n.id||typeof n.id!=='string'||!Object.hasOwn(meshOps,n.op))||byId.size!==graph.nodes.length)throw Error('알 수 없거나 중복된 메시 노드');
  for(const l of graph.links){
    const src=byId.get(l.from),dst=byId.get(l.to),key=JSON.stringify([l.to,l.input]);
    if(!src||!dst||src.op==='m.output'||!meshOps[src.op].out||meshOps[dst.op].inputs[l.input]!==meshOps[src.op].out||used.has(key))throw Error('소켓 종류 또는 연결이 잘못되었습니다.');
    used.add(key);
  }
  function visit(id){
    if(done.has(id))return;if(visiting.has(id))throw Error('순환 연결입니다.');
    visiting.add(id);for(const link of graph.links)if(link.to===id)visit(link.from);
    visiting.delete(id);done.add(id);
  }
  for(const n of graph.nodes)visit(n.id);
}
