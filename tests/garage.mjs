import {strict as assert} from 'node:assert'
import {blocks,drive,freshTaxi,street} from '../dist/roads.js'
import {workshop,isWorkshopBlock,inWorkshop,clearWorkshopCamera,dealership} from '../dist/workshop.js'

const {x,z,entryX,entryZ}=workshop
const [block,...other]=blocks.filter(isWorkshopBlock)
assert.equal(typeof dealership,'function')
assert.ok(block&&!other.length)
assert.equal(street(true,3,x,z),workshop.road)
assert.equal(entryX,x)
assert.ok(!inWorkshop({p:{x:entryX,z:entryZ}}))
assert.ok(inWorkshop({p:{x,z}}))
assert.ok(clearWorkshopCamera(block,x+1,z+8))
assert.ok(!clearWorkshopCamera(block,x+5,z+8))
assert.ok(!clearWorkshopCamera(block,x,z-8))
assert.ok(!clearWorkshopCamera(blocks.find(b=>!isWorkshopBlock(b)),x,z+8))

// One continuous manoeuvre from the starting point. Coast through the turn,
// brake inside the bay then reverse back onto Lilian Ngoyi Street.
const p=freshTaxi()
for(let frame=0;frame<360;frame++){
  const keys={up:frame<157,left:frame>=149&&frame<194,brake:frame>242}
  assert.equal(drive(p,1/60,keys),0)
}
assert.ok(inWorkshop({p}))
assert.equal(p.v,0)
assert.ok(Math.hypot(p.x-x,p.z-z)<1)
for(let frame=0;frame<206;frame++)assert.equal(drive(p,1/60,{down:true}),0)
assert.ok(!inWorkshop({p})&&Math.abs(p.z-entryZ)<1.5)

// The rear wall and both neighbouring bays must still stop a moving taxi.
for(const offset of [-10,0,10]){
  const p={...freshTaxi(),x:entryX+offset,z:entryZ,yaw:workshop.yaw}
  let hit=0
  for(let frame=0;frame<240;frame++)hit=Math.max(hit,drive(p,1/60,{up:true}))
  assert.ok(hit>0)
  assert.ok(offset?p.z>-8:p.z>-28.6&&p.z<-24)
}
console.log('Dealer entrance, camera clearance, service stop, reversing and workshop walls verified.')
