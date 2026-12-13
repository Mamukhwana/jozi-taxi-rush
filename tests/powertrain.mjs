import assert from 'node:assert/strict'
import {TaxiAudio} from '../dist/audio.js'
import {TaxiStereo} from '../dist/music.js'
import {Voices} from '../dist/voices.js'
import {combustion,estimatedRPM} from '../dist/motor.js'

let starts=0,decodes=0,writes=0
const param=()=>({
  value:0,
  setTargetAtTime(value,t,tau){writes++;assert(Number.isFinite(value)&&tau>0);this.value=value},
  setValueAtTime(v){this.value=v},
  linearRampToValueAtTime(v){this.value=v},
  exponentialRampToValueAtTime(v){this.value=v}
})
const node=()=>({
  gain:param(),frequency:param(),pan:param(),Q:param(),playbackRate:param(),attack:param(),release:param(),
  threshold:param(),ratio:param(),knee:param(),delayTime:param(),connect(){},disconnect(){},setPeriodicWave(){},
  start(){starts++},stop(){}
})
class MockContext {
  currentTime=0;sampleRate=48000;state='running'
  createGain=node;createStereoPanner=node;createBufferSource=node;createBiquadFilter=node
  createPeriodicWave=node;createOscillator=node;createDelay=node;createDynamicsCompressor=node
  createBuffer(channels,length,sampleRate){
    const data=new Float32Array(length)
    return {getChannelData:()=>data,sampleRate,length,duration:length/sampleRate}
  }
  decodeAudioData(bytes,done){decodes++;done({duration:72})}
}
const [pressure,inlet,mechanism]=combustion(new MockContext())
for(const buffer of [pressure,inlet,mechanism]){
  const samples=buffer.getChannelData(0)
  assert(samples.every(v=>Number.isFinite(v)&&Math.abs(v)<=1))
  assert(Math.abs(samples.reduce((a,b)=>a+b,0)/samples.length)<1e-5)
  assert(samples.some(v=>Math.abs(v)>.9))
}
// The dominant firing order at 1800 rpm is 60 Hz, with a strong
// second harmonic for smaller speakers.
function magnitude(buffer,hz){
  let x=0,y=0,i=0
  for(const sample of buffer.getChannelData(0)){
    const phase=2*Math.PI*hz*i++/buffer.sampleRate
    x+=sample*Math.cos(phase);y+=sample*Math.sin(phase)
  }
  return Math.hypot(x,y)/i
}
assert(magnitude(pressure,60)>.2&&magnitude(pressure,120)>.1)
assert(magnitude(pressure,60)>6*magnitude(pressure,30))
globalThis.AudioContext=MockContext
const a=new TaxiAudio()
a.unlock()
assert(a.c)
a.active(true)
a.nextPass=a.nextHorn=1e6
const engine=a.motor
const step=(speed=0,pedal=0,kind='taxi',inside=false,distance=0,talking=false)=>{
  a.c.currentTime+=1/60
  a.update(1/60,speed,pedal,false,0,.4,kind,inside,distance,talking)
  assert(engine.rates.every(p=>p.value===engine.rates[0].value&&Math.abs(p.value*1800-engine.rpm)<6))
  assert(engine.rpm>=680&&engine.rpm<=5520)
}
for(let i=0;i<60;i++)step()
assert(engine.rpm>730&&engine.rpm<830)
const before=writes
for(let i=0;i<120;i++)step()
assert(writes-before<=360) // at idle only the three synced sample rates change
assert.equal(estimatedRPM('taxi',0,0),776)
assert(estimatedRPM('impendulo',20,1)>estimatedRPM('quantumgl',20,1))
const idle=engine.exhaust.gain.value
const gears=new Set([engine.gear])
let lift=0
for(let i=1;i<=600;i++){
  step(i/600*140/3.6,1)
  gears.add(engine.gear)
  lift=Math.max(lift,engine.lift)
}
assert.equal(gears.size,5)
assert(engine.exhaust.gain.value>idle*1.9)
assert(lift>0&&engine.boost>.65)
const full=engine.rpm,volume=engine.level.gain.value,cutoff=engine.cabin.frequency.value
for(let i=0;i<8;i++)step(37,0)
assert(engine.lift>.3&&engine.rpm<full)
step(36,0,'taxi',true)
assert(engine.cabin.frequency.value<cutoff&&engine.level.gain.value<volume)
step(0,0,'taxi',false,28)
assert(engine.level.gain.value<.1)
step(0,0,'taxi',false,0,true)
assert(engine.level.gain.value<.6)
for(let i=0;i<60;i++)step(140/3.6,1,'siyaya')
assert(engine.rpm>full+500)
assert.equal(engine.boost,0)
for(const kind of ['taxi','commuter','hiacegl','quantumgl','quantumvx','siyaya','inyathi','impendulo']){
  for(let i=0;i<14;i++)step(-5,0,kind)
  assert.equal(engine.gear,0)
  assert(engine.rpm>2100)
}
a.pass(a.c.currentTime,38.5,false);a.pass(a.c.currentTime,24,true)
a.horn(true);a.horn(false)
a.mute(true);assert.equal(a.master.gain.value,0);assert.equal(engine.rpm,undefined)
a.mute(false);step(5,1)
a.active(false);assert.equal(a.city.gain.value,0)
console.log('Engine resonances, all five gears, eight presets, turbo lift, cabin, distance, speech and mute passed.')

const files=[]
globalThis.fetch=async url=>{
  files.push(url.pathname.split('/').pop())
  return {ok:true,arrayBuffer:async()=>new ArrayBuffer(12)}
}
const deck=new TaxiStereo(a),speech=new Voices(a,deck,()=>{})
const previous=starts
const context=a.c
a.c=null
await Promise.all([deck.preload(),speech.preload()])
assert.equal(files.length,5)
assert.equal(decodes,0)
a.c=context
await Promise.all([deck.preload(),deck.preload(),speech.preload(),speech.preload()])
assert.deepEqual(files.sort(),['after-hours.mp3','bree-bounce.mp3','cabin-za.mp3','street-voices.mp3','voices.mp3'])
assert.equal(decodes,4)
assert.equal(starts,previous)
assert(speech.buffer&&speech.streetPack.buffer)
deck.active(true);await deck.ready
assert(deck.player)
deck.next();await deck.ready
assert.equal(decodes,5)
assert.equal(files.length,5)
deck.active(false)
globalThis.fetch=async()=>{throw Error('offline')}
const offline=new TaxiStereo(a)
await Promise.all([offline.preload(),new Voices(a,offline,()=>{}).preload()])
assert(!offline.player)
assert.equal(offline.ready,null)
console.log('Both music files and voice banks prepared once without playback. Offline failures recover.')
