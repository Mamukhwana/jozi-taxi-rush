// Playwright regression on a temporary browser profile and in-memory D1 fixture.
// No network requests leave the browser. Run with Node 24 and Playwright.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite')
const root=path.resolve(__dirname,'../dist')
;(async()=>{
const worker=(await import(path.join(root,'_worker.js'))).default
const db=new DatabaseSync(':memory:')
const env={MAGEZA:{prepare(sql){
 const stmt=db.prepare(sql)
 return {run:()=>stmt.run(),bind(...a){return {first:()=>stmt.get(...a),all:()=>({results:stmt.all(...a)}),run:()=>({meta:stmt.run(...a)})}}}
},batch:q=>q.forEach(s=>s.run())}}
const origin='http://localhost:8300',key=crypto.randomUUID()
const call=body=>worker.fetch(new Request(origin+'/api/mageza',{method:'POST',headers:{'Content-Type':'application/json',origin},body:JSON.stringify(body)}),env)
await call({key,action:'register',nickname:'Test Driver',business:'Egoli Transit'})
db.prepare("UPDATE drivers SET admin=1").run()
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']})
try{
const p=await b.newPage({viewport:{width:1100,height:768},deviceScaleFactor:2})
const errors=[]
p.on('pageerror',err=>{errors.push(err.message);console.log(err.message.slice(0,160))})
p.setDefaultTimeout(45000)
let release
const wait=new Promise(r=>release=r)
await p.route('**/*',async route=>{
 const req=route.request(),url=new URL(req.url())
 if(url.origin!==origin)return route.abort()
 if(url.pathname==='/api/mageza'){
  const payload=req.postDataJSON()
  if(payload.action==='identity')await wait
  const res=await call(payload)
  return route.fulfill({body:await res.text(),contentType:'application/json',status:res.status})
 }
 const local=path.join(root,url.pathname==='/'?'index.html':url.pathname)
 if(!local.startsWith(root+'/')||!fs.existsSync(local))return route.fulfill({status:404})
 return route.fulfill({path:local})
})
await p.addInitScript(key=>{
 if(!localStorage.getItem('jozi-career'))localStorage.setItem('jozi-career',JSON.stringify({key,wallet:37430,fines:[],damage:0,dents:[],due:false,days:{'2026-12-13':{gross:0,cost:0,trips:4,checked:true}},entries:[],km:0,fleet:[]}))
},key)
const panel=()=>p.locator('#dialog').innerText()
const press=async t=>p.locator('#actions button').filter({hasText:t}).click()
const get=async id=>p.locator('#'+id).click()
await p.goto(origin,{waitUntil:'domcontentloaded'})
await get('sesMenu');await get('career');await get('bossLink')
assert.match(await panel(),/Checking your driver profile/i)
release()
await p.getByText('Fleet patrol',{exact:true}).waitFor()
assert.match(await panel(),/active · admin/i)
assert.match(await panel(),/37[\s,]?430/)
assert.doesNotMatch(await panel(),/50 trips|46 more|2[\s,]?500|draw/i)
if(process.env.SHOTS)await p.locator('dialog').screenshot({path:process.env.SHOTS+'/admin.png'})
await press('Fleet patrol')
assert.match(await panel(),/armoured/i)
await press('Back')
await press('Buy a taxi')
assert.equal(await p.locator('#actions button').count(),9)
await p.setViewportSize({width:390,height:844})
if(process.env.SHOTS)await p.locator('dialog').screenshot({path:process.env.SHOTS+'/shop.png'})
await press('Ses’fikile')
await press('Buy taxi')
assert.match(await panel(),/another taxi/i)
assert.match(await panel(),/24[\s,]?930/)
const save=await p.evaluate(()=>JSON.parse(localStorage.getItem('jozi-career')))
assert.equal(save.wallet,24930);assert.equal(save.days['2026-12-13'].trips,4);assert.deepEqual(save.fleet,['taxi'])
assert.ok(!save.licensed&&!save.admin)
await press('Driver profile')
await p.locator('#bossLink').filter({hasText:/^Taxi Boss$/}).waitFor()
await get('bossLink')
if(process.env.SHOTS)await p.locator('dialog').screenshot({path:process.env.SHOTS+'/mobile.png'})
db.prepare("UPDATE drivers SET admin=0").run()
await press('Driver profile')
await p.locator('#bossLink').filter({hasText:/Road to Taxi Boss/}).waitFor()
await get('bossLink')
assert.match(await panel(),/4 \/ 50 trips/)
assert.match(await panel(),/46 more/)
assert.deepEqual(errors,[])
console.log('PASS')
}finally{await b.close()}
})().catch(e=>{console.log(e.stack.slice(0,650));process.exitCode=1})
