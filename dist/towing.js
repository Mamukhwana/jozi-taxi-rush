// Rollback recovery, staged on the player's current street. The visible
// taxi follows both axles over the ramp without changing the driving state.
import * as T from './three.module.js'
import {clamp,locate,wrap} from './roads.js'
import {Batch} from './street.js'
import {createHilux} from './hilux.js'
import {createLife} from './life.js'

const iron=0x30373b,slate=0x535c63,chrome=0xb1b9bd,yellow=0xf9b911,orange=0xf0620a
const pi=Math.PI,deckHalf=3.25,pivot=4.17,height=.962
const ease=(v,a,b)=>T.MathUtils.smoothstep(v,a,b)

// Simulated dispatch rates in game rand, not real service quotes.
export const providers=Object.freeze([
  {name:'First Help',fee:45,color:'#e73529',ink:'#28151a',stripe:'#ffdb53',title:'FIRST HELP',line:'ROADSIDE  •  RECOVERY'},
  {name:'On Call Road Assist',fee:55,color:'#1466ca',ink:'#081c42',stripe:'#66e1ed',title:'ON CALL',line:'ROAD ASSIST'},
  {name:'Joburg Towing',fee:40,color:'#f8b620',ink:'#172733',stripe:'#ffce32',title:'JOBURG',line:'TOWING'},
  {name:'Gauteng Recovery',fee:65,color:'#008067',ink:'#052c2a',stripe:'#bdff52',title:'GAUTENG',line:'24 HOUR RECOVERY'}
].map(Object.freeze))

export function recoveryPhase(seconds,roadside=false){
  const t=clamp(5-seconds,0,5),arrival=1-Math.pow(1-clamp(t/1.35,0,1),2)
  return {
    t,arrival,centre:(roadside?-6.41:-6.46)-6.85*(1-arrival),
    tilt:roadside?0:.252*ease(t,1.1,2.05)*(1-ease(t,4.16,4.93)),
    load:roadside?0:ease(t,2.18,4.35),
    reach:roadside?0:ease(t,1.63,2.18),
    straighten:roadside?0:ease(t,1.28,2.18),
    repair:roadside?ease(t,2.72,3.24)*(1-ease(t,4.46,4.96)):0
  }
}

// Bespoke wordmarks and coloured safety bands on both doors, the headboard
// and the equipment lockers. Swap materials without duplicating the truck.
const prints=new Map()
function lettering(company){
  if(prints.has(company))return prints.get(company)
  const c=document.createElement('canvas');c.width=1024;c.height=300
  const ctx=c.getContext('2d')
  const rect=(x,y,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect(x,y,w,h)}
  rect(0,0,1024,300,company.ink)
  rect(0,0,1024,12,company.stripe);rect(0,288,1024,12,company.stripe)
  ctx.save();ctx.translate(105,150);ctx.rotate(-.15)
  ctx.fillStyle=company.color
  ctx.beginPath();ctx.arc(0,0,83,0,2*pi);ctx.fill()
  ctx.strokeStyle=company.stripe;ctx.lineWidth=10;ctx.stroke()
  ctx.strokeStyle='white';ctx.lineWidth=25
  const mark=providers.indexOf(company)
  const stroke=pts=>{
    ctx.beginPath()
    for(const [x,y] of pts)ctx.lineTo(x,y)
    ctx.stroke()
  }
  if(mark===0){
    stroke([[-55,0],[55,0]]);stroke([[0,-55],[0,55]])
  }else if(mark===1){
    for(const x of [-39,6])stroke([[x,-43],[x+36,0],[x,43]])
  }else if(mark===2){
    for(const [x,h] of [[-38,45],[0,96],[38,68]])rect(x-12,40-h,24,h,company.ink)
  }else stroke([[-53,30],[0,-42],[53,30]])
  ctx.restore()
  ctx.textAlign='center';ctx.font='italic 900 146px sans-serif'
  ctx.fillStyle='white';ctx.fillText(company.title,603,161,766)
  ctx.font='900 86px sans-serif';ctx.fillStyle=company.stripe;ctx.fillText(company.line,604,257,762)
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const material=new T.MeshPhongMaterial({map,shininess:28,specular:0x161616,emissiveMap:map,emissive:0x464646})
  prints.set(company,material)
  return material
}
function graphics(truck,bed,roadside){
  const surfaces=[]
  function sign(parent,x,y,z,w,h,yaw){
    const m=new T.Mesh(new T.PlaneGeometry(w,h),lettering(providers[0]))
    m.position.set(x,y,z);m.rotation.y=yaw
    m.receiveShadow=true;parent.add(m);surfaces.push(m)
  }
  for(const s of [-1,1]){
    sign(truck,s*.948,.844,-.238,1.437,.46,s*pi/2)
    if(roadside)sign(truck,s*.928,1.075,1.628,1.364,.309,s*pi/2)
    else sign(truck,s*1.102,.427,1.967,1.354,.223,s*pi/2)
  }
  if(roadside)sign(truck,0,.825,2.568,1.312,.356,0)
  else sign(bed,0,1.125,-3.105,2.23,.421,0)
  const body=truck.getObjectByName('body')
  let previous
  return id=>{
    const company=providers[id]||providers[0]
    if(previous===company)return
    previous=company
    truck.name=company.name
    for(const panel of surfaces)panel.material=lettering(company)
    body.material=createHilux(new T.Color(company.color).getHex(),5).getObjectByName('body').material
  }
}

