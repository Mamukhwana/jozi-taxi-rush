// On-foot movement uses the same bearings and metre scale as the taxi.
// The driver has an independent position. Parking never moves the minibus.
import * as T from './three.module.js'
import {blocks,northBlocks,northX,northZ,west,X,Z,HALF,clamp,wrap,rng} from './roads.js'
import {createLife,model} from './life.js'
import {strikeBarriers} from './strike.js'

const TAU=2*Math.PI,bodyRadius=.288
const sites=new Map(),fixtures=new WeakMap()
const key=(i,j)=>i*1024+j
// A small spatial index keeps collision checks local, even in Sandton.
function addBox(index,x,z,w,h,tall=true,yaw=0){
  const rect={x,z,w,h,tall,s:Math.sin(yaw),c:Math.cos(yaw)}
  for(let i=Math.floor((x-w-8)/24);i<=Math.floor((x+w+8)/24);i++)
    for(let j=Math.floor((z-h-8)/24);j<=Math.floor((z+h+8)/24);j++){
      const k=key(i,j)
      if(!index.has(k))index.set(k,[])
      index.get(k).push(rect)
    }
}
function wall(x0,z0,x1,z1,tall=true){
  addBox(sites,(x0+x1)/2,(z0+z1)/2,(x1-x0)/2,(z1-z0)/2,tall)
}
function rank(b,left,back,right,front){
  // Leave the taxi lanes and gaps in the rails open for exploration.
  const mtn=b.rank==='MTN',anchor=mtn?1160:84,rand=rng(mtn?136:456)
  wall(left,back,right,front-41.4)
  for(let row=0;row<2;row++)for(let bay=-7;bay<=7;bay++){
    if(bay%5===0)continue
    addBox(sites,anchor+bay*4.55,front-11-row*16+rand()*.73,1.02,2.65,true,Math.PI+(rand()-.5)*.06)
  }
  for(let x=left+1,k=0;x<=right-.7;x+=8.85,k++){
    addBox(sites,x,front-3,.296,.32)
    if(x+8.8>=right)continue
    if(k%4)addBox(sites,x+3.22,front-1.47,2.71,.061,false)
    if(k%2)addBox(sites,x+4.6,front-3.54,1.81,.36,false)
  }
  for(let z=front-14;z>front-42;z-=8)
    for(let x=left+3;x<right;x+=13)addBox(sites,x,z+2,.196,.196)
}
const allBlocks=[...blocks,...northBlocks]
for(const b of allBlocks){
  const dx=b.w*.5-13,dz=b.d*.5-13
  const l=b.x-dx,r=b.x+dx,t=b.z-dz,f=b.z+dz
  if(b.rank)rank(b,l,t,r,f+1)
  else if(b.i===8&&b.j===2){
    wall(l,t,693.9,f);wall(702.1,t,r,f);wall(693.9,t,702.1,-28.6)
  }
  else if(b.i===6&&b.j===2){
    wall(l,t,481.9,f);wall(490.1,t,r,f);wall(481.9,t,490.1,-28.75)
    for(const x of [483.86,488.14])addBox(sites,x,-21.77,.248,.361)
    addBox(sites,477,-10.05,.58,1.54)
    addBox(sites,508,-9,.22,.22)
  }else wall(l,t,r,f)
}
for(const [x,z] of [[43,-11.48],[103,-11.47],[1138,-105.52],[1187,-105.41]]){
  addBox(sites,x-.18,z,2.31,1.16)
  addBox(sites,x-2.23,z+.4,.58,.392,false)
  addBox(sites,x+2.04,z+1.15,.49,.45,false)
}
// Buildings flanking the connector, with an opening onto Rivonia Road.
wall(-430,northZ.at(-1)+11,609,Z[0]-11)
wall(631,northZ.at(-1)+11,1600,Z[0]-11)

