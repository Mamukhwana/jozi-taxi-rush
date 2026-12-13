import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Raycaster} from '../dist/three.module.js'
import {lampPositions} from '../dist/lamp-positions.js'
import {showDamage} from '../dist/damage.js'

// Import the mobile rendering path before asset selection.
globalThis.innerWidth=390
globalThis.innerHeight=844
const {vehicle,loadFleet}=await import('../dist/fleet.js')
const gradient=()=>({addColorStop(){}})
globalThis.document={createElement(){
  const canvas={}
  const ctx=new Proxy({canvas,createLinearGradient:gradient,createRadialGradient:gradient,
    getImageData(){return {data:new Uint8ClampedArray(4)}},
    measureText(){return {width:80}}
  },{get:(target,key)=>target[key]??(()=>{})})
  canvas.getContext=()=>ctx
  return canvas
}}
globalThis.Image=class{
  width=1200
  height=1440
  set src(url){queueMicrotask(()=>this.onload?.())}
  async decode(){}
}
globalThis.fetch=async file=>new Response(await readFile(file))
await loadFleet()

const player=vehicle('taxi',0xffffff,true)
const spare=vehicle('taxi',0xffffff,true)
const rank=vehicle('taxi',0xffffff,false)
const bumper=player.getObjectByName('Grille louvres')
const lamps=player.getObjectByName('Twin headlamp reflectors')
assert.equal(bumper.material.userData.surface,undefined,'ABS must retain its matte finish')
assert.ok(!rank.getObjectByName(lamps.name))
assert.ok(!vehicle('commuter',0xffffff,true).getObjectByName(lamps.name))
for(const name of [bumper.name,lamps.name,'Lamp covers','indicators','Polished badges and grille']){
  const geo=player.getObjectByName(name).geometry
  assert.equal(geo,spare.getObjectByName(name).geometry)
  assert(geo.attributes.normal.count===geo.attributes.position.count)
  for(const attr of Object.values(geo.attributes)){
    assert(attr.array.every(Number.isFinite))
    assert.equal(attr.count,geo.attributes.position.count)
  }
  if(name===bumper.name)assert.ok(geo.index.count/3<=3200)
}
const ray=new Raycaster(),[x,y,z]=lampPositions.taxi
for(const sign of [-1,1]){
  ray.ray.origin.set(x*sign,y,-4)
  ray.ray.direction.set(0,0,1)
  const lens=ray.intersectObject(player.getObjectByName('Lamp covers'),false)[0]
  const bowl=ray.intersectObject(lamps,false)[0]
  assert(lens.point.z>z&&lens.point.z-z<.03)
  assert(bowl.point.z>lens.point.z+.02)
}
let hits=0,miss=0
for(let i=-44;i<=44;i++)for(let j=0;j<16;j++){
  ray.ray.origin.set(i*.019,.314+j*.027,-4)
  const hit=ray.intersectObject(bumper,false)[0]
  if(hit)hits++
  else miss++
}
assert.equal(miss,0)
const signals=player.getObjectByName('indicators')
for(const on of [true,false]){
  player.userData.hazard(on)
  assert.equal(signals.visible,on)
}
const old=lamps.geometry
showDamage(player,{damage:44,dents:[{x:.64,z:-1,strength:.9}]})
assert.notEqual(lamps.geometry,old)
assert.equal(spare.getObjectByName(lamps.name).geometry,old)
showDamage(player,{damage:0,dents:[]})
assert.equal(lamps.geometry,old)

console.log('Ses’fikile lamps, hazards, model sharing, impact isolation and '+hits+' bumper samples passed.')
