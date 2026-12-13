// A stop is sampled from the same simulation clock as the sliding panel.
// The queue and the actors are independent of the render frame rate.
import * as T from './three.module.js'
import {cabin,seat,seatPath} from './seating.js'

const pi=Math.PI,stepCycle=2*pi/1.208
const sat=u=>Math.min(1,Math.max(0,u))
const mix=(a,b,t)=>a+(b-a)*t
const smooth=t=>{t=sat(t);return t*t*(3-2*t)}
const between=(a,b,t)=>smooth((t-a)/Math.max(.001,b-a))
const turn=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t
const at=(x,z,y)=>({x,z,y})
const blend=(p,q,f)=>at(mix(p.x,q.x,f),mix(p.z,q.z,f),p.y==null||q.y==null?undefined:mix(p.y,q.y,f))
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
// Trapezoidal timing keeps the middle of a walk at a constant speed.
function ease(t,b=.176){
  t=sat(t)
  return t<b?t*t/(2*b*(1-b)):t>1-b?1-(1-t)*(1-t)/(2*b*(1-b)):(t-.5*b)/(1-b)
}
// A rank or a roadside hail defines its own kerb. Bearings follow the
// driving simulation (north is zero). A waiting person faces local +Z.
function streetFrame(target){
  const bearing=target.yaw??(target.z>0?-pi/2:pi/2)
  const rightX=Math.cos(bearing),rightZ=Math.sin(bearing)
  const towardRoad=Math.atan2(rightX,rightZ)
  const rank=!!target.name?.includes('Taxi Rank')
  return {target,rightX,rightZ,towardRoad,rank}
}
const queueGap=1.032
function queuePoint(s,i){
  const {target,rightX,rightZ}=s
  const offset=s.rank?1.12*between(2,5,i):.316*between(2,4,i)
  const left=3.62+offset+.092*Math.sin(i*3.71),back=i*queueGap
  return at(target.x-left*rightX-back*rightZ,target.z-left*rightZ+back*rightX)
}
function stopSpace(game,door,target=game.target){
  const {p}=game,s=streetFrame(target)
  const w=door.host?.scale.x||1,l=door.host?.scale.z||1
  const inset=door.step-(door.width<1.4?.36:.38)
  const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
  const x=p.x+door.x*w*cos-door.z*l*sin,z=p.z+door.x*w*sin+door.z*l*cos
  // The boarding path follows the physical door as the driver straightens
  // up. The kerb and the waiting line remain fixed to the street.
  const local=(out=0,forward=0,y)=>at(x-out*cos+forward*sin,z-out*sin-forward*cos,y)
  const seatLocal=(u,v,h)=>local((door.x-u)*w,(door.z-v)*l,h+inset+.012)
  const across=q=>(target.x-q.x)*s.rightX+(target.z-q.z)*s.rightZ
  const height=q=>.016+.128*between(2.573,2.735,across(q))
  const step=door.step+.019
  const depth=Math.max(.91,2.65-across({x,z})+(s.rank?1.96:1.16))
  const small=door.width<1.4
  const width=door.width
  const towardTaxi=Math.atan2(cos,sin)
  const outside=q=>(x-q.x)*cos+(z-q.z)*sin
  const head=queuePoint(s,0),watch=Math.atan2(p.x-head.x,p.z-head.z)
  const glance=turn(s.towardRoad,watch,.54)
  return {...s,glance,local,seatLocal,height,step,depth,small,width,towardTaxi,outside,top:door.top,
    occupied:game.board|0,dispatch:!!door.host}
}

function handle(s,slide){
  // A slider moves out on the runners before moving rearwards.
  const off=(s.small?.119:.134)*between(0,.241,slide)
  const along=(s.small?.46:.725)-s.width*.906*between(.123,1,slide)
  return s.local(.551+off,along-.177)
}
function line(s,rank,standBack){
  // Compress the moving queue into a gentle curve from kerb to vehicle.
  const behind=rank*queueGap
  const distance=behind+standBack
  const slope=Math.min(.768,(s.depth-.59)*.56)
  const outward=.595+Math.min(s.depth-.595,distance*slope)
  const forward=.11-distance+.28*Math.min(distance*slope,s.depth-.595)
  return s.local(outward,forward)
}

