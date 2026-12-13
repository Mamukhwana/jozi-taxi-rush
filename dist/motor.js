// Four-stroke, four-cylinder sound model. Each track is two seconds at
// 1800 rpm (120 ignitions). The same clock drives the manifold, exhaust
// and valvetrain so they remain in phase through take-off and shifts.
const sampleRate=24000, reference=1800, tau=Math.PI*2
const clamp=x=>Math.max(0,Math.min(x,1))
const approach=(x,y,dt,lag)=>x+(y-x)*(1-Math.exp(-dt/lag))
// Don't keep queueing near-identical automation while idling or cruising.
const lastTargets=new WeakMap()
export function smoothAudio(parameter,value,t,lag=.046){
  const old=lastTargets.get(parameter)
  if(old===value||(value!==0&&Math.abs(value-old)<Math.max(.00035,.001*value)))return
  parameter.setTargetAtTime(value,t,lag)
  lastTargets.set(parameter,value)
}

export function combustion(c){
  const buffers=Array.from({length:3},()=>c.createBuffer(1,sampleRate*2,sampleRate))
  const [pipe,intake,block]=buffers.map(x=>x.getChannelData(0))
  // Precompute one pressure impulse. The second sign change models
  // reflection at the end of the pipe, followed by a quieter return.
  const n=sampleRate*.04
  const [gas,air,tap,hiss]=Array.from({length:4},()=>new Float32Array(n))
  function wave(t){
    return t<0?0:(1-Math.exp(-2600*t))*Math.exp(-195*t)
  }
  for(let j=0;j<n;j++){
    const t=j/sampleRate,a=t*tau
    gas[j]=wave(t)-1.06*wave(t-.0052)+.37*wave(t-.0101)+
      (.42*Math.sin(83*a)+.23*Math.sin(140*a)+.07*Math.sin(345*a))*Math.exp(-116*t)
    air[j]=(.61*Math.sin(174*a)+.21*Math.sin(284*a)+.16*Math.sin(483*a))*Math.exp(-128*t)
    tap[j]=(.62*Math.sin(711*a)+.32*Math.sin(1335*a)+.19*Math.sin(2230*a))*Math.exp(-516*t)
    hiss[j]=Math.exp(-202*t)
  }
  // Slightly different runners and fuel delivery across successive
  // firings break up the pure tone without separate per-cylinder nodes.
  let state=0x4a545231
  function variation(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/2147483648-1}
  const pulses=[1.04,.875,1.09,.962],offset=[-3,2,5,-2]
  for(let beat=0;beat<120;beat++){
    const b=beat&3,pressure=pulses[b]*(1+.061*variation())
    const start=Math.round(400*beat+offset[b]+5*variation()+9*Math.sin(tau*beat/30))
    let turbulence=0
    for(let j=0;j<n;j++){
      const i=(start+j+pipe.length)%pipe.length
      const noise=variation()
      turbulence=.79*turbulence+.21*noise
      pipe[i]+=pressure*(gas[j]+.26*turbulence*hiss[j])
      intake[(i+173)%pipe.length]+=pressure*(air[j]+.94*turbulence*hiss[j])
      const click=(i+307)%pipe.length
      block[click]+=pressure*(tap[j]+.75*noise*hiss[j])
      block[(click+97)%pipe.length]+=.41*tap[j]*pressure
    }
  }
  for(const buffer of buffers){
    const samples=buffer.getChannelData(0)
    let avg=0,peak=0
    for(let i=0;i<samples.length;i++)avg+=samples[i]
    avg/=samples.length
    for(let i=0;i<samples.length;i++)peak=Math.max(peak,Math.abs(samples[i]-=avg))
    for(let i=0;i<samples.length;i++)samples[i]/=peak
  }
  return buffers
}

// Sound design presets, tuned to the game's five gears and HUD.
// Body resonances stay near fixed frequencies as the crank speeds up.
const diesel=[511,277,185,134,98],petrol=[685,365,249,183,126],tourer=[492,260,173,126,91]
const presets={
  // rpm per m/s, idle, exhaust resonance, exhaust gain, intake gain,
  // mechanical clatter, turbo level.
  taxi:      [diesel,776, 98,1.02,1,   1,   .82],
  commuter:  [petrol,812,119, .95,1.07,.27, 0],
  hiacegl:   [diesel,788,110, .97,.91, .78, .75],
  quantumgl: [tourer,743, 92,1.04,.93, .82, 1],
  quantumvx: [tourer,734, 86, .93,.85, .71, .94],
  impendulo: [petrol,806,108,1,   1.07,.36, 0],
  inyathi:   [petrol,884,133,1.03,1.14,.45, 0],
  siyaya:    [petrol,861,125,1.10,1.16,.39, 0]
}
const shifts=[6.6,12.3,18.6,25.7]
// The gauges still work on devices with unavailable or muted audio.
export function estimatedRPM(kind,speed,throttle=0){
  const [ratios,idle]=presets[kind]??presets.taxi
  const v=Math.abs(speed),load=clamp(throttle)*(speed<-.1 ? .64 : 1)
  let gear=0
  while(gear<4&&v>shifts[gear])gear++
  return Math.min(ratios===petrol?5520:4250,Math.max(idle+load*720,v*ratios[gear]+load*117))
}

