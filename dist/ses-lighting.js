// Keep the direction of the street, its windows and their reflections in
// registration for the two lighting setups in the vehicle inspector.
import * as T from './three.module.js'
import {lampPositions} from './lamp-positions.js'
let evening
export function nightStreet(day){
  if(!day||evening)return evening
  const paper=document.createElement('canvas')
  const w=paper.width=1440,h=paper.height=675
  const c=paper.getContext('2d')
  c.drawImage(day.image,0,0,w,h)
  const image=c.getImageData(0,0,w,h),p=image.data
  for(let y=0,j=0;y<h;y++)for(let x=0;x<w;x++,j+=4){
    const r=p[j],g=p[j+1],b=p[j+2],l=.28*r+.58*g+.14*b
    const k=.115+.10*T.MathUtils.smoothstep(y/h,.474,.524)
    const window=Math.min(1,Math.max(0,(r-b-17)/90))*T.MathUtils.smoothstep(y/h,.235,.305)*(1-T.MathUtils.smoothstep(y/h,.414,.476))
    const lamp=window*(.42+.58*Math.min(1,g/90))
    p[j]=k*l+lamp*r*1.4
    p[j+1]=k*l*1.28+lamp*g*1.22+5
    p[j+2]=k*b*1.76+lamp*b*.73+17
  }
  c.putImageData(image,0,0)
  c.globalCompositeOperation='lighter'
  for(const [x,y,r,s,col] of [[.18,.342,.19,1,'145,74,20'],[.532,.346,.089,1,'162,74,14'],
    [.793,.325,.163,1,'76,73,52'],[.16,.673,.24,.53,'103,58,22'],[.69,.77,.27,.67,'52,70,90']]){
    c.save();c.translate(x*w,y*h);c.scale(1,s)
    const light=c.createRadialGradient(0,0,0,0,0,r*w)
    for(const [t,alpha] of [[0,.53],[.38,.21],[1,0]])light.addColorStop(t,'rgba('+col+','+alpha+')')
    c.fillStyle=light;c.fillRect(-r*w,-r*w,2*r*w,2*r*w);c.restore()
  }
  evening=new T.CanvasTexture(paper)
  evening.colorSpace=T.SRGBColorSpace
  return evening
}

export function studioLights(scene,gl){
  const keys=scene.children.filter(o=>o.isLight)
  const originals=keys.map(o=>[o.intensity,o.color.clone()])
  const blooms=new T.Group()
  scene.add(blooms)
  if(gl){
    const paper=document.createElement('canvas')
    paper.width=paper.height=128
    const ctx=paper.getContext('2d')
    const halo=ctx.createRadialGradient(64,64,0,64,64,64)
    for(const [k,a] of [[0,1],[.148,.97],[.27,.33],[.47,.125],[1,0]])halo.addColorStop(k,'rgba(255,255,255,'+a+')')
    ctx.fillStyle=halo;ctx.fillRect(0,0,128,128)
    const map=new T.CanvasTexture(paper)
    for(let i=0;i<4;i++){
      const lamp=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,color:i<2?0xfff6e1:0xff2614}))
      lamp.scale.set(i<2?1.18:.52,i<2?.745:.59,1)
      lamp.renderOrder=20;blooms.add(lamp)
    }
  }
  return (on,dz,drop,cabin,approval)=>{
    if(gl)for(let j=0;j<keys.length;j++){
      const light=keys[j]
      light.intensity=on?[.51,.94,.98,.22][j]:originals[j][0]
      if(on)light.color.setHex([0x8aa8f8,0xffd9ae,0x85b6ff,0xefe5ee][j])
      else if(approval){
        light.intensity=[1.75,1.96,1.08,.53][j]
        light.color.setHex([0xebf2ff,0xfff7f0,0xe5edff,0xffffff][j])
      }else light.color.copy(originals[j][1])
    }
    blooms.visible=on&&!cabin
    if(!blooms.visible)return
    const p=lampPositions.taxi
    blooms.children.forEach((halo,i)=>{
      const j=i<2?0:3,sign=i%2?1:-1
      halo.position.set(p[j]*sign,p[j+1]-drop,p[j+2]+(j?.04:-.041))
      halo.material.opacity=Math.min(1,Math.max(0,(j?dz:-dz)-.08)*2)
    })
  }
}
