import {edges,route,stops,angle,dist,freshTaxi,sandtonStops} from './roads.js'
import {workshop} from './workshop.js'
import {wash} from './wash.js'
const yellow='#ffce15'
function path(ctx,pts,color,w){
  ctx.beginPath()
  pts.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](p.x,p.z))
  ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke()
}
function point(ctx,p,c,r){
  ctx.beginPath();ctx.arc(p.x,p.z,r,0,Math.PI*2)
  ctx.fillStyle=c;ctx.fill()
}
function grid(ctx,w,p,r){
  ctx.beginPath()
  for(const {a,b} of edges){
    // Each edge runs from west to east or north to south.
    if(p&&(a.x>p.x+r||b.x<p.x-r||a.z>p.z+r||b.z<p.z-r))continue
    ctx.moveTo(a.x,a.z);ctx.lineTo(b.x,b.z)
  }
  ctx.strokeStyle='#4d5b68';ctx.lineWidth=w;ctx.stroke()
}
function you(ctx,p,yaw,k){
  ctx.save()
  ctx.translate(p.x,p.z);ctx.rotate(yaw);ctx.scale(k,k)
  ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(12,13);ctx.lineTo(0,8);ctx.lineTo(-12,13);ctx.closePath()
  ctx.fillStyle='#fafdff';ctx.strokeStyle='#0a151e';ctx.lineWidth=4;ctx.stroke();ctx.fill();ctx.restore()
}
// All symbols are drawn in screen space. They stay upright while the
// street grid rotates underneath the taxi or the walking driver.
const colours={workshop:'#71e6c8',wash:'#6cc8ff',police:'#447cde',taxi:yellow,walk:'#f8fcff'}
const ink='#0b1926'
function pin(ctx,kind,p,r,selected=false,heading=0){
  ctx.save()
  ctx.translate(p.x,p.z)
  ctx.scale(r/20,r/20)
  ctx.lineCap=ctx.lineJoin='round'
  const centre={x:0,z:0}
  if(kind==='walk'){
    ctx.save();ctx.rotate(heading)
    ctx.beginPath();ctx.moveTo(-11,-15);ctx.lineTo(0,-32);ctx.lineTo(11,-15)
    ctx.fillStyle=colours.walk;ctx.lineWidth=5;ctx.strokeStyle=ink;ctx.stroke();ctx.fill();ctx.restore()
  }
  point(ctx,centre,ink,selected?24:22)
  if(selected){point(ctx,centre,yellow,22);point(ctx,centre,ink,19)}
  point(ctx,centre,colours[kind],selected?16.8:18)
  ctx.fillStyle=ctx.strokeStyle=ink
  ctx.lineWidth=3.4
  if(kind==='workshop'){
    // Open-jawed spanner with a closed ring at the handle.
    ctx.rotate(.78)
    ctx.fillRect(-3,-7,6,17)
    ctx.beginPath();ctx.arc(0,-6,8,-1.05,pi+1.05)
    ctx.lineTo(-3.9,-6);ctx.lineTo(0,-3.4);ctx.lineTo(3.9,-6);ctx.fill()
    point(ctx,{x:0,z:10},ink,4.55)
    point(ctx,{x:0,z:10},colours.workshop,1.85)
  }else if(kind==='wash'){
    ctx.beginPath();ctx.moveTo(0,-14)
    ctx.bezierCurveTo(-5,-7,-10,-3,-10,3)
    ctx.bezierCurveTo(-10,16,10,16,10,3)
    ctx.bezierCurveTo(10,-3,5,-7,0,-14);ctx.fill()
    ctx.beginPath();ctx.arc(0,3,5.8,1.64,3.13);ctx.lineWidth=2.5;ctx.strokeStyle=colours.wash;ctx.stroke()
  }else if(kind==='police'){
    ctx.beginPath();ctx.moveTo(-11,-9);ctx.lineTo(0,-13);ctx.lineTo(11,-9);ctx.lineTo(10,2)
    ctx.quadraticCurveTo(8,10,0,14);ctx.quadraticCurveTo(-8,10,-10,2)
    ctx.fillStyle='#fff';ctx.fill()
    ctx.fillStyle='#c23232';ctx.fillRect(-10,-7,20,5)
    ctx.fillStyle='#1d4987';ctx.fillRect(-9,-2,18,5)
  }else if(kind==='taxi'){
    ctx.beginPath();ctx.roundRect(-12,-11,24,21,5);ctx.fill()
    ctx.fillRect(-10,6,5,7);ctx.fillRect(5,6,5,7)
    ctx.fillStyle='#fff';ctx.fillRect(-9,-7,18,8)
    for(const x of [-7.5,7.5])point(ctx,{x,z:5.6},yellow,2)
  }else{
    point(ctx,{x:2,z:-10},ink,3.6)
    ctx.beginPath();ctx.moveTo(-8,12);ctx.lineTo(-2,2);ctx.lineTo(1,-5)
    ctx.lineTo(6,1);ctx.lineTo(10,1);ctx.moveTo(1,-5);ctx.lineTo(-6,-2)
    ctx.lineTo(-9,3);ctx.moveTo(-2,2);ctx.lineTo(5,6);ctx.lineTo(6,12);ctx.stroke()
  }
  ctx.restore()
}
const pi=Math.PI
function parked(ctx,car,driver,r,limit=Infinity){
  const dx=car.x-driver.x,dz=car.z-driver.z,d=Math.hypot(dx,dz)
  const near=r*2.65,span=Math.min(limit,Math.max(near,d))
  const marker={x:driver.x+(d?dx/d:1)*span,z:driver.z+(d?dz/d:0)*span}
  if(d<near)path(ctx,[car,marker],yellow,r*.17)
  // At the rim the small wedge indicates the parked vehicle is farther
  // away than the displayed map, in the direction of the marker.
  if(d>limit){
    ctx.save()
    ctx.translate(marker.x,marker.z);ctx.rotate(angle(driver,car))
    ctx.beginPath();ctx.moveTo(-.72*r,-.56*r);ctx.lineTo(0,-1.73*r);ctx.lineTo(.72*r,-.56*r)
    ctx.strokeStyle=ink;ctx.lineWidth=r*.18;ctx.fillStyle=yellow;ctx.stroke();ctx.fill()
    ctx.restore()
  }
  pin(ctx,'taxi',marker,r)
  return marker
}
function mapDriver(ctx,game,project,scale){
  if(!game)return
  if(!game.walker){you(ctx,project(game.p),game.p.yaw,scale);return}
  const here=project(game.walker)
  parked(ctx,project(game.p),here,scale*14)
  pin(ctx,'walk',here,scale*15,false,game.walker.yaw)
}

