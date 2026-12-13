import {fitCab} from './cab-detail.js'
import {busPlates,plateSlot} from './fleet-plates.js'
import {compact} from './device.js'
// Passenger bus families. Reuse the moving door, cockpit, driver, chassis,
// glazing and wheel rigs while changing the body tooling and fittings.
// These are visual interpretations for the game, not factory CAD models.
import {capDepth} from './cap-depth.js'
import * as T from './three.module.js'
import {tailgate} from './tailgate.js'
import {classicAvailable} from './classics.js'
import {sideAvailable} from './livery.js'
import {bodies} from './finish.js'
import {lampPositions} from './lamp-positions.js'

export const taxiNames=Object.freeze({
  taxi:'Toyota Quantum Ses’fikile',commuter:'Toyota Quantum Commuter',
  hiacegl:'Toyota Hiace GL',quantumgl:'Toyota Quantum GL',
  quantumvx:'Toyota Quantum VX',impendulo:'Nissan NV350 Impendulo',
  inyathi:'CAM Inyathi',siyaya:'Toyota Siyaya 2200'
})
export function isTaxi(kind){return Object.hasOwn(taxiNames,kind)}
export function baseTaxi(kind){
  return isTaxi(kind)?(kind==='siyaya'||kind==='inyathi'?'siyaya':'taxi'):kind
}
// Adjacent berths favour H200 taxis, with different models at the ends.
const roster=['taxi','impendulo','commuter','siyaya','quantumgl','inyathi',
  'hiacegl','taxi','quantumvx','impendulo','siyaya','commuter']
export function rankKind(i){return roster[Math.abs(i|0)%roster.length]}

// Scale across and along the chassis, roof height, front and rear tooling
// offsets, lower bonnet projection, paint. Door apertures stay in rig space.
const specs={
  taxi:[1,1,2.285,0,0,0,0xfafaf7],
  commuter:[1,1,2.235,0,0,0,0xfff9ed],
  hiacegl:[1,1,2.285,0,0,0,0xb7bec6],
  quantumgl:[1.037,1.019,2.28,.265,.19,.525,0xfcfbf8],
  quantumvx:[1.047,.942,2.01,.22,.05,.475,0x49474b],
  impendulo:[1,.975,2.285,0,0,0,0xf9faf9],
  inyathi:[1.015,1.05,2.013,0,0,0,0xfffdf5]
}
const ramp=(a,b,x)=>Math.min(1,Math.max(0,(x-a)/(b-a)))
function longitudinal(id,z,y){
  const [,,,front,back,bonnet]=specs[id]
  if(!front&&!back&&!bonnet&&id!=='inyathi'&&id!=='impendulo')return z
  if(id==='inyathi')return z-.047*ramp(-1.87,-2.28,z)*ramp(1.32,.935,y)
  if(id==='impendulo')return z-.14*ramp(-1.38,-1.85,z)*ramp(1.45,2.13,y)
  // Retain the cab-over H200 and project the GD-6's engine compartment
  // ahead of the windscreen. The arch and bumper move with the front axle.
  const rise=ramp(.825,1.15,y)
  const f=ramp(-.58,-1.017,z)*(1-rise)+ramp(-1.15,-1.36,z)*rise
  const r=ramp(.5,1.16,z)
  const hood=ramp(1.006,1.362,y)
  return z+back*r-f*(front-bonnet*hood*hood*(3-2*hood))
}
for(const [id,[w,l]] of Object.entries(specs)){
  const base=baseTaxi(id),[hw,hl,track,front,rear,tyre]=bodies[base]
  const [x,y,z,X,Y,Z]=lampPositions[base]
  bodies[id]=[hw*w,(longitudinal(id,hl,.4)-longitudinal(id,-hl,.4))*l*.5,
    track*w,longitudinal(id,front,.35)*l,longitudinal(id,rear,.35)*l,tyre*w]
  lampPositions[id]=[x*w,y,longitudinal(id,z,y)*l,X*w,Y,longitudinal(id,Z,Y)*l]
}

