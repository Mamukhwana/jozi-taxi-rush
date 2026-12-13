// Ambient occlusion in local body coordinates for untextured paint shells.
// The front and back charts carry the bonnet folds and bumper valance, and
// both sides share a longitudinal door / wheelhouse chart. These textures
// contain neutral pigment only. Directional reflections use the live probe.
import * as T from './three.module.js'
const charts=new Map()
const profiles={
  citi:{half:1.91,roof:1.40,belt:.86,axles:[-1.182,1.218],hub:.291,arch:.347,seams:[-.819,.145,.94],sills:[.259,.366,.68,.71]},
  hilux:{half:2.67,roof:1.82,belt:1.261,axles:[-1.6725,1.4125],hub:.385,arch:.53,seams:[-1.16,-.157,.691,.80],sills:[.45,.538,.94,1.056]}
}
export function panelMap(kind){
  if(charts.has(kind))return charts.get(kind)
  const {half,roof,belt,axles,hub,arch,seams,sills}=profiles[kind]
  const c=document.createElement('canvas')
  c.width=768;c.height=512
  const p=c.getContext('2d')
  const truck=kind==='hilux'
  function fill(x,y,w,h,col){p.fillStyle=col;p.fillRect(x,y,w,h)}
  const y=(h)=>252*(1-h/roof)
  const z=t=>(.5+t/(half*2))*768
  const X=t=>384+t*348
  const shade=(a,b,...stops)=>{
    const g=p.createLinearGradient(0,a,0,b)
    stops.forEach((v,i)=>g.addColorStop(i/(stops.length-1),v))
    return g
  }
  fill(0,0,768,512,'#eaeaec')
  // Quarter panels. A dark return below the door bulge and under each
  // shoulder catches even on a pure white car in the noon light.
  p.save();p.beginPath();p.rect(0,0,768,254);p.clip()
  fill(0,0,768,y(0),shade(0,252,'#eeeeee','#ffffff','#fbfcfe','#d6d7d9','#ecedf0','#cbcbcc','#9a999a','#595758'))
  for(const x of axles){
    p.save();p.translate(z(x),y(hub));p.scale(768/(half*2),252/roof)
    const g=p.createRadialGradient(0,0,arch*.89,0,0,arch*1.49)
    ;['#11162193','#343c4b34','#ffffff2f','#76797d05','#40434900'].forEach((c,k)=>g.addColorStop(k/4,c))
    fill(-arch*1.5,-arch*1.5,3*arch,3*arch,g)
    p.restore()
  }
  const [base,low,fold,high]=sills
  fill(0,y(belt+.014),768,y(high)-y(belt+.014),shade(y(belt+.014),y(high),'#202b3a38','#f3fbff91','#ffffff00','#676d7a32','#e7e8ea99'))
  fill(0,y(high),768,y(fold)-y(high),shade(y(high),y(fold),'#f4f6ff86','#11192837','#111a241a','#30374006'))
  fill(z(seams[0]),y(low),z(seams[2])-z(seams[0]),y(base)-y(low),shade(y(low),y(base),'#1d20290d','#d8e2ef82','#37394446'))
  const handles=truck?[-.362,.445]:[-.009,.881]
  for(const edge of handles){
    const x=z(edge),h=y(truck?1.119:.797)
    p.save();p.translate(x,h);p.scale(1,.48)
    const g=p.createRadialGradient(0,0,1,0,0,17)
    g.addColorStop(0,'#0f141eb8');g.addColorStop(.7,'#2a313d59');g.addColorStop(1,'#0f172000')
    fill(-19,-19,38,38,g);p.restore()
  }
  p.restore()
  // Front / rear and top use a centred chart. Narrow highlights on the
  // longitudinal folds sit beneath the paint rather than above glass.
  fill(0,256,768,256,shade(256,508,'#edeeef','#eceef0','#e7e9eb','#e3e4e4','#cacacb','#a3a3a5','#777778'))
  for(let sign of [-1,1]){
    const start=X(sign*(truck?.47:.43)),end=X(sign*(truck?.68:.54))
    const g=p.createLinearGradient(start,0,end,0)
    ;['#ffffff00','#f4fbff82','#ffffffbf','#646a7937','#9ca3ae16','#ffffff00'].forEach((c,i)=>g.addColorStop(i/5,c))
    fill(Math.min(start,end),256+y(belt+.11),Math.abs(end-start),y(belt-.15)-y(belt+.11),g)
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  charts.set(kind,map)
  return map
}
export function projectPanels(g,kind){
  const {half,roof}=profiles[kind],{position:p,normal:n,uv}=g.attributes
  for(let i=0;i<p.count;i++){
    const side=Math.abs(n.getX(i))>.60
    const u=side?.5+p.getZ(i)/(2*half):.5+p.getX(i)*.453
    uv.setXY(i,u,1-((side?0:256)+252*(1-p.getY(i)/roof))/512)
  }
  return g
}
