import {strict as assert} from 'node:assert'
import {makeDriver,empire,localDate} from '../dist/career.js'
import {Shift} from '../dist/sim.js'
import {passengerCount} from '../dist/time.js'
import {workshop} from '../dist/workshop.js'
import {Enforcement} from '../dist/jmpd.js'
import {sandtonStops} from '../dist/roads.js'
let state
const load=()=>makeDriver(()=>state,(_,v)=>state=v)
let d=load(),b=empire(d)
assert.equal(localDate(Date.parse('2026-12-13T22:00:00Z'),true),'2026-12-14')
assert.equal(localDate(Date.parse('2026-12-13T21:59:00Z'),true),'2026-12-07')
d.checkIn()
assert.equal(load().today().checked,true)
const g=new Shift(4732,false,2)
g.p.kind='taxi';g.started=true
g.cars={all:[],lines:[]}
const event=e=>{if(e.name==='finish')b.settle(g);d.account(g,e)}
g.hit(.9,{x:g.p.x+1,z:g.p.z-1.2})
g.events.forEach(event);g.events=[]
const bill=d.service()
assert.ok(bill>0)
assert.equal(load().d.damage,g.damage)
assert.ok(g.dents[0].x<0)
for(let k=0;k<6;k++){
  const t=g.target
  Object.assign(g.p,{x:t.x,z:t.z,yaw:t.z>0?-Math.PI/2:Math.PI/2,v:0})
  g.tick(1/60,{})
  assert.ok(g.hold)
  let opened=false,queued=false,count=0,time=g.left
  while(g.hold){
    assert.ok(++count<3600)
    assert.equal(g.p.v,0)
    assert.ok(passengerCount(g)<=14&&passengerCount(g)>=0)
    if(g.door>.98)opened=true
    if(g.service.queue>g.service.add)queued=true
    assert.equal(g.left,time)
    g.tick(1/60,{up:true})
  }
  assert.equal(opened,true)
  if(k===2)assert.equal(queued,true)
  assert.equal(g.door,0)
  g.events.forEach(event);g.events=[]
}
assert.equal(g.board,0)
assert.equal(g.done,true)
assert.equal(d.d.due,true)
assert.equal(d.net(),g.earnings-g.cost)
assert.equal(b.trips(),1)
const profit=d.net()
d.repair(g);assert.equal(d.d.wallet,250+profit)
assert.equal(d.net(),profit)
assert.equal(g.damage,0);assert.equal(g.dents.length,0)
const issue={name:'ticket',amount:150,reason:'Test'}
d.account(g,issue)
assert.equal(load().balance(),150)
assert.equal(d.pay(),true)
assert.equal(d.pay(),false)
assert.equal(d.net(),profit-150)
assert.equal(d.d.wallet,250+d.net())
for(let i=2;i<=50;i++){
  assert.equal(b.purchase('licence'),false)
  const shift={cost:0,earnings:846,delivered:42,p:{kind:'taxi'}}
  d.account(shift,{name:'stop',fare:846})
  b.settle(shift);d.account(shift,{name:'finish'});d.repair()
}
d=load();b=empire(d)
assert.equal(b.trips(),50)
assert.equal(b.purchase('taxi'),false)
assert.equal(b.purchase('licence'),true)
assert.equal(b.purchase('licence'),false)
assert.equal(b.purchase('taxi'),true)
assert.equal(b.purchase('siyaya'),true)
const old=d.d.wallet
const owned={p:{kind:'siyaya'},cost:0}
b.settle(owned);assert.equal(owned.rent,0);assert.equal(owned.fleetIncome,55)
assert.equal(load().d.wallet,old+55)
const open=new Shift()
open.police=new Enforcement()
for(const dest of [...sandtonStops,workshop]){
  open.explore(dest,true);assert.equal(open.target,dest)
  open.tick(1/60,{up:true});assert.ok(open.nav.len>0);assert.equal(open.left,40)
}
console.log('Pass • all six boarding cycles, workshop, date rollover, payments, profit, 50-trip lock, licence and fleet income.')
