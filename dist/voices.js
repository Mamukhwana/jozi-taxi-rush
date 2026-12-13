import {dialogues} from './cabin-za.js'
// Original dialogue recorded offline with Piper. See voices.txt.
// Cue fields are MP3 start in seconds, duration, pan, seat and subtitle.
// Each cue includes a little silence to allow for codec priming.
const lines={
  marshal0:[[0.032,2.6559,0.13,"Marshal","Hayi, driver! You’re off route. Turn back now."]],
  marshal1:[[2.7511,2.7225,0.13,"Marshal","Get back on your route, or I’ll report you to the association."]],
  marshal2:[[5.5368,3.0638,0.13,"Marshal","Eish, driver! Get back on route. Your passengers are waiting."]],
  front:[[8.6638,1.6816,0.16,"Middle row","Please pass my money to the front."],[10.4086,0.596,-0.24,"Front seat","For one?"],[11.0679,0.9203,0.16,"Middle row","Ja, just me."]],
  forty:[[12.0514,1.8801,0.42,"Window seat","Two to MTN. Here’s forty rand."],[13.9947,1.4761,0.16,"Middle row","Four rand change, going back!"]],
  seat:[[15.534,1.3855,-0.38,"Back row","Is this seat taken?"],[16.9827,1.2694,-0.24,"Front seat","No, come sit, my sister."]],
  twenty:[[18.3154,1.8035,-0.38,"Back row","Did my twenty get to the front?"],[20.182,1.4203,-0.13,"Aisle seat","Ja, here’s your two rand."]],
  bree:[[21.6656,1.789,0.16,"Middle row","Anyone else getting off at Bree?"],[23.5178,1.2346,0.42,"Window seat","Me too, right by the rank."]],
  fifty:[[24.8156,1.0604,-0.24,"Front seat","Who gave me the fifty?"],[25.9392,2.0426,-0.38,"Back row","Me! Two people at the back."],[28.045,1.4203,-0.24,"Front seat","Fourteen rand coming back."]],
  window:[[29.5285,1.3739,-0.13,"Aisle seat","Please open that window a bit."],[30.9656,0.7121,0.42,"Window seat","Is that better?"]],
  bag:[[31.7409,1.2346,-0.24,"Front seat","Sorry, is that your bag?"],[33.0387,1.2515,0.16,"Middle row","Oh, let me move it."]],
  traffic:[[34.3534,1.3971,0.42,"Window seat","These robots are taking forever."],[35.8137,1.2114,-0.13,"Aisle seat","Eish, and I’m late already."]],
  hold:[[37.0883,1.4436,-0.38,"Back row","Can you hold this for me?"],[38.595,0.9211,0.42,"Window seat","Sure, pass it here."]],
  change:[[39.5793,1.5877,0.16,"Middle row","Who’s still waiting for change?"],[41.2303,1.7106,-0.38,"Back row","I am, right at the back!"]],
  phone:[[43.0041,1.3623,0.42,"Window seat","My sister, your phone is ringing."],[44.4296,1.9871,0.16,"Middle row","Oh, thanks! I didn’t hear it."]],
  fare:[[46.4798,0.9559,-0.24,"Front seat","How much is it again?"],[47.499,1.2346,-0.13,"Aisle seat","Eighteen rand, my brother."]],
  space:[[48.7968,1.2349,0.16,"Middle row","Please make some space."],[50.0949,1.2114,0.42,"Window seat","Here, squeeze in this side."]],
  left:[[51.3694,1.4552,-0.24,"Front seat","Driver, short left, please!"],[52.8878,1.0021,0.16,"Middle row","Me too, driver!"]],
  stop:[[53.9531,2.0821,-0.38,"Back row","Next stop, please, driver!"]]
}
// Separate, short clips for street events. The radio bulletins include
// a two-note cue while drivers sound from different sides of the cab.
const streetCues={
  rival0:[[0.0308,1.8039,-0.55,"Rival taxi","Eish, driver! Watch my taxi!"]],
  rival1:[[1.8972,1.8852,0.46,"Rival taxi","Hayi! Give me space, my brother!"]],
  rival2:[[3.8449,1.4905,-0.43,"Rival taxi","Enough hooting! We are all waiting!"]],
  rank0:[[5.3978,1.7923,-0.54,"Rival taxi","Wait your turn, driver! There’s a queue!"]],
  rage0:[[7.2526,1.5137,0.52,"Motorist","Hey! That was my gap!"]],
  rage1:[[8.8287,1.5137,-0.53,"Motorist","Eish! Use your indicators!"]],
  rage2:[[10.4049,1.3976,0.41,"Motorist","Yoh! Slow down, driver!"]],
  strike0:[[11.8649,5.1137,0.0,"Traffic report","Jozi traffic update. A peaceful taxi strike is underway. Expect delays at the ranks."]],
  tow0:[[17.0411,2.944,0.07,"Roadside assistance","We’ve got your location. A tow truck is on the way."]]
}
export const streetLines=Object.freeze(Object.fromEntries(
  Object.entries(streetCues).map(([clip,rows])=>[clip,rows[0][4]])))
