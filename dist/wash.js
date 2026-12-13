// Drive-in hand wash, east of the roadblock on Lilian Ngoyi Street.
import * as T from './three.module.js'
import {rng} from './roads.js'
import {vehicle} from './fleet.js'
import {tyreContact} from './finish.js'

export const wash=Object.freeze({name:'Jozi Taxi Wash',road:'Lilian Ngoyi St',x:698,z:-22,entryX:698,entryZ:-5.6,yaw:0,price:50,duration:5})
export function isWashBlock(b){return b.i===8&&b.j===2}
export function inWash({p}){return Math.abs(p.x-wash.x)<=2.7&&Math.abs(p.z-wash.z)<=3.25}
export function clearWashCamera(b,cx,cz){
  return isWashBlock(b)&&Math.abs(cx-wash.x)<4.05&&cz>-28.6&&cz<0
}

const ramp=(a,b,t)=>Math.min(1,Math.max(0,(t-a)/(b-a)))
export function washPhase(seconds){
  const t=ramp(wash.duration,0,seconds)
  return {t,foam:ramp(.04,.37,t)*ramp(.89,.57,t),spray:ramp(0,.095,t)*ramp(.985,.80,t),grime:ramp(.62,.13,t)}
}

function canvas(w,h,paint){
  const el=document.createElement('canvas');el.width=w;el.height=h
  paint(el.getContext('2d'),w,h)
  const map=new T.CanvasTexture(el);map.anisotropy=4
  return map
}

// One packed texture for all taxi types. Red is dust over the panels,
// green is wheel splash and blue holds vertical soap runs.
let roadFilm
function grime(){
  if(roadFilm)return roadFilm
  const random=rng(221994)
  roadFilm=canvas(384,384,(c,w,h)=>{
    const buffer=c.createImageData(w,h)
    const noise=(a,b)=>{
      const table=Float32Array.from({length:a*b},random)
      return (x,y)=>{
        x=x*a/w;y=y*b/h
        const i=x|0,j=y|0,r=x-i,s=y-j,next=(i+1)%a,up=(j+1)%b*a
        return (1-s)*((1-r)*table[i+j*a]+r*table[next+j*a])+s*((1-r)*table[up+i]+r*table[up+next])
      }
    }
    const coarse=noise(12,8),fine=noise(54,42),drip=noise(90,5)
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++){
      const fineDust=fine(x,y)
      buffer.data[i++]=coarse(x,y)*104+fineDust*86+random()*65
      buffer.data[i++]=Math.pow(random(),9)*190+fineDust*65
      buffer.data[i++]=drip(x,y)*187+random()*68
      buffer.data[i++]=255
    }
    c.putImageData(buffer,0,0)
  })
  roadFilm.wrapS=roadFilm.wrapT=T.RepeatWrapping
  return roadFilm
}