export function gps(ctx,game){
  const p=game.walker||game.p,yaw=p.yaw,zoom=game.walker?2.64:1.33
  const cs=Math.cos(yaw),sn=Math.sin(yaw)
  const screen=q=>({x:210+zoom*((q.x-p.x)*cs+(q.z-p.z)*sn),z:210+zoom*((q.z-p.z)*cs-(q.x-p.x)*sn)})
  ctx.clearRect(0,0,420,420)
  ctx.save();ctx.translate(210,210);ctx.rotate(-yaw);ctx.scale(zoom,zoom)
  ctx.translate(-p.x,-p.z)
  const radius=210*(Math.abs(cs)+Math.abs(sn))/zoom+10
  ctx.lineJoin=ctx.lineCap='round';grid(ctx,18,p,radius)
  for(const bay of [workshop,wash])path(ctx,[{x:bay.entryX,z:bay.entryZ},bay],'#4d5b68',9)
  if(game.walker)ctx.globalAlpha=.58
  path(ctx,game.nav.pts,'#1f2c39',10);path(ctx,game.nav.pts,yellow,6)
  ctx.globalAlpha=1
  // Reject entire lanes, then clip the remaining dots in map space.
  // Keep circles separate to retain cheap canvas arc rasterisation.
  const range=Math.min(radius,150),screenLimit=211/zoom+2.7
  ctx.fillStyle='#b4c6d9'
  for(const {list,l,lane} of game.cars.lines){
    if(Math.abs(lane-(l.h?p.z:p.x))>=range)continue
    const along=l.h?p.x:p.z
    for(const c of list){
      if(Math.abs(c.u-along)>=range)continue
      const dx=c.x-p.x,dz=c.z-p.z
      if(Math.abs(dx*cs+dz*sn)>screenLimit||Math.abs(dz*cs-dx*sn)>screenLimit)continue
      ctx.beginPath();ctx.arc(c.x,c.z,2.7,0,2*pi);ctx.fill()
    }
  }
  if(!game.walker&&game.board<14)for(const h of game.hails||[]){
    if(Math.abs(h.x-p.x)>150||Math.abs(h.z-p.z)>150||Math.cos(h.yaw-yaw)<.5)continue
    const curb={x:h.x-3.62*Math.cos(h.yaw),z:h.z-3.62*Math.sin(h.yaw)}
    point(ctx,curb,ink,6.3);point(ctx,curb,'#54f4c0',4.7)
  }
  if(dist(p,game.target)*zoom<195&&game.target.entryX==null){
    point(ctx,game.target,'#18222c',15/zoom);point(ctx,game.target,yellow,12/zoom)
  }
  if(game.patrol?.active){point(ctx,game.patrol,'#280f11',8);point(ctx,game.patrol,'#ff6148',6)}
  ctx.restore()
  const here={x:210,z:210},occupied=[here]
  const north={x:210-178*sn,z:210-178*cs}
  if(game.walker)occupied.push(parked(ctx,screen(game.p),here,20,166))
  if(!occupied.some(q=>dist(q,north)<34)){
    ctx.save();ctx.font='27px Cond';ctx.textAlign='center';ctx.fillStyle='white';ctx.fillText('N',north.x,north.z+9);ctx.restore()
    occupied.push(north)
  }
  function landmark(q,kind,r){
    const exact=screen(q)
    if(dist(exact,here)>186)return
    // Separate adjacent markers, including a taxi parked inside a bay.
    // Keep a leader to the correct road position when an icon moves.
    let icon=exact
    if(occupied.some(a=>dist(a,exact)<r+24)){
      for(let i=0;i<12;i++){
        const a=(i%2?1:-1)*Math.ceil(i/2)*pi/6-yaw
        const candidate={x:exact.x+Math.sin(a)*52,z:exact.z-Math.cos(a)*52}
        if(dist(candidate,here)<183&&occupied.every(v=>dist(v,candidate)>r+23)){
          icon=candidate;break
        }
      }
      if(icon!==exact)path(ctx,[exact,icon],colours[kind],3)
    }
    pin(ctx,kind,icon,r,dist(game.target,q)<1)
    occupied.push(icon)
  }
  landmark(workshop,'workshop',21)
  landmark(wash,'wash',21)
  const police=game.police
  if(police?.checkpoint&&!police.cleared&&police.active!==false)landmark(police.checkpoint,'police',17)
  if(game.walker)pin(ctx,'walk',here,21)
  else you(ctx,here,0,1.67)
}
export function map(canvas,game){
  let ctx=canvas.getContext('2d')
  if(game&&((game.walker||game.p).z<-288||game.target.z<-288)){
    ctx.save();ctx.scale(canvas.width/960,canvas.height/500)
    cityMap(canvas,game)
    ctx.restore()
    return
  }
  ctx.save()
  ctx.scale(.86,.86);ctx.translate(434,386)
  ctx.fillStyle='#131e2a';ctx.fillRect(-435,-387,2060,1064)
  ctx.lineCap=ctx.lineJoin='round';grid(ctx,10)
  let cur=freshTaxi()
  for(let [i,t] of stops.entries()){
    let r=route(cur,t)
    path(ctx,r.pts,game?(i<game.index?'#7ec69a':'#baa659'):yellow,10)
    cur={...t,yaw:angle(r.pts.at(-2),t)}
  }
  if(game)path(ctx,game.nav.pts,yellow,15)
  for(let [i,t] of stops.entries()){
    let big=i===2||i===5
    let x=t.x,z=t.z+(i>=3&&i!==5?92:-88)
    if(i===0)z-=75
    if(i===2)z-=54
    if(i===1)x+=76
    let title=t.name.replace('Street','St')
    ctx.font=(big?'52':'43')+'px Cond'
    let w=ctx.measureText(title).width+36
    path(ctx,[t,{x,z}],yellow,4)
    ctx.fillStyle=big?yellow:'#263340';ctx.beginPath();ctx.roundRect(x-w/2,z-33,w,66,10);ctx.fill()
    ctx.fillStyle=big?'#121b23':'white';ctx.textAlign='center';ctx.fillText(title,x,z+15)
    point(ctx,t,'#101923',29);point(ctx,t,i<(game?.index||0)?'#7ec69a':yellow,22)
    ctx.font='32px Cond';ctx.fillStyle='#172131';ctx.fillText(i+1,t.x,t.z+11)
  }
  ctx.textAlign='left';ctx.font='36px Cond';ctx.fillStyle='#d4dce5'
  ctx.fillText('Lilian Ngoyi St',1320,-25);ctx.fillText('Rahima Moosa St',1150,144)
  path(ctx,[{x:-353,z:-125},{x:-353,z:-154}], '#d4dce5',5)
  path(ctx,[{x:-364,z:-143},{x:-353,z:-154},{x:-342,z:-143}],'#d4dce5',5)
  ctx.fillText('N',-332,-125)
  point(ctx,{x:-275,z:344},'#83d4e2',15)
  ctx.fillStyle='#a8e6ef';ctx.fillText('Newtown',-246,354)
  if(game?.patrol?.active)point(ctx,game.patrol,"#ff6148",17)
  for(const [bay,kind,x] of [[workshop,'workshop',315],[wash,'wash',708]]){
    const icon={x:bay.x,z:bay.z-60}
    path(ctx,[bay,icon],colours[kind],5)
    point(ctx,bay,colours[kind],6)
    pin(ctx,kind,icon,31,game?.target===bay)
    ctx.fillStyle='#0b1827';ctx.beginPath();ctx.roundRect(x-42,443,330,80,16);ctx.fill()
    pin(ctx,kind,{x,z:483},31)
    ctx.font='39px Cond';ctx.fillStyle=colours[kind];ctx.textAlign='left'
    ctx.fillText(bay.name,x+45,495)
  }
  mapDriver(ctx,game,q=>q,2.1)
  ctx.restore()
}

