import {league} from './career.js'
import {taxiNames} from './variants.js'

const modes={shift:'On shift',roam:'Free roam',walk:'On foot',strike:'Strike',paused:'Paused',finished:'Finished'}
const pageSize=6
const whole=new Intl.NumberFormat('en-ZA',{maximumFractionDigits:0})
const count=n=>Number.isFinite(n)?whole.format(n):'—'
const date=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'Africa/Johannesburg'})
const clock=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Africa/Johannesburg'})
const dayName=s=>date.format(new Date(s+'T12:00:00Z'))
const stamp=ms=>ms>0?date.format(ms)+' · '+clock.format(ms)+' SAST':'—'
const taxi=id=>Object.hasOwn(taxiNames,id)?taxiNames[id]:'Unspecified taxi'
function duration(seconds){
  if(!Number.isFinite(seconds))return '—'
  const s=Math.max(0,Math.floor(seconds))
  if(s<60)return s+'s'
  const h=Math.floor(s/3600),m=Math.floor(s/60)%60
  return h?count(h)+'h'+(m?' '+m+'m':''):m+'m'
}
function el(tag,content='',cls=''){
  const o=document.createElement(tag)
  if(cls)o.className=cls
  if(content!=='')o.textContent=content
  return o
}
function button(label,cls,action){
  const b=el('button',label,cls)
  b.type='button';b.onclick=action
  return b
}
function picker(label,pairs,value,onchange){
  const s=el('select')
  s.setAttribute('aria-label',label)
  for(const [key,title] of pairs){
    const opt=el('option',title)
    opt.value=key;s.append(opt)
  }
  s.value=value;s.onchange=()=>onchange(s.value)
  return s
}
function pressed(b,on){b.setAttribute('aria-pressed',String(on))}
function stat(label,value){
  const item=el('div','','ix-stat')
  item.append(el('span',label),el('strong',value))
  return item
}

// Only this fixed shell is passed to the shared dialog. The response is
// displayed through DOM text nodes, including driver names and taxi labels.
const shell=`<div id="ix">
  <div class="ix-top">
    <div class="spans" role="group" aria-label="Activity period in South Africa">
      <button data-days="1">Today</button><button data-days="7">7 days</button><button data-days="30">30 days</button>
    </div>
    <button id="ix-refresh"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10a8 8 0 1 0-1 6M20 4v6h-6"/></svg>Refresh</button>
  </div>
  <div id="ix-note" role="status"></div>
  <div id="ix-ready" hidden>
    <div id="ix-totals"></div>
    <div id="ix-tabs" role="group" aria-label="Analytics view"><button>Overview</button><button>Drivers</button></div>
    <div id="ix-area"></div>
    <div class="ix-foot">Play stats cover drivers who share activity. Active means playing in the last 90 seconds. Trips, riders and profit include all scores submitted since release within the selected dates.</div>
  </div>
</div>`