const english={name:'English',code:'en',rows:lines.window}
export const cabinLanguages=[...dialogues.slice(0,10),english]
const pickups=[null,'front','forty','seat','twenty','bree']
const conversations=['fifty','window','bag','traffic','hold','change','phone','fare','space']

export class Voices {
  constructor(audio,stereo,caption){
    this.audio=audio;this.stereo=stereo;this.caption=caption
    this.due=0;this.retry=0;this.cycle=[];this.streetPack={retry:0};this.za={retry:0};this.next=0
    this.language='mix';this.translate=true
  }

  preload(){
    if(this.audio.unavailable)return Promise.resolve()
    if(!this.audio.c)return Promise.allSettled([this.recording(this),this.recording(this.streetPack),this.recording(this.za)])
    this.prepare()
    this.prepare(this.streetPack)
    this.prepare(this.za)
    return Promise.all([this.pending,this.streetPack.pending,this.za.pending])
  }

  recording(pack){
    const url=pack===this.za?new URL('./cabin-za.mp3',import.meta.url):pack===this?new URL('./voices.mp3',import.meta.url):new URL('./street-voices.mp3',import.meta.url)
    return pack.encoded??=Promise.resolve()
      .then(()=>fetch(url,{signal:globalThis.AbortSignal?.timeout?.(12000)}))
      .then(r=>{if(!r.ok)throw Error('Voice recording unavailable');return r.arrayBuffer()})
      .catch(err=>{pack.encoded=null;throw err})
  }

  // Passenger and street packs decode independently. A network or codec
  // failure in one never silences the other, and captions still work.
  prepare(pack=this){
    const c=this.audio.c
    if(!c||pack.buffer||pack.pending||pack.retry>0)return
    pack.pending=this.recording(pack)
      .then(data=>new Promise((resolve,reject)=>c.decodeAudioData(data,resolve,reject)))
      .then(buffer=>{pack.buffer=buffer})
      .catch(()=>{pack.retry=25})
      .finally(()=>{pack.encoded=pack.pending=null})
  }

  disconnect(){
    if(this.utterance){
      this.utterance=null
      globalThis.speechSynthesis?.cancel()
    }
    const src=this.src
    if(!src)return
    this.src=null
    src.onended=null
    try{src.stop()}catch{}
    src.disconnect()
  }

  stop(){
    if(this.exchange&&!this.exchange.marshal&&!this.exchange.street)this.due=Math.min(this.due,3)
    this.disconnect()
    if(this.speaking)this.stereo.duck(1)
    if(this.exchange)this.caption('','',0)
    this.exchange=null;this.speaking=false
  }

