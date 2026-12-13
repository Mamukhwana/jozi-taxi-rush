import assert from 'node:assert/strict'
import {enabled,castLace,coatTable,foldedEdge,rankFrame} from '../dist/precision.js'
import {tooling} from '../dist/rims.js'
assert.equal(enabled,true)
const table=coatTable()
assert.equal(table,coatTable())
assert.deepEqual([table.image.width,table.image.height],[96,3])
for(let r=0;r<3;r++){
  const p=r*384,d=table.image.data
  assert.ok(d[p+1]>80&&d[p+381]===0&&d[p+380]>239)
}
for(const mobile of [false,true]){
  let count=0
  function quad(a,b,c,d){
    for(const p of [a,b,c,d])assert.ok(p.every(Number.isFinite))
    const u=b.map((v,i)=>v-a[i]),v=d.map((v,i)=>v-a[i])
    const cross=u.map((_,i)=>u[(i+1)%3]*v[(i+2)%3]-u[(i+2)%3]*v[(i+1)%3])
    assert.ok(Math.hypot(...cross)>1e-6)
    return cross
  }
  castLace(mobile,(...args)=>{quad(...args);count++})
  assert.equal(count,36*(mobile?12:35))
  let beams=0
  rankFrame({quad(...args){
    const normal=quad(...args)
    if(beams%4===0)assert.ok(normal[2]>0)
    beams++
  },box(){}},0,0,mobile)
  assert.equal(beams,mobile?40:80)
  let folds=0
  foldedEdge({q(...args){quad(...args);folds++}},0,7,3,2,0xffffff,mobile)
  assert.equal(folds,mobile?6:11)
}
const wheel=tooling('mesh',.347,true)
assert.equal(wheel,tooling('mesh',.347,true))
for(const a of Object.values(wheel.attributes))assert.ok(a.array.every(Number.isFinite))
assert.ok(Math.abs(wheel.boundingBox.max.y-.347)<1e-6)
assert.ok(wheel.index.count/3<=6880)
console.log('Wasm, GGX, two mesh budgets, folded fascia, supports and shared chrome wheel passed',wheel.index.count/3)
