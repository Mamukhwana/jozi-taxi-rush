import {strict as assert} from 'node:assert'
import * as T from '../dist/three.module.js'
import {providers,recoveryPhase,towingScene} from '../dist/towing.js'

assert.ok(providers.length>=3)
assert.equal(providers[0].name,'First Help')
assert.equal(providers[0].fee,45)
assert.ok(providers.some(p=>p.name==='On Call Road Assist'))
for(const key of ['name','color'])assert.equal(new Set(providers.map(p=>p[key])).size,providers.length)
for(const p of providers){
  assert.ok(Number.isInteger(p.fee)&&p.fee>0)
  assert.match(p.color,/^#[0-9a-f]{6}$/i)
}
for(let frame=0;frame<=300;frame++){
  const remaining=5-frame/60
  const visit=recoveryPhase(remaining,true),tow=recoveryPhase(remaining)
  for(const key of ['reach','straighten','tilt','load'])assert.equal(visit[key],0)
  assert.equal(tow.repair,0)
  if(frame>=90)assert.equal(visit.centre,-6.41)
}
assert.equal(recoveryPhase(1.3,true).repair,1)
assert.equal(recoveryPhase(.01).load,1)
assert.equal(recoveryPhase(.01).tilt,0)

// A drawing surface stub lets Node exercise the actual Three.js scene graph
// without a GPU. The assertions cover materials and motion, not raster output.
const noop=()=>{}
const context={createRadialGradient:()=>({addColorStop:noop}),createLinearGradient:()=>({addColorStop:noop})}
for(const key of ['arc','beginPath','closePath','ellipse','fill','fillRect','fillText',
  'lineTo','moveTo','roundRect','quadraticCurveTo','clip','rect','scale','restore','rotate','save','stroke','strokeRect','transform','translate'])context[key]=noop
const previous=globalThis.document
globalThis.document={createElement:()=>({getContext:()=>context})}
try{
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(45,16/9,.18,1500)
  const hero=new T.Group(),world={hero,towing:towingScene(scene,false)}
  const paint=new Set()
  for(const roadside of [true,false])for(const [provider,company] of providers.entries()){
    const p=Object.freeze({x:460,z:-5.62,yaw:Math.PI/2,v:0,siyaya:provider%2===1})
    const game={provider,p,roadside}
    const origin=new T.Vector3(p.x,.012,p.z)
    hero.position.copy(origin)
    hero.rotation.set(0,-p.yaw,0)
    const heading=hero.quaternion.clone()
    for(const t of [0,1.35,2.04,3.55,4.93]){
      game.towing=5-t
      world.towing(game,cam,1/60)
      const lanes=scene.children.filter(g=>g.visible)
      assert.equal(lanes.length,1)
      const truck=lanes[0].getObjectByName(company.name)
      assert.ok(truck)
      const material=truck.getObjectByName('body').material
      paint.add(material.color.getHexString())
      assert.equal('#'+material.color.getHexString(),company.color)
      assert.ok(cam.position.toArray().every(Number.isFinite))
      if(roadside){
        assert.ok(hero.position.equals(origin))
        assert.ok(hero.quaternion.equals(heading))
        if(t>2){
          assert.ok(lanes[0].getObjectByName('Roadside technician').visible)
          assert.ok(lanes[0].getObjectByName('Tool case').visible)
        }
      }else if(t>4.9){
        assert.ok(hero.position.y>.96&&hero.position.x>466)
        assert.ok(Math.abs(hero.rotation.x)<.001)
      }
    }
    game.towing=0
    world.towing(game,cam,1/60)
    assert.ok(scene.children.every(g=>!g.visible))
  }
  assert.equal(paint.size,providers.length)
  assert.equal(scene.children.length,2,'The two vehicle types are reused across providers')
}finally{
  if(previous===undefined)delete globalThis.document
  else globalThis.document=previous
}
console.log('Recovery rates, four liveries, stationary service and rollback animation verified.')