  speak(){
    const turn=this.exchange
    const [offset,duration,pan,who,sub,englishText]=turn.lines[turn.n++]
    const {c,city}=this.audio
    const buffer=turn.za?this.za.buffer:turn.street?this.streetPack.buffer:this.buffer
    // Leave a little space for a reply. Hang the final caption longer for
    // a radio instruction without holding down the music after it ends.
    turn.left=Math.max(.98,duration+.19)
    const hold=turn.n<turn.lines.length?turn.left:Math.max(turn.left,turn.marshal?4.6:2.05)
    const label=turn.language?who+' · '+turn.language.name:turn.label||who
    const translation=englishText&&this.translate?'\n'+englishText:''
    this.caption(label,(turn.text||sub)+translation,Math.max(hold,translation?2.7:0))
    turn.until=0
    if(!c||!city||c.state==='suspended')return
    try{
      this.disconnect()
      // Prefer a matching installed voice. Never send dialogue to a network TTS service.
      if(turn.za&&!turn.fallback&&globalThis.speechSynthesis){
        const voice=speechSynthesis.getVoices().find(v=>v.localService&&v.lang.toLowerCase().split(/[-_]/)[0]===turn.language.code)
        if(voice&&!speechSynthesis.speaking&&!speechSynthesis.pending){
          const u=new SpeechSynthesisUtterance(sub)
          u.voice=voice;u.lang=voice.lang;u.pitch=who==='Sibusiso'?.82:pan<0?1.05:.96
          this.utterance=u;turn.deadline=Math.max(duration+2,5)
          u.onend=()=>{if(this.utterance===u)this.utterance=null}
          u.onerror=()=>{if(this.utterance===u){this.utterance=null;turn.failed=true}}
          this.stereo.duck(.25);this.speaking=true
          speechSynthesis.speak(u)
          return
        }
      }
      if(!buffer)return
      const src=this.src=c.createBufferSource()
      src.buffer=buffer
      if(!this.gain){
        this.gain=c.createGain()
        this.gain.connect(city)
        this.pan=c.createStereoPanner?.()
        this.pan?.connect(this.gain)
      }
      if(this.pan)this.pan.pan.value=pan
      this.gain.gain.value=turn.marshal?1.04:turn.street?1:.97
      src.connect(this.pan||this.gain)
      src.onended=()=>{src.disconnect();if(this.src===src)this.src=null}
      if(!this.speaking){this.stereo.duck(.25);this.speaking=true}
      const start=c.currentTime+.035
      src.start(start,offset,duration)
      turn.until=start+turn.left
    }catch{
      this.disconnect()
      if(this.speaking)this.stereo.duck(1)
      this.speaking=false
    }
  }

  street(clip,text){
    if(!Object.hasOwn(streetCues,clip)||this.audio.running===false)return false
    // A horn and a collision may be reported in one frame. Announce only
    // the most specific incident, keeping dispatch and the marshal clear.
    const priority=clip==='tow0'?5:clip==='strike0'?4:clip.startsWith('rival')?3:clip==='rank0'?2:1
    const current=this.exchange
    if(current?.marshal||current?.priority>=priority)return false
    this.stop()
    const rows=streetCues[clip],line=rows[0]
    if(this.audio.muted){
      this.caption(line[3],text||line[4],Math.max(2.05,line[1]+.19))
      return true
    }
    this.prepare(this.streetPack)
    this.due=Math.max(this.due,8)
    // During a cold start the first radio report can precede decoding.
    // Wait briefly for that clip, then fall back to subtitles.
    this.exchange={lines:rows,n:0,street:true,priority,text,waiting:this.streetPack.pending?1.5:0}
    if(!this.exchange.waiting)this.speak()
    return true
  }

  marshal(clip,text,road){
    if(this.audio.muted||this.audio.running===false)return
    this.stop()
    this.prepare()
    this.due=Math.max(this.due,10)
    this.exchange={lines:lines[clip]||lines.marshal0,n:0,marshal:true,text,
      label:road?'Marshal · '+road:'Marshal'}
    this.speak()
  }