// Re-body the fleet Hilux on a long recovery chassis. Keep the factory
// cab, lights, mirrors and front plate. The shared traffic meshes stay intact.
function cab(group,roadside){
  const source=createHilux(0xf8b620,5)
  for(const mesh of source.children){
    if(mesh.name==='stop')continue
    if(roadside){group.add(mesh.clone());continue}
    const g=mesh.geometry,p=g.attributes.position,front=[],wheels=[]
    for(let i=0;i<g.index.count;i+=3){
      const face=[g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)]
      if(face.every(k=>p.getZ(k)<.818))front.push(...face)
      else if(mesh.name==='wheels'||mesh.name==='trim'&&face.every(k=>
        Math.hypot(p.getZ(k)-1.4125,p.getY(k)-.385)<.399&&Math.abs(p.getX(k))>.61))wheels.push(...face)
    }
    for(const [indices,z] of [[front,0],[wheels,2.1475]]){
      if(!indices.length)continue
      const copy=mesh.clone()
      copy.geometry=g.clone().setIndex(indices)
      copy.position.z=z;group.add(copy)
    }
  }
  const chassis=new Batch(),beacon=[]
  if(!roadside){
    chassis.box(0,.828,.775,1.73,.85,.059,iron)
    chassis.box(0,.47,2.567,1.42,.26,4.21,iron)
    chassis.box(0,.34,3.56,1.7,.14,.2,iron)
    chassis.box(0,.672,2.165,1.46,.19,2.76,slate)
  }else{
    // Lockable service canopy with roller shutters and a ladder rack.
    chassis.box(0,1.452,1.669,1.752,.536,1.591,iron)
    for(const side of [-1,1]){
      for(let i=0;i<9;i++)chassis.box(.88*side,1.266+i*.047,1.669,.027,.04,1.462,chrome)
      chassis.box(.912*side,1.321,1.669,.041,.062,.178,iron)
      chassis.box(.607*side,1.802,1.669,.051,.047,1.641,yellow)
    }
    for(let i=0;i<7;i++)chassis.box(0,1.781,.935+i*.232,1.231,.043,.043,chrome)
  }
  chassis.box(0,1.874,.182,1.414,.064,.275,iron)
  chassis.box(0,1.972,.182,1.38,.146,.236,orange)
  chassis.box(0,2.06,.182,1.397,.038,.246,iron)
  for(const s of [-1,1]){
    chassis.box(s*.54,1.819,.182,.064,.083,.211,iron)
    if(!roadside){
      chassis.box(s*.934,.471,1.967,.272,.427,1.611,slate)
      chassis.box(s*1.075,.47,1.967,.021,.337,1.499,chrome)
      chassis.box(s*1.089,.561,1.967,.018,.05,.183,iron)
      chassis.box(s*.81,.297,4.01,.357,.387,.043,iron)
    }
    const led=new Batch()
    for(let j=0;j<6;j++){
      led.box((.077+.108*j)*s,1.974,.182,.089,.104,.252,0xff920b)
      led.box((.077+.108*j)*s,1.974,.182,.063,.048,.259,0xffcf66)
    }
    const lamp=new T.MeshBasicMaterial({vertexColors:true})
    led.add(group,false,lamp)
    beacon.push(lamp)
  }
  chassis.add(group,true)
  return beacon
}