function level(x,z){
  for(const b of allBlocks){
    const dx=b.w*.5-Math.abs(x-b.x),dz=b.d*.5-Math.abs(z-b.z)
    const kerb=Math.min(dx,dz)
    if(kerb<HALF-.1)continue
    if(b.j===2&&((b.i===6&&Math.abs(x-486)<4.2)||(b.i===8&&Math.abs(x-698)<4.2)))return .015
    if(b.rank&&kerb>13)return .218
    return .137*clamp((kerb-HALF+.1)*3.1,0,1)
  }
  return .006
}
function halfLength(p){
  return p.siyaya?2.381:p.kind==='quantumgl'?2.96:2.704
}
function carBox(p,parked=false){
  const half=parked?halfLength(p):(p.length||4.7)*.5
  return {x:p.x,z:p.z,w:half>2.58?1.015:.95,h:half,s:Math.sin(p.yaw||0),c:Math.cos(p.yaw||0),tall:parked||half>2.32}
}
function nearby(game,x,z){
  const cell=key(Math.floor(x/24),Math.floor(z/24))
  const list=(sites.get(cell)||[]).slice()
  const local=fixtures.get(game)?.get(cell)
  if(local)list.push(...local)
  const add=(p,parked=false)=>{
    if(Math.abs(x-p.x)<10&&Math.abs(z-p.z)<10)list.push(carBox(p,parked))
  }
  add(game.p,true)
  for(const c of game.cars?.all||[])add(c)
  if(game.patrol?.active)add(game.patrol)
  if(game.strike)for(const b of strikeBarriers(game)){
    if(Math.abs(x-b.x)<b.w+8&&Math.abs(z-b.z)<b.h+8)list.push(b)
  }
  return list
}
// Circle against oriented rectangles. Preserve tangential motion along
// parked cars and shop fronts, including when steering into a corner.
function resolve(a,list,r){
  for(let pass=0;pass<3;pass++){
    let pushed=false
    for(const b of list){
      const u=a.x-b.x,v=a.z-b.z
      const x=u*b.c+v*b.s,z=v*b.c-u*b.s
      if(Math.abs(x)>=b.w+r||Math.abs(z)>=b.h+r)continue
      let dx=x-clamp(x,-b.w,b.w),dz=z-clamp(z,-b.h,b.h)
      const gap=dx*dx+dz*dz
      if(gap>=r*r)continue
      if(gap<1e-10){
        if(b.w-Math.abs(x)<b.h-Math.abs(z))dx=(Math.sign(x)||1)*(b.w+r)-x
        else dz=(Math.sign(z)||1)*(b.h+r)-z
      }else{
        const k=r/Math.sqrt(gap)-1
        dx*=k;dz*=k
      }
      a.x+=dx*b.c-dz*b.s
      a.z+=dx*b.s+dz*b.c
      pushed=true
    }
    if(!pushed)break
  }
  const north=a.z<Z[0]-16
  a.x=clamp(a.x,(north?northX[0]:west.at(-1))-7.2,(north?northX:X).at(-1)+7.2)
  a.z=clamp(a.z,northZ[0]-7.2,Z.at(-1)+7.2)
}

export function canEnter(game){
  const p=game.p,w=game.walker
  if(!w)return false
  const s=Math.sin(p.yaw),c=Math.cos(p.yaw),x=w.x-p.x,z=w.z-p.z
  const dx=Math.max(0,Math.abs(x*c+z*s)-.95)
  const dz=Math.max(0,Math.abs(z*c-x*s)-halfLength(p))
  return dx*dx+dz*dz<=1.8**2
}

export function toggleWalk(game){
  const p=game.p
  if(game.towing||game.washing||game.hold||game.door||game.police?.checking||Math.abs(p.v)>.5)return false
  if(game.walker){
    if(!canEnter(game))return false
    game.walker=null;p.grace=.58;p.braking=false
    game.refresh?.()
    return true
  }
  const yaw=p.yaw,s=Math.sin(yaw),c=Math.cos(yaw)
  const list=nearby(game,p.x,p.z)
  // Prefer the South African right-hand driver's door. A blocked door
  // falls back to the other side before trying a point farther back.
  for(const along of [1.32,.18,-1.26])for(const side of [1,-1]){
    const x=p.x+c*side*1.562+s*along,z=p.z+s*side*1.562-c*along
    const point={x,z}
    resolve(point,list,bodyRadius+.09)
    if(Math.hypot(point.x-x,point.z-z)>.075)continue
    const traffic=game.cars?.all||[]
    if(traffic.some(car=>{
      const u=point.x-car.x,v=point.z-car.z
      if(Math.abs(u*Math.cos(car.yaw)+v*Math.sin(car.yaw))>1.31)return false
      const ahead=u*Math.sin(car.yaw)-v*Math.cos(car.yaw)
      return ahead>0&&ahead<(car.length||4.7)*.5+car.v*.62+.24
    }))continue
    Object.assign(p,{v:0,braking:true,steer:0,throttle:0,impact:0})
    game.walker={...point,y:level(point.x,point.z),yaw,v:0,turn:0,
      phase:0,motion:0,run:0,meters:0,age:0,side}
    return true
  }
  return false
}

