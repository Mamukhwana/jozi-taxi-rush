// All amounts are simulated rand. The driver reserves the cost of damage
// and fines immediately, even when the invoice is paid on a later day.
export const serviceFee=65
export const repairCost=d=>Math.ceil(d*3)
export function localDate(now=Date.now(),week=false){
  const d=new Date(now+7200000)
  if(week)d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7)
  return d.toISOString().slice(0,10)
}
export function makeDriver(read,store){
  let data
  try{data=JSON.parse(read('career'))}catch{}
  const d=data||{key:crypto.randomUUID(),wallet:250,fines:[],damage:0,dents:[],due:false,days:{},entries:[],km:0}
  const save=()=>store('career',JSON.stringify(d))
  const today=()=>d.days[localDate()]??={gross:0,cost:0,trips:0,checked:false}
  const charge=n=>{today().cost+=n}
  const week=()=>Object.entries(d.days).filter(([day])=>day>=localDate(Date.now(),true)).reduce((v,[,t])=>v+t.gross-t.cost,0)
  const balance=()=>d.fines.filter(f=>!f.paid).reduce((sum,f)=>sum+f.amount,0)
  const net=()=>today().gross-today().cost
  const service=()=>repairCost(d.damage)+(d.due?serviceFee:0)
  const id='Mageza '+(parseInt(d.key.slice(0,8),16)%900000+100000)
  function checkIn(){today().checked=true;save()}
  function pay(){
    const total=balance()
    if(!total||total>d.wallet)return false
    d.wallet-=total;d.fines.forEach(f=>f.paid=true);save();return true
  }
  function repair(g){
    const cost=service()
    d.wallet-=cost
    d.due=false;d.damage=0;d.dents=[]
    if(g){g.damage=0;g.dents=[]}
    save()
  }
  function account(g,e){
    if(e.name==='crash'){
      const bill=repairCost(g.damage)-repairCost(d.damage)
      d.damage=g.damage;d.dents=g.dents.slice()
      charge(bill);g.cost+=bill
    }else if(e.name==='stop'){
      d.wallet+=e.fare;today().gross+=e.fare
    }else if(e.name==='report'){
      d.wallet-=e.fee;charge(e.fee)
    }else if(e.name==='ticket'){
      d.fines.push({amount:e.amount,reason:e.reason,date:localDate()})
      charge(e.amount);g.cost+=e.amount
    }else if(e.name==='finish'){
      d.due=true;charge(serviceFee);g.cost+=serviceFee;today().trips++
      d.entries.unshift({day:localDate(),week:localDate(Date.now(),true),net:g.earnings+(g.rivalCash||0)-g.cost,pax:g.delivered,clean:Number(!g.hits&&!g.fees)})
      d.entries.length=Math.min(50,d.entries.length)
    }else return
    save()
  }
  save()
  return {d,id,today,week,net,balance,pay,repair,account,service,save,checkIn}
}
export async function league(action='board',info={}){
  const res=await fetch('/api/mageza',action==='board'?{cache:'no-store',signal:AbortSignal.timeout(6000)}:{
    method:'POST',keepalive:action==='activity',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...info}),signal:AbortSignal.timeout(8000)})
  if(!res.ok)throw Error('League offline')
  return res.json()
}

export const prices={taxi:12500,siyaya:7800,commuter:11900,hiacegl:13600,quantumgl:18100,quantumvx:22800,impendulo:10400,inyathi:8400}
export const licenceFee=2500,tripTarget=50,rental=90
// The role comes from the worker's current identity response only. Do not
// persist an admin licence in the local save or manufacture completed trips.
export const adminOwner=identity=>identity?.admin===1
export const canPatrol=(d,identity)=>adminOwner(identity)||!!(d.licensed&&d.fleet?.length)
export function empire(driver,getIdentity=()=>null){
  const {d,save,balance,service}=driver
  d.fleet??=[]
  const trips=()=>Object.values(d.days).reduce((a,b)=>a+b.trips,0)
  const funds=()=>d.wallet-balance()-service()
  function status(){
    const identity=getIdentity(),admin=adminOwner(identity),count=trips()
    return {count,admin,eligible:admin||count>=tripTarget,licensed:admin||!!d.licensed,
      patrol:canPatrol(d,identity),serviceDue:!!d.due||d.damage>=50}
  }
  function purchase(kind){
    const licence=kind==='licence'
    const {eligible,licensed,serviceDue}=status()
    if(!eligible||serviceDue)return false
    if(licence?licensed:!licensed||!Object.hasOwn(prices,kind))return false
    const cost=licence?licenceFee:prices[kind]
    if(funds()<cost)return false
    d.wallet-=cost
    if(licence)d.licensed=true
    else d.fleet.push(kind)
    save()
    return true
  }
  function settle(g){
    const own=d.fleet.includes(g.p.kind)
    const rent=own?0:rental
    const income=(d.fleet.length-Number(own))*55
    g.fleetIncome=income;g.rent=rent;g.cost+=rent
    d.wallet+=income-rent
    driver.today().cost+=rent
    driver.today().gross+=income
    save()
  }
  return {trips,funds,status,purchase,settle}
}
