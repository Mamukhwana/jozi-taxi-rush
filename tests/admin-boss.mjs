import assert from 'node:assert/strict'
import {makeDriver,empire,prices} from '../dist/career.js'
import {convoy} from '../dist/boss.js'

let saved,identity=null
const load=()=>makeDriver(()=>saved,(_,v)=>saved=v)
const driver=load(),d=driver.d
d.wallet=37430
driver.today().trips=4
const boss=empire(driver,()=>identity)
d.admin=1 // a local save cannot make a user the verified admin
for(identity of [null,{admin:0},{admin:'0'},{admin:'1'}]){
  assert.equal(boss.status().eligible,false)
  assert.equal(boss.purchase('taxi'),false)
  assert.equal(convoy(driver,identity,'suv',false),null)
}
identity={admin:1}
for(const n of [0,4]){
  driver.today().trips=n
  assert.deepEqual(boss.status(),{count:n,admin:true,eligible:true,licensed:true,patrol:true,serviceDue:false})
  assert.equal(boss.purchase('licence'),false)
  const b=convoy(driver,identity,'suv',false)
  assert.ok(b?.armoured)
  assert.equal(b.fleet.length,0)
  assert.equal(d.wallet,37430)
}
assert.equal(boss.purchase('taxi'),true)
assert.equal(d.wallet,37430-prices.taxi)
assert.equal(boss.trips(),4)
assert.deepEqual(load().d.fleet,['taxi'])
assert.ok(!d.licensed)
identity={admin:0}
assert.equal(boss.status().eligible,false)
assert.equal(boss.purchase('taxi'),false)
assert.equal(convoy(driver,identity,'suv',false),null)
identity={admin:1}
d.due=true
assert.ok(boss.status().patrol)
assert.equal(boss.purchase('taxi'),false)
d.due=false;d.wallet=prices.siyaya-1
assert.equal(boss.purchase('siyaya'),false)
assert.equal(boss.purchase('unknown'),false)
console.log('Admin zero-trip licence, empty-fleet patrol, purchases, role revocation and ordinary driver rules passed.')
