import {fitCab} from './cab-detail.js'
import {busPlates,printGP} from './fleet-plates.js'
import {compact,compactFile} from './device.js'
// Cab-over G and H. Passenger doors, wheel pivots and registration UVs
// remain in the local rig. Each atlas has independent left and right sides.
// Rectified headlamp and indicator details are from the approved design art.
import * as T from './three.module.js'
import {tailgate} from './tailgate.js'
import {lampPositions} from './lamp-positions.js'

const skins=new Map(),profiles=new WeakMap(),coats=new Map(),details=new Map()
let loading
export const classicAvailable=id=>skins.has(id)
export function loadClassics(){
  return loading??=Promise.all(['inyathi','siyaya','relief'].map(async id=>{
    if(typeof Image==='undefined')return
    const image=new Image(),url=new URL(id==='relief'?'classic-relief.webp':compactFile('classic-'+id+'.webp'),import.meta.url)
    try{
      const ready=image.decode?null:new Promise((yes,no)=>{image.onload=yes;image.onerror=no})
      image.src=url.protocol==='file:'?decodeURIComponent(url.pathname):url.href
      await (ready||image.decode())
      // Every model in the rank shares the same selected atlas.
      let panel=image
      if(id!=='relief'){
        panel=document.createElement('canvas')
        panel.width=image.width;panel.height=image.height
        const ctx=panel.getContext('2d')
        ctx.imageSmoothingQuality='high'
        ctx.drawImage(image,0,0,panel.width,panel.height)
        ctx.scale(panel.width/5000,panel.height/6000)
        tailgate(ctx,id)
        for(const [x,y,w,h] of [[747,5507,466,134],[2638,5210,524,131]]){
          ctx.save();ctx.translate(x,y);ctx.scale(w/256,h/64)
          printGP(ctx,busPlates[id])
          ctx.restore()
        }
      }
      const map=new T.Texture(panel)
      map.name='classic-'+id
      if(id!=='relief')map.colorSpace=T.SRGBColorSpace
      map.anisotropy=compact?4:8;map.needsUpdate=true
      skins.set(id,map)
    }catch{/* Use the original paint when the optional atlas is unavailable. */}
  }))
}
const ramp=(v,a,b)=>Math.min(1,Math.max(0,(v-a)/(b-a)))
function stamping(mesh,cam,hero){
  const source=mesh.geometry,name=mesh.name
  const key=name+cam+!!hero
  if(!profiles.has(source))profiles.set(source,new Map())
  const cache=profiles.get(source)
  if(cache.has(key))return cache.get(key)
  const g=source.clone(),p=g.attributes.position,n=g.attributes.normal
  // Remove the original stacked headlamp and grille trim. Keep rear
  // optics, hatch hardware, brake lights, wipers and both number plates.
  const keep=[],ix=g.index.array
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2]
    const z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3
    const y=(p.getY(a)+p.getY(b)+p.getY(c))/3
    const x=Math.abs((p.getX(a)+p.getX(b)+p.getX(c))/3)
    if(z<0&&(name==='Polished badges and grille'||name==='Lamp covers'))continue
    if(hero&&name==='trim'&&x>.829&&z< -1.74&&z> -2.035&&y>1.12&&y<1.61)continue
    if(name==='trim'&&z< -2.218&&x<.749&&y>.516&&y<.873)continue
    if(name==='face-paint'&&z< -2.22&&x>.52&&x<.70&&y>.53&&y<.846&&
       Math.abs(p.getX(a)-p.getX(b))<=.168&&[a,b,c].every(i=>[.525,.526,.691,.692].some(k=>Math.abs(Math.abs(p.getX(i))-k)<.001)))continue
    keep.push(a,b,c)
  }
  g.setIndex(keep)
  for(let i=0;i<p.count;i++){
    const X=p.getX(i),s=Math.sign(X),x=Math.abs(X),y=p.getY(i),z=p.getZ(i)
    let dx=0,dy=0,dz=0
    // Different screen rakes. Roll the high CAM cap, keep the 2200 flat.
    const nose=ramp(-z,1.16,1.70)
    if(cam){
      const round=ramp(y,1.875,2.014)
      dx-=.022*round*round*ramp(x,.48,.74)
      dz+=.182*round*round*nose
      dz+=.065*ramp(y,1.25,1.84)*nose
    }else{
      dz-=.058*ramp(y,1.17,1.76)*nose
      dx+=.012*ramp(y,1.23,1.70)*ramp(x,.36,.74)
    }
    if(name==='trim'&&x>.842&&z< -1.74&&z> -2.035&&y>1.12&&y<1.61){
      dx-=(x-.842)*(cam?.074:.19)
      dy+=(y-1.234)*(cam?.23:.115)
    }
    if(name==='trim'&&X<-.853&&z>.34&&z<1.86&&y>.88&&y<.925){
      dy+=cam?.026:.141
      if(cam)dz-=(z-.35)*.58
    }
    if(name==='trim'&&x>.736&&Math.abs(z-1.14)<.03&&y>1.18&&cam)dz+=.044
    if(name==='trim'&&cam&&z< -1.72&&z> -2.217&&x>.783&&y>.321&&y<.387){
      // The CAM has a full-width white valance and a recessed lower step.
      dx-=.094
    }
    if(name==='turn'&&z<0){
      dy+=cam?.077:.111
      dz-=cam?.012:.017
    }
    if(z< -2.18&&y>.50&&y<.88&&name==='face-paint'){
      const h=ramp(y,.51,.61)*ramp(y,.868,.822)
      dz+=.013*h*ramp(x,.54,.30)
      dz-=.012*h*ramp(x,.31,.52)*ramp(x,.82,.69)
    }
    if(y>.265&&y<.83&&x>.61&&Math.min(Math.abs(z+1.334),Math.abs(z-1.161))<.424){
      const crown=ramp(y,.487,.715)*ramp(y,.822,.715)
      dy+=.010*crown
    }
    if(n&&y>1.24&&y<1.76&&nose){
      const nx=n.getX(i),ny=n.getY(i)-n.getZ(i)*(cam?.061:-.098)*nose,nz=n.getZ(i)
      const d=1/(Math.hypot(nx,ny,nz)||1)
      n.setXYZ(i,nx*d,ny*d,nz*d)
    }
    p.setXYZ(i,X+dx*s,y+dy,z+dz)
  }
  g.computeBoundingBox();g.computeBoundingSphere()
  cache.set(key,g)
  return g
}
const chrome=new T.MeshPhongMaterial({vertexColors:true,specular:0xafb6bf,shininess:92})
chrome.name='Polished classic metal'
const black=new T.MeshPhongMaterial({vertexColors:true,specular:0x323438,shininess:44})
black.name='Grille trim'
function fittings(cam,hero){
  const key=cam+'-'+hero
  if(details.has(key))return details.get(key)
  const pos=[],rgb=[],ns=[],ids=[],colour=new T.Color()
  function vertex(v,n,c){
    pos.push(...v);ns.push(...n);colour.setHex(c);rgb.push(colour.r,colour.g,colour.b)
  }
  function quad(a,b,c,d,ink){
    const start=pos.length/3
    const ab=new T.Vector3(...b).sub(new T.Vector3(...a))
    const ac=new T.Vector3(...c).sub(new T.Vector3(...a))
    const n=ab.cross(ac).normalize()
    if(n.z>0)n.negate()
    for(const p of [a,b,c,d])vertex(p,n.toArray(),ink)
    ids.push(start,start+1,start+2,start,start+2,start+3)
  }
  function slat(y,halfWidth,gap,depth){
    const step=hero&&!compact?6:3
    const m=cam?[0x4a4d53,0xc4c9ce,0x5f6469]:[0x101014,0x292a2a,0x393a3b]
    const z=cam?-2.365:-2.318,h=cam?.016:.007
    for(const sign of [-1,1]){
      let prev
      for(let j=0;j<=step;j++){
        const x=sign*(gap+(halfWidth-gap)*j/step),f=z+x*x*.045
        const row=[[x,y,f+.012],[x,y+.16*h,f-depth],[x,y+.80*h,f-depth-.001],[x,y+h,f+.012]]
        if(prev)for(let k=0;k<3;k++){
          const a=sign>0?row:prev,b=sign>0?prev:row
          quad(a[k],b[k],b[k+1],a[k+1],m[k])
        }
        prev=row
      }
    }
  }
  if(cam){
    for(const h of [.590,.665,.742,.818])slat(h,.350,0,.007)
  }else{
    for(const h of [.601,.63,.659,.688,.717,.746,.775,.804])slat(h,.461,h>.703&&h<.806?.186:0,.003)
    // The H-model's round stainless guard clears the plate and turns
    // under the valance. Continuous normals across each mandrel bend.
    const path=new T.CatmullRomCurve3([
      [-.467,.282,-2.219],[-.462,.270,-2.335],[-.456,.282,-2.412],[-.403,.458,-2.418],[-.341,.507,-2.418],
      [-.211,.511,-2.418],[.211,.511,-2.418],[.341,.507,-2.418],[.403,.458,-2.418],
      [.456,.282,-2.412],[.462,.270,-2.335],[.467,.282,-2.219]
    ].map(p=>new T.Vector3(...p)))
    const tube=new T.TubeGeometry(path,hero&&!compact?42:24,.032,hero&&!compact?14:8,false)
    const {normal,position}=tube.attributes,offset=pos.length/3
    for(let i=0;i<position.count;i++){
      const a=new T.Vector3().fromBufferAttribute(normal,i),v=new T.Vector3().fromBufferAttribute(position,i)
      const tone=a.y>.65?0xe2e9f0:a.y>.10?0x949796:a.y>-.19?0x484745:a.y>-.63?0xa8a29c:0x58534d
      vertex(v.toArray(),a.toArray(),tone)
    }
    for(const i of tube.index.array)ids.push(i+offset)
    tube.dispose()
  }
  const g=new T.BufferGeometry()
  for(const [key,array] of [['position',pos],['color',rgb],['normal',ns]])g.setAttribute(key,new T.Float32BufferAttribute(array,3))
  g.setIndex(ids);g.computeBoundingSphere();g.computeBoundingBox()
  details.set(key,g)
  return g
}
// Convex lamp lenses over the textured reflector cups. The faint cover
// keeps the patterned lens visible as highlights cross its curved face.
const optic=new T.MeshPhongMaterial({color:0xcbd5df,transparent:true,
  depthWrite:false,shininess:96,opacity:.085,specular:0xf7fbfd})
