// Local coordinates in metres, +X east and -Z north. The CBD grid is
// straightened, its edges shortened and streets opened for two-way play.
export const X=[-180,-90,0,180,250,335,430,525,620,715,810,905,1000,1095,1190,1285,1380,1475,1570]
// The two added Newtown streets have their own indexing to preserve the
// original signal offsets, traffic seeds, rank blocks and mesh references.
export const west=[-275,-380]
export const Z=[-282,-188,-94,0,94,188,282,376,470,564]
const vertical=['Gerard Sekoto','Henry Nxumalo','Ntemi Piliso','Pixley ka Isaka Seme','Fraser','Simmonds','Harrison','Loveday','Rissik','Joubert','Eloff','Hoek','King George','Klein','Edith Cavell','Twist','Quartz','Nugget','End']
const southern=['Eloff','Von Brandis','Kruis','Smal','Von Wielligh','Delvers','Troye']
const horizontal=['Sophie de Bruyn','De Villiers','Plein','Lilian Ngoyi','Rahima Moosa','Kerk','Pritchard','Helen Joseph','Albertina Sisulu','Commissioner']
export function street(h,i,x,z){
  if(h && i>=20)return ['Grayston Dr','Maude St','Fifth St','Sandton Dr','Katherine St'][i-20]
  if(!h&&i>=30){
    if(z> -1620)return 'M1 North'
    return ['Alice Ln','West St','Rivonia Rd','Daisy St','Katherine St'][i-30]
  }
  if(h&&i===7&&x<0)return x < -275?'Dolly Rathebe Rd':'President St'
  if(!h&&i>=X.length)return i===X.length?'Miriam Makeba St':'Margaret McIngana St'
  if(h) return (i===1&&x<380?'Gwigwi Mrwebi':horizontal[i])+(i===8?' Rd':' St')
  return ((z>10&&southern[i-10])||vertical[i])+' St'
}
export function rng(n){return ()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/4294967296}
export const clamp=(x,a,b)=>Math.min(Math.max(x,a),b), dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const angle=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z), wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
export const nodes=[],edges=[],blocks=[],lanes=[]
export const HALF=8.25
const exists=(h,i,j)=>h? !(i===2&&j===2 || i===1&&(j===13||j===14)): !(i===14&&j<2)
for(let i=0;i<X.length;i++){
  for(let j=0;j<Z.length;j++){
    const x=X[i],z=Z[j], id=i*Z.length+j
    const n={x,z,id,i,j,edges:[]}
    nodes.push(n)
    if(i>=X.length-1||j>=Z.length-1)continue
    let bree=i===2&&(j===1||j===2),mtn=(i===13||i===14)&&j<2
    if(bree&&j!==1||mtn&&(i!==13||j!==0))continue
    let w=X[i+Number(mtn)+1]-x,d=Z[j+Number(mtn||bree)+1]-z
    blocks.push({i,j,x:x+w/2,z:z+d/2,w,d,rank:bree?'Bree':mtn?'MTN':null})
  }
}
for(let n of nodes){
  for(let h of [true,false]){
    let {i,j}=n, k=h?j:i, u=h?i:j
    if((h?i>=X.length-1:j>=Z.length-1)||!exists(h,k,u))continue
    let b=nodes[n.id+(h?Z.length:1)]
    let e={a:n,b,h,i:k,name:street(h,k,n.x+(h?40:0),n.z+(h?0:40)),length:dist(n,b)}
    edges.push(e);n.edges.push(e);b.edges.push(e)
  }
}
for(let h of [true,false]){
  const axis=h?X:Z,cross=h?Z:X
  cross.forEach((c,i)=>{
    let start=null
    for(let j=0;j<axis.length;j++){
      if(j<axis.length-1&&exists(h,i,j)){
        if(start===null)start=j
      }else if(start!==null){
        let min=axis[start],max=axis[j]
        if(max-min>=80)lanes.push({h,c,i,min,max,crossings:axis.slice(start,j+1)})
        start=null
      }
    }
  })
}
// Miriam Makeba runs the full length of Sci-Bono and the brewery.
function connect(a,b,h){
  const i=h?a.j:a.i
  const e={a,b,h,i,length:dist(a,b),name:street(h,i,(a.x+b.x)/2,(a.z+b.z)/2)}
  edges.push(e);a.edges.push(e);b.edges.push(e)
}
let east=nodes.slice(0,Z.length)
const columns=[east]
for(const [k,x] of west.entries()){
  const i=X.length+k,ns=[]
  for(let j=0;j<Z.length;j++){
    if(j===6)continue
    const z=Z[j],n={x,z,id:nodes.length,i,j,edges:[]}
    nodes.push(n);ns[j]=n
    connect(n,east[j],true)
    if(j>0)connect(ns[j===7?5:j-1],n,false)
    if(j===Z.length-1)continue
    const w=east[j].x-x,d=Z[j===5?7:j+1]-z
    blocks.push({i,j,x:x+w/2,z:z+d/2,w,d,newtown:j===5?(k?'west':'east'):null})
  }
  const junctions=ns.filter(Boolean)
  lanes.push({h:false,c:x,i,min:Z[0],max:Z.at(-1),junctions})
  columns.unshift(ns);east=ns
}
for(const [j,c] of Z.entries()){
  if(j===6)continue
  lanes.push({h:true,c,i:j,min:west.at(-1),max:X[0],junctions:columns.map(a=>a[j])})
}
// Compact northern district. The trunk road compresses the journey from
// the CBD to Sandton. Appending the graph preserves CBD node and lane IDs.
export const sandtonStops=[
  {name:'Sandton City',x:547,z:-1765.6},
  {name:'Nelson Mandela Square',x:562,z:-1905.6},
  {name:'Gautrain Taxi Rank',x:678,z:-1905.6},
  {name:'The Leonardo',x:564,z:-2055.6}
]
export const northX=[330,475,620,765,910],northZ=[-2200,-2050,-1900,-1760,-1620]
export const northBlocks=[]
const linkX=620
const northNodes=northX.map((x,a)=>northZ.map((z,b)=>{
  const i=30+a,j=20+b,n={x,z,id:nodes.length,i,j,edges:[],north:true}
  nodes.push(n)
  if (a<northX.length-1&&b<northZ.length-1) {
    const w=northX[a+1]-x,d=northZ[b+1]-z
    northBlocks.push({i,j,x:x+w/2,z:z+d/2,w,d,col:a,row:b})
  }
  return n
}))
function northLane(junctions,h){
  const n=junctions[0],end=junctions.at(-1)
  for(let k=1;k<junctions.length;k++)connect(junctions[k-1],junctions[k],h)
  lanes.push({h,c:h?n.z:n.x,i:h?n.j:n.i,min:h?n.x:n.z,max:h?end.x:end.z,junctions,north:true})
}
for(const ns of northNodes){
  // A single through lane avoids traffic teleporting at the district gate.
  northLane(ns[0].x===linkX?[...ns,nodes[X.indexOf(linkX)*Z.length]]:ns,false)
}
for(let j=0;j<northZ.length;j++)northLane(northNodes.map(ns=>ns[j]),true)

