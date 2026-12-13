import assert from "node:assert/strict"
import {readFile} from "node:fs/promises"
import {TaxiStereo, tracks} from '../dist/music.js'
const db=new Map()
globalThis.localStorage={setItem:(k,v)=>db.set(k,v),getItem:k=>db.get(k)}
let decodes=0, fetches=0,bad=0
globalThis.fetch=async u=>{
  fetches++
  const bytes=await readFile(u)
  return {ok:!bad,arrayBuffer:async()=>bytes}
}
let starts=[],stops=[]
function param(){return {value:0,setTargetAtTime(v){this.value=v}}}
function node(){
 return {connect(){},disconnect(){},gain:param(),frequency:param(),Q:param(),pan:param(),start(t,offset){starts.push({t,offset})},stop(t){stops.push(t)}}
}
const mock={master:node(),c:{currentTime:0,createGain:node,createBiquadFilter:node,createStereoPanner:node,createBufferSource:node,decodeAudioData(b,fn){assert(b.length>1000000);decodes++;fn({duration:128*60/tracks[1-b[0]%2].bpm+.39})}}}
const turn=()=>new Promise(res=>setImmediate(res))
const play=async s=>{await s.ready; await turn();assert(s.player)}
const s=new TaxiStereo(mock)
assert(!s.player)
s.active(true);await play(s);assert(s.pulse()>.95);assert.equal(fetches,1)
mock.c.currentTime=5.012;s.update({x:0,z:0,yaw:0},[{kind:'taxi',x:3,z:0}])
assert(s.external.gain.value>.2&&s.pan.pan.value>.94)
mock.c.currentTime=5.112;s.update({x:0,z:0,yaw:0},[],true);assert.equal(s.external.gain.value,0)
s.active(false);assert(!s.player);assert.equal(stops.length,2)
s.active(true);await play(s);assert.equal(fetches,1);assert.equal(decodes,1);assert(Math.abs(starts[2].offset-5.10)<.001)
s.toggle();assert(!s.player);assert(!s.enabled)
s.configure({enabled:true,volume:.99,bass:.86});await play(s);assert(s.woofer.gain.value>5)
s.next();await play(s);assert.equal(s.track,1);assert.equal(fetches,2);assert.equal(s.position,0)
mock.muted=true;assert.equal(s.pulse(),0);mock.muted=false
s.configure({volume:0});assert(!s.player)
s.configure({volume:.51,track:0,bass:1.2}).configure({track:1}); await play(s)
assert.equal(s.track,1);assert.equal(s.bass,1)
const dupe=new TaxiStereo(mock);assert.equal(dupe.volume,.51);assert.equal(dupe.track,1)
bad=1; s.next();await s.ready.catch(()=>{});await turn();assert(s.error);assert(!s.player)
bad=0;s.active(true);await play(s);assert(!s.error)
s.active(false)
console.log('Stereo smoke tests passed. Checks include gapless looping, mute, stop, resume, fast switching, bass, persistent preferences, network recovery and passing vehicles.')