// Reprojected fascia UVs derived from the approved front three-quarter views.
// Decoding failure leaves the original hand-painted panels usable offline.
const modern=['taxi','commuter','hiacegl','quantumgl','quantumvx','impendulo']
let fascias
export async function loadPanels(){
  if(typeof Image==='undefined')return
  try{
    const im=new Image()
    const url=new URL('./fascias.webp',import.meta.url)
    im.src=url.protocol==='file:'?decodeURIComponent(url.pathname):url.href
    if(im.decode)await im.decode()
    else if(!im.complete)await new Promise((ok,no)=>{im.onload=ok;im.onerror=no})
    fascias=im
  }catch{fascias=null}
}

// One small printed panel per derivative, shared by its parked and player
// meshes. Artwork coordinates are millimetres from centre and ground level.
const scale=compact ? .75 : 1
function artwork(src,id){
  const cam=id==='inyathi',nissan=id==='impendulo',vx=id==='quantumvx',gd=vx||id==='quantumgl'
  const canvas=document.createElement('canvas')
  canvas.width=cam?1440*scale:1536*scale;canvas.height=cam?1728*scale:816*scale
  const c=canvas.getContext('2d',{willReadFrequently:vx||id==='hiacegl'})
  c.drawImage(src,0,0,canvas.width,canvas.height)
  const tint=specs[id][6]
  // Silver and graphite pearl paint. Preserve coloured reflective vinyl,
  // lamp lenses, safety stripes, smoked windows and the moulded blacks.
  if(vx||id==='hiacegl')paintTone(c,tint)
  c.scale(canvas.width/(cam?5000:4200),canvas.height/(cam?6000:2230))
  const fill=(ink,x,y,w,h,r=0)=>{
    c.fillStyle=ink;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
  }
  const path=(ink,pts)=>{
    c.fillStyle=ink;c.beginPath();for(const pt of pts)c.lineTo(...pt);c.closePath();c.fill()
  }
  const metal=(y,h,list=['#242732','#a5aab3','#525966','#fdfefe','#b0bbc5'])=>{
    const g=c.createLinearGradient(0,y,0,y+h)
    list.forEach((s,i)=>g.addColorStop(i/(list.length-1),s));return g
  }
  const title=(txt,x,y,w,h,ink)=>{
    c.save();c.translate(x,y);c.scale(1,-1);c.fillStyle=ink;c.textAlign='center'
    c.font='bold '+h+'px Arial,sans-serif';c.fillText(txt,0,0,w);c.restore()
  }
  const ring=(x,y,r,c1,c2)=>{
    for(const [k,ink] of [[1,c1],[.81,c2]]){
      c.fillStyle=ink;c.beginPath();c.arc(x,y,k*r,0,Math.PI*2);c.fill()
    }
  }
  const black='#13161c',edge='#35373a',paint='#'+tint.toString(16)
  const badge=(x,y)=>{
    const chrome=metal(y-82,164)
    if(nissan){
      ring(x,y,82,chrome,black)
      fill(chrome,x-99,y-22,198,44,7)
      title('NISSAN',x,y-11,153,34,black)
    }else if(cam){
      ring(x,y,71,chrome,'#1d3259')
      title('CAM',x,y-16,108,44,'#fdfdfd')
    }
  }
  tailgate(c,id)
  if(!cam&&fascias){
    const i=modern.indexOf(id)
    // The folded-back corners share the same vertices as the side
    // returns. Stop below the clear glass aperture to keep it open.
    c.drawImage(fascias,i%2*1024,(i>>1)*600,1024,600,2100,970,2100,1115)
    if(!nissan){
      // The player receives a machined oval on top of this satin
      // insert. Keep raised lettering legible on the rank LOD too.
      const y=2320-[963,1061,1061,981,958][i],x=3150
      function oval(w,h,k,colour){
        c.fillStyle=colour;c.beginPath();c.ellipse(x,y+k,w,h,0,0,Math.PI*2);c.fill()
      }
      const rim=metal(y-60,120)
      oval(94,62,0,rim);oval(83,53,0,black)
      oval(29,53,0,rim);oval(18,44,0,black)
      oval(70,29,-24,rim);oval(60,20,-27,black)
    }else{
      c.save();c.translate(3150,2320-897);c.scale(1,-1);badge(0,0);c.restore()
    }
    return canvas
  }
  if(id==='taxi')return canvas
  c.save();c.translate(cam?980:3150,cam?5980:2320);c.scale(cam?1:-1,-1)
  const low=cam?525:764,high=cam?864:1044
  const shell=metal(low-8,high-low+25,['#9b9fa7',paint,paint])
  fill(shell,-946,low-8,1892,high-low+25)
  if(gd||id==='hiacegl'||cam){
    fill(metal(271,low-271,['#505258','#a1a6ad',paint,paint,'#9c9da3',paint]),-952,cam?279:272,1904,low-(cam?279:272))
  }
  const grille=(y,h,w,lip,spacing,col)=>{
    const q=lip
    for(const [d,ink] of [[0,metal(y,h)],[19,black]]){
      path(ink,[[-w+q+d,y+d],[w-q-d,y+d],[w-d,y+h-d],[-w+d,y+h-d]])
    }
    for(let k=y+38;k<y+h-29;k+=spacing){
      const a=w-28-q*(1-(k-y)/h)
      fill(col?metal(k,spacing*.51):metal(k,10,['#0a0b0d','#555760']),-a,k,2*a,col?spacing*.51:10,4)
    }
  }
  if(cam)grille(528,330,515,40,56,true)
  else if(gd)grille(676,371,546,vx?78:104,vx?66:45,vx)
  else if(nissan)grille(751,298,530,107,76,true)
  else grille(763,279,529,31,78,id==='hiacegl')
  if(gd||id==='hiacegl'||cam){
    grille(cam?296:327,cam?182:272,cam?409:554,52,35,false)
    for(const s of [-1,1]){
      c.save();c.scale(s,1)
      const h=cam?388:473
      fill(black,633,h-83,163,166,27)
      ring(715,h,60,metal(h-59,118),edge)
      ring(715,h,43,'#e0e4e6','#949baa')
      c.restore()
    }
  }
  for(const s of [-1,1]){
    c.save();c.scale(s,1)
    const x=cam?482:gd?467:521,w=(cam?855:943)-x,y=low+3,h=high-y
    const lens=gd||nissan?[[x,y+64],[x+w*.31,y],[x+w,y+12],[x+w,high+64],[x+w*.63,high],[x-24,high]]:
      [[x,y],[x+w,y],[x+w,high],[x+18,high]]
    path(black,lens)
    c.save();c.clip()
    // Sample just the glass reflector, independently of the old surround.
    c.save()
    c.translate(x+7,high-6);c.scale(1,-1)
    if(cam)c.drawImage(src,src.width*.055,src.height*.855,src.width*.042,src.height*.027,0,0,w-14,h-15)
    else c.drawImage(src,src.width*.881,src.height*.58,src.width*.093,src.height*.113,0,0,w-12,h-16)
    c.restore()
    if(gd||nissan){
      fill(metal(high-22,75),x-32,high-22,w+46,88)
      path(edge,[[x,y],[x+w,y],[x+w,y+26],[x+w*.34,y+22],[x-23,y+120]])
      if(vx||nissan){
        ring(x+138,y+144,88,metal(y+56,176),edge)
        ring(x+138,y+144,62,black,metal(y+89,110,['#15181e','#b5c5d1','#454e59']))
        fill('#fafbff',x+109,y+169,45,10,4)
      }
      path('#f2f6ff',[[x+3,y+88],[x+142,y+36],[x+w,y+42],[x+w,y+54],[x+130,y+49],[x+3,y+105]])
    }
    c.restore();c.restore()
  }
  if(gd){
    fill('#53565e',-910,1071,1820,7,3)
    fill(metal(1041,29),-468,1041,936,29,4)
    // Elliptical emblem set directly into the grille, below the hood seam.
    const oval=(rx,ry,cy,ink)=>{
      c.fillStyle=ink;c.beginPath();c.ellipse(0,cy,rx,ry,0,0,Math.PI*2);c.fill()
    }
    const silver=metal(852,179),ink='#181a1d'
    oval(109,75,921,silver);oval(98,65,921,ink)
    oval(29,63,921,silver);oval(17,51,921,ink)
    oval(77,33,953,silver);oval(64,19,953,ink)
  }
  if(cam){
    fill('#ecedef',326,868,303,87)
    title('INYATHI',480,890,240,52,'#43516a')
  }
  if(nissan||cam)badge(0,cam?703:896)
  c.restore()
  if(cam){
    for(let y of [0,2000]){
      fill('#f5f4f2',1121,749+y,262,81)
      c.save();c.translate(1281,811+y);c.scale(y===0?1:-1,-1)
      title('CAM',0,0,112,39,'#495a7f');c.restore()
    }
  }
  return canvas
}
function paintTone(c,hex){
  const {width,height}=c.canvas,buf=c.getImageData(0,0,width,height),p=buf.data
  const r=(hex>>16)/245,g=(hex>>8&255)/245,b=(hex&255)/245
  for(let i=0;i<p.length;i+=4){
    const v=p[i],contrast=Math.max(Math.abs(v-p[i+1]),Math.abs(v-p[i+2]))
    if(v<100||contrast>32)continue
    const amount=ramp(102,167,v),shine=Math.max(0,v-240)*.42
    p[i]=v*(1+amount*(r-1))+shine
    p[i+1]=p[i+1]*(1+amount*(g-1))+shine
    p[i+2]=p[i+2]*(1+amount*(b-1))+shine
  }
  c.putImageData(buf,0,0)
}

