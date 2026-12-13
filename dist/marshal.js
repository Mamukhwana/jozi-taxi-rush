// Patrol follows the driver's streets in the adjacent left-hand traffic
// lane. Headings match Shift (zero is north, positive turns to the right).
import * as T from './three.module.js'
import {angle,blocks,clamp,dist,freshTaxi,HALF,locate,northBlocks,northX,northZ,route,stops,west,wrap,X,Z} from './roads.js'
import {vehicle} from './fleet.js'

const pi=Math.PI
// The live GPS reroutes from wherever the driver is now. Keep a separate,
// fixed corridor for the current booking so a detour stays detectable.
function itinerary(index,newtown){
  const origin=index?{...stops[index-1],yaw:index<3?pi/2:-pi/2}:
    newtown?{x:-280.6,z:344,yaw:0}:freshTaxi()
  const points=route(origin,stops[index]).pts,segments=[]
  let start=0
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],len=dist(a,b)
    if(len<.01)continue
    const yaw=angle(a,b)
    const street=locate({x:(a.x+b.x)/2,z:(a.z+b.z)/2,yaw}).e.name
    segments.push({x:a.x,z:a.z,ux:(b.x-a.x)/len,uz:(b.z-a.z)/len,start,len,street})
    start+=len
  }
  return segments
}
function corridor(segments,p){
  let distance=Infinity,progress=0,street='',heading=0
  for(const line of segments){
    const x=p.x-line.x,z=p.z-line.z
    const u=clamp(x*line.ux+z*line.uz,0,line.len)
    const d=Math.hypot(x-u*line.ux,z-u*line.uz)
    if(d<distance){
      distance=d;progress=line.start+u;street=line.street
      heading=Math.sin(p.yaw)*line.ux-Math.cos(p.yaw)*line.uz
    }
  }
  return {distance,progress,street,heading}
}
// Either lane is allowed. A short overlap at a junction admits the
// incoming and outgoing headings while the taxi rounds the corner.
function onRoute(segments,p){
  const direction=p.v<-.6?-1:1
  const dx=Math.sin(p.yaw)*direction,dz=-Math.cos(p.yaw)*direction
  return segments.some(line=>{
    if(dx*line.ux+dz*line.uz<.69)return false
    const x=p.x-line.x,z=p.z-line.z,u=x*line.ux+z*line.uz
    return u>=-HALF&&u<=line.len+HALF&&Math.abs(x*line.uz-z*line.ux)<HALF+6
  })
}
function roadAt(p){
  const {e}=locate(p),h=e.h
  const side=(h?Math.sin(p.yaw):-Math.cos(p.yaw))*(p.v<-.6?-1:1)<0?-1:1
  return {h,side,c:h?e.a.z:e.a.x,yaw:h?pi*.5*side:side<0?0:pi}
}
const across=(street,p)=>street.h?p.z:p.x
const along=(street,p)=>street.h?p.x:p.z
const lane=(street,offset)=>street.c+street.side*(street.h?-offset:offset)
const point=(street,progress,offset)=>street.h?
  {x:progress,z:lane(street,offset)}:{x:lane(street,offset),z:progress}
