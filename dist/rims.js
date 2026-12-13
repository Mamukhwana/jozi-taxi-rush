import {castLace} from './precision.js'
// A single draw per casting. The front artwork is the approved four-wheel
// studio plate. UVs follow each turned lip, solid spoke and sidewall so the
// stamped details rotate with the hub and are foreshortened at steering lock.
import {prepareSesRubber,dressSesWheel} from './ses-wheel.js'
import {compact} from './device.js'
import * as T from './three.module.js'
const hubU=625,hubV=615,hubRadius=115
const TAU=2*Math.PI,deg=TAU/360,atlasSize=1254
const centres={
  steel:[313,303,1.042],mesh:[938,300,1.035],
  sport:[311,930,1.052],dish:[936,930,1.061]
}
export const wheelFinish=new T.MeshPhongMaterial({
  vertexColors:true,specular:0x757882,shininess:86
})
wheelFinish.name='Turned alloy and radial rubber'
let loading
export function preloadWheels(){
  if(typeof Image==='undefined')return
  return loading??=(async()=>{
    const img=new Image()
    const url=new URL('./rim-studio.webp',import.meta.url)
    const page=document.createElement('canvas')
    page.width=page.height=atlasSize
    const c=page.getContext('2d')
    try{
      img.src=url.protocol==='file:'?decodeURIComponent(url.pathname):url.href
      if(img.decode)await img.decode()
      else if(!img.complete)await new Promise((ok,no)=>{img.onload=ok;img.onerror=no})
      c.drawImage(img,0,0,atlasSize,atlasSize)
    }catch{
      // Keep the rubber dark and each alloy distinguishable when a slow
      // connection drops the atlas. The geometry itself is always local.
      c.fillStyle='#202024';c.fillRect(0,0,atlasSize,atlasSize)
      for(const [style,[x,y,ratio]] of Object.entries(centres)){
        const disc=(r,col)=>{
          c.fillStyle=col;c.beginPath();c.ellipse(x,y,r,r*ratio,0,0,TAU);c.fill()
        }
        disc(style==='steel'?182:230,style==='sport'?'#272932':'#c8cbd0')
        if(style==='dish')disc(160,'#ab7845')
        if(style==='steel')disc(50,'#18191c')
      }
    }
    // Reserve a white texel block outside the tyres for vertex-colour
    // details such as brake discs, tread channels and moulded wheel covers.
    c.fillStyle='#fff';c.fillRect(0,0,32,32)
    // The four sidewalls leave a circular gap at the centre of the sheet.
    // Keep a satin radial falloff there for the three moulded factory faces.
    const satin=c.createRadialGradient(hubU,hubV,0,hubU,hubV,hubRadius)
    for(const [r,grey] of [[0,247],[.15,213],[.2,247],[.26,177],[.3,234],
      [.39,198],[.58,251],[.75,225],[.86,183],[.925,241],[.97,205],[1,155]]){
      satin.addColorStop(r,'rgb('+grey+','+grey+','+grey+')')
    }
    c.fillStyle=satin
    c.beginPath();c.ellipse(hubU,hubV,hubRadius,hubRadius,0,0,TAU);c.fill()
    const map=new T.CanvasTexture(page)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=compact?4:8
    wheelFinish.map=wheelFinish.specularMap=map
    wheelFinish.needsUpdate=true
    prepareSesRubber()
  })()
}

const assemblies=new Map()
const white=0xffffff,dark=0x111318,edge=0xe3e6ed
const steelBus=new Set(['taxi','commuter','quantumgl','inyathi','siyaya'])
export function fitFactoryWheels(root,kind){
  const style=steelBus.has(kind)?'steel':kind==='quantumvx'?'machined':
    kind==='hiacegl'?'toyota':kind==='impendulo'?'nissan':null
  if(!style)return
  for(const wheel of root.children){
    if(!/^(tyre|(front|rear)-(left|right))$/.test(wheel.name))continue
    wheel.geometry=tooling(style,wheel.position.y)
    wheel.material=wheelFinish
    wheel.scale.x=Math.sign(wheel.position.x)
    if(kind==='taxi'&&root.userData.drive)dressSesWheel(wheel,wheelFinish,true)
  }
}

