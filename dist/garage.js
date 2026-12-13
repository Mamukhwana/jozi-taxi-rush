import {compact} from './device.js'
import {createPatrolCar} from './jmpd.js'
import {applyFitment} from './fitment.js'
import * as T from './three.module.js'
import {SoftwareRenderer} from './software.js'
import {loadFleet,vehicle,isTaxi,setReflections,reflections} from './fleet.js'
import {useStudio,tyreContact} from './finish.js'

// Camera distance, optical centre, paint. The taxi and traffic meshes
// used here are built by the same factories that supply the game world.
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
  let model,kind,precise=null
  return {surface,gl,draw(type,angle,high=true,setup,pitch=0){
    if(high!==precise){
      precise=high
      const width=high?(compact?(gl?1215:990):(gl?1920:1575)):(compact?615:945)
      renderer.setSize(width,width*7/15,false)
      camera.aspect=surface.width/surface.height
      camera.updateProjectionMatrix()
    }
    const [distance,height,color]=specification[type]
    if(kind!==type){
      if(model)scene.remove(model)
      kind=type
      if(!models.has(type)){
        const taxi=isTaxi(type)
        const obj=type==='jmpd'?createPatrolCar():vehicle(type,color,taxi,taxi?undefined:3)
        obj.userData.lod?.(0,false);obj.userData.drive?.(0,0,0)
        obj.userData.brake?.(false)
        obj.add(tyreContact(type==='jmpd'?'polo':type))
        models.set(type,obj)
      }
      model=models.get(type)
      model.traverse(o=>{if(o.isMesh&&(/glass|windshield|glaz/i.test(o.material?.name+' '+o.name)||o.material?.transparent))o.receiveShadow=false})
      scene.add(model)
    }
    if(isTaxi(type))applyFitment(model,setup)
    const heading=Math.abs(Math.cos(angle))
    const cab=isTaxi(type)
    // A lower, slightly wider lens matches the three-quarter design plates.
    // Pull back at high elevation so the entire roof remains in frame.
    const side=Math.abs(Math.sin(angle))
    const lift=Math.max(0,pitch)
    const range=distance*(cab?.911+.025*heading:1-.024*heading)*(1+lift*(.96-.63*side))
    const focus=height+(cab?.085:0)-(model.userData.dropMetres||0)*.5
    const dx=Math.sin(angle),dz=Math.cos(angle)
    // In a short telephoto view the nearer end appears larger. Offset the
    // camera and target together so neither end touches the frame on orbit.
    const centre=cab?-.30*Math.sin(2*angle):0
    camera.position.set(range*dx+centre*dz,focus+range*((cab?.039:.117)+pitch),range*dz-centre*dx)
    camera.lookAt(centre*dz,focus,-centre*dx)
    street.visible=!!backplate
    ground.visible=!!gl||!backplate
    ground.material=backplate?shadow:original
    if(backplate){
      if(street.material.map!==backplate){street.material.map=backplate;street.material.needsUpdate=true}
      const depth=23,span=2*depth*Math.tan(camera.fov*Math.PI/360)*1.002
      // Tilt the visible portion towards the tarmac when looking down.
      const k=1+lift*1.75
      street.scale.set(span*camera.aspect*k,span*k,1)
      street.quaternion.copy(camera.quaternion)
      street.position.set(0,span*(k-1)*.495,-depth).applyQuaternion(camera.quaternion).add(camera.position)
    }
    const previous=reflections()
    try{
      const map=useStudio(true,backplate)
      if(gl)setReflections(null,null)
      else renderer.setRadiance(map,true,backplate)
      renderer.render(scene,camera)
    }finally{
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
