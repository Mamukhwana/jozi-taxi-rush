import {strict as assert} from 'node:assert'
import {FrameBudget} from '../dist/performance.js'
import {World} from '../dist/world.js'
const run=(f,fps,n)=>{for(let i=0;i<fps*n;i++)f.sample(1/fps)}
const mobile=new FrameBudget(false,true),gl=new FrameBudget(),fallback=new FrameBudget(true)
assert.ok(mobile.level<gl.level)
assert.ok(gl.settings('Auto')[0]<1200000)
assert.ok(gl.settings('Auto')[5])
run(gl,20,2)
assert.equal(gl.level,0)
run(gl,60,7)
assert.equal(gl.level,0)
run(gl,60,44)
assert.equal(gl.level,gl.tiers.length-1)
assert.equal(gl.settings('Auto')[5],false)
const stalls=new FrameBudget()
// Do not hide expensive frames behind the physics step's .133 s cap.
run(stalls,60,1)
assert.equal(stalls.sample(1.5),true)
assert.equal(stalls.level,1)
const high=gl.settings('High')
run(gl,30,14)
assert.equal(gl.level,0);assert.deepEqual(gl.settings('Auto',true),high)
assert.equal(gl.settings('Performance')[0],720000)
run(fallback,9,3);assert.equal(fallback.level,0)
run(fallback,30,35);assert.ok(fallback.level>=3)
let dispose=0
const world={budget:mobile,profile:'Auto',cpu:false,photo:null,
 renderer:{capabilities:{maxTextureSize:4096},setSize(w,h){this.size=w*h}},
 camera:{updateProjectionMatrix(){}},
 sun:{shadow:{mapSize:{x:2048,set(x){this.x=x}},map:{dispose(){dispose++}}}}}
globalThis.innerWidth=1536;globalThis.innerHeight=960;globalThis.devicePixelRatio=2
const resize=()=>World.prototype.resize.call(world)
resize()
assert.equal(dispose,1);assert.ok(world.renderer.size<=720000&&world.renderer.size>700000)
assert.equal(world.fast,true);assert.equal(world.carLimit,34)
world.photo={};resize()
assert.equal(world.fast,false);assert.equal(world.carLimit,65)
assert.ok(world.renderer.size>5e6)
world.photo=null;resize()
assert.equal(world.fast,true);assert.equal(world.sun.shadow.mapSize.x,1024)
console.log('Graphics budgets passed desktop, compact, software, recovery, frame drops, shadow disposal and high-resolution photo checks.')
