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
for(const kind of ['polo','quest','hilux','citi','sedan','suv','bakkie','hatch']){
  const red=vehicle(kind,kind==='bakkie'?0xeeeeee:0x961b23),grey=vehicle(kind,0x737f84)
  const shell=car=>car.children.find(m=>m.name==='paint'||m.name==='body')
  assert(shell(red)&&shell(grey),kind)
  assert.equal(shell(red).material.map,shell(grey).material.map,kind+' shared paint chart')
  assert(shell(red).material.map?.isTexture,kind+' body map')
  const setup=car=>{
    const s={uniforms:{},vertexShader:T.ShaderLib.phong.vertexShader,fragmentShader:T.ShaderLib.phong.fragmentShader}
    shell(car).material.onBeforeCompile(s)
    assert(!s.fragmentShader.includes('undefined'),kind)
    assert.equal((s.fragmentShader.match(/#include <opaque_fragment>/g)||[]).length,1)
    return s
  }
  const s=setup(red),other=setup(grey)
  const pigment=kind==='polo'?'poloFinish':kind==='quest'?'finishColour':['citi','hilux'].includes(kind)?null:'topcoat'
  if(pigment)assert(!s.uniforms[pigment].value.equals(other.uniforms[pigment].value),kind+' finish')
  const initial=shell(red).geometry
  const costs=[]
  for(const d of [1,36,125]){
    red.userData.lod(d)
    let faces=0,calls=0
    for(const part of red.children){
      if(!part.visible||!part.isMesh)continue
      for(const attr of Object.values(part.geometry.attributes))assert(attr.array.every(Number.isFinite),kind+' '+part.name)
      faces+=(part.geometry.index?.count||part.geometry.attributes.position.count)/3
      calls++
    }
    assert(calls<=7,kind+' calls')
    costs.push(faces)
  }
  assert(costs[2]<costs[0],kind+' LOD')
  red.userData.lod(1)
  assert.equal(shell(red).geometry,initial)
  red.userData.brake(true)
  assert(red.children.some(m=>(m.name==='tail'||m.name==='stop')&&m.visible),kind+' brake light')
  console.log(kind,costs)
}
