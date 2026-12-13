import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Raycaster} from '../dist/three.module.js'
import {capDepth} from '../dist/cap-depth.js'
import {busPlates,plateSlot} from '../dist/fleet-plates.js'

// Import the mobile rendering path before asset selection.
globalThis.innerWidth=390
globalThis.innerHeight=844
const {vehicle,loadFleet,taxiNames,baseTaxi}=await import('../dist/fleet.js')
const {tooling}=await import('../dist/rims.js')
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
const ids=Object.keys(taxiNames),numbers=new Set()
const ray=new Raycaster()
let projections=0
for(const id of ids){
  const player=vehicle(id,0xfafaf7,true),classic=baseTaxi(id)==='siyaya'
  numbers.add(player.userData.registration)
  assert.equal(player.userData.registration,busPlates[id]+' GP')
  const shell=player.getObjectByName(classic?'face-paint':'rear')
  if(!classic){
    const uv=player.getObjectByName('registration').geometry.attributes.uv
    for(let k=0;k<8;k++)assert.equal(Math.floor(uv.getX(k)*8),plateSlot(id))
  }
  const optics=player.getObjectByName('Lamp covers')
  assert.ok(optics.geometry.attributes.uv.count)
  const p=optics.geometry.attributes.position
  for(let j=0;j<p.count;j++)assert.ok(Number.isFinite(p.getZ(j)))
  // Use identical local coordinates to compare the fast depth sampler
  // with Three's reference intersection test at both curved end panels.
  const sample=capDepth(shell)
  for(const end of [-1,1])for(const x of [-.797,-.562,.017,.437,.738])for(const y of [.676,.903,1.006]){
    ray.ray.origin.set(x,y,end*4)
    ray.ray.direction.set(0,0,-end)
    const hit=ray.intersectObject(shell,false)[0]
    const actual=sample(end,x,y)
    if(!hit){assert.equal(actual,null);continue}
    assert.ok(Math.abs(hit.point.z-actual)<.00001,id)
    projections++
  }
}
assert.equal(numbers.size,8)
assert.ok(projections>=200)
for(const key of ['steel','mesh','sport','dish','nissan','machined','toyota']){
  const wheel=tooling(key,.347)
  assert.ok(wheel.index.count/3<=2500,key)
  assert.ok(Math.abs(wheel.boundingBox.max.y-.347)<1e-6)
}
console.log(projections+' shell projections verified, eight matching GP plate pairs and seven mobile wheel castings.')
