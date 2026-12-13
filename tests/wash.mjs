import {strict as assert} from 'node:assert'
import * as T from '../dist/three.module.js'
import {wash,isWashBlock,inWash,clearWashCamera,washPhase,showDirt} from '../dist/wash.js'
import {Shift} from '../dist/sim.js'
import {blocks,drive,freshTaxi,street} from '../dist/roads.js'

const {x,z,entryX,entryZ}=wash
const [block,...others]=blocks.filter(isWashBlock)
assert.ok(block&&!others.length)
assert.equal(street(true,3,x,z),wash.road)
assert.equal(entryX,x)
assert.equal(wash.duration,5)
assert.equal(wash.price,50)
assert.ok(!inWash({p:{x:entryX,z:entryZ}}))
assert.ok(inWash({p:{x,z}}))
assert.ok(clearWashCamera(block,x+2.6,z+7))
assert.ok(!clearWashCamera(block,x+5,z+7))
assert.ok(!clearWashCamera(block,x,z-8))
assert.ok(!clearWashCamera(blocks.find(b=>!isWashBlock(b)),x,z+8))

// The taxi must be able to turn into the open bay after the roadblock.
const p={...freshTaxi(),x:entryX-26,z:entryZ}
for(let frame=0;frame<360;frame++){
  const keys={up:frame<157,left:frame>=149&&frame<194,brake:frame>242}
  assert.equal(drive(p,1/60,keys),0)
}
assert.ok(inWash({p}))
assert.equal(p.v,0)
assert.ok(Math.hypot(p.x-x,p.z-z)<1)
for(let i=0;i<206;i++)assert.equal(drive(p,1/60,{down:true}),0)
assert.ok(!inWash({p})&&Math.abs(p.z-entryZ)<1.5)

// A disc outside the active bay must meet a kerb, including to the east
// where only a few metres of pavement separate the wash from the corner.
for(const offset of [-8,0,6]){
  const p={...freshTaxi(),x:entryX+offset,z:entryZ,yaw:wash.yaw}
  let hit=0
  for(let i=0;i<240;i++)hit=Math.max(hit,drive(p,1/60,{up:true}))
  assert.ok(hit>0)
  assert.ok(offset?p.z>-8:p.z>-28.6&&p.z<-24)
}
assert.deepEqual(washPhase(5),{t:0,foam:0,spray:0,grime:1})
assert.deepEqual(washPhase(0),{t:1,foam:0,spray:0,grime:0})
assert.ok(washPhase(2.8).foam>.99&&washPhase(1.6).spray>.99)
for(let i=1;i<=50;i++)assert.ok(washPhase(i/10).grime>=washPhase((i-1)/10).grime)

// Only the controlled taxi's materials change. Sliding doors keep the
// same coating as the body and no new copies are made during animation.
const hero=new T.Group(),paint=new T.MeshPhongMaterial()
for(let name of ['rear','Slider side','interior']){
  const mesh=new T.Mesh(new T.BoxGeometry(),paint);mesh.name=name;hero.add(mesh)
}
showDirt(hero,{dirt:.65,washing:0})
const fresh=hero.children[0].material
assert.notEqual(fresh,paint)
assert.equal(hero.children[1].material,fresh)
assert.equal(hero.children[2].material,paint)
showDirt(hero,{dirt:.65,washing:2})
assert.equal(hero.children[0].material,fresh)
showDirt(hero,{dirt:1},true)
assert.ok(fresh.color.b<paint.color.b)
showDirt(hero,{dirt:0},true)
assert.ok(fresh.color.equals(paint.color))

// Once payment starts the wash, throttle input must leave the taxi parked.
// The simulation clears dirt exactly once, on completion.
const shift=new Shift()
Object.assign(shift.p,{x,z,yaw:wash.yaw})
shift.dirt=.83
shift.washing=wash.duration
for(let i=0;i<299;i++)shift.tick(1/60,{up:true})
assert.ok(shift.washing>0&&shift.dirt>.8)
assert.ok(shift.p.z===z&&shift.p.v===0)
for(let i=0;i<3;i++)shift.tick(1/60,{})
assert.equal(shift.washing,0)
assert.equal(shift.dirt,0)
assert.equal(shift.events.filter(e=>e.name==='washing').length,1)
console.log('Wash entrance, exit, spray, private taxi coating and timed cleaning cycle verified.')
