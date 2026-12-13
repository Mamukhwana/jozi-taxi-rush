import assert from 'node:assert/strict'
import {Enforcement} from '../dist/jmpd.js'
import {lights,nodes} from '../dist/roads.js'
import {Shift} from '../dist/sim.js'

function scenario(x=450,z=-5.6,v=0,yaw=Math.PI/2){
  const p={x,z,v,yaw}
  const game={p,police:new Enforcement(),started:true,damage:0,time:0,events:[]}
  function advance(frames=1){
    for(let i=0;i<frames;i++){
      game.time+=1/60
      game.police.tick(game,1/60)
    }
  }
  const tickets=()=>game.events.filter(e=>e.name==='ticket')
  return {p,game,a:game.police,advance,tickets}
}
// A single speeding episode, a brief coast and a period below the limit.
{
  let {p,game,advance,tickets}=scenario()
  p.v=85/3.6
  advance(200);assert.equal(tickets().length,0)
  p.v=26
  advance(149);assert.equal(tickets().length,0)
  advance();assert.equal(tickets().length,1)
  advance(295);assert.equal(tickets().length,1)
  p.v=16;advance(31);p.v=25;advance(300)
  assert.equal(tickets().length,1)
  // Cooling down below the limit allows a new episode but a single
  // burst across a few blocks cannot drain the entire fare.
  p.v=15;advance(355);p.v=26;advance(300)
  assert.equal(tickets().length,1)
  p.v=15;advance(45*60);p.v=26;advance(155)
  assert.deepEqual(tickets().map(t=>t.amount),[40,40])
  game.done=true;p.v=12;advance(200);p.v=24;advance(120)
  assert.equal(tickets().length,2)
}
// Red, amber and green in all four directions. A stationary taxi and one
// that entered under green must not be booked when the lights turn red.
const crossing=nodes.find(n=>n.x===620&&n.z===0)
for(const h of [true,false])for(const side of [-1,1])for(const colour of [0,1,2]){
  const line=12*side,lane=side*5.6
  const {p,game,advance,tickets}=scenario(h?620-line-side:620+lane,h?-lane:-line-side,12,h?side*Math.PI/2:side<0?0:Math.PI)
  let t=.31
  while(t<16&&(lights(crossing,t)[h?0:1]!==colour||lights(crossing,t+.45)[h?0:1]!==colour))t+=.05
  game.time=t+.24
  advance()
  for(let i=0;i<11;i++){
    if(h)p.x+=side*.2
    else p.z+=side*.2
    advance()
  }
  p.v=0;advance(900)
  p.v=4
  if(h)p.x+=side
  else p.z+=side
  advance()
  assert.equal(tickets().length,colour===0?1:0)
  if(!colour)assert.equal(tickets()[0].amount,60)
}
for(const damage of [0,49,50,100])for(const paid of [false,true]){
  let {p,game,a,advance,tickets}=scenario(600,-5.6,4)
  game.damage=damage
  advance();assert.match(a.prompt,/70 m/)
  p.x=a.checkpoint.x-2
  advance(120);assert.equal(a.checking,false)
  p.v=0;advance(20);assert.equal(a.checking,false)
  advance(24);assert.equal(a.checking,true)
  advance(180)
  assert.equal(tickets().length,Number(damage>=50))
  a.resolve(game,paid);a.resolve(game,!paid)
  assert.equal(a.checking,false);assert.equal(a.cleared,true);assert.equal(a.ran,!paid)
  assert.equal(tickets().reduce((s,t)=>s+t.amount,0),(damage>=50?100:0)+(paid?0:200))
  assert.equal(a.prompt,'')
  const count=tickets().length
  advance(90);assert.equal(tickets().length,count)
  assert.equal(a.checking,false)
}
for(const lane of [-1.95,-5.62,5.62,94]){
  let {p,game,a,advance,tickets}=scenario(643,lane,11)
  for(let i=0;i<240;i++){
    p.x+=p.v/60;advance()
  }
  const passed=lane!==94
  assert.equal(a.ran,passed)
  assert.equal(a.checking,false)
  assert.equal(tickets().length,Number(passed))
  if(passed)assert.equal(tickets()[0].amount,200)
  p.x=a.checkpoint.x;p.v=0;advance(100)
  assert.equal(a.checking,false)
  assert.ok(game.started)
}
{
  let {p,a,advance,tickets}=scenario(683,5.6,9,-Math.PI/2)
  for(let i=0;i<180;i++){p.x-=p.v/60;advance()}
  assert.equal(a.checking,false);assert.equal(a.ran,false)
  assert.equal(a.prompt,'');assert.deepEqual(tickets(),[])
}
// Integration with the driver's clock. Inspection pauses the fare timer,
// and accepting or declining it returns control on the next physics step.
for(const paid of [true,false]){
  const g=new Shift()
  g.police=new Enforcement();g.started=true;g.index=1;g.damage=51
  Object.assign(g.p,g.police.checkpoint)
  for(let i=0;i<60;i++)g.tick(1/60,{brake:true})
  assert.equal(g.police.checking,true)
  assert.ok(g.events.some(e=>e.reason==='Unroadworthy taxi'))
  const before=g.left
  g.tick(1/60,{up:true})
  assert.equal(g.left,before)
  g.police.resolve(g,paid)
  g.tick(1/60,{up:true})
  assert.ok(g.left<before)
  assert.equal(g.police.ran,!paid)
}
console.log('JMPD speed, signal, checkpoint, inspection and settlement scenarios passed.')