  tick(game,dt){
    if(game!==this.game){
      if(this.game&&!this.exchange?.street)this.stop()
      this.game=game;this.leg=-1;this.cycle=[];this.welcome=true
    }
    if(this.audio.muted||this.audio.running===false||!game||game.done){
      this.stop();return
    }
    this.za.retry-=dt;this.prepare(this.za)
    this.retry-=dt;this.streetPack.retry-=dt
    this.prepare();this.prepare(this.streetPack)
    const hasPassengers=game.board>0&&!game.hold&&!game.walker&&!game.washing&&!game.towing
    if(!hasPassengers&&this.exchange&&!this.exchange.marshal&&!this.exchange.street&&!this.exchange.driver)this.stop()
    if(this.welcome&&!this.exchange&&!game.walker&&!game.towing&&!game.washing&&!game.hold&&!game.patrol?.active&&game.time>=.6&&this.za.buffer){
      this.welcome=false
      this.exchange={driver:true,za:true,language:dialogues[0],lines:dialogues[0].rows.slice(0,1),n:0}
      this.speak();return
    }
    if(hasPassengers&&this.leg!==game.index){
      this.leg=game.index;this.pickup=pickups[this.leg]
      this.called=false;this.due=1.6
    }
    if(hasPassengers)this.due-=dt
    if(this.exchange){
      const turn=this.exchange
      if(turn.waiting){
        turn.waiting=Math.max(0,turn.waiting-dt)
        if(turn.waiting&&this.streetPack.pending)return
        turn.waiting=0;this.speak();return
      }
      if(this.utterance&&(turn.deadline-=dt)<=0){this.disconnect();turn.failed=true}
      if(turn.failed){
        turn.failed=false;turn.fallback=true;turn.n--;this.speak();return
      }
      turn.left-=dt
      if(this.utterance)return
      // The AudioContext runs independently of slow display frames.
      if(turn.until&&this.audio.c?.state==='running'){
        if(this.audio.c.currentTime<turn.until)return
      }else if(turn.left>0)return
      if(turn.n<turn.lines.length){this.speak();return}
      this.disconnect()
      if(this.speaking)this.stereo.duck(1)
      this.speaking=false;this.exchange=null
      return
    }
    if(!hasPassengers||game.patrol?.active||game.near||this.za.pending)return
    // Only call for the next stop when it's actually on the approach.
    // The regular chatter is spaced out and shuffled without repeats.
    const approach=game.nav?.len<70&&game.nav?.len>19&&game.service?.off>0
    let name
    if(approach&&!this.called&&this.due<14){
      this.called=true
      name=this.leg%2?'left':'stop'
    }else if(this.due<=0&&!approach){
      if(this.pickup){name=this.pickup;this.pickup=null}
      else{
        if(!this.cycle.length)this.cycle=conversations.slice()
        const i=Math.floor(Math.random()*this.cycle.length)
        name=this.cycle.splice(i,1)[0]
      }
    }
    if(!name)return
    this.due=13+Math.random()*5
    const fixed=cabinLanguages.find(d=>d.code===this.language)
    const language=approach?(fixed||dialogues[10+this.leg%2]):fixed||cabinLanguages[this.next++%cabinLanguages.length]
    const za=language.code!=='en'
    const rows=za?(language===dialogues[0]?(this.greeted?dialogues[10].rows:language.rows.slice(1)):language.rows):lines[name]
    if(language===dialogues[0])this.greeted=true
    // A single passenger may speak with the driver, but cannot answer themself.
    const solo=game.board===1&&!rows.some(r=>r[3]==='Sibusiso')
    this.exchange={lines:solo?rows.slice(0,1):rows,language,za,n:0,marshal:false}
    this.speak()
  }
}