export function cityMap(canvas,game,dealer=workshop){
  const ctx=canvas.getContext('2d')
  ctx.save()
  ctx.fillStyle='#101b28';ctx.fillRect(0,0,960,500)
  const project=p=>({x:400+(p.x-620)*.36,z:p.z<-1620?118+(p.z+1900)*.24:p.z<-282?185.2+(p.z+1620)*(274.32-185.2)/1338:342+p.z*.24})
  ctx.lineCap='round';ctx.lineJoin='round'
  for(const {a,b} of edges)path(ctx,[project(a),project(b)],'#40566a',5)
  if(game)path(ctx,game.nav.pts.map(project),yellow,5)
  function label(p,title,x,y,color=yellow){
    const a=project(p)
    point(ctx,a,color,6)
    path(ctx,[a,{x,z:y-8}],color,1)
    ctx.textAlign=x<a.x?'right':'left';ctx.fillStyle=color;ctx.font='28px Cond'
    ctx.fillText(title,x+(x<a.x?-8:8),y)
  }
  label(sandtonStops[1],'Mandela Square',258,88)
  label(sandtonStops[2],'Gautrain Rank',550,119)
  label(sandtonStops[0],'Sandton City',260,170)
  label(sandtonStops[3],'The Leonardo',550,52)
  label(stops[2],'MTN Rank',780,338)
  label(stops[5],'Bree Rank',180,245)
  for(const [bay,kind,x] of [[dealer,'workshop',286],[wash,'wash',537]]){
    const anchor=project(bay),icon={x,z:453}
    path(ctx,[anchor,{x,z:412},icon],ink,6)
    path(ctx,[anchor,{x,z:412},icon],colours[kind],2)
    point(ctx,anchor,ink,10);point(ctx,anchor,colours[kind],7)
    const width=216
    ctx.fillStyle='#0b1827';ctx.beginPath();ctx.roundRect(x-25,429,width,48,13);ctx.fill()
    pin(ctx,kind,icon,18,game?.target===bay)
    ctx.font='27px Cond';ctx.textAlign='left';ctx.fillStyle=colours[kind]
    ctx.fillText(bay.name,x+27,462,width-59)
  }
  label({x:-280,z:344},'Newtown',125,475,'#d1deee')
  ctx.fillStyle='#e4ecf4';ctx.font='24px Cond';ctx.textAlign='left';ctx.fillText('M1',417,224)
  mapDriver(ctx,game,project,1.14)
  ctx.restore()
}
