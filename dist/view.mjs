import {CombatView,paintCombat,drawAction} from './combat.mjs'
import {illumination} from './daylight.mjs'
import {forest,biome,XMAX,ZMAX,colors,wet as aquatic,localTemp} from './habitat.mjs'
import {maturity} from './behavior.mjs'
import {creature,movingSprite} from './creature.mjs'
import {water,river,random,clamp} from './sim.mjs'
const sin=Math.sin,cos=Math.cos,pi=Math.PI,H=.61,V=Math.sqrt(1-H*H)
function canvas(w,h=w){
 let el=document.createElement('canvas');el.width=w;el.height=h;return el
}
function tint(color,f){
 let n=parseInt(color,16)
 return '#'+[n>>16,n>>8&255,n&255].map(v=>Math.min(255,Math.round(v*f)).toString(16).padStart(2,'0')).join('')
}
function face(c,points,color){
 c.beginPath()
 for(const [x,y] of points)c.lineTo(x,y)
 c.closePath();c.fillStyle=color;c.fill()
 c.lineWidth=.55;c.strokeStyle=color;c.stroke()
}
function sprite(kind,angle,variant=0,pose=0,season=0){
 let tree=kind==='pine'||kind==='oak',size=tree?380:216
 let el=canvas(size),c=el.getContext('2d'),A=cos(angle),B=sin(angle)
 let blocks=new Map(),r=random(3287+variant*18),unit=tree?13:kind==='fruit'?8:15
 function box(x,y,z,w,h,d,color){
  for(let i=x;i<x+w;i++)for(let j=y;j<y+h;j++)for(let k=z;k<z+d;k++){
   blocks.set([i,j,k].join(),{i,j,k,color})
  }
 }
 if(kind==='crop'){
  for(let k=0;k<3;k++){
   const x=k*3-3,z=k%2?2:0
   if(variant===5){
    box(x,0,z,1,4+k,1,'909840')
    box(x,3+k,z,2,3,1,'f4ac32')
    box(x,5+k,z,1,2,1,'ffe68c')
   }else if(variant===6){
    box(x,0,z,3,2,2,'db7438');box(x+1,2,z,1,3,1,'699f30')
    box(x,3,z,3,1,1,'b6dd44')
   }else if(variant===7){
    box(x,0,z,1,2+k,1,'ffe8af')
    box(x-1,2+k,z-1,3,1,3,'a5435a');box(x,3+k,z,2,1,2,'fc8796')
    box(x,3+k,z,1,1,1,'fff1cf')
   }else{
    box(x,0,z,1,3+k,1,'327848')
    box(x-1,3+k,z-1,3,2,3,'ac29c7')
    box(x,5+k,z,1,1,1,'ffaeff')
   }
  }
 }else if(kind==='cactus'){
  box(-1,0,-1,3,10,3,'349261')
  box(-3,4,0,7,2,2,'3cab5f')
  box(-4,4,0,2,4,2,'429a44');box(3,4,0,2,5,2,'66a343')
  box(0,10,0,2,1,2,'f7725c')
 }else if(kind==='palm'){
  box(-1,0,-1,2,9,2,'a37438')
  for(let a=0;a<6;a++){
   const angle=a*pi/3
   for(let k=0;k<=5;k++){
    const x=Math.round(k*cos(angle)),z=Math.round(k*sin(angle))
    box(x-1,9-Math.floor(k*k/9),z-1,k<5?3:2,1,k<5?3:2,a%2?'51b553':'208965')
   }
  }
  box(0,7,1,2,2,1,'cf7736')
 }else if(kind==='fruit'){
  const h=[5,11,17][variant]
  box(-1,0,-1,2,h,2,'885434')
  for(let j=-5;j<=5;j++)for(let k=-4;k<=4;k++){
   let rise=Math.round(5-Math.hypot(j,k))
   if(rise>0)box(j,h-3,k,1,rise+1,1,r()<.52?'62ac26':'32863d')
  }
  if(pose)for(const [x,y,z] of [[-4,h-1,2],[1,h+1,2],[3,h-2,-2]]){
   box(x,y,z,3,3,3,'f63033');box(x,y+2,z+2,1,1,1,'ffc06c')
   box(x+1,y+3,z,1,1,1,'433623')
  }
 }else if(tree){
  box(-1,0,-1,2,12,2,'865030')
  let pine=kind==='pine'
  let colors=pine?['28754b','329352','227356','438d38','237958']:season===2?['e57a22','f6ac23','c44722','ed9932','cb6b21']:['8cc638','61aa37','9bcc39','579c2f','7db930']
  let radii=pine?[5,5,4,3,4,4,3,2,3,3,2,2,1,1]:[3,5,6,6,6,6,5,5,4,2]
  radii.forEach((rad,y)=>{
   for(let x=-rad;x<rad;x++)for(let z=-rad;z<rad;z++){
    if(Math.hypot(x+.5,z+.5)>rad+.15||rad>2&&Math.hypot(x+.5,z+.5)>rad-.8&&r()<.2)continue
    let f=.84+y*.024+Math.floor(r()*4)*.043
    box(x,y+3,z,1,1,1,tint(colors[variant],f).slice(1))
   }
  })
 }else if(kind==='rock'){
  for(let x=-4;x<4;x++)for(let z=-3;z<3;z++){
   let h=Math.floor(4.6-((x+.5)**2+(z+.5)**2)*.24+r())
   if(h>0)box(x,0,z,1,h,1,['999994','a5a599','919899'][variant%3])
  }
 }else if(kind==='bush'){
  for(let x=-3;x<3;x++)for(let z=-3;z<3;z++){
   let h=Math.floor(4.5-((x+.5)**2+(z+.5)**2)*.39+r())
   if(h>0){
    box(x,0,z,1,h,1,r()<.45?'449134':'57a629')
    if(r()<.16)box(x,h,z,1,1,1,variant%2?'ff5754':'ffd450')
   }
  }
 }else{
  let food=kind==='food',colors=['fff8d8','ffbc25','ff8176','c595ff']
  for(let j=0;j<6;j++){
   let x=Math.floor(r()*6)-3,z=Math.floor(r()*6)-3,h=Math.floor(r()*4)+1
   box(x,0,z,1,h,1,j%2?'68aa25':'42902c')
   if(!food&&j%2)box(x,h,z,1,1,1,colors[variant%4])
   if(food&&j%2)box(x,h,z,1,1,1,'b7df39')
  }
 }
 const project=(x,y,z)=>[size/2+unit*(x*A-z*B),size*(tree?.78:kind==='fruit'?.82:.68)+unit*((x*B+z*A)*H-y*V)]
 let voxels=Array.from(blocks.values())
 const depth=b=>(b.i*B+b.k*A)*V+b.j*H
 voxels.sort((a,b)=>depth(a)-depth(b))
 for(let {i,j,k,color} of voxels){
  let dx=B>0?1:-1,dz=A>0?1:-1
  let p=(x,y,z)=>project(i+x,j+y,k+z)
  let x=dx>0?1:0,z=dz>0?1:0
  let exposed=!blocks.has([i,j+1,k].join())
  if(season===3&&exposed&&(tree||kind==='bush'||kind==='rock'))color='eaf6ff'
  const shade=f=>tint(color,f)
  if(!blocks.has([i+dx,j,k].join()))face(c,[p(x,0,0),p(x,1,0),p(x,1,1),p(x,0,1)],shade(.79-.16*dx*A))
  if(!blocks.has([i,j,k+dz].join()))face(c,[p(0,0,z),p(1,0,z),p(1,1,z),p(0,1,z)],shade(.79+.16*dz*B))
  if(exposed)face(c,[p(0,1,0),p(1,1,0),p(1,1,1),p(0,1,1)],shade(1.05))
 }
 return el
}
const sprites=new Map()
export function model(kind,angle,variant,pose=0,s=0){
 angle=Math.round(((angle%(2*pi)+2*pi)%(2*pi))*1000)/1000;let key=[kind,angle,variant,pose,s].join()
 if(!sprites.has(key))sprites.set(key,sprite(kind,angle,variant,pose,s))
 return sprites.get(key)
}
function marker(c,x,y,color,ill){
 c.save();c.translate(x,y)
 c.fillStyle=color;c.beginPath();c.arc(0,0,10,0,pi*2);c.fill()
 c.strokeStyle='#ffffffb0';c.lineWidth=1;c.stroke()
 c.fillStyle='white'
 if(ill==='birth'){
  c.beginPath();c.moveTo(0,5.8)
  c.bezierCurveTo(-12,-2,-3.9,-9,0,-4.1)
  c.bezierCurveTo(3.9,-9,12,-2,0,5.8);c.fill()
 }else if(ill==='sleep'||ill==='cold'){
  c.font='bold 13px Inter';c.textAlign='center';c.fillText(ill==='sleep'?'Z':'H',0,4)
 }else if(ill){c.fillRect(-5,-1.5,10,3);c.fillRect(-1.5,-5,3,10)}
 else{
  c.beginPath();c.arc(0,-1,5.6,0,pi*2);c.fill();c.fillRect(-3,1,6,5)
  c.fillStyle=color
  for(let d of [-2.2,2.2]){c.beginPath();c.arc(d,-1,1.5,0,pi*2);c.fill()}
  c.fillRect(-.5,4,1,2)
 }
 c.restore()
}
function drawRefuge(c,s,highlight){
 const cave=s.kind==='Cave',pool=s.kind==='Rock pool'
 const base=pool?'487c89':cave?'787775':'88603d'
 c.fillStyle='#21372a66'
 c.beginPath();c.ellipse(0,0,1.16,.57,0,0,pi*2);c.fill()
 function stone(x,y,w,h,f){
  const d=.15
  faceBlock([[x,y],[x+w,y],[x+w,y-h],[x,y-h]],f)
  faceBlock([[x,y-h],[x+d,y-h-d],[x+w+d,y-h-d],[x+w,y-h]],f*1.33)
  faceBlock([[x+w,y-h],[x+w+d,y-h-d],[x+w+d,y-d],[x+w,y]],f*.7)
 }
 function faceBlock(points,f){
  c.fillStyle=tint(base,f);c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.closePath();c.fill()
 }
 c.fillStyle=pool?'#134669':'#252329'
 c.beginPath();c.ellipse(0,-.17,.74,cave?.7:.42,0,0,pi*2);c.fill()
 const h=cave?1:.61
 for(const dir of [-1,1]){
  stone(dir*.71-.21,.11,.41,h*.62,.86)
  stone(dir*.59-.22,-h*.48,.39,h*.39,1.04)
  stone(dir*.92-.16,.19,.33,.34,.96)
 }
 stone(-.57,-h*.73,1.1,.29,.93)
 if(cave)stone(-.32,-1.02,.66,.19,1.05)
 if(!cave&&!pool){c.fillStyle='#8ac452';c.fillRect(-.45,-.83,.76,.1)}
 if(highlight){
  c.strokeStyle=s.occupants.length>=s.capacity?'#ffc26d':'#aaffde'
  c.lineWidth=.055;c.beginPath();c.ellipse(0,0,1.12,.55,0,0,pi*2);c.stroke()
  for(let i=0;i<s.capacity;i++){
   c.fillStyle=i<s.occupants.length?'#ffcc76':'#e7fff4'
   c.beginPath();c.arc((i-(s.capacity-1)/2)*.31,-h-.61,.102,0,2*pi);c.fill()
  }
 }
}
export class View{
 constructor(el){
  this.combat=new CombatView()
  this.el=el;this.c=el.getContext('2d',{alpha:false})
  this.reset();this.scenery=[];this.hits=[]
  let r=random(749)
  for(let i=0;i<5860;i++){
   let x=(r()*2-1)*XMAX,z=(r()*2-1)*ZMAX
   if(water(x,z))continue
   const h=biome(x,z)
   let edge=h===6
   let woods=forest(x,z)
   let kind=edge?(r()<.54?'rock':'food'):woods?(r()<.74?'pine':'oak'):r()<.29?'rock':r()<.57?'bush':'flower'
   if(h===3)kind=r()<.14?'cactus':'rock'
   if(h===4)kind=r()<.19?'pine':'rock'
   if(h===5)kind=r()<.5?'palm':r()<.59?'oak':'bush'
   if(h===6)kind=r()<.38?'palm':'rock'
   let tree=kind==='pine'||kind==='oak'||kind==='palm'
   if(!tree&&!edge&&((i*7)%13)<(kind==='rock'?9:kind==='bush'?7:4))continue
   if(edge&&(i%3===1||kind==='food'))continue
   if(tree&&this.scenery.some(o=>o.tree&&(o.x-x)**2+(o.z-z)**2<3.6))continue
   let size=(kind==='palm'?4.7:kind==='cactus'?3.1:tree?7.6:kind==='rock'?2.1:kind==='bush'?2.6:1.9)*(.57+.72*r())
   this.scenery.push({x,z,h,kind,size,tree,variant:Math.floor(r()*5)})
  }
 }
 reset(){this.x=0;this.z=0;this.angle=pi/6;this.zoom=.88;this.bg=null}
 resize(){
  let scale=Math.min(1.65,devicePixelRatio||1)
  this.el.width=innerWidth*scale;this.el.height=innerHeight*scale
  this.c.setTransform(scale,0,0,scale,0,0);this.scale=scale;this.bg=null
 }
 pan(dx,dy){
  this.x=clamp(this.x-(dx*cos(this.angle)+dy*sin(this.angle)/H)/this.unit,-XMAX,XMAX)
  this.z=clamp(this.z-(-dx*sin(this.angle)+dy*cos(this.angle)/H)/this.unit,-ZMAX,ZMAX)
  this.bg=null
 }
 project(x,z){
  let a=this.angle,u=this.unit
  return [innerWidth/2+u*((x-this.x)*cos(a)-(z-this.z)*sin(a)),innerHeight/2+u*H*((z-this.z)*cos(a)+(x-this.x)*sin(a))]
 }
 background(w){
  const u=this.unit=clamp(Math.max(innerWidth/47,innerHeight/29),19,65)*this.zoom
  const r=random(56789),s=w.season
  let bg=this.bg=canvas(this.el.width,this.el.height),c=bg.getContext('2d')
  c.scale(this.scale,this.scale);this.still=[];this.waves=[]
  const ground=[['95ce50','a7ca52','baae58','93b666'][s],['71aa4c','71a344','9f9540','73934b'][s],'41ccce','edbc67','c5e3f0','429c61','f6de98','3e9ecb']
  let floor='355956'
  c.fillStyle='#'+floor;c.fillRect(0,0,innerWidth,innerHeight)
  const pt=(x,z,h=0)=>{let p=this.project(x,z);p[1]-=h*u*V;return p}
  const tile=(x,z,size,h,col)=>face(c,[pt(x,z,h),pt(x+size,z,h),pt(x+size,z+size,h),pt(x,z+size,h)],col)
  let visible=(x,y,m)=>x>=-m&&y>=-m&&x<innerWidth+m&&y<innerHeight+m
  const wet=(x,z)=>water(x+.5,z+.5)
  for(let pass=0;pass<2;pass++)for(let i=-XMAX;i<XMAX;i++)for(let j=-ZMAX;j<ZMAX;j++){
   let x=cos(this.angle)>0?i:-i-1,z=sin(this.angle)>0?j:-j-1
   let [a,b]=pt(x,z)
   if(!visible(a,b,u*3))continue
   let pool=wet(x,z)
   if(pass===+pool)continue
   const habitat=biome(x+.5,z+.5),beach=habitat===6
   let f=.97+.055*sin(x*.5+z*.24)+.033*cos(z*.72)+.075*r()
   let color=ground[habitat]
   if(habitat===7)color=(Math.hypot((x-22)/14,(z-14)/10)<.76?'308dc3':'46c5d7')
   if(habitat===3)f+=.05*cos(x*.4+z*.53)
   if(habitat===4&&s===3)color='e1f3fc'
   if(w.climate===2&&habitat<2)color='c6b965'
   if(w.climate===3&&habitat===0)color='a5c487'
   let h=pool?-.25:0
   if(!pool){
    for(let [dx,dz] of [[Math.sign(sin(this.angle)),0],[0,Math.sign(cos(this.angle))]]){
     if(!wet(x+dx,z+dz))continue
     let X=x+(dx>0),Z=z+(dz>0),X2=X+Math.abs(dz),Z2=Z+Math.abs(dx)
     face(c,[pt(X,Z),pt(X2,Z2),pt(X2,Z2,-.29),pt(X,Z,-.29)],beach?'#b2945e':'#8b713f')
    }
   }
   if(!pool&&forest(x+.5,z+.5))f*=.93
   tile(x,z,1,h,tint(color,f))
   for(let k=0;k<(u<16?0:2);k++)tile(x+r()*.82,z+r()*.82,.07+.12*r(),h,tint(color,f*(r()<.5?.93:1.08)))
   if(pool&&r()<.58)this.waves.push([a,b+u*.45,r()*6])
  }
  for(let o of this.scenery){
   let [a,b]=pt(o.x,o.z)
   if(!visible(a,b,u*10))continue
   let width=o.size*u
   if(w.shelters.some(t=>(o.x-t.x)**2+(o.z-t.z)**2<(o.tree?4:1.6)))continue
   const foliage=o.h===4?3:o.h===5||s===3?0:s
   let img=model(o.kind,this.angle%(pi/2),o.variant,0,foliage)
   if(s===3&&o.kind==='flower')continue
   this.still.push({a,b,img,width,tree:o.tree})
   c.save();c.translate(a,b);c.scale(width,width)
   if(o.tree){
    c.fillStyle='#123d353e'
    c.beginPath();c.moveTo(-.11,0);c.lineTo(.02,.08);c.lineTo(.47,.2);c.lineTo(.65,.1);c.lineTo(.47,-.03);c.lineTo(.1,-.1);c.fill()
   }
   c.beginPath();c.ellipse(.035,.005,.24,.108,0,0,pi*2);c.fillStyle='#193c302e';c.fill();c.restore()
  }
  this.key=[s,w.climate].join()
 }
 draw(w,clock,selected,alpha,speed=1,steady=false,dt=0){
  const hour=(w.hour+alpha*2)%24
  this.shade=illumination(this.shade??0,hour,w.season,speed,steady,dt)
  if(!this.bg||this.key!==[w.season,w.climate].join())this.background(w)
  let c=this.c,u=this.unit
  c.drawImage(this.bg,0,0,innerWidth,innerHeight)
  if(w.barrier){
   c.save();c.beginPath();c.moveTo(...this.project(6,-41));c.lineTo(...this.project(6,41))
   c.strokeStyle='#222b29b0';c.lineWidth=6;c.stroke()
   c.strokeStyle='#ffdd9c';c.setLineDash([9,5]);c.lineWidth=3;c.stroke();c.restore()
  }
  for(let [x,y,p] of this.waves){
   c.fillStyle='rgba(241,255,255,'+(.4+.35*sin(clock*2+p))+')'
   c.fillRect(x+sin(clock+p)*u*.22,y,u*.39,u*.045)
  }
  let list=this.still.slice(),markers=[],actions=[];this.hits=[]
  for(const fruit of w.fruits){
   const [a,b]=this.project(fruit.x,fruit.z)
   if(selected===fruit){c.strokeStyle='#ffffad';c.lineWidth=3;c.beginPath();c.ellipse(a,b,u*.78,u*.78*H,0,0,pi*2);c.stroke()}
   if(a < -u*3||b < -u*3||a>innerWidth+u*3||b>innerHeight+u*3)continue
   const width=u*2.82
   c.fillStyle='#213d3245';c.beginPath();c.ellipse(a+.1*u,b,width*.21,width*.1,0,0,pi*2);c.fill()
   const lift=(fruit.height-fruit.initialHeight)*u*.8
   if(lift){c.fillStyle='#674627';c.fillRect(a-u*.065,b-lift,u*.13,lift)}
   list.push({a,b:b-lift,width,img:model('fruit' ,.53,fruit.tier,Number(fruit.food)),fruit:true})
   if(fruit.food)this.hits.push({a,b:b-fruit.height*u*.8,animal:fruit,r:Math.max(11,u*.42)})
  }
  for(const corpse of w.carrion){
   let a=corpse.source
   let [x,y]=this.project(corpse.x,corpse.z)
   if(a===selected){
    const r=u*a.p.reach+8
    c.strokeStyle='#ffffad';c.lineWidth=3;c.beginPath();c.ellipse(x,y,r,r*H,0,0,pi*2);c.stroke()
   }
   const width=u*a.p.look.span**.85
   if(a===selected){
    c.strokeStyle='#ffffad';c.lineWidth=3;c.beginPath();c.ellipse(x,y,width*.64+5,width*.38+4,0,0,pi*2);c.stroke()
   }
   list.push({a:x,b:y,width,img:creature(a.body),dead:corpse,effect:this.combat.effect(a,clock)})
   this.hits.push({a:x,b:y-width*.18,animal:a,r:Math.max(12,width*.48)})
   markers.push({x,y:y-width*.52-7,animal:a,color:a.killer?'#d94432':'#37403e'})
  }
  for(let p of w.plants)if(p.food){
   let [a,b]=this.project(p.x,p.z)
   if(a< -u||b< -u||a>innerWidth+u||b>innerHeight+u)continue
   this.hits.push({a,b:b+(p.kind===4?.16:-.16)*u,r:Math.max(7,u*.36),animal:p})
   if(aquatic(p.home)){
    c.fillStyle='#2b9362';c.beginPath();c.ellipse(a,b+u*.2,u*.28,u*.14,0,0,pi*2);c.fill()
    c.fillStyle='#aae34c';c.beginPath();c.ellipse(a-u*.02,b+u*.15,u*.24,u*.1,0,0,pi*2);c.fill()
    c.fillStyle='#fff1ab';c.fillRect(a-u*.08,b+u*.06,u*.12,u*.1)
   }else if(p.kind>=5)list.push({a,b,img:model('crop',this.angle%(pi/2),p.kind),width:u*1.66})
   else list.push({a,b,img:model(p.home===3?'cactus':'food',this.angle%(pi/2),2),width:u*(p.home===3?1.44:1.92)})
  }
  for(const site of w.shelters){
   const [x,y]=this.project(site.x,site.z)
   if(x< -3*u||y< -3*u||x>innerWidth+3*u||y>innerHeight+3*u)continue
   const scale=u*site.radius
   c.save();c.translate(x,y);c.scale(scale,scale)
   drawRefuge(c,site,site===selected||this.layer==='Habitats'||this.layer==='Life')
   c.restore()
   this.hits.push({a:x,b:y-scale*.52,r:Math.max(10,scale*.68),animal:site})
  }
  for(let animal of w.animals){
   const x=animal.x*alpha+(animal.prevX??animal.x)*(1-alpha),z=animal.z*alpha+(animal.prevZ??animal.z)*(1-alpha)
   let [a,b]=this.project(x,z)
   const phase=animal.prevPhase===undefined?animal.phase:animal.prevPhase*(1-alpha)+animal.phase*alpha
   const arc=animal.heading-(animal.prevHeading??animal.heading)
   const angle=animal.heading+this.angle-(1-alpha)*Math.atan2(sin(arc),cos(arc))
   const span=animal.p.look.span**.85*u*(.64+.36*maturity(animal))
   if(a < -span||b < -span||a > innerWidth+span||b > innerHeight+span)continue
   const wet=water(x,z)
   const scale=span/u,travel=phase/(4+1.9*animal.g.rhythm)
   const pose=movingSprite(animal,wet,travel,clock,scale)
   if(pose.depth>0){
    b+=u*.22*pose.depth;c.globalAlpha=pose.depth;c.strokeStyle='#e3fffbaf';c.lineWidth=1.5
    c.beginPath();c.ellipse(a,b,span*.68,span*(.22+.03*cos(phase)),0,.32,2.91);c.stroke();c.globalAlpha=1
   }
   const img=pose.img,k=span/pose.pixels
   const breathing=animal.asleep?.017*sin(clock*(1.6+.5*animal.p.force)):0
   const width=img.width*k*(1+breathing),height=img.height*k*(1-breathing)*(animal.dormant?.5:animal.asleep?.7:animal.action==="Hiding"?.68:1)
   const jump=-pose.y*k,flip=cos(angle)<0
   a+=pose.x*k*(flip?-1:1)
   if(animal.parents.length&&w.time-animal.born<10)markers.push({x:a,y:b-height-10,animal,color:'#e04c80',ill:'birth'})
   else if(animal.asleep&&(animal===selected||this.layer==='Life'||this.zoom>=2))markers.push({x:a,y:b-height-9,animal,color:animal.dormant?'#3179ae':'#505991',ill:animal.dormant?'cold':'sleep'})
   else if(animal.sick)markers.push({x:a,y:b-height-8,animal,color:'#8a36b9',ill:true})
   c.fillStyle='#102e3361';c.beginPath();c.ellipse(a+.05*u,b,width*.51,width*.21,0,0,pi*2);c.fill()
   if(animal===selected){
    c.strokeStyle='#ffffad';c.lineWidth=3;c.beginPath();c.ellipse(a,b,width*.59+5,width*.32+4,0,0,pi*2);c.stroke()
   }
   this.hits.push({a,b:b-height*.45-jump,animal,r:Math.max(13,width*.52,height*.54)})
   list.push({a,b,width,height,img,jump,effect:this.combat.effect(animal,clock),flip,opacity:animal===selected?1:animal.action==='Hiding'?.48:1-animal.shelter*.34})
  }
  list.sort((l,r)=>l.b-r.b)
  const focus=selected?this.project(selected.x,selected.z):null
  const radius=selected?u*(selected.p?.reach??1):0
  for(let {a,b,width,img,tree,jump=0,height,flip,fruit,dead,opacity,effect} of list){
   if(a+width<0||a-width>innerWidth||b+width<0||b-width>innerHeight)continue
   if(dead){
    c.save();c.globalAlpha=.89-dead.rot*.35;c.filter='grayscale(1) brightness(.65)'
    const h=Math.min(width*.52,width*img.height/img.width*.65)
    c.drawImage(img,a-width/2,b-h*.89,width,h);c.restore()
    if(effect){
     c.save();c.translate(a,b+h*.06);paintCombat(c,img,width,h,effect);c.restore()
     actions.push([a,b-h*.35,width,h,false,effect])
    }
    continue
   }
   if(height){
    c.save()
    c.globalAlpha=opacity
    c.translate(Math.round(a),Math.round(b-jump))
    if(flip)c.scale(-1,1)
    c.imageSmoothingEnabled=width<img.width*.95
    c.drawImage(img,-width*.5,-height*.95,width,height)
    if(effect){
     paintCombat(c,img,width,height,effect)
     actions.push([a,b-jump-height*.45,width,height,flip,effect])
    }
    c.restore()
    continue
   }
   if(this.layer&&tree)c.globalAlpha=.28
   if(focus&&tree&&Math.abs(a-focus[0])<width*.3+radius&&b>focus[1]-radius&&b-focus[1]<width*.77+radius)c.globalAlpha=.16
   c.drawImage(img,a-width/2,b-width*(tree?.78:fruit?.82:.68)-jump,width,width)
   if(tree)c.globalAlpha=1

  }
  if(this.shade>.001){
   c.save()
   const dusk=1-Math.abs(this.shade*2-1)
   c.fillStyle='rgba(255,141,62,'+(dusk*.058)+')'
   c.fillRect(0,0,innerWidth,innerHeight)
   const sky=c.createLinearGradient(0,0,innerWidth*.26,innerHeight)
   sky.addColorStop(0,'rgba(13,22,77,'+(.6*this.shade)+')')
   sky.addColorStop(1,'rgba(21,36,94,'+(.48*this.shade)+')')
   c.fillStyle=sky;c.fillRect(0,0,innerWidth,innerHeight)
   if(this.shade>.4){
    for(let i=0;i<278;i++){
     const [x,y]=this.project((i*37.2%112)-56+.42*sin(clock+i),(i*13.7%82)-41+.37*cos(clock+i))
     c.fillStyle='rgba(254,255,176,'+((this.shade-.4)*(.7+.66*sin(clock*2+i)))+')'
     c.fillRect(x,y,2,2)
    }
   }
   c.restore()
  }
  if(this.layer||selected?.p&&!selected.dead){
   c.save();c.lineCap='round';c.lineWidth=2
   const link=(l,r,color,thick=2)=>{
    const [x,y]=this.project(l.x,l.z),[X,Y]=this.project(r.x,r.z)
    c.strokeStyle=color;c.lineWidth=thick;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
   }
   if(this.layer==='Habitats'||this.layer==='Groups'){
    for(const a of w.animals){
     if(this.layer==='Groups'&&!a.group)continue
     const color=this.layer==='Groups'?'hsl('+a.group*137.5+' 93% 70%)':colors[biome(a.x,a.z)]
     const [x,y]=this.project(a.x,a.z)
     c.strokeStyle='#13242b91';c.lineWidth=4
     c.beginPath();c.ellipse(x,y,u*.5,u*.27,0,0,pi*2);c.stroke()
     c.lineWidth=2;c.strokeStyle=color;c.stroke()
    }
   }
   if(this.layer==='Groups'||selected?.p){
    for(const {a,b,help} of w.links){
     if(a.dead||b.dead||(!this.layer&&a!==selected&&b!==selected))continue
     if(this.layer&&(!a.group||a.group!==b.group))continue
     link(a,b,'#1726278c',4)
     link(a,b,help?'#fff6ae':'#a1f9e8',1.8)
    }
   }
   if(this.layer==='Events'||selected?.p){
    for(const a of w.animals){
     const b=a.intent?.prey,t=a.intent?.screen
     if(this.layer!=='Events'&&a!==selected&&selected!==b&&selected!==t)continue
     if(b&&!b.dead)link(a,b,'#ff6862',2.7)
     if(t&&!t.dead)link(a,t,'#ffe07a',2.7)
    }
   }
   if(this.layer==='Life'||selected?.p){
    for(const a of w.animals){
     const mate=a.intent?.mate,rival=a.intent?.rival
     if(this.layer!=='Life'&&a!==selected&&mate!==selected&&rival!==selected)continue
     if(mate&&!mate.dead){
      c.setLineDash(mate.intent?.mate===a?[]:[4,6])
      link(a,mate,'#ff96c3',2.2);c.setLineDash([])
     }
     if(rival&&!rival.dead)link(a,rival,'#ffa561',2.6)
     if(a.site&&a.g.site>.32&&a.site.value>.21){
      const [x,y]=this.project(a.site.x,a.site.z)
      c.fillStyle='#ffd0611c';c.strokeStyle='#ffcd6aa1';c.lineWidth=1.4
      c.beginPath();c.ellipse(x,y,3*u,3*u*H,0,0,pi*2);c.fill();c.stroke()
     }
    }
   }
   if(selected?.trail&&!selected.dead){
    c.lineWidth=2.5;c.strokeStyle='#fffccddd';c.setLineDash([4,5]);c.beginPath()
    for(const point of selected.trail)c.lineTo(...this.project(point.x,point.z))
    c.lineTo(...this.project(selected.x,selected.z));c.stroke()
   }
   c.restore()
  }
  for(const args of actions)drawAction(c,...args)
  for(const m of markers){
   marker(c,m.x,m.y,m.color,m.ill)
   this.hits.push({a:m.x,b:m.y,r:12,animal:m.animal})
  }
  if(w.climate===1||localTemp(w.temp,biome(this.x,this.z))<1){
   let rain=w.climate===1
   if(rain){c.fillStyle='#264a6340';c.fillRect(0,0,innerWidth,innerHeight)}
   c.fillStyle='#ffffffbc'
   for(let i=0;i<340;i++)c.fillRect((i*743+clock*24)%innerWidth,(i*377+clock*(rain?390:45))%innerHeight,rain?1:3,rain?11:3)
  }
 }
 hit(x,y){
  let d=Infinity,result
  for(let h of this.hits){
   let l=Math.hypot(h.a-x,h.b-y)
   if(l<h.r&&l<d){d=l;result=h.animal}
  }
  return result
 }
}
