// Compare the join with interior one-pixel steps. A high-frequency texture can
// legitimately have very different first and last texel centres.
export function seams(pixels,w,h){
  const result=[];
  function check(length,lines,stride,advance){
    if(length<3)return false;
    const lineStep=Math.max(1,Math.floor(lines/512));
    function difference(x,y){
      let sum=0,n=0;
      for(let i=0;i<lines;i+=lineStep){
        const a=i*advance+x*stride,b=i*advance+y*stride;
        const alpha=pixels[a+3],beta=pixels[b+3];
        let delta=Math.abs(alpha-beta);
        for(let c=0;c<3;c++)delta=Math.max(delta,Math.abs(pixels[a+c]*alpha-pixels[b+c]*beta)/255);
        sum+=delta;n++;
      }
      return sum/n;
    }
    const join=difference(0,length-1);
    if(join<6)return false;
    const internal=[];
    for(let j=1;j<length;j+=Math.max(1,Math.floor(length/96)))internal.push(difference(j-1,j));
    internal.sort((a,b)=>a-b);
    const typical=internal[Math.floor(internal.length*.95)];
    return join>typical*1.5+4;
  }
  if(check(w,h,4,4*w))result.push('가로');
  if(check(h,w,4*w,4))result.push('세로');
  return result;
}