// Bounds used by the swept vehicle discs. The workshop and car wash
// each have a recessed entrance opposite Lilian Ngoyi Street.
const serviceBays=new Map([[6,486],[8,698]])
function insideBay(p){
  if(p.z>=-HALF||p.z< -28.6)return
  for(const x of serviceBays.values())if(Math.abs(p.x-x)<=4.1)return x
}
// Index each wall once, expanded by a complete taxi footprint. Each physics
// step then tests only the handful of wall faces in the current block.
const cellSize=48,cells=new Map(),rowStride=128
function cell(x,z){return Math.floor(x/cellSize)+rowStride*Math.floor(z/cellSize)}
function wall(x0,z0,x1,z1){
  const box={x:(x0+x1)/2,z:(z0+z1)/2,w:(x1-x0)/2,h:(z1-z0)/2}
  for(let i=Math.floor((x0-4)/cellSize);i<=Math.floor((x1+4)/cellSize);i++){
    for(let j=Math.floor((z0-4)/cellSize);j<=Math.floor((z1+4)/cellSize);j++){
      const k=i+rowStride*j
      if(!cells.has(k))cells.set(k,[])
      cells.get(k).push(box)
    }
  }
}
const inset=HALF+.45
for (const b of [...blocks,...northBlocks]) {
  const x0=b.x-b.w/2+inset,x1=b.x+b.w/2-inset,z0=b.z-b.d/2+inset,z1=b.z+b.d/2-inset
  if(b.j===2&&serviceBays.has(b.i)){
    const x=serviceBays.get(b.i)
    wall(x0,z0,x-4.1,z1);wall(x+4.1,z0,x1,z1);wall(x-4.1,z0,x+4.1,-28.6)
  } else wall(x0,z0,x1,z1)
}
wall(-500,northZ.at(-1)+inset,linkX-inset,Z[0]-inset)
wall(linkX+inset,northZ.at(-1)+inset,1750,Z[0]-inset)

