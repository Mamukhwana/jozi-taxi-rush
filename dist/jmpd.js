// Fictional in-game notices. Book the offence once and let the shift's
// accounts screen handle settlement. Never deduct fares from the simulation.
import * as T from './three.module.js'
import {dist,HALF,lights,nodes} from './roads.js'
import {specialPatrol} from './patrol.js'
import {darkness} from './time.js'
import {createLife} from './life.js'
import {Batch} from './street.js'

const site=Object.freeze({x:670,z:-5.6})
const signals=nodes.filter(n=>n.edges.length>=3)
const ticket=(game,amount,reason)=>game.events.push({name:'ticket',amount,reason})

export class Enforcement {
  constructor(){
    this.checkpoint=site
    this.prompt='';this.checking=false;this.cleared=false;this.ran=false
    this.still=0;this.fast=0;this.recover=0;this.speedNotice=false
    this.previous=null;this.lastPass=-Infinity
    this.units=[];this.siren=null;this.fleet=new Map();this.respondUntil=0
  }
  // Assign existing drivers to beats rather than introducing a separate
  // stream of cars. The same lane, traffic lights and collisions apply.
  assign(game){
    const cars=game.cars,all=cars.all,p=game.p
    const drivers=new Set(all)
    const first=this.cars!==cars
    for(const [car,u] of this.fleet)if(first||!drivers.has(car)){
      // Traffic recycles drivers. Return the original collision envelope
      // when their beat ends and the private car rejoins the street.
      if(Number.isFinite(u.length))car.length=u.length
      this.fleet.delete(car)
    }
    this.cars=cars;this.minute=cars.minute;this.count=all.length
    const available=c=>!this.fleet.has(c)&&!['taxi','siyaya'].includes(c.kind)
        &&c!==game.rivals?.opponent&&c!==game.rivals?.driver
    const enroll=car=>{
      if(!car)return
      this.fleet.set(car,{id:car.id,car,beacons:true,siren:false,length:car.length})
      if(Number.isFinite(car.length))car.length=4.24
    }
    // A visible marked car on the opening street at both starts, even in
    // the sparse pre-dawn fleet. Keep its identity for its full circuit.
    if(first){
      const ahead=all.filter(c=>available(c)&&dist(c,p)<116)
      const sn=Math.sin(p.yaw),cs=Math.cos(p.yaw)
      const score=c=>{
        const x=c.x-p.x,z=c.z-p.z,f=x*sn-z*cs
        return Math.abs(f-27)+Math.abs(x*cs+z*sn)*4+(f<12?180:0)+(c.model==='polo'?0:9)
      }
      ahead.sort((a,b)=>score(a)-score(b))
      enroll(ahead[0])
    }
    // Keep assignments when density changes. New patrols enter outside
    // the active view, so a visible private car never changes its livery.
    const cells=new Map(),size=193
    for(const car of this.fleet.keys())cells.set(Math.floor(car.x/size)+','+Math.floor(car.z/size),null)
    for(const c of all){
      if(!available(c)||!first&&dist(c,p)<210)continue
      if(c.kind!=='hatch'&&c.kind!=='sedan')continue
      const i=Math.floor(c.x/size),j=Math.floor(c.z/size),key=i+','+j
      const previous=cells.get(key)
      if(previous===null)continue
      const score=Math.hypot(c.x-(i+.5)*size,c.z-(j+.5)*size)+(c.model==='polo'?0:44)
      if(!previous||score<previous.score)cells.set(key,{car:c,score})
    }
    const max=64
    for(const v of cells.values()){
      if(this.fleet.size>=max)break
      if(!v)continue
      let nearby=false
      for(const c of this.fleet.keys())if(dist(c,v.car)<122){nearby=true;break}
      if(!nearby)enroll(v.car)
    }
  }
  patrols(game){
    const cars=game.cars
    if(!cars?.all)return
    if(this.cars!==cars||this.count!==cars.all.length||this.minute!==cars.minute)this.assign(game)
    const p=game.walker||game.p
    this.units.length=0
    let nearest=null
    for(const u of this.fleet.values()){
      const car=u.car
      u.x=car.x;u.z=car.z;u.yaw=car.yaw;u.speed=car.v;u.braking=car.braking
      u.siren=false
      u.distance=Math.hypot(p.x-u.x,p.z-u.z)
      if(u.distance<=242)this.units.push(u)
      if(!nearest||u.distance<nearest.distance)nearest=u
    }
    // Dispatch the closest unit. Give the current responder priority at
    // a junction, preventing the sound source jumping between two cars.
    const previous=this.siren
    this.siren=null
    if(!game.done&&game.time<this.respondUntil&&nearest){
      const keep=previous&&this.fleet.has(previous.car)&&previous.distance<nearest.distance+29
      this.siren=keep?previous:nearest
      this.siren.siren=true
    }
  }
  dispatch(game,seconds){
    this.respondUntil=Math.max(this.respondUntil,game.time+seconds)
    this.patrols(game)
  }
  resolve(game,accepted){
    if(!this.checking||this.cleared)return
    this.checking=false
    this.release(game,accepted)
  }
  release(game,accepted){
    this.cleared=true;this.ran=!accepted;this.prompt=''
    if(!accepted){
      ticket(game,200,'Failed to stop at roadblock')
      this.dispatch(game,16)
    }
    else game.events.push({name:'police',text:'JMPD check complete. You can go.'})
  }
  traffic(game,dt,old){
    const p=game.p
    // Fictional arcade tuning. Match the speed on the instrument cluster
    // and issue only one notice during a sustained speeding episode.
    // Share a notice grace period across speed and junction events so
    // an uninterrupted run through a block never stacks multiple bills.
    const eligible=game.time-this.lastPass>=45
    if(Math.round(Math.abs(p.v)*3.6)>85){
      this.fast+=dt;this.recover=0
      if(this.fast>=2.5-1e-8&&!this.speedNotice){
        this.speedNotice=true
        if(eligible){
          ticket(game,40,'Speeding · 85 km/h game limit')
          this.dispatch(game,6)
          this.lastPass=game.time
          return
        }
      }
    }else{
      this.fast=0;this.recover+=dt
      if(this.recover>5)this.speedNotice=false
    }
    if(!eligible||!old||p.v<=0||game.hold||dist(p,old)>Math.max(3,dt*42))return
    const dx=p.x-old.x,dz=p.z-old.z,h=Math.abs(dx)>=Math.abs(dz)
    const side=Math.sign(h?dx:dz)
    if(!side||side*(h?Math.sin(p.yaw):-Math.cos(p.yaw))<.57)return
    // The physical stop line painted by asphalt.js lies 12 m before
    // each crossing. Sample the signal at the instant of entry, allowing
    // traffic that was already in the junction to complete its turn.
    for(const n of signals){
      const along=h?n.x:n.z
      const before=(along-(h?old.x:old.z))*side-12
      const after=(along-(h?p.x:p.z))*side-12
      if(before<=0||after>0)continue
      const fraction=before/(before-after)
      const across=h?old.z+dz*fraction-n.z:old.x+dx*fraction-n.x
      if(Math.abs(across)>HALF)continue
      if(!n.edges.some(e=>e.h===h&&(side>0?e.b:e.a)===n))continue
      const t=game.time-(1-fraction)*dt
      if(lights(n,t)[h?0:1]===0){
        ticket(game,60,'Red light')
        this.dispatch(game,5)
        this.lastPass=game.time
        break
      }
    }
  }
  tick(game,dt){
    const p=game.p,old=this.previous
    this.patrols(game)
    // Keep the historical point distinct from p, even at 120 Hz.
    const previous=this.pendingPoint??={x:0,z:0}
    previous.x=p.x;previous.z=p.z
    this.pendingPoint=old;this.previous=previous
    if(!game.started||game.done||this.checking)return
    this.traffic(game,dt,old)
    if(this.cleared)return
    const d=site.x-p.x
    const east=Math.sin(p.yaw)>.3&&Math.abs(p.z)<8.65
    this.prompt=''
    if(east&&d<98&&d>=-7){
      this.prompt=d>9?'JMPD roadblock · Stop in '+Math.ceil(d)+' m':'JMPD · Stop here for inspection'
    }
    this.still=east&&d<=9&&d>=-7&&Math.abs(p.v)<.52?this.still+dt:0
    if(this.still>=.55){
      this.checking=true;this.prompt=''
      p.v=0;p.braking=true
      if(game.damage>=50)ticket(game,100,'Unroadworthy taxi')
    }else if(old&&old.x<=site.x+7&&d< -7&&Math.abs(p.z)<=8.65&&Math.abs(old.z)<=8.65&&p.x-old.x<25){
      this.release(game,false)
    }
  }
}