export function stepWalk(game,keys,dt){
  const w=game.walker
  if(!w||!(dt>0))return
  const turn=(keys.right?1:0)-(keys.left?1:0)
  const walk=(keys.up?1:0)-(keys.down?1:0)
  const running=keys.brake||keys.run
  const target=walk>0?(running?4.63:1.68):walk<0?-1.16:0
  const steps=Math.ceil(dt*60),h=dt/steps
  for(let i=0;i<steps;i++){
    w.age+=h
    w.turn+=(turn-w.turn)*(1-Math.exp(-18*h))
    w.yaw=wrap(w.yaw+w.turn*(2.43-.47*w.run)*h)
    w.v+=clamp(target-w.v,-12*h,(target===0?12:8.4)*h)
    const px=w.x,pz=w.z,s=Math.sin(w.yaw),c=Math.cos(w.yaw)
    w.x+=s*w.v*h
    w.z-=c*w.v*h
    resolve(w,nearby(game,w.x,w.z),bodyRadius)
    const delta=Math.min(Math.abs(w.v*h),Math.hypot(w.x-px,w.z-pz))
    w.meters+=delta
    const speed=delta/h,run=clamp((speed-1.82)/2.6,0,1)
    w.run+=(run-w.run)*(1-Math.exp(-15*h))
    const turning=Math.abs(w.turn)*clamp(1-speed*1.4,0,1)
    w.motion+=(clamp(speed/1.13+.25*turning,0,1)-w.motion)*(1-Math.exp(-19*h))
    w.phase=wrap(w.phase+TAU*(Math.sign(w.v)*delta/(1.208+1.24*w.run)+turning*.73*h))
    const y=level(w.x,w.z)
    w.y+=(y-w.y)*(1-Math.exp(-41*h))
  }
}