// Beat vehicles remain in the ordinary signal and collision simulation.
// Both dawn and daytime starts have a visible unit on the approach.
for(const period of [4,1,5])for(const newtown of [false,true]){
  const game=new Shift(4732,newtown,period)
  const police=game.police=new Enforcement()
  const initialCount=game.cars.all.length
  police.tick(game,1/60)
  assert.equal(police.siren,null)
  const unit=police.units.find(u=>u.distance<116&&u.beacons&&
    (u.x-game.p.x)*Math.sin(game.p.yaw)-(u.z-game.p.z)*Math.cos(game.p.yaw)>0)
  assert.ok(unit)
  const old={x:unit.x,z:unit.z}
  for(let i=0;i<30;i++)game.tick(1/60,{})
  assert.equal(game.cars.all.length,initialCount)
  assert.ok(game.cars.all.includes(unit.car))
  assert.equal(unit.x,unit.car.x);assert.equal(unit.z,unit.car.z)
  assert.equal(unit.speed,unit.car.v)
  assert.ok(Math.hypot(unit.x-old.x,unit.z-old.z)>0)
  assert.equal(police.siren,null)
}
// Verify dispatch and timeout with two real lane positions, including a
// nearest-unit change while moving away from the first officer.
{
  const {p,game,a,advance,tickets}=scenario(460,-5.62,26)
  game.cars={all:[480,626].map((x,id)=>({id,x,z:-1.95,kind:'sedan',model:'quest',yaw:Math.PI/2,v:7}))}
  advance(155)
  assert.equal(tickets().length,1)
  assert.equal(a.siren?.id,0)
  assert.ok(a.siren.siren&&a.siren.beacons)
  p.v=0;p.x=610;advance()
  assert.equal(a.siren?.id,1)
  assert.equal(a.units.filter(u=>u.siren).length,1)
  advance(600);assert.equal(a.siren,null)
  assert.ok(a.units.every(u=>!u.siren))
}
for(const refusal of [false,true]){
  const {p,game,a,advance}=scenario(668)
  game.cars={all:[{id:9,x:678,z:1.95,kind:'sedan',model:'quest',yaw:-Math.PI/2,v:8}]}
  advance(50)
  if(refusal)a.resolve(game,false)
  else a.resolve(game,true)
  assert.equal(!!a.siren,refusal)
  if(refusal){
    advance(970);assert.equal(a.siren,null)
  }
}
{
  const {p,game,a,advance,tickets}=scenario(607.8,-5.62,10)
  game.cars={all:[{id:1,x:614,z:1.95,kind:'sedan',model:'quest',yaw:-Math.PI/2,v:7}]}
  while(lights(crossing,game.time)[0]!==0)game.time+=.05
  advance();p.x=608.1;advance()
  assert.equal(tickets()[0].reason,'Red light')
  assert.equal(a.siren?.id,1)
  p.v=27;advance(195)
  assert.equal(tickets().length,1,'Do not stack a speed ticket on a red-light ticket')
  game.done=true;advance()
  assert.equal(a.siren,null)
}
console.log('Day and dawn patrols, dispatch, siren handover, cancellation and timeout verified.')

