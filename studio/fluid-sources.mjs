export function readSources(list=[]){
  if(!Array.isArray(list)||list.length>7)throw Error('추가 방출기는 7개까지 지정할 수 있습니다.');
  return list.map(e=>{
    for(const [k,lo,hi] of [['x',0,1],['y',0,1],['z',0,1],['radius',.01,.4],['amount',0,4],['start',0,1],['end',0,1]]){
      if(!Number.isFinite(e?.[k])||e[k]<lo||e[k]>hi)throw Error('방출기 설정 범위를 확인하세요.');
    }
    if(e.start>e.end||!['continuous','orbit','burst'].includes(e.mode))throw Error('방출 시간 또는 방식이 잘못되었습니다.');
    return {...e};
  });
}
export function sourcesAt(cfg,tick,phase){
  const primary={x:cfg.sourceX,y:cfg.sourceY,z:.5,radius:cfg.radius,mode:cfg.emission,amount:1,start:0,end:1};
  return [primary,...(cfg.sources||[])].flatMap((e,i)=>{
    const t=Math.min(1,tick/72);
    if(t<e.start||t>e.end||e.mode==='burst'&&t>e.start+.19||!e.amount)return [];
    const orbit=e.mode==='orbit'?.17:0;
    return [{...e,x:e.x+orbit*Math.sin(phase+i),z:e.z+orbit*Math.cos(phase+i)}];
  });
}
