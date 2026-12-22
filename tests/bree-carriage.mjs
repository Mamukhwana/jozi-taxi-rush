import assert from 'node:assert/strict'
import * as T from '../dist/three.module.js'
import {foodStalls} from '../dist/stalls.js'

// Test real meshes and material paths without relying on a GPU or display.
const noop=()=>{}
const context=new Proxy({
  measureText:str=>({width:str.length*20}),
  createRadialGradient:()=>({addColorStop:noop}),
},{get:(o,k)=>o[k]??noop})
globalThis.document={createElement:()=>({getContext:()=>context})}
try{
  for(const cpu of [false,true]){
    const scene=new T.Scene()
    const setStalls=foodStalls(scene,cpu)
    assert.equal(scene.children.length,4)
    const [bree,vetkoek,noord,rankside]=scene.children
    assert.deepEqual(scene.children.map(g=>g.position.toArray()),[
      [43,.146,-11.48],[103,.146,-11.47],[1138,.146,-105.52],[1187,.146,-105.41],
    ])
    const profiles=scene.children.map(g=>{
      const primary=g.children.find(m=>m.isMesh&&m.material.isMeshLambertMaterial&&m.material.vertexColors)
      assert(primary,'stall must still use its existing batched mesh')
      const {geometry}=primary
      geometry.computeBoundingBox()
      const {min,max}=geometry.boundingBox
      const {position,normal}=geometry.attributes
      assert(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite))
      assert(min.z>=-1.19&&max.z<=1.19,'canopy must stay within its pavement footprint')
      return max.y
    })
    assert(Math.abs(profiles[0]-2.94)<1e-5,'rounded Bree roof peak')
    profiles.slice(1).forEach(y=>assert(Math.abs(y-3.065)<1e-5,'other gazebos stay unchanged'))
    setStalls({time:2,p:bree.position})
    assert(bree.visible&&!noord.visible&&!rankside.visible)
    setStalls({time:3,p:{x:500,z:500}})
    assert([bree,vetkoek,noord,rankside].every(g=>!g.visible))
  }
}finally{delete globalThis.document}
console.log('Bree cart silhouette and footprint, existing stands and distance culling verified for both renderer paths')
