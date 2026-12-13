import {emptySesCabin} from './ses-cabin.js'
import {fitDoor} from './door.js'
import {night} from './time.js'
import {nightStreet,studioLights} from './ses-lighting.js'
import {compact} from './device.js'
import {createPatrolCar} from './jmpd.js'
import {applyFitment} from './fitment.js'
import * as T from './three.module.js'
import {SoftwareRenderer} from './software.js'
import {loadFleet,vehicle,isTaxi,setReflections,reflections} from './fleet.js'
import {useStudio,tyreContact} from './finish.js'

// Camera distance, optical centre, paint. The taxi and traffic meshes
// used here are built by the same factories that supply the game world.
export const heroAngle=-2.48356342
// Fit from the grille centre, wheel hubs, roof corners and sill in the
// supplied 1344 × 858 approval view. The blend gives the same orbit a
// little more margin at side-on and overhead angles.
function referenceOrbit(camera,angle,pitch,zoom,drop,margin){
  const aspect=camera.aspect,s=Math.sin(angle),c=Math.cos(angle)
  const side=Math.abs(s),heading=Math.abs(c),lift=Math.max(0,pitch)
  const ref=1-T.MathUtils.smoothstep(Math.abs(Math.abs(Math.atan2(s,c))+heroAngle),.01,.45)
  const fit=Math.max(1,((.89*heading+1.855*side)*.8519668)/aspect)
  const range=11.26376713*(1+lift*(1.48-.89*side))
  const centre=-.357794095*Math.sin(2*angle)
  const y=1.11963159-.5*drop
  const lens=Math.max(fit,ref*(1344/858)/aspect)*(1+.085*(1-ref)+margin)
  camera.fov=2*Math.atan(429/3266.916279*lens/zoom)*180/Math.PI
  camera.position.set(s*range+c*centre,y+.00540683+pitch*range,c*range-s*centre)
  camera.lookAt(c*centre,y,-s*centre)
  camera.updateProjectionMatrix()
  camera.projectionMatrix.elements[0]*=1-.05458041*ref
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}

