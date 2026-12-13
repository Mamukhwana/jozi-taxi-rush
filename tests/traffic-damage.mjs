// Keep the same material, wheel pivots and tinted glass through all
// detail changes. No browser needed for these mesh and shader tests.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from '../dist/three.module.js'
import {loadFleet,vehicle,setReflections} from '../dist/fleet.js'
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
setReflections(new T.Texture(),new T.CubeTexture())
import {showDamage} from '../dist/damage.js'
for(const model of ['polo','quest','hilux','citi','sedan','suv','bakkie','hatch','taxi']){
 const car=vehicle(model,0xeeeeee,false,4)
 const geo=car.children.map(x=>x.geometry)
 showDamage(car,{damage:60,dents:[{x:0,z:1,strength:1}],model})
 assert.ok(geo.some((x,i)=>x!==car.children[i].geometry)&&car.getObjectByName("Collision marks"),model)
 assert.equal(car.getObjectByName("Collision marks").material.map.image.data.byteLength,448*256*4)
 showDamage(car,{damage:0})
 geo.forEach((x,i)=>assert.equal(car.children[i].geometry,x))
}
