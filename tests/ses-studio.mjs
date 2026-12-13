import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {vehicle,loadFleet} from '../dist/fleet.js'
import {conceptImage} from '../dist/ses-source.js'
import {emptySesCabin} from '../dist/ses-cabin.js'
import {applyFitment,rimNames,dropNames} from '../dist/fitment.js'
import {fitDoor} from '../dist/door.js'
import {Shift} from '../dist/sim.js'
import {stops,dist} from '../dist/roads.js'
import {shifts} from '../dist/time.js'

// Supply the DOM drawing surface. Exercise the actual high-detail geometry
// and the door splitter without needing a browser or a third-party GPU.
globalThis.document={createElement(){
  const canvas={}
  const gradient=()=>({addColorStop(){}})
  const context=new Proxy({canvas,createLinearGradient:gradient,createRadialGradient:gradient,
    measureText(){return {width:80}},
    createImageData(w,h){return {data:new Uint8ClampedArray(4*w*h)}},
    getImageData(x,y,w,h){return this.createImageData(w,h)}},
    {get:(o,k)=>o[k]??(()=>{})})
  canvas.getContext=()=>context
  return canvas
}}
globalThis.Image=class{width=2048;height=1654;set src(url){
  if(String(url).endsWith('ses-chrome.webp')){this.width=1344;this.height=858}
  queueMicrotask(()=>this.onload?.())
}async decode(){}}
globalThis.fetch=async file=>new Response(await readFile(file))
await loadFleet()
const studio=vehicle('taxi',0xfafaf7,true)
const road=vehicle('taxi',0xfafaf7,true)
const traffic=vehicle('taxi',0xfafaf7,false)
const other=vehicle('commuter',0xfafaf7,true)
for(const name of ['Ses’fikile dashboard','Pressed liftgate and lamp pods','Twin headlamp reflectors','Door seals and sills','Right-hand steering wheel']){
  assert.ok(studio.getObjectByName(name))
  assert.ok(road.getObjectByName(name))
  assert.equal(traffic.getObjectByName(name),undefined)
  assert.equal(other.getObjectByName(name),undefined)
}
// Do not substitute artwork for the whole mesh. Only the lamp strips
// sample their small region of the approval plate as a surface texture.
const optics=studio.getObjectByName('Twin headlamp reflectors')
assert.ok(conceptImage())
assert.equal(optics.material.map.image,conceptImage())
assert.equal(road.getObjectByName(optics.name).material.map.image,conceptImage())
const panel=studio.getObjectByName('side')
assert.equal(panel.material.map,road.getObjectByName('side').material.map)
assert.notEqual(panel.material.map.image,conceptImage())
const uv=optics.geometry.attributes.uv
for(let i=0;i<uv.count;i++){
  assert.ok(uv.getX(i)>.27&&uv.getX(i)<.43)
  assert.ok(uv.getY(i)>.32&&uv.getY(i)<.52)
}
emptySesCabin(studio)
assert.equal(studio.getObjectByName('Driver'),undefined)
assert.ok(road.getObjectByName('Driver'))
const steer=road.getObjectByName('Right-hand steering wheel')
road.userData.drive(4,.17,.01)
assert.ok(steer.rotation.z>.25)
assert.equal(studio.getObjectByName(steer.name).rotation.z,0)
const seats=road.getObjectByName('interior')
const moving=studio.getObjectByName('Door seals and sills')
const orig=moving.geometry
const entry=fitDoor(studio,'taxi')
for(const rim of Object.keys(rimNames))for(const drop of Object.keys(dropNames)){
  applyFitment(studio,{rim,drop},entry)
  entry.set(1)
  const door=studio.getObjectByName('Left sliding door')
  assert.ok(door.position.z>1.4)
  assert.ok(door.children.some(o=>o.geometry.attributes.position.count>0))
  assert.notEqual(moving.geometry,orig)
  assert.equal(road.getObjectByName(moving.name).geometry,orig)
  assert.notEqual(studio.getObjectByName('interior').geometry,seats.geometry)
  entry.set(0)
  assert.equal(moving.geometry,orig)
  assert.equal(studio.getObjectByName('interior').geometry,seats.geometry)
}
for(const period of [1,3]){
  const trip=new Shift(undefined,false,period,stops[5])
  trip.explore(stops[2],true)
  assert.equal(trip.target.name,'MTN Taxi Rank')
  assert.equal(trip.free,true)
  assert.equal(trip.minutes,shifts[period].start)
  assert.equal(dist(trip.p,stops[5]),0)
  assert.ok(trip.cars.all.every(v=>dist(v,trip.p)>=9))
}
assert.equal(new Shift().p.x,460)
console.log('Ses’fikile showroom, sliding aperture, 12 fitments, steering and both test drives passed.')
