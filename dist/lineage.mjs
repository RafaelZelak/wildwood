export function distance(a,b){
 const x=a.look,y=b.look
 const color=Math.abs(x.hue-y.hue)/180
 const physiology=Math.hypot((a.fluidity-b.fluidity)*.5,(a.stability-b.stability)*.45,a.adipose-b.adipose,a.seal-b.seal,a.cooling-b.cooling,a.heat-b.heat)
 const anatomy=Math.hypot(a.claw-b.claw,a.scent-b.scent,a.focus-b.focus,a.fangs-b.fangs,a.molars-b.molars)
 const form=.48*Math.abs(x.complexity-y.complexity)+.24*Math.min(color,2-color)+.35*Math.abs(x.build-y.build)+.21*Math.abs(x.curve-y.curve)
  +.14*Math.abs(x.crest-y.crest)+.16*Math.abs(x.tail-y.tail)+.16*Math.abs(x.fin-y.fin)
  +.28*Math.abs(Math.log(x.span/y.span))+.18*Math.abs(Math.log(x.stretch/y.stretch))
  +.26*Math.abs(Math.min(1,x.legs)-Math.min(1,y.legs))
  +.23*Math.abs(a.fins-b.fins)+.21*Math.abs(a.enzyme-b.enzyme)+.14*Math.abs(a.grip-b.grip)
  +.16*Math.abs(a.fur-b.fur)+.19*Math.abs(a.plume-b.plume)+.17*Math.abs(a.scales-b.scales)
  +.16*Math.abs(a.stride-b.stride)+.17*Math.abs(a.shell-b.shell)
 return Math.hypot(form,.24*physiology,.29*anatomy)
}
export function classify(w,p){
 let nearest=null,score=.52
 for(const [id,rep] of w.forms){
  const d=distance(p,rep)
  if(d<score){score=d;nearest=id}
 }
 if(nearest===null){nearest=++w.formId;w.forms.set(nearest,p)}
 return nearest
}
export function relatives(w,id,up=false){
 const found=new Map([[id,0]])
 for(const [n,depth] of found){
  const node=w.tree.get(n)
  for(const next of up?node.parents:node.offspring)if(!found.has(next))found.set(next,depth+1)
 }
 found.delete(id)
 return found
}
