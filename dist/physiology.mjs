import {localTemp,wet,cover,terrain} from './habitat.mjs'
const unit=x=>Math.max(0,Math.min(1,x))
export function stress(p,t){
 const slow=.47*Math.exp(-.075*t-p.fluidity)
 const damage=.009*Math.exp(.12*t-p.stability)
 return {slow,damage,output:1/(1+.36*(slow+damage))}
}
export function exchange(a,h,temp,light,shelter=0,pace=a.pace){
 const p=a.p,water=wet(h),shade=cover[h]
 const local=localTemp(temp,h)
 const history=a.ground?.[h]??local
 const exposure=(1-shelter)*(1-shade)
 const air=local+(history-local)*shelter
 const sun=water?0:light*exposure*(2.5+2*p.pigmentation)*(1-.6*p.shell)
 const fat=p.adipose*a.reserve/a.capacity
 const insulation=1+2.6*p.fur*(water?.19:1)+2*fat+.52*p.shell
 const conduct=Math.max(.11,Math.min(2,p.area/(6*p.mass)*(water?1.72:1)/insulation))
 const tissue=stress(p,a.coreTemp)
 const heat=p.heat*unit(tissue.slow*2)*(a.energy>0?1:0)
 const dryness=water?0:unit(.74+sun*.057-.66*shade-.38*shelter-.43*terrain[h][0])
 const evaporation=p.cooling*dryness*unit(tissue.damage*2)*unit(a.hydration*3)
 const flux=conduct*(air+sun-a.coreTemp)+.29*p.upkeep+.68*pace+heat*6-evaporation*11
 const core=a.coreTemp+flux*.22
 const loss=(.021+.024*pace+.009*dryness*Math.exp(.038*air))*(1-.78*p.seal)+evaporation*.28
 return {core,loss:water?0:loss,heat,evaporation}
}
export function expenditure(p,t,pace){
 const {slow,damage}=stress(p,t)
 return p.upkeep+.68*pace**2*p.drive**.43+.37*slow+.46*damage
}
export function habitatResponse(a,i,temp,light){
 const {g,p}=a
 const e=exchange(a,i,temp,light,0,1)
 const t=stress(p,e.core)
 const [depth,traction,obstacles,rough]=terrain[i]
 const thirst=1-a.hydration
 return g.tractionCue*traction+g.obstacleCue*obstacles+g.depthCue*depth+g.warmingCue*(e.core-a.coreTemp)*.13
  +g.slowingCue*t.slow+g.damageCue*t.damage+g.roughnessCue*rough+g.thirstCue*thirst*(depth-e.loss)
  +cover[i]*1.64*(g.cover*(a.alert+.34)+.35*g.stealth)
}
