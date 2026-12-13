import * as T from './three.module.js'
import {capDepth} from './cap-depth.js'
import {conceptImage} from './ses-source.js'

const assemblies=new WeakMap()
const matte=new T.MeshPhongMaterial({name:'Satin mirror housings',vertexColors:true,specular:0x48484c,shininess:33})
matte.color.setScalar(1.47)
matte.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 n=normalize(normal);
    float band=pow(1.-abs(dot(normalize(vViewPosition),n)),3.);
    outgoingLight+=vec3(.018,.020,.024)*max(0.,n.y)+vec3(.025,.027,.029)*band;
    #include <opaque_fragment>
  `)
}
// The additional sliding rail and cantrail follow the pressed sheet.
// Drop the simpler strips that belong only to the rank model.
function standardTrim(root){
  const g=root.getObjectByName('trim').geometry.clone()
  const a=g.attributes.position,ix=g.index.array,keep=[]
  for(let i=0;i<ix.length;i+=3){
    const q=ix[i],x=a.getX(q),y=a.getY(q),z=a.getZ(q)
    if(y>2.095&&y<2.14&&Math.abs(x)>.82&&z<2.34)continue
    if(y>1.04&&y<1.09&&x<-.91&&z>.47&&z<2.02)continue
    if(y>1.155&&y<1.935&&Math.abs(x)>.855&&
       (Math.abs(z+1.19)<.006||Math.abs(z-.493)<.006))continue
    keep.push(ix[i],ix[i+1],ix[i+2])
  }
  g.setIndex(keep)
  return g
}

function shape(root){
  const glass=root.getObjectByName('rear').geometry.clone()
  const p=glass.attributes.position,uv=glass.attributes.uv
  // Keep the cowl fixed and ease the opening outwards towards the roof.
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(z>0||y<1.28||y>2.09)continue
    const mix=T.MathUtils.smoothstep(y,1.28,1.92)
    const spread=.036+.054*mix
    uv.setX(i,(3.15+x*(1-spread))/4.2)
  }
  // Tempered glass on the mirrors is inset. Its ABS shell stays matte.
  const mirrors=root.getObjectByName('Wing mirrors and quarter lights').geometry.clone()
  const q=mirrors.attributes.position
  for(let i=0;i<q.count;i++){
    const x=q.getX(i),y=q.getY(i),z=q.getZ(i)
    if(z< -1.875&&y>1.20){
      if(Math.abs(x)<1.001&&y<1.375){
        const a=T.MathUtils.clamp((Math.abs(x)-.91)/.09,0,1)
        q.setY(i,1.314+(y-1.28)*.71+a*.015)
        q.setZ(i,-2.088+(z+2.116)*.84)
        continue
      }
      q.setY(i,1.432+(y-1.464)*.947)
      q.setZ(i,z+.057)
    }
  }
  // Keep the backing and fine print from the actual windscreen card.
  // Its own little UV patch follows the glass instead of the camera.
  const source=root.getObjectByName('Taxi stickers')
  const marks=source.geometry.clone(),m=marks.attributes.position
  const stamp=source.material.clone(),canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=512
  const ctx=canvas.getContext('2d')
  ctx.drawImage(source.material.map.image,0,0)
  ctx.clearRect(394,323,330,173)
  ctx.fillStyle='#bbcdd3';ctx.fillRect(400,330,308,150)
  ctx.fillStyle='#17303e';ctx.textAlign='center'
  ctx.font='italic 900 62px Arial,sans-serif';ctx.fillText('SA TAXI',553,425,275)
  ctx.font='bold 18px Arial,sans-serif';ctx.fillText('JOHANNESBURG',552,455,253)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  stamp.map=map;stamp.name='Transport decals'
  const depth=capDepth({geometry:glass}),indices=[]
  for(let i=0;i<marks.index.count;i+=3){
    const v=marks.index.getX(i)
    if(m.getZ(v)<0&&marks.attributes.uv.getX(v)<.37)continue
    for(let j=0;j<3;j++)indices.push(marks.index.getX(i+j))
  }
  marks.setIndex(indices)
  for(let i=0;i<m.count;i++){
    if(m.getZ(i)>0)continue
    const x=m.getX(i)-.187,y=m.getY(i)-.01,z=depth(-1,x,y)
    if(z!==null)m.setXYZ(i,x,y,z-.004)
  }
  marks.computeVertexNormals()
  return {glass,mirrors,marks,stamp,trim:standardTrim(root)}
}
export function fitSesTrim(root){
  const panel=root.getObjectByName('rear')
  if(!panel?.material.map||!conceptImage()||!root.getObjectByName('Twin headlamp reflectors'))return
  const mirror=root.getObjectByName('Wing mirrors and quarter lights')
  const sign=root.getObjectByName('Taxi stickers')
  if(!mirror||!sign)return
  if(!assemblies.has(panel.geometry))assemblies.set(panel.geometry,shape(root))
  const pack=assemblies.get(panel.geometry)
  root.getObjectByName('trim').geometry=pack.trim
  panel.geometry=pack.glass
  mirror.geometry=pack.mirrors;mirror.material=matte
  mirror.castShadow=false
  sign.geometry=pack.marks;sign.material=pack.stamp
}
