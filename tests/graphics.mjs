import {strict as assert} from 'node:assert'
import {readFile} from 'node:fs/promises'
import {World,preloadWorld} from '../dist/world.js'
import {sunPosition} from '../dist/light.js'
assert.equal(typeof World,'function')
assert.equal(typeof preloadWorld,'function')
assert.ok(sunPosition.y>0)
const names=['kloofendal','highveld','streetlight','facade-office','facade-retail','asphalt-lanes','asphalt-junction','asphalt-normal','asphalt-pavers','plant-bark','plant-celtis','plant-jacaranda','street-radiance','studio-radiance','quest','quantum','quantum-side','quantum-fleet','siyaya','rank-concrete','metro-brick',...['hatch','compact','sedan','suv','classic','bakkie'].map(type=>'openfleet-'+type)]
for(const name of names){
  const content=await readFile(new URL('../dist/'+name+'.webp',import.meta.url))
  assert.equal(content.toString('ascii',0,4),'RIFF',name)
  assert.equal(content.toString('ascii',8,12),'WEBP',name)
  assert.equal(content.readUInt32LE(4)+8,content.length,name)
}
console.log('Rendering modules and '+names.length+' local texture files verified.')
import {footprints,places} from '../dist/city3d-data.js'
import {Shift} from '../dist/sim.js'
import {readFileSync} from 'node:fs'
const resource=name=>readFileSync(new URL('../dist/'+name,import.meta.url))
assert.ok(footprints.length>=120 && places.length>=35)
assert.ok(footprints.every(([,label,w,e,n,s,h])=>e>w&&s>n&&(h===null||h>0)))
assert.equal(resource('openfleet.bin').toString('ascii',0,4),'JZF1')
const model=resource('siyaya.glb')
assert.equal(model.toString('ascii',0,4),'glTF')
assert.equal(model.readUInt32LE(4),2)
assert.equal(model.readUInt32LE(8),model.length)
const traffic=new Shift().cars.all
for(let kind of ['taxi','siyaya','sedan','bakkie','hatch','suv'])assert.ok(traffic.some(c=>c.kind===kind))
console.log('Minibus GLB, traffic archive, '+footprints.length+' building envelopes and '+places.length+' locations verified.')
for(const model of ['quest','polo','citi','hilux'])assert.ok(traffic.filter(c=>c.model===model).length>15,model)
const alt=new Shift(4732,true)
assert.equal(alt.nav.street,'Miriam Makeba St')
assert.ok(alt.nav.len>1100&&alt.nav.len<1250)
assert.ok(alt.cars.all.every(c=>Math.hypot(c.x-alt.p.x,c.z-alt.p.z)>=9))
for(const row of alt.cars.lines)assert.ok(row.intersections.every(Boolean))
console.log('Four local traffic types and Newtown start verified.')
