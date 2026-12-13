import assert from 'node:assert/strict'
import {Shift} from '../dist/sim.js'
import {dist,stops} from '../dist/roads.js'

const early=new Shift(4732,false,4),morning=new Shift(4732,false,0)
const peak=new Shift(4732,false,5),day=new Shift(),night=new Shift(4732,false,3)
const count=g=>g.cars.all.length
const close=g=>g.cars.all.filter(c=>dist(c,g.p)<150).length
assert.equal(early.minutes,300)
assert.equal(peak.minutes,420)
assert(count(early)<.33*count(day))
assert(count(peak)>1.3*count(day))
assert(count(night)<count(morning)&&count(morning)<count(peak))
assert(close(peak)>close(early)*3)
assert.equal(count(day),count(new Shift(4732,false,2)))
assert.deepEqual(peak.cars.all.map(c=>[c.id,c.x,c.z]),new Shift(4732,false,5).cars.all.map(c=>[c.id,c.x,c.z]))

function trafficState(g){
  const ids=new Set(g.cars.all.map(c=>c.id))
  assert.equal(ids.size,count(g))
  for(const {list,l,side,lane} of g.cars.lines){
    const span=l.max-l.min
    for(const [i,c] of list.entries()){
      assert(ids.delete(c.id),'each car belongs to exactly one active lane')
      assert.equal(c.x,l.h?c.u:lane)
      assert.equal(c.z,l.h?lane:c.u)
      assert(c.u>=l.min&&c.u<=l.max&&c.v>=0)
      if(list.length>1){
        const next=list[(i+1)%list.length]
        const gap=((next.u-c.u)*side+span)%span
        assert(gap>=5.6999,'headway fell below the queue spacing')
      }
    }
  }
  assert.equal(ids.size,0)
}
for(const g of [early,morning,peak,day,night])trafficState(g)

const visible=g=>new Set(g.cars.all.filter(c=>dist(c,g.p)<205||g.walker&&dist(c,g.walker)<205))
const change=new Shift(7572,false,4)
change.walker={x:1045,z:0,yaw:0}
for(const hour of [5,4,1,3,0,2,4,5]){
  const before=visible(change)
  change.changeTime(hour)
  const after=visible(change)
  assert.equal(after.size,before.size)
  for(const c of before)assert(after.has(c),'nearby vehicles must retain identity on a clock change')
  trafficState(change)
}
assert(count(change)>count(day)*1.25)
// Opponents remain in their lane when a contest spans a quieter period.
const opponent=change.cars.all.find(c=>c.kind==='taxi'&&dist(c,change.p)>500)
assert(opponent)
change.rivals={opponent}
change.changeTime(4)
assert(change.cars.all.includes(opponent))

// Leave the player on the original block while the two hours pass. Cars
// flow into its neighbourhood from outside the camera and the minimap.
early.started=true
early.explore(stops[2],true)
const initial=close(early)
let old=count(early)
for(let step=0;step<3010;step++){
  early.tick(.1,{})
  if(step%250===0){
    trafficState(early)
    assert(count(early)>=old)
    old=count(early)
  }
}
assert(early.minutes>=420)
assert(count(early)>count(peak)*.94)
assert(close(early)>initial*2.5)
trafficState(early)
console.log('Traffic checks passed. Cars within 150 m at 05:00 / 07:00 / 11:00:',initial,close(peak),close(day))
