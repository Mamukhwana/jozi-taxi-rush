import {strict as assert} from 'node:assert'
import {releaseBoom,trafficBoom,trafficWeight} from '../dist/presentation.js'
const weight = (d,fwd,keep,opt={})=>trafficWeight(d*d,fwd,107,keep,!!opt.cpu,!!opt.fast,!!opt.photo)
assert.equal(weight(108,90,false),Infinity)
assert.ok(Number.isFinite(weight(108,90,true)))
assert.equal(weight(115,90,true),Infinity)
assert.equal(weight(25,-15,false),Infinity)
assert.ok(Number.isFinite(weight(25,-15,true)))
assert.equal(weight(27,4,false,{cpu:true}),Infinity)
assert.ok(Number.isFinite(weight(27,4,true,{cpu:true})))
assert.equal(weight(50,6,false,{fast:true}),Infinity)
assert.ok(Number.isFinite(weight(50,6,true,{fast:true})))
assert.ok(Number.isFinite(weight(50,-25,false,{fast:true,photo:true})))
assert.ok(weight(46,45,true)<weight(44,44,false))
assert.ok(weight(37,37,false)<weight(46,45,true))
assert.ok(weight(18,18,false)<weight(22,22,true))
const car=(x,z,extra={})=>Object.freeze({yaw:0,length:4.6,model:'quest',
  mesh:{position:{x,z},visible:true},...extra})
const cast=(...cars)=>trafficBoom(0,1.45,0,0,2.73,8.52,cars)
assert.equal(cast(),1)
assert.equal(cast(car(4,5)),1)
assert.equal(cast(car(0,-5)),1)
assert.equal(cast(car(0,5)),1) // clears a low sedan's roof
const minibus=car(0,6.8,{length:5.38,model:'taxi'})
const fraction=cast(minibus)
assert.ok(fraction>=.36&&fraction<.55)
assert.ok(cast(car(0,6.8,{length:5.38,model:'taxi',yaw:Math.PI/2}))>fraction)
assert.equal(cast(car(0,6,{model:'taxi',mesh:{position:{x:0,z:6},visible:false}})),1)
assert.equal(releaseBoom(1,fraction,1/60),fraction)
assert.equal(releaseBoom(fraction,1,0),1)
let previous=fraction
for(let frame=0;frame<60;frame++){
 const next=releaseBoom(previous,1,1/60)
 assert.ok(next>previous&&next<1)
 previous=next
}
assert.ok(previous>.99)
assert.equal(cast(minibus),fraction)
console.log('Traffic hysteresis, bounded chase-boom safety, rotated vehicles and smooth camera recovery passed.')