function drivable(x,z,yaw){
  const dx=Math.sin(yaw)*1.43,dz=-Math.cos(yaw)*1.43
  for(let k=-1;k<=1;k++){
    const u=x+k*dx,v=z+k*dz
    // The two districts are joined by a single northbound corridor.
    // Test each end of the car independently as it enters the junction.
    if(u<west.at(-1)-6.9||u>X.at(-1)+6.9||v<northZ[0]-6.9||v>Z.at(-1)+6.9)return false
    const north=v<=northZ.at(-1)+6.9
    if(north&&(u<northX[0]-6.9||u>northX.at(-1)+6.9))return false
    if(!north&&v<Z[0]-6.9){
      if(Math.abs(u-620)>7.2)return false
      continue
    }
    for(const b of north?northBlocks:blocks){
      if(Math.abs(b.x-u)<b.w/2-HALF+1.04&&Math.abs(b.z-v)<b.d/2-HALF+1.04)return false
    }
  }
  return true
}
// Project oriented vehicle rectangles on both sets of axes. This works
// for angled cars as well as the two directions at a busy intersection.
function overlaps(x,z,yaw,c,h){
  const dx=c.x-x,dz=c.z-z
  if(Math.abs(dx)>6.1||Math.abs(dz)>6.1)return false
  const sn=Math.sin(yaw),cs=Math.cos(yaw),a=c.yaw??0
  const u=Math.abs(Math.cos(a-yaw)),v=Math.abs(Math.sin(a-yaw))
  if(Math.abs(dx*sn-dz*cs)>2.39+h*u+v)return false
  if(Math.abs(dx*cs+dz*sn)>.97+h*v+u)return false
  if(Math.abs(dx*Math.sin(a)-dz*Math.cos(a))>h+2.39*u+.97*v)return false
  return Math.abs(dx*Math.cos(a)+dz*Math.sin(a))<1+2.39*v+.97*u
}
function nearby(game,car,range){
  const out=[]
  for(const c of game.cars?.all||[]){
    if(Math.abs(c.x-car.x)<range&&Math.abs(c.z-car.z)<range)out.push(c)
  }
  return out
}
function clear(game,traffic,x,z,yaw){
  if(overlaps(x,z,yaw,game.p,game.p.siyaya?2.38:2.71))return false
  for(const c of traffic)if(overlaps(x,z,yaw,c,(c.length||4.6)/2))return false
  return drivable(x,z,yaw)
}
// Put a rounded turn exactly where the two left-hand lanes cross.
function turn(from,to,offset){
  const a=lane(from,offset),b=lane(to,offset)
  const x=from.h?b:a,z=from.h?a:b
  const radius=wrap(to.yaw-from.yaw)<0?Math.max(2.2,7.9-offset):7.2
  const path=[]
  for(let i=0;i<=6;i++){
    const t=i*pi/12,u=(Math.sin(t)-1)*radius,v=(1-Math.cos(t))*radius
    path.push({x:x+Math.sin(from.yaw)*u+Math.sin(to.yaw)*v,
               z:z-Math.cos(from.yaw)*u-Math.cos(to.yaw)*v})
  }
  return path
}