const finishes=new Map(),tools=new WeakMap()
function panelMaterial(source,id,side){
  const name=id+(side?'-side':'-face')
  if(finishes.has(name))return finishes.get(name)
  let canvas
  if(side){
    canvas=document.createElement('canvas')
    canvas.width=1536*scale;canvas.height=1240*scale
    const c=canvas.getContext('2d',{willReadFrequently:true})
    c.drawImage(source.map.image,0,0,canvas.width,canvas.height)
    if(id!=='quantumgl')paintTone(c,specs[id][6])
    // Recessed bumper returns at the front wheel opening. Match paint
    // across the corner where the two texture projections join.
    c.scale(canvas.width/5500,canvas.height/4440)
    for(let j of [0,2220]){
      const paint='#'+specs[id][6].toString(16)
      const g=c.createLinearGradient(0,j+1550,0,j+2050)
      g.addColorStop(0,paint);g.addColorStop(.68,paint);g.addColorStop(1,'#4c5157')
      c.fillStyle=g;c.fillRect(0,j+1559,479,504)
      if(id==='quantumgl'||id==='quantumvx'){
        c.fillStyle='#3d3f44';c.fillRect(0,j+1244,416,9)
        // A narrow chrome reveal under the passenger windows.
        c.fillStyle='#6c7074';c.fillRect(1590,j+1038,3584,17)
        c.fillStyle='#e5e8ed';c.fillRect(1590,j+1038,3584,8)
      }
    }
  }else canvas=artwork(source.map.image,id)
  const t=new T.CanvasTexture(canvas)
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=compact?4:8
  const m=source.clone()
  m.map=t;m.color.setHex(0xffffff)
  finishes.set(name,m)
  return m
}
function height(id,y){
  const roof=specs[id][2],cam=id==='inyathi'
  return y+(roof-(cam?1.92:2.285))*ramp(cam?1.785:1.92,cam?1.92:2.285,y)
}
function reshape(source,id,name){
  let templates=tools.get(source)
  if(!templates){templates=new Map();tools.set(source,templates)}
  if(templates.has(id))return templates.get(id)
  const geo=source.clone()
  const {position:p,normal:n,color}=geo.attributes
  const cap=name==='trim'?new T.Color(id==='quantumgl'?0xefebe8:0x9da3ab):null
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),z=p.getZ(i),x=Math.abs(p.getX(i))
    const y1Base=height(id,y),z1Base=longitudinal(id,z,y)
    let y1=y1Base,z1=z1Base
    if(id!=='inyathi'){
      const gd=id==='quantumgl'||id==='quantumvx'
      // Both the registration and its moulded carrier sit between the
      // intakes on the GD models. Their traditional H200 position is low.
      if((name==='trim'||name==='registration')&&x<.275&&z< -2.66&&y<.46&&y>.32){
        y1+=gd?.142:.012
        z1-=.012
      }
      if(name==='trim'&&color&&x>.948&&z< -2&&y>1.346&&y<1.53&&
          (id==='hiacegl'||gd)){
        color.setXYZ(i,cap.r,cap.g,cap.b)
      }
      if(z>2.38&&y<1.41){
        // Raised rounded outer lights, pressed steel plate tray and
        // bumper recess. The lamp surfaces move with their sockets.
        const pod=ramp(.77,.85,x)*ramp(.94,.915,x)*ramp(.55,.67,y)*ramp(gd?1.41:1.225,gd?1.315:1.145,y)
        z1+=pod*(gd?.031:id==='impendulo'?.025:.015)
        if(name==='rear')z1-=ramp(.46,.347,x)*ramp(.74,.817,y)*ramp(1.054,.962,y)*.023
        if(name==='rear'&&gd&&y<.495)z1+=ramp(.50,.43,y)*ramp(.272,.355,y)*.017
        if(name==='trim'&&color&&x<.43&&y>=.738&&y<.997){
          // Match the stamped recess edges to the body colour.
          if(id==='hiacegl'||id==='quantumvx'){
            const v=id==='quantumvx'?.10:.62
            color.setXYZ(i,color.getX(i)*v,color.getY(i)*v,color.getZ(i)*v)
          }
        }
      }
      if(name==='rear'&&z< -2.18&&y>.27&&y<1.34){
        const band=(a,b,s)=>ramp(a-s,a,y)*ramp(b+s,b,y)
        const inside=(a,b,t)=>ramp(a-t,a,x)*ramp(b+t,b,x)
        const lens=gd?band(.91,1.055,.08):band(.78,1.045,.06)
        z1-=lens*inside(.565,.804,.124)*.015
        z1+=inside(0,.4,.12)*(gd?band(.36,.892,.105):band(.79,1.032,.07))*.017
        z1-=inside(.58,.7,.14)*band(1.08,1.288,.054)*(gd?.026:.009)
      }
    }
    p.setXYZ(i,p.getX(i),y1,z1)
    // Transform the old smooth normals by the local inverse transpose.
    const slope=(longitudinal(id,z,y+.001)-z1Base)*1000
    const depth=(longitudinal(id,z+.001,y)-z1Base)*1000
    const rise=(height(id,y+.001)-y1Base)*1000
    const nz=n.getZ(i)/Math.max(depth,.1),ny=(n.getY(i)-slope*nz)/Math.max(rise,.1)
    const nx=n.getX(i),mag=Math.hypot(nx,ny,nz)||1
    n.setXYZ(i,nx/mag,ny/mag,nz/mag)
  }
  // Delete the old grille fins and Toyota ovals from the donor shell.
  if(name==='trim'){
    const pos=source.attributes.position,ix=source.index.array,keep=[]
    for(let i=0;i<ix.length;i+=3){
      const a=ix[i],b=ix[i+1],d=ix[i+2]
      const x=Math.abs((pos.getX(a)+pos.getX(b)+pos.getX(d))/3)
      const y=(pos.getY(a)+pos.getY(b)+pos.getY(d))/3
      const z=(pos.getZ(a)+pos.getZ(b)+pos.getZ(d))/3
      if(id==='inyathi'){
        if(z< -2.22&&y>.521&&y<.875&&x<.735)continue
      }else{
        if(id==='impendulo'&&x<.09&&z>2.65&&Math.abs(y-1.139)<.061)continue
        if(['impendulo','quantumgl','quantumvx'].includes(id)&&x<.09&&z< -2.596&&Math.abs(y-1.082)<.062)continue
        if(z< -2.39&&((y>.41&&y<.65&&x<.8)||(y>.75&&y<1.046)))continue
      }
      keep.push(a,b,d)
    }
    geo.setIndex(keep)
  }
  geo.computeBoundingSphere();geo.computeBoundingBox()
  templates.set(id,geo)
  return geo
}
export function fitVariant(root,id){
  if(!Object.hasOwn(specs,id))return
  const [width,length,,,,,paint]=specs[id]
  const silver=id==='hiacegl'||id==='quantumvx'
  // The CAM's combined atlas already includes both ends and glazing.
  // Only build the Siyaya-based alternative when this source is absent.
  const camSkin=id==='inyathi'&&classicAvailable(id)
  root.name=taxiNames[id]
  root.scale.set(width,1,length)
  for(const m of root.children){
    const part=m.name
    if(!m.isMesh)continue
    if(part==='tyre'||/^(front|rear)-(right|left)$/.test(part)){
      m.position.z=longitudinal(id,m.position.z,m.position.y)
      continue
    }
    if(id==='inyathi'&&!camSkin&&part==='face-glass'&&m.material.map){
      const name='inyathi-glass-'+m.material.transparent
      if(!finishes.has(name)){
        const mat=m.material.clone()
        mat.map=panelMaterial(m.material,id,false).map
        finishes.set(name,mat)
      }
      m.material=finishes.get(name)
    }
    if(part==='rear'||(part==='face-paint'&&!camSkin)||(part==='side'&&!sideAvailable(id)&&(silver||id==='quantumgl'))){
      if(m.material.map)m.material=panelMaterial(m.material,id,part==='side')
    }
    if(part==='privacy'&&id==='quantumvx'){
      if(!finishes.has('tint')){
        const tint=m.material.clone()
        tint.color.setHex(0x486979);tint.opacity=.77
        finishes.set('tint',tint)
      }
      m.material=finishes.get('tint')
    }
    if(part==='paint'&&silver){
      const key=id+'-panels'
      if(!finishes.has(key)){
        const mat=m.material.clone()
        mat.color.setHex(paint)
        finishes.set(key,mat)
      }
      m.material=finishes.get(key)
    }
    m.geometry=reshape(m.geometry,id,part)
    if(part==='registration'&&root.userData.drive){
      // Both end plates use the same atlas cell. Each registration is
      // already a separate geometry, shared only within this root.
      const uv=m.geometry.attributes.uv,slot=plateSlot(id)
      const shift=slot/8-Math.floor(uv.getX(0)*8)/8
      for(let j=0;j<uv.count;j++)uv.setX(j,uv.getX(j)+shift)
      root.userData.registration=busPlates[id]+' GP'
    }
  }
  if(root.userData.drive&&!camSkin)fitGrille(root,id)
  if(root.userData.drive&&id!=='inyathi')fitCab(root,id)
}

