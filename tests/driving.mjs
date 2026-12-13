import {Shift} from '../dist/sim.js'
import assert from 'node:assert/strict'
import {drive, freshTaxi, topSpeed, route, sandtonStops, stops, recover} from '../dist/roads.js'

const dt=1/60
const m1=()=>({...freshTaxi(),x:614.4,z:-400,yaw:0})
function run(p,frames,input){
  let impact=0
  for(let i=0;i<frames;i++)impact=Math.max(impact,drive(p,dt,input))
  return impact
}

// A full-power run on the connector and a straight in the CBD.
for(const p of [m1(),freshTaxi()]){
  let hundred
  for(let i=1;i<=60*20;i++){
    assert.equal(drive(p,dt,{up:true}),0)
    if(!hundred&&p.v*3.6>=100)hundred=i*dt
    assert(p.v<=topSpeed)
  }
  assert(hundred>6&&hundred<8)
  assert.equal(Math.round(p.v*3.6),140)
  run(p,90,{})
  assert(p.v<topSpeed&&p.v>30)
  run(p,135,{brake:true,up:true})
  assert.equal(p.v,0)
  assert(p.braking&&!p.throttle)
}

// A tap nudges the taxi. Holding the same button a little over half a
// second changes one lane. On release it settles parallel to the M1.
function offset(frames,keys){
  const p={...m1(),v:topSpeed}
  assert.equal(run(p,frames,{up:true,...keys}),0)
  assert.equal(run(p,115,{up:true}),0)
  assert(Math.abs(p.yaw)<.002)
  return p.x-m1().x
}
const tap=offset(6,{right:true}),lane=offset(35,{right:true})
assert(tap>.1&&tap<.35)
assert(lane>3.4&&lane<3.9)
assert(Math.abs(offset(35,{steer:.5})-lane/2)<.18)
assert(Math.abs(offset(6,{left:true})+tap)<.01)
assert.equal(offset(8,{left:true,right:true}),0)

// Holding the brake cannot select reverse while pulling up to a stop.
const p=freshTaxi()
p.v=10
run(p,70,{down:true})
assert.equal(p.v,0)
assert(!p.throttle&&p.braking)
run(p,20,{down:true})
assert(p.v<0&&p.throttle&&!p.braking)
run(p,180,{down:true})
assert.equal(p.v,-6)
recover(p,stops[0])
assert.equal(p.reverseDelay,0)
assert.equal(p.v,0)

// Even a long frame must hit walls in both districts and the workshop.
// Compare against a fixed-rate trace to catch skipped collision steps.
for(const [x,z,yaw] of [[450,-4,0],[550,4,Math.PI],[540,-1904,0],[486,-24,0],[615,-840,-Math.PI/2]]){
  const a={...freshTaxi(),x,z,yaw,v:topSpeed},b={...a}
  const hit=drive(a,.15,{up:true})
  assert(hit>.3,'missed a kerb at '+x+', '+z)
  assert.equal(hit,run(b,9,{up:true}))
  assert.deepEqual(a,b)
  assert(a.v<0)
}

// Damage progressively limits power all the way to a crawl, leaving the
// workshop reachable. Repairs immediately restore full engine power.
const g1=new Shift()
g1.cars.lines=[]
Object.assign(g1.p,m1())
for(const damage of [30,65,100,0]){
  g1.damage=damage
  g1.p.v=topSpeed
  g1.tick(dt,{up:true})
  assert.equal(Math.round(g1.p.v*3.6),damage===100?27:damage===65?84:140)
}

// A cached route follows a moving player and can be retargeted without
// retaining stale street choices or edits to an earlier list of points.
const g=m1()
for(const target of [sandtonStops[1],sandtonStops[3],stops[2]]){
  const a=route(g,target)
  a.pts[1].x=9999
  g.z-=30
  const b=route(g,target)
  assert.deepEqual(b.pts[0],{x:g.x,z:g.z})
  assert(!b.pts.some(q=>q.x===9999))
  assert.equal(b.pts.at(-1).x,target.x)
  assert.equal(b.pts.at(-1).z,target.z)
}
console.log('140 km/h run, steering, brake hold, collision steps and moving GPS checks passed.')