// Single atlas for the freestanding signs and the officers’ uniforms.
function printing(){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=1280
  const ctx=canvas.getContext('2d')
  const blue='#102a59',gold='#ffd52c',white='#fffdf0',red='#bc1419'
  const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
  function label(text,x,y,h,w,c){
    ctx.fillStyle=c;ctx.textAlign='center';ctx.font='900 '+h+'px sans-serif'
    ctx.fillText(text,x,y,w)
  }
  function checks(x,y,n,d){
    for(let i=0;i<n;i++)for(let j=0;j<2;j++)rect(x+i*d,y+j*d,d,d,(i+j)%2?gold:blue)
  }
  rect(0,0,1024,256,blue)
  checks(0,0,64,16);checks(0,224,64,16)
  label('JMPD',512,156,154,776,white)
  label('JOHANNESBURG  METRO  POLICE',512,205,45,928,gold)
  rect(0,256,1024,512,gold);rect(12,268,1000,488,blue)
  label('JMPD',512,433,180,939,white)
  label('ROADBLOCK',512,592,165,936,gold)
  rect(29,618,966,116,red);label('STOP  AHEAD',512,711,108,905,white)
  rect(0,768,512,512,blue)
  checks(0,768,16,32);checks(0,1216,16,32)
  label('JMPD',256,961,153,488,white)
  label('STOP',256,1138,208,499,gold)
  label('VEHICLE  CHECK',256,1201,54,469,white)
  rect(512,768,512,512,blue);rect(520,776,496,496,white)
  ctx.beginPath()
  for(let i=0;i<8;i++){
    const a=Math.PI*(i+.5)/4
    ctx.lineTo(768+257*Math.cos(a),1024+257*Math.sin(a))
  }
  ctx.fillStyle=red;ctx.fill()
  label('STOP',768,1084,176,443,white)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return new T.MeshPhongMaterial({map,shininess:28,specular:0x14181f,emissiveMap:map,emissive:0x292929})
}
function labels(group,material){
  const pos=[],uv=[],index=[]
  function sheet(rect,point,n=1,m=1){
    const k=pos.length/3,[x,y,w,h]=rect
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/m,b=k+j*(n+1)+i
      pos.push(...point(u,v))
      uv.push((x+3+u*(w-6))/1024,1-(y+3+(1-v)*(h-6))/1280)
      if(i<n&&j<m)index.push(b,b+1,b+n+2,b,b+n+2,b+n+1)
    }
  }
  function bake(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(index);geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,material)
    mesh.receiveShadow=true;mesh.layers.enable(1);group.add(mesh)
  }
  return {sheet,bake}
}
const pi=Math.PI,ink=0x151c24,steel=0x6c7678,navy=0x152646
let frameGeometry,lampGeometry,farFrame,farBanks
const bracket=new T.MeshPhongMaterial({vertexColors:true,specular:0x414549,shininess:58})
const led=new T.MeshBasicMaterial({vertexColors:true})
function lightbar(){
  const bar=new Batch(),banks=[]
  const y=1.551,z=.23
  // Low black extrusion, alloy rails, curved end caps and centre siren.
  bar.box(0,y-.045,z,1.146,.022,.246,ink)
  bar.box(0,y+.045,z,1.146,.019,.246,0x212833)
  bar.box(0,y,z,1.144,.077,.211,0x11182a)
  bar.box(0,y,z,.277,.083,.249,0x17212d)
  for(let i=-2;i<=2;i++)bar.box(0,y+.014*i,z,.225,.006,.252,0x545961)
  for(const s of [-1,1]){
    bar.box(.447*s,y-.103,z,.092,.112,.148,ink)
    bar.box(.447*s,y-.06,z,.171,.019,.165,steel)
    bar.box(.578*s,y,z,.033,.106,.209,ink)
    bar.box(.600*s,y,z,.017,.078,.168,navy)
    bar.box(.61*s,.187,.065,.075,.044,1.945,ink)
    // Chrome twin tips below the rear diffuser.
    for(let i=0;i<14;i++){
      const rim=(j,z,r=.05)=>[s*.496+r*Math.cos(j*pi/7),.175+r*Math.sin(j*pi/7),z]
      bar.quad(rim(i,2.089),rim(i+1,2.089),rim(i+1,1.966),rim(i,1.966),steel)
      bar.quad(rim(i,2.089),rim(i+1,2.089),rim(i+1,2.089,.042),rim(i,2.089,.042),0xcfdbdf)
      bar.quad(rim(i,2.089,.042),rim(i+1,2.089,.042),rim(i+1,2.089,0),rim(i,2.089,0),ink)
    }
    const lens=new Batch()
    for(let j=0;j<6;j++){
      const x=s*(.186+j*.068)
      lens.box(x,y,z,.063,.067,.245,0x1048ee)
      lens.box(x,y,z,.049,.027,.250,0x5db3ff)
    }
    lens.box(s*.579,y,z,.034,.056,.209,0x115beb)
    lens.box(s*.609,y,z,.019,.061,.165,0x1354dc)
    lens.box(s*.213,.644,-2.086,.114,.022,.02,0x2694fa)
    banks.push(lens.add(new T.Group(),false,led).geometry)
  }
  frameGeometry=bar.add(new T.Group(),false,bracket).geometry
  lampGeometry=banks
  // Preserve the light signature and skip the close-up detailing on
  // distant cars. The complete low-detail bar contains 36 triangles.
  const rail=new Batch()
  rail.box(0,1.51,z,1.18,.092,.22,ink)
  farFrame=rail.add(new T.Group(),false,bracket).geometry
  farBanks=[-1,1].map(s=>{
    const strip=new Batch()
    strip.box(s*.36,1.56,z,.456,.078,.236,0x186aff)
    return strip.add(new T.Group(),false,led).geometry
  })
}
export function createPatrolCar(id=40){
  if(!frameGeometry)lightbar()
  const car=specialPatrol(id)
  const frame=new T.Mesh(frameGeometry,bracket)
  frame.name='GTI trim and lightbar';car.add(frame)
  const lights=lampGeometry.map((geo,i)=>{
    const mat=led.clone(),m=new T.Mesh(geo,mat)
    m.name='Blue LED bank';car.add(m)
    mat.color.setScalar(i===0?1.84:.58)
    return m
  })
  car.userData.lamps=lights.map(m=>m.material)
  const lod=car.userData.lod
  car.userData.lod=(d,cpu=false)=>{
    lod(d,cpu)
    const far=d>(cpu?16:36)
    frame.geometry=far?farFrame:frameGeometry
    for(let i=0;i<2;i++)lights[i].geometry=far?farBanks[i]:lampGeometry[i]
  }
  return car
}
function metroCar(group,id){
  const car=createPatrolCar(id)
  group.userData.car=car;group.userData.lamps=car.userData.lamps;group.add(car)
  car.position.set(-4.5,.132,-9.43)
  car.rotation.y=1.43
}

