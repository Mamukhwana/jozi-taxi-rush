// Jozi Taxi Rush • locally synthesised powertrain, streets and effects.
import {combustion,Motor,smoothAudio} from './motor.js'
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const range = (a, b) => a + Math.random() * (b - a)
const target = (param, value, t, tau = 0.055) => param.setTargetAtTime(value, t, tau)

export class TaxiAudio {
  constructor() {
    this.running = false
    this.muted = false
    this.nextHorn = range(2.8, 6)
    this.nextPass = 1.1
    this.lastHit = -1
  }
  unlock() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!Audio || this.unavailable) return
    try {
      if (!this.c) {
        this.c = new Audio()
        this.init()
      }
      if (this.c.state !== 'running') return this.c.resume()?.catch(() => {})
    } catch {
      this.unavailable = true
      this.c?.close?.()?.catch(() => {})
      this.c = null
    }
  }
  volume(out, value) {
    const g = this.c.createGain()
    g.gain.value = value
    g.connect(out)
    return g
  }
  pan(out, p) {
    if (!this.c.createStereoPanner) return out
    const node = this.c.createStereoPanner()
    node.pan.value = p
    node.connect(out)
    return node
  }
  filter(out, type, hz, q = .7) {
    const f = this.c.createBiquadFilter()
    f.type = type
    f.frequency.value = hz
    f.Q.value = q
    f.connect(out)
    return f
  }
  loop(buffer, out, level, start = 0) {
    const src = this.c.createBufferSource(), g = this.volume(out, level)
    src.buffer = buffer
    src.loop = true
    src.connect(g)
    src.start(this.epoch, start)
    return { rate: src.playbackRate, gain: g.gain }
  }
  init() {
    const c = this.c
    const limiter = c.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.knee.value = 9
    limiter.ratio.value = 6
    limiter.attack.value = .004
    limiter.release.value = .2
    limiter.connect(c.destination)
    this.master = this.volume(this.filter(limiter, 'highpass', 36), this.muted ? 0 : .88)
    this.city = this.volume(this.master, 0)
    const echo = c.createDelay(.3)
    echo.delayTime.value = .116
    echo.connect(this.filter(this.volume(this.city, .16), 'lowpass', 1500))
    this.hornBus = this.volume(this.city, 1)
    this.hornBus.connect(echo)
    this.reeds = c.createPeriodicWave(new Float32Array(10),
      new Float32Array([0, .75, .91, .48, .39, .14, .22, .06, .07, .02]))
    const buffers = combustion(c)
    this.noise = c.createBuffer(1, 4 * c.sampleRate, c.sampleRate)
    const samples = this.noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = range(-1, 1)
    this.epoch = c.currentTime + .03
    this.passingMotor = buffers[0]
    this.motor = new Motor(this,buffers,echo)
    this.tarmac = this.loop(this.noise, this.filter(this.city, 'bandpass', 380, .48), 0, .2)
    this.rush = this.loop(this.noise, this.filter(this.city, 'lowpass', 900), 0, 3.3)
    this.rubber = this.filter(this.city, 'bandpass', 1320, 6)
    this.skid = this.loop(this.noise, this.rubber, 0, .82)
    this.background = [-.66, .66].map(p => this.loop(this.noise,
      this.filter(this.pan(this.city, p), 'bandpass', 480, .54), .055, p + 1.76))
    this.active(this.running)
  }
  mute(value) {
    this.muted = Boolean(value)
    if (this.motor && this.muted) {
      this.motor.rpm = undefined
      this.motor.last = -1
    }
    if (this.c) target(this.master.gain, this.muted ? 0 : .88, this.c.currentTime, .012)
  }
  active(value) {
    this.running = Boolean(value)
    if (!this.c) return
    if (!this.running) { this.horn(false);this.siren(null);this.motor.last=-1 }
    target(this.city.gain, this.running ? 1 : 0, this.c.currentTime, .023)
  }
  update(dt, speed = 0, throttle = 0, braking = false, steer = 0, traffic = .5,
         kind = this.siyaya ? 'siyaya' : 'taxi', inside = false, distance = 0, talking = false) {
    if (!this.c || !this.running || this.muted) return
    const t = this.c.currentTime, v = Math.abs(speed), pace = clamp(v / 39)
    this.motor.update(t,speed,throttle,braking,kind,inside,distance,talking)
    smoothAudio(this.tarmac.gain, (.198 - .072 * inside) * Math.sqrt(pace), t)
    smoothAudio(this.tarmac.rate, .57 + .79 * pace, t)
    smoothAudio(this.rush.gain, (.17 - .08 * inside) * pace * pace, t)
    const friction = clamp((Math.abs(steer) * v - 9) / 10 + (braking && speed > 6 ? .78 : 0))
    if (friction>0) smoothAudio(this.rubber.frequency, 1060 + 330 * friction + 70 * Math.sin(16 * t), t)
    smoothAudio(this.skid.gain, .51 * friction, t, .032)
    const density = clamp(traffic)
    for (const bed of this.background) smoothAudio(bed.gain, .046 + density * .055, t, .47)
    this.nextPass -= dt * (.34 + density + pace)
    if (this.nextPass <= 0) {
      this.pass(t, v, inside)
      this.nextPass = range(2.2, 4.9)
    }
    this.nextHorn -= dt * (.35 + .98 * density)
    if (this.nextHorn <= 0 && !this.held) {
      const p = range(-.86,.86), scale = range(.78,1.16), amp = range(.025,.065)
      this.blast(t, scale, amp, p, range(.1,.32))
      if (Math.random() < .37) this.blast(t + .39, scale, amp, p, .17)
      this.nextHorn = range(5, 12)
    }
  }
  pass(t, speed=0, inside=false) {
    const side = Math.random() < .5 ? 1 : -1
    const p = this.pan(this.city, .1 * side)
    p.pan?.linearRampToValueAtTime(.92 * side, t + 1.6)
    const sweep = this.filter(p, 'bandpass', 490, .7)
    sweep.frequency.setValueAtTime(490, t)
    sweep.frequency.linearRampToValueAtTime(930, t + .52)
    sweep.frequency.exponentialRampToValueAtTime(255, t + 1.6)
    this.burst(t, .56, 1.65, inside ? .12 : .24, sweep)
    // An oncoming car moves past the listener. Reuse the short exhaust
    // loop with a Doppler bend through the point of closest approach.
    const car=this.c.createBufferSource(), ratio=(speed+range(8,16))/343
    const pitch=range(1.09,1.52)
    car.buffer=this.passingMotor
    car.loop=true
    car.playbackRate.setValueAtTime(pitch/(1-ratio),t)
    car.playbackRate.setValueAtTime(pitch/(1-ratio),t+.37)
    car.playbackRate.linearRampToValueAtTime(pitch/(1+ratio),t+.74)
    car.connect(this.envelope(t,.54,1.59,inside ? .042 : .078,p))
    car.start(t)
    car.stop(t+1.62)
  }
  blast(t, scale, amp, position, length) {
    const g = this.volume(this.pan(this.hornBus, position), 0)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(amp, t + .014)
    g.gain.setTargetAtTime(amp * .85, t + .02, .085)
    const pair = [403, 502].map(hz => {
      const o = this.c.createOscillator()
      o.setPeriodicWave(this.reeds)
      o.frequency.setValueAtTime(.91 * hz * scale, t)
      target(o.frequency, hz * scale, t, .007)
      o.connect(g)
      o.start(t)
      return o
    })
    const release = when => {
      const end = Math.max(t + .094, when)
      target(g.gain, 0, end, .023)
      for (const o of pair) o.stop(end + .14)
    }
    if (length) release(t + length)
    return release
  }
  siren(unit,listener,dt) {
    if(!this.c)return
    const t=this.c.currentTime
    if(!unit||!this.running||this.muted){
      if(this.emergency){
        const e=this.emergency
        target(e.gain.gain,0,t,.055)
        for(const o of e.tones)o.stop(t+.35)
        this.emergency=null
      }
      return
    }
    if(!this.emergency){
      const pan=this.pan(this.city,0)
      const filter=this.filter(pan,'lowpass',2550,.57)
      const gain=this.volume(filter,0)
      const tones=[1,2,3].map((n,i)=>{
        const o=this.c.createOscillator()
        o.type='sine';o.frequency.value=680*n
        o.connect(this.volume(gain,[1,.24,.075][i]));o.start(t)
        return o
      })
      this.emergency={gain,pan,filter,tones,unit:null,d:0}
    }
    const e=this.emergency,x=unit.x-listener.x,z=unit.z-listener.z
    const d=Math.max(1,Math.hypot(x,z)),relative=e.unit===unit.id?clamp((e.d-d)/Math.max(.01,dt),-27,27):0
    const offset=clamp((x*Math.cos(listener.yaw)+z*Math.sin(listener.yaw))/d,-1,1)
    e.unit=unit.id;e.d=d
    if(e.pan.pan)target(e.pan.pan,offset*.89,t,.045)
    target(e.filter.frequency,900+2100/(1+d/30),t,.08)
    target(e.gain.gain,.114/(1+(d/22)**1.57),t,.052)
    const sweep=t%9<6?.5-.5*Math.cos(2.45*t):.5-.5*Math.cos(12.8*t)
    const fundamental=(590+586*sweep)*(1+relative/343)
    for(let i=0;i<3;i++)target(e.tones[i].frequency,fundamental*(i+1),t,.023)
  }
  horn(pressed) {
    if (!this.c) return
    const t = this.c.currentTime
    if (pressed && this.running && !this.muted) {
      if (!this.held) this.held = this.blast(t, this.siyaya ? 1.13 : 1, .22, -.07)
    } else if (this.held) {
      this.held(t)
      this.held = null
    }
  }
  envelope(t, attack, duration, amp, out) {
    const g = this.volume(out, 0)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(amp, t + attack)
    g.gain.exponentialRampToValueAtTime(.0001, t + duration)
    return g
  }
  burst(t, attack, duration, amp, out) {
    const src = this.c.createBufferSource()
    src.buffer = this.noise
    src.connect(this.envelope(t, attack, duration, amp, out))
    src.start(t, range(0, 2), duration)
  }
  tone(t, hz, end, duration, amp, out, type = 'sine', attack = .005) {
    const o = this.c.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(hz, t)
    o.frequency.exponentialRampToValueAtTime(end, t + duration)
    o.connect(this.envelope(t, attack, duration, amp, out))
    o.start(t)
    o.stop(t + duration + .015)
  }
  crash(strength = 1) {
    if (!this.c || !this.running || this.muted) return
    const t = this.c.currentTime, amount = .23 + .77 * clamp(strength)
    if (t - this.lastHit < .29) return
    this.lastHit = t
    this.tone(t, 146, 36, .36, amount * .66, this.city, 'triangle')
    this.burst(t, .003, .44, amount * 1.65, this.filter(this.city, 'lowpass', 1140))
    this.burst(t + .036, .002, .26, amount * .46, this.filter(this.city, 'bandpass', 2390))
  }
  slide(closing) {
    if (!this.c || this.muted || !this.running) return
    const t = this.c.currentTime, left = this.pan(this.city, -.55)
    this.tone(t, closing?95:230, closing?165:95, .15, .19, left, 'triangle')
    this.burst(t + .05, .24, .78, .52, this.filter(left, 'bandpass', 720, 1.5))
    this.burst(t + (closing?.89:.73), .003, .18, .94, this.filter(left, 'lowpass', 1260))
    this.tone(t + (closing?.89:.73), 124, 48, .21, .37, left)
  }
  stop(pickup) {
    if (!this.c || this.muted || !this.running) return
    const t=this.c.currentTime
    const notes = pickup ? [523, 784] : [659, 988, 1318]
    notes.forEach((hz, i) => this.tone(t + .1 * i, hz, hz, .46, .14, this.city))
  }
  click() {
    if (this.c && !this.muted) this.tone(this.c.currentTime, 795, 555, .1, .12, this.master, 'triangle')
  }
  finish() {
    if (!this.c || this.muted) return
    const t = this.c.currentTime
    ;[392, 523, 659, 784, 1046].forEach((f, i) => {
      this.tone(t + i * .118, f, f, .79, .16, this.master, 'triangle')
      this.tone(t + i * .118, f / 2, f / 2, .54, .085, this.master)
    })
  }
}
