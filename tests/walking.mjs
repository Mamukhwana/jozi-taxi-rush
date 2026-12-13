import assert from 'node:assert/strict'
import {Shift} from '../dist/sim.js'
import {canEnter,toggleWalk,stepWalk} from '../dist/walking.js'
import {freshTaxi,dist} from '../dist/roads.js'

const fresh=()=>({p:freshTaxi(),walker:null,cars:{all:[]}})
const move=(g,seconds,keys={up:true},fps=60)=>{
  for(let i=0;i<seconds*fps;i++)stepWalk(g,keys,1/fps)
}
for(const field of ['hold','door','towing','washing']){
  const g=fresh()
  g[field]=1
  assert.equal(toggleWalk(g),false)
  assert.equal(g.walker,null)
}
{
  const g=fresh()
  g.p.v=2
  assert.equal(toggleWalk(g),false)
  g.p.v=0
  g.police={checking:true}
  assert.equal(toggleWalk(g),false)
}
for(const siyaya of [false,true])for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2,.35]){
  const g=fresh()
  Object.assign(g.p,{x:430,z:0,yaw,siyaya})
  const saved={...g.p}
  assert(toggleWalk(g))
  const w=g.walker
  const along=(w.x-g.p.x)*Math.cos(yaw)+(w.z-g.p.z)*Math.sin(yaw)
  assert(along>1.4,'Driver should emerge on the right side')
  assert(canEnter(g))
  move(g,2.2)
  assert(w.meters>3)
  assert(!toggleWalk(g),'Cannot enter remotely')
  assert.deepEqual([g.p.x,g.p.z,g.p.yaw],[saved.x,saved.z,saved.yaw])
  move(g,3.2,{down:true})
  assert(canEnter(g))
  assert(toggleWalk(g))
  assert.equal(g.walker,null)
}
{
  const g=fresh()
  g.cars.all.push({x:461.31,z:-4,yaw:Math.PI/2,length:4,v:1})
  assert(toggleWalk(g))
  assert(g.walker.side===-1,'Blocked driver door must not spawn driver in another vehicle')
  g.walker.yaw=Math.PI
  move(g,2)
  assert(g.walker.z<g.p.z-1.2,'Must not cross parked taxi')
}
{
  const results=[]
  for(const fps of [30,60,120]){
    const g=fresh()
    toggleWalk(g)
    Object.assign(g.walker,{x:850,z:0,yaw:0})
    move(g,1,{up:true,brake:true},fps)
    results.push(g.walker.meters)
    assert(g.walker.run>.9)
    move(g,4,{up:true,brake:true},fps)
    assert(g.walker.z>=-12.72&&g.walker.z<-12.5,'Stop at building facades')
    assert(g.walker.y>.12,'Step up onto pavement')
    move(g,.5,{right:true},fps)
    assert(g.walker.yaw>.82)
  }
  assert(Math.max(...results)-Math.min(...results)<.05)
}
{
  const g=fresh()
  toggleWalk(g)
  const w=g.walker
  for(const x of [486,698]){
    Object.assign(w,{x,z:-6,yaw:0,v:0,turn:0})
    move(g,7,{up:true,brake:true})
    assert(w.z<-28&&w.z>-29,'Workshop and wash bays must stay accessible')
  }
  Object.assign(w,{x:84,z:-9,yaw:0,v:0,turn:0})
  move(g,7,{up:true,brake:true})
  assert(w.z<-22,'Bree rank central lane stays open')
  Object.assign(w,{x:620,z:-900,yaw:Math.PI*.5,v:0,turn:0})
  move(g,6,{up:true,brake:true})
  assert(w.x<=631&&w.x>630,'Stay on the M1 connector')
}
{
  const g=new Shift()
  const start={...g.p}
  assert(toggleWalk(g))
  for(let i=0;i<180;i++)g.tick(1/60,{up:true})
  assert(dist(g.p,start)<.001)
  assert.equal(g.odometer,0)
  assert.equal(g.board,0)
  assert(g.walker.meters>3)
  assert(!toggleWalk(g))
  g.reset()
  assert(dist(g.p,start)<.001)
}
// A passing car should brake for someone crossing independently of the
// parked taxi. Keep the lane clear of other vehicles for this check.
{
  const g=new Shift()
  assert(toggleWalk(g))
  const lane=g.cars.lines.find(({l,lane,side})=>l.h&&l.c===0&&side===1&&lane===-1.95)
  const car=lane.list[0]
  lane.list=[car]
  Object.assign(car,{x:462,u:462,v:8,ignore:0})
  g.cars={all:[car],lines:[lane]}
  Object.assign(g.walker,{x:482,z:lane.lane})
  for(let i=0;i<480;i++)g.tick(1/60,{})
  assert(car.x>474&&car.x+car.length*.5<481.12)
  assert(car.v<.15)
  assert.equal(g.walker.x,482)
  assert.equal(g.walker.z,lane.lane)
}
console.log('On foot: parking, doors, walking, running, ramps, street and vehicle collisions passed.')
