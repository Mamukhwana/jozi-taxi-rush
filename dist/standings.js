import {league,localDate} from './career.js'

const times={today:'Today',week:'This week',all:'All time'}
export function scoreboard({openPanel,driver,career,dismiss,money,sent}){
  const heading='<div class="spans">'+Object.entries(times).map(([id,name])=>'<button data-span="'+id+'">'+name+'</button>').join('')+'</div>'
  const place='<div id="myPlace" aria-live="polite"></div>'
  const table='<div id="scores"></div><p id="formula">Profit includes Taxi Wars wins and deducts costs. Admin bonuses and other taxis’ income stay off the board. New week every Monday at midnight SAST.</p>'
  openPanel('leader','Driver scoreboard',heading+place+table,[['Driver profile',career],['Close',dismiss]],'Best Mageza   /   '+driver.id)
  let request=0
  const scores=document.getElementById('scores'),placeText=document.getElementById('myPlace')
  const buttons=Array.from(document.querySelectorAll('[data-span]'))
  function elem(tag,value,cls=''){
    const el=document.createElement(tag)
    el.textContent=value;el.className=cls;return el
  }
  async function display(scope){
    const id=++request
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.span===scope))
    scores.replaceChildren()
    placeText.textContent='Checking city standings…'
    let list,online=true
    try{
      await sent
      list=(await league('table',{scope,key:driver.d.key})).results
      if(!Array.isArray(list))throw Error()
    }catch{
      online=false
      list=driver.d.entries.filter(e=>scope==='all'||(scope==='today'?e.day===localDate():e.week===localDate(Date.now(),true)))
        .sort((a,b)=>b.net-a.net).map((e,i)=>({name:'Shift · '+(e.day||e.week),rank:i+1,profit:e.net,passengers:e.pax,trips:1,clean:e.clean||0}))
    }
    if(request!==id||!scores.isConnected)return
    const mine=list.find(t=>t.mine)
    placeText.textContent=!online?'Offline · Saved trips on this device':mine?'Your rank  #'+mine.rank+'   ·   '+money(mine.profit)+' profit   ·   '+mine.ontime+' on-time stops':'Finish a shift at Bree to get ranked'
    const head=elem('div','','scoreLine scoreHead')
    for(const text of ['#','Driver','Trips','Riders','Clean','Profit'])head.append(elem('span',text))
    scores.append(head)
    if(!list.length)scores.append(elem('p','No completed trips yet for this period. The first place is open.','empty'))
    for(const r of list){
      const line=elem('div','',r.mine?'scoreLine mine':'scoreLine')
      line.append(elem('span',r.rank),elem('b',r.name),elem('span',r.trips),elem('span',r.passengers),elem('span',r.clean),elem('strong',money(r.profit)))
      scores.append(line)
    }
    scores.scrollTop=0
  }
  for(const b of buttons)b.onclick=()=>display(b.dataset.span)
  display('week')
}
