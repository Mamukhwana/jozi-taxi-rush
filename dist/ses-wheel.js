// Ses’fikile only. The common castings retain their axle and rotation.
// A thin continuous skin follows the crown, shoulder and outer bead.
// Its centre boss shares the same draw, including the pressed oval mark.
import * as T from './three.module.js'
import {compact} from './device.js'

const TAU=2*Math.PI
const finish={
  // bead, cap depth, stamp row, rim tint
  steel:[182,108,0,[1.18,1.13,1.06]],
  mesh:[227,89,1,[1.035,1.035,1.025]],
  sport:[229,91,2,[.94,.92,.96]],
  dish:[233,60,3,[1.14,1.075,.995]]
}
const castings=new Map(),skins=new WeakMap()
let rubber,lowProfile
export const hasSesTyre=wheel=>skins.has(wheel)

// One 1024 x 512 sheet for all four options. The pattern repeats sixty-four
// times around the rolling surface, with alternate left/right block offsets.
function pattern(){
  const paper=document.createElement('canvas')
  paper.width=1024;paper.height=512
  const c=paper.getContext('2d')
  c.fillStyle='#141417';c.fillRect(0,0,1024,512)
  for(let j=0;j<5;j++){
    const y=4+j*40
    for(let i=-1;i<=64;i++){
      const x=i*16+(j%2)*8,d=j<2?6:-6
      c.beginPath();c.moveTo(x,y);c.lineTo(x+14,y)
      c.lineTo(x+14+d,y+15);c.lineTo(x+14+d,y+35)
      c.lineTo(x+d,y+35);c.lineTo(x+d,y+15);c.closePath()
      c.fillStyle=(i+j)%3?'#363638':'#2e2e31';c.fill()
      c.strokeStyle='#58585b';c.stroke()
      c.beginPath();c.moveTo(x+d+7,y+35);c.lineTo(x+d+7,y+23)
      c.lineTo(x+d+4,y+19);c.strokeStyle='#161618';c.stroke()
    }
  }
  // Embossed lettering follows the wheel around the sidewall. Its bright
  // and shadow edges are narrow enough to blend at driving distance.
  const labels=['DUNLOP','NEXEN','YOKOHAMA','FALKEN']
  for(let i=0;i<4;i++){
    const y=208+60*i
    const wash=c.createLinearGradient(0,y,0,y+60)
    for(const [a,b] of [[0,'#47474b'],[.18,'#454549'],[.53,'#2d2d30'],[.87,'#1f1f21'],[1,'#151519']])wash.addColorStop(a,b)
    c.fillStyle=wash;c.fillRect(0,y,1024,60)
    for(let k=0;k<1024;k+=4){
      c.fillStyle='#1c1c20';c.fillRect(k,y,1,9)
      c.fillStyle='#49494d';c.fillRect(k+1,y,1,7)
    }
    for(const k of [10,12,45,49,55]){
      c.fillStyle='#424246';c.fillRect(0,y+k,1024,1)
      c.fillStyle='#121217';c.fillRect(0,y+k+1,1024,1)
    }
    function raised(text,x,font){
      c.font=font;c.textAlign='center';c.textBaseline='middle'
      for(const [d,col] of [[-1,'#5a5a60'],[1,'#111116'],[0,'#232328']]){
        c.fillStyle=col;c.fillText(text,x,y+29+d,162)
      }
    }
    raised(labels[i],512,'italic 900 29px sans-serif')
    raised(labels[i],96,'italic 900 24px sans-serif')
    raised('RADIAL   TUBELESS',738,'bold 16px sans-serif')
    raised(i===0?'195 R15 C':'RADIAL',279,'bold 19px sans-serif')
  }
  // The four embossed hub marks have different finishes. A dark boss
  // extends beyond the pressed steel dish on the stock wheel.
  for(let k=0;k<4;k++){
    const x=64+k*96
    const disc=(r,col)=>{
      c.fillStyle=col;c.beginPath();c.arc(x,480,r,0,TAU);c.fill()
    }
    if(k===1){
      // Nickel bezel, satin silver face and a small gilt monogram.
      const sheen=c.createLinearGradient(x-21,459,x+21,501)
      for(const [n,col] of [[0,'#6e6861'],[.32,'#e5e4e1'],[.62,'#b2ae9f'],[1,'#f9f3e9']])sheen.addColorStop(n,col)
      disc(31,'#454647');disc(28,'#b2b4b8');disc(25,'#464546')
      disc(24,sheen);disc(21,'#4e4a46');disc(19,'#bcad91');disc(16,'#847a67');disc(13,'#ada288')
      c.strokeStyle='#5b5141';c.lineWidth=2
      for(const [w,h,y] of [[10,8,0],[3,8,0],[8,3,-3]]){
        c.beginPath();c.ellipse(x,480+y,w,h,0,0,TAU);c.stroke()
      }
      continue
    }
    disc(31,'#242529');disc(26,k?'#b6b5ab':'#444449')
    disc(24,'#17181c')
    const mark=(dy,col)=>{
      c.strokeStyle=col;c.lineWidth=2.1
      for(const [w,h,y] of [[19,13,0],[5,12,0],[15,5,-5]]){
        c.beginPath();c.ellipse(x,480+y+dy,w,h,0,0,TAU);c.stroke()
      }
    }
    mark(1.8,'#09090b')
    mark(0,k?'#d6d6ce':'#58585d')
  }
  const map=new T.CanvasTexture(paper)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=compact?2:4
  return map
}

