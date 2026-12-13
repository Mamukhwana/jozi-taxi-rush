// The two central taxi entrances share street orientation. Build only
// when the strike is active and the player approaches one of the ranks.
import * as T from './three.module.js'
import {rng,stops} from './roads.js'
import {createLife,model,ambientMap} from './life.js'
import {night} from './time.js'

const ranks=[5,2].map(i=>({x:stops[i].x,z:stops[i].z-6.4,mtn:i===2}))
const placed=new WeakMap()
const barrier=(x,z,w,h,tall=true)=>({x,z,w,h,tall,c:1,s:0})
const gates=ranks.flatMap(({x,z})=>[
  barrier(x,z-.43,6.29,.151),
  barrier(x-2.19,z+2.966,1.28,.24,false),
  barrier(x+2.19,z+2.966,1.28,.24,false),
  barrier(x-5.756,z+1.881,.134,.134),
  barrier(x+5.756,z+1.881,.134,.134)
])
export function strikeBarriers(game){
  return game.strike?(placed.get(game)||gates):[]
}
const steel=0x858786,dark=0x383838,grey=0x575e60,red=0xc63b26,cream=0xe8e7d9,amber=0xf6ac23
const statements=[
  ['FAIR','FARES'],['HEAR','US'],['DRIVERS','UNITED'],
  ['SAFETY','FIRST'],['FAIR','PAY'],['WE NEED','CHANGE']
]
function graphic(w,h,paint){
  const c=document.createElement('canvas');c.width=w;c.height=h
  paint(c.getContext('2d'),w,h)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}