function boarding(s,v,i,t,off,add){
  const source=queuePoint(s,i)
  const start=v.board+i*v.spacing,dt=t-start
  const slide=smooth((t-v.approach)/(v.open-v.approach))
  const head=i===0
  const initial=head?handle(s,0):line(s,i,.109)
  const approach=ease(t/Math.max(.01,v.approach))
  const room=off?1.29:0
  const aside=room*between(v.approach,v.open+.24,t)*(1-between(v.board-1.08,v.board,t))
  const left=Math.max(0,i-Math.min(add,Math.max(0,(t-v.board)/v.spacing)))
  let q=blend(source,initial,approach)
  if(t>=v.approach){
    if(head){
      // Release the handle as the slider rolls back on its own momentum.
      const shift=between(v.approach+.069,v.open+(off?.115:-.028),t)
      q=blend(initial,line(s,0,room),shift)
      if(t>v.open+.115)q=line(s,0,aside)
    }else q=line(s,left,aside+.109*(1-slide))
  }
  if(i>=add){
    const next=queuePoint(s,i-add)
    const settle=between(v.close-.29,v.close+.21+distance(q,next)/1.34,t)
    return {q:blend(q,next,settle),bend:0,face:settle,yaw:s.towardRoad,hand:0,wave:0,hide:false}
  }
  const hand=head?between(v.approach-.25,v.approach,t)*(1-between(v.approach+.403,v.approach+.655,t)):0
  const bend=between(-.131,.375,dt)*(.88+(s.small?.12:0))
  let face=between(-.48,-.005,dt)
  if(head)face=Math.max(face,between(v.approach-.31,v.approach,t))
  const wave=head?1-between(0,.304,t):0
  if(dt<0)return {q,bend,face,yaw:s.towardTaxi,hand,wave,hide:false}
  const target=seat(s.small,Math.max(0,s.occupied-off)+i)
  const edge=line(s,0,0),base=s.height(edge)
  const tread=s.local(-.086,.098,s.step)
  const aisle=s.seatLocal(target.aisle,target.start,target.floor)
  const last=i===add-1
  const pause=last?1.585:.93
  if(dt<.54){
    q=blend(edge,tread,ease(dt/.54,.12))
    q.y=mix(base,s.step,between(.11,.54,dt))
  }else if(dt<pause){
    q=blend(tread,aisle,ease((dt-.54)/.39,.16))
    const grab=last?between(.89,1.33,dt):0
    // The last commuter turns back towards the rear runner, pulling
    // the door forward before allowing it to coast into its latch.
    return {q,bend,face:1,yaw:s.towardTaxi-pi*grab,hand:grab*.92,hide:false,wave:0}
  }else{
    const elapsed=dt-pause
    const path=seatPath(target,elapsed)
    q=s.seatLocal(path.x,path.z,target.floor)
    const pivot=between(0,.367,elapsed)
    const yaw=turn(s.towardTaxi-(last?pi:0),s.towardTaxi-pi/2+path.turn,pivot)
    const settled=elapsed>=target.seconds
    return {q,bend:1-path.lower,face:1,yaw,hand:last?.92*(1-pivot):0,
      wave:0,seated:path.lower,target,inside:true,
      hide:!s.dispatch&&t>=v.end-.12,settled}
  }
  return {q,bend,face:1,yaw:s.towardTaxi,hand,wave,hide:false}
}