function flatbed(truck,cpu){
  const deck=new T.Group(),body=new Batch()
  deck.position.set(0,height,pivot)
  truck.add(deck)
  body.box(0,-.079,0,2.298,.148,6.5,slate)
  body.box(0,-.026,0,2.242,.044,6.49,0x777d7c)
  body.box(0,.287,-3.089,.75,.32,.27,iron)
  body.box(0,.33,-2.944,.476,.153,.029,chrome)
  body.box(0,.33,-2.92,.366,.093,.026,iron)
  body.box(0,1.125,-3.16,2.31,.464,.102,iron)
  for(let k=0;k<6;k++)body.box(0,.216+k*.122,-3.17,2.185,.038,.034,slate)
  const lips=new Batch()
  for(const s of [-1,1]){
    body.box(1.081*s,.659,-3.155,.086,1.43,.1,yellow)
    body.box(1.135*s,.006,0,.067,.083,6.464,yellow)
    body.box(1.154*s,-.072,0,.039,.113,6.496,iron)
    body.box(.79*s,-.007,0,.475,.021,6.452,slate)
    for(let i=0;i<18;i++){
      body.box(1.175*s,-.067,3.049-.36*i,.018,.063,.313,i%2?0xd52f13:0xfff2b0)
    }
    if(!cpu)for(let i=0;i<55;i++){
      for(const offset of [-.119,.119])body.box((.79+offset)*s,.004,i*.116-3.135,.17,.009,.044,iron)
    }
    body.box(.84*s,-.082,3.254,.482,.114,.045,iron)
    body.box(.808*s,-.077,3.28,.282,.072,.018,0xdf1f15)
    body.box(1.001*s,-.077,3.28,.086,.072,.018,orange)
    // Sliding extensions bridge the last few centimetres to the tar.
    lips.box(.79*s,-.015,.29,.543,.036,.58,slate)
    for(let i=0;i<5;i++)lips.box(.79*s,.005,.058+i*.108,.463,.009,.047,chrome)
    lips.box(.79*s,.002,.554,.539,.013,.056,yellow)
  }
  const ramps=lips.add(deck,true)
  ramps.position.z=deckHalf-.012
  deck.userData.ramps=ramps
  body.add(deck,true)
  return deck
}

