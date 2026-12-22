// Keep smoothing on the presentation side: never move a collision body.
import {clamp,wrap} from './roads.js'

const amount = f => clamp(f,0,1)
const linear = (a,b,t) => a+(b-a)*t
const angular = (a,b,t) => wrap(a+wrap(b-a)*t)
const contiguous = (a,b) => Math.abs(a.x-b.x)+Math.abs(a.z-b.z)<=2

export function sampleWalker(w,previous,fraction){
  if(!previous||previous.walker!==w||!contiguous(previous,w)||fraction>=1)return w
  const t=amount(fraction)
  return {
    x:linear(previous.x,w.x,t),y:linear(previous.y,w.y,t),z:linear(previous.z,w.z,t),
    yaw:angular(previous.yaw,w.yaw,t),phase:angular(previous.phase,w.phase,t),
    run:linear(previous.run,w.run,t),motion:linear(previous.motion,w.motion,t),
    turn:linear(previous.turn,w.turn,t),age:linear(previous.age,w.age,t),side:w.side,
  }
}

export function placeTraffic(position,car,time,fraction){
  if(fraction>=1||car.renderStep!==time||
      Math.abs(car.prevX-car.x)+Math.abs(car.prevZ-car.z)>2){
    position.set(car.x,.01,car.z)
    return
  }
  const t=amount(fraction)
  position.set(linear(car.prevX,car.x,t),.01,linear(car.prevZ,car.z,t))
}

// Existing meshes get a small exit margin. The budget stays fixed; a
// genuinely closer newcomer can still displace the far end of the set.
export function trafficWeight(d2,fwd,range,retained,cpu,fast,photo){
  const d=Math.sqrt(d2),margin=retained?8:0
  if(d>=range+margin)return Infinity
  if(!photo){
    if(fwd< -14-margin)return Infinity
    if(cpu&&d>20+margin&&fwd<d*.44-margin)return Infinity
    if(!cpu&&fast&&d>32+margin&&fwd<d*.27-margin)return Infinity
  }
  return d-margin*.625*clamp((d-20)/15,0,1)
}

// Earliest entry of the look-at-to-lens sightline into a box around a
// traffic vehicle's current *rendered* position. No collision state changes.
export function trafficBoom(ax,ay,az,bx,by,bz,cars){
  let safe=1
  for(const car of cars){
    const pos=car.mesh?.position
    if(!pos||car.mesh.visible===false)continue
    const rx=ax-pos.x,rz=az-pos.z,dx=bx-ax,dz=bz-az
    if(Math.abs(rx)>Math.abs(dx)+4||Math.abs(rz)>Math.abs(dz)+4)continue
    const s=Math.sin(car.yaw),c=Math.cos(car.yaw)
    const x=rx*c+rz*s,z=rz*c-rx*s,ux=dx*c+dz*s,uz=dz*c-dx*s
    const tall=car.model==='taxi'||car.model==='siyaya'
    const height=tall?2.65:['hilux','bakkie','suv'].includes(car.model)?2.12:1.75
    const halfLength=(car.length||4.5)*.5+.42
    const halfWidth=tall?1.29:1.32
    let enter=0,exit=safe
    function clip(p,v,lo,hi){
      if(Math.abs(v)<1e-8)return p>=lo&&p<=hi
      const a=(lo-p)/v,b=(hi-p)/v
      enter=Math.max(enter,Math.min(a,b))
      exit=Math.min(exit,Math.max(a,b))
      return exit>enter
    }
    if(clip(x,ux,-halfWidth,halfWidth)&&clip(z,uz,-halfLength,halfLength)&&clip(ay,by-ay,-.05,height)){
      // Do not disable the camera if a car already overlaps the taxi's
      // focal point. The closest useful lens position is 36% of the boom.
      safe=Math.min(safe,Math.max(.36,enter-.035))
    }
  }
  return safe
}

export function releaseBoom(previous,safe,dt){
  if(safe<=previous||!(dt>0))return safe
  return Math.min(safe,previous+(1-previous)*(1-Math.exp(-7*dt)))
}
