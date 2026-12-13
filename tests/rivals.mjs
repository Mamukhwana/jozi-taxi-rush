import {strict as assert} from 'node:assert'
import {Rivals,rivalView} from '../dist/rivals.js'
import {Shift} from '../dist/sim.js'
import * as T from '../dist/three.module.js'

function make(){
  const c={id:11,kind:'taxi',x:0,z:0,yaw:Math.PI/2,v:10,cruise:12,length:5.38,ignore:0}
  const g={p:{x:9,z:3.6,v:6,yaw:Math.PI/2},time:0,hits:0,events:[],index:0,
    cars:{all:[c]},rivals:new Rivals()}
  const r=g.rivals
  function tick(dt=.1,keys={}){
    g.time+=dt;r.tick(g,keys,dt)
  }
  tick()
  return {c,g,r,tick}
}
const clips=g=>g.events.filter(e=>e.name==='rival')
const payouts=g=>g.events.filter(e=>e.name==='rivalBonus')
{
  const {c,g,r,tick}=make()
  assert.equal(r.opponent,c)
  assert.match(r.challenge,/MTN/)
  g.p.z=1.7;tick()
  assert.equal(clips(g)[0].clip,'rival1')
  assert.ok(clips(g)[0].horn)
  assert.equal(r.driver,c)
  assert.ok(c.cruise<12&&r.anger>0)
  const hot=r.anger
  for(let j=0;j<10;j++)tick()
  assert.equal(clips(g).length,1)
  assert.ok(r.anger<hot&&r.anger>0)
  g.p.x=30
  for(let j=0;j<20;j++)tick()
  assert.equal(r.anger,0)
  assert.equal(c.cruise,12)
  assert.match(r.message,/calmed/)
  assert.equal(r.reason,'Cut-off')
}
{
  const {c,g,r,tick}=make()
  g.p.x=-9;g.p.z=0;g.p.v=0;c.v=0
  tick(.1,{horn:true});tick()
  assert.equal(clips(g).length,0,'single hoot')
  tick(.1,{horn:true})
  assert.equal(clips(g)[0].clip,'rival2')
  for(let j=0;j<55;j++)tick(.1,{horn:true})
  assert.equal(clips(g).length,1,'continuous hoot spam')
  assert.ok(r.anger>0)
}
{
  const {g,c,r,tick}=make()
  g.p.x=4;g.p.z=.2;c.ignore=1.6;g.hits++
  g.events.push({name:'crash',strength:.8})
  tick(.016)
  assert.equal(r.driver,c)
  assert.equal(clips(g)[0].clip,'rival0')
  assert.ok(r.anger>95)
  assert.equal(r.reason,'Collision')
  tick(.1)
  assert.equal(clips(g).length,1)
}
{
  const {g,c,r,tick}=make()
  g.p.yaw=0;g.p.z=1.2;tick()
  g.p.yaw=c.yaw;g.p.x=6.2;tick()
  assert.equal(clips(g).length,0,'crossing the street or waiting in lane')
  assert.equal(r.reason,'')
  g.p.x=22;g.hits++;tick()
  assert.equal(r.driver,null,'do not blame a distant driver for hitting a wall')
}
function series(changes={}){
  const {g,r,tick}=make()
  for(let i=0;i<6;i++){
    g.index=i
    tick()
    changes[i]?.(g,tick)
    tick()
    r.finishStop(g,!g.late)
    r.finishStop(g,!g.late)
    g.late=false
  }
  return payouts(g).map(e=>e.amount)
}
assert.deepEqual(series(),[75,75])
assert.deepEqual(series({0:g=>g.late=true,3:g=>g.hits++}),[45,45])
assert.deepEqual(series({2:g=>g.hits++,5:g=>g.late=true}),[])
assert.deepEqual(series({0:g=>g.events.push({name:'ticket'}),1:g=>g.events.push({name:'recover'})}),[75])
assert.deepEqual(series({2:(g,tick)=>{g.p.v=20;for(let j=0;j<10;j++)tick();g.p.v=0}}),[75])
for(const key of ['strike','free','roam'])assert.deepEqual(series({0:g=>g[key]=true}),[])
{
  const {g,r,tick}=make()
  g.strike=true;tick()
  assert.equal(r.challenge,'')
  assert.equal(r.message,'')
}
// The production simulator controls boarding and calls finishStop before
// the index advances. A minute with no input must never issue more payouts.
{
  const g=new Shift()
  g.rivals=new Rivals()
  g.started=true
  for(let i=0;i<6;i++){
    const t=g.target
    Object.assign(g.p,{x:t.x,z:t.z,yaw:t.z>0?-Math.PI/2:Math.PI/2,v:0,grace:1})
    g.tick(1/60,{})
    assert.ok(g.hold)
    g.hold=g.visit.end-.001
    g.tick(1/60,{})
  }
  assert.equal(g.done,true)
  for(let j=0;j<60;j++)g.tick(1,{})
  assert.deepEqual(payouts(g).map(e=>e.amount),[75,75])
}
{
  const {g,c}=make()
  const scene=new T.Scene()
  c.mesh=new T.Group();scene.add(c.mesh)
  c.mesh.position.set(8,.01,-5)
  const ctx={fillRect(){},fillText(){}}
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  const draw=rivalView(scene,true)
  draw(g)
  const sign=scene.getObjectByName('Rival rank board')
  assert.equal(sign.visible,true)
  assert.equal(sign.parent,c.mesh)
  assert.deepEqual(sign.getWorldPosition(new T.Vector3()),c.mesh.position)
  scene.remove(c.mesh);draw(g)
  assert.equal(sign.visible,false)
  assert.equal(sign.parent,scene)
}
console.log('Verified rank contests, real traffic reactions, horn cooldowns, clean bonuses, boarding and pooled taxi signage.')
