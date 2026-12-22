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
