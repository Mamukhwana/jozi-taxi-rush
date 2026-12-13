import assert from 'node:assert/strict'
import {hailsFor} from '../dist/hails.js'
import {blocks,northBlocks,edges,stops,sandtonStops,locate,dist,freshTaxi,HALF} from '../dist/roads.js'
import {peak,shifts} from '../dist/time.js'

const rush=hailsFor({minutes:420}),quiet=hailsFor({minutes:300})
const ids=new Map(rush.map(q=>[q.id,q]))
assert.equal(ids.size,rush.length)
assert(rush.length>edges.length*1.6)
assert(quiet.length/rush.length>.62&&quiet.length/rush.length<.68)
for(const q of quiet)assert.deepEqual(q,ids.get(q.id))
for(const {start:minutes} of shifts)assert.deepEqual(hailsFor({minutes}),peak(minutes)?rush:quiet)
assert.deepEqual(hailsFor({period:5}),rush)
const start=freshTaxi()
assert(quiet.some(q=>q.x>start.x+15&&q.x<stops[0].x-22&&q.z===-5.62&&q.yaw===start.yaw))
for(const district of [q=>q.x< -180,q=>q.z< -1600,q=>q.x>0&&q.z>0]){
  const headings=new Set(quiet.filter(district).map(q=>q.yaw))
  assert.equal(headings.size,4)
}
const used=new Set(),sites=[...blocks,...northBlocks]
for(const q of rush){
  const {e,x,z}=locate(q)
  const u=e.h?q.x-e.a.x:q.z-e.a.z
  assert(u>=19&&e.length-u>=19)
  assert.notEqual(e.name,'M1 North')
  const side=e.h?Math.sin(q.yaw):-Math.cos(q.yaw)
  assert(Math.abs(side)===1)
  const key=e.a.id+'-'+e.b.id+'-'+side
  assert(!used.has(key))
  used.add(key)
  const leftX=-Math.cos(q.yaw),leftZ=-Math.sin(q.yaw)
  assert(Math.abs(q.x-x-leftX*5.62)<1e-6)
  assert(Math.abs(q.z-z-leftZ*5.62)<1e-6)
  const a=q.x+3.62*leftX,b=q.z+3.62*leftZ
  const pavement=sites.find(t=>Math.abs(a-t.x)<t.w/2-HALF&&Math.abs(b-t.z)<t.d/2-HALF)
  assert(pavement&&!pavement.rank)
  assert([...stops,...sandtonStops].every(t=>dist(q,t)>=22))
  if(Math.abs(q.z)<10){
    assert(Math.abs(q.x-486)>=15&&Math.abs(q.x-698)>10)
    assert(Math.abs(q.x-670)>18)
  }
}
const again=hailsFor({minutes:420})
again[0].served=true
assert(!hailsFor({minutes:420})[0].served)
console.log('Hails verified at '+rush.length+' rush-hour and '+quiet.length+' off-peak positions with clear left pavements and stable IDs.')
