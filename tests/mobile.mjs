import assert from 'node:assert/strict'
import {readFile,stat} from 'node:fs/promises'
import {World} from '../dist/world.js'
import {steerPad} from '../dist/steering.js'
import {drive,freshTaxi} from '../dist/roads.js'
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,x+' vs '+y)

// Simulate distinct browser startups, preserving Node's read-only navigator.
async function profile(name,innerWidth,innerHeight,coarse=false,deviceMemory){
  const env={innerWidth,innerHeight,navigator:{deviceMemory},
    matchMedia:query=>({matches:coarse&&query==='(pointer:coarse)'})}
  const original=new Map()
  try{
    for(const [key,value] of Object.entries(env)){
      original.set(key,Object.getOwnPropertyDescriptor(globalThis,key))
      Object.defineProperty(globalThis,key,{value,configurable:true})
    }
    return await import('../dist/device.js?screen='+name)
  }finally{
    for(const [key,descriptor] of original){
      if(descriptor)Object.defineProperty(globalThis,key,descriptor)
      else delete globalThis[key]
    }
  }
}
const phone=await profile('portrait',390,844)
assert.ok(phone.compact)
assert.ok((await profile('landscape',844,390)).compact)
assert.ok((await profile('tablet',1200,900,true)).compact)
assert.ok((await profile('low-memory',1920,1080,false,4)).compact)
const desktop=await profile('desktop',1920,1080)
assert.equal(desktop.compact,false)
const assets=['asphalt-lanes','asphalt-normal','asphalt-pavers','classic-inyathi',
  'classic-siyaya','quantum','quantum-side','quantum-fleet','highveld','streetlight',
  ...Array.from('abcdef',key=>'side-'+key)].map(name=>name+'.webp')
assets.push('siyaya.glb')
for(const name of assets){
  const sky=name==='highveld.webp'||name==='streetlight.webp'
  const variant=phone.compactFile(name)
  assert.equal(variant,'m-'+name)
  assert.equal(desktop.compactFile(name),name)
  assert.equal(phone.compactSky(name),sky?variant:name)
  assert.equal(desktop.compactSky(name),name)
  const data=await readFile(new URL('../dist/'+variant,import.meta.url))
  const full=await stat(new URL('../dist/'+name,import.meta.url))
  assert.ok(data.length<full.size,name)
  if(name.endsWith('.glb')){
    assert.equal(data.toString('ascii',0,4),'glTF')
    assert.equal(data.readUInt32LE(8),data.length)
  }else{
    assert.equal(data.toString('ascii',8,12),'WEBP')
    assert.equal(data.readUInt32LE(4)+8,data.length)
  }
}
assert.equal(phone.compactSky('kloofendal.webp'),'kloofendal.webp')

// One steering contact may cross the centre while a second finger holds gas.
const button=()=>({classList:{toggle(key,value){this[key]=value},remove(key){this[key]=false}}})
const pad={
  children:[button(),button()],style:{setProperty(k,v){this[k]=v}},
  getBoundingClientRect:()=>({x:50,width:200}),
  setPointerCapture(pointer){this.captured=pointer}
}
const keys={up:true}
let walking=false
const reset=steerPad(pad,keys,()=>walking)
const event=(clientX,pointerId=1)=>({clientX,pointerId,preventDefault(){this.prevented=true}})
const first=event(117)
pad.onpointerdown(first)
assert.ok(first.prevented)
assert.equal(pad.captured,1)
close(keys.steer,-.5)
assert.equal(keys.left,false)
assert.ok(pad.children[0].classList.held)
pad.onpointerdown(event(250,2))
pad.onpointermove(event(250,2))
pad.onpointerup(event(250,2))
close(keys.steer,-.5)
const taxi=freshTaxi()
drive(taxi,1/60,keys)
assert.ok(taxi.steer<0&&taxi.v>0)
pad.onpointermove(event(154))
close(keys.steer,0)
pad.onpointermove(event(183))
close(keys.steer,.5)
assert.equal(keys.right,false)
assert.equal(pad.style['--steer'],'0.50')
pad.onpointermove(event(300))
assert.equal(keys.steer,1)
assert.ok(pad.children[1].classList.held)
for(const release of ['onpointerup','onlostpointercapture','onpointercancel',null]){
  if(release)pad[release](event(150))
  else reset()
  assert.equal(keys.steer,0)
  assert.ok(!keys.right&&!keys.left&&keys.up)
  assert.ok(pad.children.every(b=>!b.classList.held))
  pad.onpointermove(event(230))
  assert.equal(keys.steer,0)
  walking=true
  pad.onpointerdown(event(0))
  assert.ok(keys.left&&!keys.right)
  pad.onpointermove(event(200))
  assert.ok(keys.right&&!keys.left)
}
reset()

// Render between fixed simulation steps, including a heading crossing ±π.
const pose={x:7,z:4,yaw:-Math.PI+.1,v:18}
const previous=Object.freeze({x:6,z:4.5,yaw:Math.PI-.1})
const game={p:{...pose}}
function present(fraction,extra={},old=previous){
  const dt=1/120
  let calls=0
  const renderer={draw(g,delta){
    calls++
    assert.equal(delta,dt)
    return {...g.p}
  }}
  const result=World.prototype.present.call(renderer,{...game,...extra},dt,old,fraction)
  assert.equal(calls,1)
  assert.deepEqual(game.p,pose)
  return result
}
for(const f of [-1,0,.25,.5,.75,1,2]){
  const q=present(f),k=Math.max(0,Math.min(1,f))
  close(q.x,6+k)
  close(q.z,4.5-.5*k)
  close(Math.sin(q.yaw),Math.sin(Math.PI-.1+.2*k))
  assert.ok(Math.cos(q.yaw)<-.99)
}
for(const busy of [{walker:{}},{hold:.1},{washing:2},{towing:2}]){
  assert.deepEqual(present(.5,busy),pose)
}
assert.deepEqual(present(.5,{},null),pose)
assert.deepEqual(present(.5,{},{...previous,x:100}),pose,'Reset snaps to the new pose')
const failed={draw(){throw Error('lost frame')}}
assert.throws(()=>World.prototype.present.call(failed,game,1/60,previous,.4),/lost frame/)
assert.deepEqual(game.p,pose,'Render failure must not perturb physics')
console.log('Mobile files, multi-touch steering, walking and frame interpolation verified.')

// In an embedded viewport, the host window can have a different aspect.
// Portrait, landscape and a subsequent return must all be undistorted.
const screen={cpu:true,renderer:{setSize(w,h){screen.w=w;screen.h=h}},
  budget:{settings:()=>[720000,1,0,28,1,true]},camera:{updateProjectionMatrix(){}}}
globalThis.devicePixelRatio=2
for(const [clientWidth,clientHeight] of [[390,844],[844,390],[390,844]]){
  screen.surface={clientWidth,clientHeight}
  World.prototype.resize.call(screen)
  close(screen.camera.aspect,clientWidth/clientHeight)
  assert(Math.abs(screen.w/screen.h-screen.camera.aspect)<.006)
}
delete globalThis.devicePixelRatio
