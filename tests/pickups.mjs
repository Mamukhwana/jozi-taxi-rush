import assert from 'node:assert/strict'
import {Shift} from '../dist/sim.js'
import {passengerCount} from '../dist/time.js'
import {stops} from '../dist/roads.js'
function park(g,h){
  Object.assign(g.p,{x:h.x,z:h.z,v:0,yaw:h.yaw})
}
function wait(g){
  while(g.hold){
    g.tick(1/60,{})
    assert.ok(passengerCount(g)>=0&&passengerCount(g)<=14)
  }
}
for(const period of [1,5]){
  const g=new Shift(4732,false,period)
  g.cars={lines:[],all:[]}
  const first=g.hails.find(h=>h.id===239)
  assert.equal(g.collect(),false)
  park(g,first);g.p.v=7
  assert.equal(g.collect(),false)
  g.p.v=0
  const t=g.left
  assert.equal(g.collect(),true)
  assert.equal(g.collect(),false)
  assert.equal(g.hails.includes(first),false)
  wait(g)
  assert.equal(g.earnings,0);assert.equal(g.board,1);assert.equal(g.left,t)
  assert.equal(g.service.off,1);assert.equal(g.target,stops[0])
  for(let i=0;i<6;i++){
    if(i===3){
      while(g.board<14){
        park(g,g.hails[0])
        assert.ok(g.collect());wait(g)
      }
      park(g,g.hails[0]);assert.equal(g.collect(),false)
      assert.equal(g.service.off,14-(period===5?7:4))
    }
    const s=stops[i];park(g,{...s,yaw:s.z>0?-Math.PI/2:Math.PI/2})
    g.tick(1/60,{});assert.ok(g.hold);wait(g)
    if(i===0)assert.equal(g.earnings,33)
  }
  assert.equal(g.board,0);assert.equal(g.onTime,6)
  assert.equal(g.earnings,18*g.delivered+90)
  assert.equal(g.delivered,(period===5?42:19)+g.streetTotal)
}
console.log('Street riders occupied real seats, paid once and disembarked at the next scheduled stop.')
