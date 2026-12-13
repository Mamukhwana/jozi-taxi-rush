import {Shift} from '../dist/sim.js'
import {stops,route,angle,dist,wrap} from '../dist/roads.js'
import assert from 'node:assert/strict'
// Exercise the same fixed-step driving and NPC physics as the browser.
// The test driver issues steering, throttle and brake commands only.
const period=Number(process.env.PERIOD||1)
let g=new Shift(undefined,process.argv.includes('--newtown'),period)
g.p.siyaya=process.argv.includes("--siyaya")
let demand=0,seen=[]
let leg=-1,waypoints=[],idx,best=1000,lasttime=0
for(let i=0;i<60*700&&!g.done;i++){
  let p=g.p,t=g.target
  if(g.index!==leg){
    leg=g.index; waypoints=route(p,t).pts.slice(1); console.log('route',waypoints.map(pt=>[pt.x,pt.z]))
    idx=0;best=10000;lasttime=i
  }
  let q=waypoints[idx],d=dist(p,q)
  if(d<7.6&&idx+1<waypoints.length){idx++;q=waypoints[idx];d=dist(p,q);best=d}
  let desired=angle(p,q)
  let error=wrap(desired-p.yaw-p.steer*.10)
  let maxSpeed=idx<waypoints.length-1?Math.min(16,Math.sqrt(42+12*Math.max(0,d-9))):Math.min(16,Math.sqrt(12*Math.max(0,d-3)))
  if(Math.abs(error)>.4)maxSpeed=Math.min(maxSpeed,6)
  if(dist(p,t)<7)maxSpeed=0
  let input={left:error<-.075,right:error>.075,up:p.v<maxSpeed-.35,brake:p.v>maxSpeed+1||maxSpeed===0}
  g.tick(1/60,input)
  if(g.events.length){
    for(let e of g.events)if(e.name==='stop'){demand+=e.add;seen.push(e.place);console.log('completed',e.place,'at',Math.round(g.time),'seconds. Passengers',g.board,'on time',e.onTime,'earnings',g.earnings,'hits',g.hits)}
    g.events.length=0
  }
  if(d<best-.4){best=d;lasttime=i}
  if(g.hold>0)lasttime=i
  if(i-lasttime>1200){console.log('Stuck',p,q,d);break}
}
console.log('done?',g.done,'delivered',g.delivered,'onTime',g.onTime,'time',g.time)

assert.equal(g.done,true)
assert.deepEqual(seen,stops.map(s=>s.name))
assert.equal(g.delivered,demand)
if(period===0||period===2||period===5)assert.ok(demand>19)
else if(period===4)assert.ok(demand>=19)
else assert.equal(demand,19)
assert.equal(g.board,0)
assert.equal(g.onTime,6)
assert.equal(g.earnings,18*demand+90)
let late=new Shift()
late.left=-1
late.arrive()
assert.equal(late.earnings,0)
assert.equal(late.board,5)
assert.equal(late.index,1)
let test=new Shift()
for(let i=0;i<120;i++)test.tick(1/60,{down:true})
assert.ok(test.p.v<0&&test.p.x<460)
test.reset()
assert.equal(test.p.v,0)
assert.ok(test.nav.len>0)
test.hit(.5)
assert.equal(test.hits,1)
assert.ok(test.left<37)
console.log('All shift tests passed.')
