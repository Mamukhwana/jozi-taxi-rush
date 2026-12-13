// Requires Playwright. Set CHROMIUM_PATH for a non-default browser binary.
// Instrument a disposable copy only, and run the actual browser renderer.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {pathToFileURL}=require('node:url')
const {execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')
async function test(){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'jozi-impact-'))
 const dir=path.join(tmp,'dist'),pageFile=path.join(tmp,'test.html')
 let browser
 try{
  fs.cpSync(path.join(__dirname,'../dist'),dir,{recursive:true})
  fs.appendFileSync(path.join(dir,'game.js'),`
window.testImpact=()=>{
 const car=game.cars.all.find(c=>c.mesh&&!game.police.fleet.has(c))
 const start=game.time
 Object.assign(car,{x:game.p.x+4,z:game.p.z,yaw:game.p.yaw})
 game.hit(.9,car)
 const rows=[]
 for(const elapsed of [.01,1.6,5,8.1,10.5,14.4]){
  while(game.time<start+elapsed)game.tick(1/60,{})
  for(const e of game.events)event(e)
  game.events.length=0
  world.draw(game,.05)
  rows.push([game.claims.length,game.damage])
 }
 return rows
}
window.driveStatus=()=>[game.time,game.p.x]`)
  execFileSync(process.execPath,[path.join(__dirname,'ses-bundle.cjs'),pageFile],{env:{...process.env,SES_DIST:dir}})
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']})
  const p=await browser.newPage({viewport:{width:640,height:400}}),errors=[]
  p.setDefaultTimeout(180000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(pathToFileURL(pageFile).href)
  await p.click('#sesDrive')
  await p.waitForSelector('#pauseBtn:visible')
  const rows=await p.evaluate(()=>window.testImpact())
  assert.deepEqual(rows.map(r=>r[0]),[1,1,1,1,1,0])
  assert.ok(rows.every(r=>r[1]>0))
  const before=await p.evaluate(()=>window.driveStatus())
  await p.keyboard.down('w')
  await p.waitForFunction(([t,x])=>{const [now,pos]=window.driveStatus();return now>t&&pos>x+.1},before)
  await p.keyboard.up('w')
  assert.deepEqual(errors,[])
  console.log('Crash, recovery, release and resumed driving passed.')
 }finally{
  await browser?.close()
  fs.rmSync(tmp,{recursive:true,force:true})
 }
}
test().catch(e=>{console.error(String(e).slice(0,1000));process.exitCode=1})
