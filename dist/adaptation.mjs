import {bound as clip,expression,combine,materials,initialGenome} from './genome.mjs'
const zero=()=>materials.map(()=>0)
const pos=x=>Math.max(0,x)
export const standard={temp:18,light:.5,supply:.5,budget:48}
const mag=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const origin=(x,y,z,parent,size)=>({x,y,z,parent,size,state:zero()})
const axes=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]
export function developBody(genome,env=standard,limit=32){
 const core=origin(0,0,0,-1,1),cells=[core],pattern=combine(genome,'pattern')
 let remaining=env.budget*.38,capped=false
 for(let age=0;age<9;age++){
  const next=cells.map((c,i)=>expression(genome,env,c,cells.filter((b,j)=>i!==j&&(b.parent===i||c.parent===j)),c.state,age))
  for(const [i,c] of cells.entries())c.state=next[i]
  const buds=[]
  for(const [index,c] of cells.entries()){
   const s=c.state
   const growth=2.2*s[0]+.52*Math.abs(s[1])+.42*Math.abs(s[17])+.6*pos(s[12])+.36*pos(s[20])+.23*pos(s[21])
   if(s[4]<-.85&&index>0&&!cells.some(q=>q.parent===index)){c.lost=true;continue}
   if(growth<.19+.16*age||age===8||age<Math.floor(pos(-s[21])*3))continue
   let best=-Infinity,bud
   for(const [dx,dy,dz] of axes){
    const size=clip(c.size*(.72+.2*s[18]+.16*s[0]),.24,.92)
    const d=(c.size+size)*.46
    const t=origin(c.x+dx*d,c.y+dy*d,c.z+dz*d,index,size)
    if(cells.some(q=>q!==c&&mag(q,t)<.42*(t.size+q.size)))continue
    const score=dy*(s[17]+.54*s[1])+.3*dx+Math.abs(dz)*s[12]+.4*Math.sin(index*5+dx+3*dy+6*dz+age*1.7)+.43*(dx*c.x+dy*c.y+dz*c.z)
    if(score>best){best=score;bud=t}
   }
   if(bud)buds.push(bud)
  }
  for(const t of buds){
   if(cells.length>=limit){capped=true;break}
   const cost=.85+2*t.size**3
   if(remaining<cost||cells.some((c,i)=>i!==t.parent&&mag(c,t)<.4*(c.size+t.size)))continue
   cells.push(t);remaining-=cost
  }
  for(let i=cells.length-1;i>0;i--)if(cells[i].lost){
   cells.splice(i,1);for(const c of cells)if(c.parent>i)c.parent--
  }
  if(age>=3&&!buds.length&&cells.length===1)break
 }
 const hue=(193+pattern[0]*144+core.state[13]*169+87*core.state[0]+72*core.state[2]+41*core.state[9]+3600)%360
 const pigment=[hue,...pattern.slice(1).map((v,k)=>clip(.5+.45*v+.5*core.state[(k*3+1)%materials.length]))]
 for(const [i,c] of cells.entries()){
  const s=c.state
  c.size*=clip(1+s[18]*.6+.23*s[1],.46,1.94)
  c.x*=1+.54*s[1];c.y*=1+.46*s[20];c.z*=1+.33*s[12]
  if(i)c.y+=s[17]*Math.abs(c.x)*.36
  const factor=1+.48*s[1]
  c.rx=.5*c.size*factor;c.ry=.5*c.size*(1+.36*s[20])/Math.sqrt(factor);c.rz=.5*c.size*(1+.35*s[12])/Math.sqrt(factor)
  c.volume=8*c.rx*c.ry*c.rz
  c.area=8*(c.rx*c.ry+c.rx*c.rz+c.ry*c.rz)*(1-.07*Math.min(5,cells.filter(q=>q.parent===i||c.parent===cells.indexOf(q)).length))
  c.mass=c.volume*(1+.32*s[2]+.1*s[14])
  c.rigid=clip(.27+.76*s[2]);c.elastic=clip(.46+.5*s[3]);c.force=clip(.46+.5*s[5]+.11*s[3])
  c.grip=clip(.16+.75*s[4]+.32*Math.abs(s[17]))
  c.filament=clip(pos(s[8])*(.72+pos(s[12]))+.18*pos(s[12]))
  c.light=clip(.36+.59*s[6]+.17*s[19])
  c.link=clip(.47+.53*s[7]);c.hue=hue
  c.role=s.map((v,i)=>[Math.abs(v),i]).sort((a,b)=>b[0]-a[0])[0][1]
 }
 Object.assign(core,{pattern:pigment,palate:combine(genome,'taste'),capped})
 return cells
}
export const founder=()=>developBody(initialGenome())
export function transmission(body,block=''){
 if(block==='sense'||block==='relay'||block==='motor')return 0
 let total=0
 const path=[]
 for(const [i,c] of body.entries()){
  const motor=c.force*(.4+.6*c.link)
  path[i]=c.parent<0?motor:.45*motor+.55*c.link*path[c.parent]
  total+=c.light*path[i]*c.area
 }
 return total/body.reduce((s,t)=>s+t.area,0)
}
export const organs=c=>{
 const s=c.state
 return [c.rigid>.51&&'Rigid tissue',c.rigid>.42&&c.grip>.31&&'Curved tip',c.force>.65&&'Contractile tissue',c.filament>.18&&'Filaments',s[12]>.25&&'Branches',c.light>.55&&'Light receptors',s[19]>.28&&'Low-light sensitivity',s[11]>.26&&'Chemical binding',s[10]>.26&&'Permeable tissue',s[9]>.26&&'Secretory tissue',s[14]>.26&&'Energy stores',c.link>.66&&'Signal relay',c.elastic>.68&&'Elastic tissue',c.grip>.38&&'Adhesion'].filter(Boolean)
}
export const newOrgans=['Rigid tissue','Curved tip','Contractile tissue','Filaments','Branches','Light receptors','Low-light sensitivity','Chemical binding','Permeable tissue','Secretory tissue','Energy stores','Signal relay','Elastic tissue','Adhesion']
export function phenotype(body){
 const n=body.length,root=body[0],s=root.state
 const sum=f=>body.reduce((v,c)=>v+f(c),0),max=f=>Math.max(...body.map(f))
 const mass=sum(c=>c.mass),area=sum(c=>c.area),mean=f=>sum(c=>f(c)*c.volume)/sum(c=>c.volume)
 const width=max(c=>c.z+c.rz)+max(c=>c.rz-c.z)
 const length=max(c=>c.x+c.rx)+max(c=>c.rx-c.x)
 const vertical=max(c=>c.y+c.ry)+max(c=>c.ry-c.y)
 const rigid=mean(c=>c.rigid),elastic=mean(c=>c.elastic),force=mean(c=>c.force),sensors=transmission(body)
 const tip=max(c=>c.rigid*(.36+c.grip+.38*Math.abs(c.state[17]))/(.55+c.ry))
 const grip=clip((max(c=>c.grip)-.16)*1.42)
 const storage=pos(mean(c=>c.state[14])),fur=mean(c=>c.filament),scales=clip((rigid-.27)*1.67)
 const plume=fur*pos(s[12]),shell=scales*clip(1-elastic)
 const adipose=clip(.57*storage+.86*pos(mean(c=>c.state[24])))
 const seal=clip(.63*shell+.25*scales+.83*pos(mean(c=>c.state[25]))-.33*mean(c=>c.state[10]))
 const heat=clip(pos(mean(c=>c.state[26]))+.33*pos(s[15]))
 const pigmentation=clip(.5+.5*mean(c=>c.state[13]))
 const fluidity=mean(c=>1.68*c.state[22]-.93*c.state[23]+.47*c.state[3])
 const stability=mean(c=>2.1*c.state[23]-1.3*c.state[22]+.5*c.state[2])
 const lowLight=pos(s[19]),motion=clip((sensors-.115)*3+pos(s[7])*.32)
 const legs=clip(.73*(vertical-1)+.9*pos(s[20])+.4*pos(s[5]))
 const pads=clip((width-.9)*.31+elastic-.5)
 const stride=clip(legs*(.35+rigid+force)*(1-.45*grip))
 const fins=clip(.55*(width-1)+elastic-.46+.16*pos(s[12]))
 const cooling=clip((area/(6*mass)-1)*.35+pos(-s[8])*.6+.96*pos(mean(c=>c.state[27])))
 const gills=clip(pos(s[10])*(1+fins))
 const detox=clip(pos(s[11])+.31*pos(s[9])),resistance=clip(.92*pos(s[11])+.32*pos(-s[10]))
 const enzyme=clip(pos(s[9])*1.23+.38*pos(s[15]))
 const fangs=clip((tip-.134)*1.54)
 const molars=clip(1.6*(rigid-.27)+pads*.43-.37*grip)
 const fiber=clip(pos(-s[9])+.47*pos(s[10]))
 const claw=clip(grip*(.5+rigid)+pos(mean(c=>c.state[17]))*rigid)
 const focus=clip(motion*(.53+.55*fangs)+.56*pos(s[6]))
 const scent=clip(.82*pos(mean(c=>c.state[11]))+.61*pos(s[7])+.33*pos(s[9])+.2*pos(s[10]))
 const allocation=clip(1.22*enzyme+.63*fangs+.19*claw+.08*detox-.25*fiber-.15*molars)
 const plantYield=clip((.97+.22*fiber-.09*resistance)*(1-allocation)**3.4,.045,1.19)
 const meatYield=clip(.18+.91*enzyme+.78*detox+.54*fangs+.17*claw-.27*molars,.04,1)
 const drive=mean(c=>c.force/.46*c.size**.4)*mass**.64
 const speed=2.52*(drive/mass)**.54*(length/width)**.12/(1+.18*shell+.1*adipose+.055*claw+.11*fur+.08*scales)
 const coat=.36+.8*fur+.16*scales
 const leak=area/(6*mass*(.64+coat+.4*storage))
 const attack=clip((1.34*enzyme+1.64*fangs+.72*claw+.18*grip+.39*pos(s[5]))*(.7+.65*force)*mass**.17,0,5)
 const armor=.64+.51*mass**.62+.69*scales+.51*shell+.15*fur
 const sight=clip(3.5+18*sensors,3,12)
 const height=clip(.61*vertical+.49*legs+.58*pos(s[20])+pos(s[1])*.5,.39,3.7)
 const brood=pos(-s[16]),investment=clip(24+8*s[16],15,33)
 const construction=3.3*mass+.57*(n-1)+.6*scales+.83*adipose+.75*shell+.43*fur
 const mature=clip(3.7+.6*construction+.42*investment/24+1.35*s[16],3,18)
 const cycle=clip(1.12+investment*.131+.083*construction,2.8,11)
 const upkeep=1.06+.56*mass**.63+.22*area/6+.05*(n-1)**.5+mean(c=>c.state.reduce((v,k)=>v+k*k*.145,0))+.22*enzyme+.13*detox+.07*focus+.05*scent+.13*heat+.08*seal+.06*cooling+.09*adipose
 const [hue,build,crest,tail,pattern,curve,fin,accent,grain,fringe,flare,limbs,waist,mask]=root.pattern
 const complexity=clip((n-1)*.74+sum(c=>c.state.reduce((v,k)=>v+Math.abs(k),0))*.7+Math.abs(hue-193)*.028)
 const stretch=clip(length/vertical,.35,3.5)
 const span=clip(.76*Math.max(length,width*.84,vertical)*(1+.14*fur),.4,3.25)
 const radius=clip(.205*(length+width),.22,1.25),reach=clip(.4*length,.23,1.68)
 const look={hue,build,crest,tail,pattern,curve,fin,accent,grain,fringe,flare,limbs,waist,mask,complexity,stretch,span,legs,eyes:motion,lift:height-.61}
 return {claw,focus,scent,fluidity,stability,adipose,seal,heat,pigmentation,n,area,mass,width,length,drive,rigid,elastic,force,sensors,construction,investment,cycle,mature,brood,palate:root.palate,lowLight,fins,gills,motion,grip,storage,fur,plume,scales,shell,cooling,stride,pads,resistance,fangs,fiber,molars,look,radius,height,detox,meatYield,plantYield,speed,sight,upkeep,leak,attack,armor,reach,coat,enzyme}
}
function extent(a,angle){
 const c=Math.cos(angle-a.heading),s=Math.sin(angle-a.heading)
 let edge=0
 for(const t of a.body)edge=Math.max(edge,c*t.x+s*t.z+Math.sqrt((c*t.rx)**2+(s*t.rz)**2))
 return Math.max(.2,edge*.82)
}
export function touches(a,b,extra=0){
 const dx=b.x-a.x,dz=b.z-a.z,angle=Math.atan2(dz,dx)
 return dx*dx+dz*dz<(extent(a,angle)+(b.body?extent(b,angle+Math.PI):.32)+extra)**2
}
export function lightResponse(body,left,right,block=''){
 return transmission(body,block)*(right-left)
}
