import {convoy} from './boss.js'
import {mountInspection} from './inspection.js'
import {heroAngle} from './garage.js'
import {compact} from './device.js'
import {steerPad} from './steering.js'
import {breakChoice,requestBreak,beginBreak,updateBreak,offerBreak} from './breaks.js'
import {activity,activityControl} from './activity.js'
import {insights} from './insights.js'
import {scoreboard} from './standings.js'
import {providers} from './towing.js'
import {Rivals} from './rivals.js'
import {season,picket} from './season.js'
import {catalogue,garageLayout,installGallery} from './gallery.js'
import {rimNames,dropNames} from './fitment.js'
import {toggleWalk,canEnter} from './walking.js'
import {wash,inWash} from './wash.js'
import {Voices,cabinLanguages} from './voices.js'
import {soundPanel} from './radio.js'
import {taxiNames,baseTaxi} from './variants.js'
import {clockText,shifts,peak,passengerCount} from './time.js'
import {makeDriver,league,localDate,serviceFee,repairCost,licenceFee,tripTarget,empire,prices,rental} from './career.js'
import {Enforcement} from './jmpd.js'
import {workshop,inWorkshop} from './workshop.js'
import {sandtonStops} from './roads.js'
import {TaxiStereo} from './music.js'
import {topSpeed,stops,dist,clamp,instructions} from './roads.js'
import {Shift} from './sim.js'
import {createWeather} from './weather.js'
import {weatherLayer} from './weather-layer.js'
import {thunderEffect} from './weather-audio.js'
import {TaxiAudio} from './audio.js'
import {gps,map,cityMap} from './map.js'