const specification={
  taxi:[10.2,1.01,0xfafaf7],siyaya:[8.92,.86,0xfafaf7],
  commuter:[10.2,1.01,0xfafaf7],hiacegl:[10.2,1.01,0xfafaf7],
  quantumgl:[11.1,1.03,0xfafaf7],quantumvx:[9.94,.915,0xfafaf7],
  impendulo:[10.12,1.01,0xfafaf7],inyathi:[9.48,.93,0xfafaf7],
  jmpd:[7.72,.665,0xffffff],citi:[6.86,.64,0xf5f5ef],polo:[7.14,.665,0x97151b],
  quest:[8.14,.7,0xadb5bf],hilux:[9.46,.86,0xf5f4f2]
}
let studio,backplate
async function streetScene(){
  const im=new Image()
  im.src=new URL('./forecourt.webp',import.meta.url).href
  try{
    await im.decode()
    // Light depth of field on the distant facade. The street-level
    // foreground stays sharp at the wheels' point of contact.
    const paper=document.createElement('canvas')
    paper.width=im.width;paper.height=im.height
    const ctx=paper.getContext('2d')
    ctx.drawImage(im,0,0)
    ctx.save()
    ctx.beginPath();ctx.rect(0,0,im.width,im.height*.49);ctx.clip()
    ctx.filter='blur(3px)';ctx.drawImage(im,-6,-6,im.width+12,im.height+12);ctx.restore()
    backplate=new T.CanvasTexture(paper)
    backplate.colorSpace=T.SRGBColorSpace
  }catch{} // Neutral cyclorama if the forecourt cannot be decoded.
}
export const outdoor=typeof Image==='undefined'?Promise.resolve():streetScene()
export function makeStudio(surface){
  let gl
  try{gl=surface.getContext('webgl2',{alpha:false,antialias:true})}catch{}
  const renderer=gl?new T.WebGLRenderer({canvas:surface,context:gl,alpha:false,antialias:true}):new SoftwareRenderer({canvas:surface})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(20,2.1,.1,160)
  const models=new Map()
  scene.background=new T.Color(gl?0xb3b8bd:0xcbd0d5)
  scene.add(new T.HemisphereLight(0xfffcf8,0xc7cbd2,1.86))
  for(const [x,y,z,k,col] of [[-4,6,-4,1.92,0xffefe1],[4,3,4,1.04,0xd4e5ff],[0,5,0,.61,0xffffff]]){
    const key=new T.DirectionalLight(col,k);key.position.set(x,y,z);scene.add(key)
    if(x===-4&&gl){
      key.castShadow=true
      key.shadow.mapSize.setScalar(compact?1024:1536)
      key.shadow.bias=-.00018;key.shadow.normalBias=.009
      Object.assign(key.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.3,far:25})
      key.shadow.camera.updateProjectionMatrix()
    }
  }
  // A smooth studio floor extending to the vanishing point.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1024
  const ctx=canvas.getContext('2d')
  const light=ctx.createRadialGradient(512,512,24,512,512,486)
  for(const [k,s] of [[0,'#9b9fa4'],[.28,'#7e8187'],[.47,'#84888e'],[.68,'#abb0b8'],[1,'#cbd0d5']])light.addColorStop(k,s)
  ctx.fillStyle=light;ctx.fillRect(0,0,1024,1024)
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace
  const ground=new T.Mesh(new T.PlaneGeometry(150,150),gl?
    new T.MeshLambertMaterial({map:tex,color:0xc0c3c5}):new T.MeshBasicMaterial({map:tex}))
  tex.repeat.set(8,8);tex.offset.set(-3.5,-3.5)
  ground.receiveShadow=true;ground.rotation.x=-Math.PI/2;ground.position.y=-.011
  scene.add(ground)
  if(gl){
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
    renderer.toneMapping=T.NeutralToneMapping
    renderer.toneMappingExposure=1.12
  }
  const street=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({toneMapped:false}))
  street.frustumCulled=false;street.renderOrder=-10
  scene.add(street)
  const shadow=new T.ShadowMaterial({opacity:.34,depthWrite:false})
  const original=ground.material
  const lights=studioLights(scene,gl)
  let model,kind,slider,lastWidth=0,lastHeight=0
  return {surface,gl,draw(type,angle,high=true,setup,pitch=0,view){
    const inspect=type==='taxi'&&!!view
    const dark=inspect&&!!view.night
    const cabin=inspect&&!!view.cabin
    const aspect=inspect&&view.aspect?Math.max(.63,Math.min(5,view.aspect)):15/7
    const budget=high?(compact?(gl?1290:990):(gl?2100:1575)):(compact?615:945)
    const width=inspect?Math.round(budget*Math.min(1.08,Math.sqrt(aspect*7/15))):Math.min(budget,high?(compact?1215:1920):budget)
    const pixels=Math.round(width/aspect)
    if(width!==lastWidth||pixels!==lastHeight){
      lastWidth=width;lastHeight=pixels
      renderer.setSize(width,pixels,false)
    }
    camera.aspect=surface.width/surface.height
    camera.fov=cabin?(view.cabin===2?72:66):20
    if(cabin&&camera.aspect<1.2)camera.fov+=Math.min(15,(1.2-camera.aspect)*34)
    camera.near=cabin?.035:.1
    camera.updateProjectionMatrix()
    const [distance,height,color]=specification[type]
    if(kind!==type){
      if(model)scene.remove(model)
      kind=type
      if(!models.has(type)){
        const taxi=isTaxi(type)
        const obj=type==='jmpd'?createPatrolCar():vehicle(type,color,taxi,taxi?undefined:3)
        if(inspect)emptySesCabin(obj)
        obj.userData.lod?.(0,false);obj.userData.drive?.(0,0,0)
        obj.userData.brake?.(false)
        obj.add(tyreContact(type==='jmpd'?'polo':type))
        models.set(type,obj)
      }
      model=models.get(type)
      model.traverse(o=>{if(o.isMesh&&(/glass|windshield|glaz/i.test(o.material?.name+' '+o.name)||o.material?.transparent))o.receiveShadow=false})
      scene.add(model)
    }
    if(inspect&&view.door&&!slider)slider=fitDoor(model,'taxi')
    if(isTaxi(type))applyFitment(model,setup,type==='taxi'?slider:undefined)
    if(type==='taxi'&&slider)slider.set(inspect?view.door||0:0)
    const plate=dark?nightStreet(backplate):backplate
    const heading=Math.abs(Math.cos(angle))
    const cab=isTaxi(type)
    // A lower, slightly wider lens matches the three-quarter design plates.
    // Pull back at high elevation so the entire roof remains in frame.
    const side=Math.abs(Math.sin(angle))
    const lift=Math.max(0,pitch)
    const zoom=inspect?view.zoom||1:1
    const fit=inspect?Math.max(.947,(.89*heading+1.855*side)/aspect)*(aspect<1.08?.94:.998):1
    const range=fit/zoom*distance*(cab?.911+.025*heading:1-.024*heading)*(1+lift*(.96-.63*side))
    const focus=height+(cab?.085:0)-(model.userData.dropMetres||0)*.5
    const dx=Math.sin(angle),dz=Math.cos(angle)
    // In a short telephoto view the nearer end appears larger. Offset the
    // camera and target together so neither end touches the frame on orbit.
    const centre=cab?-.30*Math.sin(2*angle):0
    camera.position.set(range*dx+centre*dz,focus+range*((cab?.039:.117)+pitch),range*dz-centre*dx)
    camera.lookAt(centre*dz,focus,-centre*dx)
    const drop=model.userData.dropMetres||0
    if(inspect&&!cabin)referenceOrbit(camera,angle,pitch,zoom,drop,view.margin||0)
    if(cabin){
      if(view.cabin===2){
        camera.position.set(.007,1.722-drop,-.889)
        camera.lookAt(.073,1.46-drop,-2.18)
      }else{
        camera.position.set(-.235,1.718-drop,-1.457)
        camera.lookAt(.194,1.332-drop,-2.13)
      }
      camera.rotateY(view.pan||0);camera.rotateX(view.tilt||0)
    }
    lights(dark,dz,drop,cabin,inspect)
    street.visible=!!plate
    ground.visible=!!gl||!backplate
    ground.material=backplate?shadow:original
    if(backplate){
      if(street.material.map!==plate){street.material.map=plate;street.material.needsUpdate=true}
      const depth=23,span=2*depth*Math.tan(camera.fov*Math.PI/360)*1.002
      // Tilt the visible portion towards the tarmac when looking down.
      const k=cabin?1.46:1+lift*1.75
      const scale=Math.max(1,(camera.projectionMatrix.elements[5]/camera.projectionMatrix.elements[0])*7/15)
      street.scale.set(span*scale*(15/7)*k,span*scale*k,1)
      street.quaternion.copy(camera.quaternion)
      street.position.set(0,span*(k-1)*(cabin?-.13:.495),-depth).applyQuaternion(camera.quaternion).add(camera.position)
    }
    const previous=reflections(),wasNight=night.value
    night.value=dark?1:0
    try{
      const map=useStudio(true,plate)
      if(gl)setReflections(null,null)
      else renderer.setRadiance(map,true,plate)
      renderer.render(scene,camera)
    }finally{
      night.value=wasNight
      useStudio(false)
      if(gl)setReflections(...previous)
    }
  }}
}