// Reuse the traffic object's transform, visibility and contact patch. A
// mesh can return to the traffic pool in any frame, so remove the police
// body before that mesh is used for a different driver.
const patrolLenses=Object.freeze([.689,.715,-1.966,.713,.877,1.986])
function patrolView(){
  const live=new Map(),spares=[]
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96
  const ctx=canvas.getContext('2d'),fade=ctx.createRadialGradient(48,48,0,48,48,48)
  fade.addColorStop(0,'#cff4ff');fade.addColorStop(.18,'#418affd0')
  fade.addColorStop(.52,'#0955ff55');fade.addColorStop(1,'#0505ff00')
  ctx.fillStyle=fade;ctx.fillRect(0,0,96,96)
  const glow=new T.CanvasTexture(canvas);glow.colorSpace=T.SRGBColorSpace
  const wash=new T.PlaneGeometry(3.31,5.67).rotateX(-pi/2)
  const radiance=new T.PlaneGeometry(.98,.76)
  function create(id){
    const shell=new T.Group()
    const car=createPatrolCar(id),{lamps}=car.userData
    shell.add(car)
    const spill=[],glare=[]
    for(const s of [-1,1]){
      const mat=new T.MeshBasicMaterial({map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide})
      const spot=new T.Mesh(wash,mat)
      spot.position.set(s*1.03,.047,.11);car.add(spot);spill.push(mat)
      const lens=mat.clone()
      lens.color.setRGB(.22,.68,1.85);glare.push(lens)
      // A narrow face each way keeps the light visible as the car passes.
      for(const side of [-1,1]){
        const halo=new T.Mesh(radiance,lens)
        halo.position.set(s*.392,1.551,.23+side*.142)
        car.add(halo)
      }
    }
    return {shell,car,lamps,spill,glare,old:[]}
  }
  // Two patrol cars usually share a block. Prepare their resources at load.
  spares.push(create(42),create(41))
  return (game)=>{
    const police=game.police
    police?.patrols?.(game)
    const units=police?.units||[]
    for(const [u,slot] of live){
      if(u.car.mesh===slot.shell.parent&&units.includes(u))continue
      if(slot.shell.parent)delete slot.shell.parent.userData.patrolLenses
      slot.shell.removeFromParent()
      for(const [child,visible] of slot.old)child.visible=visible
      slot.old.length=0;live.delete(u);spares.push(slot)
    }
    const night=darkness(game.minutes??660)
    for(const u of units){
      const host=u.car.mesh
      if(!host)continue
      let slot=live.get(u)
      if(!slot){
        slot=spares.pop()||create(u.id)
        for(const child of host.children)if(child.renderOrder!==-4)slot.old.push([child,child.visible])
        host.userData.patrolLenses=patrolLenses
        host.add(slot.shell);live.set(u,slot)
      }
      for(const [child] of slot.old)child.visible=false
      slot.car.userData.lod(u.distance)
      slot.car.userData.brake(u.braking)
      // Pulsing blue lightbars on routine patrol, faster paired bursts
      // and grille lamps on dispatch. Blue pools track the car at night.
      const step=(game.time*(u.siren?3.3:1.18)+u.id*.713)%1
      for(let i=0;i<2;i++){
        const k=(step+i*.5)%1
        const bright=u.siren?k<.19||k>.253&&k<.478:k<.416
        slot.lamps[i].color.setScalar(bright?(u.siren?5.1:2.91):.25)
        slot.spill[i].opacity=u.distance<36&&bright?(.05+night*.77)*(u.siren?1:.62):0
        slot.glare[i].opacity=u.distance>77?0:bright?(u.siren?.96:.61):.035
        slot.spill[i].visible=!!slot.spill[i].opacity
        slot.glare[i].visible=!!slot.glare[i].opacity
      }
    }
  }
}
// Reuse the articulated street rig with its own uniform colours, reflective
// vest, peak and stitched insignia. A raised palm signals approaching taxis.
function officer(life,group,id,x,z,rot,art){
  const person=life.rider(id)
  person.name='JMPD officer'
  person.position.set(x,z<-8.25?.137:.012,z)
  person.rotation.y=rot
  const geo=person.children[0].geometry
  const {position:p,color:c}=geo.attributes,colour=new T.Color()
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)
    colour.fromBufferAttribute(c,i)
    const hue=colour.getHexString()
    const change=y<.91&&Math.abs(p.getX(i))<.219? y<.13?ink:navy:
      hue==='ff851e'||hue==='b8d338'?0xcced2d:
      hue==='1a1a1a'||hue==='365a4e'||hue==='887c68'||hue==='292934'?navy:null
    if(change!==null){
      const shade=Math.min(1,Math.max(.73,colour.g*1.2+.75))
      colour.set(change).multiplyScalar(shade)
      c.setXYZ(i,colour.r,colour.g,colour.b)
    }
  }
  const trim=new Batch()
  for(const s of [-1,1]){
    trim.box(s*.166,.934,.048,.073,.117,.094,ink)
    trim.box(s*.167,.963,.096,.069,.039,.008,navy)
    trim.box(s*.166,.953,.102,.016,.016,.005,steel)
  }
  trim.box(0,.934,.142,.24,.048,.024,ink)
  trim.box(0,.932,.156,.055,.032,.006,steel)
  trim.box(-.065,1.246,.144,.067,.076,.009,navy)
  trim.box(-.065,1.246,.151,.039,.053,.006,0xd8af35)
  trim.box(.076,1.25,.147,.089,.036,.012,navy)
  trim.add(person,true)
  const {sheet,bake}=labels(person,art)
  sheet([0,0,1024,256],(u,v)=>[.022+u*.116,1.228+.038*v,.156])
  sheet([0,0,1024,256],(u,v)=>[.11-u*.22,1.165+.074*v,-.228])
  bake();group.add(person)
  return person
}

