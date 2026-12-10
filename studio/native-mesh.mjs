// Decode the MVM1 indexed mesh carried by a maxvfx-project JSON asset.
export function readEmbeddedMesh(encoded){
  if(typeof encoded!=='string'||encoded.length>16e6)throw Error('내장 메시 크기 또는 형식');
  const raw=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  const view=new DataView(raw.buffer);
  if(raw.length<16||view.getUint32(0)!==0x4d564d31)throw Error('MVM1 헤더');
  const vertices=view.getUint32(4,true),indices=view.getUint32(8,true),flags=view.getUint32(12,true);
  const uvStart=16+vertices*12,indexStart=uvStart+vertices*(8+(flags&1?4:0)+(flags&2?4:0));
  if(flags>3||!vertices||!indices||indices%3||indices>600000||indexStart+indices*4!==raw.length)throw Error('내장 메시 버퍼 길이');
  const pos=[],uv=[],normal=[],color=[];
  for(let i=0;i<indices;i++){
    const vertex=view.getUint32(indexStart+i*4,true);
    if(vertex>=vertices)throw Error('내장 메시 정점 번호');
    for(let axis=0;axis<3;axis++)pos.push(view.getFloat32(16+12*vertex+axis*4,true));
    for(let axis=0;axis<2;axis++)uv.push(view.getFloat32(uvStart+8*vertex+axis*4,true));
    if(flags&1)for(let c=0;c<4;c++)color.push(raw[uvStart+8*vertices+4*vertex+c]/255);
    if(i%3===2){
      const end=pos.length,a=pos.slice(end-9,end-6),b=pos.slice(end-6,end-3),c=pos.slice(end-3);
      const u=b.map((v,k)=>v-a[k]),v=c.map((n,k)=>n-a[k]);
      const face=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      const length=Math.hypot(...face)||1,n=face.map(v=>v/length);normal.push(...n,...n,...n);
    }
  }
  return {pos,uv,normal,...(color.length?{color}:{})};
}