const $=id=>document.getElementById(id)
const dialog=$('dialog'),audio=new TaxiAudio(),canvas=$('road'),ctx=$('gps').getContext('2d')
const stereo=new TaxiStereo(audio)
const rainLayer=weatherLayer(canvas)
const weatherModes=['clear','rain','storm','flood']
const weatherLabel={clear:'Clear',rain:'Rain',storm:'Thunderstorm',flood:'Bree curb flooding'}
let weatherMode='clear'
const keys={},keymap={KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',KeyH:'horn',Space:'brake'}
const touch=()=>matchMedia('(pointer:coarse),(max-width:680px),(max-height:520px) and (max-width:980px)').matches
const read=(key)=>{try{return localStorage.getItem('jozi-'+key)}catch{return null}}
const store=(key,value)=>{try{localStorage.setItem('jozi-'+key,value)}catch{}}
const money=n=>(n<0?'−':'')+'R'+Math.abs(Math.round(n)).toLocaleString('en-ZA')
let identity=null,profileVersion=0,verifying=false
const driver=makeDriver(read,store),data=driver.d,boss=empire(driver,()=>identity)
const playStats=activity(data)
const voices=new Voices(audio,stereo,caption)
voices.language=read('voiceLanguage')||'mix'
voices.translate=read('voiceTranslation')!=='off'
voices.next=Math.max(0,Number(read('voiceIndex'))||0)%cabinLanguages.length
let captionUntil=0,period=Number(read('period')??2),sent=null
if(!shifts[period])period=2
function caption(speaker,text,seconds){
  set('speaker',speaker);set('line',text)
  if(speaker)store('voiceIndex',voices.next%cabinLanguages.length)
  captionUntil=(game?.time||0)+(seconds||0)
}
function volume(n){
  if(n>0&&muted)sound(false)
  const value=stereo.stepVolume(n*.1)
  notify('Volume  ·  '+Math.round(value*100)+'%',1.35)
}
const show=(id,on)=>{const el=$(id);if(el.hidden===!!on)el.hidden=!on}
const set=(id,v)=>{let el=$(id);if(el.textContent!==String(v))el.textContent=v}
function icon(el,id){if(el.querySelector('use').getAttribute('href')!=='#'+id)el.querySelector('use').setAttribute('href','#'+id)}
const clock=n=>(n<0?'+':'')+Math.floor(Math.abs(n)/60)+':'+String(Math.abs(n)%60).padStart(2,'0')
let best=Number(read('best'))||0,muted=read('muted')==='1',world,game,mode='home',panel='',last=0,toastUntil=0,nextGps=0
let worldClass,acc=0,cockpit
function sound(v){
  muted=v;store('muted',v?'1':'0');audio.mute(v);stereo.syncMute();if(v)voices.stop()
  icon($('sound'),v?'mute':'audio');$('sound').setAttribute('aria-label',v?'Enable sound':'Mute sound')
}
sound(muted)
set('best',money(best))
function fitTitle(){
  let ctx=document.createElement('canvas').getContext('2d')
  for(let el of document.querySelectorAll('h1 span')){
    let style=getComputedStyle(el)
    ctx.font=style.fontSize+' Anton'
    let width=ctx.measureText(el.textContent).width+parseFloat(style.letterSpacing)*el.textContent.length
    el.style.transform='scaleX('+(el.parentElement.clientWidth/width)+')'
  }
}
document.fonts.load('120px Anton').then(fitTitle)
function notify(msg,duration=2.4){set('toast',msg);toastUntil=game.time+duration;show('toast',true)}
function clearInput(){
  releaseSteering()
  pedals.clear()
  Object.keys(keys).forEach(k=>keys[k]=false)
  document.querySelectorAll('.held').forEach(b=>b.classList.remove('held'))
  audio.horn(false)
}
function goHome(){
  dialog.close();clearInput();voices.stop();audio.active(false);stereo.active(false);mode='home';panel=''
  document.body.classList.remove('play','software','cab')
  for(let id of ['hud','road','pauseBtn','view','load','cockpit'])show(id,false)
  $('career').disabled=$('table').disabled=$('shiftTime').disabled=$('roam').disabled=$('garage').disabled=$('radio').disabled=$('start').disabled=$('help').disabled=$('routePreview').disabled=false
  show('menu',true);set('best',money(best));fitTitle()
}
function play(){
  $('radio').disabled=false
  dialog.close();panel='';mode='driving';last=performance.now();nextHud=0;previous=null;oldWalk.walker=null
  playStats.flush(game)
  audio.unlock();audio.active(true);stereo.active(true)
  document.body.classList.add('play')
  document.body.classList.toggle('software',world.cpu)
  show('menu',false);show('load',false)
  for(let id of ['hud','road','pauseBtn','view'])show(id,true)
  document.activeElement?.blur()
  schedule()
}
const profiles=['Auto','Performance','High']
let graphics=profiles.includes(read('graphics'))?read('graphics'):'Auto'
let loading,preloaded=0,painted=0
function progress(amount,phase){
  set('loadLabel',phase);set('loadNumber',Math.round(amount*100)+'%')
  $('loadMeter').value=amount
}
async function step(amount,phase,force=false){
  if(!force&&performance.now()-painted<22)return
  progress(amount,phase)
  await nextFrame()
  painted=performance.now()
}
function warmup(){
  return loading??=Promise.all([
    import('./world.js').then(async m=>{
      await m.preloadWorld(n=>{
        preloaded=n
        if(mode==='loading')progress(.06+.30*n,'Loading streets and vehicles')
      })
      worldClass=m.World
    }),
    import('./cockpit.js').then(m=>{cockpit??=m.createCockpit($('cockpit'))}),
    document.fonts.load('18px Cond'),document.fonts.load('16px Barlow')
  ])
}
setTimeout(()=>{warmup().catch(()=>{loading=null});stereo.preload();voices.preload()},160)
const nextFrame=()=>new Promise(r=>requestAnimationFrame(r))
async function start(newtown=false,roam=null,fromLast=false,strike=null,origin=null,executive=null){
  if(mode==='loading')return
  if(!roam&&!data.profile)return register(()=>start(newtown===true))
  if(!roam&&data.due)return maintenance()
  if(!roam&&season(boss.trips(),data.cleared).due)return strikeNotice()
  if(!roam&&!driver.today().checked)return checkin(newtown===true)
  voices.stop();captionUntil=0
  show('dialogue',false)
  if(mode==='loading')return
  dialog.close();clearInput();audio.unlock();audio.click();stereo.active(false)
  mode='loading';panel='';show('load',true)
  progress(.06+.30*preloaded,'Loading streets and vehicles')
  const audioReady=Promise.all([stereo.preload(),voices.preload()])
  $('career').disabled=$('table').disabled=$('shiftTime').disabled=$('roam').disabled=$('garage').disabled=$('radio').disabled=$('start').disabled=$('help').disabled=$('routePreview').disabled=true
  await nextFrame();await nextFrame()
  try{
    await warmup()
    progress(.37,'Preparing music and voices')
    await audioReady
    await step(.42,'Preparing your taxi',true)
    world??=new worldClass(canvas,true,selected)
    saveTaxi(selected)
    world.profile=graphics;world.budget.reset();world.cameraYaw=null;world.mouseOrbit=0;world.resize();const prev=game
    game=new Shift(undefined,newtown===true,period,origin)
    game.weather=createWeather({seed:42,mode:weatherMode,reducedEffects:matchMedia('(prefers-reduced-motion:reduce)').matches})
    const thunder=thunderEffect(audio)
    game.drawWeather=(frame,rainEnabled)=>{rainLayer(frame,rainEnabled);thunder(frame,mode==='driving')}
    Object.assign(game,{dirt:data.dirt??.12,damage:data.damage,dents:data.dents.slice(),police:new Enforcement(),strike,rivals:new Rivals(),rivalCash:0,fees:0})
    game.p.siyaya=baseTaxi(selected)==='siyaya';game.p.kind=selected
    if(fromLast&&prev){
      Object.assign(game.p,{x:prev.p.x,z:prev.p.z,yaw:prev.p.yaw,grace:2})
      game.minutes=prev.minutes
    }
    if(executive){game.convoy=executive;world.view=0}
    if(roam)game.explore(roam,true)
    await world.prepare(game,step)
    nextGps=0;toastUntil=0;acc=0
    hud(world.draw(game,0))
    await step(1,'Ready to drive',true)
    if(!roam)game.run=league('start',{key:data.key}).catch(()=>null)
    play()
    if(document.hidden)pause()
    if(game.strike)voices.street('strike0')
  }catch(e){
    console.error(e);goHome()
    openPanel('error','Unable to start','<p>The driving view could not load. Reload and try again.</p><p id="err"></p>',[['Reload',()=>location.reload()]])
    set('err',e.message)
  }
}
function openPanel(id,title,html,actions,kicker='Jozi Taxi Rush'){
  panel=id
  if(mode==='driving'){playStats.flush(game,'paused');mode='paused';clearInput();voices.stop();audio.active(false);stereo.active(false)}
  dialog.className=id
  set('panelTitle',title);set('panelKicker',kicker)
  $('panelContent').innerHTML=html
  let buttons=$('actions');buttons.hidden=false;buttons.replaceChildren()
  actions.forEach(([title,fn],i)=>{
    let b=document.createElement('button'),span=document.createElement('span')
    b.className=i?'secondary':'primary'
    if(fn===ownership)span.id='bossLink'
    span.textContent=title;b.append(span);b.onclick=fn;buttons.append(b)
  })
  show('close',id!=='complete'&&id!=='inspection')
  if(!dialog.open)dialog.showModal()
  buttons.querySelector('button')?.focus({preventScroll:true})
  dialog.scrollTop=0
}
function dismiss(){
  if(panel==='inspection')return
  if(mode==='done'||panel==='complete'){goHome();return}
  if(mode==='paused')play()
  else{dialog.close();stereo.active(false);panel=''}
}
data.fitments??={}
function kit(id){return data.fitments[id]||{rim:id==='taxi'?'mesh':'factory',drop:'factory'}}
let selected=Object.hasOwn(taxiNames,read('taxi'))?read('taxi'):'taxi'
set('currentTaxi',taxiNames[selected])
function saveTaxi(kind){
  selected=kind;store('taxi',selected);set('currentTaxi',taxiNames[kind])
  audio.siyaya=baseTaxi(kind)==='siyaya'
  if(world){
    world.setTaxi(kind,kit(kind))
    if(game&&mode==='paused'){game.p.kind=kind;game.p.siyaya=audio.siyaya;hud(world.draw(game,0))}
  }
}
function garage(){
  if(mode!=='home'&&(game?.hold||game?.walker||game?.washing||game?.towing)){if(mode==='driving')notify('Wait for the door to close');return}
  if(mode==='loading')return
  const home=mode==='home'
  audio.unlock();audio.click()
  let pick=selected,swap,traffic=false,viewing=selected
  const configs={}
  function config(){return configs[pick]??={...kit(pick)}}
  function confirmKit(){
    data.fitments[pick]=config();driver.save();saveTaxi(pick)
  }
  const body=garageLayout(rimNames,dropNames)
  openPanel('garage','Choose your taxi',body,[
    [home?'Start shift':'Drive this taxi',()=>{confirmKit();home?start():play()}],
    [home?'Select taxi':'Cancel',()=>{if(home)confirmKit();dismiss()}]
  ],'Garage   /   Johannesburg')
  const canvas=$('turntable')
  const panes=$('models')
  const display=installGallery(dialog,taxiNames,rimNames)
  function choose(kind){
    if(!traffic)pick=kind
    viewing=kind
    for(const el of panes.querySelectorAll('button'))el.setAttribute('aria-pressed',String(el.dataset.kind===kind))
    show('fitments',!traffic)
    $('rims').value=config().rim;$('suspension').value=config().drop
    display(kind,config().rim)
    swap?.(kind,traffic?{}:config())
  }
  function list(other){
    traffic=other
    $('minibuses').setAttribute('aria-pressed',String(!other))
    $('otherCars').setAttribute('aria-pressed',String(other))
    panes.classList.toggle('others',other)
    panes.setAttribute('aria-label',other?'Traffic models':'Taxi models')
    set('panelTitle',other?'Traffic models':'Choose your taxi')
    set('panelKicker',other?'Garage   /   Display only':'Garage   /   Johannesburg')
    $('actions').hidden=other
    const list=other?[['polo','Polo Vivo'],['citi','Citi Golf'],['quest','Corolla Quest'],['hilux','Hilux'],['jmpd','JMPD Golf GTI']]:Object.entries(taxiNames)
    panes.replaceChildren()
    list.forEach(([id,name],i)=>{
      const el=document.createElement('button');el.dataset.kind=id
      el.innerHTML='<span>'+(other?'0'+(i+1):catalogue[id])+'</span>'+name
      el.onclick=()=>{audio.click();choose(id)}
      panes.append(el)
    })
    choose(other?'polo':pick)
  }
  $('rims').onchange=$('suspension').onchange=()=>{
    Object.assign(config(),{rim:$('rims').value,drop:$('suspension').value})
    display(pick,config().rim)
    swap?.(pick,config())
  }
  $('otherCars').onclick=()=>list(true)
  $('minibuses').onclick=()=>list(false)
  list(false)
  import('./garage.js').then(({showGarage})=>showGarage(canvas,viewing,next=>{
    swap=next;swap(viewing,traffic?{}:config())
    if(canvas.isConnected)set('spinHint','Drag to rotate or tilt')
  },config())).catch(()=>{if(canvas.isConnected)set('spinHint','The vehicle preview could not load.')})
}
function musicPanel(){
  soundPanel({mode,audio,muted:()=>muted,sound,openPanel,dismiss,stereo,selected,taxiNames,icon,set,$})
}
function help(){
  audio.unlock();audio.click()
  let row=(key,value)=>'<div class="row"><span>'+value+'</span><b>'+key+'</b></div>'
  let controls=touch()?row('Left & right','Steer')+row('Gas','Accelerate')+row('Hold brake','Stop and reverse')+row('Horn icon','Hoot')+row('Music note','Sound system')+row('Pause menu','Change taxi or take a photo')+row('Tap the minimap','See the full route'):
    row('<kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> &nbsp; or arrows','Drive and reverse')+
    row('<kbd>Space</kbd>','Brake')+row('<kbd>H</kbd>','Hoot')+row('<kbd>C</kbd> / <kbd>V</kbd>','Camera / photo mode')+row('<kbd>G</kbd>','Choose taxi')+row('<kbd>B</kbd> / <kbd>N</kbd>','Sound system / next song')+row('<kbd>R</kbd>','Reset taxi on road')+row('<kbd>Tab</kbd> / <kbd>Esc</kbd>','Map / pause')
  openPanel('help','How to play','<p>Follow the yellow arrows and keep left. <b>Stop in the yellow zone</b> for a moment to let passengers get in and out.</p>'+controls+
    '<p>Look for <b>green dots</b> on your minimap. Stop on the left next to a waving commuter and press <b>X</b> or tap <b>Pick up</b>. They pay R18 at the next stop. Picking up on the wrong route costs R60 and brings a marshal.</p><p>Earn <b>R18 per passenger</b> delivered and <b>R15 per on-time stop</b>. A collision costs time and repair money. Stop and tap Exit taxi or press E to walk. Use Space to run. Walk back to a door and press E to get in. Tap your condition to arrange repairs or a tow. Tap Take a break or press T after a drop-off to rest without losing shift time. Slide across the left and right buttons to steer on mobile. In the game, driving above 85 km/h for 2.5 seconds can earn a fine. Watch the robots and stop at JMPD cones. Yellow arrows guide you back if the marshal calls.</p><p>Give angry drivers room. Taxi Wars rewards clean, on-time stops. Press L to see your city rank.</p><p>Use <b>− / +</b> for volume and B for live radio. Pause to change graphics, get directions to Toyota Service or change shift time. Auto adjusts resolution, reflections and distant detail for smooth driving. Performance locks a lighter setting. High favours detail. Complete 50 shifts to unlock the owner’s licence.</p>',
    [[mode==='home'?'Start shift':'Resume',mode==='home'?start:play],['Route map',routeMap]])
}
function routeMap(){
  if(mode!=='home'&&game?.roam)return roamMenu()
  let home=mode==='home'
  openPanel('map','CBD route','<canvas id="fullmap" width="1768" height="912" aria-label="Six stops from Loveday Street through MTN Taxi Rank to Bree Taxi Rank"></canvas><p>Follow the numbered stops from Loveday Street to Bree Taxi Rank. '+(home?'Start in Newtown for a longer drive from Miriam Makeba Street.':'Tap the minimap to check your route during a shift.')+'</p><small>Street layout adapted for play from the City of Johannesburg’s CBD map and Google Earth aerial views in a Johannesburg Development Agency report. The 3D buildings use a mix of mapped footprints and simulated façades. <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> · <a href="./city3d-data.js" target="_blank" rel="noopener">Building data</a> · <a href="./credits.html" target="_blank" rel="noopener">Model credits</a></small>',[[home?'Start shift':'Resume',home?start:play],...(home?[['Start in Newtown',()=>start(true)]]:[]),['How to play',help]],'Johannesburg   /   6 stops')
  map($('fullmap'),home?null:game)
}
function cycleGraphics(e){
  graphics=profiles[(profiles.indexOf(graphics)+1)%profiles.length]
  store('graphics',graphics);world.profile=graphics
  world.resize();world.draw(game,0)
  world.budget.reset()
  e.currentTarget.firstElementChild.textContent='Graphics · '+graphics
  if($('graphicsNote'))set('graphicsNote',graphicsNote())
  audio.click()
}
const ownerNames=['Kasi Connect','Highveld Transport','City Line Taxis','Mvelo Shuttle']
const employer=ownerNames[Number(driver.id.slice(-2))%ownerNames.length]
const privateText=v=>String(v||'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
function storeIdentity(row){
  identity=row
  if(row.nickname&&row.business&&!data.needsSync){
    data.profile={nickname:row.nickname,business:row.business}
  }
  if(row.won)data.licensed=true
  driver.save()
}
async function verifyProfile(){
  const version=++profileVersion
  verifying=true
  try{
    const visitor=data.needsSync&&data.profile
    const row=await league(visitor?'register':'identity',{key:data.key,...(visitor||{})})
    if(version!==profileVersion)return
    data.needsSync=false;storeIdentity(row)
    if(panel==='profile'){
      set('driverCode',driverCode())
      show('showAnalytics',!!identity?.admin)
    }
  }catch{}finally{
    if(version===profileVersion){
      verifying=false
      // Players can open the ownership screen while the role is in flight.
      if(panel==='empire')ownership()
      if(panel==='profile'){
        set('benefits',benefits())
        const link=$('bossLink')
        if(link)link.textContent=bossTitle()
      }
      if((panel==='bossGarage'&&!boss.status().patrol)||(['buy','dealership'].includes(panel)&&!boss.status().licensed))ownership()
    }
  }
}
function bossTitle(){return boss.status().admin?'Taxi Boss':'Road to Taxi Boss'}
function driverCode(){return identity?.ref?'Driver ID  ·  '+identity.ref:'Saved on this browser'}
function benefits(){
  if(!identity)return verifying?'Checking driver profile…':'Playing offline · Reopen your profile to retry verification.'
  return boss.status().admin?'Admin  ·  Taxi Boss  ·  100× positive shift profit':'Standard driver  ·  0.5% licence draw'
}
function register(after=career){
  const old=data.profile
  openPanel('register',old?'Edit profile':'Driver registration',
    '<div class="signup"><label>Driver nickname<input id="nickname" autocomplete="off" placeholder="Choose a nickname" maxlength="26"></label><label>Taxi business name<input id="business" autocomplete="off" placeholder="Name your future fleet" maxlength="32"></label></div>'+
    '<p id="registerNote" role="status">'+(boss.status().admin?'Your Taxi Boss licence is active. ':'You start as a driver for <b>'+employer+'</b>. Your business opens when you buy a taxi. ')+'Both names sync to the game server for this browser’s profile. Weekly standings show your driver number.</p>'+activityControl(data),
    [[old?'Save profile':'Register driver',async()=>{
      const nickname=$('nickname').value.trim(),business=$('business').value.trim()
      if([nickname,business].some(x=>x.length<2||/[&<>"\x00-\x1f]/.test(x))){
        set('registerNote','Enter both names using at least two letters. Avoid special symbols.');return
      }
      data.sharePlay=$('sharePlay').checked
      if(!data.sharePlay)playStats.reset()
      data.profile={nickname,business};data.needsSync=true;driver.save()
      set('registerNote','Registering your driver…');$('actions').firstChild.disabled=true
      const form=$('nickname')
      await verifyProfile()
      if(form.isConnected&&panel==='register')return after()
    }],['Cancel',dismiss]],driver.id+'  /  Driver profile')
  $('nickname').value=old?.nickname||''
  $('business').value=old?.business||''
}
async function licenceDraw(){
  openPanel('draw','Licence draw','<p id="drawStatus">Checking your completed trips…</p>',[['Taxi Boss',ownership]],driver.id)
  const el=$('drawStatus')
  try{
    const result=await league('draw',{key:data.key})
    if(result.won)data.licensed=true
    driver.save()
    el.textContent=result.won?'You won the owner’s licence. Visit the dealership to buy your first taxi.':'No win this time. Finish another trip to enter again or purchase the licence with your earnings.'
    await verifyProfile()
  }catch{
    el.textContent='You need 50 verified trips and one new trip per draw. Check your connection and your trip count.'
  }
}
function foot(){
  if(mode!=='driving'||game.washing||game.towing)return
  if(!toggleWalk(game)){
    notify(game.walker?'Walk up to the taxi door':game.hold?'Wait until boarding ends':'Stop somewhere with space beside the taxi')
    return
  }
  clearInput();world.cameraYaw=null;nextGps=0;previous=null;oldWalk.walker=null
  notify(game.walker?'On foot · Hold Space to run':'Back in the taxi')
  hud(world.draw(game,0))
}
function carWash(){
  const can=data.wallet>=wash.price
  const actions=[]
  if(can)actions.push(['Wash · '+money(wash.price),()=>{
    if(game.washing||!inWash(game)||data.wallet<wash.price)return
    data.wallet-=wash.price;driver.today().cost+=wash.price;game.cost+=wash.price;driver.save()
    Object.assign(game.p,{x:wash.x,z:wash.z,yaw:0,v:0,steer:0})
    game.washing=wash.duration;world.cameraYaw=null;play()
  }])
  actions.push(['Drive out',play])
  openPanel('wash','Jozi Taxi Wash',rows([['Dust & grime',Math.round(game.dirt*100)+'%'],['Hand wash',money(wash.price)],['Wallet',money(data.wallet)]])+
    '<p>'+(can?'Foam, wash and rinse. Reverse out once the spray stops.':'Earn more fares to pay for the wash.')+'</p>',actions,'Lilian Ngoyi Street   /   Car care')
}
function backOnRoute(){
  if(!game.free)game.explore(null)
  else if(game.priorGoal){game.explore(game.priorGoal);game.priorGoal=null}
  game.patrol.reset();game.refresh();nextGps=0;play()
  notify(inWorkshop(game)?'Reverse out, then follow the arrows':'Follow the arrows back to your route')
}
function breakdown(){
  if(game.walker||game.washing||game.towing||game.hold)return career()
  if(inWorkshop(game))return bay()
  openPanel('recover','Taxi damaged',rows([['Condition',(100-game.damage)+'%'],['Repair estimate',money(repairCost(game.damage))],['Wallet',money(data.wallet)]])+
    '<p>Call for a roadside repair, arrange a flatbed to Toyota, or drive to the workshop yourself. The call-out fee is separate from repair costs.</p>',
    [...(!data.due?[['Roadside repair',()=>dispatch(true)]]:[]),['Choose tow truck',()=>dispatch(false)],['Drive to Toyota',()=>routeTo(workshop)],['Resume',play]],driver.id+'   /   Roadside assistance')
}
function dispatch(roadside=false){
  const repair=repairCost(data.damage)
  const options=providers.map((p,i)=>[p.name+' · '+money(p.fee),()=>quote(i,roadside)])
  openPanel('operators',roadside?'Roadside repair':'Call a tow truck','<p>Choose an operator. The prices are simulated call-out fees. '+(roadside?'The mechanic repairs the taxi where you stopped.':'The flatbed takes the taxi to Toyota Service.')+'</p>'+
    rows([['Repairs',money(repair)],['Wallet',money(data.wallet)]]),options,'Joburg   /   24-hour assistance')
  Array.from($('actions').children).forEach((b,i)=>{b.className='operator';b.style.setProperty('--truck',providers[i].color)})
}
function quote(index,roadside){
  const p=providers[index],bill=p.fee+(roadside?repairCost(data.damage):0)
  openPanel('quote',p.name,rows([['Call-out',money(p.fee)],[roadside?'Repairs now':'Repair estimate at Toyota',money(repairCost(data.damage))],['Pay now',money(bill)],['Wallet after payment',money(data.wallet-bill)]])+'<p>'+(roadside?'Repair here and continue the same trip.':'Workshop and service charges are payable at the bay.')+(bill>data.wallet?' Your next fares will cover any negative balance.':'')+'</p>',[['Confirm · '+money(bill),()=>tow(index,roadside)],['Other operators',()=>dispatch(roadside)]],roadside?'On-site repair':'Flatbed recovery')
}
function towArrived(){
  if(game.roadside){
    const bill=repairCost(game.damage)+providers[game.provider].fee
    driver.repair(game);game.roadside=false
    world.draw(game,0)
    openPanel('service','Taxi repaired','<p>The roadside crew has cleared your taxi to continue.</p>'+rows([['Total paid',money(bill)],['Condition','100%'],['Wallet',money(data.wallet)]]),[['Return to route',backOnRoute]],providers[game.provider].name)
    return
  }
  Object.assign(game.p,{x:workshop.x,z:workshop.z,yaw:0,v:0,steer:0,grace:2})
  game.refresh();game.atBay=true;game.patrol.reset();world.cameraYaw=null
  world.draw(game,0);bay()
}
function strikeNotice(preview=false){
  const s=season(boss.trips(),data.cleared)
  const intro=preview?'Preview a strike day in free roam. This won’t change your career milestone.':'You’ve completed '+(200*s.quarter)+' drives. The taxi associations have suspended service.'
  openPanel('strike','Taxi strike','<p>'+intro+'</p><p>Bree and MTN are closed to pickups. Drive to either rank and stop in the yellow zone for four seconds to check in with the marshals.</p>',
    [['Visit Bree',()=>start(false,stops[5],false,{preview})],['Visit MTN',()=>start(false,stops[2],false,{preview})],['Main menu',goHome]],preview?'Free roam   /   Strike preview':'Month '+(s.quarter*3)+'   /   Rank notice')
}
function strikeEnd(){
  if(!game.strike.preview){
    data.cleared=season(boss.trips()).quarter;driver.save()
  }
  game.strike=null
  openPanel('strike','Ranks reopening','<p>Marshals have cleared both ranks for pickups. Passenger service resumes on your next shift.</p>',[['Start shift',()=>start()],['Keep exploring',play],['Main menu',goHome]],'Johannesburg   /   Rank notice')
}
function rows(list){
  return list.map(([k,v])=>'<div class="row"><span>'+k+'</span><b>'+v+'</b></div>').join('')
}
function shiftTime(){
  if(mode==='loading')return
  const home=mode==='home'
  openPanel('period','Choose a shift','<p>Traffic is light before sunrise and builds towards the 07:00 peak. Expect longer queues during both rush hours.</p>',[4,0,5,1,2,3].map(i=>[clockText(shifts[i].start)+' · '+shifts[i].title,()=>{
    const title=shifts[i].title
    period=i;store('period',i);set('period',title)
    if(!home){game.changeTime(i);world.draw(game,0)}
    dismiss()
  }]),'Johannesburg   /   Time of day')
  Array.from($('actions').children).forEach((b,i)=>{b.className=[4,0,5,1,2,3][i]===period?'primary':'secondary'})
}
function checkin(newtown){
  openPanel('checkin','Daily check-in','<p>'+taxiNames[selected]+' · '+shifts[period].title+'</p>'+
    rows([['Driver',privateText(data.profile?.nickname)],['Operator',data.fleet.includes(selected)?privateText(data.profile?.business):employer],['Wallet',money(data.wallet)],['Rental per trip',data.fleet.includes(selected)?'Owned':money(rental)],['Service after six stops',money(serviceFee)],['Trips completed',boss.trips()+' / 50']])+
    '<p>Earn R18 per passenger and R15 for each on-time stop. For extra fares, stop beside green dots and press X or tap Pick up. Marshals charge R60 for off-route pickups. Beat a rival over three stops with clean driving to earn up to R75 at each rank. Cover the rental, maintenance and fines to turn a profit. The weekly table uses your anonymous driver number.</p>',
    [['Check in & drive',()=>{driver.checkIn();return start(newtown)}],['Shift time',shiftTime],['Change taxi',garage],['Taxi Boss',career]],driver.id+'   /   '+localDate())
}
function routeTo(place,fromLast=false){
  if(mode==='home'||mode==='done')return start(false,place,fromLast)
  if(game.strike&&place!==stops[5]&&place!==stops[2]){play();notify('Visit Bree or MTN to check in');return}
  if(game.walker||game.washing||game.towing){play();notify('Get back in the taxi to change the route');return}
  if(game.hold){play();notify('Finish boarding before changing route');return}
  if(game.free&&place===workshop&&game.roam!==workshop)game.priorGoal=game.roam
  game.explore(place);nextGps=0;play()
}
function roamMenu(){
  if(mode==='loading')return
  const active=mode==='driving'||mode==='paused'
  const targets=active&&game.strike?[stops[5],stops[2]]:[workshop,wash,...sandtonStops,stops[5],stops[2],{name:'Newtown',x:-280.6,z:344}]
  const actions=targets.map(t=>[t.name,()=>routeTo(t)])
  if(!active)actions.push(['Strike preview',()=>strikeNotice(true)])
  if(active&&!game.free)actions.unshift(['Back to shift',()=>routeTo(null)])
  openPanel('roam',active?'Set destination':'Free roam','<canvas id="cityMap" width="960" height="500" aria-label="Johannesburg and the route to Sandton"></canvas><p>Choose a GPS destination or drive anywhere. '+(active&&!game.free?'The shift clock keeps running during a detour.':'No shift timer. JMPD checks and repair bills still apply.')+'</p>',actions,'Johannesburg   /   CBD to Sandton')
  cityMap($('cityMap'),active?game:null,workshop)
}
function maintenance(){
  openPanel('service','Service due','<p>Finish the day with an oil change, brake check and tyre inspection. Visit the Toyota workshop before your next shift.</p>'+rows([['Service',money(serviceFee)],['Repairs',money(repairCost(data.damage))],['Wallet',money(data.wallet)]]),[
    ['Drive to Toyota',()=>routeTo(workshop,mode==='done')],['Call a tow truck',()=>dispatch(false)],['Main menu',goHome]
  ],'Toyota Service   /   Lilian Ngoyi St')
}
async function tow(index=0,roadside=false){
  if(mode==='paused'&&(game?.hold||game?.walker||game?.washing||game?.towing))return
  if(mode==='home'||mode==='done')await start(false,roadside?stops[0]:workshop,mode==='done')
  if(!game||!['driving','paused'].includes(mode))return
  if(inWorkshop(game))return bay()
  if(game.p.z< -8.25&&game.p.z>=-30&&Math.abs(game.p.x-wash.x)<4.2){
    play();notify('Reverse out of the wash bay before calling a tow');return
  }
  const rate=providers[index].fee
  data.wallet-=rate;driver.today().cost+=rate;game.cost+=rate;driver.save()
  game.provider=index;game.roadside=roadside
  if(!roadside&&game.free&&game.roam!==workshop)game.priorGoal=game.roam
  Object.assign(game.p,{v:0,steer:0,braking:true})
  game.towing=5;game.patrol.reset();play();voices.street('tow0')
}
function bay(){
  const amount=driver.service()
  const actions=[]
  if(amount)actions.push(['Pay '+money(amount),()=>{
    driver.repair(game)
    world.draw(game,0)
    openPanel('service','Ready to drive','<p>The taxi has passed its inspection. Reverse out of the bay to continue.</p>'+rows([['Invoice paid',money(amount)],['Wallet',money(data.wallet)],['Condition','100%']]),[
      [!game.free||game.priorGoal?'Return to route':'Drive out',backOnRoute],...(game.free?[['Start shift',()=>start()]]:[]),['Main menu',goHome]
    ],'Toyota Service   /   Complete')
  }])
  actions.push(['Drive out',play])
  openPanel('service','Toyota Service',rows([['Body & glass · '+game.damage+'% damage',money(repairCost(game.damage))],['Oil, brakes & tyres',data.due?money(serviceFee):'Up to date'],['Wallet after service',money(data.wallet-amount)]])+'<p>'+(amount?amount>data.wallet?'Your balance will go below zero. Future fares will cover the difference.':'Pay the invoice from your earnings.':'The taxi is ready for the road.')+'</p>',actions,'Lilian Ngoyi Street   /   Workshop')
}
function inspection(){
  const total=driver.balance()
  const actions=[]
  if(total&&total<=data.wallet)actions.push(['Pay '+money(total),()=>{driver.pay();game.police.resolve(game,true);play()}])
  actions.push([total?'Accept tickets':'Continue',()=>{game.police.resolve(game,true);play()}],['Run away · R200',()=>{game.police.resolve(game,false);play()}])
  openPanel('inspection','JMPD roadblock',rows([['Vehicle inspection',game.damage>=50?'Unroadworthy':'Passed'],...data.fines.filter(t=>!t.paid).slice(-4).map(t=>[t.reason,money(t.amount)]),['All outstanding',money(total)],['Wallet',money(data.wallet)]])+'<p>Accept outstanding tickets to settle them later. Leaving the check early adds a R200 fine.</p>',actions,'Johannesburg   /   Traffic officer')
}
function tickets(){
  const total=driver.balance(),can=total&&data.wallet>=total
  openPanel('tickets','JMPD tickets',rows([['Wallet',money(data.wallet)],['Unpaid',money(total)],...data.fines.slice(-10).reverse().map(f=>[f.reason,(f.paid?'Paid · ':'')+money(f.amount)])])+'<p>'+(total&&!can?'Earn more fares to settle outstanding fines. ':!data.fines.length?'No offences recorded. ':'')+'All notices and fines are fictional game rules.</p>',[...(can?[['Pay '+money(total),()=>{driver.pay();tickets()}]]:[]),['Driver profile',career]],driver.id+'   /   Offences')
}
function career(){
  if(mode==='loading')return
  const calendar=season(boss.trips(),data.cleared)
  const d=driver.today(),trips=boss.trips(),active=mode==='driving'||mode==='paused'
  const actions=[[data.profile?'Edit profile':'Register driver',()=>register()],[bossTitle(),ownership],['Scoreboard',board],['JMPD tickets',tickets]]
  if(!active||(!game.hold&&!game.walker&&!game.washing&&!game.towing)){
    actions.push(['Taxi wash',()=>{if(active&&inWash(game))carWash();else routeTo(wash)}])
    actions.push(['Toyota Service',()=>{if(active&&inWorkshop(game))bay();else routeTo(workshop)}])
    if((data.damage||data.due)&&(!active||!inWorkshop(game)))actions.push(['Call a tow truck',()=>dispatch(false)])
  }
  if(!d.checked&&data.profile)actions.push(['Check in',()=>{driver.checkIn();career()}])
  actions.push([active?'Resume':'Done',dismiss])
  openPanel('profile',data.profile?.nickname||driver.id,
    '<div id="driverCode" class="eyebrow">'+driverCode()+'</div>'+
    '<button id="showAnalytics" hidden>Player analytics</button>'+
    rows([['Business',privateText(data.profile?.business)||'Register to name it'],['Operator',data.fleet.includes(selected)?privateText(data.profile?.business):employer],['Wallet',money(data.wallet)],['Today’s takings',money(d.gross)],['Costs & fines',money(d.cost)],['Today’s profit',money(driver.net())],['Outstanding tickets',money(driver.balance())],['Taxi condition',(100-data.damage)+'%'+(data.due?' · Service due':'')],['Completed trips',trips],['Career calendar','Month '+calendar.month+' · Day '+calendar.day],['Taxi strike',calendar.due?'In progress':calendar.next+' trips away'],['Taxis owned',data.fleet.length]])+
    '<p id="benefits">'+benefits()+'</p><p>Service, damage and fines count as costs when incurred. Cash leaves your wallet when paid. Progress saves on this device.</p>'+activityControl(data),actions,driver.id+'   /   '+(d.checked?'Checked in':'Off duty'))
  $('sharePlay').onchange=()=>{
    data.sharePlay=$('sharePlay').checked
    if(!data.sharePlay)playStats.reset()
    driver.save()
  }
  show('showAnalytics',!!identity?.admin)
  $('showAnalytics').onclick=()=>{if(identity?.admin)insights({openPanel,driver,career,dismiss,money})}
  verifyProfile()
}
function bossGarage(){
  if(!boss.status().patrol)return ownership()
  const actions=[]
  const launch=(style,wars)=>{
    const b=convoy(driver,identity,style,wars)
    if(b)start(false,b.target,false,null,null,b)
    else ownership()
  }
  for(const [style,name] of [['sedan','Executive saloon'],['suv','Presidential SUV']]){
    actions.push([name,()=>launch(style,false)])
    if((data.acquired?.length||0)<3)actions.push([name+' · Boss wars',()=>launch(style,true)])
  }
  actions.push(['Back',ownership])
  openPanel('bossGarage','Taxi Boss',rows([['Security','Two guards + SUV'],['Protection',identity?.admin?'Armoured · protected in rival encounters':'Standard'],['Businesses acquired',(data.acquired||[]).join(', ')||'None']])+
    '<p>Drive to each GPS stop and park to inspect the fleet. Step out to walk with your guards. Your taxis earn R55 each per completed shift when hired out.</p>'+
    '<p>Boss wars is optional. Fictional gunfire and off-screen deaths occur during disputes. Security responds automatically. Survive to inherit the rival fleet. An evacuation ends the patrol.</p>',actions,privateText(data.profile?.business)||'Fleet operations')
}
function ownership(){
  const {count,admin,eligible,licensed,patrol,serviceDue}=boss.status()
  if(!identity&&verifying){
    openPanel('empire','Taxi Boss','<p role="status">Checking your driver profile…</p>',[['Driver profile',career]],driver.id)
    return
  }
  let info=admin?'':'<div class="bossProgress"><b>'+count+' / '+tripTarget+' trips</b><i style="width:'+Math.min(100,count*100/tripTarget)+'%"></i></div>'
  info+=rows([['Owner’s licence',admin?'Active · Admin':licensed?'Licensed':money(licenceFee)],['Savings after bills',money(boss.funds())],['Fleet size',data.fleet.length]])
  const actions=[]
  if(patrol){
    if(mode==='paused'&&!game.free)info+='<p>Finish your shift or return to the main menu to launch a fleet patrol.</p>'
    else actions.push([admin?'Fleet patrol':'Taxi Boss · Fleet patrol',bossGarage])
  }
  if(!eligible)info+='<p>Finish '+(tripTarget-count)+' more six-stop trips to unlock your licence. Save your earnings to buy a minibus.</p>'
  else if(serviceDue)info+='<p>Visit Toyota Service before buying a licence or a taxi.</p>'
  else if(!licensed){
    info+='<p>Licence draw · 0.5% chance of a free licence per verified trip from trip '+tripTarget+'. '+(identity?.trips||0)+' verified.</p>'
    if(identity?.trips>=tripTarget&&identity.draw_at<identity.trips)actions.push(['Enter draw',licenceDraw])
    info+='<p>Once licensed, buy a taxi to stop paying rent on that model.</p>'
    if(boss.funds()>=licenceFee)actions.push(['Buy licence',()=>{boss.purchase('licence');ownership()}])
    else info+='<p>Save another '+money(licenceFee-boss.funds())+' for the licence.</p>'
  }else if(admin){
    info+='<p>Start a patrol with your security team or buy '+(data.fleet.length?'another':'your first')+' taxi. Each hired taxi earns R55 per completed shift.</p>'
    actions.push(['Buy a taxi',dealership])
  }else{
    info+='<p>Drive a taxi you own to save R90 per trip. Each other taxi earns R55 when you finish a shift. Select a model for a purchase quote.</p>'
    actions.push(...taxiOffers())
  }
  if(!identity)info+='<p>Offline · Reopen your driver profile to verify admin access.</p>'
  actions.push(['Driver profile',career])
  openPanel('empire',bossTitle(),info,actions,driver.id+'   /   '+(admin?'Admin':data.fleet.length?'Taxi owner':'Driver'))
}
function dealership(){
  const {eligible,licensed,serviceDue}=boss.status()
  if(!eligible||!licensed||serviceDue)return ownership()
  openPanel('dealership','Buy a taxi',rows([['Savings after bills',money(boss.funds())],['Fleet size',data.fleet.length]])+
    '<p>Select a model to review the purchase.</p>',[...taxiOffers(),['Back',ownership]],'Taxi Boss   /   Dealership')
}
function taxiOffers(){
  const {admin}=boss.status()
  return Object.entries(taxiNames).map(([k,name])=>[name.replace('Toyota ','')+(admin?'\n'+money(prices[k]):' · '+data.fleet.filter(id=>id===k).length),()=>{
    const ok=boss.funds()>=prices[k]
    const quote=rows([['Purchase price',money(prices[k])],['Savings after bills',money(boss.funds())]])+
      (ok?'':'<p>Save another '+money(prices[k]-boss.funds())+' to buy this taxi.</p>')
    const options=[['Back',admin?dealership:ownership]]
    if(ok)options.unshift(['Buy taxi',()=>{boss.purchase(k);ownership()}])
    openPanel('buy',name,quote,options,'Taxi Boss   /   Dealership')
  }])
}
function board(){
  if(mode==='loading')return
  scoreboard({openPanel,driver,career,dismiss,money,sent})
}
function graphicsNote(){
  const fps=graphics==='Auto'&&world.budget.fps?' · '+Math.round(world.budget.fps)+' FPS':''
  const size=canvas.width+' × '+canvas.height
  return size+fps+' · '+(graphics==='Auto'?'Adapts to frame rate':graphics==='Performance'?'Lower graphics load':'Maximum detail')
}
function takeBreak(){
  if(mode!=='driving'&&mode!=='paused')return
  if(!requestBreak(game)){
    showBreak()
    if(mode==='paused')play()
    return
  }
  const place=beginBreak(game)
  show('rest',false)
  const started=Date.now()
  openPanel('rest','On a break','<div class="breakTime"><svg><use href="#clock"/></svg><output id="restClock">0:00</output></div><p>Your shift clock is stopped. Your route, fares and passengers stay with you.</p>'+
    rows([['Passengers on board',passengerCount(game)],['Shift earnings',money(game.earnings)],['Next',game.hold?'Finish boarding':game.target.name]]),
    [['Resume shift',play]],place+'   /   '+clockText(game.minutes))
  const out=$('restClock')
  const timer=setInterval(()=>{
    if(panel!=='rest'||!out.isConnected){clearInterval(timer);return}
    out.textContent=clock(Math.floor((Date.now()-started)/1000))
  },1000)
}
function showBreak(){
  const choice=breakChoice(game)
  show('rest',!!choice)
  if(choice)set('rest',(touch()?'':'T  ·  ')+choice)
}
function cabinMenu(){
  const options=[{code:'mix',name:'All 11 languages'},...cabinLanguages]
  const current=options.find(o=>o.code===voices.language)||options[0]
  openPanel('cabinPanel','Cabin voices',
    '<p>Meet Sibusiso Dlamini, your isiZulu-speaking driver from Durban. He now drives the Bree–MTN route in Jozi.</p>'+
    '<p>Conversations start once passengers are seated. Choose a language or let the cabin rotate through all eleven.</p>'+
    '<div class="languages">'+options.map(o=>'<button type="button" data-lang="'+o.code+'" aria-pressed="'+(o===current)+'">'+o.name+'</button>').join('')+'</div>'+
    '<p class="voiceNote">Local device voices where available. Offline speech is synthetic and pronunciation varies.</p>',
    [['Resume',play],['English subtitles · '+(voices.translate?'On':'Off'),()=>{voices.translate=!voices.translate;store('voiceTranslation',voices.translate?'on':'off');cabinMenu()}]],
    'Sibusiso Dlamini   /   Johannesburg')
  for(const b of dialog.querySelectorAll('[data-lang]'))b.onclick=()=>{
    voices.language=b.dataset.lang;store('voiceLanguage',voices.language)
    if(voices.language==='mix')voices.next=0
    voices.due=1
    for(const k of dialog.querySelectorAll('[data-lang]'))k.setAttribute('aria-pressed',String(k===b))
  }
}
function weatherMenu(){
  openPanel('weatherPanel','Weather',
    '<p>Choose the weather for this drive. Shallow pooling is limited to the curb near Bree Taxi Rank and does not change grip or close roads.</p>'+
    '<div class="languages">'+weatherModes.map(name=>
      '<button type="button" data-weather="'+name+'" aria-pressed="'+(weatherMode===name)+'">'+weatherLabel[name]+'</button>'
    ).join('')+'</div>',
    [['Resume',play],['Back to pause',pauseMenu]],'Johannesburg  /  Weather')
  const options=dialog.querySelectorAll('[data-weather]')
  for(const button of options)button.onclick=()=>{
    weatherMode=button.dataset.weather
    game.weather.setMode(weatherMode,game.time)
    for(const option of options)option.setAttribute('aria-pressed',String(option===button))
  }
}
function pause(){
  if(mode==='driving')pauseMenu()
}
function pauseMenu(){
  if(game.towing||game.washing)return openPanel('pause','Paused','<p>'+ (game.towing?'Roadside recovery':'Taxi wash')+' in progress</p>',[['Resume',play]])
  openPanel('pause',game.free?'Free roam':'Shift paused','<p>'+game.target.name+'  ·  '+clockText(game.minutes)+'  ·  '+money(data.wallet)+' in wallet</p><p id="graphicsNote">'+graphicsNote()+'</p>',[
    ['Resume',play],...(game.convoy?[["Resume fleet route",()=>routeTo(game.convoy.target)],['Boss garage',bossGarage]]:[]),...(breakChoice(game)?[[breakChoice(game),takeBreak]]:[]),['Driver profile',career],['Scoreboard',board],['Graphics · '+graphics,cycleGraphics],['Weather · '+weatherLabel[weatherMode],weatherMenu],['Sound system',musicPanel],['Cabin voices',cabinMenu],
    ...(!game.hold&&!game.walker?[[game.damage?'Repair or tow':'Toyota Service',()=>game.damage?breakdown():routeTo(workshop)],['Taxi wash',()=>routeTo(wash)],['Change taxi',garage],['Shift time',shiftTime],['Destinations',roamMenu],['Reset taxi',()=>{reset();play()}]]:[]),
    ...(!game.walker?[['Photo mode',photoMode]]:[]),...(game.free?[['Return to studio',()=>{goHome();sesStudio.open()}]]:[]),['Route map',routeMap],['How to play',help],[game.free?'Start shift':'Restart shift',()=>start()],['Main menu',goHome]
  ],game.roam?'Johannesburg':'Stop '+(game.index+1)+' of '+stops.length)
}
function finish(){
  playStats.flush(game,'finished')
  const record=game.earnings>best
  best=Math.max(best,game.earnings);store('best',best)
  mode='done';clearInput();voices.stop();audio.active(false);stereo.active(false);audio.finish()
  const g=game,net=g.earnings+g.rivalCash-g.cost
  const details=[['Passengers delivered',g.delivered],['Roadside pickups',g.streetTotal],['Marshal reports',g.reports],['On-time stops',g.onTime+' / 6'],['Fares & bonuses',money(g.earnings)],['Taxi Wars',money(g.rivalCash)],['Rental',money(g.rent)],['Other operating costs',money(g.cost-g.rent-serviceFee)],['Service due',money(serviceFee)],['Shift profit',money(net)],['Other fleet income',money(g.fleetIncome)],['Daily profit',money(driver.net())]]
  openPanel('complete','Shift complete',rows(details)+'<p id="scoreState">Saving shift…</p>',[['Toyota Service',maintenance],['Scoreboard',board],['Taxi Boss',ownership],['Main menu',goHome]],(record?'Personal best':'Bree Taxi Rank')+'   /   '+boss.trips()+' trips')
  const el=$('scoreState')
  sent=(async()=>{
    try{
      const {token}=await g.run
      const receipt=await league('finish',{token,key:data.key,pax:g.delivered,street:g.streetTotal,cost:g.cost,bonus:g.onTime,rival:g.rivalCash,clean:g.hits===0&&!g.fees,seconds:Math.floor(g.time)})
      if(receipt.bonus>0){
        data.wallet+=receipt.bonus;driver.today().gross+=receipt.bonus;driver.save()
        el.textContent='Admin bonus +'+money(receipt.bonus)+' · 100× profit '+money(net+receipt.bonus)+'. Weekly table uses standard profit.'
      }else el.textContent='Added to the weekly table. Service the taxi before your next shift.'
      verifyProfile()
    }catch{el.textContent='Saved on this device. City score was not submitted.'}
  })()
}
function reset(){game.reset();world.cameraYaw=null}
let dragPhoto=null,queuedShot=0
function redrawPhoto(){
  if(queuedShot||!world?.photo)return
  queuedShot=requestAnimationFrame(()=>{queuedShot=0;if(world.photo)world.draw(game,0)})
}
function photoMode(){
  if(!world||!game||mode==='photo'||game.walker||game.washing||game.towing)return
  dialog.close();clearInput();voices.stop();audio.active(false);stereo.active(false)
  playStats.flush(game,'paused')
  panel='';mode='photo'
  world.photo=selected==='taxi'?{angle:heroAngle,height:1.33,zoom:1.36}:{angle:26*Math.PI/180,height:1.89,zoom:1}
  document.body.classList.add('shoot')
  show('photo',true);show('tools',false);show('hud',false);show('cockpit',false)
  set('photoModel',taxiNames[selected]);set('photoHint','Drag to rotate')
  world.resize();redrawPhoto()
}
function exitPhoto(){
  if(!world?.photo)return
  world.photo=null;dragPhoto=null
  document.body.classList.remove('shoot')
  show('photo',false);show('tools',true);show('cockpit',world.view===2)
  world.resize();world.draw(game,0);play()
}
function zoomPhoto(factor){
  if(world?.photo){world.photo.zoom=clamp(world.photo.zoom*factor,.57,2.15);redrawPhoto()}
}
$('zoomIn').onclick=()=>zoomPhoto(1.125)
$('zoomOut').onclick=()=>zoomPhoto(1/1.125)
$('photoExit').onclick=exitPhoto
$('saveShot').onclick=()=>{
  // Read the render surface in this frame, before WebGL clears the buffer.
  const prev=world.profile,model=taxiNames[selected].split(' ')[1]
  try{
    world.profile='High';world.resize();world.draw(game,0)
    canvas.toBlob(blob=>{
      if(!blob){set('photoHint','No image available');return}
      const a=document.createElement('a'),url=URL.createObjectURL(blob)
      a.download='Jozi-'+model+'-'+Date.now()+'.png';a.href=url;a.click()
      setTimeout(()=>URL.revokeObjectURL(url),30000)
    },'image/png')
  }finally{world.profile=prev;world.resize();redrawPhoto()}
}
let dragDrive=null
function canDragDrive(){
  return mode==='driving'&&world&&world.view!==2&&game&&
    !game.walker&&!game.hold&&!game.towing&&!game.washing
}
canvas.onpointerdown=e=>{
  if(e.button!==0)return
  if(world?.photo){
    canvas.setPointerCapture(e.pointerId)
    dragPhoto={id:e.pointerId,x:e.clientX,y:e.clientY,angle:world.photo.angle,height:world.photo.height}
  }else if(e.pointerType==='mouse'&&canDragDrive()){
    canvas.setPointerCapture(e.pointerId)
    dragDrive={id:e.pointerId,x:e.clientX,yaw:world.mouseOrbit||0}
  }
}
canvas.onpointermove=e=>{
  if(dragPhoto?.id===e.pointerId&&world?.photo){
    world.photo.angle=dragPhoto.angle-6*(e.clientX-dragPhoto.x)/world.viewWidth
    world.photo.height=clamp(dragPhoto.height+8*(e.clientY-dragPhoto.y)/world.viewHeight,.48,8.5)
    redrawPhoto()
  }else if(dragDrive?.id===e.pointerId&&canDragDrive()){
    world.mouseOrbit=dragDrive.yaw-6*(e.clientX-dragDrive.x)/Math.max(320,world.viewWidth)
  }
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(dragPhoto?.id===e.pointerId)dragPhoto=null
  if(dragDrive?.id===e.pointerId)dragDrive=null
}
canvas.ondblclick=()=>{if(canDragDrive())world.mouseOrbit=0}
canvas.onwheel=e=>{if(world?.photo){e.preventDefault();zoomPhoto(e.deltaY<0?1.07:1/1.07)}}
function camera(){
  world.view=(world.view+1)%3;world.cameraYaw=null;world.mouseOrbit=0
  notify(['Chase camera','Wide camera','Driver view'][world.view],1.25)
}
function event(e){
  if(e.name==='strikeEnd'){strikeEnd();return}
  if(e.name==='rival'){
    if(e.horn&&audio.c&&!muted&&audio.running)audio.blast(audio.c.currentTime,1.055,.125,-.43,.39)
    if(e.clip)voices.street(e.clip,e.text)
    else notify(e.text,2.7)
  }
  if(e.name==='rivalBonus'){
    game.rivalCash+=e.amount
    data.wallet+=e.amount;driver.today().gross+=e.amount
    driver.save();notify(e.text,3)
  }
  if(e.name==='street'){
    audio.stop(true)
    if(!e.wrong)notify('One aboard · '+e.place+' · R18 on arrival',3)
  }
  if(e.name==='report'){
    game.rivals.fault('Marshal report')
    game.fees+=e.fee
    notify('Marshal · Wrong route on '+e.road+' · −'+money(e.fee),4.5)
  }
  if(e.name==='ticket')game.fees+=e.amount
  if(e.name==='towing'){towArrived();return}
  if(e.name==='washing'){
    data.dirt=0;driver.save();notify('Wash complete  ·  Reverse out of the bay',3)
    if(!game.free)game.explore(null)
    return
  }
  if(e.name==='finish')boss.settle(game)
  driver.account(game,e)
  if(e.name==='ticket')notify('JMPD  ·  '+e.reason+'  '+money(e.amount),3.5)
  if(e.name==='police')notify(e.text,3)
  if(e.name==='marshal'){voices.marshal(e.clip,e.text,e.road);if(muted)caption('Marshal · '+e.road,e.text,4.2)}
  if(e.name==='slide'||e.name==='latch')audio.slide(e.name==='latch')
  if(e.name==='crash'){audio.crash(e.strength);notify(game.damage+'% damage · '+(e.insured?'Insurance is towing the other vehicle':'Tap condition to tow or repair'),3)}
  if(e.name==='recover')notify('Taxi back on the road',1.4)
  if(e.name==='stop'){
    offerBreak(game,e)
    audio.stop(e.add>0)
    let a=[e.off?e.off+' off':'',e.add?e.add+' aboard':'',e.fare?'+'+money(e.fare):'',e.onTime?'On time':'Late'].filter(Boolean)
    if(!game.events.some(note=>note.name==='rivalBonus'))notify(a.join('   ·   '),3)
  }
  if(e.name==='finish')finish()
}
function hud(v){
  const {p,target:t,nav:r,near,hold}=game
  showBreak()
  const w=game.walker,busy=!!(game.towing||game.washing)
  const status=game.rivals.message||game.rivals.challenge
  const police=game.police.siren
  const alert=game.strike?'Taxi strike · Ranks closed':police?'JMPD · Patrol nearby':game.rivals.message?status:status?'Taxi Wars · '+status:''
  show('challenge',!!alert&&!w&&!busy&&!hold)
  if(alert)set('challenge',alert)
  $('challenge').classList.toggle('police',!!police)
  show('foot',!hold&&!busy)
  show('condition',!busy)
  set('foot',w?'Enter taxi':'Exit taxi')
  show('instruments',!w);show('run',!!w)
  show('driveTips',!w);show('walkTips',!!w)
  document.querySelector('[data-drive="horn"]').hidden=!!w
  if($('pedals').classList.contains('walking')!==!!w){
    $('pedals').classList.toggle('walking',!!w)
    document.querySelector('[data-drive="up"]').textContent=w?'Walk':'Gas'
    document.querySelector('[data-drive="down"]').textContent=w?'Back':'Brake'
  }
  show('view',!w&&!busy)
  const hail=game.nearbyHail()
  const ready=!w&&hail?.ready&&!game.police?.prompt
  show('pickup',!!ready)
  if(ready){
    const wrong=game.patrol.wrongRoute(game)
    $('pickup').classList.toggle('penalty',wrong)
    set('pickup',(touch()?'':'X  ·  ')+(wrong?'Pick up off route · −R60':'Pick up · R18'))
  }
  if(w){
    const time=clockText(game.minutes)
    if(game.roam)set('time',time)
    set('stage','On foot · '+time);set('stopName','Parked taxi')
    set('length',Math.round(dist(w,p))+' m away');set('turnDist','Walk');icon($('turn'),'pin')
    set('roadName','On foot')
    show('dialogue',false);show('marker',false)
    set('msg',canEnter(game)?'Press E or tap Enter taxi':'Walk back to your taxi to drive')
    $('prompt').querySelector('i').style.width='0%'
    show('prompt',true);show('toast',game.time<toastUntil)
    if(game.time>=nextGps){gps(ctx,game);nextGps=game.time+.055}
    return
  }
  const speed=Math.round(Math.abs(p.v)*3.6),meters=dist(p,t)
  const dir=instructions(p,r)
  set('speed',speed);set('gear',p.v<-.2?'R':speed<1?'N':'D'+(1+[6.6,12.3,18.6,25.7].filter(u=>p.v>u).length))
  $('arc').style.strokeDasharray=Math.min(100,100*speed/(3.6*topSpeed))+' 101'
  set('time',game.roam?clockText(game.minutes):clock(game.left<0?Math.floor(game.left):Math.ceil(game.left)));$('timer').classList.toggle('late',!game.roam&&game.left<10)
  const {off,add,queue}=game.service
  const n=passengerCount(game)
  set('pax',n);set('cash',money(data.wallet))
  set('roadName',r.street);set('stage',game.convoy?(game.convoy.wars?'Boss wars':'Fleet patrol'):game.roam?'Free roam':(game.index+1)+'/6  ·  '+clockText(game.minutes)+(peak(game.minutes)?'  ·  Rush':''))
  set('stopName',t.name)
  set('status',game.convoy?(game.convoy.armoured?'Armoured':'Security escort'):(100-game.damage)+'% taxi'+(data.due?' · Service':driver.balance()?' · '+money(driver.balance()):''))
  $('status').classList.toggle('urgent',game.damage>=50||data.due||!!driver.balance())
  const task=game.convoy&&game.roam===game.convoy.target?'Park to inspect':game.roam?'Tap map to reroute':off&&add?off+' off  ·  '+add+' on':add?'Pick up '+add:'Drop off '+off
  set('length',(dir.action==='stop'||near?'':Math.round(r.len)+' m  ·  ')+task+(queue>add?' · '+queue+' waiting':''))
  icon($('turn'),near?'pin':dir.action==='stop'?(meters<45?'pin':'go'):dir.action==='uturn'?'uturn':dir.action==='straight'?'go':'bend')
  $('turn').querySelector('svg').style.transform=dir.action==='left'?'scaleX(-1)':''
  set('turnDist',near?'Stop':dir.d<=7?'Now':Math.round(dir.d)+' m')
  let visible=!hold&&!busy&&meters>11&&meters<175&&v.z>0&&v.z<1&&Math.abs(v.x)<.96&&v.y>-.4
  show('marker',visible)
  if(visible){
    $('marker').style.left=(v.x*.5+.5)*100+'%'
    $('marker').style.top=clamp(.5-v.y*.5,.30,.68)*100+'%'
    set('markerLabel',Math.round(meters)+' m')
  }
  if(game.time>=nextGps){gps(ctx,game);nextGps=game.time+.055}
  let msg=''
  if(game.towing)msg=providers[game.provider].name+(game.roadside?' · Repairing taxi':' · Collecting taxi')
  else if(game.washing)msg='Taxi wash · '+Math.ceil(game.washing)+' s'
  else if(game.hold){
    const a=game.visit
    msg=hold>=a.latch&&add?'Taking seats':hold<a.approach?'Passenger approaching':hold<a.open?'Door opening':hold<a.board?'Getting off  ·  '+(game.board-n)+' / '+off:hold<a.close?'Boarding  ·  '+(n-game.board+off)+' / '+add:'Door closing'
  }
  else if(game.police?.prompt)msg=game.police.prompt
  else if(game.strike&&meters<21)msg=game.strike.wait?'Checking in · '+Math.max(1,Math.ceil(4-game.strike.wait))+' s':'Stop at the rank to check in'
  else if(game.wrongSide)msg='Turn to face '+(t.z>0?'west':'east')+' at the kerb'
  else if(game.roam===wash&&meters<15)msg='Stop in the wash bay'
  else if(game.roam===workshop&&meters<15)msg=inWorkshop(game)?'Stop for service':'Pull into the Toyota service bay'
  else if(!game.started)msg=touch()?'Hold Gas to drive':'Press W or ↑ to start driving'
  else if(near&&game.convoy&&game.roam===game.convoy.target)msg=game.convoy.stage==='drive'?'Stop for fleet patrol':'Security on site'
  else if(near)msg=game.roam?'You’ve arrived  ·  Tap map for destinations':'Brake and hold to stop'
  else if(ready)msg='Going to '+stops[game.index].name
  else if(hail&&hail.meters<33)msg=(hail.kerb?'Brake for commuter':'Pull over on the left')+' · '+hail.meters+' m'
  else if(game.patrol?.warning)msg='Marshal  ·  Return to the yellow route'
  else if(meters<Math.max(26,p.v*p.v/19+10)&&dir.action!=='uturn')msg='Brake for the yellow zone'
  else if(dir.action==='uturn')msg='Turn around when clear'
  else if(dir.action!=='straight'&&dir.action!=='stop'&&dir.d<30)msg='Turn '+dir.action+(dir.d<8?' now':' in '+Math.round(dir.d)+' m')
  show('prompt',!!msg)
  if(msg){set('msg',msg);$('prompt').querySelector('i').style.width=Math.min(100,busy?(1-(game.towing||game.washing)/5)*100:hold/game.visit.end*100)+'%'}
  show('toast',game.time<toastUntil)
  show('dialogue',game.time<captionUntil&&!hold)
}
let nextDraw=0,nextHud=0,previous=null
const oldPose={x:0,z:0,yaw:0}
const oldWalk={walker:null,x:0,y:0,z:0,yaw:0,phase:0,turn:0,run:0,motion:0,age:0}
function schedule(){
  cancelAnimationFrame(nextDraw)
  if(world.cpu){
    clearTimeout(cpuTimer)
    cpuTimer=setTimeout(()=>frame(performance.now()),Math.max(5,1000/32-(performance.now()-last)))
  }else nextDraw=requestAnimationFrame(frame)
}
let cpuTimer=0
function frame(now){
  now=performance.now()
  if(mode!=='driving')return
  // Limit catch-up work after a stall. Keep the same fixed collision
  // step at 30, 60 and 120 Hz and interpolate between completed poses.
  const frameSeconds=Math.max(0,(now-last)*.001);last=now
  const dt=Math.min(frameSeconds,world.cpu?.20:.13333)
  acc+=dt
  let takeRest=false
  while(acc>=1/60){
    const p=game.p
    oldPose.x=p.x;oldPose.z=p.z;oldPose.yaw=p.yaw
    previous=oldPose
    const w=oldWalk.walker=game.walker
    if(w){
      oldWalk.x=w.x;oldWalk.y=w.y;oldWalk.z=w.z;oldWalk.yaw=w.yaw
      oldWalk.phase=w.phase;oldWalk.turn=w.turn;oldWalk.run=w.run
      oldWalk.motion=w.motion;oldWalk.age=w.age
    }
    game.tick(1/60,keys);acc-=1/60
    if(updateBreak(game)){takeRest=true;acc=0;break}
  }
  if(game.convoy){
    game.convoy.tick(game,(msg,seconds,conflict)=>{
      notify(msg,seconds)
      if(conflict&&audio.c&&audio.running&&!audio.muted){
        for(const delay of [0,.16,.52,1.1,1.31]){
          const t=audio.c.currentTime+delay
          audio.burst(t,.002,.23,.43,audio.filter(audio.city,'bandpass',1180,1.3))
          audio.tone(t,160,56,.15,.23,audio.city,'triangle',.002)
        }
      }
    })
    if(game.convoy.stage==='evacuated'){
      goHome()
      openPanel('evacuation','Security evacuation','<p>Your guards took you to safety. You keep your fleet.</p>',[['Boss garage',bossGarage],['Main menu',goHome]])
      return
    }
  }
  playStats.update(game)
  picket(game,dt)
  for(let e of game.events)event(e)
  game.events.length=0
  if(mode!=='driving')return
  if(game.police.checking){inspection();return}
  if(takeRest){hud(world.draw(game,0));takeBreak();return}
  if(Math.abs(game.dirt-(data.dirt??.12))>.018){data.dirt=game.dirt;driver.save()}
  const mobile=!(game.walker||game.washing||game.towing||game.hold)
  if(!inWash(game))game.atWash=false
  else if(mobile&&!game.atWash&&Math.abs(game.p.v)<1.45){
    game.atWash=true;game.p.v=0;carWash();return
  }
  if(!inWorkshop(game))game.atBay=false
  else if(mobile&&!game.atBay&&Math.abs(game.p.v)<1.45&&!game.hold){
    game.atBay=true;game.p.v=0;bay();return
  }
  voices.tick(game,dt)
  audio.siren(game.police.siren,game.walker||game.p,dt)
  const inCab=world.view===2&&!game.hold&&!game.walker&&!game.washing&&!game.towing
  audio.update(dt,game.p.v,game.p.throttle,game.p.braking,game.p.steer,clamp(world.active.size/20,.25,1),selected,inCab,game.walker?dist(game.p,game.walker):0,voices.speaking)
  stereo.update(game.p,world.active,world.view===2)
  $('radio').classList.toggle('playing',stereo.playing&&!muted)
  if(graphics==='Auto'&&world.budget.sample(frameSeconds))world.resize()
  const point=world.present(game,dt,previous,acc*60,oldWalk)
  if(now>=nextHud){
    hud(point)
    nextHud=now+(compact?32:22)
  }
  show('cockpit',inCab);document.body.classList.toggle('cab',inCab)
  if(inCab)cockpit(game.p,world.viewWidth,world.viewHeight,audio.motor?.rpm)
  if(mode==='driving')schedule()
}
async function fullscreen(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
    else if(document.documentElement.webkitRequestFullscreen)document.documentElement.webkitRequestFullscreen()
  }catch{show('fullscreen',false)}
}
if(!document.fullscreenEnabled&&!document.documentElement.webkitRequestFullscreen)show('fullscreen',false)
document.addEventListener('fullscreenchange',()=>{icon($('fullscreen'),document.fullscreenElement?'exitfull':'full');$('fullscreen').setAttribute('aria-label',document.fullscreenElement?'Exit full screen':'Full screen')})
$('minus').onclick=()=>volume(-1);$('plus').onclick=()=>volume(1)
$('shiftTime').onclick=shiftTime;$('career').onclick=career
$('status').onclick=()=>game.damage?breakdown():career
$('foot').onclick=foot
verifyProfile()
function pickup(){
  if(mode!=='driving'||game.police?.prompt)return
  if(game.collect()){clearInput();show('pickup',false);nextGps=0}
  else if(!game.hold)notify(game.free?'Start a shift to collect commuters':game.board>=14?'Taxi full':'Stop beside a waving commuter on the left')
}
$('pickup').onclick=pickup;$('rest').onclick=takeBreak
$('table').onclick=board;$('roam').onclick=roamMenu
set('period',shifts[period].title)
$('garage').onclick=garage;$('radio').onclick=musicPanel
$('start').onclick=start;$('help').onclick=help;$('pauseBtn').onclick=pause;$('mini').onclick=routeMap;$('routePreview').onclick=routeMap
$('view').onclick=camera;$('sound').onclick=()=>{audio.unlock();sound(!muted);audio.click()}
$('fullscreen').onclick=fullscreen;$('close').onclick=dismiss
dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()})
function toggle(key,on){keys[key]=on;if(key==='horn')audio.horn(on)}
addEventListener('keydown',e=>{
  if(document.body.classList.contains('inspecting'))return
  if(dialog.open||mode==='loading'||e.ctrlKey||e.metaKey||e.altKey)return
  if(mode==='photo'){
    const p=world.photo
    if(!e.repeat&&(e.code==='KeyV'||e.code==='Escape'))return exitPhoto()
    if(e.code==='ArrowLeft'||e.code==='ArrowRight')p.angle+=e.code==='ArrowLeft'?-.09:.09
    if(e.code==='ArrowUp'||e.code==='ArrowDown')p.height=clamp(p.height+(e.code==='ArrowUp'?.32:-.32),.48,8.5)
    if(e.code==='Minus'||e.code==='Equal')zoomPhoto(e.code==='Equal'?1.07:1/1.07)
    redrawPhoto();return
  }
  if(mode==='driving'&&!e.repeat&&e.code==='KeyV')return photoMode()
  if(!e.repeat&&e.code==='KeyG')return garage()
  if(!e.repeat&&e.code==='KeyB')return musicPanel()
  if(mode==='driving'&&!e.repeat&&e.code==='KeyN'){
    if(muted)sound(false)
    if(!stereo.volume)stereo.configure({volume:.65})
    stereo.next();notify(stereo.title);return
  }
  if(e.code==='KeyM'&&!e.repeat)$('sound').click()
  if(e.code==='KeyF'&&!e.repeat)fullscreen()
  if(mode!=='driving')return
  if(['Equal','NumpadAdd','Minus','NumpadSubtract'].includes(e.code)){
    e.preventDefault();volume(e.code==='Equal'||e.code==='NumpadAdd'?1:-1);return
  }
  if(keymap[e.code]){
    e.preventDefault()
    if(!e.repeat)toggle(keymap[e.code],true)
    return
  }
  if(e.repeat)return
  if(e.code==='Tab'){e.preventDefault();routeMap()}
  if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();pause()}
  if(e.code==='KeyT'&&breakChoice(game))return takeBreak()
  if(e.code==='KeyX')return pickup()
  if(e.code==='KeyL')return board()
  if(e.code==='KeyE')foot()
  if(e.code==='KeyC'&&!game.walker)camera()
  if(e.code==='KeyR')reset()
})
addEventListener('keyup',e=>{if(keymap[e.code])toggle(keymap[e.code],false)})
const releaseSteering=steerPad($('steering'),keys,()=>!!game?.walker)
const pedals=new Map()
document.querySelectorAll('#pedals [data-drive]').forEach(b=>{
  b.onpointerdown=e=>{
    if(mode!=='driving')return
    e.preventDefault();b.setPointerCapture(e.pointerId);pedals.set(e.pointerId,b)
    toggle(b.dataset.drive,true);b.classList.add('held')
  }
  b.onlostpointercapture=b.onpointerup=b.onpointercancel=e=>{
    if(!pedals.delete(e.pointerId)||Array.from(pedals.values()).includes(b))return
    toggle(b.dataset.drive,false);b.classList.remove('held')
  }
  b.oncontextmenu=e=>e.preventDefault()
})
addEventListener('pagehide',()=>{if(mode==='driving')playStats.flush(game,'paused')})
addEventListener('blur',()=>{clearInput();if(mode==='driving')pause()})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&mode==='driving')pause()
  if(panel==='stereo')stereo.active(!document.hidden)
})
let layoutFrame
function layoutChanged(){
  cancelAnimationFrame(layoutFrame)
  layoutFrame=requestAnimationFrame(()=>{
    if(mode==='home')fitTitle()
    if(world){world.resize();redrawPhoto()}
  })
}
addEventListener('resize',layoutChanged)
if(typeof ResizeObserver!=='undefined')new ResizeObserver(layoutChanged).observe(document.body)

// The inspection branch starts in the studio. A test drive is an ordinary
// free-roam session at Bree using the same vehicle and chosen fitment.
const sesStudio=mountInspection({
  initial:kit('taxi'),menu:fitTitle,
  drive:({rim,drop,night})=>{
    data.fitments.taxi={rim,drop};driver.save();saveTaxi('taxi')
    period=night?3:1;set('period',shifts[period].title)
    start(false,stops[2],false,null,stops[5])
  }
})
$('sesReturn').onclick=()=>sesStudio.open()
