import {bound} from './genome.mjs'
export const foods=['Grass','Fruit','Prey','Carrion','Algae','Seeds','Roots','Fungi','Toxic blooms']
export const palette=['#a1ee7f','#ffc953','#ff8e78','#c6a1ff','#6ae6e0','#efda90','#ffa577','#e1a3c6','#df74ff']
export const portions=[16,22,0,0,18,19,24,18,29]
export const growth=[1,1,1,1,1.2,.91,.8,1.06,.9]
export function crop(h,r){
 if(h===2||h===7)return 4
 const k=r()
 if(k<(h===5?.22:.09))return 8
 if(k<(h===5?.55:h===1?.4:.14))return 7
 if(k<(h===4?.44:h===5?.64:.31))return 6
 if(k<(h===3?.76:h===5?.74:.55))return 5
 return 0
}
export function provision(p,r){
 const k=p.tier===undefined?p.kind:1
 p.kind=k
 p.hardness=bound([.09,.12,0,0,.03,.56,.39,.07,.09][k]+.45*(r()-.5))
 p.anchor=bound((k===6?.52:k===1?.17:.08)+.3*(r()-.5))
 p.water=bound((k===4?.98:k===5?.14:.5)+.45*(r()-.5))
 p.protein=bound((k===7?.65:k===5?.54:.35)+.23*(r()-.5))
 p.fiber=bound((k===0||k===6?.62:.23)+.36*(r()-.5))
 p.dose=k===8?.48+r()*.82:0
 p.energy=(portions[k]+(p.tier||0)*7)*(.85+.3*r())
 p.bulk=.76+.46*r()
 return p
}
export function harvest(a,b){
 const p=a.p
 const crushing=p.molars+.31*p.rigid+.39*p.force
 const pull=p.grip+.45*p.force+.2*p.mass**.3
 const access=1/(1+1.66*Math.max(0,b.hardness*b.bulk-crushing)+1.44*Math.max(0,b.anchor-pull))
 const available=b.energy*access
 const yieldRate=p.plantYield*(.85+.38*p.fiber*b.fiber+.16*p.gills*b.water+.35*crushing*b.hardness)+.42*b.protein*p.detox*p.plantYield
 return available*bound(yieldRate*(1-.15*b.fiber*(1-p.fiber)),.04,1)
}
export const poisonRisk=(p,dose=1)=>1-Math.exp(-1.45*dose*(1-p.resistance)**2/Math.max(.56,p.mass**.42))
export const preference=(a,k)=>Math.max(-1,Math.min(1,a.p.palate[k]*.76+a.taste[k]*.68))
export function forageValue(a,b){
 const benefit=harvest(a,b)*(1+.41*(1-a.hydration)*b.water+.35*(1-a.nutrients)*b.protein)
 return benefit-poisonRisk(a.p,b.dose)*(a.energy<24?4:16)-b.anchor*(1-a.p.grip)
}
export function diet(a){
 const total=a.intake.reduce((s,t)=>s+t,0)
 if(!total)return 'Unfed'
 const meat=(a.intake[2]+a.intake[3])/total
 if(a.decayed/total>=.4&&a.rotMeals>=2)return 'Rot specialist'
 if(a.intake[3]/total>=.6)return 'Scavenger'
 if(meat>=.8)return 'Carnivore'
 for(const i of [1,4,5,6,7,8])if(a.intake[i]>=total*.6)return ({1:'Fruit',4:'Algae',5:'Seed',6:'Root',7:'Fungus',8:'Toxic bloom'})[i]+' specialist'
 return meat<=.2?'Herbivore':'Omnivore'
}
export function processing(p,b){
 return .46*b.fiber*b.bulk/(.42+p.fiber+p.molars)+(b.hardness*b.bulk/(.34+p.molars+.31*p.rigid+.39*p.force)+b.anchor/(.6+p.grip))*.83
}

export const edible=a=>a.p.construction+Math.max(0,a.energy)+a.reserve
export const biteSize=p=>32+19*p.fangs+12*p.enzyme
const recovery=(p,c)=>p.meatYield*(1-c.rot*.68*(1-p.detox))
export const portion=(a,c)=>Math.min(biteSize(a.p),c.energy,Math.max(0,145-a.energy)/recovery(a.p,c))
export const carrionGain=(a,c)=>portion(a,c)*recovery(a.p,c)
export const infection=(p,c)=>(.03+.92*c.rot**1.4)*(1-p.detox)**2
export const killShare=.66
