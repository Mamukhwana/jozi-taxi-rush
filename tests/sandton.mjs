import assert from 'node:assert/strict'
import {northX,northZ,northBlocks,sandtonStops,edges,lanes,stops,route,angle,dist,wrap,freshTaxi,drive,lights,locate} from '../dist/roads.js'
import {Shift} from '../dist/sim.js'

const north=edges.filter(e=>e.a.north)
assert.equal(northBlocks.length,(northX.length-1)*(northZ.length-1))
assert.equal(north.length,41)
assert.equal(lanes.filter(l=>l.north).length,10)
for(const e of north){
  assert(e.a.x<=e.b.x&&e.a.z<=e.b.z&&e.length>0)
  assert(e.a.edges.includes(e)&&e.b.edges.includes(e))
  const n=e.a,signal=lights(n,11)
  assert([0,1,2].includes(signal[0])&&[0,1,2].includes(signal[1]))
  const start={x:(n.x+e.b.x)/2,z:(n.z+e.b.z)/2,yaw:angle(n,e.b)}
  assert.equal(locate(start).e,e)
  for(const target of [stops[2],stops[5],...sandtonStops]){
    const plan=route(start,target)
    assert(Number.isFinite(plan.len)&&dist(plan.pts.at(-1),target)<.01)
  }
  // Both outer lanes must be physically usable in both directions.
  for(const s of [-1,1]){
    const a=s>0?e.a:e.b,b=s>0?e.b:e.a
    const p={...freshTaxi(),x:a.x+(e.h?0:s*5.6),z:a.z+(e.h?-s*5.6:0),yaw:angle(a,b)}
    for(let i=0;i<60*95 && dist(p,b)>6;i++)assert.equal(drive(p,1/60,{up:true}),0)
    assert(dist(p,b)<6,e.name+' obstructed')
  }
}
for(const target of sandtonStops){
  const plan=route(freshTaxi(),target)
  assert(plan.len>1850&&plan.len<2600)
  assert(plan.pts.some(q=>Math.abs(q.x-620)<7&&q.z<-1610))
}

// A normal shift enters free roam. Drive to the Gautrain rank by following
// the GPS using the same keys and 60 Hz traffic simulation as the game.
const game=new Shift()
game.explore(sandtonStops[2],true)
assert(game.free)
assert(game.cars.all.filter(c=>c.z< -1620).length>100)
const waypoints=game.nav.pts.slice(1)
for(let frame=0;frame<60*440&&!game.near;frame++){
  const p=game.p
  if(waypoints.length>1&&dist(p,waypoints[0])<7.6)waypoints.shift()
  const d=dist(p,waypoints[0])
  const error=wrap(angle(p,waypoints[0])-p.yaw-.1*p.steer)
  const ceiling=Math.abs(error)>.4?6:Math.min(16,Math.sqrt(42+12*Math.max(0,d-9)))
  game.tick(1/60,{left:error<-.075,right:error>.075,up:p.v<ceiling-.35,brake:p.v>ceiling+1})
}
assert(game.near,JSON.stringify(game.p))
assert(!game.done&&!game.hold&&!game.patrol.active)
assert(game.odometer>1950)
console.log('Reached '+game.target.name+' from Loveday in '+Math.round(game.time)+'s with traffic. All '+north.length+' northern roads pass both ways.')
