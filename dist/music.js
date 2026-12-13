import {stations} from './radio.js'
// Original 32-bar stereo masters. Both tracks, including percussion, keys,
// bass and melodic voices, were composed and synthesised for Jozi Taxi Rush.
export const tracks = [
  { title: 'Bree Bounce', bpm: 112, file: 'bree-bounce.mp3' },
  { title: 'After Hours', bpm: 116, file: 'after-hours.mp3' }
]

const clamp = v => Math.min(1, Math.max(0, v))
const preference = 'jozi-stereo-v1'
async function localSong(track){
  const r = await fetch(new URL(track.file, import.meta.url), {
    signal: globalThis.AbortSignal?.timeout?.(12000)
  })
  if (!r.ok) throw new Error('Music file unavailable')
  return r.arrayBuffer()
}
const smooth = (param, v, now, tau=.045) => param.setTargetAtTime(v, now, tau)

export class TaxiStereo {
  constructor(audio) {
    this.audio = audio
    this.track = 0
    this.station = null
    this.lastStation = null
    this.radioState = 'idle'
    this.ducking = 1
    this.enabled = true
    this.volume = .72
    this.bass = .67
    this.running = false
    this.position = 0
    this.lastUpdate = -1
    this.generation = 0
    this.ready = null
    try { this.configure(JSON.parse(localStorage.getItem(preference) || '{}'), false) } catch {}
  }

  configure(patch={}, persist=true) {
    const previous = this.track, tuned = this.station
    if (Number.isInteger(patch.lastStation) && stations[patch.lastStation]) this.lastStation = patch.lastStation
    // Remember the preset, but never reconnect to live audio on a new visit.
    if (persist && Number.isInteger(patch.station) && stations[patch.station]) {
      this.station = this.lastStation = patch.station
    } else if (Number.isInteger(patch.track) && tracks[patch.track]) {
      this.track = patch.track
      this.station = null
    }
    if (typeof patch.enabled === 'boolean') this.enabled = patch.enabled
    for (const key of ['volume','bass']) {
      if (Number.isFinite(patch[key])) this[key] = clamp(patch[key])
    }
    if (persist) {
      const {enabled, volume, bass, track, lastStation} = this
      try { localStorage.setItem(preference, JSON.stringify({enabled, volume, bass, track, lastStation})) } catch {}
    }
    if (previous !== this.track || tuned !== this.station) {
      this.stop()
      this.error = null
    }
    if (patch.enabled === true) this.error = null
    if (previous !== this.track) {
      this.position = 0
      this.ready = null
    }
    this.sync()
    return this
  }

  get trackInfo() { return tracks[this.track] }
  get title() { return stations[this.station]?.title || this.trackInfo.title }
  get playing() { return !!this.player || this.radioState === 'playing' }
  next() {
    return this.station === null
      ? this.configure({track: (this.track + 1) % tracks.length, enabled:true})
      : this.configure({station: (this.station + 1) % stations.length, enabled:true})
  }
  stepVolume(amount) {
    this.configure({volume: Math.round(100*(this.volume + amount))/100})
    return this.volume
  }
  duck(factor) {
    this.ducking = clamp(factor)
    if (this.running && this.enabled && this.c) this.mix()
  }
  syncMute() {
    if (!this.stream) return
    this.stream.muted = !!this.audio.muted
    if (!this.mediaNode) this.stream.volume = this.volume * this.ducking * .8
  }
  mix() {
    // Reduce level at high bass settings to keep horns and voices clear.
    const boost = -6 + 13 * this.bass
    smooth(this.woofer.gain, boost, this.c.currentTime)
    smooth(this.level.gain, this.volume * this.ducking * .91 / (1 + .035*Math.max(0,boost)), this.c.currentTime)
    this.syncMute()
  }

  releaseRadio() {
    clearTimeout(this.timeout)
    const el = this.stream
    this.stream = null
    this.radioState = 'idle'
    if (!el) return
    this.mediaNode?.disconnect()
    this.mediaNode = null
    el.onplaying = el.onerror = el.onended = el.onwaiting = null
    el.pause()
    el.removeAttribute('src')
    el.load()
  }

  tune(direct=false) {
    if (typeof Audio === 'undefined') {
      this.error = new Error('Radio unavailable in this browser')
      this.radioState = 'error'
      return
    }
    const el = this.stream = new Audio()
    const fail = err => {
      if (el !== this.stream) return
      this.releaseRadio()
      this.error = err || new Error('Station unavailable')
      this.radioState = 'error'
    }
    const waiting = () => {
      if (el !== this.stream) return
      this.radioState = 'buffering'
      clearTimeout(this.timeout)
      this.timeout = setTimeout(() => fail(), 15000)
    }
    el.onplaying = () => {
      if (el !== this.stream) return
      clearTimeout(this.timeout)
      this.radioState = 'playing'
    }
    el.onwaiting = waiting
    el.onended = () => fail()
    const retry = err => {
      if (el !== this.stream) return
      // Some relays omit cross-origin headers. Retry once via plain audio.
      if (!direct && err?.name !== 'NotAllowedError') {
        this.releaseRadio()
        this.tune(true)
      } else fail(err)
    }
    el.onerror = () => retry(el.error)
    waiting()
    try {
      if (!direct && this.c.createMediaElementSource) {
        el.crossOrigin = 'anonymous'
        this.mediaNode = this.c.createMediaElementSource(el)
        this.mediaNode.connect(this.cabin)
      }
      this.syncMute()
      el.src = stations[this.station].url
      el.play()?.catch(retry)
    } catch (e) { retry(e) }
  }
  toggle() { return this.configure({enabled: !this.enabled}) }
  active(value) { this.running = !!value; this.sync() }