// Use height above the wheel centre so contact shading stays stationary
// as the tyres roll and the steering turns, including on sloped streets.
function occlusion(mat,style){
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying float axleLight;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      float axleY = (mat3(modelMatrix)*position).y;
      axleLight = (0.38+0.62*smoothstep(-0.348,-0.22,axleY))*
                  (1.0-0.31*smoothstep(0.225,0.35,axleY));
    `)
    // The dish's spokes are bronze. Its polished outer step remains silver.
    if(style==='dish')shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      float bronze = 1.0-smoothstep(0.192,0.205,length(position.yz));
      vColor.rgb *= mix(vec3(1.),vec3(1.23,1.12,0.78),bronze);
    `)
    // Tight glints run in opposite directions over the alternating
    // facets when the camera moves. They fade with the incident light.
    const polish=style==='mesh'?`
        float streak=abs(rimRay.x*.67+rimRay.y*.46+rimRay.z*.54);
        float highlight=1.-smoothstep(.018,.09,abs(streak-.52));
        outgoingLight*=mix(1.,.89+.31*streak+.53*highlight,metal);
    `:''
    shader.fragmentShader='varying float axleLight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      #ifdef USE_COLOR
        // Only the alloy and stamped metal have vertex colours. Keep the
        // sky reflection level as the hoop spins and the camera orbits.
        vec3 rimRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float sky=smoothstep(-0.10,0.28,rimRay.y);
        float glint=1.0-smoothstep(0.015,0.14,abs(rimRay.y-0.17));
        float metal=smoothstep(0.03,0.33,diffuseColor.r);
        vec3 gleam=mix(vec3(0.87,0.83,0.78),vec3(1.12,1.15,1.21),sky);
        outgoingLight*=mix(vec3(1.0),gleam+vec3(0.42*glint),metal);
        ${polish}
      #endif
      outgoingLight*=axleLight;
      #include <opaque_fragment>
    `)
  }
  mat.customProgramCacheKey=()=>style==='mesh'?'ses-polished-v1':style==='dish'?'ses-bronze-v1':'ses-axle-v1'
  return mat
}

export function prepareSesRubber(){
  if(rubber)return
  const map=pattern()
  rubber=occlusion(new T.MeshPhongMaterial({map,specular:0x323236,shininess:29}))
  if(!compact){rubber.bumpMap=map;rubber.bumpScale=.0016}
  rubber.name='Ses’fikile vulcanised rubber'
  lowProfile=occlusion(rubber.clone())
  lowProfile.color.setRGB(1.48,1.48,1.41)
  lowProfile.specular.setHex(0x525353)
  lowProfile.shininess=19
}

function shoulder(style,radius){
  const [lip,cap,row]=finish[style]
  const size=radius/280,count=compact?24:48
  const positions=[],uv=[],index=[]
  // Keep the narrower steel casing and use a slightly broader, flatter
  // shoulder for the low-profile fitments. Coordinates match rims.js.
  const side=209+row*60,spread=style==='steel'?0:style==='mesh'?2:5
  const path=[[-70,261,2],[-60,277,18],[-52,280.45,31],[53,280.45,174],
    [62+spread,277,191],[75+spread,264,203]]
  function ring(x,r,y,hub=false,join=true){
    const start=positions.length/3
    for(let i=0;i<=count;i++){
      const angle=(i/count-.5)*TAU,s=Math.sin(angle),c=Math.cos(angle)
      positions.push(size*x,size*r*c,-size*r*s)
      if(hub)uv.push((64+row*96+y*s)/1024,1-(480-y*c)/512)
      else uv.push(i/count,1-y/512)
      if(i&&start&&join){
        const d=start+i,a=d-count-2,b=d-1
        index.push(a,b,d,a,d,a+1)
      }
    }
  }
  for(const station of path)ring(...station)
  // Duplicate vertices at the texture seam instead of stretching the
  // printed bands from the other three options across the tyre shoulder.
  ring(75+spread,264,side,false,false)
  ring(82+spread,253,side+10)
  ring(86+spread,lip+(253-lip)*.52,side+33)
  ring(83+spread,lip+7,side+53)
  ring(79+spread,lip+2,side+58)
  const stock=style==='steel'
  ring(cap-(stock?19:6),stock?49:34,30,true,false)
  ring(cap,stock?42:31,27,true)
  ring(cap+2,stock?34:27,24,true)
  const centre=positions.length/3
  positions.push((cap+2)*size,0,0)
  uv.push((64+row*96)/1024,1-480/512)
  for(let i=centre-count-1;i<centre-1;i++)index.push(i,centre,i+1)
  const geometry=new T.BufferGeometry()
  geometry.setIndex(index)
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.computeVertexNormals()
  geometry.computeBoundingBox();geometry.computeBoundingSphere()
  return geometry
}

// Only real Ses’fikile axles are equipped. Each of the four corners shares
// the same mesh and paint, and changes immediately when the rim changes.
export function dressSesWheel(wheel,base,install=false){
  let skin=skins.get(wheel)
  if(!rubber||(!skin&&!install))return
  const style=wheel.geometry.name
  const key=style+'-'+wheel.position.y
  if(!castings.has(key)){
    const paint=occlusion(base.clone(),style)
    paint.color.setRGB(...finish[style][3])
    castings.set(key,{paint,geometry:shoulder(style,wheel.position.y)})
  }
  const {geometry,paint}=castings.get(key)
  wheel.material=paint
  if(!skin){
    skin=new T.Mesh(geometry,rubber)
    skin.name='Ses’fikile shoulder and hub'
    // Both sidewall labels read left to right despite mirrored axle scales.
    skin.scale.z=Math.sign(wheel.position.x)
    skin.receiveShadow=true
    skins.set(wheel,skin)
    wheel.add(skin)
  }else skin.geometry=geometry
  skin.material=style==='mesh'?lowProfile:rubber
}
