import {bossView} from './boss-view.js'
import {compact,compactSky,displaySize} from './device.js'
import {FrameBudget} from './performance.js'
import {rivalView} from './rivals.js'
import {strikeScene} from './strike.js'
import {applyFitment} from './fitment.js'
import {clearWashCamera,wash,showDirt} from './wash.js'
import {walkingView} from './walking.js'
import {placeTraffic,releaseBoom,sampleWalker,trafficBoom,trafficWeight} from './presentation.js'
import {insuranceFleet} from './insurance.js'
import {towingScene} from './towing.js'
import {showDamage} from './damage.js'
import {createBlock,updateBlock} from './jmpd.js'
import {baseTaxi,isTaxi} from './variants.js'
import {foodStalls} from './stalls.js'
import {workshop,clearWorkshopCamera} from './workshop.js'
import {night,darkness} from './time.js'
import {streetLamps} from './lamps.js'
import {fitDoor} from './door.js'
import {patrolVehicle} from './marshal.js'
import {tyreContact,useStudio} from './finish.js'
import * as T from './three.module.js'
import {SoftwareRenderer} from './software.js'
import {vehicle,loadFleet,setReflections} from './fleet.js'
import {streets,buildStreets,preloadRanks} from './street.js'
import {dist,clamp,angle,wrap,blocks,northBlocks} from './roads.js'

import {preloadArchitecture} from './architecture.js'
import {preloadLife} from './life.js'
import {preloadAsphalt} from './asphalt.js'
import {sky,Optics,sunPosition,updateDaylight} from './light.js'

let preload,daylight,panorama,cloudMap
const cameraBlocks=blocks.concat(northBlocks)
function imageFile(file){
  return new Promise(resolve=>{
    if(typeof Image==='undefined')return resolve(null)
    let im=new Image(),url=new URL(compactSky(file),import.meta.url)
    im.onload=()=>resolve(im);im.onerror=()=>resolve(null)
    im.src=url.protocol==='file:'?decodeURIComponent(url.pathname):url.href
  })
}
async function panoramaTexture(file){
  const image=await imageFile(file)
  if(!image)return null
  const t=new T.Texture(image)
  t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;t.wrapS=T.RepeatWrapping
  return t
}
export function preloadWorld(update=()=>{}){
  let count=0
  return preload??=Promise.all([panoramaTexture('highveld.webp'),panoramaTexture('streetlight.webp'),
    loadFleet(),preloadArchitecture(imageFile),preloadAsphalt(),preloadLife(),preloadRanks(imageFile),panoramaTexture('kloofendal.webp')
  ].map(async work=>{const result=await work;update(++count/8);return result})).then(([a,b,,,,,,clouds])=>{
    daylight=a;panorama=b;cloudMap=clouds
    if(cloudMap)cloudMap.colorSpace=T.NoColorSpace
  })
}

