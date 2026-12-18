import {markup} from './language.mjs'
import {habitats,biome,colors,XMAX,ZMAX,tiles,localTemp} from './habitat.mjs'
const base=document.createElement('canvas')
const W=base.width=XMAX*4,H=base.height=ZMAX*4
const layer=base.getContext('2d')
for(let i=0;i<habitats.length;i++){
 for(const {x,z} of tiles[i]){
  const left=(x+XMAX)*2-1,top=(z+ZMAX)*2-1
  layer.fillStyle=colors[i];layer.fillRect(left,top,2,2)
  layer.fillStyle='rgba(16,44,43,'+(.12+.07*Math.cos(x*.73+z*.32)+.05*Math.sin(z*.32))+')'
  layer.fillRect(left,top,2,2)
 }
}
export function paint(canvas,w,view,full=false){
 const c=canvas.getContext('2d')
 c.save()
 c.scale(canvas.width/W,canvas.height/H)
 c.imageSmoothingEnabled=false
 c.drawImage(base,0,0)
 c.translate(W/2,H/2)
 if(w.barrier){c.fillStyle='#583716';c.fillRect(11,-H/2,2,H)}
 if(full){
  for(const s of w.shelters){
   c.fillStyle='#143636';c.strokeStyle='#eff9f4';c.lineWidth=.47
   c.beginPath();c.moveTo(s.x*2-1.7,s.z*2+1.3);c.lineTo(s.x*2,s.z*2-1.6);c.lineTo(s.x*2+1.7,s.z*2+1.3);c.closePath();c.fill();c.stroke()
  }
 }
 for(const a of w.animals){
  const x=a.x*2,z=a.z*2
  c.fillStyle='#183b4099';c.fillRect(x-1.3,z-1.3,2.6,2.6)
  c.fillStyle=a.asleep?'#c6defd':'#ffffff';c.fillRect(x-.8,z-.8,1.6,1.6)
 }
 c.translate(view.x*2,view.z*2)
 c.rotate(-view.angle)
 const dx=innerWidth/(view.unit||32),dz=innerHeight/.61/(view.unit||32)
 for(const [stroke,width] of [['#142c36aa',2.8],['white',1.3]]){
  c.strokeStyle=stroke;c.lineWidth=width;c.strokeRect(-dx,-dz,2*dx,2*dz)
 }
 c.restore()
}
export function openAtlas(w,view,panel,dialog,jump){
 panel('World atlas','atlas','<p>Select a biome or a point on the map. Dots show organisms and triangles mark natural shelters.</p><canvas id="overview" width="672" height="492"></canvas><div id="atlasGrid"></div>',true)
 const atlas=dialog.querySelector('#overview')
 paint(atlas,w,view,true)
 atlas.onclick=e=>{
  const x=(e.offsetX/atlas.clientWidth*2-1)*XMAX,z=(e.offsetY/atlas.clientHeight*2-1)*ZMAX
  const site=w.shelters.find(s=>(s.x-x)**2+(s.z-z)**2<1.3)
  jump(site?.x??x,site?.z??z,site)
 }
 for(const [i,name] of habitats.entries()){
  const residents=w.animals.filter(a=>a.home===i)
  const b=document.createElement('button')
  const spots=w.shelters.filter(s=>s.home===i)
  let point, best=-Infinity
  for(const tile of tiles[i]){
   const {x,z}=tile
   const margin=Math.min(20,XMAX-Math.abs(x),ZMAX-Math.abs(z))
   const nearby=o=>Math.max(0,1-((x-o.x)**2+(z-o.z)**2)/100)
   let score=margin*1.6
   for(const site of spots)score+=nearby(site)*(1+site.quality)
   for(const a of residents)score+=nearby(a)*.45
   for(const dx of [-6,0,6])for(const dz of [-6,0,6])if(biome(x+dx,z+dz)===i)score++
   if(score>best){best=score;point=tile}
  }
  b.innerHTML=markup('<i style="background:'+colors[i]+'"></i><span>'+name+'<small>'+residents.length+' alive · '+spots.length+' shelters</small></span><b>'+Math.round(localTemp(w.temp,i))+'°C</b>')
  b.onclick=()=>jump(point.x,point.z,null,1.58)
  dialog.querySelector('#atlasGrid').append(b)
 }
}
export const label=(view)=>habitats[biome(view.x,view.z)]