export function insights({openPanel,driver,career,dismiss,money}){
  openPanel('insights','Player analytics',shell,[['Driver profile',career],['Close',dismiss]],'Admin   /   Johannesburg')
  const root=document.getElementById('ix')
  const find=id=>root.querySelector('#ix-'+id)
  const ready=find('ready'),area=find('area'),note=find('note'),refresh=find('refresh')
  const periods=[...root.querySelectorAll('[data-days]')],tabs=[...find('tabs').children]
  const rand=n=>Number.isFinite(n)?money(n):'—'
  let days=7,request=0,snapshot,drivers=false,metric='players',expanded=false
  let query='',status='',vehicle='',sort='lastSeen',page=0

  function plot(container){
    const rows=snapshot.daily
    const heading=el('div','','ix-heading'),detail=el('div','','ix-caption')
    detail.setAttribute('aria-live','polite')
    const bars=el('div','','ix-bars'),axis=el('div','','ix-axis')
    const choices=picker('Daily metric',[['players','Players'],['seconds','Play time']],metric,v=>{metric=v;draw()})
    heading.append(el('h3','Daily activity'),choices)
    container.append(heading,detail,bars,axis)
    if(!rows.length){detail.textContent='No activity recorded.';return}
    function draw(){
      const max=Math.max(1,...rows.map(r=>r[metric]))
      bars.replaceChildren();axis.replaceChildren()
      function select(i){
        const r=rows[i]
        detail.textContent=dayName(r.day)+'   ·   '+count(r.players)+(r.players===1?' player':' players')+'   ·   '+duration(r.seconds)
        Array.from(bars.children).forEach((b,j)=>pressed(b,i===j))
      }
      for(const [i,r] of rows.entries()){
        const bar=button('','ix-bar',()=>select(i))
        const mark=el('i')
        mark.style.height=100*Math.max(0,r[metric])/max+'%'
        mark.hidden=!(r[metric]>0)
        bar.append(mark)
        const label=dayName(r.day)+' · '+count(r.players)+' players · '+duration(r.seconds)
        bar.title=label;bar.setAttribute('aria-label',label)
        bar.onfocus=()=>select(i)
        bar.onpointerenter=e=>{if(e.pointerType==='mouse')select(i)}
        bars.append(bar)
      }
      if(rows.length>1)for(const i of [0,Math.floor(rows.length/2),rows.length-1])axis.append(el('span',dayName(rows[i].day)))
      else axis.append(el('span','Today'))
      select(rows.length-1)
    }
    draw()
  }

  function popular(container){
    const heading=el('div','','ix-heading')
    const models=[...snapshot.models].sort((a,b)=>b.sessions-a.sessions)
    heading.append(el('h3','Sessions by taxi'))
    if(models.length>4){
      const more=button('','ix-link',()=>{expanded=!expanded;draw()})
      heading.append(more)
    }
    const list=el('div','','ix-models')
    container.append(heading,list)
    function draw(){
      list.replaceChildren()
      if(models.length>4){
        heading.lastChild.textContent=expanded?'Top four':'All '+models.length
        heading.lastChild.setAttribute('aria-expanded',String(expanded))
      }
      if(!models.length){list.append(el('div','No sessions recorded.','ix-empty'));return}
      const max=Math.max(1,models[0].sessions)
      for(const m of models.slice(0,expanded?models.length:4)){
        const line=el('div','','ix-model')
        const mark=el('i')
        mark.style.width=Math.max(0,m.sessions)/max*100+'%'
        line.append(el('span',taxi(m.model)),el('b',count(m.sessions)),mark)
        list.append(line)
      }
    }
    draw()
  }

  function overview(){
    const wrap=el('div','','ix-breakdown')
    const chart=el('section'),models=el('section')
    plot(chart);popular(models)
    wrap.append(chart,models)
    const summary=el('div','','ix-summary'),s=snapshot
    summary.append(stat('Returned on 2+ days',days===1?'—':count(s.returning)),
      stat('Roadside pickups',count(s.street)),stat('Crashes',count(s.crashes)),
      stat('Trips completed',count(s.trips)),stat('Riders delivered',count(s.riders)),stat('Trip profit',rand(s.profit)))
    area.append(wrap,summary)
  }

  function directory(){
    const filters=el('div','','ix-filters'),list=el('div','','ix-drivers')
    const result=el('div','','ix-caption'),nav=el('div','','ix-pager')
    result.setAttribute('role','status')
    const search=el('input')
    search.type='search';search.placeholder='Find a driver';search.value=query
    search.setAttribute('aria-label','Search by driver name or number')
    const reset=()=>{page=0;draw()}
    search.oninput=()=>{query=search.value;reset()}
    const activity=picker('Player status',[['','All statuses'],['active','Active now'],...Object.entries(modes)],status,v=>{status=v;reset()})
    const model=picker('Last taxi',[['','All taxis'],...Object.entries(taxiNames)],vehicle,v=>{vehicle=v;reset()})
    const order=picker('Sort drivers',[['lastSeen','Most recent'],['seconds','Most play time'],['sessions','Most sessions'],['profit','Highest profit'],['trips','Most trips']],sort,v=>{sort=v;reset()})
    filters.append(search,activity,model,order)
    const prev=button('Previous','',()=>{page--;draw()}),next=button('Next','',()=>{page++;draw()}),index=el('span')
    nav.append(prev,index,next)
    area.append(filters,result,list,nav)
    function draw(){
      const term=query.trim().toLowerCase()
      const all=snapshot.drivers.slice(0,100)
      const filtered=all.filter(d=>String(d.name).toLowerCase().includes(term)
        &&(!vehicle||d.model===vehicle)&&(!status||(status==='active'?d.active===1:d.mode===status)))
        .sort((a,b)=>b[sort]-a[sort]||b.lastSeen-a.lastSeen)
      const n=filtered.length,total=Math.ceil(n/pageSize)
      page=Math.max(0,Math.min(page,total-1))
      const start=page*pageSize
      result.textContent=n+' of '+all.length+' recent drivers · Latest 100 only'
      list.replaceChildren()
      if(!n)list.append(el('div',all.length?'No matching drivers. Try changing the filters.':'No recent drivers in this period.','ix-empty'))
      for(const d of filtered.slice(start,start+pageSize)){
        const row=el('div','','ix-entry')
        const details=el('div','','ix-profile')
        details.hidden=true
        const toggle=button('','ix-driver',()=>{
          details.hidden=!details.hidden
          toggle.setAttribute('aria-expanded',String(!details.hidden))
        })
        toggle.setAttribute('aria-expanded','false')
        const name=el('span','','ix-name')
        const mode=Object.hasOwn(modes,d.mode)?modes[d.mode]:'Unknown'
        name.append(el('b',d.name),el('span',mode+' · '+taxi(d.model)))
        const active=d.active===1
        const when=el('span',active?'Active now':stamp(d.lastSeen).replace(' SAST',''),active?'ix-active':'')
        const time=el('span',duration(d.seconds),'ix-time')
        time.title='Play time'
        toggle.append(name,when,time,el('i'))
        details.append(el('div','Last seen  ·  '+stamp(d.lastSeen),'ix-seen'),
          stat('Sessions',count(d.sessions)),stat('Play time',duration(d.seconds)),stat('Pickups',count(d.street)),
          stat('Crashes',count(d.crashes)),stat('Trips',count(d.trips)),stat('Riders',count(d.riders)),stat('Profit',rand(d.profit)))
        row.append(toggle,details);list.append(row)
      }
      nav.hidden=total<2;prev.disabled=page===0;next.disabled=page+1>=total
      index.textContent='Page '+(page+1)+' of '+total
    }
    draw()
  }

  function view(showDrivers){
    drivers=showDrivers
    pressed(tabs[0],!drivers);pressed(tabs[1],drivers)
    area.replaceChildren()
    if(drivers)directory();else overview()
  }

  async function load(range){
    days=range
    const id=++request
    periods.forEach(b=>pressed(b,Number(b.dataset.days)===days))
    note.textContent='Loading activity…';ready.hidden=true;refresh.disabled=true
    let s
    try{
      s=await league('insights',{key:driver.d.key,days})
      if(!s||s.days!==days||!Number.isFinite(s.asOf)||![s.models,s.daily,s.drivers].every(Array.isArray))throw Error()
      if(!root.isConnected||request!==id)return
      snapshot=s
      note.textContent='Updated '+stamp(s.asOf)
      const now=button('','ix-stat ix-now',()=>{
        status='active';query=vehicle='';page=0;view(true)
      })
      now.append(el('span','Active now'),el('strong',count(s.active)))
      find('totals').replaceChildren(now,stat('Players',count(s.players)),stat('Sessions',count(s.sessions)),stat('Play time',duration(s.seconds)))
      view(drivers)
      ready.hidden=false
    }catch{
      if(!root.isConnected||request!==id)return
      snapshot=null;area.replaceChildren();find('totals').replaceChildren()
      note.textContent='Analytics unavailable. Check your admin access or connection and refresh.'
    }finally{
      if(request===id)refresh.disabled=false
    }
  }
  for(const b of periods)b.onclick=()=>{page=0;load(Number(b.dataset.days))}
  refresh.onclick=()=>load(days)
  tabs[0].onclick=()=>view(false)
  tabs[1].onclick=()=>{status='';page=0;view(true)}
  load(7)
}