// Use the same articulated clothing and walk cycle as boarding passengers.
// The worker approaches the wheel that faces the road, sets down a tool
// case and reaches for the hub while the driver's taxi remains stationary.
function mechanic(lane,cpu){
  const worker=createLife(196,cpu).rider(18)
  worker.name='Roadside technician'
  lane.add(worker)
  const caseGroup=new T.Group(),kit=new Batch()
  kit.box(0,.119,0,.435,.236,.233,0xc13415)
  kit.box(0,.192,0,.448,.047,.245,iron)
  for(const s of [-1,1]){
    kit.box(s*.127,.188,0,.043,.078,.255,chrome)
    kit.box(s*.066,.276,0,.024,.082,.036,iron)
  }
  kit.box(0,.318,0,.156,.023,.038,iron)
  kit.add(caseGroup,true)
  caseGroup.name='Tool case';lane.add(caseGroup)
  const socket=new T.Group(),bar=new Batch()
  bar.box(0,0,.169,.037,.037,.347,chrome)
  bar.box(.097,0,0,.197,.032,.032,chrome)
  bar.box(.157,0,0,.13,.042,.042,yellow)
  bar.box(0,0,.346,.082,.082,.063,iron)
  bar.add(socket,true);lane.add(socket)
  const geo=worker.children[0].geometry,pos=geo.attributes.position
  return (p,axis,phase)=>{
    const {side,yaw,delta}=axis,{t,repair}=phase
    worker.visible=caseGroup.visible=t>1.12
    const angle=yaw-p.yaw,cos=Math.cos(angle),sin=Math.sin(angle)
    const sign=cos>0?1:-1,off=sign*side*(p.siyaya?1.496:1.643)
    const axle=sign*(p.siyaya?-1.214:-1.535)
    const tx=cos*off+sin*axle+delta,tz=cos*axle-sin*off
    const u=clamp((t-1.12)/1.71,0,1),turn=ease(t,2.45,2.91)
    const start=side*1.24,walk=1-ease(t,2.58,2.86)
    const stride=Math.hypot(tx-start,tz+6.63)*u
    const x=start+(tx-start)*u+side*.238*Math.sin(u*pi)
    const z=-6.63+(tz+6.63)*u
    const path=Math.atan2(tx-start,tz+6.63)
    const facing=path+wrap(angle-Math.sign(off)*pi/2-path)*turn
    worker.position.set(x,.008,z);worker.rotation.y=facing
    const stroke=Math.sin(t*14)
    worker.userData.pose(stride*2*pi/1.208,walk,repair*(.216+.088*stroke),repair)
    // Bend knees while maintaining a planted stance. The rig has already
    // flexed the hips and pitched the shoulders towards the wheel.
    if(repair>0){
      for(let i=0;i<pos.count;i++){
        const y=pos.getY(i)
        const weight=ease(y,.08,.641)
        pos.setY(i,y-(.261+.023*stroke)*repair*weight)
        if(y<.703)pos.setZ(i,pos.getZ(i)+.149*repair*Math.max(0,1-Math.abs(y-.374)/.279))
      }
      if(!cpu)geo.computeVertexNormals()
    }
    const reach=ease(t,2.67,3.08)*(1-ease(t,4.58,4.98)),lateral=.235+.224*reach
    caseGroup.position.set(x-lateral*Math.cos(facing)+reach*.17*Math.sin(facing),
      (.454+.032*Math.sin(stride*5))*(1-reach)+.015,z+lateral*Math.sin(facing)+reach*.17*Math.cos(facing))
    caseGroup.rotation.y=facing+reach*.58
    socket.visible=repair>.74
    socket.position.set(tx+.364*Math.sin(facing),p.siyaya?.287:.331,tz+.364*Math.cos(facing))
    socket.rotation.set(0,facing,stroke*.485,'YXZ')
    return {x:tx,z:tz}
  }
}

function build(scene,cpu,roadside){
  const lane=new T.Group(),truck=new T.Group()
  lane.name='Joburg roadside recovery'
  scene.add(lane);lane.add(truck)
  const lamps=cab(truck,roadside),bed=roadside?null:flatbed(truck,cpu)
  const rotors=[]
  for(const s of [-1,1]){
    const hub=new T.Group(),rotor=new Batch()
    hub.position.set(.546*s,2.084,.182);truck.add(hub)
    rotor.box(0,.063,0,.172,.131,.115,orange)
    rotor.box(0,.063,.063,.162,.106,.026,0xffdf64)
    rotor.box(0,.127,0,.179,.017,.145,iron)
    rotor.add(hub,false,new T.MeshBasicMaterial({vertexColors:true}))
    rotors.push(hub)
  }
  const shadow=new T.Mesh(new T.PlaneGeometry(2.17,8.92).rotateX(-pi/2),
    new T.MeshBasicMaterial({color:0x10151c,transparent:true,opacity:.42,depthWrite:false}))
  shadow.position.set(0,.028,roadside?0:2.02)
  if(roadside)shadow.scale.set(.86,1,.55)
  truck.add(shadow)
  const cable=new T.Mesh(new T.CylinderGeometry(.019,.019,1,7),new T.MeshLambertMaterial({color:0x413e35}))
  const hook=new T.Mesh(new T.TorusGeometry(.086,.022,6,14),new T.MeshLambertMaterial({color:orange}))
  lane.add(cable,hook)
  const repair=roadside?mechanic(lane,cpu):null
  return {lane,truck,lamps,rotors,bed,cable,hook,repair,identify:graphics(truck,bed,roadside)}
}

