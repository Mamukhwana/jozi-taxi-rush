import assert from 'node:assert/strict'
import {createWeather,breeFlood} from '../dist/weather.js'
const a=createWeather({seed:42,mode:'storm'})
const b=createWeather({seed:42,mode:'storm'})
const reduced=createWeather({seed:42,mode:'storm',reducedEffects:true})
let lastLight=0,lights=0,glows=0,lastThunder=0
const thunder=[]
for(let step=0;step<=2400;step++){
  const t=step/20, x=a.update(t), y=b.update(t), z=reduced.update(t)
  assert.deepEqual(x,y)
  assert.equal(z.light,0)
  assert.equal(z.rainMotion,0)
  assert.equal(z.thunderId,x.thunderId)
  assert.ok(x.light>=0&&x.light<=.16)
  assert.ok(Math.abs(x.light-lastLight)<.023)
  if(x.light>0){lights++;if(lastLight===0)glows++}
  if(x.thunderId!==lastThunder){thunder.push(t);lastThunder=x.thunderId}
  lastLight=x.light
}
assert.ok(lights>0&&glows>=3)
assert.ok(thunder.every((t,i)=>i===0||t-thunder[i-1]>=14))
assert.equal(createWeather({mode:'storm'}).update(3600).thunderId,0)
const moving=createWeather()
assert.equal(moving.setMode('rain',5).rain,0)
assert.ok(moving.update(8).rain>.4)
assert.ok(moving.update(8).wetness>0)
assert.equal(moving.setMode('flood',9).floodDepth,0)
assert.ok(moving.update(60).floodDepth>.06)
assert.ok(moving.update(61).floodDepth<=breeFlood.maxDepth)
const drying=moving.setMode('clear',75)
assert.ok(moving.update(100).floodDepth<drying.floodDepth)
assert.throws(()=>moving.update(90),RangeError)
assert.throws(()=>moving.setMode('unknown'),RangeError)
console.log('Weather presets, gradual transitions, deterministic storm, reduced motion and flood checks passed')