export const stops=[
  {name:'Loveday Street',x:566,z:-5.6,add:5,off:0,limit:40},
  {name:'Eloff Street',x:784,z:-5.6,add:3,off:2,limit:45},
  {name:'MTN Taxi Rank',x:1160,z:-99.6,add:8,off:6,limit:105},
  {name:'Rahima Moosa Street',x:964,z:99.6,add:2,off:4,limit:125},
  {name:'Harrison Street',x:394,z:99.6,add:1,off:2,limit:115},
  {name:'Bree Taxi Rank',x:84,z:-5.6,add:0,off:5,limit:115}
]
export function locate(p){
  // Keep the wash on Lilian Ngoyi. The back of the bay is geographically
  // closer to Joubert Street, which has no entrance to the wash.
  if(insideBay(p)!=null)p={x:p.x,z:0,yaw:Math.PI/2}
  const heading=p.yaw==null?null:Math.abs(Math.sin(p.yaw))>.71
  let best=Infinity,res
  for(let e of edges){
    let x=clamp(p.x,e.a.x,e.b.x),z=clamp(p.z,e.a.z,e.b.z)
    let d=(p.x-x)**2+(p.z-z)**2
    if(heading!==null&&e.h!==heading)d+=60
    if(d<best){res={x,z,e};best=d}
  }
  return res
}
// Route planning with an initial heading bias and a cost for extra turns.
// Every waypoint is a street intersection except the pickup and drop points.
// Guide the outbound taxi along Bree, then leave the MTN rank via Twist.
// The return route approaches Metro Mall via Ntemi Piliso and Lilian Ngoyi.
const waypoints=[
 [],[],[{x:1089.4,z:-5.6},{x:1089.4,z:-99.6}],
 [{x:1290.6,z:-99.6},{x:1290.6,z:99.6}],[],
 [{x:-5.6,z:99.6},{x:-5.6,z:-5.6}]
]
function mainRoute(p,target){
  const i=stops.indexOf(target)
  if(i<0)return null
  const points=i===0?[{x:-280.6,z:344},{x:-280.6,z:-5.6},target]:[stops[i-1],...waypoints[i],target]
  let best=Infinity,at=-1
  for(let j=1;j<points.length;j++){
    let a=points[j-1],b=points[j],vertical=a.x===b.x
    let across=vertical?Math.abs(p.x-a.x):Math.abs(p.z-a.z)
    let along=vertical?(p.z-a.z)*Math.sign(b.z-a.z):(p.x-a.x)*Math.sign(b.x-a.x)
    let len=dist(a,b)
    if(across>13.9||along < -16||along>len+15)continue
    let facing=Math.abs(wrap(p.yaw-angle(a,b)))
    let score=across+Math.max(0,-along,along-len)+facing*8
    if(score<best){at=j;best=score}
  }
  if(at<0)return null
  let a=points[at-1],q=points[at],pts=[{x:p.x,z:p.z},...points.slice(at)]
  // Anchor the turn to the lane the taxi is actually travelling in.
  if(at<points.length-1){
    pts[1]=a.x===q.x?{x:p.x,z:q.z}:{x:q.x,z:p.z}
    if(dist(p,pts[1])<3||Math.abs(wrap(angle(p,pts[1])-angle(a,q)))>1.7)pts.splice(1,1)
  }
  let len=pts.slice(1).reduce((d,v,k)=>d+dist(pts[k],v),0)
  return {pts,len,cost:len,street:locate(p).e.name}
}
// The street costs only change when the start or destination segment
// changes. Reuse the two searches between junctions. Each GPS refresh
// still computes the first turn and kerb approach from the live position.
let origin,destination,trees
function roadTree(a,b,source){
  if(a.e!==origin||b.e!==destination){
    origin=a.e;destination=b.e;trees=[]
  }
  // Exactly at an endpoint there is no initial heading bias.
  const end=source===a.e.a?0:1
  const atNode=source.x===a.x&&source.z===a.z
  if(trees[end]?.atNode===atNode)return trees[end]
  const score=new Float64Array(nodes.length).fill(Infinity),from=[],q=[source]
  score[source.id]=0
  while(q.length){
    q.sort((a,b)=>score[b.id]-score[a.id])
    const n=q.pop()
    for(const e of n.edges){
      if(e===a.e||e===b.e)continue
      let m=n===e.a?e.b:e.a,via=from[n.id]||a
      let turn=(via.x===n.x&&m.x===n.x||via.z===n.z&&m.z===n.z)?0:11
      let s=score[n.id]+e.length+turn
      if(s<score[m.id]){score[m.id]=s;from[m.id]=n;q.push(m)}
    }
  }
  return trees[end]={score,from,atNode}
}
export function route(p,target){
  // Keep guidance on the driveway when arriving or reversing out. The
  // short final leg is outside the public road graph.
  if(target.entryX!=null){
    const a={x:p.x,z:p.z},b={x:target.x,z:target.z}
    if(Math.abs(p.x-target.entryX)<4.1&&p.z>=-28.6&&p.z<=HALF){
      const len=dist(p,target)
      return {pts:[a,b],len,cost:len,street:target.road}
    }
    const entry={x:target.entryX,z:target.entryZ}
    const r=route(p,entry),length=dist(entry,b)
    r.pts.push(b);r.len+=length;r.cost+=length
    return r
  }
  const bay=insideBay(p)
  if(bay!=null){
    const entry={x:bay,z:-5.6,yaw:Math.PI}
    const r=route(entry,target),length=dist(p,entry)
    r.pts.unshift({x:p.x,z:p.z});r.len+=length;r.cost+=length
    return r
  }
  const guide=mainRoute(p,target)
  if(guide)return guide
  const a=locate(p),b=locate(target)
  let choices=[]
  function option(points){
    let pts=[{x:p.x,z:p.z}],cost=0,len=0,prev=p.yaw
    for(let q of [...points,target]){
      let last=pts[pts.length-1],d=dist(last,q)
      if(d<.1)continue
      let an=angle(last,q),turn=Math.abs(wrap(an-prev))
      cost+=d+(turn>2.35?100:turn>.9?12:0)
      prev=an;len+=d
      if(pts.length>1&&Math.abs(wrap(angle(pts.at(-2),last)-an))<.37)pts.pop()
      pts.push({x:q.x,z:q.z})
    }
    if(pts.length===1)pts.push(target)
    len=pts.slice(1).reduce((n,q,i)=>n+dist(pts[i],q),0)
    choices.push({pts,len,cost,street:a.e.name})
  }
  if(a.e===b.e)option([])
  else for(let source of [a.e.a,a.e.b]){
    const {score,from}=roadTree(a,b,source)
    for(let end of [b.e.a,b.e.b]){
      if(!Number.isFinite(score[end.id]))continue
      let pts=[]
      for(let n=end;n;n=from[n.id])pts.unshift(n)
      option(pts)
    }
  }
  const best=choices.sort((a,b)=>a.cost-b.cost)[0]
  if(a.e.a.north||b.e.a.north){
    // Draw the long M1 leg in a left-hand lane. The GPS starts at the
    // actual taxi and terminates at the selected kerb, never at a median.
    const pts=best.pts
    for(let i=1;i<pts.length;i++){
      const u=pts[i-1],v=pts[i]
      if(Math.abs(u.x-linkX)>HALF||Math.abs(v.x-linkX)>HALF||Math.abs(v.z-u.z)<18)continue
      const lane=linkX+Math.sign(v.z-u.z)*5.6
      if(i>1){
        const prev=pts[i-2]
        u.x=lane
        if(Math.abs(prev.z-u.z)<HALF)u.z=i===2?prev.z:u.z-Math.sign(u.x-prev.x)*5.6
      }
      if(i<pts.length-1){
        const next=pts[i+1]
        v.x=lane
        if(Math.abs(next.z-v.z)<HALF)v.z-=Math.sign(next.x-v.x)*5.6
      }
    }
    best.len=pts.slice(1).reduce((n,q,i)=>n+dist(pts[i],q),0)
  }
  return best
}
export function instructions(p,r){
  let pts=r.pts,q=pts[1],a=angle(p,q),t=wrap(a-p.yaw),d=dist(p,q),action='straight'
  if(pts.length>2&&Math.abs(t)<.8){t=wrap(angle(q,pts[2])-a);if(d<8)d=0}
  else if(Math.abs(t)>.8) d=0
  else return {action:'stop',d,road:r.street}
  if(Math.abs(t)>2.5)action='uturn'
  else if(Math.abs(t)>.67)action=t<0?'left':'right'
  return {action,d,road:r.street}
}
export function lights(n,time){
  // Green wave for traffic on Lilian Ngoyi Street
  const s=((time-n.i*1.75+n.j*2.1+7.5)%16+16)%16
  return [s<6.6?2:s<7.35?1:0,s>=8&&s<14.6?2:s>=14.6&&s<15.35?1:0]
}
// Driving physics use metres per second.
export const topSpeed=140/3.6
const tick=1/60
const bounds={west:west.at(-1)-5.4,east:X.at(-1)+5.4,north:northZ[0]-5.4,south:Z.at(-1)+5.4}
function smooth(t){
  t=clamp(t,0,1)
  return t*t*(3-2*t)
}
export function freshTaxi(){return {x:460,z:-5.6,yaw:Math.PI/2,v:0,steer:0,impact:0,grace:0,reverseDelay:0,braking:false,throttle:0}}
export function drive(p,dt,keys){
  // A 140 km/h taxi travels less than one collision radius per step.
  // Split any longer catch-up interval so the nose cannot skip a kerb.
  if(dt<=tick)return advance(p,dt,keys)
  const n=Math.ceil(dt/tick)
  let hit=0
  for(let i=0;i<n;i++)hit=Math.max(hit,advance(p,dt/n,keys))
  return hit
}
function advance(p,dt,keys){
  const accel=!!keys.up,rev=!!keys.down,hand=keys.brake||(accel&&rev),speed=Math.abs(p.v)
  const digital=Number(!!keys.right)-Number(!!keys.left)
  const steer=digital||(Number.isFinite(keys.steer)?clamp(keys.steer,-1,1):0)
  const fast=smooth((speed-16)/16)
  // The shared brake/reverse pedal holds the van still briefly at the
  // kerb. Lifting and pressing again selects reverse immediately.
  p.reverseDelay=!rev||hand ? 0 : p.v>0 ? .34 : Math.max(0,(p.reverseDelay||0)-dt)
  p.braking=!!(hand||p.reverseDelay||accel&&p.v<0)
  p.throttle=+(!p.braking&&(accel||rev))
  if(!hand){
    if(accel){
      const pull=5.9*(1-speed/40)+1.1*smooth((speed-16)/8)
      const governor=1-.88*smooth((speed-topSpeed+1.5)/1.5)
      p.v+=dt*(p.v<0?10:pull*governor)
    }else if(rev){
      p.v=p.reverseDelay?Math.max(0,p.v-dt*10):p.v-dt*3.4
    }
  }
  const friction=dt*(hand ? 16 : accel||rev ? .1 : .82+speed*.045)
  p.v=Math.abs(p.v)<=friction ? 0 : clamp(p.v-Math.sign(p.v)*friction,-6,topSpeed)
  // Keep full lock in tight rank turns. At speed, soften the first
  // steering input and limit lateral acceleration, even on a touch tap.
  const response=steer?7.5-2.35*fast:13
  p.steer+=(steer-p.steer)*(1-Math.exp(-response*dt))
  const yawRate=Math.min(speed*.231,1.95,(23-8.5*fast)/(speed+1))
  p.yaw+=p.steer*dt*Math.sign(p.v)*yawRate*(hand?1.35:1)
  if(!steer&&speed>.5){
    const delta=Math.round(p.yaw/(Math.PI/2))*Math.PI/2-p.yaw
    const lock=Math.abs(p.steer),error=Math.abs(delta)
    const city=lock<.25&&error<.36?1:0
    const cruise=(1-smooth(lock/.52))*(1-smooth((error-.26)/.18))
    p.yaw+=delta*(1-Math.exp(-4*dt))*(city+(cruise-city)*fast)
  }
  p.yaw=wrap(p.yaw)
  let s=Math.sin(p.yaw),c=Math.cos(p.yaw)
  p.x+=s*p.v*dt;p.z-=c*p.v*dt
  let hit=0,px=p.x,pz=p.z
  // Swept footprint approximated by three overlapping discs, sliding along kerbs.
  for(let pass=0;pass<2;pass++){
    const obstacles=cells.get(cell(p.x,p.z))
    if(obstacles)for(let d=-1.58;d<=1.58;d+=1.58){
      let x=p.x+s*d,z=p.z-c*d
      for(let b of obstacles){
        let {w,h}=b
        if(Math.abs(x-b.x)>w+1||Math.abs(z-b.z)>h+1)continue
        let dx=x-clamp(x,b.x-w,b.x+w),dz=z-clamp(z,b.z-h,b.z+h),l=Math.hypot(dx,dz)
        if(l>0&&l<1){p.x+=dx*(1/l-1);p.z+=dz*(1/l-1)}
      }
    }
    p.x=clamp(p.x,bounds.west,bounds.east)
    if(p.z<Z[0]-30)p.x=clamp(p.x,northX[0]-5.4,northX.at(-1)+5.4)
    p.z=clamp(p.z,bounds.north,bounds.south)
    if(p.x===px&&p.z===pz)break
  }
  if(Math.hypot(px-p.x,pz-p.z)>.0001){
    let f=Math.abs((px-p.x)*s-(pz-p.z)*c)/(speed*dt+.0001)
    hit=clamp(f*speed/12,0,1)
    if(f>.52)p.v*=-.12
    else p.v*=1-clamp(f,0,.12)
  }
  p.impact=Math.max(hit,p.impact-dt*2,0);p.grace=Math.max(0,p.grace-dt)
  return hit
}
export function recover(p,target){
  let {e,x,z}=locate(p),a=angle(p,route(p,target).pts[1])
  let sign=e.h?(Math.sin(a)>=0?1:-1):(-Math.cos(a)>0?1:-1)
  Object.assign(p,{x:x+(e.h?0:sign*5.6),z:z-(e.h?sign*5.6:0),yaw:e.h?sign*Math.PI/2:sign>0?Math.PI:0,v:0,steer:0,grace:2,reverseDelay:0,throttle:0,braking:false})
}
