import assert from 'node:assert/strict'
import {TaxiStereo,tracks} from '../dist/music.js'
import {stations,soundPanel} from '../dist/radio.js'

let connections=0, prefs, frame
globalThis.localStorage={getItem:()=>prefs,setItem:(_,v)=>{prefs=v}}
globalThis.requestAnimationFrame=fn=>{frame=fn}
globalThis.Audio=class {
  play(){connections++;return Promise.resolve()}
  pause(){this.paused=true}
  removeAttribute(name){delete this[name]}
  load(){this.released=!this.src}
}
globalThis.fetch=async url=>{
  assert.equal(url.protocol,'file:')
  return {ok:true,arrayBuffer:async()=>new ArrayBuffer(12)}
}
function node(){
  const target=()=>({setTargetAtTime(v){this.value=v}})
  return {gain:target(),frequency:target(),Q:target(),connect(){},disconnect(){this.disconnected=true},start(){},stop(){}}
}
const audio={unlock(){},muted:false,master:node(),c:{
  currentTime:1,createMediaElementSource:node,createGain:node,createBiquadFilter:node,
  decodeAudioData:(b,done)=>done({duration:70}),createBufferSource:node
}}
assert.equal(new Set(stations.map(s=>s.url)).size,6)
assert(stations.every(s=>s.url.startsWith('https://')))
const stereo=new TaxiStereo(audio)
stereo.configure({station:0})
assert.equal(connections,0)
stereo.active(true)
const first=stereo.stream
assert.equal(first.crossOrigin,'anonymous')
assert.equal(first.src,stations[0].url)
assert.equal(stereo.radioState,'buffering')
first.onplaying()
assert(stereo.playing)
first.onwaiting()
assert(!stereo.playing)
first.onplaying()
const original=stereo.level.gain.value
stereo.duck(.25)
assert.equal(stereo.level.gain.value,original/4)
stereo.duck(1)
audio.muted=true;stereo.syncMute();assert(first.muted)
audio.muted=false;stereo.syncMute();assert(!first.muted)
assert.equal(stereo.stepVolume(-.1),.62)
assert.equal(connections,1)
const stale=first.onplaying,source=stereo.mediaNode
stereo.next()
stale()
assert(first.released && first.paused && source.disconnected && !stereo.playing)
assert.equal(stereo.title,stations[1].title)
const loaded=new TaxiStereo(audio)
assert.equal(loaded.lastStation,1)
assert.equal(loaded.volume,.62)
assert.equal(loaded.station,null)
assert.equal(connections,2)
stereo.stream.onerror()
assert(!stereo.mediaNode)
stereo.stream.onplaying()
stereo.duck(.25)
assert.equal(stereo.stream.volume,.62*.25*.8)
stereo.duck(1)
stereo.stream.onerror()
assert(!stereo.stream && stereo.error)
stereo.configure({enabled:true})
assert(stereo.stream && !stereo.error)
stereo.active(false)
assert(!stereo.stream)
stereo.active(true)
stereo.stream.onended()
assert(!stereo.stream && stereo.error)
stereo.configure({station:stations.length-1,enabled:true})
stereo.next()
assert.equal(stereo.station,0)
stereo.stepVolume(-1);assert(!stereo.stream)
assert.equal(stereo.stepVolume(2),1)
assert(stereo.stream)

const button=()=>({style:{setProperty(){}},classList:{toggle(){}},setAttribute(k,v){this[k]=v}})
const buttons=stations.map(button)
const parts={}
const $=id=>(parts[id]??=button())
Object.assign($('dialog'),{open:true,classList:{contains:()=>true},querySelectorAll:q=>q==='[data-preset]'?buttons:[]})
$('audioStatus').isConnected=true
soundPanel({mode:'home',audio,muted:()=>audio.muted,sound:v=>{audio.muted=v;stereo.syncMute()},
  openPanel:(id,title,html)=>{assert(html.includes('Decrease volume') && html.includes('Increase volume'))},
  stereo,selected:0,taxiNames:['Quantum'],icon(){},set:(id,t)=>{$(id).textContent=t},$})
buttons[4].onclick();frame(0)
assert.match($('audioStatus').textContent,/Connecting/)
stereo.stream.onplaying();frame(1)
assert.match($('audioStatus').textContent,/Live/)
assert.equal(buttons[4]['aria-pressed'],'true')
$('volDown').onclick();assert.equal(stereo.volume,.9)
$('volUp').onclick();assert.equal(stereo.volume,1)
$('musicToggle').onclick();assert(!stereo.stream)
$('musicToggle').onclick();assert(stereo.stream)
$('skipTrack').onclick();assert.equal(stereo.station,5)
$('localMix').onclick()
await stereo.ready
assert(stereo.player && !stereo.stream)
assert.equal(stereo.title,tracks[0].title)
stereo.active(false)
console.log('Passed live radio presets, consent, buffering, volume, mute, voice ducking, pause, reconnect, relay fallback and local playlist.')
