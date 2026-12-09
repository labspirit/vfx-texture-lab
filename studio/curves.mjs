export const eases={linear:'선형',smooth:'부드럽게',step:'계단',in:'가속',out:'감속',inExpo:'지수 가속',outExpo:'지수 감속',outBack:'오버슈트',outElastic:'탄성',outBounce:'바운스'};
export function eased(t,mode){
  if(t<=0||t>=1)return t;
  switch(mode){
    case 'step':return 0;case 'smooth':return t*t*(3-2*t);case 'in':return t*t;case 'out':return 1-(1-t)**2;
    case 'inExpo':return (2**(10*t)-1)/1023;case 'outExpo':return 1-(2**(10*(1-t))-1)/1023;case 'outBack':return 1+2.70158*(t-1)**3+1.70158*(t-1)**2;
    case 'outElastic':return 2**(-10*t)*Math.sin((10*t-.75)*2*Math.PI/3)+1;
    case 'outBounce':{let x=t;if(x<1/2.75)return 7.5625*x*x;if(x<2/2.75){x-=1.5/2.75;return 7.5625*x*x+.75;}if(x<2.5/2.75){x-=2.25/2.75;return 7.5625*x*x+.9375;}x-=2.625/2.75;return 7.5625*x*x+.984375;}
    default:return t;
  }
}
export function evaluate(track,t){
  if(track.muted||!track.keys.length)return track.value;
  const keys=track.keys;if(t<=keys[0][0])return keys[0][1];
  for(let i=1;i<keys.length;i++)if(t<=keys[i][0]){
    const [left,a,mode]=keys[i-1],[right,b]=keys[i],f=eased((t-left)/(right-left),mode||track.interpolation||'linear');
    if(typeof a==='string')return '#'+[1,3,5].map(k=>{const v=parseInt(a.slice(k,k+2),16),w=parseInt(b.slice(k,k+2),16);return Math.max(0,Math.min(255,Math.round(v+f*(w-v)))).toString(16).padStart(2,'0');}).join('');
    return a+f*(b-a);
  }
  return keys.at(-1)[1];
}
export function colorAt(state,time){return state.colorTrack?evaluate({...state.colorTrack,value:state.color},time):state.color;}