function alighting(s,v,i,t,lastOut){
  const dt=t-v.alight-i*v.spacing
  const wait=s.towardTaxi+pi
  const target=seat(s.small,Math.max(0,s.occupied-1-i))
  const aisle=s.seatLocal(target.aisle,target.start,target.floor)
  if(dt<-.52){
    const elapsed=-dt-.52
    const path=seatPath(target,elapsed)
    const q=s.seatLocal(path.x,path.z,target.floor)
    const rise=1-path.lower
    const face=s.towardTaxi-pi/2+path.turn
    // Stand facing forward, turn sideways to pass knees, then move
    // towards the front of the minibus before facing the pavement.
    const aisleYaw=target.walk<target.start?0:pi
    const head=turn(s.towardTaxi-pi/2+aisleYaw,wait-pi/2,between(target.toRow-.21,target.toRow+.14,elapsed))
    const yaw=turn(wait,turn(head,face,between(target.seconds-.81,target.seconds-.38,elapsed)),between(0,.35,elapsed))
    return {q,bend:rise,face:1,yaw,hand:0,wave:0,seated:path.lower,target,
      inside:true,hide:elapsed>target.seconds}
  }
  let q
  const h=s.step,u=Math.max(-.52,dt)
  const high=mix(aisle.y,h,between(-.52,-.059,u))
  const bend=(s.small?.99:.904)*(1-between(.253,.807,u))
  let face=1-between(.209,.945,u),yaw=wait,hand=0
  if(u<.39){
    q=blend(aisle,s.local(.27,.111),ease((u+.52)/.91,.12))
  }else{
    const step=u-.39
    const across=Math.min(s.depth+.486+(i%2)*.405,.27+step*1.39)
    const forward=.111+step*.407+Math.max(0,step-(s.depth-.245)/1.39)*.97
    q=s.local(across,forward)
  }
  if(lastOut){
    const closeProgress=ease((t-v.close)/.961,.25)
    const turnBack=between(.37,1.463,dt)
    const leave=between(v.end-.146,v.end-.146+.34+s.depth/1.29,t)
    const gripped=blend(handle(s,1),handle(s,0),closeProgress)
    if(u>=.39)q=blend(s.local(.27,.111),gripped,turnBack)
    q=blend(q,s.local(s.depth+.59,.681+Math.max(0,t-v.end-.78)*1.16),leave)
    yaw=turn(wait,s.towardTaxi,turnBack);face=Math.max(face,turnBack)*(1-leave)
    hand=between(v.close-.338,v.close-.045,t)*(1-between(v.end-.20,v.end+.065,t))
  }
  q.y=mix(high,s.height(q),between(.166,.685,dt))
  return {q,bend,face,yaw,hand,wave:0,hide:false}
}

// Pose is derived from travelled distance, not elapsed frame count, so the
// planted foot stays close to the ground when the queue briefly pauses.
function position(actor,s,sample,t,clock,id){
  const a=sample(t),obj=actor.mesh
  if(a.hide){obj.visible=false;return}
  if(a.settled&&actor.settled)return
  actor.settled=a.settled
  obj.visible=true
  const b=sample(t-.036).q,c=sample(t+.036).q
  const speed=t<=0?0:distance(b,c)/.072
  let move=sat(speed/1.01)
  const q=a.q
  if(actor.previous&&Math.abs(t-actor.lastT)<.55){
    actor.phase+=distance(actor.previous,q)*stepCycle
  }else if(!actor.previous||t===0)actor.phase=actor.offset
  let yaw=actor.yaw
  if(t<=0||yaw==null)yaw=id===0?s.glance:s.towardRoad+.29*Math.sin(3.245*id)
  if(speed>.022)yaw=Math.atan2(c.x-b.x,c.z-b.z)
  yaw=turn(yaw,a.yaw,a.face)
  if(actor.yaw!=null&&t>0)yaw=turn(actor.yaw,yaw,sat((t-actor.lastT)*15))
  actor.yaw=yaw;actor.previous=q;actor.lastT=t
  obj.position.set(q.x,q.y??s.height(q),q.z)
  obj.rotation.y=yaw
  const signal=a.wave*(.968+.032*Math.sin(clock*5.2))
  const floor=obj.position.y,scale=obj.scale.y,out=s.outside(q)
  let entry=null
  if(a.hand||a.bend||a.inside){
    const direction=-Math.cos(yaw-s.towardTaxi)
    const grip=Math.max(.67,1.18+((s.small?1.03:1.218)-floor-1.219*scale)*1.96)
    const clearance=(s.top-.025-floor+.51*between(.286,.7,out))/scale
    // Follow both treads with the leading shoe instead of making both feet
    // rise at the same time. Scale the offset for different body heights.
    const foot=stride=>{
      const z=out+direction*stride*scale
      const ground=s.height(q)
      const sole=mix(ground,s.step,1-between(-.04,.134,z))
        +(s.small?.112:.238)*(1-between(-.404,-.16,z))
      return Math.min(.236,Math.max(-.184,(sole-floor)/scale))
    }
    entry={grip:floor>.33?1.08:grip,clearance,foot:a.inside?null:foot,
      inside:a.inside||out<0,seated:a.seated,small:s.small,hip:a.target?a.target.hip-a.target.floor:0}
  }
  // Idle passengers shift their weight, without paying to regenerate their
  // complete mesh on every frame.
  const still=!move&&!signal&&!a.hand&&!a.bend
  if(still&&actor.still&&clock-actor.sampled<.163)return
  actor.still=still;actor.sampled=clock
  obj.userData.pose(actor.phase+(still?.67*Math.sin(clock*.955+id):0),move,a.hand,a.bend,signal,entry)
}

