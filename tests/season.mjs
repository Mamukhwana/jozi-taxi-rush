import assert from 'node:assert/strict'
import {season,picket} from '../dist/season.js'
import {TaxiAudio} from '../dist/audio.js'
assert.equal(season(199).due,false)
assert.equal(season(199).next,1)
assert.equal(season(200).due,true)
assert.equal(season(200).month,4)
assert.equal(season(200,1).due,false)
assert.equal(season(400,1).due,true)
const t={x:84,z:-5.6},g={strike:{},events:[],target:t,p:{...t,v:4}}
picket(g,4);assert.equal(g.events.length,0)
g.p.v=0;picket(g,3);assert.equal(g.events.length,0)
g.p.x=152;picket(g,1);g.p.x=t.x;picket(g,2);assert.equal(g.events.length,0)
picket(g,2);picket(g,2);assert.deepEqual(g.events,[{name:'strikeEnd'}])
const param=()=>({setTargetAtTime(v){this.value=v}})
let on=0,off=0
const a=new TaxiAudio()
a.c={currentTime:0,createOscillator:()=>({frequency:param(),connect(){},start(){on++},stop(){off++}})}
a.volume=()=>({gain:param()});a.pan=()=>({pan:param()});a.filter=()=>({frequency:param()})
a.running=true;a.muted=false
const p={x:0,z:0,yaw:0}
a.siren({x:5,z:0,id:1},p,.1)
assert.equal(on,3);assert.ok(a.emergency.pan.pan.value>0)
const gain=a.emergency.gain.gain.value
a.c.currentTime=1;a.siren({x:-57,z:0,id:1},p,.1)
assert.ok(a.emergency.pan.pan.value<0)
assert.ok(a.emergency.gain.gain.value<gain)
assert.ok(a.emergency.tones[0].frequency.value>600)
a.muted=true;a.siren({x:0,z:0,id:1},p,.1)
assert.equal(off,3);assert.equal(a.emergency,null)
console.log('Strike calendar, check-in, siren direction, sweep, distance and mute passed.')