// Local Z runs from the truck towards the disabled taxi. Establish a
// straight approach on the tar even when a crash leaves the taxi askew.
function alignment(p){
  const {e}=locate(p)
  let yaw=e.h?Math.sin(p.yaw)>=0?pi/2:-pi/2:Math.cos(p.yaw)>0?0:pi
  // At a dead end, approach from the other side and recover rear-first.
  const tx=p.x+20*Math.sin(yaw),tz=p.z-20*Math.cos(yaw)
  const end=locate({x:tx,z:tz,yaw})
  const reversed=Math.hypot(tx-end.x,tz-end.z)>8.45
  if(reversed)yaw=wrap(yaw+pi)
  const s=Math.sin(yaw),c=Math.cos(yaw)
  const offset=e.h?(p.z-e.a.z)*s:(p.x-e.a.x)*c
  const lane=clamp(offset,-5.76,5.76)
  const delta=offset-lane
  return {x:p.x-delta*c,z:p.z-delta*s,delta,yaw,s,c,reversed,side:lane>0?-1:1}
}

export function towingScene(scene,cpu){
  let rig,axis,last=-1
  const rigs=[]
  const a=new T.Vector3(),b=new T.Vector3(),dir=new T.Vector3(),up=new T.Vector3(0,1,0)
  return function update(game,cam,dt){
    if(!(game.towing>0)){
      if(rig)rig.lane.visible=false
      axis=null;last=-1
      return
    }
    const roadside=!!game.roadside,hero=this?.hero,p=game.p
    const phase=recoveryPhase(game.towing,roadside)
    const {t,tilt,load,centre,straighten,reach}=phase
    if(!axis||t<last)axis=alignment(p)
    if(rig)rig.lane.visible=false
    rig=rigs[+roadside]??=build(scene,cpu,roadside)
    rig.identify(game.provider)
    const {lane,truck,lamps,bed,cable,hook}=rig
    const {yaw,x,z,s,c,side,delta,reversed}=axis
    lane.visible=true;lane.position.set(x,0,z);lane.rotation.y=-yaw
    if(this?.routeGroup)this.routeGroup.visible=false
    if(this?.escort)this.escort.visible=false
    // Reverse into position, lower the rear edge and extend the hook.
    truck.position.z=centre-(roadside?0:pivot)
    if(bed){
      bed.rotation.x=tilt
      bed.userData.ramps.scale.z=Math.max(.001,tilt/.252)
    }
    const flash=Math.cos(t*14.7)
    lamps.forEach((m,i)=>m.color.setScalar(.38+2.86*Math.pow(Math.max(0,i?flash:-flash),2)))
    rig.rotors.forEach((m,i)=>m.rotation.y=t*14.7+i*pi)
    // Sample the sloping bed under each axle. Front tyres start climbing
    // first, followed by the rear tyres. Once loaded both settle together.
    const axle=game.p.siyaya?1.22:1.56
    const travel=centre*load
    const rise=k=>Math.max(0,height-(travel+k-centre)*Math.tan(tilt))
    const front=load>0?rise(-axle):0,rear=load>0?rise(axle):0
    const pitch=Math.atan2(front-rear,axle*2),lift=(front+rear)*.5
    const cross=delta*(1-straighten)
    if(hero){
      hero.visible=true
      hero.userData.hazard?.(Math.sin(t*10)>0)
      if(!roadside){
        const facing=reversed?yaw+pi:yaw
        hero.position.set(x+c*cross-s*travel,.012+lift,z+s*cross+c*travel)
        hero.rotation.set(reversed?-pitch:pitch,-facing-wrap(p.yaw-facing)*(1-straighten),0,'YXZ')
        const q=clamp((t-2.18)/2.17,0,1)
        hero.userData.drive?.((reversed?-1:1)*6.46*6*q*(1-q)/2.17,0,dt)
      }
    }
    const nose=p.siyaya?2.307:2.619
    a.set(0,height+.33*Math.cos(tilt)+2.902*Math.sin(tilt),centre-2.902*Math.cos(tilt)+.33*Math.sin(tilt))
    b.set(cross,lift+.393+nose*Math.sin(pitch),travel-nose*Math.cos(pitch)).lerp(a,1-reach)
    hook.position.copy(b);hook.visible=cable.visible=reach>.03
    cable.position.copy(a).lerp(b,.5)
    dir.subVectors(b,a);cable.scale.y=dir.length()
    if(cable.visible)cable.quaternion.setFromUnitVectors(up,dir.normalize())
    // The insurer has its own truck. The driving camera never changes.
    if(game.insured){
      const travel=game.departure||0
      lane.position.x+=s*travel;lane.position.z-=c*travel
      hero.position.x+=s*travel;hero.position.z-=c*travel
      last=t
      return
    }
    // Follow the operation from the open side of the street. Include more
    // height for a portrait viewport while keeping the tyres in frame.
    const narrow=clamp((1.36-cam.aspect)/.91,0,1)
    const focus=(centre-3.12+travel)*.5
    const depth=focus+9.18-1.81*t+narrow*13.4
    const radius=side*(10.06+.56*Math.sin(t*.81))
    cam.position.set(x+c*radius-s*depth,3.12+1.34*(1-load)+narrow*5.85,z+s*radius+c*depth)
    // Bisect the extreme viewing rays instead of aiming at the geometric
    // midpoint. The near bumper would otherwise leave the frame in a pan.
    const end=centre-(roadside?0:pivot)-2.77-depth,start=travel+2.87-depth
    const lo=Math.atan2(end,Math.abs(radius)-1.31)
    const hi=Math.atan2(start,Math.abs(radius)-Math.sign(start)*1.31)
    const aim=depth+Math.abs(radius)*Math.tan((lo+hi)*.5)
    cam.lookAt(x-s*aim,1.17+.41*load,z+c*aim)
    cam.fov=clamp(2*Math.atan(Math.tan((hi-lo)*.54+.03)/cam.aspect)*180/pi,37,102)
    if(roadside){
      const point=rig.repair(p,axis,phase)
      const zoom=ease(t,1.55,3.28)*(1-.74*ease(t,4.46,5))
      const u=point.x+side*(3.21+narrow*1.94)
      const v=point.z+side*(2.54+.56*Math.sin(t*1.72))
      cam.position.lerp(a.set(x+c*u-s*v,1.36+narrow*.73,z+s*u+c*v),zoom)
      const across=(point.x-side*.18)*zoom,along=aim+(point.z-aim)*zoom
      cam.lookAt(x+c*across-s*along,1.17-.47*zoom,z+s*across+c*along)
      cam.fov+=(36+narrow*16-cam.fov)*zoom
    }
    // Leave the adjoining lanes live, clearing the recovery lane and
    // the camera sightline while the winch is operating.
    for(const car of this?.active||[]){
      const u=(car.x-x)*c+(car.z-z)*s,v=-(car.x-x)*s+(car.z-z)*c
      if(v> -21&&v<6&&u*side> -2.27&&u*side<12)car.mesh.visible=false
    }
    last=t
  }
}
