// Visual-only weather; supply elapsed simulation seconds, never wall time.
export const weatherPresets=Object.freeze({
  clear:Object.freeze({rain:0,wetness:0,fog:0,cloud:0,flood:0}),
  rain:Object.freeze({rain:.65,wetness:.82,fog:.35,cloud:.68,flood:0}),
  storm:Object.freeze({rain:1,wetness:1,fog:.62,cloud:.92,flood:0}),
  flood:Object.freeze({rain:.26,wetness:1,fog:.23,cloud:.55,flood:1})
})
// Illustrative curb pooling; not an elevation claim or a collider.
export const breeFlood=Object.freeze({x:78,z:-7.25,length:20,width:1.4,maxDepth:.07})
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
const ramp=(target,current,elapsed,rate)=>target+(current-target)*Math.exp(-rate*elapsed)
export function createWeather({seed=1,mode='clear',reducedEffects=false}={}){
  const preset=name=>{
    if(!Object.hasOwn(weatherPresets,name))throw new RangeError('Unknown weather: '+name)
    return weatherPresets[name]
  }
  let target=preset(mode),state={...target},began=0,last=0,event=0
  const random=slot=>{
    const n=Math.imul((seed>>>0)^slot,1597334677)
    return ((n^(n>>>16))>>>0)/4294967296
  }
  // One gradual pulse at most per 30 s slot. No catch-up loops.
  const storm=elapsed=>{
    const slot=Math.floor((elapsed-began)/30)
    const glowAt=began+slot*30+9+8*random(slot)
    return {glowAt,thunderAt:glowAt+1.1+2.1*random(~slot)}
  }
  const advance=elapsed=>{
    if(!Number.isFinite(elapsed)||elapsed<last)throw new RangeError('Weather time must be finite and monotonic')
    const previous=last,dt=elapsed-last
    last=elapsed
    for(const k of Object.keys(state)){
      const rate=k==='wetness'?(target.wetness<state.wetness?.036:.17):
        k==='flood'?(target.flood<state.flood?.045:.13):.55
      state[k]=ramp(target[k],state[k],dt,rate)
    }
    if(mode==='storm'){
      const {thunderAt}=storm(elapsed)
      if(previous<thunderAt&&elapsed>=thunderAt&&elapsed-thunderAt<.5)event++
    }
  }
  const frame=()=>{
    const t=mode==='storm'?last-storm(last).glowAt:Infinity
    const light=!reducedEffects&&t>=0&&t<1.65?
      .16*smooth(t/.60)*smooth((1.65-t)/1.05):0
    return {...state,mode,light,thunderId:event,rainMotion:reducedEffects?0:state.rain,
      floodDepth:state.flood*breeFlood.maxDepth}
  }
  return Object.freeze({
    update(elapsed){advance(elapsed);return frame()},
    setMode(name,elapsed=last){
      const next=preset(name)
      advance(elapsed)
      if(name===mode)return frame()
      mode=name;target=next;began=elapsed
      return frame()
    }
  })
}
