import assert from 'node:assert/strict'
import * as T from '../dist/three.module.js'
import {riders} from '../dist/riders.js'
import {seat,seatPath} from '../dist/seating.js'
import {createLife} from '../dist/life.js'
import {slideAt,visitFor} from '../dist/time.js'

const near=(a,b)=>assert(Math.abs(a-b)<.001,[a,b])
for(const classic of [false,true]){
  const host=new T.Group(),scene=new T.Scene()
  host.scale.set(classic?1.015:1.047,1,classic?1.05:.942)
  const door={host,x:classic?-.85:-.936,z:classic?-.3105:-.326,
    width:classic?1.253:1.646,step:(classic?.36:.38)-.075,top:(classic?1.81:1.95)-.075}
  const p={x:0,z:0,yaw:0}
  const life=createLife(17)
  const live=new Map()
  const make=life.rider
  life.rider=id=>{
    const obj=make(id),fn=obj.userData.pose
    obj.userData.identity=id
    obj.userData.pose=(...a)=>{
      live.set(obj,a[5]?.seated||0)
      fn(...a)
    }
    return obj
  }
  const run=riders(scene,life,classic)
  const [waiting,leaving]=scene.children
  const game={p,board:0,time:0,hold:0,service:{add:14,queue:14,off:0},
    target:{x:0,z:0,name:'MTN Taxi Rank',yaw:0},index:0,hails:[]}
  function visit(){
    game.visit=visitFor(p,game.target,game.service)
    run(game,door)
    return game.visit
  }
  function frame(t){
    game.time+=1/10;game.hold=t;game.door=slideAt(t,game.visit)
    run(game,door)
  }
  const load=visit()
  assert.equal(waiting.children.length,14)
  const same=waiting.children.slice(),partial=new Set(),last=new Map()
  for(let t=load.board;t<load.end;t+=.1){
    frame(t)
    for(const actor of same){
      const angle=live.get(actor)
      if(angle>0&&angle<1)partial.add(actor)
      const q=actor.position
      if(last.has(actor))assert(q.distanceTo(last.get(actor))<.34,'No position jumps from the kerb to a seat')
      last.set(actor,q.clone())
      assert.equal(actor.visible,true)
    }
  }
  frame(load.end-.001)
  assert.equal(partial.size,14)
  assert.equal(game.door,0)
  for(let i=0;i<14;i++){
    const actor=same[i],target=seat(classic,i),pose=seatPath(target,target.seconds)
    near(live.get(actor),1)
    near(actor.position.x,pose.x*host.scale.x)
    near(actor.position.z,pose.z*host.scale.z)
    near(actor.position.y,target.floor-.075+.012)
    assert(Math.cos(actor.rotation.y)<-.97,'Seat faces forward')
  }
  // Turn, drive and lower the car without reposing 14 independent bodies.
  game.board=14;game.index=1;game.hold=0;game.service={add:0,queue:0,off:14}
  p.x=200
  run(game,door)
  const cabin=host.getObjectByName('Seated commuters')
  const geometry=cabin.children[0].geometry
  assert.equal(cabin.children.length,1)
  assert.equal(cabin.userData.visibleSeats,14)
  assert.deepEqual(cabin.userData.occupants,[...Array(14).keys()])
  assert.equal(waiting.children.length,0)
  near(cabin.position.y,-.075)
  for(let i=0;i<6;i++){
    host.position.x=p.x+=5;host.rotation.y=.1*i;game.time+=1
    run(game,door)
    assert.equal(cabin.children[0].geometry,geometry)
  }
  geometry.computeBoundingBox()
  assert(geometry.boundingBox.max.y<door.top+.075)
  assert(geometry.boundingBox.min.x>(classic?-.727:-.81))
  assert(geometry.boundingBox.max.x<(classic?.727:.81))
  p.x=0
  const unload=visit()
  assert.equal(leaving.children.length,14)
  const all=leaving.children.slice()
  const rising=new Set()
  for(let t=.01;t<unload.end;t+=.13){
    frame(t)
    const seen=all.filter(a=>a.visible)
    assert.equal(seen.length+cabin.userData.visibleSeats,14,'One visible actor per commuter')
    for(const actor of seen){
      if(live.get(actor)>0&&live.get(actor)<1)rising.add(actor)
    }
  }
  for(let i=0;i<14;i++){
    assert.equal(all[i].userData.identity,13-i)
    assert(all[i].position.x<door.x)
  }
  assert.equal(rising.size,14)
  assert.equal(cabin.children.length,0)
}
console.log('Both minibus families passed 14-seat continuity, standing, sitting, identity and disembarkation tests.')