// Raised and chamfered ribs catch the moving city lights in close views.
// Fit once to the actual curved centre panel. Fleet LOD uses the print.
const grilleMeshes=new Map()
const grilleFinish=new T.MeshPhongMaterial({vertexColors:true,specular:0x797f8a,shininess:102})
grilleFinish.name='Polished grille trim'
function fitGrille(root,id){
  const cam=id==='inyathi',q=id==='quantumgl'||id==='quantumvx'
  const vehicle=root.getObjectByName(cam?'face-paint':'rear')
  if(!vehicle)return
  if(!grilleMeshes.has(id)){
    const data=[],colors=[],tone=new T.Color()
    const depth=capDepth(vehicle)
    const relief=(x,y,mm)=>{
      const z=depth(-1,x,y)
      return z===null?null:[x,y,z-.001*mm]
    }
    function bead(left,right,y,h,paint){
      let prev
      const n=Math.ceil((right-left)/.085)
      for(let i=0;i<=n;i++){
        const x=left+i*(right-left)/n
        const row=[relief(x,y,2),relief(x,y+.003,10),relief(x,y+h,12),relief(x,y+h+.004,2)]
        if(row.some(v=>!v)){prev=null;continue}
        if(prev)for(let j=0;j<3;j++){
          const a=prev[j],b=prev[j+1],c=row[j+1],d=row[j]
          data.push(...a,...b,...c,...a,...c,...d)
          tone.setHex(j===0?0x14151a:j===1?paint:paint>0x777777?0xd7dce3:0x52585e)
          for(let k=0;k<6;k++)colors.push(tone.r,tone.g,tone.b)
        }
        prev=row
      }
    }
    if(!cam&&fascias){
      const rib=(width,y,h,colour,gap=0)=>{
        if(!gap)bead(-width,width,y,h,colour)
        else for(const e of [-1,1])bead(e<0?-width:gap,e<0?-gap:width,y,h,colour)
      }
      const gunmetal=0x25262b,chrome=0x9a9fa4
      if(id==='quantumvx'){
        for(const h of [.70,.785,.86,.928])rib(.420,h,.011,chrome,h>.85?.111:0)
      }else if(id==='quantumgl'){
        for(const h of [.64,.681,.72,.754])rib(.346,h,.004,gunmetal)
        rib(.383,.795,.01,chrome)
      }else if(id==='impendulo'){
        rib(.438,1.016,.01,chrome)
        rib(.30,.578,.006,gunmetal)
        rib(.27,.639,.006,gunmetal)
      }else{
        const chromed=id!=='taxi'
        rib(.424,.882,chromed?.012:.008,chromed?chrome:gunmetal,chromed?0:.089)
        for(const h of [.537,.578,.619])rib(id==='commuter'?.354:.426,h,.005,gunmetal)
      }
    }else{
    const step=cam?56:q?id==='quantumvx'?66:45:id==='impendulo'?76:78
    const small=step===45||id==='commuter'
    const start=cam?566:q?714:id==='impendulo'?789:801
    const limit=cam?843:1012
    const colour=small?0x272931:0x999fa8
    for(let mm=start;mm<limit;mm+=step){
      const y=mm*.001,w=.4+.075*((mm-start)/(limit-start))
      const gap=cam?Math.abs(mm-690)<110:q?Math.abs(mm-906)<100:id==='impendulo'&&Math.abs(mm-880)<104
      const v=gap?(cam?.078:.108):0
      for(const s of [-1,1])bead(s>0?v:-w,s>0?w:-v,y+.002,small?.006:.015,colour)
    }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(data,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.computeVertexNormals()
    // Let the damage system bend these ribs with the fascia.
    g.setIndex(Array.from({length:data.length/3},(_,i)=>i))
    grilleMeshes.set(id,g)
  }
  const trim=new T.Mesh(grilleMeshes.get(id),grilleFinish)
  trim.receiveShadow=true;trim.name='Grille louvres'
  root.add(trim)
}
