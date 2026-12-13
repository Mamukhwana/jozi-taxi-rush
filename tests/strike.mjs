import assert from 'node:assert/strict'
import * as T from '../dist/three.module.js'
import {stops,freshTaxi} from '../dist/roads.js'
import {strikeScene,strikeBarriers} from '../dist/strike.js'
import {toggleWalk,stepWalk} from '../dist/walking.js'

// Exercise the actual geometry and articulated crowd buffers with just the
// canvas drawing surface stubbed. These tests run in Node without a GPU.
const ctx={measureText:s=>({width:s.length*63})}
for(const op of 'save restore fillRect translate rotate scale fillText strokeText strokeRect beginPath moveTo quadraticCurveTo stroke arc fill ellipse drawImage lineTo'.split(' '))ctx[op]=()=>{}
globalThis.document={createElement:()=>({getContext:()=>ctx})}
for(const cpu of [false,true]){
  const scene=new T.Scene()
  const existing=new T.Group()
  // Pavement already occupied by a pedestrian and a food stall.
  existing.userData.occupied=[[83,-10.2,.37,.35],[1138,-105.5,6.55,2.42]]
  scene.add(existing)
  const draw=strikeScene(scene,cpu)
  const game={p:freshTaxi(),strike:false,time:1}
  draw(game)
  assert.equal(scene.children.length,1)
  assert.equal(strikeBarriers(game).length,0)
  game.strike=true
  draw(game)
  assert.equal(scene.children.length,1)
  for(const target of [stops[2],stops[5]]){
    game.p.x=target.x;game.p.z=target.z;game.time+=7
    draw(game)
    const shown=scene.children.filter(o=>o.visible&&o!==existing)
    assert.equal(shown.length,1)
    const group=shown[0],actors=group.getObjectByName('Marshals, drivers and commuters')
    assert(actors.children.filter(o=>o.name==='picket').length>=5)
    assert.equal(actors.children.filter(o=>o.name==='marshal').length,2)
    assert(actors.children.length>=17)
    const driver=actors.children.find(o=>o.name==='picket')
    const pose=driver.children[0].geometry.attributes.position
    const before=pose.array.slice()
    game.time+=.51;draw(game)
    assert(before.some((v,i)=>v!==pose.array[i]))
    for(const o of actors.children){
      const x=o.position.x+group.position.x,z=o.position.z+group.position.z
      assert(!existing.userData.occupied.some(([u,v,w,d])=>Math.abs(x-u)<w+.32&&Math.abs(z-v)<d+.31))
    }
    group.traverse(o=>{
      if(!o.isMesh)return
      assert(o.geometry.attributes.position.array.every(Number.isFinite))
    })
  }
  assert(strikeBarriers(game).length>35)
  game.strike=false;draw(game)
  assert(scene.children.every(o=>o===existing||!o.visible))
  assert.equal(strikeBarriers(game).length,0)
  game.strike=true;draw(game)
  assert.equal(scene.children.length,3,'No duplicates when strike returns')
}
for(const t of [stops[2],stops[5]]){
  const game={p:freshTaxi(),strike:true}
  assert(toggleWalk(game))
  Object.assign(game.walker,{x:t.x,z:t.z-4.5,yaw:0})
  stepWalk(game,{up:true},3)
  assert(game.walker.z>=t.z-6.43,'A closed entrance stops walkers')
  game.strike=false
  stepWalk(game,{up:true},3)
  assert(game.walker.z<t.z-7.3,'The path reopens after the strike')
}
console.log('Strike scenes pass at both ranks, including placement, animation, visibility and gate collisions.')
