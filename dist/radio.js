// Direct broadcaster streams. No media request is made until the driver tunes in.
export const stations = [
  {title:'Jozi FM',frequency:'105.8',url:'https://edge.iono.fm/xice/51_medium.mp3'},
  {title:'Kaya 959',frequency:'95.9',url:'https://edge.iono.fm/xice/82_medium.mp3'},
  {title:'METRO FM',frequency:'96.4',url:'https://playerservices.streamtheworld.com/api/livestream-redirect/METROFM_SC'},
  {title:'947',frequency:'94.7',url:'https://playerservices.streamtheworld.com/api/livestream-redirect/FM947_SC'},
  {title:'HOT 102.7',frequency:'102.7',url:'https://edge.iono.fm/xice/57_medium.mp3'},
  {title:'702',frequency:'92.7',url:'https://playerservices.streamtheworld.com/api/livestream-redirect/FM702_SC'}
]

export function soundPanel({mode,audio,muted,sound,openPanel,dismiss,stereo,selected,taxiNames,icon,set,$}){
  if(mode==='loading')return
  const home=mode==='home'
  audio.unlock()
  const controls=`<div class="player"><div class="meter" aria-hidden="true">${'<i></i>'.repeat(15)}</div>
    <div class="track"><b id="song"></b><small id="tempo"></small></div>
    <button id="musicToggle" class="musicAction" aria-label="Pause music"><svg><use href="#pause"/></svg></button>
    <button id="skipTrack" aria-label="Next track" title="Next track"><svg><use href="#skip"/></svg></button></div>
    <div class="broadcastHead"><span>Joburg radio</span><span>Live · Uses data</span></div>
    <div class="stations" role="group" aria-label="Johannesburg live radio">
      ${stations.map((s,i)=>`<button data-preset="${i}">${s.title}<span>${s.frequency} FM</span></button>`).join('')}
    </div>
    <button id="localMix">Amapiano · In-car playlist</button>
    <div class="tuning">${['volume','bass'].map(key=>`<div class="dial"><label for="${key}">${key==='volume'?'Volume':'Bass'}</label>
      ${key==='volume'?'<button id="volDown" aria-label="Decrease volume">−</button>':''}
      <input type="range" id="${key}" min="0" max="100" step="1" value="${Math.round(stereo[key]*100)}">
      ${key==='volume'?'<button id="volUp" aria-label="Increase volume">+</button>':''}
      <output id="${key}Level" for="${key}"></output></div>`).join('')}</div>
    <p id="audioStatus" role="status"></p>`
  openPanel('stereo','Sound system',controls,[[home?'Done':'Resume',dismiss]],'Stereo   /   '+taxiNames[selected])
  const dialog=$('dialog'),radio=$('musicToggle'),bars=Array.from(dialog.querySelectorAll('.meter i')),status=$('audioStatus')
  const presets=Array.from(dialog.querySelectorAll('[data-preset]'))
  const usable=()=>stereo.enabled&&!muted()&&stereo.volume>0
  function unmute(){if(muted())sound(false)}
  function select(patch){
    unmute()
    stereo.configure({...patch,enabled:true,volume:stereo.volume || .65})
    paint()
  }
  function paint(){
    const track=stereo.trackInfo, station=stations[stereo.station]
    set('song',stereo.title)
    set('tempo',station?station.frequency+' FM · Joburg':track.bpm+' BPM · Track 0'+(1+stereo.track))
    presets.forEach((button,i)=>{
      button.setAttribute('aria-pressed',String(stereo.station===i))
      button.classList.toggle('lastTuned',!station && stereo.lastStation===i)
    })
    $('localMix').setAttribute('aria-pressed',String(!station))
    const next=station?'Next station':'Next track'
    $('skipTrack').title=next
    $('skipTrack').setAttribute('aria-label',next)
    $('bass').disabled=!!stereo.stream && !stereo.mediaNode
    $('volDown').disabled=!stereo.volume
    $('volUp').disabled=stereo.volume===1
    radio.setAttribute('aria-label',usable()&&!stereo.error?'Pause music':'Play music')
    icon(radio,usable()&&!stereo.error?'pause':'play')
    for(const id of ['volume','bass']){
      const value=Math.round(stereo[id]*100)
      $(id).value=value;set(id+'Level',value+'%')
      $(id).style.setProperty('--pct',value+'%')
    }
  }
  presets.forEach((button,i)=>button.onclick=()=>select({station:i}))
  $('localMix').onclick=()=>select({track:stereo.track})
  $('skipTrack').onclick=()=>{unmute();stereo.next();if(!stereo.volume)stereo.configure({volume:.65});paint()}
  radio.onclick=()=>{if(usable()&&!stereo.error){stereo.configure({enabled:false});paint()}else select({})}
  for(const [id,amount] of [['volDown',-.1],['volUp',.1]])$(id).onclick=()=>{
    if(amount>0)unmute()
    stereo.stepVolume(amount)
    paint()
  }
  for(const id of ['volume','bass'])$(id).oninput=e=>{
    const value=Number(e.target.value)/100
    if(id==='volume'&&value>0&&muted())sound(false)
    stereo.configure({[id]:value});paint()
  }
  function meters(t){
    if(!status.isConnected||!dialog.open||!dialog.classList.contains('stereo'))return
    const playing=usable()&&stereo.playing, bands=playing&&stereo.spectrum()
    const beat=bands?0:stereo.pulse()
    bars.forEach((el,i)=>{
      const level=!playing ? .09 : bands ? .08+.92*bands[Math.round(1.41**i)]/255 :
        .27+.39*beat+.27*Math.sin(t*.011+1.9*i)**2+.14*Math.sin(.4*i)
      el.style.transform='scaleY('+Math.min(1,level)+')'
    })
    const live=stereo.station!==null
    const text=!audio.c?'Audio is unavailable in this browser.':muted()?'Master sound muted':
      !stereo.enabled?'Music paused':stereo.volume===0?'Volume at zero':
      stereo.error?(live?'Station unavailable. Retry or choose Amapiano.':'Could not load the track. Press play to retry.'):
      live?(playing?'Live · '+stereo.title+(!stereo.mediaNode?' · Bass unavailable':''):'Connecting to '+stereo.title+'…'):
      playing?'Playing in stereo':'Loading track…'
    if(status.textContent!==text){status.textContent=text;paint()}
    requestAnimationFrame(meters)
  }
  stereo.active(true);paint();requestAnimationFrame(meters)
}
