import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {taxiNames,isTaxi,rankKind,baseTaxi,loadFleet,vehicle} from '../dist/fleet.js'
import {bodies} from '../dist/finish.js'
import {lampPositions} from '../dist/lamp-positions.js'
import {fitDoor} from '../dist/door.js'
import {Box3} from '../dist/three.module.js'

// Supply canvas methods for building the model without a browser. This
// exercises actual geometry and GLB loading, not the rasterised artwork.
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
  width=1600
  height=1024
  set src(url){queueMicrotask(()=>this.onload?.())}
  async decode(){}
}
globalThis.fetch=async file=>new Response(await readFile(file))
await loadFleet()
const names=Object.keys(taxiNames)
assert.ok(names.length>=8)
assert.deepEqual(new Set(Array.from({length:36},(_,i)=>rankKind(i))),new Set(names))
assert(!isTaxi('toString'))
assert(!isTaxi('quest'))
assert.equal(baseTaxi('sedan'),'sedan')
const paints=new Set(),bounds=new Map()
for(const name of names){
  assert(isTaxi(name))
  const classic=baseTaxi(name)==='siyaya',type=classic?'face-paint':'rear'
  const player=vehicle(name,0xfafaf7,true)
  assert(player.getObjectByName('Taxi stickers'),name)
  const box=new Box3().setFromObject(player)
  const dims=bodies[name],lamp=lampPositions[name]
  assert(Math.abs(box.max.y-(classic?1.955:2.18))<.2,name)
  assert(Math.abs(box.max.z-box.min.z-dims[1]*2)<.19,name)
  assert(Math.abs(box.min.z-lamp[2])<.23,name)
  assert(Math.abs(box.max.z-lamp[5])<.23,name)
  bounds.set(name,box)
  if(name!==baseTaxi(name)){
    const grille=player.getObjectByName('Grille louvres')
    assert(grille.geometry.attributes.position.count>60,name)
  }
  const face=player.getObjectByName(type)
  paints.add(face.material.map)
  const original=player.children.map(m=>[m,m.geometry])
  for(const [m,geo] of original){
    for(const a of Object.values(geo.attributes))assert(a.array.every(Number.isFinite),name+' '+m.name)
  }
  const door=fitDoor(player,baseTaxi(name))
  const panel=player.getObjectByName('Left sliding door')
  door.set(1)
  assert(panel.children.length>2&&panel.position.z>.8,name)
  door.set(0)
  for(const [m,geo] of original)assert.equal(m.geometry,geo,name)
  const brake=player.getObjectByName(classic?'brake':'tail')
  const turn=player.getObjectByName(classic?'turn':'indicators')
  for(const on of [true,false]){
    player.userData.brake(on);player.userData.hazard(on)
    assert.equal(brake.visible,on,name)
    assert.equal(turn.visible,on,name)
  }
  const wheel=player.getObjectByName(classic?'front-left':'tyre')
  player.userData.drive(4,.18,.15)
  assert(wheel.rotation.x<0,name)
  const parked=vehicle(name,0xfafaf7,false,43)
  assert.equal(parked.getObjectByName(type).material.map,face.material.map,name)
  assert.equal(parked.getObjectByName('Left sliding door'),undefined,name)
  assert(parked.children.length<=12,name)
  if(!classic)assert.equal(vehicle(name,0xfafaf7,false,44).getObjectByName(type).geometry,
    parked.getObjectByName(type).geometry,name)
}
assert.equal(paints.size,names.length)
assert(bounds.get('quantumgl').min.z<bounds.get('taxi').min.z-.18)
assert(bounds.get('quantumvx').max.y<bounds.get('quantumgl').max.y-.2)
console.log(names.length+' minibus variants verified for doors, lenses, rolling wheels and rank models.')
