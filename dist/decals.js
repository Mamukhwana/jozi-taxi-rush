// Painted locally, with the modern wordmark layout on sataxi.co.za as the
// visual reference. The route emblems are fictional Jozi Taxi Rush artwork.
// All pieces share one small vinyl sheet and one draw per nearby minibus.
import {capDepth} from './cap-depth.js'
import * as T from './three.module.js'

let vinyl
const geometry=new Map()
function printSheet(){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=512
  const c=canvas.getContext('2d'),white='#f8f8ef',blue='#0a3e67',amber='#f5c844'
  const rect=(x,y,w,h,col,r=0)=>{
    c.fillStyle=col
    c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
  }
  const disc=(x,y,r,col)=>{
    c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
  }
  const lettering=(text,x,y,size,col,max)=>{
    c.textAlign='center';c.fillStyle=col;c.font='bold '+size+'px Arial,sans-serif'
    c.fillText(text,x,y,max)
  }
  // A white die-cut edge, navy back print and stencil breaks keep the
  // lettering distinct even on very dark privacy glass.
  rect(14,20,722,282,white,24)
  rect(22,28,706,266,blue,18)
  const sheen=c.createLinearGradient(0,45,0,241)
  sheen.addColorStop(0,'#b9d9eb');sheen.addColorStop(.29,'#ffffff')
  sheen.addColorStop(.72,'#f9fcff');sheen.addColorStop(1,'#98bed9')
  c.save();c.translate(73,65);c.scale(2.29,2.15);c.fillStyle=sheen
  const fill=pts=>{
    c.beginPath()
    for(const pt of pts)if(pt.length===2)c.lineTo(...pt);else c.quadraticCurveTo(...pt)
    c.closePath();c.fill()
  }
  fill([[13,0],[1,1,1,14],[1,24],[1,37,15,37],[27,37],[31,37,31,42],[31,65],[43,65,43,53],[43,39],[43,25,28,25],[18,25],[13,25,13,19]])
  rect(17,0,24,12,sheen);rect(1,53,26,12,sheen)
  fill([[47,65],[67,-6],[80,-6],[60,65]])
  fill([[82,2],[101,65],[88,65],[84,51],[70,51],[73,40],[81,40],[76,24]])
  rect(107,0,46,12,sheen);rect(124,16,12,58,sheen)
  fill([[150,17],[165,15,172,16],[184,17,184,30],[184,65],[172,65],[172,32],[172,27,165,27],[150,28]])
  fill([[168,36],[156,35,151,39],[146,42,147,52],[147,67,168,65],[168,55],[159,55],[157,45,168,45]])
  fill([[185,7],[200,7],[238,65],[223,65]])
  fill([[211,25],[218,16],[233,16],[219,38]])
  fill([[201,43],[208,54],[201,65],[186,65]])
  rect(241,0,13,12,sheen);rect(241,16,13,56,sheen)
  c.restore()
  lettering('Powered by Mobalyz',375,266,40,white,570)
  // Association roundels use different route colours for each vehicle.
  for(let i=0;i<2;i++){
    const y=128+i*256,ink=i?'#1b553c':'#142f56',rim=i?'#f59e40':amber
    for(const [r,col] of [[120,white],[115,ink],[107,rim],[101,ink],[72,white],[67,rim]])disc(888,y,r,col)
    const arc=(text,lower)=>{
      for(let j=0;j<text.length;j++){
        const t=(j-(text.length-1)/2)*(lower?-.165:.159)+(lower?Math.PI:0)
        c.save();c.translate(888,y);c.rotate(t)
        c.translate(0,-87);if(lower)c.rotate(Math.PI)
        lettering(text[j],0,7,19,white,17);c.restore()
      }
    }
    arc('JOHANNESBURG',false);arc('CBD ROUTE',true)
    disc(802,y,6,rim);disc(974,y,6,rim)
    lettering('JTR',888,y-7,46,ink,106)
    rect(845,y+3,86,4,ink)
    lettering(i?'BREE':'MTN',888,y+34,26,ink,88)
  }
  // Windscreen discs are illustrative, using the game's own fleet codes.
  for(let i=0;i<2;i++){
    const x=108+i*180
    disc(x,405,79,'#17272d');disc(x,405,72,i?'#c3e7d0':'#c4dce6')
    disc(x,405,62,'#7d999e');disc(x,405,56,'#e7efe6')
    lettering(i?'JTR':'GP',x,406,30,'#263d45',94)
    lettering(i?'CBD':'06',x,433,21,'#364b52',75)
  }
  // Small passenger-side windscreen card, printed independently of the
  // rear finance decal and the registration discs.
  rect(401,331,306,148,white,6)
  const flag=(colour,pts)=>{
    c.fillStyle=colour;c.beginPath()
    for(const pt of pts)c.lineTo(...pt)
    c.closePath();c.fill()
  }
  flag('#cd2c2c',[[411,352],[448,378],[493,378],[493,352]])
  flag('#183667',[[411,433],[448,404],[493,404],[493,433]])
  flag('#027654',[[411,352],[446,382],[493,382],[493,401],[446,401],[411,433]])
  flag('#eaaf26',[[411,360],[443,392],[411,425]])
  flag('#19191c',[[411,366],[436,392],[411,418]])
  c.save();c.translate(9,0);c.transform(1,0,-.18,1,59,0)
  lettering('SA TAXI',608,408,64,'#102334',177)
  c.restore()
  lettering('JOHANNESBURG',598,446,17,'#1a3039',162)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  const m=new T.MeshPhongMaterial({map,alphaTest:.43,specular:0x24252a,shininess:39})
  m.name='Printed vinyl'
  return m
}

