import assert from 'node:assert/strict'
import {Scene,Vector3} from '../dist/three.module.js'
import {HALF,stops} from '../dist/roads.js'
import {breeFlood,createWeather} from '../dist/weather.js'
import {curbWater} from '../dist/weather-effects.js'
import {thunderEffect} from '../dist/weather-audio.js'

const s=new Scene(),w=createWeather()
curbWater(s,0)
assert.equal(s.children.length,0)
w.setMode('flood')
curbWater(s,w.update(1).floodDepth)
assert.equal(s.children.length,1)
s.updateMatrixWorld(true)
const water=s.children[0],g=water.geometry
assert.ok(g.attributes.normal.getY(0)>0)
assert.equal(water.material.depthWrite,false)
curbWater(s,breeFlood.maxDepth)
s.updateMatrixWorld(true)
const p=new Vector3()
const stop=stops.find(t=>t.name==='Bree Taxi Rank')
for(let i=0;i<g.attributes.position.count;i++){
  p.fromBufferAttribute(g.attributes.position,i).applyMatrix4(water.matrixWorld)
  assert.ok(p.y>.02&&p.y<.125)
  assert.ok(Math.abs(p.x-stop.x)<20)
  assert.ok(p.z>=-HALF&&p.z<-6)
}
assert.ok(water.visible)
curbWater(s,0)
assert.equal(water.visible,false)
curbWater(s,breeFlood.maxDepth)
assert.equal(s.children[0],water)

const calls=[]
function param(){return {setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}}}
function node(){return {connect(next){calls.push(next)},disconnect(){}}}
const city={}
const audio={running:true,muted:true,city,noise:{},c:{state:'running',currentTime:0,
  createGain:()=>({...node(),gain:param()}),createBiquadFilter:()=>({...node(),frequency:param(),Q:{}}),
  createBufferSource:()=>({...node(),start(){calls.push('start')}})}}
const play=thunderEffect(audio)
const event=id=>({mode:'storm',thunderId:id})
play(event(0),true)
play(event(1),true) // muted
audio.muted=false
play(event(1),true) // no backlog
play(event(2),false) // paused
play(event(2),true) // no replay on resume
assert.equal(calls.length,0)
play(event(3),true)
assert.deepEqual(calls.slice(-2),[city,'start'])
play(event(3),true)
assert.equal(calls.filter(x=>x==='start').length,1)
console.log('Bree curb layer fits the existing road; thunder obeys pause/mute and plays once')