function word(ctx,text,x,y,width,height,color,brush){
  ctx.save();ctx.fillStyle=color;ctx.strokeStyle=color
  ctx.font='900 112px Arial,sans-serif'
  ctx.textBaseline='middle';ctx.textAlign='center'
  const widths=Array.from(text,c=>ctx.measureText(c).width+(brush?6:3))
  ctx.translate(x,y);ctx.scale(width/widths.reduce((a,b)=>a+b),height/83)
  let u=-widths.reduce((a,b)=>a+b)*.5
  widths.forEach((advance,i)=>{
    ctx.save()
    ctx.translate(u+advance*.5,brush?(brush()-.5)*6:0)
    if(brush)ctx.rotate((brush()-.5)*.105)
    ctx.lineWidth=brush?3:1.1
    ctx.fillText(text[i],0,0);ctx.strokeText(text[i],0,0)
    ctx.restore()
    u+=advance
  })
  ctx.restore()
}
function scuff(ctx,w,h,random){
  for(let i=0;i<1600;i++){
    ctx.fillStyle=i%2?'rgba(48,38,19,.086)':'rgba(255,242,214,.108)'
    ctx.fillRect(random()*w,random()*h,random()*5+.5,random()*2+.5)
  }
}
function placard(k){
  const text=statements[k],random=rng(239*k+89)
  return graphic(512,344,(ctx,w,h)=>{
    const base=['#fff4db','#ddb174','#f3cd4a','#f6ece1','#dfb77e','#ffe69d'][k]
    ctx.fillStyle=base;ctx.fillRect(0,0,w,h)
    for(let y=0;y<h;y+=8){ctx.fillStyle='rgba(74,62,34,.054)';ctx.fillRect(0,y,w,2)}
    word(ctx,text[0],256,93,Math.min(450,text[0].length*88),111,'#25262a',random)
    word(ctx,text[1],256,236,Math.min(460,text[1].length*113),118,k===2?'#27604b':'#ad291f',random)
    ctx.strokeStyle='#362c26';ctx.lineWidth=7;ctx.beginPath()
    ctx.moveTo(56,316);ctx.quadraticCurveTo(264,307+random()*18,449,311);ctx.stroke()
    scuff(ctx,w,h,random)
  })
}
function notice(kind){
  const width=kind==='long'?1536:768,random=rng(38)
  return graphic(width,224,(ctx,w,h)=>{
    const base=kind==='long'?'#b42820':kind==='side'?'#ffc337':'#ede9dc'
    ctx.fillStyle=base;ctx.fillRect(0,0,w,h)
    if(kind==='long'){
      ctx.strokeStyle='#f1a666';ctx.lineWidth=4;ctx.strokeRect(11,11,w-22,h-22)
      word(ctx,'TAXI STRIKE',w*.5,117,w*.83,147,'#fff5de',random)
      for(let x of [26,w-26])for(let y of [27,h-27]){
        ctx.fillStyle='#4c3a30';ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.fill()
      }
    }else if(kind==='side'){
      ctx.fillStyle='#1c2125';ctx.fillRect(0,0,w,18);ctx.fillRect(0,h-18,w,18)
      word(ctx,'RANK CLOSED',w/2,119,w-49,112,'#191d21')
    }else{
      ctx.fillStyle='#aa2d22';ctx.fillRect(0,0,w,12);ctx.fillRect(0,h-12,w,12)
      word(ctx,'NO SERVICE',w/2,116,w-55,133,'#a9211b')
    }
    scuff(ctx,w,h,random)
  })
}
function retractableGate(m){
  // Galvanised uprights, paired concertina braces, rollers and a centre latch.
  for(const side of [-1,1]){
    const end=6.18*side
    m.box(end,1.69,-.43,.162,3.38,.197,dark)
    m.box(end,.171,-.43,.246,.342,.316,steel)
    m.box(end,3.46,-.43,.185,.207,.224,amber)
    m.box(side*3.08,.147,-.429,6.14,.075,.097,dark)
    m.box(side*3.08,2.94,-.429,6.14,.085,.1,dark)
    for(let i=0;i<=13;i++){
      const x=side*(.048+i*.467)
      m.box(x,1.549,-.432,.049,2.81,.069,i%3?steel:grey)
      if(i%3===0)m.box(x,.071,-.425,.099,.117,.108,dark)
      if(i===13)continue
      for(let j=0;j<2;j++){
        const low=.229+j*1.31,high=low+1.31
        const u=x+side*.467
        m.tube([x,low,-.386],[u,high,-.386],.022,.022,steel,4)
        m.tube([u,low,-.355],[x,high,-.355],.021,.021,grey,4)
        m.box((x+u)/2,(low+high)/2,-.325,.061,.061,.024,dark)
      }
    }
    m.box(side*.058,1.531,-.36,.103,2.87,.143,grey)
    // Folding barricade feet and reflective red stripes.
    const cx=side*2.19,z=2.966
    for(let s of [-1,1]){
      const x=cx+s*.854
      for(let d of [-1,1])m.tube([x,0,z+d*.252],[x,1.103,z],.041,.039,steel,4)
      m.box(x,.039,z,.185,.078,.649,dark)
      m.box(x,1.123,z,.09,.049,.093,amber)
    }
    for(const y of [.43,.948]){
      m.box(cx,y,z+.069,2.458,.223,.064,cream)
      for(let i=0;i<7;i++){
        const x=cx-1.197+.336*i
        m.quad([x,y-.108,z+.104],[x+.172,y-.108,z+.104],[x+.318,y+.108,z+.104],[x+.146,y+.108,z+.104],red)
      }
    }
    const pole=5.756*side
    m.box(pole,.149,1.881,.241,.298,.267,dark)
    m.tube([pole,.179,1.881],[pole,3.883,1.881],.036,.029,steel)
    m.tube([end,3.344,-.43],[side*3.841,4.476,-.102],.018,.018,steel,5)
    m.box(side*3.84,3.994,-.093,.061,1.218,.072,steel)
  }
  m.box(0,1.26,-.248,.437,.079,.081,steel)
  m.box(0,1.16,-.181,.105,.128,.061,amber)
  m.box(0,4.48,-.093,7.728,.038,.036,grey)
}
function materials(){
  const signs={}
  for(const key of ['long','side','closed',0,1,2,3,4,5]){
    const map=typeof key==='number'?placard(key):notice(key)
    signs[key]=new T.MeshLambertMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.13,side:T.DoubleSide})
  }
  const finish=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const shade=new T.MeshBasicMaterial({map:ambientMap(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
  signs.side.side=T.FrontSide
  const beacon=new T.MeshBasicMaterial({color:0xffa22c})
  return {signs,finish,shade,beacon,cloth:new Set()}
}
function panel(parent,mat,x,y,z,width,height,yaw=0,sub=1){
  const o=new T.Mesh(new T.PlaneGeometry(width,height,sub,sub>1?4:1),mat)
  o.position.set(x,y,z);o.rotation.y=yaw
  o.receiveShadow=true;parent.add(o)
  return o
}
function banner(group,art){
  const mesh=panel(group,art,0,3.923,-.046,7.637,1.072,0,26)
  const p=mesh.geometry.attributes.position,base=p.array.slice()
  p.setUsage(T.DynamicDrawUsage)
  return time=>{
    for(let i=0;i<p.count;i++){
      const x=base[i*3],y=base[i*3+1],k=1-(x/3.82)**2
      p.setY(i,y-.094*k)
      p.setZ(i,.049*Math.sin(6*x+2.5*y+time*1.88)*k+.064*k*Math.cos(3*x+time*1.2))
    }
    p.needsUpdate=true;mesh.geometry.computeVertexNormals()
  }
}
function picket(actor,key,mat,seed){
  // The raised palm, found on the posed mesh, carries the pole. Changing
  // the character's stature also scales the placard and the grip.
  actor.userData.pose(seed,0,0,0,.945)
  const p=actor.children[0].geometry.attributes.position
  let x=0,y=0,z=0,count=0
  for(let i=0;i<p.count;i++)if(p.getX(i)>.21&&p.getY(i)>1.558){
    x+=p.getX(i);y+=p.getY(i);z+=p.getZ(i);count++
  }
  const handle=new T.Group()
  if(count)handle.position.set(x/count,y/count,z/count+.027)
  else handle.position.set(.52,1.67,.023)
  const plank=model()
  plank.box(0,.212,0,.041,1.255,.03,0x91633c)
  plank.box(0,.636,.018,1.035,.684,.021,0x956e43)
  plank.box(0,.73,-.022,.046,.036,.018,steel)
  const post=plank.mesh(mat.finish)
  handle.add(post)
  panel(handle,mat.signs[key],0,.636,.032,1.028,.68)
  actor.add(handle)
  return (time,tick)=>{
    const a=time*1.45+seed
    handle.rotation.set(.036*Math.cos(1.08*a),.091*Math.cos(a),.074*Math.sin(seed*5)+.066*Math.sin(a))
    // The driver holds a steady grip with a small breathing motion.
    if(tick)actor.userData.pose(seed+time*2.75,0,0,0,.945)
  }
}

function gathering(site,stage,life,cpu,mat,occupied,extras){
  const rand=rng(site.mtn?6160:402)
  const beats=[],crowd=new T.Group(),frame=model()
  crowd.name='Marshals, drivers and commuters';stage.add(crowd)
  retractableGate(frame)
  const steelwork=frame.mesh(mat.finish)
  stage.add(steelwork)
  const flutter=banner(stage,mat.signs.long)
  const lenses=model()
  for(const s of [-1,1]){
    lenses.ell(6.18*s,3.596,-.43,.077,.083,.077,amber,8)
    for(const k of [-1,1]){
      lenses.ell(s*2.19+k*.854,1.174,2.97,.05,.062,.05,amber,8)
    }
  }
  const lamps=lenses.mesh(mat.beacon)
  lamps.castShadow=false;lamps.receiveShadow=false;stage.add(lamps)
  for(const s of [-1,1]){
    const theta=s*1.08
    for(const face of [1,-1]){
      const angle=theta+(face===1?0:Math.PI)
      panel(stage,mat.signs.side,s*5.756+Math.sin(angle)*.047,3.496,
        1.881+Math.cos(angle)*.047,2.209,.647,angle)
    }
    panel(stage,mat.signs.closed,s*2.19,.732,3.092,1.176,.348)
    const shadow=panel(stage,mat.shade,s*2.19,.018,2.966,3.22,.957)
    shadow.rotation.x=-Math.PI/2
  }
  // Take placement reservations from the real pavement furniture and
  // pedestrians. Keep the two approaches to each food stall untouched.
  const blocked=occupied.filter(([x,z])=>Math.abs(x-site.x)<33&&Math.abs(z-site.z)<8)
  for(const rect of gates){
    if(Math.abs(rect.x-site.x)<10)blocked.push([rect.x,rect.z,rect.w,rect.h])
  }
  function person(id,x,z,yaw,style,label){
    const x0=site.x+x,z0=site.z+z
    const offsets=[[0,0],[.218,0],[-.248,0],[0,.202],[0,-.24],[.422,.109],[-.451,-.091]]
    for(const [dx,dz] of offsets){
      const a=x0+dx,b=z0+dz
      if(b>site.z+3.44||b<site.z+.037)continue
      if(blocked.some(([u,v,w,h])=>Math.abs(a-u)<.347+w&&Math.abs(b-v)<.33+h))continue
      if(site.mtn){
        const swap={6:18,18:6,19:23,23:19,3:11,11:3,4:16,16:4,5:17,17:5,9:21,21:9,12:0,0:12}
        id=swap[id]??id
        yaw+=.25*(rand()-.5)
      }
      const o=style==='picket'?life.rider(id):life.person(id,style==='wave')
      o.position.set(a-site.x,0,b-site.z);o.rotation.y=yaw
      mat.cloth.add(o.children[0].material)
      o.name=style
      crowd.add(o)
      const phase=rand()*18
      if(style==='picket')beats.push(picket(o,label,mat,phase))
      else if(style==='marshal')beats.push(t=>{o.rotation.y=yaw+.18*Math.sin(phase+t*.71)})
      blocked.push([a,b,.37,.354])
      extras.push(barrier(a,b,.165,.16,false))
      return
    }
  }
  // Selected placards are held above head height, the others take a
  // position along the recessed apron behind the street barricades.
  let k=site.mtn?2:0
  for(const [id,x,z,yaw] of [
    [3,-3.37,1.93,-.44],[19,-1.12,1.81,-.27],[23,1.13,1.92,-.73],
    [11,3.05,.179,.045],[13,-5.796,.549,-1.073],[8,5.24,1.293,.647]
  ])person(id,x,z,yaw,'picket',k++%6)
  person(6,-.039,2.874,-.829,'marshal')
  person(18,3.667,2.369,-.42,'marshal')
  for(const [id,x,z,yaw] of [
    [5,-2.57,.956,.54],[4,-1.862,1.926,-.62],[16,.233,1.76,.5],[7,2.138,1.584,-.67],
    [21,-3.313,.262,-.93],[9,-1.625,.26,-.368],[15,.461,.36,.312],
    [20,2.89,.947,.197],[12,4.985,.215,-.538],[17,-4.58,.153,-.303],
    [0,-6.96,.77,.77],[14,6.484,1.5,-.287]
  ])person(id,x,z,yaw,id===7||id===14||id===20?'wave':'commuter')
  if(!cpu)for(let i=0;i<20;i++){
    const s=i<10?-1:1
    const x=s*(6.73+rand()*5.19),z=.052+rand()*2.627
    const id=Math.floor(rand()*24)
    person(id,x,z,-s*(.56+rand()*1.115),i%6===0?'wave':'commuter')
  }
  stage.traverse(o=>{if(o.isMesh)o.layers.enable(1)})
  return {stage,crowd,flutter,beats}
}

export function strikeScene(scene,cpu=false){
  let life,mat,occupied,last=-1,rigFrame=-1
  const extras=gates.slice(),shows=[]
  const origin={x:0,z:0}
  return function update(game){
    if(!game.strike){
      for(const show of shows)if(show)show.stage.visible=false
      return
    }
    const p=game.walker||game.p,time=game.time||0
    let active=false
    for(let i=0;i<ranks.length;i++){
      const site=ranks[i],d=(p.x-site.x)**2+(p.z-site.z)**2
      if(d>(cpu?109:215)**2){
        if(shows[i]){shows[i].stage.visible=false;shows[i].crowd.visible=false}
        continue
      }
      if(!shows[i]){
        if(!life){
          life=createLife(501,cpu);mat=materials();occupied=[]
          scene.traverse(o=>{if(o.userData.occupied)occupied.push(...o.userData.occupied)})
        }
        const stage=new T.Group()
        stage.position.set(site.x,.147,site.z)
        stage.name=site.mtn?'MTN strike':'Bree strike'
        shows[i]=gathering(site,stage,life,cpu,mat,occupied,extras)
        scene.add(stage)
      }
      placed.set(game,extras)
      const {stage,crowd,flutter,beats}=shows[i]
      stage.visible=true;crowd.visible=d<(cpu?56:104)**2
      const frame=Math.floor(time*(cpu?10:21))
      if(frame!==shows[i].lastBanner){flutter(time);shows[i].lastBanner=frame}
      if(!crowd.visible)continue
      active=true
      // Life compares its actors in local coordinates. Passing the observer
      // in rank space lets it choose the low-detail rig across the street.
      origin.x=p.x-site.x;origin.z=p.z-site.z
      if(frame!==last&&d<(cpu?35:65)**2){
        const tick=Math.floor(time*(cpu?6:12))
        for(const pose of beats)pose(time,tick!==rigFrame)
        rigFrame=tick;last=frame
      }
    }
    if(!mat)return
    if(active)life.update(time,origin)
    const k=night.value
    mat.finish.color.setRGB(1+1.31*k,1+.85*k,1+.34*k)
    const pulse=.5+.5*Math.sin(time*4)
    mat.beacon.color.setRGB(1.23+2.15*pulse,.364+.59*pulse,.037)
    for(const cloth of mat.cloth)cloth.color.setRGB(1+1.71*k,1+1.15*k,1+.35*k)
    for(const sign of Object.values(mat.signs))sign.emissiveIntensity=.112+.28*k
  }
}
