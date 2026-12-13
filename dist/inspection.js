import {makeStudio,outdoor,heroAngle} from './garage.js'
import {loadFleet} from './fleet.js'
import {dropNames,rimNames} from './fitment.js'

const angles=[['Front ¾',heroAngle],['Front',Math.PI],['Left',-Math.PI/2],['Right',Math.PI/2],['Rear',0],['Rear ¾',.677],['Cabin',null]]
const icons={
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4L19 5"/>',
  moon:'<path d="M20.8 13.7A9 9 0 0 1 10.3 3.2a9 9 0 1 0 10.5 10.5Z"/>',
  next:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
  cube:'<path d="M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5m-9 5v10"/>',
  door:'<rect x="3" y="3" width="14" height="18" rx="1.4"/><path d="M3 11h14M6 14v2m15-11v14"/>',
  photo:'<rect x="2" y="4" width="20" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 4-4 3 3 5-6 6 6"/>',
  rotate:'<path d="M9 14 6 17l3 3M7 17c11 2 18-4 13-8-4-4-20-2-17 4"/>',
  plus:'<path d="M5 12h14m-7-7v14"/>',minus:'<path d="M5 12h14"/>',
  reset:'<path d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/>',
  menu:'<path d="M4 5h16M4 12h16M4 19h16"/>'
}
const icon=n=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[n]+'</svg>'
const pressed=(b,value)=>b.setAttribute('aria-pressed',String(!!value))
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v))
const choice=(key,str,dict)=>Object.entries(dict).map(([k,label],i)=>
  '<button data-'+key+'="'+k+'">'+(str?'<i style="background-position:'+i%2*100+'% '+(i>1?100:0)+'%"></i>':'')+label+'</button>').join('')

