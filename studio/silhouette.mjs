// Extrude occupied cells of an alpha mask. Shared boundaries have no side faces.
export function silhouette(pixels,size,cutoff,thickness){
  const pos=[],normal=[],uv=[],z=thickness/2;
  const filled=(x,y)=>x>=0&&x<size&&y>=0&&y<size&&pixels[(y*size+x)*4+3]>cutoff;
  function quad(corners,n){
    for(const i of [0,1,2,0,2,3]){
      const [px,py,pz]=corners[i];pos.push(px,py,pz);normal.push(...n);uv.push((px+1)/2,(py+1)/2);
    }
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    if(!filled(x,y))continue;
    const l=x*2/size-1,r=(x+1)*2/size-1,t=1-y*2/size,b=1-(y+1)*2/size;
    const front=[[l,b,z],[r,b,z],[r,t,z],[l,t,z]],back=front.map(([x,y])=>[x,y,-z]);
    quad(front,[0,0,1]);quad([...back].reverse(),[0,0,-1]);
    for(const [i,dx,dy] of [[0,0,1],[1,1,0],[2,0,-1],[3,-1,0]]){
      if(filled(x+dx,y+dy))continue;
      const j=(i+1)%4;quad([back[i],back[j],front[j],front[i]],[dx,-dy,0]);
    }
  }
  if(!pos.length)throw Error('임계값보다 밝은 알파가 없습니다. 임계값을 낮추세요.');
  return {pos,normal,uv};
}
