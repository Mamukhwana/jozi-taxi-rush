import assert from 'node:assert/strict'
import {placeTraffic,sampleWalker} from '../dist/presentation.js'

const eps=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,`${actual} != ${expected}`)
const w=Object.freeze({x:1,y:.2,z:2,yaw:-Math.PI+.06,phase:-Math.PI+.12,
  run:.3,motion:.8,turn:.7,age:12,side:-1})
const previous=Object.freeze({...w,walker:w,x:.9,y:.1,z:1.95,
  yaw:Math.PI-.06,phase:Math.PI-.12,run:.1,motion:.6,turn:.1,age:11.98})
const interpolated=sampleWalker(w,previous,.5)
eps(interpolated.x,.95);eps(interpolated.y,.15);eps(interpolated.z,1.975)
eps(Math.abs(interpolated.yaw),Math.PI);eps(Math.abs(interpolated.phase),Math.PI)
eps(interpolated.run,.2);eps(interpolated.motion,.7);eps(interpolated.turn,.4)
eps(interpolated.age,11.99);assert.equal(interpolated.side,-1)
assert.equal(sampleWalker(w,{...previous,walker:{}},.5),w)
assert.equal(sampleWalker(w,{...previous,x:100},.5),w)
assert.equal(sampleWalker(w,null,.5),w)
assert.equal(sampleWalker(w,previous,1),w)
for(const rate of [30,60,120,144]){
  // Model a fixed step with variable render cadence. Progress never reverses
  // and each sample covers the same distance between rendered frames.
  let last=0
  for(let j=1;j<=rate;j++){
    const steps=j*60/rate,n=Math.floor(steps+1e-12)
    const next={...w,x:(n+1)/60},old={...next,walker:next,x:n/60}
    const x=sampleWalker(next,old,steps-n).x
    eps(x-last,1/rate);last=x
  }
  eps(last,1)
}
const car=Object.freeze({x:10,z:-2,prevX:9.8,prevZ:-2,renderStep:8})
const position={set(x,y,z){Object.assign(this,{x,y,z})}}
placeTraffic(position,car,8,.5);eps(position.x,9.9);eps(position.y,.01);eps(position.z,-2)
placeTraffic(position,car,8,1);eps(position.x,10)
placeTraffic(position,car,9,.5);eps(position.x,10)
placeTraffic(position,{...car,prevX:110},8,.5);eps(position.x,10)
placeTraffic(position,{x:8,z:2},8,.5);eps(position.x,8);eps(position.z,2)
assert.equal(car.prevX,9.8);assert.equal(w.x,1)
console.log('Presentation: 30/60/120/144 Hz interpolation, angle wrap, safe snaps and simulation immutability passed.')