  init(c) {
    this.c = c
    const gain = (out, value) => {
      const n = c.createGain()
      n.gain.value = value
      n.connect(out)
      return n
    }
    const filter = (out, type, hz, q) => {
      const n = c.createBiquadFilter()
      n.type = type
      n.frequency.value = hz
      n.Q.value = q
      n.connect(out)
      return n
    }
    // The game's master mute, headroom and output limiter apply to every bus.
    this.level = gain(this.audio.master, 0)
    // Read frequency energy only when displaying the stereo. An analyser
    // can receive a parallel input without a second audible output.
    if (c.createAnalyser) {
      this.meter = c.createAnalyser()
      this.meter.fftSize = 512
      this.meter.smoothingTimeConstant = .69
      this.meter.maxDecibels = -9
      this.bands = new Uint8Array(this.meter.frequencyBinCount)
      this.level.connect(this.meter)
    }
    this.woofer = filter(this.level, 'lowshelf', 112, .7)
    this.cabin = filter(this.woofer, 'highshelf', 3300, .7)
    this.external = gain(this.level, 0)
    this.pan = c.createStereoPanner?.()
    if (this.pan) this.pan.connect(this.external)
    this.occlusion = filter(this.pan || this.external, 'lowpass', 230, .66)
  }

  decode(c, index) {
    const encoded = this.songs?.[index] || localSong(tracks[index])
    // decodeAudioData takes ownership of its input. Retain the compressed
    // files so switching stations or songs doesn't fetch them again.
    return encoded.then(bytes => new Promise((resolve, reject) =>
      c.decodeAudioData(this.songs ? bytes.slice(0) : bytes, resolve, reject)))
  }

  async preload() {
    if (this.audio.unavailable) return
    this.songs ??= tracks.map(() => null)
    const c = this.audio.c
    tracks.forEach((track,i) => {
      this.songs[i] ??= localSong(track).catch(error => {
        this.songs[i] = null
        throw error
      })
    })
    // Keep at most one full song in PCM on mobile. Neither preparing
    // local tracks nor restoring a saved station starts any playback.
    const jobs = this.songs.slice()
    if (c && this.enabled && this.station === null) {
      const pending = this.ready ??= this.decode(c, this.track)
      jobs.push(pending.catch(() => {
        if (this.ready === pending) this.ready = null
      }))
    }
    await Promise.allSettled(jobs)
  }

  sync() {
    if (!this.running || !this.enabled || this.volume === 0) {
      this.stop()
      return
    }
    if (!this.audio.c || !this.audio.master) return
    if (!this.c) this.init(this.audio.c)
    const c = this.c
    this.mix()
    if (this.station !== null) {
      if (!this.stream && !this.error) this.tune()
      return
    }
    if (this.player) return
    const token = ++this.generation
    const track = tracks[this.track]
    this.ready ??= this.decode(c, this.track)
    this.ready.then(buffer => {
      if (token !== this.generation || !this.running || !this.enabled) return
      this.error = null
      this.epoch = c.currentTime + .012
      this.duration = Math.min(buffer.duration, 128 * 60 / track.bpm)
      this.position %= this.duration
      const voice = (out, offset) => {
        const n = c.createBufferSource()
        n.buffer = buffer
        n.loop = true
        n.loopStart = 0
        n.loopEnd = this.duration
        n.connect(out)
        n.onended = () => n.disconnect()
        n.start(this.epoch, offset % this.duration)
        return n
      }
      this.player = voice(this.cabin, this.position)
      this.passing = voice(this.occlusion, this.position + 32 * 60 / track.bpm)
      this.lastUpdate = -1
    }).catch(e => {
      if (token !== this.generation) return
      this.error = e
      this.ready = null
      this.stop()
    })
  }

  stop() {
    this.generation++
    this.releaseRadio()
    if (!this.c) return
    const now = this.c.currentTime
    smooth(this.level.gain, 0, now, .009)
    smooth(this.external.gain, 0, now, .008)
    if (this.player) {
      this.position = (this.position + Math.max(0,now - this.epoch)) % this.duration
      this.player.stop(now+.039)
      this.passing.stop(now+.039)
      this.player = this.passing = null
    }
  }

  spectrum() {
    if (!this.meter || (this.stream && !this.mediaNode)) return null
    this.meter.getByteFrequencyData(this.bands)
    return this.bands
  }

  pulse() {
    if (!this.player || this.audio.muted) return 0
    const beat = (this.position + Math.max(0,this.c.currentTime - this.epoch)) * tracks[this.track].bpm / 60
    return Math.exp(-7 * (beat % 1)) * Math.min(1, this.volume * 1.4)
  }

  update(p, traffic, inside=false) {
    if (!this.player || !p || this.audio.muted) return
    const now = this.c.currentTime
    if (now - this.lastUpdate < .058) return
    this.lastUpdate = now
    // Bleed from the nearest Quantum is panned relative to the driver and
    // increasingly muffled at distance and behind the cab's glass.
    let distance=22, pan=0
    if (traffic) for (const car of traffic) {
      if (car.kind !== 'taxi' && car.kind !== 'quantum') continue
      const x=car.x-p.x, z=car.z-p.z, d=Math.hypot(x,z)
      if (d>=distance) continue
      distance=d
      pan=(Math.cos(p.yaw)*x + Math.sin(p.yaw)*z) / Math.max(1,d)
    }
    const close = clamp(1 - distance / 22)
    smooth(this.cabin.gain, inside ? 1.7 : -.45, now, .13)
    smooth(this.external.gain, close*close * (inside ? .135 : .32), now, .085)
    smooth(this.occlusion.frequency, 145 + close*(inside ? 265 : 730), now, .095)
    if (this.pan) smooth(this.pan.pan, pan*.95, now, .075)
  }
}
