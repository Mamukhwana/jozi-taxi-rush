import {hailsFor} from './hails.js'
import {stepWalk} from './walking.js'
import {Patrol} from './marshal.js'
import {shifts,serviceFor,visitFor,slideAt} from './time.js'
import {X,Z,lanes,nodes,stops,clamp,dist,rng,lights,freshTaxi,drive,route,recover} from './roads.js'
const palette=[0xeeeeee,0xfdfbf6,0xbec3c7,0x737f84,0x243248,0x961b23,0xdcc8a1,0x22252d,0x137098,0xc8cace,0xeeeae6]
const kinds=['taxi','sedan','hatch','bakkie','taxi','suv','sedan','hatch','taxi','hatch','sedan']
// Keep the lane random sequence stable between releases. Model choice uses
// the car's existing ID so the same driver keeps the same car on each circuit.
export function trafficBody(kind,id){
  const k=(id*17+7)%19
  if(kind==='hatch')return k<10?'polo':k<16?'citi':kind
  if(kind==='bakkie')return k<16?'hilux':kind
  if(kind==='sedan')return k<16?'quest':kind
  return kind
}
const stopOffset=13,crossingExit=10.4
const bodyLength={polo:3.972,citi:3.815,hilux:5.325,quest:4.62,taxi:5.38,siyaya:4.725,bakkie:5.25}
// Relative demand along a continuous 24-hour clock. The established
// daytime fleet and its random sequence stay unchanged at a factor of one.
const demandCurve=[[0,.15],[260,.15],[300,.22],[335,.43],[365,.80],[400,1.25],
  [420,1.47],[495,1.47],[570,1],[1170,1],[1260,.44],[1380,.19],[1440,.15]]