export function mountInspection({drive,menu,initial}){
  const root=document.createElement('section')
  root.id='ses';root.setAttribute('aria-label','Toyota Ses’fikile studio')
  root.innerHTML=`
    <header>
      <button id="sesMenu" aria-label="Game menu" title="Game menu">${icon('menu')}</button>
      <div class="sesName"><strong>SES’FIKILE</strong><small>TOYOTA QUANTUM &nbsp; / &nbsp; 16 SEATS</small></div>
      <div class="sesSwitch sesMode"><button id="ses3D">${icon('cube')} 3D</button><button id="sesConcept">${icon('photo')} Concept</button></div>
      <div class="sesSwitch sesLight"><button id="sesDay" title="Day" aria-label="Day">${icon('sun')}<span>Day</span></button><button id="sesNight" title="Night" aria-label="Night">${icon('moon')}<span>Night</span></button></div>
      <button id="sesDrive" disabled>Test drive ${icon('next')}</button>
    </header>
    <div id="sesStage">
      <canvas id="sesCar" tabindex="0" aria-label="Drag or press arrow keys to orbit the taxi. Scroll to zoom. Home resets the view."></canvas>
      <div id="sesPhoto" hidden><div role="img" aria-label="Approved design at factory ride height"></div></div>
      <div id="sesLoad" role="status">Loading Ses’fikile…</div>
      <div id="sesOptions">
        <button id="sesSeat" hidden>Second row</button>
        <button id="sesDoor">${icon('door')}<span>Open door</span></button>
        <div id="sesZoom"><button id="sesOut" title="Zoom out" aria-label="Zoom out">${icon('minus')}</button><button id="sesReset" title="Reset view" aria-label="Reset view">${icon('reset')}</button><button id="sesIn" title="Zoom in" aria-label="Zoom in">${icon('plus')}</button></div>
      </div>
      <div id="sesHint">${icon('rotate')} Drag to rotate</div>
    </div>
    <nav class="sesViews" aria-label="Camera angle">${angles.map(([name],i)=>'<button data-view="'+i+'">'+name+'</button>').join('')}</nav>
    <footer>
      <div class="sesRims"><div class="sesLabel">Rims</div><div role="group" aria-label="Rims">${choice('wheel',true,rimNames)}</div></div>
      <div class="sesDrop"><div class="sesLabel">Ride height</div><div role="group" aria-label="Ride height">${choice('height',false,dropNames)}</div></div>
    </footer>`
  document.body.appendChild(root)
  const get=id=>root.querySelector('#ses'+id)
  const stage=get('Stage'),canvas=get('Car')
  const props={rim:initial.rim,drop:initial.drop}
  let studio,raf=0,settle,anim=0,drag,button=0,angle=angles[0][1],pitch=0,pan=0,tilt=0,zoom=1
  let row=1,opened=false,door=0,concept=false,night=false
  const views=[...root.querySelectorAll('[data-view]')]
  const list=[...root.querySelectorAll('[data-wheel],[data-height]')]
  const photo=get('Photo'),hint=get('Hint')
  const reference=new URL('./look-a.webp',import.meta.url).href
  const approved=new URL('./ses-chrome.webp',import.meta.url).href
  function update(){
    const cabin=button===6
    for(const b of list){
      const {wheel,height}=b.dataset
      const active=wheel?props.rim===wheel:props.drop===height
      pressed(b,active)
      if(active&&wheel&&concept){
        const i=Object.keys(rimNames).indexOf(wheel)
        const uploaded=wheel==='mesh'
        photo.firstElementChild.style.backgroundImage='url("'+(uploaded?approved:reference)+'")'
        photo.firstElementChild.style.backgroundSize=uploaded?'100% 100%':'200% 200%'
        photo.firstElementChild.style.aspectRatio=uploaded?'1344/858':'1.5'
        photo.firstElementChild.style.backgroundPosition=i%2*100+'% '+(i>1?100:0)+'%'
      }
    }
    pressed(get('Day'),!night);pressed(get('Night'),night)
    pressed(get('3D'),!concept);pressed(get('Concept'),concept)
    pressed(get('Door'),opened)
    get('Door').querySelector('span').textContent=opened?'Close door':'Open door'
    get('Seat').hidden=!cabin;get('Zoom').hidden=cabin
    get('Seat').textContent=row===2?'Front row':'Second row'
    get('In').disabled=zoom>=2.05||cabin;get('Out').disabled=zoom<=.83||cabin
    photo.hidden=!concept;get('Options').hidden=concept
    canvas.style.visibility=concept?'hidden':'visible'
    views.forEach((b,i)=>pressed(b,!concept&&button===i))
    hint.innerHTML=concept?'Approved concept · Factory height':icon('rotate')+(cabin?'Drag to look around':'Drag to rotate')
  }
  function draw(high){
    raf=0
    if(root.hidden||concept||!studio)return
    const aspect=stage.clientWidth/Math.max(1,stage.clientHeight)
    studio.draw('taxi',angle,high,props,pitch,{aspect,night,door,cabin:button===6?row:0,pan,tilt,zoom,margin:aspect>1.18&&aspect<2.05?.048:.012})
  }
  function render(fast=false){
    clearTimeout(settle)
    cancelAnimationFrame(raf)
    if(root.hidden||!studio)return
    raf=requestAnimationFrame(()=>draw(!fast))
    if(fast)settle=setTimeout(()=>render(),145)
  }
  function refresh(fast=false){update();render(fast)}
  function select(index,show=true){
    concept=false;button=index;angle=angles[index][1]??angles[0][1]
    pitch=pan=tilt=0;zoom=1;row=1
    if(show)refresh()
  }
  function close(){
    clearTimeout(settle);cancelAnimationFrame(raf);cancelAnimationFrame(anim)
    door=opened?1:0;drag=null;root.hidden=true
    document.body.classList.remove('inspecting')
  }
  function open(){
    root.hidden=false;document.body.classList.add('inspecting');refresh()
  }
  get('Drive').onclick=()=>{close();drive({...props,night})}
  get('Menu').onclick=()=>{close();menu()}
  get('3D').onclick=()=>{concept=false;refresh()}
  get('Concept').onclick=()=>{concept=true;refresh()}
  get('Day').onclick=()=>{concept=night=false;refresh()}
  get('Night').onclick=()=>{concept=false;night=true;refresh()}
  get('Seat').onclick=()=>{row=3-row;pan=tilt=0;refresh()}
  get('Door').onclick=()=>{
    opened=!opened
    if(opened&&(Math.sin(angle)>-.52||button===6||zoom>1.21))select(2,false)
    const from=door,target=opened?1:0
    const duration=studio?.gl&&!matchMedia('(prefers-reduced-motion: reduce)').matches?640:0
    cancelAnimationFrame(anim);update()
    const start=performance.now()
    function step(t){
      const x=duration?clamp((t-start)/duration,0,1):1
      door=from+(target-from)*x
      if(x<1){draw(false);anim=requestAnimationFrame(step)}
      else render()
    }
    step(start)
  }
  for(const [i,b] of views.entries())b.onclick=()=>select(i)
  for(const b of list)b.onclick=()=>{
    const {wheel,height}=b.dataset
    if(wheel)props.rim=wheel
    else{props.drop=height;concept=false}
    if(button===6&&!concept)select(0,false)
    refresh()
  }
  function magnify(v){
    if(button===6||concept)return
    zoom=clamp(zoom*v,.83,2.05);refresh(true)
  }
  get('In').onclick=()=>magnify(1.18);get('Out').onclick=()=>magnify(1/1.18)
  get('Reset').onclick=()=>select(0)
  canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0011))}
  function orbit(x,y){
    if(button===6){pan=clamp(pan+x*1.8,-1.65,1.5);tilt=clamp(tilt+y,-.54,.55)}
    else{angle-=x*5.1;pitch=clamp(pitch+y*.77,-.082,.55);button=-1}
    views.forEach((b,i)=>pressed(b,button===i));render(true)
  }
  canvas.onpointerdown=e=>{
    if(drag)return
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return
    orbit((e.clientX-drag.x)/canvas.clientWidth,(e.clientY-drag.y)/canvas.clientHeight)
    drag.x=e.clientX;drag.y=e.clientY
  }
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
    if(drag?.id===e.pointerId){drag=null;render()}
  }
  canvas.onkeydown=e=>{
    const delta={ArrowLeft:[.03,0],ArrowRight:[-.03,0],ArrowUp:[0,.055],ArrowDown:[0,-.055]}
    if(e.key==='Home')select(0)
    else if(delta[e.key])orbit(...delta[e.key])
    else return
    e.preventDefault()
  }
  const resize=()=>{if(!root.hidden)render(true)}
  if(typeof ResizeObserver==='function')new ResizeObserver(resize).observe(stage)
  else addEventListener('resize',resize)
  open()
  Promise.all([outdoor,loadFleet()]).then(()=>{
    studio=makeStudio(canvas);draw(true)
    get('Drive').disabled=false;get('Load').hidden=true
  }).catch(error=>{
    console.error(error)
    get('Load').textContent='3D preview unavailable. Open the menu to play.'
  })
  return {open}
}
