import assert from 'node:assert/strict'
import {Shift} from '../dist/sim.js'
import {passengerCount} from '../dist/time.js'
import {breakChoice,requestBreak,beginBreak,updateBreak,offerBreak} from '../dist/breaks.js'

// Run the real stop clock with no unrelated traffic or police encounters.
for(const period of [1,5]){
  const g=new Shift(4732,false,period)
  g.cars={lines:[],all:[]}
  g.started=true
  function park(){
    const {x,z}=g.target
    Object.assign(g.p,{x,z,v:0,yaw:z>0?-Math.PI/2:Math.PI/2})
    g.tick(1/60,{})
    assert.ok(g.hold)
    assert.equal(updateBreak(g),false)
  }
  function finishStop(){
    g.events.length=0
    const {off,add}=g.service,aboard=g.board,left=g.left,earned=g.earnings
    for(let i=0;g.hold&&i<3600;i++){
      g.tick(1/60,{})
      assert.equal(updateBreak(g),false)
    }
    assert.equal(g.hold,0)
    assert.equal(g.board,aboard-off+add)
    const stops=g.events.filter(e=>e.name==='stop')
    assert.equal(stops.length,1)
    assert.equal(g.earnings,earned+off*18+(left>=0?15:0))
    offerBreak(g,stops[0])
    return stops[0].place
  }
  park()
  assert.equal(g.service.off,0)
  assert.equal(breakChoice(g),'')
  assert.equal(requestBreak(g),false)
  finishStop()
  assert.equal(breakChoice(g),'')

  park()
  assert.equal(breakChoice(g),'Break after drop-off')
  assert.equal(requestBreak(g),false)
  assert.equal(breakChoice(g),'Cancel break')
  assert.equal(requestBreak(g),false)
  assert.equal(g.restRequested,false)
  assert.equal(requestBreak(g),false)
  const {board,left,earnings,target}=g
  while(g.hold<g.visit.board){
    assert.equal(updateBreak(g),false)
    g.tick(1/60,{})
  }
  assert.equal(passengerCount(g),board-g.service.off)
  g.police={checking:true}
  assert.equal(updateBreak(g),false)
  g.police=null
  assert.equal(updateBreak(g),true)
  assert.equal(requestBreak(g),true)
  assert.equal(beginBreak(g),target.name)
  assert.equal(breakChoice(g),'')
  assert.equal(g.left,left)
  assert.equal(g.earnings,earnings)
  assert.equal(g.board,board)
  finishStop()
  assert.equal(breakChoice(g),'','No second break at the same stop')

  // The driver can also rest at the kerb once the fare has settled.
  park()
  const place=finishStop()
  assert.equal(breakChoice(g),'Take a break')
  assert.equal(requestBreak(g),true)
  assert.equal(beginBreak(g),place)
  assert.equal(breakChoice(g),'')
  park()
  assert.equal(breakChoice(g),'Break after drop-off','A new stop has a fresh offer')
  requestBreak(g)
  requestBreak(g)
  finishStop()
  assert.equal(breakChoice(g),'Take a break','Cancelling a request keeps the kerb option')
  g.p.v=-.7
  updateBreak(g)
  g.p.v=0
  assert.equal(breakChoice(g),'')
  park()
  finishStop()
  g.p.x+=1.3
  g.p.z+=1.3
  updateBreak(g)
  assert.equal(breakChoice(g),'')
  park()
  finishStop()
  assert.ok(g.done)
  assert.equal(breakChoice(g),'')
  assert.equal(g.earnings,g.delivered*18+90)
}

for(const state of [{free:true},{done:true},{roam:{}},{pickup:{}},{walker:{}},
  {washing:1},{towing:1},{police:{prompt:true}},{police:{checking:true}},{p:{v:1}}]){
  const g={p:{v:0},restStop:'Bree Taxi Rank',...state}
  assert.equal(breakChoice(g),'')
  assert.equal(requestBreak(g),false)
}
console.log('Day and rush-hour breaks, cancellation, kerb departure and single fare settlement verified.')