// Preserve the fleet's reflection shaders and the door's shared geometry.
// Only the player's painted shell and glazing get private material copies.
const finishes=new WeakMap()
function coat(root){
  const params={value:new T.Vector3()},layers=new Map()
  root.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.material?.isMeshPhongMaterial)return
    if(!/^(Slider )?(front|side|rear|paint|face-paint|face-glass|glass|windshield|windowFront|privacy)$/.test(mesh.name))return
    const original=mesh.material
    if(!layers.has(original)){
      const layer=original.clone()
      layer.customProgramCacheKey=()=>original.customProgramCacheKey()+'-road-film'
      layer.onBeforeCompile=(shader,renderer)=>{
        original.onBeforeCompile(shader,renderer)
        shader.uniforms.joziFilm={value:grime()}
        shader.uniforms.joziDirt=params
        shader.vertexShader='varying vec3 taxiSpace;\n'+shader.vertexShader.replace('#include <project_vertex>',`
          taxiSpace=position;
          #include <project_vertex>
        `)
        shader.fragmentShader='varying vec3 taxiSpace;uniform sampler2D joziFilm;uniform vec3 joziDirt;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
          if(joziDirt.x+joziDirt.y>0.0001){
            vec2 filmUV=vec2((taxiSpace.x+taxiSpace.z)*.58,taxiSpace.y*.61+taxiSpace.z*.025);
            vec3 grit=texture2D(joziFilm,filmUV).rgb;
            float lower=1.-smoothstep(.32,.96+grit.r*.44,taxiSpace.y);
            float soil=clamp(.12+lower*.53+(grit.r-.43)*.73+grit.g*.52,0.,.93)*joziDirt.x;
            float ambientWash=clamp(dot(outgoingLight,vec3(.3,.6,.1)),.08,.87);
            outgoingLight=mix(outgoingLight,vec3(.43,.273,.127)*(.24+.91*ambientWash),soil);
            if(joziDirt.y>0.){
              float runs=texture2D(joziFilm,filmUV+vec2(0.,joziDirt.z*.83)).b;
              float lather=.89*smoothstep(.09,.67,joziDirt.y*.88+runs*.94+grit.r*.65-.98);
              outgoingLight=mix(outgoingLight,vec3(.76,.91,1.)*(.55+.48*grit.g+.142*runs+ambientWash*.24),lather);
              diffuseColor.a=max(diffuseColor.a,lather);
            }
          }
          #include <opaque_fragment>
        `)
      }
      layers.set(original,layer)
    }
    mesh.material=layers.get(original)
  })
  params.layers=layers
  finishes.set(root,params)
  return params
}
export function showDirt(hero,game,cpu=false){
  const params=finishes.get(hero)||coat(hero),dirt=ramp(0,1,game.dirt||0)
  if(game.washing>0){
    const phase=washPhase(game.washing)
    params.value.set(dirt*phase.grime,phase.foam,phase.t)
  }else params.value.set(dirt,0,0)
  if(cpu){
    const {x:dust,y:soap}=params.value
    for(const [original,layer] of params.layers){
      const c=original.color
      layer.color.setRGB(c.r*(1-.24*dust),c.g*(1-.43*dust),c.b*(1-.61*dust))
      layer.emissive.setRGB(.46*soap,.57*soap,.65*soap)
    }
  }
}

const navy=0x0e2133,teal=0x00979e,cyan=0x2df9fa,wall=0xd2dee1,steel=0x687886,
  rubber=0x121a1d,amber=0xffbc30,white=0xedfafb,blue=0x11599a,pi=Math.PI

// Fine water jets and aerated foam share each draw call. Their paths are
// evaluated from the simulation clock so pausing also pauses every drop.
function sprayRig(group,cpu){
  const random=rng(1434)
  const count=cpu?180:750
  const points=new Float32Array(count*3),lines=new Float32Array(count*6)
  function geometry(data){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(data,3).setUsage(T.DynamicDrawUsage))
    return geo
  }
  const plume=canvas(64,64,(ctx,w,h)=>{
    const fall=ctx.createRadialGradient(32,32,0,32,32,32)
    fall.addColorStop(0,'white');fall.addColorStop(.37,'#dafaffbb');fall.addColorStop(1,'#ceeaff00')
    ctx.fillStyle=fall;ctx.fillRect(0,0,w,h)
  })
  const bubbles=new T.Points(geometry(points),new T.PointsMaterial({map:plume,size:.195,depthWrite:false,transparent:true}))
  const jets=new T.LineSegments(geometry(lines),new T.LineBasicMaterial({color:0xb8eeff,depthWrite:false,transparent:true}))
  const seeds=Array.from({length:count},(_,i)=>[i%2?1:-1,random(),random(),random(),random()])
  const stream=new T.Group();stream.add(jets,bubbles);stream.visible=false;group.add(stream)
  bubbles.frustumCulled=jets.frustumCulled=false
  // The software renderer accepts triangles only. A single dynamic mesh
  // combines the splashes and streaks without allocating individual sprites.
  let mist
  if(cpu){
    const sprites=geometry(new Float32Array(count*33)),faces=[]
    for(let n=0;n<count;n++){
      const i=n*11
      for(let j=1;j<7;j++)faces.push(i,i+j,i+j+1)
      faces.push(i+8,i+9,i+10)
    }
    sprites.setIndex(faces)
    mist=new T.Mesh(sprites,new T.MeshBasicMaterial({
      color:0xd4f5ff,side:T.DoubleSide,depthWrite:false,transparent:true
    }))
    mist.frustumCulled=false
    stream.add(mist)
  }
  return function(t,foam,spray){
    stream.visible=spray>0
    if(!stream.visible)return
    bubbles.material.opacity=spray*(.21+foam*.45)
    jets.material.opacity=spray*.33
    for(let i=0;i<count;i++){
      const [s,u,v,w,h]=seeds[i],f=(t*(15+v*6)+w)%1
      const overhead=i%4<2
      const bx=overhead?s*.78:s*4.085,by=overhead?3.85:1.42
      const bz=[-19.64,-21.85,-24.16][i%3]
      const dx=(overhead?.5*s:(.84-4.085)*s)+(u-.5)*.89
      const dy=overhead?(-1.64+v*.36):(.1+v*1.53)
      const dz=(h-.5)*2.73+Math.sin(t*14)*.4
      const k=i*6,f2=f+.076
      lines[k]=bx+dx*f;lines[k+1]=by+dy*f-.32*f*f;lines[k+2]=bz+dz*f
      lines[k+3]=bx+dx*f2;lines[k+4]=by+dy*f2-.32*f2*f2;lines[k+5]=bz+dz*f2
      points[3*i]=s*(.83+u*.6+.47*f)
      points[3*i+1]=Math.max(.053,(overhead?2.36:1.79)*v+f*.58-f*f)
      points[3*i+2]=bz+dz+(v-.5)*1.29
    }
    if(mist){
      mist.material.opacity=.42*spray
      const p=mist.geometry.attributes.position
      for(let i=0;i<count;i++){
        const a=i*3,b=i*6,j=i*11,x=points[a],y=points[a+1],z=points[a+2]
        const r=(.029+foam*.062)*(.56+.71*seeds[i][1])
        for(let k=0;k<8;k++)p.setXYZ(j+k,x+r*Math.cos(k*pi/4),y+r*Math.sin(k*pi/4),z)
        p.setXYZ(j+8,lines[b]-.016,lines[b+1],lines[b+2])
        p.setXYZ(j+9,lines[b]+.016,lines[b+1]+.034,lines[b+2])
        p.setXYZ(j+10,lines[b+3],lines[b+4],lines[b+5])
      }
      p.needsUpdate=true
    }else for(let mesh of [jets,bubbles])mesh.geometry.attributes.position.needsUpdate=true
  }
}

function timingBoard(group){
  let context,previous=''
  const map=canvas(768,140,c=>context=c)
  map.colorSpace=T.SRGBColorSpace
  const screen=new T.Mesh(new T.PlaneGeometry(6.24,1.138),new T.MeshBasicMaterial({map}))
  screen.position.set(0,3.42,-28.92);group.add(screen)
  return function(seconds){
    const stage=seconds>2.19?'FOAM':seconds>.68?'RINSE':'DRY'
    const text=seconds>0?stage+'     0'+Math.ceil(seconds)+' s':'JOZI   •   WASH   R'+wash.price
    if(text===previous)return
    previous=text
    context.fillStyle='#051324';context.fillRect(0,0,768,140)
    context.textAlign='center';context.textBaseline='middle'
    context.fillStyle='#bffefd';context.font='bold 68px Arial, DejaVu Sans, sans-serif'
    context.fillText(text,384,70,724)
    context.fillStyle='#1bebce'
    context.fillRect(0,130,seconds>0?768*(1-seconds/wash.duration):768,10)
    map.needsUpdate=true
  }
}

export function washBay(Batch,sign,cpu){
  const group=new T.Group()
  group.name='Jozi Taxi Wash';group.position.x=wash.x
  const solid=new Batch(),light=new Batch(),paint=new Batch()
  const box=solid.box.bind(solid),lit=light.box.bind(light)
  const tile=paint.tile.bind(paint)
  // Rear commercial court joins the existing CBD block. Local X=0 is the
  // active bay centre, the lowered kerb leaves the full entrance unobstructed.
  for(const [a,b] of [[-69.75,-4.1],[4.1,8.75]]){
    box((a+b)/2,.024,-47,b-a,.214,77.5,0xadaeab)
    box((a+b)/2,.063,-8.34,b-a,.155,.18,0xcfd0ca)
    for(let x=a+.91;x<b;x+=1.65)box(x,.083,-8.34,.012,.12,.19,steel)
  }
  box(0,.024,-57.25,8.2,.214,57,0xadaeab)
  box(0,-.06,-18.5,8.2,.131,20.5,0x546976)
  tile(0,.009,-21.71,7.98,14.06,0x455c68)
  for(let s of [-1,1]){
    tile(s*1.48,.012,-20.04,.087,16.93,amber)
    tile(s*1.18,.012,-22,.44,8.59,rubber)
    for(let i=0;i<58;i++)tile(s*1.18,.015,-26.16+i*.144,.39,.049,steel)
    for(let i=0;i<9;i++)tile(s*3.73,.015,-26.56+i*1.76,.22,.96,cyan)
    for(let i=0;i<7;i++)tile(s*(.084+.154*i),.016,-11.28+i*.147,.18,.39,white)
  }
  tile(0,.018,-10.1,.31,1.73,white)
  tile(0,.014,-25.84,3.13,.16,amber)
  for(let i=0;i<16;i++)tile(0,.014,-12.71-i*.096,7.28,.051,i%2?rubber:steel)

  // Sheltered drop-off lane, two waiting bays and a tiled back wall.
  box(-10.09,4.85,-21.59,30.23,.31,16.52,navy)
  box(-10.09,5.11,-21.59,30.38,.24,16.61,teal)
  box(-10.09,5.38,-13.37,30.38,1.77,.33,navy)
  lit(-10.09,6.29,-13.19,30.38,.066,.063,cyan)
  lit(-10.09,4.56,-13.19,30.38,.068,.063,cyan)
  box(-10.09,2.36,-29.52,30.22,4.72,.71,wall)
  for(let y of [.26,.54,.82,1.1,1.38,1.66,1.94,2.22,2.5,2.78,3.06,3.34,3.62,3.9,4.18,4.46])
    box(-10.09,y,-29.149,30.21,.022,.042,steel)
  for(let x=-24.5;x<5;x+=.56)box(x,2.4,-29.15,.024,4.52,.04,steel)
  box(-10.09,1.20,-29.09,30.21,1.87,.15,navy)
  box(-10.09,1.47,-28.98,30.21,.19,.09,teal)
  box(-10.09,1.76,-28.98,30.21,.044,.09,white)
  box(0,3.42,-29.053,6.48,1.39,.22,navy)
  box(0,3.42,-28.938,6.33,1.21,.026,teal)
  sign(group,'JOZI TAXI WASH',-15.2,5.41,-13.175,16.78,1.44,0,'#11263c','#9ffff7')
  sign(group,'WASH   •   R'+wash.price,0,5.41,-13.175,8.32,1.44,0,'#016063','#e2fffe')
  for(const x of [-24.59,-14.86,-4.57,4.57]){
    for(let z of [-27.09,-21.66,-13.91]){
      box(x,2.43,z,.36,4.86,.34,steel)
      box(x,.93,z,.64,1.82,.62,navy)
      for(let i=0;i<3;i++)box(x,.38+i*.47,z,.67,.19,.65,amber)
      if(z===-13.91)lit(x,3.24,-13.698,.155,2.59,.15,cyan)
    }
  }
  for(let s of [-1,1]){
    const x=s*4.58
    box(x,1.22,-21.48,.46,2.43,14.8,navy)
    box(x,2.25,-21.48,.49,.27,14.8,teal)
    box(x,1.87,-21.48,.49,.077,14.8,steel)
    for(let i=0;i<5;i++){
      const z=-15.4-i*3
      box(x,3.42,z,.25,2.12,.103,steel)
      lit(s*4.304,2.4,z,.084,.056,2.45,cyan)
      for(let j=0;j<3;j++)box(x,2.91+j*.46,z,.14,.29,2.93,0x365563)
    }
  }
  // Three crossbars and twin pressure hoses on stainless hose reels.
  const hoseMaterial=new T.MeshPhongMaterial({color:0x122b32,specular:0x4d8185,shininess:46})
  for(const z of [-19.64,-21.85,-24.16]){
    box(0,4.37,z,8.77,.34,.42,steel)
    box(0,4.15,z,8.77,.106,.48,navy)
    for(const s of [-1,1]){
      lit(s*2.53,4.096,z,2.49,.074,.36,white)
      box(s*.78,4,z,.18,.41,.19,steel)
      box(s*.78,3.84,z,.24,.086,.24,cyan)
      box(s*4.23,1.42,z,.22,.108,.14,steel)
      box(s*4.09,1.42,z,.095,.166,.19,cyan)
      box(s*4.258,2.07,z,.243,3.95,.233,teal)
      box(s*4.28,1.42,z,.36,.48,.45,navy)
      lit(s*4.204,1.46,z+.232,.17,.054,.025,amber)
      const knots=[[4.17,4.36,-.15],[3.49,3.83,-.16],[4.06,2.79,.08],[4.21,2.03,.36],[4.24,.5,.48],[4.13,.42,.27],[4.19,1.42,.01]]
      const hose=new T.CatmullRomCurve3(knots.map(([a,y,d])=>new T.Vector3(s*a,y,z+d)))
      group.add(new T.Mesh(new T.TubeGeometry(hose,24,.042,6,false),hoseMaterial))
    }
  }
  // Overhead stainless cable trays, lit diffusers and corrugated liner.
  for(let i=0;i<16;i++){
    const a=-3.975+i*.53
    box(a,4.661,-21.43,.057,.089,15.36,steel)
  }
  for(let s of [-1,1]){
    lit(s*3.64,4.62,-21.41,.121,.074,15.61,cyan)
    box(s*3.78,4.59,-21.48,.14,.094,15.4,steel)
    box(s*2.02,4.58,-21.41,.31,.14,15.26,steel)
    for(let i=0;i<8;i++)lit(s*2.02,4.485,-14.87-i*1.85,.158,.074,1.35,white)
    box(s*3.2,.48,-28.84,.71,.96,.43,steel)
    box(s*3.2,.76,-28.57,.58,.28,.175,navy)
    for(let i=0;i<3;i++)lit(s*3.2-.18+i*.18,.78,-28.47,.054,.053,.02,i===0?amber:cyan)
    for(let i=0;i<4;i++)box(s*3.2,.31+i*.076,-28.602,.57,.031,.082,rubber)
    for(let i=0;i<6;i++)box(s*4.296,1.12,-15.12-i*2.5,.14,1.861,.073,steel)
  }
  // Portal and payment terminal set off the traffic lane.
  for(let s of [-1,1]){
    const x=s*4.63
    box(x,.38,-11.97,.76,.68,.74,steel)
    box(x,1.33,-11.97,.58,1.26,.54,teal)
    box(x,1.55,-11.679,.46,.51,.056,navy)
    lit(x,1.63,-11.637,.36,.168,.04,cyan)
    box(x,1.39,-11.62,.29,.038,.066,rubber)
  }
  box(-6.09,2.81,-10.61,.29,5.57,.29,steel)
  box(-6.09,4.49,-10.61,.39,2.15,4.08,navy)
  for(let s of [-1,1])sign(group,'TAXI WASH',-6.09+s*.206,4.49,-10.61,3.99,2.088,s*pi/2,'#08344a','#abfff7','R'+wash.price+'    •    OPEN')

  // Street business next door and waiting lot.
  box(-45.31,2.6,-23.21,37.81,5.06,16.82,0x966f55)
  box(-45.31,5.22,-23.21,38.02,.29,17.25,steel)
  box(-45.31,4.74,-14.51,38.02,1.15,.66,navy)
  for(let i=0;i<6;i++){
    const x=-61.25+i*6.31
    box(x,2.04,-14.65,5.86,3.76,.32,steel)
    box(x,2.08,-14.39,5.48,3.36,.24,i===3?steel:navy)
    for(let j=0;j<6;j++){
      if(i!==3)box(x-2.5+j,2.08,-14.23,.047,3.34,.1,steel)
      else box(x,.71+j*.531,-14.23,5.48,.081,.1,navy)
    }
    box(x,3.39,-13.92,6.29,.165,1.16,i%2?teal:amber)
    lit(x,3.28,-13.91,3.85,.075,.17,white)
  }
  for(let [x,title] of [[-58.1,'CBD SPARES'],[-45.5,'TYRES & FITMENT'],[-32.88,'TAKEAWAYS']])
    sign(group,title,x,4.76,-14.16,11.56,.96,0,'#11283c','#f9d78a')

  solid.add(group,true,new T.MeshPhongMaterial({vertexColors:true,specular:0x384348,shininess:47}))
  paint.add(group,false,new T.MeshPhongMaterial({vertexColors:true,specular:0x728895,shininess:97}))
  light.add(group,false,new T.MeshBasicMaterial({vertexColors:true,color:new T.Color(2,2,2)}))
  const board=timingBoard(group);board(0)
  group.traverse(o=>o.layers.enable(1))
  for(const [kind,x,turn] of [['taxi',-10,.08],['siyaya',-19.63,-.12]]){
    const car=vehicle(kind,white,false,4),shadow=tyreContact(kind)
    car.userData.lod?.(24,cpu)
    car.position.set(x,.135,-18.44);shadow.position.set(x,.16,-18.44)
    car.rotation.y=shadow.rotation.y=pi+turn
    group.add(car,shadow)
  }
  // Streaks of reflected light and broken soap rings on the drainage deck.
  const reflection=canvas(384,768,(c,w,h)=>{
    const random=rng(442)
    for(let s of [-1,1]){
      for(let j=0;j<2300;j++){
        const x=192+s*(122+26*(random()+random()-1)),z=random()*h
        c.fillStyle=j%4===0?'rgba(206,255,252,.27)':'rgba(39,179,218,.21)'
        c.fillRect(x,z,1+15*random(),.32+random()*1.14)
      }
      for(let j=0;j<125;j++){
        const x=192+s*(39+random()*96),z=172+random()*389
        const len=j<15?78:17
        for(let i=0;i<len;i++){
          const a=random()*2*pi,r=(.45+random()*.55)*len*.51
          c.beginPath();c.arc(x+Math.cos(a)*r,z+Math.sin(a)*r,1+random()*4,0,2*pi)
          c.fillStyle='rgba(235,255,255,.29)';c.fill()
        }
      }
    }
  })
  const runoff=new T.Mesh(new T.PlaneGeometry(8.15,15.75),new T.MeshBasicMaterial({map:reflection,transparent:true,depthWrite:false,opacity:.32}))
  runoff.rotation.x=-pi/2;runoff.position.set(0,.026,-20.81);group.add(runoff)
  const jets=sprayRig(group,cpu)
  let active=false
  group.userData.animateWash=game=>{
    const left=game.washing||0
    if(!active&&left<=0)return
    active=left>0
    board(left)
    const {t,foam,spray}=washPhase(left)
    runoff.material.opacity=.32+foam*.68
    jets(t,foam,spray)
  }
  group.updateMatrixWorld(true)
  group.traverse(m=>{m.matrixAutoUpdate=false;m.matrixWorldAutoUpdate=false})
  return group
}
