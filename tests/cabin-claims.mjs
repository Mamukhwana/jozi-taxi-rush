import assert from 'node:assert/strict'
import * as T from '../dist/three.module.js'
import {createLife} from '../dist/life.js'
import {stopWatch} from '../dist/stop-watch.js'
import {stops} from '../dist/roads.js'
import {Voices} from '../dist/voices.js'
import {Shift} from '../dist/sim.js'
import {insuranceFleet} from '../dist/insurance.js'

const scene=new T.Scene(),watch=stopWatch(scene,createLife(11),false)
for(const [index,p] of stops.entries()){
  watch({p,index,time:index+1,hold:.2})
  const actor=scene.getObjectByName('Taxi marshal · '+p.name)
  assert.ok(actor.visible&&actor.userData.watching)
  assert.equal(actor.userData.signal,'boarding')
}
let plays=0
const noop=()=>{},c={state:'running',currentTime:0,createGain:()=>({connect:noop,gain:{}}),
 createBufferSource:()=>({connect:noop,stop:noop,disconnect:noop,start(t,o,d){if(d>0)plays++}})}
const voice=new Voices({running:true,city:{},c},{duck:noop},noop)
voice.za.buffer=voice.buffer=voice.streetPack.buffer={}
const trip={p:{},board:0,time:1,index:1}
voice.tick(trip,.1);assert.ok(voice.exchange.driver);voice.stop()
trip.board=4
const spoken=new Set()
for(let i=0;i<11;i++){
  voice.due=-1;voice.tick(trip,2)
  spoken.add(voice.exchange.language.code);voice.stop()
}
assert.equal(spoken.size,11);assert.equal(plays,12)
const g=new Shift(),line=g.cars.lines.find(l=>l.l.h&&l.side===1&&l.l.c===0&&l.list.length&&l.lane< -4)
const car=line.list[0]
Object.assign(car,{u:500,x:500,v:0,ignore:0})
line.list=[car];g.cars.lines=[line];g.cars.all=[car];g.cars.adjust=noop
Object.assign(g.p,{x:496,z:line.lane,yaw:Math.PI/2,v:12,grace:0})
g.tick(1/60,{})
assert.ok(g.damage&&car.damage&&car.dents.length&&g.dents.length)
assert.equal(g.claims.length,1);assert.equal(line.list.length,0)
const ctx=new Proxy({createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]||noop})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const hero=new T.Group(),box=new T.BoxGeometry(1.8,1.3,4.2,6,4,10)
box.translate(0,.76,0)
const paint=new T.Mesh(box,new T.MeshStandardMaterial())
paint.name='paint';hero.add(paint)
const pool=new Map(),render=insuranceFleet(scene,true,()=>hero,pool)
render(g,.016);assert.equal(hero.parent,scene)
g.time=8;render(g,.016);assert.ok(hero.position.y>.8)
const loaded=hero.position.x
g.time=10;render(g,.016);assert.ok(hero.position.x>loaded+7)
g.time=15;g.tick(.016,{});render(g,.016)
assert.equal(hero.parent,null);assert.equal(g.claims.length,0);assert.ok(g.damage&&!car.damage)
assert.ok(line.reserve.includes(car));assert.equal(paint.geometry,box)
