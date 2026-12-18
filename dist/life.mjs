import {stress,exchange,habitatResponse} from './physiology.mjs'
import {localTemp,LIMIT,environmentCues,cover,wet} from './habitat.mjs'
const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n))
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const traits=['night','torpor','refuge','cover','site','challenge','yield','lead','flank','burst','weave','stealth','choosy','court','warning','vigilance','sweep','brake','inertia',...environmentCues.slice(3)]
export const kin=(a,b)=>a.parents.includes(b.id)||b.parents.includes(a.id)||a.parents.some(k=>b.parents.includes(k))
export const fertile=a=>!a.dead&&!a.sick&&!a.juvenile&&a.cool<=0&&a.nutrients>.13&&a.energy>=55-6*a.g.court+Math.max(0,a.p.investment-24)
export function sunlight(hour,season){
 const length=[12,15,12,9][season]
 return clamp(.5+(length/2-Math.abs(hour-12))*.34)
}
export function prepare(w,a){
 const {g,p,home}=a
 const light=w.light
 const response=stress(p,exchange(a,home,w.temp,light,a.shelter).core)
 const cold=clamp(response.slow)
 const need=a.needs
 if(response.slow>.26)need.cold++
 if(response.damage>.26)need.heat++
 if(a.energy<35)need.hunger++
 if(a.stress>.08||a.alarm>.1)need.danger++
 if(a.intent?.prey)need.hunt++
 const nocturnal=clamp(.17+.78*g.night+.23*p.lowLight)
 const off=.31*a.motor[5]+(1-nocturnal)*(1-light)+nocturnal*light
 const tired=a.fatigue>.94
 const safe=a.stress<.18&&a.alarm<.32
 const depth=clamp(g.torpor*.96+.28*p.coat+.14*g.rest)
 const dormant=cold>.28&&depth>.35&&safe&&a.energy>(a.dormant?11:33)&&!a.sick
 const sleep=tired||safe&&(dormant||a.fatigue>.24&&off+.17*g.rest+a.fatigue*.55>.94||a.asleep&&a.fatigue>.14&&off>.38)
 if(dormant&&!a.dormant)w.stats.torpors++
 a.dormant=dormant
 a.asleep=sleep
 a.savings=dormant?depth:0
 a.restDrive=clamp(.77*a.fatigue+.47*off+.4*clamp(cold+response.damage)+.39*a.alert+.39*g.refuge+.16*g.cover-.42)
 a.refuge=null
 a.shelter=0
 a.destination=null
 a.recovered=0
 a.conceal=clamp((sleep||a.pace<.54?.17:0)+cover[home]*(.66+g.cover*.5)+.27*g.stealth+.13*p.plume-.09*(p.look.span-1),0,.92)
 a.vision=(.39+.61*light)+p.lowLight*(.81-1.29*light)
 a.alert*=.68
 a.ready=fertile(a)&&!sleep
 if(sleep){
  a.slept++
  if(dormant)a.winterSleep++
  a.fatigue=Math.max(0,a.fatigue-.152)
 }else{
  a.fatigue=clamp(a.fatigue+.048+.02*a.pace**2+.009*p.mass**.5,0,1.14)
  if(light<.5)a.darkTicks++
  else a.dayTicks++
 }
}
export function choosePartner(a,near,w){
 if(!a.ready)return
 let best=0,match
 for(const b of near){
  if(!b.ready||b===a)continue
  const gap=distance(a,b)
  const display=Math.cos((b.p.look.hue-a.p.look.hue)*Math.PI/180)*(1-b.conceal)*a.vision
  const song=Math.cos(3*(a.g.rhythm-b.g.rhythm))*(.5+.5*b.motor[9])
  const fit=w?.noSignals?0:.55*display+.45*song
  const choice=(1+.16*b.energy/100+.3*(b.previousMate===a.id)+.35*(a.previousMate===b.id)+.24*a.g.familiar*(a.associates.get(b.id)?.strength||0))*Math.exp((a.g.choosy+.36*a.motor[6])*fit)
  const score=choice*(kin(a,b)?.24:1)/(1+gap*.52)
  if(score>best){best=score;match=b}
 }
 if(w)w.experiment.observe(a,near,match)
 return match
}
export function breed(w,group){
 const candidates=[]
 for(const a of group){
  const b=a.intent?.mate
  if(!b||w.separated(a,b)||a.dead||b.dead||!b.intent?.mate||!fertile(a)||!fertile(b)||a.asleep||b.asleep)continue
  const gap=distance(a,b)
  if(gap>a.p.radius+b.p.radius+.68||b.intent.mate!==a)continue
  if(a.id<b.id)candidates.push([a,b])
 }
 for(const [a,b] of candidates){
  if(w.animals.length>=w.limit){w.stats.blocked++;continue}
  if(!fertile(a)||!fertile(b))continue
  const child=w.spawn(a,b)
  if(!child)continue
  for(const parent of [a,b]){
   parent.action='Reproducing'
   parent.lastMate=parent===a?b.id:a.id
   parent.partner=0
   parent.intent.prey=null
  }
  w.births.unshift({id:child.id,parents:child.parents,time:w.time,day:w.day,x:child.x,z:child.z,body:child.body})
  if(w.births.length>80)w.births.pop()
 }
}
export function claim(a,gain){
 if(gain<=0)return
 const site=a.site
 if(!site||distance(site,a)>5&&site.value<.38)a.site={x:a.x,z:a.z,value:.36}
 else if(distance(site,a)<5){
  site.x+=(a.x-site.x)*.19;site.z+=(a.z-site.z)*.19
  site.value=clamp(site.value+gain*.015)
 }
}
export function contest(w,group){
 for(const a of group){
  const b=a.intent?.rival
  if(!b||w.separated(a,b)||a.dead||b.dead||b.asleep||a.asleep||a.energy<16||w.time-a.dispute<9||w.time-b.dispute<9||distance(a,b)>2.2)continue
  const force=m=>Math.sqrt(m.p.mass)*(.74+.5*m.energy/100+.32*m.g.challenge+.39*(m.site?.value||0)*Math.max(0,m.g.site))*(m.asleep?.4:1)
  const winner=force(a)>=force(b)?a:b,loser=winner===a?b:a
  for(const m of [winner,loser]){
   m.energy-=.75;m.dispute=w.time;m.rivalries++
  }
  loser.retreat={x:winner.x,z:winner.z,until:w.time+3+Math.round(2*loser.g.yield)}
  loser.intent.target=null;loser.intent.mate=null;loser.intent.prey=null
  loser.intent.heading=Math.atan2(loser.z-winner.z,loser.x-winner.x)
  loser.intent.action='Yielding'
  winner.intent.action='Displacing rival'
  winner.wins++
  if(a.intent.reason!=='Territory dispute')winner.foodWins=(winner.foodWins||0)+1
  w.stats.contests++
  if(a.p.attack<.18&&b.p.attack<.18)w.stats.grazers++
  w.disputes.unshift({day:w.day,x:winner.x,z:winner.z,ids:[winner.id,loser.id],kind:a.intent.reason})
  if(w.disputes.length>40)w.disputes.pop()
 }
}