// Isolate the signalling arm from two poses of the street rig. Flex the
// elbow to keep the traffic officer's forearm upright through each wave.
function stopGesture(officer){
  const geometry=officer.children[0].geometry,p=geometry.attributes.position
  const pose=officer.userData.pose
  pose(0)
  const rest=p.array.slice(),arm=[],joint=[]
  pose(0,0,0,0,1)
  for(let i=0;i<p.count;i++){
    const y=rest[i*3+1]
    if(p.getY(i)-y<.1)continue
    if(y<1.125)arm.push([i,Math.min(1,(1.125-y)/.112)])
    if(Math.abs(y-1.068)<.017)joint.push(i)
  }
  return (time,wave)=>{
    pose(time,0,0,0,wave)
    if(!wave||!joint.length)return
    let x=0,y=0
    for(const i of joint){x+=p.getX(i);y+=p.getY(i)}
    x/=joint.length;y/=joint.length
    const turn=1.63*wave,c=Math.cos(turn),s=Math.sin(turn)
    for(const [i,w] of arm){
      const u=p.getX(i)-x,v=p.getY(i)-y
      p.setXY(i,x+u+w*(u*(c-1)-v*s),y+v+w*(u*s+v*(c-1)))
    }
    geometry.computeVertexNormals()
  }
}

