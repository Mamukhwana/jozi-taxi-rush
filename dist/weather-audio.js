// Trigger each storm event once, through the existing city & master buses.
// A muted/paused event is consumed, never replayed by toggling sound.
export function thunderEffect(audio){
  let seen=0
  return (frame,playing)=>{
    const id=frame?.thunderId??0
    if(id<=seen)return
    seen=id
    const c=audio.c
    if(!playing||frame.mode!=='storm'||!audio.running||audio.muted||
       !c||c.state!=='running'||!audio.noise||!audio.city)return
    const t=c.currentTime,src=c.createBufferSource(),low=c.createBiquadFilter(),gain=c.createGain()
    src.buffer=audio.noise
    low.type='lowpass';low.Q.value=.62
    low.frequency.setValueAtTime(240,t)
    low.frequency.exponentialRampToValueAtTime(72,t+2.3)
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(.26,t+.16)
    gain.gain.exponentialRampToValueAtTime(.045,t+.7)
    gain.gain.linearRampToValueAtTime(.095,t+.91)
    gain.gain.exponentialRampToValueAtTime(.0001,t+2.55)
    src.connect(low);low.connect(gain);gain.connect(audio.city)
    src.onended=()=>{src.disconnect();low.disconnect();gain.disconnect()}
    src.start(t,(id%5)*.19,2.56)
  }
}