export class Motor {
  constructor(sound,buffers,echo){
    this.sound=sound
    this.level=sound.volume(sound.city,0)
    this.cabin=sound.filter(this.level,'lowpass',5100)
    this.resonance=sound.filter(this.cabin,'peaking',98,1.24)
    this.resonance.gain.value=3.4
    this.muffler=sound.filter(this.resonance,'lowpass',720,.65)
    this.level.connect(sound.volume(echo,.42))
    this.inlet=sound.filter(this.cabin,'lowpass',1350,.91)
    this.exhaust=sound.loop(buffers[0],this.muffler,.15)
    this.intake=sound.loop(buffers[1],this.inlet,.06)
    this.mechanics=sound.loop(buffers[2],this.cabin,.07)
    this.rates=[this.exhaust.rate,this.intake.rate,this.mechanics.rate]
    for(const p of this.rates)p.value=776/reference
    this.spool=sound.filter(this.cabin,'bandpass',1490,5.8)
    this.turbo=sound.loop(sound.noise,this.spool,0,1.37)
    this.gate=sound.loop(sound.noise,sound.filter(this.cabin,'bandpass',950,.71),0,.29)
    this.last=-1
  }
  update(t,speed,throttle,braking,kind,inside,distance,talking){
    // Limit parameter writes on fast monitors. AudioParam smoothing on
    // the audio thread bridges slow frames and touch key transitions.
    const elapsed=t-this.last
    if(elapsed<.014&&kind===this.kind&&elapsed>=0)return
    this.last=t
    const dt=Math.min(.1,elapsed)
    const spec=presets[kind]??presets.taxi
    const ratios=spec[0],idle=spec[1],v=Math.abs(speed)
    const reverse=speed<-.1
    const demand=braking ? 0 : clamp(throttle)*(reverse ? .64 : 1)
    const fresh=kind!==this.kind||elapsed>.45
    if(fresh){
      this.kind=kind;this.gear=0;this.shiftEnd=0
      this.pedal=this.boost=this.lift=0
      this.rpm=idle
      smoothAudio(this.resonance.frequency,spec[2],t)
    }
    const old=this.gear
    while(this.gear<4&&v>shifts[this.gear])this.gear++
    while(this.gear>0&&v<shifts[this.gear-1]-1.3)this.gear--
    if(!fresh&&old!==this.gear&&t>=this.shiftEnd){
      this.up=this.gear>old
      this.shiftEnd=t+(this.up ? .21 : .15)
      // A soft drive-line thump as the clutch takes up again.
      if(this.up&&demand>.3)this.sound.tone(t+.145,116,58,.107,.052,this.cabin)
    }
    const shifting=this.shiftEnd>t
    const power=shifting?(this.up ? .04 : .38):demand
    this.pedal=approach(this.pedal,power,dt,power>this.pedal ? .071 : .031)
    const load=this.pedal
    const target=Math.max(idle+load*720,v*ratios[this.gear]+load*117)
    const idleWaver=(Math.sin(t*4.8)*23+Math.sin(t*10.13)*12)/(1+v)
    this.rpm=approach(this.rpm,Math.min(target+idleWaver,ratios===petrol?5520:4250),dt,shifting ? .084 : .056)
    const rpm=this.rpm,rev=clamp((rpm-idle)/(ratios===petrol?3910:2870))
    const overrun=(1-load)*rev
    const force=rev*load
    this.boost=approach(this.boost,spec[6]*force,dt,.23)
    this.lift=approach(this.lift,Math.max(0,this.boost-load),dt,.051)
    const gain=(talking ? .53 : 1)/(1+(distance/6)**1.55)
    smoothAudio(this.level.gain,gain*(inside ? .79 : 1),t,.065)
    smoothAudio(this.cabin.frequency,inside?1120:5200,t,.109)
    for(const p of this.rates)smoothAudio(p,rpm/reference,t,.026)
    smoothAudio(this.muffler.frequency,375+655*load+rev*300,t)
    smoothAudio(this.inlet.frequency,769+1370*load+rev*1020,t)
    smoothAudio(this.exhaust.gain,spec[3]*(.144+.118*load+.047*force+.072*overrun)*(inside ? .68 : 1),t,.036)
    smoothAudio(this.intake.gain,spec[4]*(.052+.149*load+.113*force+.059*overrun)*(inside?1.14:1),t)
    smoothAudio(this.mechanics.gain,spec[5]*(.112+.088*load+.052*rev),t)
    smoothAudio(this.spool.frequency,1090+1840*this.boost,t,.093)
    smoothAudio(this.turbo.gain,.21*this.boost,t)
    smoothAudio(this.gate.gain,.155*this.lift,t,.031)
  }
}