export class Patrol {
  constructor(newtown){
    this.newtown=newtown
    this.leg=-1
    this.x=0;this.z=0;this.yaw=0
    this.reset()
  }
  reset(){
    this.active=false;this.warning='';this.speed=0;this.braking=false
    this.elapsed=0;this.retry=0;this.wait=0;this.messages=0;this.mergeDelay=0;this.best=0
    this.street=null;this.turns=[];this.stuck=0
    this.reported=false;this.pending=null
  }
  prepare(game){
    if(this.leg===game.index)return
    this.leg=game.index;this.reset()
    this.plan=itinerary(game.index,game.newtown??this.newtown??(game.p.x< -200&&game.p.z>100))
  }
  // Snapshot the location at the kerb. Only a completed boarding may
  // consume this inspection, so a cancelled hail or detour costs nothing.
  wrongRoute(game){
    this.prepare(game)
    // An optional GPS detour still belongs to the last passenger booking.
    return !game.done&&!game.free&&!game.strike&&!onRoute(this.plan,{...game.p,v:0})
  }
  inspect(game){
    this.prepare(game)
    const street=locate(game.p).e.name
    const wrong=!game.roam&&this.wrongRoute(game)
    this.pending=wrong?{street,expected:corridor(this.plan,game.p).street}:null
    return {wrong,street}
  }
  report(game){
    this.prepare(game)
    const pickup=this.pending
    this.pending=null
    if(!pickup||game.done||game.free||game.roam||game.strike)return
    const fee=60
    game.cost+=fee
    game.events.push({name:'report',road:pickup.street,fee})
    this.reported=true
    this.call(game,pickup.expected)
    if(!this.active)this.join(game)
  }
  call(game,name){
    const road=name.replace(/ St$/,' Street').replace(/ Rd$/,' Road')
    const messages=[
      'Hayi, driver! You’re off route. Turn back now.',
      'Get back on your route, or I’ll report you to the association.',
      'Eish, driver! Get back on route. Your passengers are waiting.'
    ]
    const id=this.messages%messages.length
    this.warning=messages[id]
    game.events.push({name:'marshal',text:this.warning,clip:'marshal'+id,road})
    this.messages++;this.wait=14
  }
  release(){
    this.active=false;this.retry=.46;this.speed=0;this.braking=false
    this.turns=[];this.stuck=0
  }
  join(game){
    const p=game.p,road=roadAt(p)
    const traffic=nearby(game,p,48)
    const outer=Math.abs(across(road,p)-road.c)>3.75
    for(const offset of outer?[1.95,5.62]:[5.62,1.95]){
      for(const gap of [18,22,26,30,34,38,14,11]){
        const q=point(road,along(road,p)-gap*road.side,offset)
        if(!clear(game,traffic,q.x,q.z,road.yaw))continue
        // A new patrol must be on the same continuous stretch of road.
        // Check the intervening kerbs as well as the parking position.
        let connected=true
        for(let d=gap-5;d>1;d-=5){
          const v=point(road,along(road,p)-d*road.side,offset)
          if(!drivable(v.x,v.z,road.yaw)){connected=false;break}
        }
        if(!connected)continue
        this.x=q.x;this.z=q.z;this.yaw=road.yaw
        this.speed=clamp(Math.abs(p.v||0)*.7,2,12)
        this.offset=offset;this.street=road;this.active=true
        this.stuck=0;this.turns=[];this.retry=0;this.mergeDelay=0
        return
      }
    }
    this.retry=.45
  }
  overtake(game,traffic,dt){
    const street=this.street
    this.mergeDelay-=dt
    if(this.turns.length||this.mergeDelay>0||dist(this,game.p)<15||Math.abs(wrap(this.yaw-street.yaw))>.34)return
    const origin=along(street,this),other=this.offset<3?5.62:1.95
    const here=lane(street,this.offset),there=lane(street,other)
    let blocked=false
    for(const c of traffic){
      const reach=(along(street,c)-origin)*street.side
      if(reach< -10||reach>21)continue
      const cross=across(street,c)
      if(Math.abs(cross-there)<2.53)return
      if(reach>6.5&&reach<18&&Math.abs(cross-here)<2.17&&
          Math.abs(wrap((c.yaw??0)-street.yaw))<.4&&(c.v||0)<this.speed+1.3)blocked=true
    }
    if(!blocked)return
    // Follow an S bend into the adjacent open lane. Its first and last
    // tangent align with the road, keeping the manoeuvre on the tar.
    const span=Math.min(13,dist(this,game.p)-3)
    for(let i=1;i<=5;i++){
      const t=i/5,k=t*t*(3-2*t)
      this.turns.push(point(street,origin+t*street.side*span,this.offset+(other-this.offset)*k))
    }
    this.offset=other;this.mergeDelay=3.25
  }
  follow(game,dt){
    let p=game.p,street=this.street
    if(dist(this,p)>104){this.release();return}
    // Commit a turn when the taxi points into a crossing street.
    // Holding the previous axis during a lane change avoids false turns.
    const outside=Math.abs(across(street,p)-street.c)>HALF+.32
    if(outside||Math.abs(Math.cos(p.yaw-street.yaw))<.64){
      const next=roadAt(p)
      if(next.h!==street.h&&Math.abs(across(next,p)-next.c)<HALF+.8){
        this.turns.push(...turn(street,next,this.offset))
        street=this.street=next
      }else if(outside){this.release();return}
    }
    const traffic=nearby(game,this,28)
    if(!clear(game,traffic,this.x,this.z,this.yaw)){this.release();return}
    this.overtake(game,traffic,dt)
    const sideBySide=Math.abs(across(street,p)-lane(street,this.offset))>2.55
    const followSpeed=Math.max(0,(p.v||0)*Math.cos(p.yaw-street.yaw))
    const gap=sideBySide?.41+Math.min(10.5,followSpeed*.47):8.1+Math.min(9.8,followSpeed*.66)
    const end=point(street,along(street,p)-gap*street.side,this.offset)
    // Skip any corner samples already passed while the taxi was turning.
    while(this.turns.length){
      const q=this.turns[0]
      if(dist(this,q)>1.47&&(q.x-this.x)*Math.sin(this.yaw)-(q.z-this.z)*Math.cos(this.yaw)>0)break
      this.turns.shift()
    }
    const aim=this.turns[0]||end
    const delta=wrap(angle(this,aim)-this.yaw)
    const remaining=(along(street,end)-along(street,this))*street.side
    if(!this.turns.length&&remaining< -15){this.release();return}
    let desired=this.turns.length?Math.min(12,4.7+dist(this,aim)*.52):
      clamp(remaining*1.27+followSpeed,0,32)
    if(Math.abs(delta)>1.16)desired=Math.min(4.1,desired)
    const sn=Math.sin(this.yaw),cs=Math.cos(this.yaw)
    for(const c of traffic){
      const dx=c.x-this.x,dz=c.z-this.z,reach=sn*dx-cs*dz
      if(reach<0||Math.abs(dx*cs+dz*sn)>2.25)continue
      const ahead=Math.max(0,Math.cos((c.yaw||0)-this.yaw)*(c.v||0))
      desired=Math.min(desired,Math.max(0,(reach-6.32)*1.41+ahead*.9))
    }
    this.braking=desired<this.speed-.15||desired<.3
    this.speed+=clamp(desired-this.speed,-10*dt,6*dt)
    const distance=Math.min(this.speed*dt,this.turns.length?Infinity:Math.max(0,remaining))
    const yaw=wrap(this.yaw+clamp(delta,-distance*.41,distance*.41))
    const x=this.x+distance*Math.sin(yaw),z=this.z-distance*Math.cos(yaw)
    if(clear(game,traffic,x,z,yaw)){this.x=x;this.z=z;this.yaw=yaw}
    else{this.speed=0;this.braking=true}
    if(this.speed<.3&&dist(this,p)>27)this.stuck+=dt
    else this.stuck=0
    if(this.stuck>1.5||this.turns.length>15){
      // Drop a blocked escort before admitting a replacement farther
      // along the roadway. Never move a visible car across a queue.
      this.release()
    }
  }
  tick(game,dt){
    if(game.done){this.reset();return}
    this.prepare(game)
    if(!game.started&&!this.reported)return
    // The door animation lasts longer than the detour grace period.
    // Wait for the passenger to board before dispatching a new call,
    // and preserve the kerbside inspection through the alignment turn.
    if(game.pickup){
      if(this.active)this.follow(game,dt)
      return
    }
    const q=corridor(this.plan,game.p)
    if(q.distance<15)this.best=Math.max(this.best,q.progress)
    const back=this.best-q.progress
    // A missed turn needs more than a lane change. Allow a few seconds
    // for the driver to correct a mistake, less after a whole block.
    if(!this.warning){
      const away=q.distance>28||back>43
      this.elapsed=away?this.elapsed+dt:Math.max(0,this.elapsed-2*dt)
      const grace=(q.distance>54||back>68) ? .55 : 1.45
      if(!away||this.elapsed<grace)return
      this.call(game,q.street)
    }else{
      // A reported driver must rejoin the booked route in the correct
      // direction. Proximity alone would cancel a wrong-way pursuit.
      if(this.reported?onRoute(this.plan,game.p):q.distance<15&&(back<25||q.heading>.69&&game.p.v>0)){
        this.reset();this.best=q.progress
        return
      }
      this.wait-=dt
      if(this.wait<=0)this.call(game,q.street)
    }
    if(!this.active){
      this.retry-=dt
      if(this.retry<=0)this.join(game)
    }else this.follow(game,dt)
  }
}

