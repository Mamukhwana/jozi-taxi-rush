import assert from 'node:assert/strict'
import * as T from '../dist/three.module.js'

// Exercise the real fitment path with the smaller phone geometry budget.
globalThis.innerWidth=390
globalThis.innerHeight=844
const {fitFactoryWheels,applyFitment,preloadWheels,rimNames}=await import('../dist/fitment.js')
const {wheelFinish}=await import('../dist/rims.js')
const marks=new Set()
const gradient=()=>({addColorStop(){}})
globalThis.document={createElement(){
  const ctx=new Proxy({
    createRadialGradient:gradient,createLinearGradient:gradient,
    fillText(label){marks.add(label)}
  },{get:(o,k)=>o[k]??(()=>{})})
  return {getContext:()=>ctx}
}}
globalThis.Image=class{async decode(){}}
await preloadWheels()

function rig(model){
  const body=new T.Group()
  body.userData.drive=()=>{}
  for(const x of [-.8275,.8275])for(const z of [-1.505,1.605]){
    const axle=new T.Mesh()
    axle.name='tyre'
    axle.position.set(x,.347,z)
    body.add(axle)
  }
  fitFactoryWheels(body,model)
  return body
}
const taxi=rig('taxi'),commuter=rig('commuter')
const seen=new Set(),textures=new Set()
const original=taxi.children[0].material
for(const brand of ['DUNLOP','NEXEN','YOKOHAMA','FALKEN'])assert(marks.has(brand))
for(const rim of Object.keys(rimNames)){
  for(const drop of ['factory','street','low']){
    applyFitment(taxi,{rim,drop})
    applyFitment(commuter,{rim,drop})
    for(const wheel of commuter.children){
      assert.equal(wheel.children.length,0)
      assert.equal(wheel.material,wheelFinish)
    }
    for(const wheel of taxi.children){
      assert.equal(wheel.children.length,1)
      const tyre=wheel.children[0]
      assert.equal(tyre.scale.z,wheel.scale.x)
      assert.equal(tyre.geometry,taxi.children[0].children[0].geometry)
      seen.add(tyre.geometry)
      textures.add(tyre.material.map)
      const g=tyre.geometry
      assert(g.index.count/3<=600)
      assert(g.attributes.uv.array.every(v=>v>=0&&v<=1))
      assert(g.attributes.normal.array.every(Number.isFinite))
      assert(Math.abs(g.boundingBox.min.y+wheel.position.y)<.001)
      assert(g.boundingBox.max.x<.14)
      assert.equal(tyre.material.bumpMap,null)
      const shader={...T.ShaderLib.phong}
      wheel.material.onBeforeCompile(shader)
      assert(shader.vertexShader.includes('axleY'))
      assert(shader.fragmentShader.includes('outgoingLight*=axleLight'))
      assert.equal(shader.vertexShader.includes('float bronze'),rim==='dish')
    }
  }
}
assert.equal(seen.size,4)
assert.equal(textures.size,1)
applyFitment(taxi,{rim:'factory'})
assert.equal(taxi.children[0].material,original)
console.log('Ses’fikile tread, hub marks, mobile budget, contact depth and all four wheel finishes passed.')
