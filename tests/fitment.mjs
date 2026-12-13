import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {taxiNames,baseTaxi,loadFleet,vehicle} from '../dist/fleet.js'
import {tyreContact} from '../dist/finish.js'
import {fitDoor} from '../dist/door.js'
import {Mesh,Group} from '../dist/three.module.js'
import {applyFitment,rimNames,dropNames,dropMetres} from '../dist/fitment.js'

// Supply canvas methods for building the model without a browser. This
// exercises actual geometry and GLB loading, not the rasterised artwork.
const gradient=()=>({addColorStop(){}})
globalThis.document={createElement(){
  const canvas={}
  const ctx=new Proxy({canvas,createLinearGradient:gradient,createRadialGradient:gradient,
    getImageData(){return {data:new Uint8ClampedArray(4)}},
    createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},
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
const amount={factory:0,street:.04,low:.075}
const choices=Object.keys(rimNames)
assert.deepEqual(choices,['factory','mesh','sport','dish'])
assert.deepEqual(Object.keys(dropNames),Object.keys(amount))
const seen=new Set(),fitted=new Set(),shared=new Map()
let sesChrome
for(const type of Object.keys(taxiNames)){
  const cab=vehicle(type,0xfafaf7,true),classic=baseTaxi(type)==='siyaya'
  const wheels=cab.children.filter(o=>/^(tyre|(front|rear)-(right|left))$/.test(o.name))
  assert.equal(wheels.length,4)
  const stock=wheels.map(m=>[m.geometry,m.material,m.scale.x,m.position.clone()])
  const shade=new Group(),flat=tyreContact(type)
  shade.name=cab.name;cab.add(shade,flat)
  const door=fitDoor(cab,baseTaxi(type)),floor=door.step,top=door.top
  const marker=new Mesh();marker.name='Collision marks'
  const panel=cab.getObjectByName('Passenger entrance')
  const lamps=cab.getObjectByName(classic?'brake':'tail')
  const sticker=cab.getObjectByName('Taxi stickers')
  const rest=cab.getObjectByName(classic?'face-paint':'side')
  for(const rim of choices)for(const [drop,distance] of Object.entries(amount)){
    assert.equal(dropMetres(drop),distance)
    applyFitment(cab,{rim,drop},door)
    applyFitment(cab,{rim,drop},door)
    cab.add(marker)
    assert.equal(marker.position.y,-distance||0)
    cab.remove(marker)
    assert.equal(door.step,floor-distance)
    assert.equal(door.top,top-distance)
    assert.equal(shade.position.y,0)
    assert.equal(flat.position.y,.027)
    assert.equal(cab.userData.dropMetres,distance)
    assert.deepEqual(cab.userData.fitment,{rim,drop})
    for(const m of [panel,lamps,sticker,rest])assert.equal(m.position.y,-distance||0)
    for(const move of [1,.5,0])door.set(move)
    cab.userData.brake(true);assert(lamps.visible)
    cab.userData.brake(false);assert(!lamps.visible)
    const angle=wheels[0].rotation.x
    cab.userData.drive(4,-.215,.1)
    assert(wheels[0].rotation.x<angle)
    for(let j=0;j<4;j++){
      const m=wheels[j],geo=m.geometry
      assert(m.position.equals(stock[j][3]))
      assert.equal(m.rotation.y,m.position.z<0?-.215:0)
      if(rim==='factory')assert.equal(geo,stock[j][0])
      else{
        assert.notEqual(geo,stock[j][0])
        assert.equal(m.scale.x,Math.sign(m.position.x))
        assert.equal(geo,wheels[0].geometry)
        assert(Math.abs(geo.boundingBox.min.y+m.position.y)<1e-6)
        assert(Math.abs(geo.boundingBox.max.y-m.position.y)<1e-6)
        if(type==='taxi'&&rim==='mesh'){
          sesChrome??=geo
          assert.equal(geo,sesChrome)
        }else{
          const key=baseTaxi(type)+'/'+rim
          if(!shared.has(key))shared.set(key,geo)
          assert.equal(geo,shared.get(key))
        }
        if(!seen.has(geo)){
          seen.add(geo)
          assert(geo.index.count>3000)
          for(const a of Object.values(geo.attributes))assert(a.array.every(Number.isFinite))
        }
      }
    }
    fitted.add([type,rim,drop].join('/'))
  }
  applyFitment(cab,{rim:'unknown',drop:'unknown'},door)
  assert.equal(door.step,floor)
  assert.equal(sticker.position.y,0)
  for(let j=0;j<4;j++){
    assert.equal(wheels[j].material,stock[j][1])
    assert.equal(wheels[j].geometry,stock[j][0])
    assert.equal(wheels[j].scale.x,stock[j][2])
  }
  // The optional fifth vehicle argument can precede fitting the door.
  const other=vehicle(type,0xfafaf7,true,undefined,{rim:'mesh',drop:'low'})
  fitDoor(other,baseTaxi(type))
  assert.equal(other.getObjectByName('Passenger entrance').position.y,-.075)
  assert.equal(other.userData.fitment.rim,'mesh')
}
assert.equal(shared.size,6)
assert.equal(new Set(shared.values()).size,6)
assert(sesChrome&&!Array.from(shared.values()).includes(sesChrome))
assert.equal(seen.size,7)
console.log(fitted.size+' minibus wheel and suspension setups passed.')
