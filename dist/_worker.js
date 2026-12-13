// Only the anonymous driver ID and aggregated race statistics are published.
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
const fail=()=>reply({error:'Invalid shift'},400)
function monday(){
  const d=new Date(Date.now()+7200000)
  d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7)
  return d.toISOString().slice(0,10)
}
const today=()=>new Date(Date.now()+7200000).toISOString().slice(0,10)
async function rankings(db,scope,user=''){
  const date=today(),week=monday()
  const condition=scope==='today'?'WHERE d.day=?':scope==='all'?'WHERE ? IS NOT NULL':'WHERE s.week=?'
  const {results}=await db.prepare(`
    WITH drivers_total AS (
      SELECT s.driver AS id,s.name AS name,SUM(s.net) AS profit,SUM(s.passengers) AS passengers,
        COUNT(*) AS trips, COALESCE(SUM(d.punctual),0) AS ontime,
        COALESCE(SUM(d.rival),0) AS rivalry, COALESCE(SUM(d.clean),0) AS clean
      FROM scores s LEFT JOIN trip_details d ON s.token=d.token
      ${condition}
      GROUP BY s.driver,s.name
    ), standings AS (
      SELECT ROW_NUMBER() OVER(ORDER BY profit DESC,passengers DESC,clean DESC,name,id) AS rank,
             name,trips,passengers,profit,ontime,rivalry,clean,(id=?) AS mine
      FROM drivers_total
    )
    SELECT * FROM standings WHERE rank<=30 OR mine=1 ORDER BY rank
  `).bind(scope==='today'?date:week,user).all()
  return reply({week,date,results})
}
// Session telemetry is voluntary and separate from the public competition.
// An update replaces one cumulative row, even after a retransmission.
const dayAt=ms=>new Date(ms+7200000).toISOString().slice(0,10)
const dayMs=86400000
let swept=''
async function record(db,driver,info,now){
  const {session,seq,mode,model,seconds,street,crashes}=info
  if(typeof session!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(session)||
     !['shift','roam','walk','strike','paused','finished'].includes(mode)||
     !['taxi','commuter','hiacegl','quantumgl','quantumvx','impendulo','inyathi','siyaya'].includes(model)||
     ![seq,seconds,street,crashes].every(v=>Number.isInteger(v)&&v>=0&&v<=86400)||street>84||crashes>9999)return fail()
  const day=dayAt(now)
  if(swept!==day){
    await db.prepare('DELETE FROM activity WHERE day<?').bind(dayAt(now-29*dayMs)).run()
    swept=day
  }
  await db.prepare(`INSERT INTO activity(driver,session,day,seq,seen,mode,model,seconds,street,crashes)
    SELECT driver,?,?,?,?,?,?,?,?,? FROM drivers WHERE driver=?
    ON CONFLICT(driver,session,day) DO UPDATE SET seq=excluded.seq,seen=excluded.seen,
      mode=excluded.mode,model=excluded.model,seconds=excluded.seconds,street=excluded.street,crashes=excluded.crashes
    WHERE excluded.seq>activity.seq AND excluded.seconds>=activity.seconds
      AND excluded.street>=activity.street AND excluded.crashes>=activity.crashes`)
    .bind(session,day,seq,now,mode,model,seconds,street,crashes,driver).run()
  return reply({ok:true})
}
async function insights(db,driver,days,now){
  const user=await db.prepare('SELECT admin FROM drivers WHERE driver=?').bind(driver).first()
  if(user?.admin!==1)return reply({error:'Forbidden'},403)
  if(![1,7,30].includes(days))return fail()
  const start=dayAt(now-(days-1)*dayMs),live=now-90000
  const cohort=`WITH recent AS (
    SELECT *,row_number() OVER(PARTITION BY driver ORDER BY seen DESC,seq DESC,session) AS rn
    FROM activity WHERE day>=?
  ), players AS (
    SELECT driver,COUNT(*) sessions,COUNT(DISTINCT day) visits,SUM(seconds) seconds,
      SUM(street) street,SUM(crashes) crashes,MAX(seen) lastSeen,
      MAX(CASE WHEN rn=1 THEN model END) model,MAX(CASE WHEN rn=1 THEN mode END) mode,
      MAX(CASE WHEN rn=1 AND seen>=? AND mode NOT IN ('paused','finished') THEN 1 ELSE 0 END) active
    FROM recent GROUP BY driver
  )`
  const journeys=`SELECT s.driver,COUNT(*) trips,SUM(s.passengers) riders,SUM(s.net) profit
    FROM scores s JOIN trip_details d ON s.token=d.token WHERE d.day>=? GROUP BY s.driver`
  const [stats,scores,{results:drivers},{results:models},{results:activity}]=await Promise.all([
    db.prepare(cohort+` SELECT count(*) players,COALESCE(sum(visits>1),0) returningPlayers,
      COALESCE(sum(active),0) active,COALESCE(sum(sessions),0) sessions,COALESCE(sum(seconds),0) seconds,
      COALESCE(sum(street),0) street,COALESCE(sum(crashes),0) crashes FROM players`).bind(start,live).first(),
    db.prepare(`SELECT COALESCE(sum(trips),0) trips,COALESCE(sum(riders),0) riders,
      COALESCE(sum(profit),0) profit FROM (${journeys})`).bind(start).first(),
    db.prepare(cohort+`, journeys AS (${journeys})
      SELECT d.name,p.lastSeen,p.active,p.mode,p.model,p.sessions,p.seconds,p.street,p.crashes,
        COALESCE(j.trips,0) trips,COALESCE(j.riders,0) riders,COALESCE(j.profit,0) profit
      FROM players p JOIN drivers d ON d.driver=p.driver LEFT JOIN journeys j ON p.driver=j.driver
      ORDER BY p.lastSeen DESC,d.name LIMIT 100`).bind(start,live,start).all(),
    db.prepare('SELECT model,COUNT(*) sessions FROM activity WHERE day>=? GROUP BY model ORDER BY sessions DESC,model').bind(start).all(),
    db.prepare('SELECT day,COUNT(DISTINCT driver) players,SUM(seconds) seconds FROM activity WHERE day>=? GROUP BY day').bind(start).all()
  ])
  const daily=Array.from({length:days},(_,i)=>{
    const day=dayAt(now-(days-i-1)*dayMs)
    return activity.find(a=>a.day===day)||{day,players:0,seconds:0}
  })
  const {returningPlayers,...rest}=stats
  return reply({days,asOf:now,...rest,returning:returningPlayers,...scores,models,daily,drivers})
}