// A stitched bucket hat in dark cotton with a taxi-stripe ribbon.
function hat(){
  const m=model(),navy=0x22242a,rim=0x343439
  m.loft([[-.016,.151,.17],[-.009,.153,.17],[.013,.117,.132],[.029,.109,.12],[.093,.103,.105],[.115,.092,.094],[.119,.001,.001]],navy,24)
  m.loft([[-.015,.001,.001],[-.015,.152,.169]],0x191920,24)
  for(let i=0;i<3;i++){
    const w=.142-.009*i,h=-.003+.005*i
    m.loft([[h,w,w+.018],[h+.002,w-.003,w+.016]],rim,24)
  }
  for(let [j,color] of [0xe7b341,0x962d30,0x3d714e].entries()){
    const h=.029+j*.006,w=.111-.001*j
    m.loft([[h,w,w+.012],[h+.006,w-.001,w+.011]],color,24)
  }
  m.loft([[.107,.099,.103],[.109,.098,.101]],rim,24)
  return m.mesh(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
}

// Landing occupies a shorter part of the stride at a run. Solve the knee
// from the hip and planted ankle, then let the heel swing under the thigh.
function runningLeg(phase){
  const f=(phase/TAU+1)%1
  const hip=-.043+.047*Math.cos(2*TAU*f)
  const t=((f+.59)%1)/.68
  let heel=0,z=(.25-f)*2.448
  if(t<1){
    const q=Math.sin(t*Math.PI)
    heel=q*q*(.273+.148*Math.cos(Math.PI*t))+.032*q
    z=-.392+.784*t*t*(3-2*t)-1.665*t*(1-t)*(1-2*t)
  }
  const height=.763+hip-heel,length=Math.hypot(z,height)
  const bend=Math.sqrt(Math.max(.001,.398**2-length**2*.25))/length
  const kneeY=.481+hip*.5+heel*.5+z*bend,kneeZ=z*.5+height*bend
  const leg=(y,z)=>[y/Math.hypot(y,z),z/Math.hypot(y,z)]
  return {hip,heel,z,kneeY,kneeZ,upper:leg(.865+hip-kneeY,kneeZ),lower:leg(kneeY-.098-heel,z-kneeZ)}
}
const sat=x=>clamp(x,0,1)
function driverRig(cpu){
  const actor=createLife(47,cpu).rider(19)
  const body=actor.children[0],g=body.geometry,attr=g.attributes.position
  const rest=attr.array.slice(),cap=hat()
  actor.add(cap);actor.scale.set(1.105,1.047,1.073)
  actor.name='Driver on foot'
  actor.userData.character='Sibusiso Dlamini'
  actor.userData.language='zu-ZA'
  actor.traverse(o=>{if(o.isMesh)o.layers.enable(1)})
  // Crew member 19 uses two uncuffed trouser legs, a short sleeve polo,
  // and an asymmetric wristwatch. Identify connected parts once at load.
  const starts=[],ix=g.index.array
  for(let j=0;j<ix.length;){
    const start=ix[j]
    let end=start
    do{
      end=Math.max(end,ix[j],ix[j+1],ix[j+2])
      j+=3
    }while(ix[j]<=end)
    starts.push([start,end-start+1])
  }
  const legs=starts.filter(([i,n])=>n===21&&rest[i*3+1]<.05)
  const torso=starts.find(([i,n])=>n===32&&rest[i*3+1]>.73)?.[0]
  const arms=starts.filter(([i,n])=>n===35&&rest[i*3+1]>1.18&&rest[i*3+1]<1.3)
  const split=legs[1]?.[0],left=arms[0]?.[0],right=arms[1]?.[0],head=g.userData.head
  const skull=starts.find(([i,n])=>i>=head&&n===60)?.[0]
  function pose(w,ground){
    const {phase,motion,run}=w
    const idle=(1-motion)*.022*Math.sin(2.33*w.age)
    actor.position.set(w.x,w.y,w.z)
    actor.rotation.y=Math.PI-w.yaw
    actor.userData.pose(phase,motion)
    const a=attr.array,glance=.147*Math.sin(.79*w.age)+.28*w.turn
    const sy=Math.sin(glance),cy=Math.cos(glance)
    const strand=Math.cos(phase)
    const lead=runningLeg(phase),trail=runningLeg(phase+Math.PI)
    const breath=.0035*Math.sin(2.2*w.age)*(1-motion)
    const armL=-.17+.73*strand,armR=-.17-.73*strand
    const swing=(angle)=>[Math.sin(angle),Math.cos(angle),Math.sin(angle+1.23),Math.cos(angle+1.23)]
    const arms=[swing(armL),swing(armR)]
    const inside=.11*w.turn*w.run
    for(let j=0;j<attr.count;j++){
      const i=j*3,x0=rest[i],y0=rest[i+1],z0=rest[i+2]
      let x=a[i],y=a[i+1],z=a[i+2]
      if(j<torso){
        if(run>.001){
          const k=j<split?trail:lead
          const thigh=sat((y0-.43)/.12),shoe=sat((.17-y0)/.072)
          const ry=y0-.492,rz=z0-.027*(1-sat(Math.abs(ry)/.391))
          const [ca,sa]=k.upper,[cb,sb]=k.lower
          const cy=cb+(ca-cb)*thigh,sy=sb+(sa-sb)*thigh
          const jy=k.kneeY+ry*cy+rz*sy,jz=k.kneeZ+rz*cy-ry*sy
          const angle=-1.66*k.heel,co=Math.cos(angle),si=Math.sin(angle)
          const fy=.098+k.heel+(y0-.098)*co+z0*si,fz=k.z+z0*co-(y0-.098)*si
          y+=run*(jy+(fy-jy)*shoe-y)
          z+=run*(jz+(fz-jz)*shoe-z)
        }
      }else{
        const torsoWeight=sat((y0-.819)/.539)
        if(j>=left&&j<head){
          const [s,c,ss,cc]=arms[j>=right?1:0]
          const fore=sat((1.12-y0)/.11)
          const ry=y0-1.068,rz=z0+ry*.27*fore
          const ccw=c+(cc-c)*fore,ssw=s+(ss-s)*fore
          y+=run*(1.318-.25*c+ry*ccw+rz*ssw-y)
          z+=run*(.083+.25*s+rz*ccw-ry*ssw-z)
          z+=idle*(j>=right?1:-1)
        }else if(j>=head){
          const h=x-.011,q=z-.033
          x+=h*(cy-1)+q*sy;z+=q*(cy-1)-h*sy
        }
        x-=torsoWeight*inside
        y+=run*(lead.hip-.028*Math.sin(phase)**2)+breath*torsoWeight
        z+=.166*run*torsoWeight+.015*idle
      }
      a[i]=x;a[i+1]=y;a[i+2]=z
    }
    // Use the mean of the upper skull ring as the hat anchor. This follows
    // the head turn, lean, breathing and spring in each running stride.
    let cx=0,cz=0
    if(skull!=null){
      for(let k=skull+20;k<skull+30;k++){cx+=a[k*3];cz+=a[k*3+2]}
      cap.position.set(cx*.1,a[(skull+20)*3+1]-.014,cz*.1)
    }else cap.visible=false
    cap.rotation.set(.038+.097*run,glance,-.045)
    if(!cpu){attr.needsUpdate=true;g.computeVertexNormals()}
    const shadow=actor.children[1]
    shadow.position.y=Math.max(.009,ground-w.y+.012)
  }
  return {actor,pose}
}

// Clip the shoulder camera along the full sightline so rotating next to
// a wall or parked van never puts the lens on the other side of it.
function armFraction(w,dx,dz,list){
  let ratio=1
  for(const b of list){
    if(!b.tall)continue
    const u=w.x-b.x,v=w.z-b.z
    const x=u*b.c+v*b.s,z=v*b.c-u*b.s
    const vx=dx*b.c+dz*b.s||.000001,vz=dz*b.c-dx*b.s||.000001
    const h=b.h+.153,k=b.w+.153
    const a=(-k-x)/vx,c=(k-x)/vx,d=(-h-z)/vz,e=(h-z)/vz
    const start=Math.max(Math.min(a,c),Math.min(d,e)),end=Math.min(Math.max(a,c),Math.max(d,e))
    if(start>=0&&start<ratio&&end>start)ratio=start
  }
  return ratio
}

export function walkingView(scene,cpu=false){
  let state=null,driver=null,angle=0,zoom=1,base=0
  let local
  return function update(game,cam,dt,pose){
    const walker=game.walker,w=pose||walker
    if(!walker){
      if(driver)driver.actor.visible=false
      state=null
      return
    }
    if(!local){
      local=new Map()
      scene.traverse(o=>{
        for(const [x,z,a,b] of o.userData.occupied||[]){
          // Ignore abstract lanes marked for moving people and stalls.
          if(Math.max(a,b)>4.6)continue
          addBox(local,x,z,a,b,Math.max(a,b)<.55||Math.min(a,b)>.47)
        }
      })
    }
    fixtures.set(game,local)
    if(!driver){
      driver=driverRig(cpu)
      scene.add(driver.actor)
    }
    const reset=state!==walker||!(dt>0)
    state=walker
    angle=reset?w.yaw:angle+wrap(w.yaw-angle)*(1-Math.exp(-13*dt))
    const s=Math.sin(angle),c=Math.cos(angle)
    const back=3.775+.42*w.run,offset=.526*w.side
    const dx=-s*back+c*offset,dz=c*back+s*offset
    const ratio=armFraction(w,dx,dz,nearby(game,w.x,w.z))
    zoom=reset?ratio:Math.min(ratio,zoom+(1-zoom)*(1-Math.exp(-7.5*dt)))
    base=reset?w.y:base+(w.y-base)*(1-Math.exp(-16*dt))
    const close=1-sat((zoom-.29)*2.2)
    const bob=.014*w.motion*Math.cos(2*w.phase)
    const lift=base+bob+2.045+.074*w.run-.39*close
    cam.position.set(w.x+dx*zoom,lift,w.z+dz*zoom)
    cam.lookAt(w.x+s*2.67+c*offset*.53,base+.986+close*.24,w.z-c*2.67+s*offset*.53)
    cam.fov=55+6.3*w.run+8*close+clamp((1.26-cam.aspect)*12,0,11)
    driver.actor.visible=zoom>.315
    if(driver.actor.visible)driver.pose(w,level(w.x,w.z))
  }
}
