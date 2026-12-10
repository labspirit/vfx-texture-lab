const link=(from,to,input)=>({id:from+'-'+to+'-'+input,from,to,input});
export function fixtureGraph(){
  return {format:'maxvfx-project',version:7,name:'효과 노드 검사',assets:[{id:'fx',name:'Animated',kind:'texture',generator:'graph.texture',graph:{
    nodes:[{id:'source',op:'gen',gen:'tex.rays',x:0,y:0,params:{count:7}},{id:'spread',op:'scatter',params:{layout:'grid',cols:3,rows:2,size:.23,seed:21}},
      {id:'sweep',op:'shine',params:{profile:'double',angle:-27,output:'light'}},{id:'clock',op:'time',params:{mode:'pingpong',speed:2,offset:.13}},
      {id:'out',op:'output',params:{}}],
    links:[link('source','spread','in'),link('spread','sweep','in'),link('source','sweep','mask'),link('sweep','clock','in'),link('clock','out','in')]
  },anim:{tracks:[{id:'anim',target:'node:sweep',key:'intensity',keys:[{t:0,v:.6,ease:'linear'},{t:1,v:3,ease:'smooth'}]}]}}]};
}