let ready
async function init(db){
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS activity(driver TEXT NOT NULL,session TEXT NOT NULL,day TEXT NOT NULL,seq INTEGER NOT NULL,seen INTEGER NOT NULL,mode TEXT NOT NULL,model TEXT NOT NULL,seconds INTEGER NOT NULL,street INTEGER NOT NULL,crashes INTEGER NOT NULL,PRIMARY KEY(driver,session,day))"),

    db.prepare("CREATE TABLE IF NOT EXISTS trip_details(token TEXT PRIMARY KEY, day TEXT NOT NULL, punctual INTEGER NOT NULL, clean INTEGER NOT NULL, rival INTEGER NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS drivers(driver TEXT PRIMARY KEY, name TEXT NOT NULL, ref TEXT UNIQUE NOT NULL, nickname TEXT, business TEXT, admin INTEGER NOT NULL DEFAULT 0, draw_at INTEGER DEFAULT 0, won INTEGER NOT NULL DEFAULT 0)"),
    db.prepare("CREATE TABLE IF NOT EXISTS runs(driver TEXT PRIMARY KEY, token TEXT NOT NULL, started INTEGER NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS scores(token TEXT PRIMARY KEY, driver TEXT NOT NULL, name TEXT NOT NULL, week TEXT NOT NULL, net INTEGER NOT NULL, passengers INTEGER NOT NULL)")
  ])
  await db.prepare("CREATE INDEX IF NOT EXISTS activity_period ON activity(day,driver)").run()
  await db.prepare("CREATE INDEX IF NOT EXISTS details_day ON trip_details(day)").run()
  await db.prepare("CREATE INDEX IF NOT EXISTS week_board ON scores(week,driver)").run()
}
async function league(req,db){
  if(!db)return reply({error:'Unavailable'},503)
  if(!ready){await init(db);ready=true}
  const week=monday()
  if(req.method==='GET')return rankings(db,new URL(req.url).searchParams.get('scope'))
  if(req.method!=='POST'||req.headers.get('origin')!==new URL(req.url).origin||!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>2048)return fail()
  const raw=await req.text()
  if(raw.length>2048)return fail()
  let info
  try{info=JSON.parse(raw)}catch{return fail()}
  if(typeof info?.key!=='string'||!/^[a-f0-9]{8}-[a-f0-9-]{27}$/.test(info.key))return fail()
  const driver=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(info.key))),v=>v.toString(16).padStart(2,'0')).join('')
  const name='Mageza '+(parseInt(info.key.slice(0,8),16)%900000+100000)
  const now=Date.now()
  if(info.action==='insights')return insights(db,driver,info.days,now)
  if(info.action==='activity')return record(db,driver,info,now)
  if(info.action==='table')return rankings(db,info.scope,driver)
  if(info.action==='identity'||info.action==='register'){
    const put=info.action==='register'
    const clean=v=>typeof v==='string'&&v.trim().length>=2&&v.length<=32&&!/[<>&"\x00-\x1f]/.test(v)
    if(put&&(!clean(info.nickname)||!clean(info.business)))return fail()
    const ref=crypto.randomUUID().split('-')[0].toUpperCase()
    if(put)await db.prepare("INSERT INTO drivers(driver,name,ref,nickname,business) VALUES(?,?,?,?,?) ON CONFLICT(driver) DO UPDATE SET nickname=excluded.nickname,business=excluded.business").bind(driver,name,ref,info.nickname.trim(),info.business.trim()).run()
    else await db.prepare("INSERT OR IGNORE INTO drivers(driver,name,ref) VALUES(?,?,?)").bind(driver,name,ref).run()
    const row=await db.prepare('SELECT name,ref,nickname,business,admin,won,draw_at FROM drivers WHERE driver=?').bind(driver).first()
    const {trips}=await db.prepare('SELECT count(*) trips FROM scores WHERE driver=?').bind(driver).first()
    return reply({...row,trips})
  }
  if(info.action==='draw'){
    const row=await db.prepare('SELECT admin,won,draw_at FROM drivers WHERE driver=?').bind(driver).first()
    if(!row)return fail()
    const {trips}=await db.prepare('SELECT count(*) trips FROM scores WHERE driver=?').bind(driver).first()
    if(trips<50||row.won||row.draw_at>=trips)return fail()
    // A 0.5% draw for employed drivers. The authorised admin has a 50% draw.
    const chance=row.admin?.5:.005
    const won=Number(crypto.getRandomValues(new Uint32Array(1))[0]/4294967296<chance)
    const changed=await db.prepare('UPDATE drivers SET draw_at=?,won=? WHERE driver=? AND draw_at<? AND won=0').bind(trips,won,driver,trips).run()
    return changed.meta.changes?reply({trips,won,chance}):fail()
  }
  if(info.action==='start'){
    const token=crypto.randomUUID()
    await db.prepare('INSERT OR REPLACE INTO runs(driver,token,started) VALUES(?,?,?)').bind(driver,token,now).run()
    return reply({token})
  }
  const {token,pax,bonus,cost,seconds,street=0}=info
  // A passenger can only alight once. Each of six legs holds 14.
  if(!Number.isInteger(street)||street<0||pax<19+street||pax>43+street||pax>84||seconds<105+street*4)return fail()
  if(info.action!=='finish'||typeof token!=='string'||token.length!==36||![pax,bonus,cost,seconds].every(Number.isInteger)||bonus<0||bonus>6||cost<65||cost>100000||seconds<105||seconds>86400)return fail()
  const rival=info.rival??0
  if(![0,45,75,90,120,150].includes(rival))return fail()
  const net=pax*18+bonus*15-cost+rival
  const result=await db.prepare('INSERT OR IGNORE INTO scores(token,driver,name,week,net,passengers) SELECT token,driver,?,?,?,? FROM runs WHERE driver=? AND token=? AND started BETWEEN ? AND ?')
    .bind(name,week,net,pax,driver,token,now-86400000,now-Math.max(100000,seconds*850)).run()
  if(!result.meta.changes)return fail()
  await db.prepare('INSERT OR IGNORE INTO trip_details(token,day,punctual,clean,rival) VALUES (?,?,?,?,?)')
    .bind(token,today(),bonus,info.clean===true?1:0,rival).run()
  const row=await db.prepare('SELECT admin FROM drivers WHERE driver=?').bind(driver).first()
  // Leaderboard results always use normal operating profit.
  return reply({name,net,week,bonus:row?.admin?99*Math.max(0,net):0})
}
export default {async fetch(request,env){
  if(new URL(request.url).pathname!=='/api/mageza')return env.ASSETS.fetch(request)
  try{return await league(request,env.MAGEZA)}catch{return reply({error:'Unavailable'},503)}
}}