export function riders(scene,life,cpu=false){
  const waiting=new T.Group(),exiting=new T.Group(),seats=cabin(life)
  const roadside=new T.Group(),hailing=new Map()
  roadside.name='Roadside commuters'
  scene.add(waiting,exiting,roadside)
  let index=-1,queue=[],off=[],finished=[],last,shift
  function create(parent,id){
    const mesh=life.rider(id);parent.add(mesh)
    return {mesh,id,phase:0,offset:(id*2.39996)%(2*pi)}
  }
  function release(actor){if(actor){actor.mesh.removeFromParent();actor.mesh.userData.dispose()}}
  function hailKey(h){return h.id??[h.x,h.z,h.yaw].join('/')}
  function personId(key){
    if(Number.isFinite(key))return Math.abs(Math.trunc(key))%24
    let n=0
    for(const c of String(key))n=(Math.imul(n,31)+c.charCodeAt(0))|0
    return Math.abs(n)%24
  }
  function signal(game,actor,h){
    const s=streetFrame(h),q=queuePoint(s,0),mesh=actor.mesh
    const dx=game.p.x-q.x,dz=game.p.z-q.z
    const approach=1-between(28,52,Math.hypot(dx,dz))
    const clock=game.time
    const raised=approach*(.966+.034*Math.sin(clock*5.2+actor.offset))
    const yaw=turn(s.towardRoad,Math.atan2(dx,dz),.6*approach)
    const frame=Math.floor(clock*(approach?(cpu?11:24):5))
    mesh.visible=true;mesh.position.set(q.x,.144,q.z);mesh.rotation.y=yaw
    actor.yaw=yaw;actor.previous=q;actor.lastT=0;actor.phase=actor.offset
    if(actor.frame===frame&&Math.abs(actor.raised-raised)<.025)return
    actor.frame=frame;actor.raised=raised
    mesh.userData.pose(actor.offset+.64*Math.sin(clock*.92+actor.offset),0,0,0,raised)
  }
  // Keep the same mesh, costume and stride from the first wave until the
  // hand closes the door from inside. Hails are independent of stop queues.
  function roadsideRiders(game,door){
    for(const actor of hailing.values())actor.seen=false
    const focus=game.walker||game.p
    function encounter(h,boardingNow){
      const key=hailKey(h)
      let actor=hailing.get(key)
      if(actor?.seen)return
      const limit=(cpu?71:129)+(actor?16:0)
      if(!boardingNow&&((focus.x-h.x)**2+(focus.z-h.z)**2>limit*limit))return
      if(!actor){
        actor=create(roadside,personId(key))
        actor.mesh.userData.hailId=key
        hailing.set(key,actor)
      }
      actor.seen=true
      if(boardingNow&&game.visit){
        const s=stopSpace(game,door,h)
        position(actor,s,t=>boarding(s,game.visit,0,Math.max(0,t),0,1),game.hold||0,game.time,0)
      }else signal(game,actor,h)
    }
    if(!game.done){
      if(game.pickup)encounter(game.pickup,true)
      for(const h of game.hails||[])encounter(h,false)
    }
    for(const [key,actor] of hailing){
      if(!actor.seen){release(actor);hailing.delete(key)}
    }
  }
  function clear(){
    queue.forEach(release);off.forEach(release)
    queue=[];off=[]
  }
  function retire(clock){
    if(last&&last.visit&&last.hold>last.visit.close-.19){
      // Boarded passengers are now represented by the moving cabin.
      // Keep the surplus queue and disembarked actors on the pavement.
      for(let i=0;i<last.add;i++)if(queue[i]){release(queue[i]);queue[i]=null}
      finished.push({...last,queue,off,clock})
      queue=[];off=[]
    }else clear()
  }
  function display(s,v,t,clock,line,leaving,add){
    for(let i=0;i<line.length;i++){
      const actor=line[i]
      if(!actor)continue
      if(add&&v)position(actor,s,f=>boarding(s,v,i,Math.max(0,f),leaving.length,add),t,clock,i)
      else{
        const mesh=actor.mesh,q=queuePoint(s,i)
        mesh.visible=true;mesh.position.set(q.x,s.height(q),q.z)
        mesh.rotation.y=s.towardRoad+.25*Math.sin(i*3.74)
        if(actor.idle==null||clock-actor.idle>(i===0&&add?.09:.23)){
          actor.idle=clock
          mesh.userData.pose(.35*Math.sin(clock*1.7+i),0,0,0,i===0&&add?.963:0)
        }
      }
    }
    for(let i=0;i<leaving.length;i++){
      const actor=leaving[i]
      if(!v){actor.mesh.visible=false;continue}
      position(actor,s,f=>alighting(s,v,i,f,!add&&i===leaving.length-1),t,clock,i)
    }
  }
  return function update(game,door){
    life.update?.(game.time,game.walker||game.p,waiting,exiting)
    if(!door)return
    const clock=game.time
    if(door.prepare){
      const h=game.hold||0,v=game.visit,service=game.service
      let occupied=game.board||0
      if(h&&v){
        const leave=Math.min(service.off,Math.max(0,(h-v.alight+1.9)/v.spacing))
        const board=Math.min(service.add,Math.max(0,(h-v.board-.68)/v.spacing))
        occupied+=board-leave
      }
      door.prepare(occupied,h>0)
    }
    if(shift!==game){
      clear();seats.reset()
      for(const actor of hailing.values())release(actor)
      hailing.clear()
      for(const old of finished){old.queue.forEach(release);old.off.forEach(release)}
      finished=[];last=null;index=-1;shift=game
    }
    seats.update(game,door,game.pickup?personId(hailKey(game.pickup)):null)
    roadsideRiders(game,door)
    const active=game.index!==index||game.done&&last
    if(active){
      retire(clock);index=game.index;last=null
    }
    for(let k=finished.length-1;k>=0;k--){
      const old=finished[k],age=clock-old.clock
      if(age>15||age<0||distance(game.p,old.space.target)>68){
        old.queue.forEach(release);old.off.forEach(release);finished.splice(k,1);continue
      }
      display(old.space,old.visit,old.visit.end+age,clock,old.queue,old.off,old.add)
    }
    const service=game.pickup?(game.stopService||last?.service||game.target):(game.service||game.target)
    if(game.done||!service||!game.target)return
    const close=distance(game.walker||game.p,game.target)<(cpu?83:163)
    if(!close){if(queue.length||off.length)clear();return}
    const add=service.add|0,total=Math.max(add,service.queue|0)
    while(queue.length>total)release(queue.pop())
    while(off.length>service.off)release(off.pop())
    while(queue.length<total)queue.push(create(waiting,index*5+queue.length))
    for(let i=0;i<service.off;i++){
      const id=seats.rider(i)??(index*5+i+9)
      if(off[i]?.id!==id){release(off[i]);off[i]=create(exiting,id)}
    }
    const space=stopSpace(game,door)
    const visit=game.pickup?last?.visit:game.visit,hold=game.pickup?0:game.hold
    last={space,visit,hold,add,service}
    display(space,visit,hold,clock,queue,off,add)
  }
}
