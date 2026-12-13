// One optional kerbside pickup per directed street segment. The coordinates
// are the taxi's stopping position. The pedestrian stands 3.62 m to its left.
import {edges,blocks,northBlocks,HALF,stops,sandtonStops,rng} from './roads.js'
import {peak,shifts} from './time.js'

const neighbourhoods=blocks.concat(northBlocks)
const reserved=stops.concat(sandtonStops)
const locations=[]
const lane=5.62,pavement=lane+3.62
function clear(x,z){
  // Leave the two driveways, JMPD approach and the rank entrances open.
  if(Math.abs(z)<12&&(Math.abs(x-486)<15||(x>637&&x<715)||(x>0&&x<180)))return false
  if(Math.abs(z+94)<12&&x>1095&&x<1285)return false
  if(Math.abs(z+1900)<12&&x>620&&x<765)return false
  return reserved.every(t=>(t.x-x)**2+(t.z-z)**2>=22**2)
}
function awayFromFurniture(b,h,u,side){
  if(b.i===6&&b.j===2&&h&&side===1)return Math.abs(u-508)>2
  if(h){
    // Lamp posts are set in from the kerb at 47 m intervals.
    const d=(u-b.x)*side+b.w/2-HALF
    return Math.abs(d-17-47*Math.round((d-17)/47))>1.6
  }
  if(b.newtown&&[228,284,323,331].some(z=>Math.abs(u-z)<2))return false
  // Fixed bollards down the north-south pavements.
  const d=u-b.z+b.d/2-HALF-5
  return Math.abs(d-8*Math.round(d/8))>1.1
}

for(const [index,e] of edges.entries()){
  const {h,a,length}=e
  if(e.name==='M1 North'||length<40)continue
  for(const side of [1,-1]){
    const id=2*index+(side===1?1:2)
    const random=rng(Math.imul(id,0x9e3779b1))
    const yaw=h?side*Math.PI/2:side===1?Math.PI:0
    const x0=a.x+(h?length/2:side*pavement)
    const z0=a.z+(h?-side*pavement:length/2)
    // Missing pavements on the map perimeter and the closed rank blocks
    // cannot be used for roadside pickups.
    const b=neighbourhoods.find(q=>Math.abs(x0-q.x)<q.w/2&&Math.abs(z0-q.z)<q.d/2)
    if(!b||b.rank)continue
    const first=h&&a.x===430&&a.z===0&&side===1
    const regular=first||random()<.65
    for(let k=0;k<20;k++){
      // Keep the first passenger visible between the workshop and Loveday.
      const t=first?73:20+random()*(length-40)
      const x=a.x+(h?t:side*lane),z=a.z+(h?-side*lane:t)
      if(!clear(x,z)||!awayFromFurniture(b,h,h?x:z,side))continue
      locations.push({regular,point:{x,z,yaw,id}})
      break
    }
  }
}

export function hailsFor(game){
  const rush=peak(game.minutes??shifts[game.period??1].start)
  // Fresh records per shift let the boarding logic mark a hail as served
  // without changing its ID or position the next time this street is used.
  const out=[]
  for(const {point,regular} of locations)if(rush||regular)out.push({...point})
  return out
}