export async function showGarage(canvas,kind,onReady,setup){
  let theta=-2.48,pitch=0,drag=null,current=kind,drawId=0,defer=0
  await Promise.all([loadFleet(),outdoor])
  if(!canvas.isConnected)return
  studio??=makeStudio(document.createElement('canvas'))
  const ctx=canvas.getContext('2d')
  const live=()=>canvas.isConnected&&canvas.closest('dialog')?.open
  const views=Array.from(canvas.closest('dialog').querySelectorAll('[data-angle]'))
  function draw(precise){
    drawId=0
    if(!live())return
    studio.draw(current,theta,precise,setup,pitch)
    const c=studio.surface
    if(canvas.width!==c.width){canvas.width=c.width;canvas.height=c.height}
    ctx.drawImage(c,0,0)
  }
  function move(fast=false){
    cancelAnimationFrame(drawId);clearTimeout(defer)
    views.forEach(b=>b.setAttribute('aria-pressed',String(Math.abs(Math.sin((theta-Number(b.dataset.angle))*.5))<.001&&Math.abs(pitch)<.002)))
    drawId=requestAnimationFrame(()=>draw(!fast))
    if(fast)defer=setTimeout(()=>{if(live())move()},120)
  }
  for(const b of views)b.onclick=()=>{theta=Number(b.dataset.angle);pitch=0;move()}
  canvas.onpointerdown=e=>{
    if(drag)return
    canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,t:theta,p:pitch,id:e.pointerId}
  }
  const tilt=p=>Math.max(-.078,Math.min(.64,p))
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return
    theta=drag.t-(e.clientX-drag.x)*6/canvas.clientWidth
    pitch=tilt(drag.p+(e.clientY-drag.y)*.84/canvas.clientHeight)
    move(true)
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(drag?.id===e.pointerId){drag=null;move()}
  }
  canvas.onkeydown=e=>{
    switch(e.key){
      case 'ArrowRight':theta+=.17;break
      case 'ArrowLeft':theta-=.17;break
      case 'ArrowUp':pitch=tilt(pitch+.08);break
      case 'ArrowDown':pitch=tilt(pitch-.08);break
      case 'Home':theta=-2.48;pitch=0;break
      default:return
    }
    e.preventDefault();move(true)
  }
  setup={...setup} // The picker mutates its per-model selection in place.
  draw(true)
  onReady((pick,currentSetup=setup)=>{
    // The picker repeats the selection after loading. Only render again
    // when a selection actually changed while we were loading.
    if(current===pick&&setup?.rim===currentSetup?.rim&&setup?.drop===currentSetup?.drop)return
    current=pick;setup={...currentSetup};move(true)
  })
}