optic.name='Classic lens glass'
const lenses=new Map()
function polycarbonate(cam){
  if(lenses.has(cam))return lenses.get(cam)
  const pos=[],idx=[],uv=[]
  for(const s of [-1,1]){
    const offset=pos.length/3
    for(let j=0;j<=4;j++)for(let i=0;i<=8;i++){
      const u=i/8,v=j/4
      const x=s*((cam?.358:.484)+(cam?.363:.219)*u)
      const y=(cam?.592:.591)+(cam?.226:.228)*v
      const z=(cam?-2.360:-2.313)+.045*x*x-.014-.012*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)
      pos.push(x,y,z)
      uv.push(u,v)
      if(i===8||j===4)continue
      const k=offset+j*9+i
      if(s<0)idx.push(k,k+1,k+10,k,k+10,k+9)
      else idx.push(k,k+10,k+1,k,k+9,k+10)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere()
  lenses.set(cam,g)
  return g
}
export function dressClassic(root,id,hero){
  const cam=id==='inyathi'
  if((!cam&&id!=='siyaya')||!skins.has(id))return
  if(hero)root.userData.registration=busPlates[id]+' GP'
  const light=lampPositions[id]
  light[0]=cam?.546:.58;light[1]=.709
  for(const mesh of root.children){
    if(!mesh.isMesh||!['face-paint','face-glass','trim','turn','Lamp covers','Polished badges and grille'].includes(mesh.name))continue
    mesh.geometry=stamping(mesh,cam,hero)
    if(!mesh.name.startsWith('face-'))continue
    const source=mesh.material,glass=mesh.name==='face-glass'
    const key=id+'-'+mesh.name+'-'+!!hero
    if(!coats.has(key)){
      const m=source.clone()
      m.name=mesh.name;m.color.setHex(0xffffff);m.map=skins.get(id)
      m.onBeforeCompile=source.onBeforeCompile
      m.customProgramCacheKey=source.customProgramCacheKey
      m.shininess=glass?102:76
      if(hero&&!glass&&skins.has('relief')){
        m.normalMap=skins.get('relief')
        m.normalScale.set(.8,.8)
      }
      m.specular.setHex(glass?0x364048:0x202022)
      coats.set(key,m)
    }
    mesh.material=coats.get(key)
  }
  let grille=root.getObjectByName('Grille louvres')
  if(!grille){
    grille=new T.Mesh(fittings(cam,hero),hero?chrome:black)
    grille.name='Grille louvres'
    root.add(grille)
  }else{
    grille.geometry=fittings(cam,hero)
    grille.material=hero?chrome:black
  }
  grille.receiveShadow=hero
  grille.castShadow=hero
  if(hero){
    fitCab(root,id)
    const lamp=new T.Mesh(polycarbonate(cam),optic)
    lamp.name='Classic headlamp lenses'
    root.add(lamp)
  }
}
