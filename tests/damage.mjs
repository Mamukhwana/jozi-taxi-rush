import assert from 'node:assert/strict'
import {createVehicle,preloadVehicles} from '../dist/vehicles.js'
import {createSiyaya} from '../dist/siyaya.js'
import {fitDoor} from '../dist/door.js'
import {showDamage,lensPoint} from '../dist/damage.js'
import {lampPositions} from '../dist/lamp-positions.js'
import {Vector3} from '../dist/three.module.js'

// Load both production meshes without a browser. Only the vehicle factory's
// number plate and sticker drawing calls need a canvas substitute here.
const blank=()=>{}
const ctx={
  save:blank,restore:blank,translate:blank,fillRect:blank,strokeText:blank,fillText:blank,
  beginPath:blank,lineTo:blank,fill:blank,arc:blank,
  createLinearGradient:()=>({addColorStop:blank})
}
globalThis.document={createElement:()=>({getContext:()=>ctx})}
await preloadVehicles(async()=>({width:1,height:1}))
const build=kind=>kind==='taxi'?createVehicle(kind,0xfafaf7,true):createSiyaya(0xfafaf7,true)

for(const kind of ['taxi','siyaya']){
  const taxi=build(kind),garage=build(kind)
  const door=fitDoor(taxi,kind)
  const body=kind==='taxi'?'rear':'face-paint'
  const part=taxi.getObjectByName(body)
  const shared=part.geometry,coords=shared.attributes.position.array.slice()
  assert.equal(garage.getObjectByName(body).geometry,shared)
  const originals=new Map()
  taxi.traverse(mesh=>{if(mesh.isMesh)originals.set(mesh,mesh.geometry)})
  const game={damage:0,dents:[]}
  const update=()=>showDamage(taxi,game)
  update()
  assert.equal(part.geometry,shared)

  // A frontal impact indents only the nose. The factory geometry and
  // paint remain unmodified for a second vehicle using the same assets.
  game.damage=28
  game.dents.push({x:0,z:-1,strength:.94})
  update()
  assert.notEqual(part.geometry,shared)
  assert.deepEqual(shared.attributes.position.array,coords)
  const front=part.geometry.attributes.position
  let inward=0
  for(let i=0;i<coords.length;i+=3){
    if(coords[i+2]<-2)inward=Math.max(inward,front.getZ(i/3)-coords[i+2])
    else if(coords[i+2]>0)assert.equal(front.getZ(i/3),coords[i+2])
  }
  assert.ok(inward>.12,kind+' nose did not deform')
  const first=part.geometry,marks=taxi.getObjectByName('Collision marks')
  assert.ok(marks)
  const {width,data}=marks.material.map.image
  const ink=(a,b)=>{for(let k=(a*width)*4+3;k<b*width*4;k+=4)if(data[k])return true;return false}
  assert.ok(ink(50,240),'Missing scrapes')
  assert.ok(ink(260,426),'Missing glass fractures')
  for(let i=0;i<500;i++)update()
  assert.equal(part.geometry,first)
  assert.equal(taxi.getObjectByName('Collision marks'),marks)

  // The contact list can change while damage is pinned at its maximum.
  game.damage=100
  game.dents[0].strength=.27
  update()
  assert.notEqual(part.geometry,first)
  const light=taxi.getObjectByName('Collision marks').material.map.image.data
  for(let y=260;y<426;y+=1){
    for(let k=y*width*4+3;k<(y+1)*width*4;k+=4){
      if(light[k])assert.fail('A parking scrape should leave the glass intact')
    }
  }
  game.dents.push({x:-1,z:-.14,strength:.92})
  update()
  const closed=part.geometry
  const slider=taxi.getObjectByName('Left sliding door')
  for(const amount of [.1,.6,1,.53,0]){
    door.set(amount);update()
    if(amount>0)assert.ok(slider.getObjectByName('Collision marks'))
    else assert.equal(part.geometry,closed)
  }
  door.set(1);update()
  game.damage=0
  update()
  assert.equal(taxi.getObjectByName('Collision marks'),undefined)
  door.set(0);update()
  for(const [mesh,original] of originals)assert.equal(mesh.geometry,original,kind+' failed to restore '+mesh.name)

  // Repeated corner impacts stay finite and do not move independent wheels.
  game.damage=100
  game.dents=Array.from({length:12},(_,i)=>({x:i%2?1:-1,z:i%3?1:-1,strength:.98}))
  update()
  taxi.traverse(mesh=>{
    if(!mesh.isMesh)return
    if(/tyre|^(front|rear)-/.test(mesh.name))assert.equal(mesh.geometry,originals.get(mesh))
    for(const v of Object.values(mesh.geometry.attributes))assert.ok(v.array.every(Number.isFinite))
  })
  const [x,y,z]=lampPositions[kind]
  const point=lensPoint(taxi,x,y,z,new Vector3())
  assert.ok(point.z>z,kind+' glow did not follow the bent headlamp')
  const damaged=part.geometry
  let disposed=false
  damaged.addEventListener('dispose',()=>disposed=true)
  game.damage=0;game.dents=[]
  update()
  assert.ok(disposed)
  assert.deepEqual(lensPoint(taxi,x,y,z,point).toArray(),[x,y,z])
  for(const [mesh,original] of originals)assert.equal(mesh.geometry,original)
  assert.deepEqual(shared.attributes.position.array,coords)
  console.log(taxi.name+' collision deformation, glass, door, isolation and repair verified.')
}