// Sample the existing rear window and windscreen triangles once per model
// and detail level. This follows the actual double curvature of both shells
// without copying the panel dimensions or baking the marks into the body.
function makeSheet(surface,siyaya,hero){
  const p=[],uv=[],indices=[]
  const depth=capDepth(surface)
  function sticker(x,y,w,h,box,front=false){
    const nx=hero?4:2,ny=hero?2:1,s=front?-1:1
    const start=p.length/3,verts=[]
    const [u,v,du,dv]=box
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const a=i/nx,b=j/ny
      const px=x+s*w*(a-.5),py=y+h*(b-.5),z=depth(s,px,py)
      if(z===null)return
      verts.push([px,py,z+s*(hero?.003:.005),
        (u+du*a)/1024,1-(v+dv*(1-b))/512])
    }
    for(const [x,y,z,u,v] of verts){p.push(x,y,z);uv.push(u,v)}
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const k=start+j*(nx+1)+i
      indices.push(k,k+1,k+nx+2,k,k+nx+2,k+nx+1)
    }
  }
  sticker(siyaya?.411:.468,siyaya?1.369:1.411,.352,.133,[9,15,732,292])
  sticker(siyaya?-.503:-.568,siyaya?1.342:1.43,.164,.164,[764,siyaya?260:4,248,248])
  if(hero&&!siyaya){
    sticker(-.503,1.488,.276,.099,[400,330,308,150],true)
    for(let i=0;i<2;i++)sticker(-.699,1.482+i*.078,.075,.068,[26+180*i,323,164,164],true)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}

export function decals(root,kind,hero){
  if(kind!=='taxi'&&kind!=='siyaya')return
  const siyaya=kind==='siyaya',key=kind+(hero?'-driver':'-fleet')
  const shell=root.getObjectByName(siyaya?'face-glass':'rear')
  if(!shell||root.getObjectByName('Taxi stickers'))return
  if(!geometry.has(key))geometry.set(key,makeSheet(shell,siyaya,hero))
  const geo=geometry.get(key)
  if(!geo.index.count)return
  const marks=new T.Mesh(geo,vinyl??=printSheet())
  marks.name='Taxi stickers';marks.receiveShadow=hero
  root.add(marks)
  if(!hero){
    const lod=root.userData.lod
    root.userData.lod=(d,cpu)=>{
      lod?.(d,cpu)
      marks.visible=d<(cpu?23:51)
    }
  }
}
