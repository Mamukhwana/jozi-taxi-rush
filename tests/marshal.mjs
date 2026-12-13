import assert from 'node:assert/strict'
import {Shift} from '../dist/sim.js'
import {stops} from '../dist/roads.js'

function shift(newtown=false){
  const g=new Shift(4732,newtown)
  g.started=true
  g.cars={all:[],lines:[]}
  return g
}
function tick(g,seconds){
  for(let i=0;i<seconds*60;i++)g.patrol.tick(g,1/60)
}
const notices=g=>g.events.filter(e=>e.name==='report')
const calls=g=>g.events.filter(e=>e.name==='marshal')
for(const newtown of [false,true]){
  const g=shift(newtown),m=g.patrol
  // Every prescribed street of all six legs accepts a forward pickup.
  // Turning around at the same coordinates must fail immediately.
  for(g.index=0;g.index<stops.length;g.index++){
    m.tick(g,1/60)
    for(const a of m.plan){
      const yaw=Math.atan2(a.ux,-a.uz)
      Object.assign(g.p,{x:a.x+a.ux*a.len/2,z:a.z+a.uz*a.len/2,yaw,v:0})
      const yes=m.inspect(g)
      assert.equal(yes.wrong,false,yes.street)
      m.report(g)
      assert.equal(g.cost,0)
      g.p.yaw=yaw+Math.PI
      assert.deepEqual(m.inspect(g),{wrong:true,street:yes.street})
    }
  }
  assert.equal(notices(g).length,0)
}
{
  const g=shift(),m=g.patrol
  Object.assign(g.p,{x:500,z:5.6,yaw:-Math.PI/2})
  assert.deepEqual(m.inspect(g),{wrong:true,street:'Lilian Ngoyi St'})
  assert.equal(g.cost,0)
  m.report(g);m.report(g)
  assert.equal(g.cost,60)
  assert.deepEqual(notices(g),[{name:'report',road:'Lilian Ngoyi St',fee:60}])
  assert.equal(calls(g)[0].clip,'marshal0')
  assert.ok(m.active)
  tick(g,15)
  assert.ok(m.active&&m.warning)
  assert.equal(calls(g).length,2)
  assert.equal(g.cost,60,'a reminder is not a new fee')
  m.inspect(g);m.report(g)
  assert.equal(g.cost,120,'the next boarding has a separate fee')
  Object.assign(g.p,{z:-5.6,yaw:Math.PI/2})
  tick(g,.1)
  assert.ok(!m.active&&!m.warning)
}
{
  const g=shift(),m=g.patrol
  Object.assign(g.p,{x:495,z:88.4,yaw:Math.PI/2})
  g.refresh()
  tick(g,2)
  assert.ok(m.warning,'detour still receives navigation guidance')
  assert.equal(g.cost,0)
  assert.deepEqual(m.inspect(g),{wrong:true,street:'Rahima Moosa St'})
  m.report(g)
  assert.equal(g.cost,60)
  assert.equal(notices(g)[0].road,'Rahima Moosa St')
  assert.equal(calls(g).at(-1).road,'Lilian Ngoyi Street')
  assert.ok(m.active)
  Object.assign(g.p,{x:490,z:-5.6,yaw:-Math.PI/2})
  tick(g,.1)
  assert.ok(m.warning,'wrong direction is not a return to the route')
  g.p.yaw=Math.PI/2
  tick(g,.1)
  assert.equal(m.warning,'')
  assert.equal(g.cost,60)
}
{
  const g=shift(),m=g.patrol
  Object.assign(g.p,{x:495,z:88.4,yaw:Math.PI/2})
  m.inspect(g)
  g.index++
  m.report(g)
  assert.equal(g.cost,0,'an abandoned pickup cannot carry to another leg')
  g.free=true
  assert.equal(m.inspect(g).wrong,false)
  m.report(g)
  assert.equal(g.cost,0)
}
// Exercise real kerbside boarding with the timer, door and Shift events.
// A detour warning already in progress must not clear the inspection.
for(const id of [239,240,243]){
  const g=shift(),m=g.patrol
  if(id===240){
    Object.assign(g.p,{x:490,z:88.4})
    tick(g,2)
    assert.ok(m.warning)
  }
  const h=g.hails.find(h=>h.id===id)
  Object.assign(g.p,{x:h.x,z:h.z,yaw:h.yaw,v:0})
  assert.equal(g.collect(),true)
  const wrong=id!==239,spoken=calls(g).length
  for(let i=0;g.pickup;i++){
    assert.ok(i<900)
    assert.equal(g.cost,0)
    assert.equal(calls(g).length,spoken)
    g.tick(1/60,{})
  }
  assert.equal(g.board,1)
  assert.equal(g.cost,wrong?60:0)
  assert.equal(g.reports,Number(wrong))
  assert.equal(notices(g).length,Number(wrong))
  assert.equal(calls(g).length,spoken+Number(wrong))
  assert.equal(m.active,wrong)
}
console.log('Marshal pickup checks passed on every route, including real roadside boarding, opposite headings, fee deduplication and pursuit release.')
