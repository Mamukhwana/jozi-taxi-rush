import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Group, Mesh} from '../dist/three.module.js'
import {fitFactoryWheels,applyFitment,rimNames} from '../dist/fitment.js'
import {wheelFinish} from '../dist/rims.js'
import {taxiNames,baseTaxi} from '../dist/variants.js'

const atlas=await readFile(new URL('../dist/rim-studio.webp',import.meta.url))
assert.equal(atlas.toString('ascii',8,16),'WEBPVP8 ')
assert.equal(atlas.readUInt16LE(26)&16383,1254)
assert.equal(atlas.readUInt16LE(28)&16383,1254)

const factory={hiacegl:'toyota',impendulo:'nissan',quantumvx:'machined'}
const complete=new Set(),unique=new Map()
for(const type of Object.keys(taxiNames)){
  const rig=new Group()
  const classic=baseTaxi(type)==='siyaya',radius=classic?.321:.347
  for(const x of [-.8,.8])for(const z of [-1.5,1.5]){
    const w=new Mesh()
    w.name=classic?(z<0?'front':'rear')+'-'+(x<0?'left':'right'):'tyre'
    w.position.set(x,radius,z)
    rig.add(w)
  }
  fitFactoryWheels(rig,type)
  const stock=rig.children[0].geometry
  for(const rim of Object.keys(rimNames)){
    applyFitment(rig,{rim})
    for(const w of rig.children){
      const g=w.geometry
      assert.equal(w.material,wheelFinish)
      assert.equal(w.scale.x,Math.sign(w.position.x))
      assert.equal(g.name,rim==='factory'?(factory[type]||'steel'):rim)
      const key=g.name+radius
      if(!unique.has(key)){
        unique.set(key,g)
        assert(Math.abs(g.boundingBox.max.y-radius)<1e-6)
        assert(Math.abs(g.boundingBox.min.y+radius)<1e-6)
        assert(g.boundingBox.max.x-g.boundingBox.min.x>.18)
        assert(g.index.count/3<7000)
        assert.equal(g.attributes.uv.count,g.attributes.position.count)
        assert(g.attributes.uv.array.every(v=>v>=0&&v<=1))
        assert(g.attributes.uv.array.some(v=>v>.04&&v<.96))
        for(const attr of Object.values(g.attributes))assert(attr.array.every(Number.isFinite))
      }
      assert.equal(g,unique.get(key))
    }
    complete.add(type+'-'+rim)
  }
  applyFitment(rig,{rim:'factory'})
  assert.equal(rig.children[0].geometry,stock)
}
assert.equal(complete.size,32)
assert.equal(unique.size,11)
console.log('All 32 wheel designs passed. Eleven shared castings, four factory patterns, one wheel atlas.')