function density(minutes){
  for(let i=1;i<demandCurve.length;i++){
    const [t,b]=demandCurve[i]
    if(minutes>t)continue
    const [from,a]=demandCurve[i-1]
    return a+(b-a)*(minutes-from)/(t-from)
  }
  return demandCurve[0][1]
}
function fleet(seed,p,minutes=660){
  const all=[],lines=[],rand=rng(seed)
  for(let l of lanes){
    const L=l.max-l.min
    const intersections=l.junctions||l.crossings.map(v=>nodes[l.h?X.indexOf(v)*Z.length+l.i:l.i*Z.length+Z.indexOf(v)])
    const positions=intersections.map(n=>l.h?n.x:n.z)
    for(let side of [-1,1])for(let outer of [true,false]){
      let offset=outer?5.62:1.95
      let lane=l.c+(l.h?-1:1)*side*offset
      const count=Math.floor(L/(l.h?(outer?52:33):(outer?61:43))),list=[],phase=rand()
      for(let i=0;i<count;i++){
        let u=l.min+((i+phase+rand()*.44)%count)*L/count
        let x=l.h?u:lane,z=l.h?lane:u
        if(dist(p,{x,z})<9||l.h&&side===1&&outer&&l.c===0&&u>=435&&u<=590)continue
        if(!l.h&&(l.north?intersections.some(n=>Math.abs(n.z-u)<10):Z.some(v=>Math.abs(v-u)<10)))continue
        let kind=kinds[Math.floor(rand()*kinds.length)]
        const minibus=kind==='taxi'
        if(minibus&&(i+l.i+Number(outer))%3===0)kind='siyaya'
        const id=all.length,model=trafficBody(kind,id)
        let c={kind,id,model,color:minibus?0xfdfdfd:palette[Math.floor(rand()*palette.length)],x,z,u,side,outer,
          yaw:l.h?Math.PI/2*side:side>0?Math.PI:0,v:6+rand()*3,cruise:(outer?7:9)+rand()*5,
          length:bodyLength[model]||4.3,braking:false,ignore:0,nextLight:0}
        all.push(c);list.push(c)
      }
      list.sort((a,b)=>(a.u-b.u)*side)
      lines.push({list,l,side,lane,intersections,positions,base:list.length,phase,reserve:[]})
    }
  }
  // Keep vehicles in view when the time changes. Traffic enters and
  // leaves beyond both the active camera and the parked taxi.
  let serial=all.length
  function visible(game,x,z){
    if(!game)return false
    const near=q=>(q.x-x)**2+(q.z-z)**2<210**2
    return near(game.p)||(game.walker&&near(game.walker))||(game.patrol?.active&&near(game.patrol))
  }
  function join(line,game){
    const {l,side,lane,list,intersections}=line,span=l.max-l.min
    let best=12,u
    // Candidate slots are centred between successive cars on the loop.
    // Try either side of a junction if a slot falls on a zebra crossing.
    for(let i=0;i<Math.max(list.length,1);i++){
      const a=list[i]?.u??l.min
      const b=list[i+1]?.u??((list[0]?.u??l.min)+span)
      const half=(b-a)*.5
      if(half<=best)continue
      for(const offset of [0,-14,14,-28,28]){
        const headway=half-Math.abs(offset)
        if(headway<=best)break
        const mid=a+half+offset,t=mid>=l.max?mid-span:mid
        const x=l.h?t:lane,z=l.h?lane:t
        if(visible(game,x,z)||Math.hypot(p.x-x,p.z-z)<12)continue
        if(l.h&&side===1&&l.c===0&&lane< -4&&t>=435&&t<=590)continue
        if(intersections.some(n=>Math.abs((l.h?n.x:n.z)-t)<12))continue
        best=headway;u=t;break
      }
    }
    if(u==null)return false
    let c=line.reserve.pop()
    if(!c){
      const id=serial++,other=list[Math.floor(rand()*list.length)]
      if(!other)return false
      const {kind,color,outer,yaw,cruise}=other,model=trafficBody(kind,id)
      c={kind,id,model,color,x:l.h?u:lane,z:l.h?lane:u,u,side,outer,yaw,v:Math.min(cruise,6),cruise,
        length:bodyLength[model]||4.3,braking:false,ignore:0,nextLight:0}
    }else Object.assign(c,{u,x:l.h?u:lane,z:l.h?lane:u,v:Math.min(c.cruise,6),braking:false,ignore:0,nextLight:0})
    let index=list.findIndex(q=>q.u>u)
    list.splice(index<0?list.length:index,0,c)
    return true
  }
  function adjust(game){
    const minute=Math.floor(game?.minutes??minutes)
    const factor=density(minute)
    this.minute=minute
    this.factor=factor
    let changed=false
    for(const line of lines){
      const {list,side,base,phase}=line
      const wanted=Math.max(0,Math.floor(base*factor+phase)-(line.recovering||0))
      if(wanted===list.length)continue
      const previous=list.length
      if(wanted<previous){
        // Retire evenly spaced vehicles instead of emptying one end of a
        // street. When a nearby vehicle is protected, retry next minute.
        let due=phase
        const share=(previous-wanted)/previous
        for(let i=previous-1;i>=0;i--){
          due+=share
          const c=list[i]
          if(due<1||visible(game,c.x,c.z))continue
          if(c===game?.rivals?.opponent||c===game?.rivals?.driver)continue
          setCrossing(this,c,null)
          line.reserve.push(list.splice(i,1)[0])
          due--
        }
      }else{
        list.sort((a,b)=>a.u-b.u)
        while(list.length<wanted&&join(line,game)){}
        if(side<0)list.reverse()
      }
      if(previous!==list.length)changed=true
    }
    if(changed){
      all.length=0
      for(const line of lines)all.push(...line.list)
    }
  }
  const cars={all,lines,adjust,crossings:[new Uint16Array(nodes.length),new Uint16Array(nodes.length)]}
  cars.adjust()
  // Seed ownership only once, for cars already in the intersection.
  // New/recycled cars join outside this area or update at lane wrap.
  for(const line of lines)for(const car of line.list)
    setCrossing(cars,car,occupiedNode(line,car.u))
  return cars
}
// Opposing lanes and perpendicular traffic share the same junction phase.
// A signal is a pure function of node and simulation time.
const sampleTime=new Float64Array(nodes.length).fill(-1),signals=new Array(nodes.length)
function green(n,time,h){
  const i=n.id
  if(sampleTime[i]!==time){
    sampleTime[i]=time
    signals[i]=lights(n,time)
  }
  return signals[i][h?0:1]===2
}