// White Quest with a local association livery. Wrap the artwork around
// the stamped doors and sloping bonnet rather than floating a name tag.
function livery(){
  const c=document.createElement('canvas');c.width=1024;c.height=256
  const ctx=c.getContext('2d')
  const gold='#ffcf21',green='#13463e'
  ctx.fillStyle=green;ctx.fillRect(0,0,1024,256)
  ctx.fillStyle=gold
  for(const y of [0,230])ctx.fillRect(0,y,1024,26)
  for(let i=0;i<20;i++){
    ctx.fillStyle=i%2?green:gold
    ctx.fillRect(26*i,0,26,26);ctx.fillRect(1024-26*(i+1),230,26,26)
  }
  ctx.fillStyle='white';ctx.font='900 139px sans-serif';ctx.textAlign='center'
  ctx.fillText('TAXI MARSHAL',512,162,973)
  ctx.font='bold 37px sans-serif';ctx.fillStyle=gold
  ctx.fillText('J O H A N N E S B U R G    •    C B D',212,804)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return new T.MeshPhongMaterial({map,specular:0x171e20,shininess:41})
}
export function patrolVehicle(){
  const model=vehicle('quest',0xf7f8f4,false,31)
  model.name='Taxi marshal'
  model.userData.drive??=()=>{}
  const vertices=[],uv=[],idx=[]
  const sheet=(n,m,fn)=>{
    const base=vertices.length/3
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/m,k=base+j*(n+1)+i
      vertices.push(...fn(u,v));uv.push(u,v)
      if(i<n&&j<m)idx.push(k,k+1,k+n+2,k,k+n+2,k+n+1)
    }
  }
  for(const s of [-1,1]){
    sheet(12,2,(u,v)=>{
      const z=(.89-1.78*u)*s
      const width=.866+.006*Math.max(0,-z)+.019*Math.max(0,z-.34)
      return [s*(width+(v===0?-.005:.008)),.42+.384*v+.022*z,z]
    })
  }
  sheet(8,4,(u,v)=>{
    const x=(.5-u)*1.034,z=-1.81+v*.401
    return [x,.876+v*.069+.006*Math.abs(x),z+.086*x*x]
  })
  for(const s of [-1,1])sheet(1,1,(u,v)=>[(u-.5)*s*.744,1.545+.151*v,.195+.094*s])
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx);geo.computeVertexNormals()
  const decals=new T.Mesh(geo,livery())
  decals.receiveShadow=true;model.add(decals)
  // Low-profile amber roof lamps and a black bracket each side of the
  // association sign share a single vertex-coloured draw call.
  const body=new T.BoxGeometry().toNonIndexed(),points=[],colours=[]
  const box=(x,y,z,w,h,d,hex)=>{
    const c=new T.Color(hex),p=body.attributes.position
    for(let i=0;i<p.count;i++){
      points.push(x+w*p.getX(i),y+h*p.getY(i),z+d*p.getZ(i))
      colours.push(c.r,c.g,c.b)
    }
  }
  box(0,1.516,.195,1.186,.059,.221,0x1b2023)
  box(0,1.62,.195,.773,.179,.18,0x252828)
  for(const s of [-1,1]){
    box(.513*s,1.462,.195,.077,.093,.186,0x202122)
    box(.478*s,1.593,.195,.172,.095,.188,0xf58216)
    box(.478*s,1.648,.195,.181,.015,.191,0x3b3931)
    for(let i=-1;i<=1;i++)box((.478+.05*i)*s,1.593,.195,.04,.058,.195,0xffc63e)
  }
  body.dispose()
  const light=new T.BufferGeometry()
  light.setAttribute('position',new T.Float32BufferAttribute(points,3))
  light.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  light.computeVertexNormals()
  const lamps=new T.Mesh(light,new T.MeshPhongMaterial({vertexColors:true,shininess:52,specular:0x373634}))
  lamps.receiveShadow=true;lamps.castShadow=true;model.add(lamps)
  return model
}
