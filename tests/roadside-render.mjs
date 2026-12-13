import assert from 'node:assert/strict'
import * as T from '../dist/three.module.js'
import {riders} from '../dist/riders.js'
import {createLife} from '../dist/life.js'
import {slideAt,visitFor} from '../dist/time.js'
import {dist} from '../dist/roads.js'

// Record the arm and foot poses, keeping the actual passenger geometry
// and its disposal callbacks in place. No renderer or browser is needed.
const life=createLife(11)
const rider=life.rider
const living=new Set()
let raised=0
life.rider=id=>{
  const mesh=rider(id)
  const {pose,dispose}=mesh.userData
  mesh.userData.pose=(...args)=>{
    pose(...args)
    mesh.signal=args[4];mesh.reach=args[2];mesh.bend=args[3]
  }
  mesh.userData.dispose=()=>{
    assert(living.delete(mesh),'Disposed an actor more than once')
    dispose()
  }
  living.add(mesh)
  return mesh
}
const door={x:-.936,z:-.326,width:1.646,step:.38,top:1.95}
const siyaya={x:-.85,z:-.3105,width:1.253,step:.36,top:1.81}
const scene=new T.Scene(),draw=riders(scene,life)
const [queue,off,street]=scene.children
const target={name:'Scheduled stop',x:100,z:-5.6}
const service={queue:4,add:3,off:2}
for(const minibus of [door,siyaya])for(const yaw of [0,Math.PI/2,-Math.PI/2,Math.PI,.19,-2.41]){
  const s=Math.sin(yaw),c=Math.cos(yaw)
  const hail={id:'lane-'+yaw,x:89,z:-38,yaw}
  const p={x:hail.x-s*4.3,z:hail.z+c*4.3,yaw}
  const game={target,index:1,p,service,hold:0,time:0,hails:[hail]}
  game.visit=visitFor(p,target,service)
  draw(game,minibus)
  assert.equal(street.children.length,1)
  const actor=street.children[0]
  const q={x:hail.x-3.62*c,z:hail.z-3.62*s}
  assert(dist(actor.position,q)<1e-5)
  assert(actor.position.y>.13&&actor.signal>.90)
  assert.equal(queue.children.length,4);assert.equal(off.children.length,2)
  const scheduled=queue.children.map(o=>[o,o.position.clone()])
  game.hails=[];game.pickup={...hail}
  game.stopService=service
  game.service={add:1,off:0,queue:1}
  const approach=.45+dist(q,{x:p.x-1.5*c+.33*s,z:p.z-1.5*s-.33*c})/1.7
  const t=game.visit=visitFor(p,hail,game.service)
  assert(Math.abs(t.approach-approach)<.001)
  let hand=false,step=false,previous=actor.position.clone()
  for(let i=0;i<=Math.ceil(t.end*24);i++){
    game.time=game.hold=i/24
    game.door=slideAt(game.hold,t)
    draw(game,minibus)
    assert.equal(street.children[0],actor)
    assert.equal(street.children.length,1)
    for(const [o,a] of scheduled){
      assert(o.parent===queue&&o.position.distanceTo(a)<1e-7)
    }
    if(actor.visible){
      assert(actor.position.distanceTo(previous)<.28)
      previous.copy(actor.position)
      for(const v of actor.position.toArray())assert(Number.isFinite(v))
      if(actor.reach>.8&&game.hold<t.board)hand=true
      if(actor.position.y>.37&&actor.bend>.7){
        step=true
        const dx=actor.position.x-p.x,dz=actor.position.z-p.z
        assert(dx*c+dz*s>minibus.x-.25,'Wrong side of minibus')
      }
    }
  }
  assert(hand&&step&&!actor.visible,'Handle, step and hide phases must all play')
  game.pickup=null;game.service=service;game.hold=0;game.door=0
  draw(game,minibus)
  assert.equal(street.children.length,0)
  assert(!living.has(actor))
  raised++
}

const p={x:0,z:0,yaw:0},hail={id:0,x:0,z:-60,yaw:0}
const game={p,hails:[hail],time:0}
draw(game,door)
assert.equal(living.size,1)
const mesh=street.children[0]
assert.equal(mesh.signal,0)
p.z=-50;game.time=1;draw(game,door)
assert.equal(street.children[0],mesh)
assert(mesh.signal>.9)
p.z=200;game.time=2;draw(game,door)
assert.equal(living.size,0)
for(let i=0;i<12;i++){
  p.z=-53;draw(game,door)
  assert.equal(living.size,1)
  p.z=200;draw(game,door)
  assert.equal(living.size,0)
}
console.log('Verified '+raised+' roadside boarding paths, continuous boarding, independent stop queues and disposal.')