export function allocate(w,animals){
 for(const s of w.shelters){
  s.last=s.occupants.map(a=>a.id)
  s.occupants=[];s.bids=[]
 }
 for(const a of animals){
  if(!a.asleep&&a.restDrive<.08)continue
  let best=0
  for(const s of w.shelters){
   if(w.separated(a,s))continue
   const dx=a.x-s.x,dz=a.z-s.z
   if(Math.abs(dx)>7||Math.abs(dz)>7)continue
   const d=Math.sqrt(dx*dx+dz*dz)
   const inside=d<=s.radius
   if(!inside&&(a.asleep||d>Math.min(7,a.p.sight+1)))continue
   const fit=a.mobility[s.home]+.22*habitatResponse(a,s.home,w.temp,w.light)+(a.home===s.home?.28:0)
   if(wet(s.home)&&!wet(a.home)&&fit<.84)continue
   const score=(.27+s.quality)*fit/(1+.43*d)+Number(inside)+.25*Number(s.last.includes(a.id))-.14*s.last.length
   if(score>best){best=score;a.destination=s}
  }
  const s=a.destination
  if(s&&distance(s,a)<=s.radius){
   const rank=.29*Math.sqrt(a.p.mass)+.32*a.mobility[s.home]+.4*a.g.challenge+.23*a.g.refuge+.21*(a.energy/100)+.38*Number(s.last.includes(a.id))
   s.bids.push({a,rank})
  }
 }
 for(const s of w.shelters){
  if(!s.bids.length)continue
  s.bids.sort((a,b)=>b.rank-a.rank)
  for(const {a} of s.bids.slice(0,s.capacity)){
   a.refuge=s.id;a.shelter=s.quality
   a.conceal=clamp(a.conceal+s.quality*.72,0,.95)
   s.occupants.push(a)
  }
  for(const {a} of s.bids.slice(s.capacity)){
   const winner=s.occupants.at(-1)
   a.destination=null
   if(w.time-a.dispute<12)continue
   a.retreat={x:s.x,z:s.z,until:w.time+5}
   a.dispute=w.time;a.rivalries++;winner.wins++;winner.rivalries++
   s.disputes++;w.stats.contests++;w.stats.shelterDisputes++
   w.disputes.unshift({day:w.day,x:s.x,z:s.z,ids:[winner.id,a.id],kind:s.kind+' #'+s.id+' dispute'})
   if(w.disputes.length>40)w.disputes.pop()
  }
 }
}
export function restore(a,cost){
 if(!a.asleep||a.reserve<=0)return
 const gain=Math.min(a.reserve,Math.max(0,145-a.energy),cost/12+.65+.86*a.shelter+.3*a.p.storage)
 a.reserve-=gain;a.energy+=gain;a.recovered=gain
}