// Ownership is per junction and axis, not an all-cars collision scan.
function setCrossing(cars,car,node,h=car.yaw===Math.PI/2||car.yaw===-Math.PI/2){
  const previous=car.crossing
  if(previous===node)return
  const count=cars.crossings?.[h?0:1]
  if(previous&&count)count[previous.id]--
  if(node&&count)count[node.id]++
  car.crossing=node
}
function occupiedNode({positions,intersections},u){
  for(let i=0;i<positions.length;i++){
    const delta=positions[i]-u
    if(delta>=-crossingExit&&delta<=crossingExit)return intersections[i]
    if(delta>crossingExit)break
  }
  return null
}
function tickTraffic(game,dt){
  if(game.cars.minute!==Math.floor(game.minutes))game.cars.adjust?.(game)
  const {p,walker,patrol,time,cars}=game,peak=cars.factor>1
  const halfLength=p.siyaya?2.36:2.62,spread=p.siyaya?1.45:1.57
  const canHit=!(walker||game.towing||game.washing||game.hold>0)
  const braking=-dt*8,power=dt*3
  for(const {list,l,side,lane,intersections,positions} of cars.lines){
    const h=l.h,axis=h?p.x:p.z,across=Math.abs((h?p.z:p.x)-lane)
    const walkerGap=walker?Math.abs((h?walker.z:walker.x)-lane):Infinity
    if(across>370&&walkerGap>370)continue
    const onFoot=walkerGap<1.45,footAxis=onFoot?(h?walker.x:walker.z):0
    const escort=patrol?.active&&Math.abs((h?patrol.z:patrol.x)-lane)<2.05
    const patrolAxis=escort?(h?patrol.x:patrol.z):0
    const span=l.max-l.min,last=list.length-1,reverse=side<0?1:0
    const inLane=across<2.02,nearLane=canHit&&across<=6
    for(let j=0;j<=last;j++){
      const c=list[j],next=list[j===last?0:j+1],u=c.u
      c.prevX=c.x;c.prevZ=c.z;c.renderStep=time
      // The leading car may already have wrapped at the end of the road.
      let separation=(next.u-u)*side+span
      if(separation>=span)separation-=span
      if(separation===span)separation=0
      const queueDistance=Math.max(5.7,((c.length||4.3)+(next.length||4.3))*.5+.55)
      let gap=last===0?Infinity:separation-queueDistance
      if(game.claims.length)for(const job of game.claims){
        if(job.line?.list!==list||time-job.start>9)continue
        const ahead=(job.car.u-u)*side
        if(ahead>0)gap=Math.min(gap,ahead-6)
      }
      if(inLane&&c.ignore<=0){
        const d=(axis-u)*side
        if(d>0)gap=Math.min(gap,d-6.25)
      }
      if(onFoot){
        const d=(footAxis-u)*side
        if(d>0)gap=Math.min(gap,d-c.length*.5-.91)
      }
      if(escort){
        const d=(patrolAxis-u)*side
        if(d>0&&d<35)gap=Math.min(gap,d-5.7)
      }
      // Maintain the first intersection at or ahead of u in sorted road
      // coordinates. Both loops also handle wraparound and respawning.
      let index=c.nextLight
      while(index<positions.length&&positions[index]<u)index++
      while(index>0&&positions[index-1]>=u)index--
      c.nextLight=index
      const stop=index-reverse,node=intersections[stop]
      const delta=node?(positions[stop]-u)*side-stopOffset:Infinity
      if(node&&c.crossing!==node&&delta<34){
        // A slow queue on the far side must leave enough room to
        // clear the crossing before a vehicle commits to entering it.
        const blocked=gap<delta+stopOffset+crossingExit&&
          (next.v<3.5||peak&&next.braking)
        const occupied=cars.crossings?.[h?1:0]?.[node.id]>0
        if(blocked||occupied||!green(node,time,h))gap=Math.min(gap,delta)
      }
      gap=Math.max(0,gap)
      const ideal=Math.min(c.cruise,Math.sqrt(gap*6.8),gap*1.3)
      c.braking=ideal<c.v-.35||ideal<1
      c.v+=clamp(ideal-c.v,braking,power)
      let advance=Math.min(c.v*dt,gap)
      let nextU=u+side*advance,wrapped=nextU>l.max||nextU<l.min
      if(wrapped){
        const entry=occupiedNode({positions,intersections},nextU+(nextU>l.max?-span:span))
        if(entry&&cars.crossings?.[h?1:0]?.[entry.id]>0){
          nextU=side>0?l.max:l.min
          advance=Math.abs(nextU-u)
          c.v=0;c.braking=true;wrapped=false
        }
      }
      c.u=nextU
      if(wrapped){
        c.u+=nextU>l.max?-span:span
        setCrossing(cars,c,occupiedNode({positions,intersections},c.u),h)
      }else{
        if(c.crossing&&(c.u-(h?c.crossing.x:c.crossing.z))*side>crossingExit)
          setCrossing(cars,c,null,h)
        if(node&&advance>0&&advance>delta+1e-7&&c.crossing!==node)
          setCrossing(cars,c,node,h)
      }
      if(h)c.x=c.u;else c.z=c.u
      c.ignore=Math.max(0,c.ignore-dt)
      if(!nearLane||Math.abs((h?p.x:p.z)-c.u)>6)continue
      // A taxi following another vehicle stays behind the rear bumper,
      // including while stopped at a red light or queueing at a rank.
      const nx=Math.sin(p.yaw),nz=-Math.cos(p.yaw)
      const along=(h?nx:nz)*side
      const noseGap=(c.u-(h?p.x:p.z))*side
      const following=Math.abs(along)>.87 && across<1.89
        && noseGap>1.4 && noseGap<c.length*.5+halfLength
      if(following&&along>0&&p.v>=0){
        let vHit=Math.max(0,p.v*along-c.v)
        if(vHit>2.15&&!p.grace&&!c.ignore){game.hit(Math.min(1,vHit/12),c);c.ignore=3.4}
        const shift=side*(c.length*.5+halfLength+.01-noseGap)
        if(l.h)p.x-=shift;else p.z-=shift
        p.v=Math.min(p.v,c.v)
        continue
      }
      if(c.ignore||p.grace)continue
      let collided=false
      for(let k=-1;k<=1&&!collided;k++){
        const px=p.x+nx*spread*k,pz=p.z+nz*spread*k
        let dx=px-c.x,dz=pz-c.z,ext=c.length*.5-1
        if(l.h)dx-=clamp(dx,-ext,ext);else dz-=clamp(dz,-ext,ext)
        if(dx*dx+dz*dz<3.36)collided=true
      }
      if(collided){
        let impact=Math.min(1,Math.hypot(nx*p.v-(l.h?side*c.v:0),nz*p.v-(l.h?0:side*c.v))/14)
        if(impact>.1){game.hit(impact,c);p.v*=.23}
        p.grace=.72;c.ignore=1.6
      }
    }
  }
}
export class Shift{
  constructor(seed=4732,newtown=false,period=1,origin=null){
    this.newtown=!!newtown
    this.period=period
    this.minutes=shifts[period].start
    this.patrol=new Patrol(this.newtown)
    this.p=freshTaxi()
    this.damage=0;this.dents=[];this.cost=0;this.roam=null;this.free=false;this.odometer=0;this.dirt=.12;this.walker=null;this.towing=0;this.washing=0
    if(newtown)Object.assign(this.p,{x:-280.6,z:344,yaw:0})
    if(origin)Object.assign(this.p,{x:origin.x,z:origin.z,yaw:origin.yaw??Math.PI/2,grace:2})
    this.cars=fleet(seed,this.p,this.minutes)
    this.time=0;this.events=[];this.started=false
    this.index=0;this.left=newtown?220:stops[0].limit;this.board=0;this.delivered=0
    this.earnings=0;this.onTime=0;this.hits=0;this.hold=0
    this.claims=[];this.lastHit=-2;this.done=false;this.nav=route(this.p,this.target);this.nextNav=0
    this.door=0;this.planStop()
    this.hails=hailsFor(this);this.pickup=null;this.streetBoard=0;this.streetTotal=0;this.reports=0
  }
  planStop(){
    this.service=serviceFor(this)
    this.visit=visitFor(this.p,this.target,this.service)
    this.readyAt=null
  }
  changeTime(period){
    this.period=period;this.minutes=shifts[period].start;this.cars.adjust?.(this)
    // Once the driver can see the queue the riders stay put.
    if(!this.roam&&!this.hold&&dist(this.p,this.target)>80)this.planStop()
  }
  get target(){return this.roam||stops[this.index]}
  explore(target,free=false){
    if(this.hold)return
    if(free){this.free=true;this.hails=[]}
    this.roam=target
    this.patrol.reset()
    this.near=false;this.wrongSide=false
    if(target)this.service={add:0,off:0,queue:0}
    else this.planStop()
    this.refresh()
  }
  hit(strength,other){
    const vehicle=other?.model!=null&&other.id!=null
    if(!vehicle&&(this.time-this.lastHit<1||strength<.13))return
    strength=Math.max(.13,strength)
    this.lastHit=this.time;this.hits++;this.p.impact=strength;this.left-=2
    const {x,z,yaw,v}=this.p,s=Math.sin(yaw),c=Math.cos(yaw)
    let dx=other?other.x-x:s*Math.sign(v||1),dz=other?other.z-z:-c*Math.sign(v||1)
    let ax=(dx*c+dz*s)/1.02,az=(-dx*s+dz*c)/2.55
    const extent=Math.max(Math.abs(ax),Math.abs(az),.001)
    const dent={x:ax/extent,z:az/extent,strength}
    this.dents=[...this.dents,dent].sort((a,b)=>b.strength-a.strength).slice(0,12)
    this.damage=Math.min(100,this.damage+Math.max(1,Math.round(3*strength+31*strength*strength)))
    this.p.yaw+=clamp(dent.x*.085*strength*Math.sign(dent.z||1),-.09,.09)
    if(vehicle){
      const sin=Math.sin(other.yaw),cos=Math.cos(other.yaw)
      const u=-dx*cos-dz*sin,w=(dx*sin-dz*cos)/(other.length*.5)
      const k=Math.max(Math.abs(u),Math.abs(w),.001)
      other.damage=Math.max(5,Math.round(74*strength))
      other.dents=[{x:u/k,z:w/k,strength}]
      other.v=0;other.braking=true
      this.claims.push({car:other,start:this.time,provider:other.id%4})
    }
    this.events.push({name:'crash',strength,insured:vehicle})
  }
  reset(){if(this.hold||this.walker||this.towing||this.washing)return;this.patrol.reset();recover(this.p,this.target);this.refresh();this.events.push({name:'recover'})}
  refresh(){
    this.nav=route(this.p,this.target)
    this.nextNav=this.time+.14
  }
  // Street riders alight at the next scheduled stop. A street pickup
  // never advances the route, resets the clock or creates a stop bonus.
  nearbyHail(){
    if(this.free||this.strike||this.hold||this.walker||this.towing||this.washing||
       this.police?.checking||this.done||this.board>=14)return null
    const p=this.p
    let best=null,nearest=42
    for(const h of this.hails){
      if(Math.abs(h.x-p.x)>42||Math.abs(h.z-p.z)>42||Math.cos(h.yaw-p.yaw)<.87)continue
      const dx=h.x-p.x,dz=h.z-p.z,s=Math.sin(h.yaw),c=Math.cos(h.yaw)
      const cross=Math.abs(dx*c+dz*s),ahead=dx*s-dz*c
      if(cross>5.35||ahead< -6.6||Math.abs(ahead)>=nearest)continue
      nearest=Math.abs(ahead)
      best={hail:h,meters:Math.round(nearest),kerb:cross<1.85,ready:cross<1.85&&nearest<6.6&&Math.abs(p.v)<.85}
    }
    return best
  }
  collect(){
    const offer=this.nearbyHail()
    if(!offer?.ready)return false
    if(this.roam)this.explore(null)
    this.pickup=offer.hail
    this.hails.splice(this.hails.indexOf(this.pickup),1)
    this.started=true
    this.stopService=this.service
    this.service={off:0,add:1,queue:1}
    this.visit=visitFor(this.p,this.pickup,this.service)
    this.arrivalYaw=this.p.yaw
    Object.assign(this.p,{v:0,braking:true,steer:0,impact:0})
    this.hold=.00001
    this.check=this.patrol.inspect(this)
    return true
  }
  streetArrival(){
    this.hold=0;this.door=0;this.board++;this.streetBoard++;this.streetTotal++
    this.pickup=null
    this.service={...this.stopService,off:this.stopService.off+1}
    this.stopService=null
    this.visit=visitFor(this.p,this.target,this.service)
    this.events.push({name:'street',place:this.target.name,wrong:this.check.wrong})
    if(this.check.wrong){this.patrol.report(this);this.reports++}
    this.check=null
  }
  arrive(){
    let {off,add}=this.service,name=this.target.name,onTime=this.left>=0
    this.rivals?.finishStop(this,onTime)
    let fare=off*18+(onTime?15:0)
    this.streetBoard=0;this.earnings+=fare;this.board+=add-off;this.delivered+=off;this.onTime+=Number(onTime)
    this.events.push({name:'stop',off,add,fare,onTime,place:name})
    this.hold=0;this.door=0
    if(this.index===stops.length-1){this.done=true;this.events.push({name:'finish'});return}
    this.index++;this.left=this.target.limit;this.planStop();this.refresh()
  }
  updateClaims(){
    // Detach wrecks only after the circular lane iteration has finished.
    for(let i=this.claims.length-1;i>=0;i--){
      const claim=this.claims[i],car=claim.car
      if(!claim.line){
        const line=this.cars.lines.find(l=>l.list.includes(car))
        if(!line){this.claims.splice(i,1);continue}
        claim.line=line;line.recovering=(line.recovering||0)+1
        line.list.splice(line.list.indexOf(car),1)
        const j=this.cars.all.indexOf(car)
        if(j>=0)this.cars.all.splice(j,1)
      }
      if(this.time-claim.start>=9&&car.crossing)setCrossing(this.cars,car,null,claim.line.l.h)
      if(this.time-claim.start>=14){
        claim.line.recovering--
        car.damage=0;car.dents=null
        claim.line.reserve.push(car)
        this.claims.splice(i,1)
      }
    }
  }
  tick(dt,keys){
    if(this.done||this.police?.checking)return
    if(keys.up||keys.down)this.started=true
    this.time+=dt
    if(this.started){
      this.minutes=(this.minutes+dt*.4)%1440
      if(!this.hold&&!this.free)this.left-=dt
    }
    if(this.towing||this.washing||this.walker){
      this.p.v=0;this.p.braking=true;this.p.throttle=0
      if(this.walker)stepWalk(this,keys,dt)
      tickTraffic(this,dt);this.updateClaims()
      for(const mode of ['towing','washing']){
        if(this[mode]>0){
          this[mode]=Math.max(0,this[mode]-dt)
          if(this[mode]===0){
            if(mode==='washing')this.dirt=0
            this.events.push({name:mode})
          }
        }
      }
      return
    }
    if(!this.hold){
      const reverse=this.p.v<0
      const impact=drive(this.p,dt,keys)
      this.odometer+=Math.abs(this.p.v)*dt;this.dirt=Math.min(1,this.dirt+Math.abs(this.p.v)*dt/5900)
      if(impact>.35)this.hit(impact,{x:this.p.x+Math.sin(this.p.yaw)*(reverse?-1:1),z:this.p.z-Math.cos(this.p.yaw)*(reverse?-1:1)})
    }
    tickTraffic(this,dt);this.updateClaims()
    this.police?.tick(this,dt)
    this.rivals?.tick(this,keys,dt)
    if(this.roam){
      this.near=dist(this.p,this.roam)<9
      if(this.time>=this.nextNav)this.refresh()
      return
    }
    this.near=Math.abs(this.p.x-this.target.x)<8.9&&Math.abs(this.p.z-this.target.z)<2.2
    const dir=this.target.z>0?-1:1
    this.wrongSide=this.near&&Math.sin(this.p.yaw)*dir<.90
    if(!this.hold&&this.near&&!this.wrongSide&&Math.abs(this.p.v)<1.42){
      this.visit=visitFor(this.p,this.target,this.service)
      this.arrivalYaw=this.p.yaw
      this.p.v=0;this.p.braking=true;this.p.steer=0;this.p.impact=0
      this.hold=.00001
      this.events.push({name:'queue',index:this.index})
    }
    if(this.hold>0){
      // The driver cannot pull away until the last rider clears the step
      // and the latch closes. The fare timer stops on reaching the kerb.
      const v=this.visit,old=this.hold
      this.hold+=dt
      const delta=(this.pickup?.yaw??dir*Math.PI/2)-this.arrivalYaw
      this.p.yaw=this.arrivalYaw+Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,this.hold/.55)
      this.door=slideAt(this.hold,v)
      if(old<v.approach&&this.hold>=v.approach)this.events.push({name:'slide'})
      if(old<v.close&&this.hold>=v.close)this.events.push({name:'latch'})
      if(this.hold>=v.end){
        if(this.pickup)this.streetArrival()
        else this.arrive()
        this.near=false
      }
    }
    if(this.time>=this.nextNav)this.refresh()
    this.patrol.tick(this,dt)
  }
}