function contact(cpu){
  const tint=new T.MeshBasicMaterial({color:0x0d131b,transparent:true,opacity:.34,depthWrite:false,side:T.DoubleSide})
  return (obj,kind,hero=false)=>{
    const small=['hatch','sedan','polo','quest','citi'].includes(kind),siyaya=baseTaxi(kind)==='siyaya',taxi=isTaxi(kind)
    const m=tyreContact(kind)
    if(hero){
      let foot=new T.Group();obj.add(foot)
      const vehicle=obj;obj=foot;foot.name=vehicle.name
      const rotation=new T.Quaternion(),up=new T.Vector3(0,1,0)
      vehicle.userData.projectShade=yaw=>{
        foot.quaternion.copy(vehicle.quaternion).invert().multiply(rotation.setFromAxisAngle(up,-yaw))
        foot.userData.shade?.(yaw)
      }
    }
    if(!cpu){obj.add(m);return}
    const silhouette=new T.BufferGeometry()
    const points=new T.BufferAttribute(new Float32Array(8*3),3)
    silhouette.setAttribute('position',points)
    const projected=new T.Mesh(silhouette,tint)
    projected.frustumCulled=false
    let previous
    obj.userData.shade=yaw=>{
      if(previous===yaw)return
      previous=yaw
      const w=siyaya?.86:taxi?.974:.91,l=siyaya?2.35:small?2.1:2.57,h=siyaya?1.9:taxi?2.24:small?1.45:1.77
      const dx=(1.8*Math.cos(yaw)-.311*Math.sin(yaw))*h
      const dz=(-1.8*Math.sin(yaw)-.311*Math.cos(yaw))*h
      for(let i=0;i<8;i++){
        let roof=i>=4
        const x=(i%4===0||i%4===3?-1:1)*(roof?w*.91:w)
        let z=(i%4<2?-1:1)*(roof?l*(taxi?.89:.65):l)
        points.setXYZ(i,x+(roof?dx:0),.024,z+(roof?dz:0))
      }
      // A convex hull keeps the ground projection a single translucent layer.
      let sorted=Array.from({length:8},(_,i)=>i).sort((a,b)=>points.getX(a)-points.getX(b)||points.getZ(a)-points.getZ(b))
      function boundary(seq){
        let hull=[]
        for(let i of seq){
          while(hull.length>=2){
            const a=hull.at(-2),b=hull.at(-1)
            if((points.getX(b)-points.getX(a))*(points.getZ(i)-points.getZ(a))>(points.getZ(b)-points.getZ(a))*(points.getX(i)-points.getX(a)))break
            hull.pop()
          }
          hull.push(i)
        }
        return hull.slice(0,-1)
      }
      let poly=[...boundary(sorted),...boundary(sorted.reverse())],idx=[]
      for(let j=2;j<poly.length;j++)idx.push(poly[0],poly[j-1],poly[j])
      silhouette.setIndex(idx);points.needsUpdate=true;silhouette.computeBoundingSphere()
    }
    obj.add(m,projected)
  }
}
function guidance(scene){
  let marker=new T.Group(),gold=new T.MeshBasicMaterial({color:0xffcc0a}),area=new T.MeshBasicMaterial({color:0xffcf16,transparent:true,opacity:.24,depthWrite:false})
  function rect(w,h,x,z,mat){
    let o=new T.Mesh(new T.PlaneGeometry(w,h),mat);o.rotation.x=-Math.PI/2;o.position.set(x,.046,z);marker.add(o);return o
  }
  rect(19,5.1,0,0,area).position.y=.04
  for(let s of [-1,1]){
    rect(19,.15,0,s*2.5,gold);rect(.18,5.1,s*9.41,0,gold)
    for(let i=-4;i<=4;i++)rect(1,.12,i*2,s*2.18,gold)
  }
  scene.add(marker)
  const f=new T.Shape()
  f.moveTo(0,1);f.lineTo(.93,.04);f.lineTo(.93,-.55);f.lineTo(0,.27);f.lineTo(-.93,-.55);f.lineTo(-.93,.04);f.closePath()
  let geo=new T.ShapeGeometry(f);geo.rotateX(-Math.PI/2)
  let arrows=[]
  for(let i=0;i<16;i++){
    let o=new T.Mesh(geo,new T.MeshBasicMaterial({color:0xffcd0a,transparent:true,depthWrite:false,side:T.DoubleSide}));arrows.push(o);scene.add(o)
  }
  return function guide(game){
    let t=game.target
    area.opacity=.20+.09*Math.sin(game.time*4.5)
    marker.position.set(t.x,0,t.z)
    let pts=game.nav.pts,idx=1,a=game.p,b=pts[idx],len=dist(a,b),step=6
    for(let i=0;i<arrows.length;i++){
      let o=arrows[i]
      while(step>len&&b&&idx<pts.length-1){step-=len;a=b;b=pts[++idx];len=dist(a,b)}
      o.visible=step<=len&&len>.01
      if(o.visible){
        let u=step/len
        o.position.set(a.x+(b.x-a.x)*u,.068,a.z+(b.z-a.z)*u)
        o.visible=dist(o.position,t)>10
        o.rotation.y=-angle(a,b)
        o.material.opacity=.53+.31*Math.sin(i*1.24-game.time*3)
      }
      step+=7
    }
  }
}
export class World{
  constructor(canvas,deferred=false,initial='taxi'){
    this.surface=canvas
    let gl=null
    try{gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'})}catch{}
    let cpu=this.cpu=!gl
    let renderer=this.renderer=cpu?new SoftwareRenderer({canvas}):new T.WebGLRenderer({canvas,context:gl,antialias:false,alpha:false})
    const scene=this.scene=new T.Scene(),camera=this.camera=new T.PerspectiveCamera(57,1,.18,1650)
    scene.background=new T.Color(0xf0e3d4)
    scene.fog=new T.FogExp2(cpu?0xe7ded2:0xffddba,cpu?.0057:.00268)
    let sun=this.sun=new T.DirectionalLight(0xffd09b,5.34)
    this.fill=new T.HemisphereLight(0xc9ddff,0xc6ab98,1.68)
    this.colors=[cpu?0xe7ded2:0xffddba,0x253653,0xffd29f,0xa2c0fb,0xc9ddff,0x839ede,0xc6ab98,0x826767].map(c=>new T.Color(c))
    scene.add(this.fill,sun,sun.target)
    if(cpu){renderer.setEnvironment?.(daylight,panorama,cloudMap);renderer.setRadiance(useStudio(false))}
    else{
      this.optics=new Optics(renderer,camera)
      scene.children.forEach(o=>{if(o.isLight)o.layers.enable(1)})
      renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
      sun.castShadow=true
      const size=displaySize(canvas)[0]>=1200&&renderer.capabilities.maxTextureSize>=3072?3072:2048
      sun.shadow.mapSize.set(size,size);sun.shadow.normalBias=.04;sun.shadow.bias=-.00009
      Object.assign(sun.shadow.camera,{near:.5,far:345,left:-67,right:67,top:67,bottom:-67})
      sun.shadow.camera.updateProjectionMatrix()
      this.dome=sky(scene,cloudMap)
      this.lights=streetLamps(scene,this.optics.u)
    }
    setReflections(cpu?null:panorama,this.optics?.env.texture)
    if(deferred)this.build=buildStreets(scene,cpu,cpu?null:panorama)
    else this.setStreet=streets(scene,cpu,cpu?null:panorama)
    this.shadow=contact(cpu)
    this.stalls=foodStalls(scene,cpu)
    this.showStrike=strikeScene(scene,cpu)
    this.rivalView=rivalView(scene,cpu)
    this.walkView=walkingView(scene,cpu)
    this.towing=towingScene(scene,cpu)
    this.active=new Set();this.spares=new Map()
    this.insurance=insuranceFleet(scene,cpu,c=>this.makeCar(c),this.spares)
    this.roadblock=createBlock()
    this.shadow(this.roadblock.userData.car,'quest',false)
    scene.add(this.roadblock)
    this.models=new Map()
    this.setTaxi(initial)
    this.routeGroup=new T.Group();scene.add(this.routeGroup)
    this.guide=guidance(this.routeGroup)
    this.photo=null
    this.view=0;this.cameraYaw=null;this.chaseBoom=1;this.profile='Auto'
    this.budget=new FrameBudget(cpu,compact)
    this.resize()
    this.queue=[];this.nextCars=new Set()
    this.screenPoint=new T.Vector3()
  }
  async prepare(game,step){
    // Each chunk is followed by a paint if more than one frame of setup
    // work has accumulated. Never advance the clock during preparation.
    if(this.build){
      for(;;){
        const part=this.build.next()
        if(part.done){this.setStreet=part.value;this.build=null;break}
        await step(.46+part.value*.27,'Building Johannesburg')
      }
    }
    if(!this.warm){
      const samples=new Map()
      for(const car of game.cars.all){
        // Seed a pool per make. Common paint types are shared in traffic.
        const key=car.model+car.color
        if(!samples.has(key))samples.set(key,car)
      }
      let i=0
      for(const [key,car] of samples){
        if(!this.spares.has(key)){
          const mesh=this.makeCar(car)
          mesh.userData.lod?.(42,this.cpu)
          this.spares.set(key,[mesh])
        }
        await step(.73+.10*(++i/samples.size),'Preparing traffic')
      }
      this.warm=true
    }
    this.cameraYaw=game.p.yaw
    this.trafficStep=0
    this.setStreet(game,this.door,this.lodScale)
    this.traffic(game)
    this.illuminate(game)
    if(!this.cpu&&!this.compiled){
      await step(.84,'Preparing lighting',true)
      const draws=new Set(),images=new Set(),passes=new T.Group()
      // Precompile a representative per material. No reparenting of live
      // meshes, and no allocation for thousands of repeated shop signs.
      const collect=m=>{
        if(!m.isMesh||!m.material||draws.has(m.material))return
        draws.add(m.material)
        passes.children.push(m)
        for(const t of [m.material.map,m.material.normalMap,m.material.alphaMap]){
          if(t?.image&&t.image.width>=768&&!t.isRenderTargetTexture)images.add(t)
        }
      }
      this.scene.traverse(collect)
      for(const list of this.spares.values())for(const vehicle of list)vehicle.traverse(collect)
      // compileAsync uses KHR_parallel_shader_compile on supported GPUs.
      // Include shadow variants in the first actual render before play.
      const shaders=this.renderer.compileAsync(passes,this.camera,this.scene)
      let i=0
      for(const tex of images){
        this.renderer.initTexture(tex)
        await step(.85+.10*(++i/images.size),'Preparing textures')
      }
      await shaders
      this.compiled=true
    }
    await step(.97,'Setting up the camera',true)
  }
  makeCar(c){
    const obj=vehicle(c.model,c.color,false,c.id)
    this.shadow(obj,c.model)
    if(!this.cpu)obj.traverse(m=>{
      if(m.isMesh&&!m.material.transparent){
        m.receiveShadow=true
        if(['body-paint','window-glass','face-paint'].includes(m.material.name))m.castShadow=true
      }
    })
    return obj
  }
  setTaxi(kind,setup={}){
    if(kind===this.kind){applyFitment(this.hero,setup,this.door);return}
    if(this.hero){showDamage(this.hero,{damage:0});this.scene.remove(this.hero)}
    if(!this.models.has(kind)){
      let model=vehicle(kind,0xfafaf7,true)
      this.shadow(model,kind,true)
      this.models.set(kind,model)
    }
    this.kind=kind
    this.hero=this.models.get(kind)
    this.door=fitDoor(this.hero,baseTaxi(kind))
    applyFitment(this.hero,setup,this.door)
    this.scene.add(this.hero)
    this.cameraYaw=null
  }
  resize(){
    const [w,h]=displaySize(this.surface)
    this.viewWidth=w;this.viewHeight=h
    const high=this.profile==='High'||!!this.photo
    const [limit,scale,shadow,count,lod,fast]=this.budget.settings(this.profile,this.photo)
    this.carLimit=count;this.lodScale=lod;this.fast=fast
    if(!this.cpu){
      const sh=this.sun.shadow,size=Math.min(shadow,this.renderer.capabilities.maxTextureSize)
      if(sh.mapSize.x!==size){
        sh.map?.dispose();sh.map=null;sh.mapSize.set(size,size);sh.needsUpdate=true
      }
    }
    const ratio=Math.min((devicePixelRatio||1)*scale,this.cpu?1.5:2,Math.sqrt(limit/(w*h)))
    const W=Math.max(2,w*ratio|0),H=Math.max(2,h*ratio|0)
    if(this.renderWidth!==W||this.renderHeight!==H){
      this.renderWidth=W;this.renderHeight=H
      this.renderer.setSize(W,H,false)
    }
    this.optics?.resize(W,H,high||!!this.photo)
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix()
  }
  traffic(game,fraction=1){
    let p=game.walker||game.p,cars=game.cars,dmax=this.cpu?107:this.fast?164:196,near=this.queue
    near.length=0
    const angle=game.walker?.yaw??this.cameraYaw,sin=Math.sin(angle),cos=Math.cos(angle)
    for(const c of cars.all){
      const x=c.x-p.x,z=c.z-p.z,d=x*x+z*z
      if(d>=(dmax+8)**2)continue
      const fwd=sin*x-cos*z
      const rank=trafficWeight(d,fwd,dmax,this.active.has(c),this.cpu,this.fast,!!this.photo)
      if(rank===Infinity)continue
      c.ds=d;c.renderRank=rank;near.push(c)
    }
    near.sort((a,b)=>a.renderRank-b.renderRank||a.id-b.id)
    const upcoming=this.nextCars
    upcoming.clear()
    for(let i=0;i<near.length&&i<this.carLimit;i++)upcoming.add(near[i])
    for(let c of this.active)if(!upcoming.has(c)){
      this.scene.remove(c.mesh)
      let key=c.model+c.color
      if(!this.spares.has(key))this.spares.set(key,[])
      this.spares.get(key).push(c.mesh);c.mesh=null
    }
    for(let c of upcoming){
      if(!c.mesh){
        let obj=this.spares.get(c.model+c.color)?.pop()
        if(!obj)obj=this.makeCar(c)
        c.mesh=obj;this.scene.add(obj)
      }
      c.mesh.visible=true
      placeTraffic(c.mesh.position,c,game.time,fraction)
      c.mesh.rotation.y=-c.yaw;c.mesh.userData.shade?.(c.yaw)
      c.mesh.userData.lod?.(Math.sqrt(c.ds)*(this.photo ? .45 : this.lodScale),this.cpu&&!this.photo)
      c.mesh.userData.brake(c.braking)
      c.mesh.userData.drive?.(c.v,0,this.trafficStep)
    }
    this.nextCars=this.active;this.active=upcoming
  }
  illuminate(game){updateDaylight(this,game)}
  marshal(game,dt){
    const p=game.patrol
    if(!p?.active){if(this.escort)this.escort.visible=false;return}
    if(!this.escort){
      this.escort=patrolVehicle()
      this.shadow(this.escort,'quest',false)
      this.scene.add(this.escort)
    }
    const obj=this.escort
    obj.visible=true;obj.position.set(p.x,.012,p.z);obj.rotation.y=-p.yaw
    obj.userData.shade?.(p.yaw)
    obj.userData.drive?.(p.speed,0,dt)
    obj.userData.brake?.(p.braking)
  }
  present(game,dt,previous,fraction,previousWalk){
    const p=game.p,{x,z,yaw}=p
    if(!previous)return this.draw(game,dt)
    if(game.walker)return this.draw(game,dt,fraction,sampleWalker(game.walker,previousWalk,fraction))
    if(game.hold||game.washing||game.towing||
        Math.abs(previous.x-x)+Math.abs(previous.z-z)>2)return this.draw(game,dt,fraction)
    const k=1-clamp(fraction,0,1)
    p.x+=(previous.x-x)*k;p.z+=(previous.z-z)*k
    p.yaw+=wrap(previous.yaw-yaw)*k
    try{return this.draw(game,dt,fraction)}
    finally{p.x=x;p.z=z;p.yaw=yaw}
  }
  draw(game,dt,fraction=1,walkerPose){
    let p=game.p,cam=this.camera,hero=this.hero,yaw=p.yaw,wide=this.view===1,bonnet=this.view===2&&!game.hold&&!game.walker&&!game.washing&&!game.towing
    const yawTarget=yaw+((this.photo||bonnet||game.walker||game.hold||game.towing||game.washing)?0:(this.mouseOrbit||0))
    if(this.cameraYaw===null||bonnet||dt===0)this.cameraYaw=yawTarget
    this.cameraYaw+=wrap(yawTarget-this.cameraYaw)*(1-Math.exp(-8*dt))
    this.cameraYaw=wrap(this.cameraYaw)
    this.routeGroup.visible=!this.photo&&!game.hold&&!game.walker&&!game.washing&&!game.towing
    this.illuminate(game)
    this.door.set(game.door||0,!!game.hold)
    showDamage(hero,game)
    p.dropMetres=hero.userData.dropMetres||0
    showDirt(hero,game,this.cpu)
    this.stalls(game)
    this.showStrike(game)
    this.marshal(game,dt)
    useStudio(false)
    this.trafficStep=dt;this.setStreet(game,this.door,this.lodScale);this.traffic(game,fraction);if(this.routeGroup.visible)this.guide(game)
    updateBlock(this.roadblock,game);this.rivalView(game)
    hero.visible=!bonnet
    hero.position.set(p.x,.012,p.z)
    hero.rotation.set(.002*Math.sin(game.time*9)*p.v/18+(p.braking&&p.v>0?.012:0),-p.yaw,p.steer*clamp(p.v*.002,-.02,.045),'YXZ')
    hero.userData.projectShade(yaw)
    hero.userData.drive(p.v,-p.steer*.34,dt);hero.userData.brake(p.braking||p.v===0);hero.userData.hazard?.(game.hold>0&&Math.sin(game.time*12)>0)
    let y=this.cameraYaw,s=Math.sin(y),c=Math.cos(y),d=bonnet?(baseTaxi(this.kind)==='siyaya'?-2.08:-2.4):wide?12.6:baseTaxi(this.kind)==='siyaya'?7.95:8.52
    let height=bonnet?(baseTaxi(this.kind)==='siyaya'?1.55:1.83):wide?6.35:baseTaxi(this.kind)==='siyaya'?2.48:2.73
    let shake=p.impact*.135
    let shoulder=bonnet?.49:wide?0:1.04
    let cx=p.x-s*d+c*shoulder,cz=p.z+c*d+s*shoulder
    if(!bonnet){
      for(let block of cameraBlocks){
        if(clearWorkshopCamera(block,cx,cz,p)||clearWashCamera(block,cx,cz))continue
        let w=block.w/2-12.3,h=block.d/2-12.3
        if(Math.abs(cx-block.x)<w&&Math.abs(cz-block.z)<h){
          if(w-Math.abs(cx-block.x)<h-Math.abs(cz-block.z))cx=block.x+Math.sign(cx-block.x)*w
          else cz=block.z+Math.sign(cz-block.z)*h
        }
      }
      const sx=Math.abs(p.x-workshop.x)<4.1?workshop.x:wash.x
      if(Math.abs(p.x-sx)<4.1&&p.z< -10&&p.z> -30){
        cx=clamp(cx,sx-2.6,sx+2.6);cz=Math.max(cz,-13.9);height=Math.min(3.6,height)
      }
      if(!this.photo&&!game.walker&&!game.hold&&!game.washing&&!game.towing){
        const focus=1.45
        const safe=trafficBoom(p.x,focus,p.z,cx,height,cz,this.active)
        const boom=this.chaseBoom=releaseBoom(this.chaseBoom,safe,dt)
        cx=p.x+(cx-p.x)*boom;cz=p.z+(cz-p.z)*boom
        height=focus+(height-focus)*boom
      }else this.chaseBoom=1
      y=Math.atan2(p.x-cx,cz-p.z)
    }else this.chaseBoom=1
    cam.position.set(cx,height+shake*Math.sin(54*game.time),cz)
    cam.rotation.set(-(bonnet?.075:wide?.32:.095),-y,.005*p.steer+shake*.11*Math.sin(66*game.time),'YXZ')
    cam.fov=(bonnet?69:wide?56:54)+clamp(Math.abs(p.v)*.18,0,6)+clamp((1.25-cam.aspect)*20,0,19)
    if(game.hold&&!this.photo){
      // Arc out over the pavement so the kerb-side door and queue stay
      // in view. Approach the step from the front, clear of the queue.
      const k=T.MathUtils.smoothstep(Math.min(game.hold,game.visit.end-game.hold),0,.86)
      const t=2.17*k-.116*(1-k)
      const radius=d+(6.12-d)*k
      const x=-Math.sin(t)*radius,z=Math.cos(t)*radius
      const sn=Math.sin(yaw),cs=Math.cos(yaw)
      cam.position.set(p.x+x*cs-z*sn,height+(2.05-height)*k,p.z+x*sn+z*cs)
      const stop=game.pickup||game.target,vertical=!!game.pickup&&Math.abs(Math.sin(stop.yaw))<.7
      const along=vertical?'z':'x',across=vertical?'x':'z'
      const setback=Math.abs(cam.position[along]-stop[along])>2.45?5.3:4.17
      cam.position[across]=clamp(cam.position[across],stop[across]-setback,stop[across]+setback)
      cam.lookAt(p.x-.59*k*cs+.22*k*sn,1.74-.65*k,p.z-.59*k*sn-.22*k*cs)
      cam.fov+=(45+Math.max(0,(1.49-cam.aspect)*36)-cam.fov)*k
    }
    if(this.photo){
      hero.visible=true
      const {angle,height,zoom}=this.photo,small=baseTaxi(this.kind)==='siyaya'
      const r=small?8.12:9.02,alpha=angle-p.yaw
      let dx=Math.sin(alpha),dz=Math.cos(alpha),cx=p.x+dx*r,cz=p.z+dz*r
      // Stop the lens outside the building line on the pavement.
      for(const b of cameraBlocks){
        if(clearWorkshopCamera(b,cx,cz,p)||clearWashCamera(b,cx,cz))continue
        let width=b.w*.5-11.7,depth=b.d*.5-11.7
        if(Math.abs(cx-b.x)>=width||Math.abs(cz-b.z)>=depth)continue
        const t=Math.max(dx?(b.x-Math.sign(dx)*width-p.x)/dx:0,dz?(b.z-Math.sign(dz)*depth-p.z)/dz:0)
        cx=p.x+dx*Math.max(3,t);cz=p.z+dz*Math.max(3,t)
      }
      for(const c of this.active){
        const x=c.x-p.x,z=c.z-p.z,along=x*dx+z*dz
        if(along>1.65&&along<r+2.7&&Math.abs(x*dz-z*dx)<2.25)c.mesh.visible=false
      }
      // Match the studio's passenger-side view using the moving taxi
      // as the origin. Keep building clearance and drag-to-orbit active.
      const ses=this.kind==='taxi',offset=ses?-.404*Math.sin(2*angle):0
      cam.position.set(cx+dz*offset,height,cz-dx*offset)
      cam.lookAt(p.x+dz*offset,ses?1.125-p.dropMetres*.5:small?1.19:1.34,p.z-dx*offset)
      // Clear only the foreground furniture. The road must still extend
      // to the foot of the frame, especially on portrait screens.
      const range=Math.hypot(cx-p.x,cz-p.z)
      if(ses)for(const o of this.scene.userData.streetFurniture||[]){
        const bounds=o.userData.curbBounds
        if(!o.visible||!bounds)continue
        for(const [x,z,w,d] of bounds){
          const along=(x-p.x)*dx+(z-p.z)*dz
          const side=(x-p.x)*dz-(z-p.z)*dx-offset
          if(along>1.4&&along<range+1&&Math.abs(side)<1.85+Math.abs(dz)*w+Math.abs(dx)*d){
            o.visible=false // renderStreet restores slot visibility each frame
            break
          }
        }
      }
      const framing=Math.max(1,1.54/cam.aspect)*r/Math.max(3,range)
      cam.fov=clamp(2*Math.atan(.286745*framing/zoom)*180/Math.PI,17,116)
    }
    this.walkView(game,cam,dt,walkerPose)
    this.insurance(game,dt)
    this.towing(game,cam,dt)
    if(game.washing){
      hero.visible=true
      cam.position.set(wash.x+Math.sin(game.washing*1.257)*2.98,2.12+.46*Math.cos(game.washing*1.257),wash.z+6.95)
      cam.lookAt(wash.x,1.56,wash.z);cam.fov=50
    }
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
    if(this.dome)this.dome.position.copy(cam.position)
    if(game.convoy)this.executive??=bossView(this)
    this.executive?.(game,dt)
    this.lights?.(game,this.active,cam,hero.visible)
    // Keep the light projection locked to its texel grid as the taxi turns.
    if(this.optics){
      const sun=this.sun,unit=134/sun.shadow.mapSize.x
      const rot=sun.shadow.camera.quaternion,point=sun.target.position
      point.set(game.walker?.x??p.x+s*19,0,game.walker?.z??p.z-c*19)
      if(this.lightRotation){
        point.applyQuaternion(this.lightRotation.copy(rot).invert()).divideScalar(unit).round().multiplyScalar(unit).applyQuaternion(rot)
      }else this.lightRotation=new T.Quaternion()
      sun.position.copy(point).add(sunPosition)
      this.optics.draw(this.scene,cam,p,this.fast,this.photo?cam.position.distanceTo(hero.position):0)
    }else this.renderer.render(this.scene,cam)
    let v=this.screenPoint.set(game.target.x,3.2,game.target.z).project(cam)
    return v
  }
}