export function createBlock(){
  const group=new T.Group(),u=group.userData
  group.name='JMPD · Lilian Ngoyi Street'
  group.position.x=site.x
  const art=printing(),{sheet,bake}=labels(group,art)
  u.patrol=patrolView()
  const fixtures=new Batch(),paint=new Batch()
  function sign(x,z,w,h,y,rect){
    const ground=z<-8.25?.133:0
    fixtures.box(x,y,z,.094,h+.052,w+.051,ink)
    for(const s of [-1,1]){
      const v=z+w*.341*s
      fixtures.box(x,(y+ground)*.5,v,.052,y-ground,.052,steel)
      fixtures.box(x,ground+.042,v,.762,.084,.145,ink)
    }
    sheet(rect,(a,b)=>[x-.049,y+(b-.5)*h,z+(a-.5)*w])
  }
  sign(-19,-8.93,2.46,1.23,2.01,[0,256,1024,512])
  sign(4.7,-9.33,1.61,1.61,2.05,[0,768,512,512])
  sign(3.5,-.065,1.017,1.017,1.367,[512,768,512,512])
  bake()
  function cone(x,z){
    fixtures.box(x,.034,z,.407,.068,.407,0x29282a)
    const rows=[.066,.107,.28,.389,.49,.586,.697,.707]
    for(let i=0;i<12;i++){
      const corner=(j,k)=>{
        const r=k===7?.021:.164-rows[k]*.183,a=j*pi/6
        return [x+r*Math.cos(a),rows[k],z+r*Math.sin(a)]
      }
      for(let k=0;k<rows.length-1;k++){
        const tint=k===2||k===4?0xf7f3d8:k===0?0xc94d0b:k===6?ink:0xff600f
        fixtures.quad(corner(i+1,k),corner(i,k),corner(i,k+1),corner(i+1,k+1),tint)
      }
    }
  }
  for(const x of [-21,-16,-12,-9,-5,-2,3.6,7.4,11])cone(x,-7.56)
  for(const x of [-16,-11,-6,-1,2,5,9])cone(x,-.143)
  // White transverse bands give both lanes a stopping mark.
  for(const z of [-5.64,-1.96]){
    paint.tile(2.82,.036,z,.374,3.23,0xf9f6df)
    for(const x of [-13,-11.73,-10.46])paint.tile(x,.036,z,.15,3.17,0xe4e3cd)
  }
  paint.add(group).layers.enable(1)
  fixtures.add(group,true).layers.enable(1)
  metroCar(group)
  const life=createLife(652)
  u.lead=officer(life,group,18,1.39,-7.54,-1.14,art)
  u.gesture=stopGesture(u.lead)
  u.partner=officer(life,group,6,-8.22,-8.86,-.35,art)
  u.partner.scale.multiplyScalar(.974)
  return group
}
export function updateBlock(group,game){
  group.userData.patrol(game)
  const d=dist(site,game.p)
  group.visible=d<174
  if(!group.visible)return
  const u=group.userData,t=game.time
  u.car.userData.lod?.(d)
  const phase=Math.floor(t*3)%2
  for(let i=0;i<2;i++)u.lamps[i].color.setScalar(i===phase?2.87:.36)
  u.lead.visible=u.partner.visible=d<98
  if(d<48&&u.frame!==Math.floor(t*30)){
    u.frame=Math.floor(t*30)
    const sign=game.p.x<site.x+6&&!game.police?.cleared
    u.gesture(t*6,sign ? .73+.044*Math.sin(t*3) : 0)
    u.partner.userData.pose(t*5,.025)
  }
}