// Retired units must return to their original size before traffic reuses them.
{
  const {game,a,advance}=scenario()
  const retired={id:4,x:480,z:-1.95,kind:'hatch',model:'polo',yaw:Math.PI/2,v:7,length:3.972}
  game.cars={all:[retired]}
  advance()
  assert.equal(retired.length,4.24)
  game.cars.all.length=0
  advance()
  assert.equal(retired.length,3.972)
  assert.equal(a.units.length,0)
}
// Exercise the same meshes the garage, barricade and active traffic use.
// No canvas/DOM package needed for the geometry and resource checks.
{
  const {createBlock,updateBlock,createPatrolCar}=await import('../dist/jmpd.js')
  const {Group,Box3}=await import('../dist/three.module.js')
  const {createPolo}=await import('../dist/polo.js')
  const edits=new Set()
  const noop=()=>{}
  const gradient=()=>({addColorStop:noop})
  globalThis.document={createElement(){
    const canvas={}
    const ctx=new Proxy({canvas,createLinearGradient:gradient,createRadialGradient:gradient,
      measureText:()=>({width:90}),fillText:x=>edits.add(x)
    },{get:(obj,k)=>obj[k]??noop})
    canvas.getContext=()=>ctx
    return canvas
  }}
  const a=createPatrolCar(1),b=createPatrolCar(7),civilian=createPolo(0xeeeeee,1)
  const body=x=>x.getObjectByName('paint')
  assert(edits.has('METRO POLICE')&&edits.has('Joburg')&&edits.has('JMPD'))
  assert.notEqual(body(a).material.map,body(civilian).material.map)
  assert.equal(body(a).material.map,body(b).material.map)
  assert.notEqual(a.userData.lamps[0],b.userData.lamps[0])
  assert(a.userData.lamps.length===2)
  const box=new Box3().setFromObject(a)
  assert(box.max.z-box.min.z>4.18&&box.max.y>1.58&&box.max.y<1.68)
  const sizes=new Set()
  for(const d of [1,30,61,201,1]){
    for(const x of [a,b])x.userData.lod(d)
    assert.equal(body(a).geometry,body(b).geometry)
    assert.notEqual(body(a).geometry,body(civilian).geometry)
    sizes.add(body(a).geometry.index.count)
    for(const m of a.children)for(const attr of Object.values(m.geometry.attributes))
      assert(attr.array.every(Number.isFinite))
    assert.equal(a.getObjectByName('Blue LED bank').geometry.index.count===36,d>36)
  }
  assert.equal(sizes.size,3)
  a.userData.brake(true);assert(a.getObjectByName('tail').visible)
  a.userData.brake(false);assert(!a.getObjectByName('tail').visible)
  const barricade=createBlock(),previous=new Map(civilian.children.map(c=>[c,c.visible]))
  const unit={id:7,braking:false,car:{mesh:civilian},distance:9}
  const game={time:1,p:{x:665,z:-5},police:{units:[unit]}}
  updateBlock(barricade,game)
  assert.equal(body(barricade.userData.car).material,body(a).material)
  assert.equal(civilian.userData.patrolLenses.length,6)
  for(const [child] of previous)assert(!child.visible)
  const carrier=civilian.getObjectByName(a.name)
  assert(carrier&&carrier.userData.lamps[0].visible)
  const next=new Group()
  unit.car.mesh=next;unit.braking=true
  updateBlock(barricade,game)
  assert.equal(civilian.userData.patrolLenses,undefined)
  assert.equal(next.getObjectByName(a.name),carrier)
  assert(carrier.getObjectByName('tail').visible)
  for(const [child,value] of previous)assert.equal(child.visible,value)
  game.police.units=[]
  updateBlock(barricade,game)
  assert.equal(next.children.length,0)
  delete globalThis.document
}
console.log('JMPD vehicle sharing, lights, 3 detail levels and traffic pool reuse verified.')