// Profile coordinates use the studio plate's 280-unit radial scale.
// The outside diameter always follows the game's original rolling radius.
export function tooling(style,radius,sesChrome=false){
  const key=(sesChrome?'ses-':'')+style+'-'+radius
  if(assemblies.has(key))return assemblies.get(key)
  const positions=[],normals=[],tones=[],uv=[],ix=[],ink=new T.Color()
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),out=new T.Vector3()
  const alloy=style==='machined',cover=style==='toyota'||style==='nissan'
  const mesh=style==='mesh',sport=style==='sport',dish=style==='dish'
  const [cx,cy,sy]=centres[style]||centres[alloy?'sport':'steel']
  const axis=[1,0,0],unit=radius/280
  const p=(x,r,t)=>[x,r*Math.cos(t),-r*Math.sin(t)]
  const stamped=style==='steel'
  const lip=mesh?227:dish?233:sport?229:alloy?235:cover?186:182
  const hubScale=(hubRadius-6)/lip
  let satin=false
  function face(A,B,C,D,colour=null,up=axis){
    const n=positions.length/3
    a.fromArray(A);b.fromArray(C).sub(a);c.fromArray(D).sub(out.fromArray(B));b.cross(c).normalize()
    if(b.dot(out.fromArray(up))<0){b.negate();ix.push(n,n+2,n+1,n,n+3,n+2)}
    else ix.push(n,n+1,n+2,n,n+2,n+3)
    ink.setHex(colour??white)
    for(const [x,y,z] of [A,B,C,D]){
      positions.push(x*unit,y*unit,z*unit)
      normals.push(b.x,b.y,b.z)
      // Preserve the original studio highlights on the lip and tyre.
      const shade=colour===null&&stamped&&y*y+z*z<181*181?(x>86?.74:.52):1
      tones.push(ink.r*shade,ink.g*shade,ink.b*shade)
      if(colour===null)uv.push((cx-z)/atlasSize,1-(cy-y*sy)/atlasSize)
      else if(satin)uv.push((hubU-z*hubScale)/atlasSize,1-(hubV-y*hubScale)/atlasSize)
      else uv.push(16/atlasSize,1-16/atlasSize)
    }
  }
  function turn(x,r,X,R,colour=null,count=48){
    // Keep the outside circumference smooth. The hub and inner rings
    // occupy only a few pixels in the normal driving view.
    if(compact)count=Math.max(r,R)>=155?24:16
    for(let i=0;i<count;i++){
      const t=i*TAU/count,u=(i+1)*TAU/count
      face(p(x,r,t),p(x,r,u),p(X,R,u),p(X,R,t),colour,p(r-R,X-x,(t+u)/2))
    }
  }
  function profile(stations,count=48){
    for(let i=1;i<stations.length;i++){
      const [x,r]=stations[i-1],[X,R,col]=stations[i]
      turn(x,r,X,R,col,count)
    }
  }
  function bolt(x,r,t,width,h,colour=null,count=6){
    // The small rivets remain in the atlas. Model the hex nuts in relief.
    if(compact&&width<7)return
    const q=(depth,d,s)=>[x+depth,r*Math.cos(t)+d*Math.cos(s),-r*Math.sin(t)-d*Math.sin(s)]
    for(let i=0;i<count;i++){
      const u=i*TAU/count,v=(i+1)*TAU/count
      face(q(0,width,u),q(0,width,v),q(h,width*.71,v),q(h,width*.71,u),colour===null?null:0x60636a)
      face(q(h,width*.71,u),q(h,width*.71,v),q(h,0,v),q(h,0,u),colour)
    }
  }
  // Each spoke is lofted between radial stations. Its bevel and back
  // wall have their own normals and stay visible through the openings.
  function spoke(t,stations,col=null,trim=null,depth=13){
    const point=([x,r,o,w],s,d=0)=>p(x-d,r,t+o*deg+s*w/r)
    for(let i=1;i<stations.length;i++){
      const u=stations[i-1],v=stations[i]
      if(sesChrome&&!compact){
        // The narrow ridge catches a shifting highlight along each wire.
        face(point(u,-.82),point(v,-.82),point(v,0,-1.25),point(u,0,-1.25),0xbabbba)
        face(point(u,0,-1.25),point(v,0,-1.25),point(v,.82),point(u,.82),0x919593)
      }else face(point(u,-.82),point(v,-.82),point(v,.82),point(u,.82),col)
      for(const s of [-1,1]){
        const normal=p(0,s,t+Math.PI*.5+(u[2]+v[2])*.5*deg)
        if(compact){
          face(point(u,s*.82),point(u,s,depth),point(v,s,depth),point(v,s*.82),trim??0x38393e,normal)
          continue
        }
        face(point(u,s*.82),point(u,s,1.8),point(v,s,1.8),point(v,s*.82),trim)
        face(point(u,s,1.8),point(u,s,depth),point(v,s,depth),point(v,s,1.8),0x303136,normal)
      }
    }
  }
  // Loft the painted cover as a crowned pressing. The rolled trailing
  // edge falls into the dark recess, with a bright, narrow leading edge.
  function flute(t,stations,alloySide=0){
    const sections=alloySide?
      [[-1,19],[-.91,6],[-.63,1],[.37,0],[.74,3],[1,10],[1,22]]:
      [[-1,17],[-.95,10],[-.77,3],[-.42,0],[.45,1],[.85,6],[1,14]]
    const finish=alloySide?
      [0x252629,0xc6cbd0,alloySide>0?0x92969d:0x747880,0xe5e8ec,0x42454c,0x23252a]:
      [0x34373e,0x767b83,0xc1c5ce,0xaaaeb7,0x81848b,0x484a50]
    const point=([x,r,o,w],i)=>{
      const [f,d]=sections[i]
      return p(x-d,r,t+o*deg+f*w/r)
    }
    for(let j=1;j<stations.length;j++){
      const u=stations[j-1],v=stations[j]
      for(let i=0;i<finish.length;i++){
        const side=i===finish.length-1&&alloySide?p(0,1,t+Math.PI*.5+(u[2]+v[2])*.5*deg):axis
        face(point(u,i),point(v,i),point(v,i+1),point(u,i+1),finish[i],side)
      }
    }
  }
  if(sesChrome){
    // There is already a separate, patterned tyre skin on this axle. Only
    // the inner shoulder and the closed radial core are needed underneath.
    profile([[-74,0],[-74,248,0x19191a],[-60,270,0x28272a],[-50,280,0x242427],
      [50,280,0x212023],[75,261,0x27272a],[79,227,0x121214]])
  }else{
    // Rounded commercial shoulder, four tread ribs with recessed drainage
    // channels and a rolled bead. Clamp the UV just inside the photographed
    // shoulder so the neutral studio floor is never sampled on the tread.
    profile([[-74,0],[-74,248,0x1b1b1f],[-64,271,0x252527],[-53,280,0x191a1c]])
    if(compact){
      for(let x=-53;x<55;x+=36){
        turn(x,280,x+31,280,0x242427)
        turn(x+31,280,x+36,280,0x111217)
      }
    }else for(let x=-53;x<=28;x+=27){
      turn(x,280,x+22,280,0x242427)
      turn(x+22,280,x+24,276,0x101114)
      turn(x+24,276,x+27,280,0x141518)
    }
    // Stagger the outer block sipes against the water channels.
    if(!compact)for(let i=0;i<72;i++)for(const dir of [-1,1]){
      const t=TAU*(i+(dir===1?.5:0))/72
      const v=(x,k)=>p(dir*x,280,t+k*dir)
      face(v(34,0),v(35,.013),v(50,.041),v(50,.031),0x111214,p(0,1,t))
    }
    profile([[55,280],[64,275,0x202125],[74,262],[80,250],[81,lip+7],[77,lip]])
  }
  // A deep gunmetal barrel and slightly visible rotor sit behind all
  // the spoke patterns. The centre cap and the nuts are separate reliefs.
  profile([[0,lip-6],[0,0,0x111215]],32)
  turn(76,lip-6,0,lip-6,0x252528)
  if(!compact){
    turn(15,141,15,64,0x212125,36)
    turn(16,140,16,137,0x303136,36)
  }
  if(sesChrome){
    // Silver split rim. There is a 44-unit step from the rolled outside
    // lip to the fastener ring. Profile coordinates follow the 280-unit
    // radius of the loaded tyre, so the wheel never moves on its axle.
    profile([[78,228],[88,226],[95,222],[96,218],[92,215],[88,213],
      [83,207],[62,199],[52,192,0x858589],[55,187,0xc6c6c5],
      [56,174,0xbcbec1],[54,169,0xe0ded8],[47,166,0x5c5b59],[28,166,0x39383a]])
    // Eighteen pairs cross at the hub and twice more as they flare
    // outwards. Silver faces and dark bevels reflect independently,
    // leaving real openings onto the rotor when viewed at an angle.
    const swept=castLace(compact,face)
    for(let i=0;i<18;i++){
      const t=(20*i-5)*deg
      if(!swept)for(const s of [-1,1]){
        spoke(t,[
          [75,53,s*3,4.6],
          ...(compact?[]:[[72,68,s*14,5.1]]),
          [69+s*1.4,81,s*20,4.7],
          ...(compact?[]:[[66,97,s*25.7,4.1]]),
          [63-s*1.4,115,s*30,3.7],[58+s*1.5,145,s*38.2,3.5],
          [55,170,s*43.2,4.9]
        ],0xb4b5b7,0x737675,7)
      }
      // Recessed heads repeat at half the pitch of the spoke pairs.
      for(const a of [t,t+10*deg]){
        if(compact){
          const h=1.77*deg
          face(p(57,175,a-h),p(57,175,a+h),p(57,187,a+h),p(57,187,a-h),0x484843)
        }else{
          bolt(56,181,a,8.2,2,0x302f2b,5)
          bolt(58,181,a,4,3,0x858683,4)
        }
      }
    }
    // Tight concentric rims around the stamped centre medal. The axle
    // cover rises toward the viewer, just shy of the outer lip.
    profile([[68,65],[75,61,0x888987],
      ...(compact?[]:[[77,56,0xc7c6c2],[78,51,0x969698]]),
      [77,48,0xcacacc],[80,45,0x726e67],
      [83,41,0xd5d1c9],[82,38,0x716b5e],[86,35,0xe5e3dd],[87,0,0xbfbdb7]],32)
    for(let i=0;i<6;i++){
      const a=i*TAU/6
      bolt(76,55,a,11.8,3.3,0x44403c)
      bolt(79.5,55,a,8.3,5.3,0xb9b9b5)
    }
  }else if(mesh){
    profile([[77,227],[90,224],[94,220],[91,214],[80,204],[70,198],[65,189],[68,178],[61,171],[42,169,0x565861]])
    // Twenty crossings and forty split ends, laced at alternating depths.
    for(let i=0;i<20;i++){
      const t=i*TAU/20
      for(const s of [-1,1])spoke(t,[
        [82,60,0,5],[79+s*1.6,84,-s*18,5.6],[72+s*1.4,101,-s*27,5.1],
        [64+s*1.4,130,-s*36,4.7],[62,172,-s*43.5,4.4]
      ],null,0x72747b,8)
      for(let k=0;k<2;k++)bolt(67,182,t+k*TAU/40,5.2,3)
    }
    profile([[81,71],[87,45],[90,36],[92,31],[92,0]],32)
    for(let i=0;i<6;i++)bolt(84,57,i*TAU/6,12,9)
  }else if(dish){
    // Six broad bronze blades inset behind a stepped, polished outer lip.
    profile([[77,233],[91,230],[94,224],[89,219],[83,213],[61,200],[43,188],[39,175],[42,163],[37,158],[21,158,0x49443c]])
    for(let i=0;i<6;i++){
      const t=i*TAU/6
      spoke(t,[[53,71,30,34],[59,88,30,26],[56,128,30,21],[41,151,30,22],[40,163,30,27]],null,0x72543b,18)
      bolt(51,51,t,11,9)
      for(let j=0;j<6;j++)bolt(40,172,t+j*TAU/36,4.3,3)
    }
    profile([[53,77],[56,71],[48,61],[48,37],[57,32],[57,0]],36)
  }else if(sport){
    profile([[77,229],[90,227],[93,223],[89,220],[76,214],[46,206,0x17181a],[39,188,0x191b20],[20,184,0x131419]])
    // Five paired machined spokes with a continuous scarlet rim line.
    turn(92,227,94,224,0xba171e,64)
    for(let i=0;i<5;i++){
      const t=i*TAU/5
      for(const s of [-1,1])spoke(t,[[88,51,s*32,14],[93,86,s*23,13],[98,138,s*20,12],[84,219,s*18,14]],null,0x464850,19)
      bolt(84,53,t,11,9)
    }
    profile([[89,68],[83,54],[85,37],[88,33],[89,0]],32)
  }else if(cover||alloy){
    const toyota=style==='toyota'
    const slots=alloy?5:6
    satin=true
    const seat=lip-18
    profile([[77,lip],[82,lip-3,0x37383d],[87,lip-6,0x84878d],[89,lip-10,0xb4b7bb],
      [86,seat,0x868a90],[73,seat-6,0x555b64],[62,seat-9,0x303239],
      [59,seat-15,cover?0x94989e:0x252629],[47,seat-23,cover?0x60626a:0x212327],[33,lip-6,0x232427]])
    for(let i=0;i<slots;i++){
      const t=i*TAU/slots
      if(alloy){
        // Two diamond-cut rails over a graphite web.
        for(const s of [-1,1])flute(t,[[99,50,s*6,17],[103,108,s*9,19],[97,163,s*12,24],[91,207,s*14,33],[87,224,s*13,48]],s)
      }else if(toyota){
        flute(t,[[100,55,0,30],[102,82,0,39],[98,125,1,42],[94,151,2,57],[88,174,2,75]])
      }else{
        flute(t,[[101,54,0,30],[103,84,2,35],[99,114,7,39],[95,149,11,51],[88,174,12,71]])
      }
    }
    const cap=alloy?0x1e2124:toyota?0x8b8d91:0x86898d
    profile([[78,76],[90,72,0x50545a],[98,65,0x83878d],[99,53,0x6a6e76],
      [102,45,0x999da4],[100,41,0x45454b],[103,38,0xa8aab0],[104,33,cap],[105,0,cap]],32)
    satin=false
    // Shallow moulded bosses on the Toyota cover, exposed hex nuts on
    // the Nissan and the diamond-cut alloy.
    for(let i=0;i<slots;i++){
      const t=(i+(alloy?0:.5))*TAU/slots
      if(toyota)bolt(97,56,t,9,5,0x929399)
      else{
        const r=alloy?58:72
        bolt(92,r,t,17,9,0x202127,compact?6:10)
        bolt(101,r,t,10,6,0x969ba0)
      }
    }
    // Embossed oval or circular centre badge on the factory covers.
    const oval=(w,h,y)=>{
      const point=(t,k)=>[106+k,k*h*Math.cos(t)+y,-k*w*Math.sin(t)]
      for(let i=0;i<20;i++){
        const t=i*TAU/20,u=(i+1)*TAU/20
        face(point(t,1),point(u,1),point(u,.80),point(t,.80),alloy?edge:0x404347)
      }
    }
    if(style==='nissan'){
      oval(22,22,0)
      face([108,-5,-26],[108,5,-26],[108,5,26],[108,-5,26],0xbcbfc5)
    }else{oval(25,17,0);oval(7,16,0);oval(19,7,6)}
  }else{
    // Pressed steel with a black cap and separate ventilation openings.
    profile([[77,182],[88,178],[90,174],[82,163],[66,150],[62,138]])
    // The twelve vents leave a wider gap at the valve stem.
    const vents=[15.5,43.5,72,102,131,161.5,199,229.5,258.5,288.5,317.5,345.5,375.5]
    for(let i=0;i<vents.length-1;i++){
      const t=(vents[i]+vents[i+1])*.5*deg,span=(vents[i+1]-vents[i])*.5*deg
      const w=(r,space)=>(span-space*deg)*r
      spoke(t,[[72,112,0,w(112,-.35)],[70,118,0,w(118,2.7)],[66,125,0,w(125,5.2)],
        [63,131,0,w(131,3.8)],[62,139,0,w(139,-.35)]],null,null,6)
    }
    profile([[72,113],[85,106],[91,98],[85,86],[78,76],[78,55],[91,51],[103,43],[105,31],[106,0]],36)
    for(let i=0;i<6;i++)bolt(80,62,i*TAU/6,13,13)
  }
  if(!sesChrome)bolt(cover||alloy?89:81,lip-29,Math.PI,4,15,dark)
  const geo=new T.BufferGeometry()
  for(const [name,data,size] of [['position',positions,3],['normal',normals,3],['color',tones,3],['uv',uv,2]]){
    geo.setAttribute(name,new T.Float32BufferAttribute(data,size))
  }
  geo.setIndex(ix);geo.computeBoundingSphere();geo.computeBoundingBox()
  geo.name=style
  assemblies.set(key,geo)
  return geo
}
