export const XMAX=56,ZMAX=41,LIMIT=420
export const habitats=['Plains','Forest','River','Desert','Permafrost','Jungle','Beach','Lake']
export const environmentCues=['tractionCue','obstacleCue','depthCue','warmingCue','slowingCue','damageCue','roughnessCue','thirstCue']
export const colors=['#a8d964','#4ca35a','#50dcd5','#f2ba61','#d6f1ff','#169c7b','#ffe8a6','#469ede']
export const cover=[.06,.37,.18,.02,.09,.5,.05,.24]
export const fertility=[1.04,.87,1.28,.83,.87,1.37,.96,1.12]
export const fruiting=[.94,1.16,0,.62,.58,1.32,.83,0]
export const wet=h=>h===2||h===7
export const wooded=h=>h===1||h===5
export const river=z=>4+5*Math.sin(z*.17-.4)+4*Math.sin(z*.096)
function region(x,z){
 const shore=Math.hypot((x-22)/14,(z-14)/10)+.07*Math.sin(.56*x)+.05*Math.sin(z*.72)
 const bank=Math.abs(x-river(z))-(1.85+.47*Math.cos(z*.39))
 if(shore<1)return 7
 if(bank<0)return 2
 if(shore<1.32||bank<.85)return 6
 const noise=2.6*Math.sin(x*.31+z*.16)+1.4*Math.cos(z*.47-x*.18)
 if(z< -22+.14*x+noise&&x>-24||x>39+noise&&z<1)return 4
 if(x< -21+noise&&z<2+.27*(x+21)+noise)return 3
 if(z>14+noise+.22*x&&x< -6+noise||x>38+noise&&z>3)return 5
 if(Math.cos(x*.19-z*.06)+Math.sin(z*.29+x*.09)<-.12||x>29||z>32)return 1
 return 0
}
const map=new Uint8Array(XMAX*ZMAX*4)
const index=(x,z)=>x+XMAX+(z+ZMAX)*2*XMAX
export const tiles=habitats.map(()=>[])
for(let x=-XMAX;x<XMAX;x++)for(let z=-ZMAX;z<ZMAX;z++){
 const h=region(x+.5,z+.5)
 map[index(x,z)]=h
 tiles[h].push({x:x+.5,z:z+.5})
}
export function biome(x,z){
 return map[index(Math.max(-XMAX,Math.min(XMAX-1,Math.floor(x))),Math.max(-ZMAX,Math.min(ZMAX-1,Math.floor(z))))]
}
export const water=(x,z)=>wet(biome(x,z))
export const forest=(x,z)=>wooded(biome(x,z))
const slopes=[1,.76,.54,1.12,.61,.46,.7,.39],offsets=[0,3,7,7,-14,16,8,10]
export const localTemp=(temp,h)=>temp*slopes[h]+offsets[h]
export const terrain=[
 [0,.94,.04,.22],[0,.67,.38,.57],[.71,.26,.05,.54],[0,.34,.03,.19],
 [0,.24,.08,.35],[0,.56,.56,.74],[.1,.44,.04,.26],[1,.1,.01,.12]
]
export function performance(p){
 return terrain.map(([depth,traction,obstacles,rough])=>{
  const purchase=traction+.31*p.pads+.33*p.grip*rough
  const land=(.68+.36*purchase+.53*p.stride*purchase+.19*p.grip*rough-.16*p.fins)/(1+obstacles*(.6+.28*p.width-.53*p.grip))
  const swim=(.63+p.fins*.83+.34*p.gills+.26*(p.elastic-.46))/(1+.44*p.look.legs+.26*p.fur+.15*p.stride+.19*p.width/p.length)
  return Math.max(.24,land*(1-depth)+swim*depth)
 })
}
export function shelters(r){
 const result=[]
 for(let h=0;h<tiles.length;h++){
  const count=Math.max(5,Math.round(tiles[h].length/115))
  for(let i=0;i<count*30&&result.filter(s=>s.home===h).length<count;i++){
   const {x,z}=tiles[h][Math.floor(r()*tiles[h].length)]
   if(result.some(s=>(s.x-x)**2+(s.z-z)**2<17))continue
   const cave=r()<.43
   result.push({x,z,home:h,id:result.length+1,kind:wet(h)?'Rock pool':cave?'Cave':'Hollow',
    capacity:cave?2:1,radius:cave?1.67:1.3,quality:.46+r()*.52,occupants:[],disputes:0})
  }
 }
 return result
}
