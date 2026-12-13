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
import {convoy} from '../dist/boss.js'
import {bossView} from '../dist/boss-view.js'
const d={fleet:['taxi']},driver={d,save(){}}
assert.equal(convoy(driver,{admin:0},'sedan',true),null)
d.licensed=true
const b=convoy(driver,{admin:1},'sedan',true)
const world={scene:new T.Scene(),hero:new T.Group(),shadow(){}},show=bossView(world)
const g={time:0,roam:b.target,near:true,convoy:b,explore(t){this.roam=t},p:{...b.target,v:0,yaw:1.57,steer:0}}
for(let i=0;i<6;i++){
 g.p.x=b.target.x;g.p.z=b.target.z
 g.time+=10;b.tick(g,()=>{});show(g,.1)
 g.time+=5;b.tick(g,()=>{});show(g,.1)
 assert.notEqual(b.stage,'evacuated')
}
assert.equal(d.acquired.length,3);assert.equal(d.fleet.length,8)
assert.equal(world.hero.visible,false)
g.convoy=convoy(driver,{admin:0},'suv',false)
show(g,.1)
assert.equal(g.convoy.armoured,false)
g.convoy=null;show(g,.1)
assert.equal(world.scene.children[0].visible,false)
