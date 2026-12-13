import {conceptImage} from './ses-source.js'
// A separate H200 side pressing for the close 16-seater. All dimensions
// in metres, origin between axles, -X on the passenger side. Apertures
// retain the two sided livery so they split with the actual door.
import * as T from './three.module.js'
import {compact} from './device.js'
const sections=new WeakMap()
const smooth=T.MathUtils.smoothstep
const rimY=.347,front=-1.505,rear=1.605

function pressing(source){
  const points=source.attributes.position
  const rows=new Map()
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),y=points.getY(i),z=points.getZ(i)
    if(x>0)rows.set(y,[x,Math.min(z,rows.get(y)?.[1]??z),Math.max(z,rows.get(y)?.[2]??z)])
  }
  const heights=Array.from(rows.keys()).sort((a,b)=>a-b)
  const profile=y=>{
    let j=1
    while(j<heights.length-1&&y>heights[j])j++
    const a=heights[j-1],b=heights[j],v=rows.get(a),w=rows.get(b)
    return v.map((n,i)=>n+(w[i]-n)*(y-a)/(b-a))
  }
  // The wheel shoulder bows away from the belt and rolls inside at
  // the lip. The longitudinal crease breaks the light above the sill.
  const shell=(z,y,side)=>{
    const [w,a,b]=profile(y)
    const gate=smooth(z-a,0,.149)*smooth(b-z,0,.185)
    const delta=Math.min(Math.abs(z-front),Math.abs(z-rear))
    const rad=Math.hypot(Math.max(0,y-rimY),delta)
    const flank=.0055* Math.sin(Math.PI*smooth(y,.25,1.18))
    const arch=.0085*(1-smooth(rad,.462,.537))*smooth(rad,.418,.46)
    const crease=.008*smooth(y,.455,.481)*(1-smooth(y,.497,.524))
    const shoulder=.0046*smooth(y,1.035,1.092)*(1-smooth(y,1.122,1.18))
    const fold=.007*(1-smooth(y,.26,.343))
    return w+gate*(flank+arch+crease+shoulder-fold)
  }
  const anchors=[.284,.315,.343,.449,.483,.50,.513,.551,.688,.762,.8,.973,1.08,1.119,1.153,1.19,1.344,1.9,2.024,2.051,2.093]
  const yy=[...heights,...anchors].sort((a,b)=>a-b).filter((y,i,a)=>!i||y-a[i-1]>.002)
  const zs=[-2.16,-2.034,-1.97,-1.885,-1.776,-1.659,-1.505,-1.348,-1.228,-1.149,-1.067,-.999,-.906,-.62,.02,.497,.958,1.104,1.179,1.271,1.401,1.605,1.801,1.924,2.041,2.112,2.257]
  const P=[],N=[],C=[],UV=[],I=[]
  // Smoothing across adjacent bands gives continuous clear-coat reflections.
  for(const s of [-1,1]){
    const count=zs.length+2
    for(let k=0;k<yy.length;k++){
      const y=yy[k],[,a,b]=profile(y)
      for(let i=0;i<count;i++){
        const z=i===0?a:i===count-1?b:a+(b-a)*((zs[i-1]+2.44)/4.94)
        const x=shell(z,y,s),n=P.length/3
        P.push(s*x,y,z)
        const h=.003,dy=(shell(z,y+h,s)-shell(z,y-h,s))/(h*2)
        const dz=(shell(z+h,y,s)-shell(z-h,y,s))/(h*2)
        const mag=Math.hypot(1,dy,dz)
        N.push(s/mag,-dy/mag,-dz/mag)
        UV.push((z+2.75)/5.5,((s===1?1:0)+(y-.1)/2.22)*.5)
        const tone=.81+.18*smooth(y,.25,.87)-.043*smooth(y,1.945,2.25)
        C.push(tone,tone*.994,tone*.985)
        if(k&&i){const d=n-count
          if(s===1)I.push(d-1,n-1,d,d,n-1,n)
          else I.push(d-1,d,n-1,d,n,n-1)
        }
      }
    }
  }
  const g=new T.BufferGeometry()
  for(const [name,array] of Object.entries({position:P,normal:N,color:C,uv:UV}))
    g.setAttribute(name,new T.Float32BufferAttribute(array,name==='uv'?2:3))
  g.setIndex(I);g.computeBoundingSphere()
  return {g,shell}
}

function trim(shell){
  const pts=[],norm=[],rgb=[],ix=[]
  function quad(a,b,c,d,sign,tone){
    const v=pts.length/3,dir=new T.Vector3().subVectors(new T.Vector3(...b),new T.Vector3(...a))
      .cross(new T.Vector3().subVectors(new T.Vector3(...c),new T.Vector3(...a))).normalize()
    if(dir.x*sign<0){dir.negate();ix.push(v,v+2,v+1,v,v+3,v+2)}
    else ix.push(v,v+1,v+2,v,v+2,v+3)
    const col=new T.Color(tone).toArray()
    for(const p of [a,b,c,d]){pts.push(...p);norm.push(...dir.toArray());rgb.push(...col)}
  }
  for(const s of [-1,1]){
    const side=(z,y,depth=0)=>[s*(shell(z,y,s)+depth),y,z]
    // Profiles are ordered pairs [distance from belt, proud of panel].
    const sweep=(path,section,colours)=>{
      for(let i=1;i<path.length;i++)for(let j=1;j<section.length;j++){
        const point=(k,l)=>{
          const [z,y,az,ay]=path[k],[w,d]=section[l]
          return side(z+w*az,y+w*ay,d)
        }
        quad(point(i-1,j-1),point(i-1,j),point(i,j),point(i,j-1),s,colours[j-1])
      }
    }
    const line=(a,b,y)=>Array.from({length:11},(_,i)=>[a+(b-a)*i/10,y,0,1])
    // Rolled lip at each wheel opening, with the inner seam kept dark.
    for(const centre of [front,rear]){
      const count=compact?24:42
      const arc=Array.from({length:count+1},(_,i)=>{
        const t=Math.PI*i/count,z=Math.cos(t),y=Math.sin(t)
        return [centre+.434*z,rimY+.434*y,z,y]
      })
      sweep(arc,[[-.007,.001],[.001,.007],[.007,.008],[.012,.005],[.021,.003],[.030,-.002]],
        [0x272629,0xbab6ae,0xe7e3da,0xefece9,0xece8e1])
    }
    sweep(line(-1.014,1.12,.31),[[-.022,.001],[-.014,.014],[-.008,.016],[0,.016],[.005,.012],[.011,.003]],
      [0x26242a,0x69676b,0xdad5ce,0xfbfaf6,0xe0dbd5])
    sweep(line(-1.446,2.244,2.112),[[-.005,-.003],[0,.006],[.007,.008],[.014,.003],[.018,-.002]],
      [0x827c73,0xada7a1,0xf7f5ef,0xfbfaf7])
    // Sliding pane frames, their rubber weather seals and lower runners.
    for(const z of [-.568,.018,.505,1.077,1.708,2.097]){
      const path=[1.306,1.362,1.501,1.583,1.738,1.833,1.876].map(y=>[z,y,1,0])
      sweep(path,[[-.012,-.006],[-.01,.005],[-.007,.007],[.007,.007],[.012,-.003]],
        [0x121319,0x666563,0x242529,0x101114])
    }
    // Tiny window latches and pressed stainless-steel rails.
    for(const z of [-.527,1.12]){
      sweep(line(z-.023,z+.023,1.382),[[-.02,-.006],[-.015,.007],[.013,.008],[.018,-.005]],[0x17181e,0x26262b,0x4d5357])
    }
    if(s<0){
      sweep(line(.508,1.93,1.03),[[-.013,0],[-.01,.003],[-.005,.005],[.001,.005],[.006,.007],[.011,-.001]],
        [0x706e6e,0xd7d0c9,0x17171c,0x777674,0xf6f2e8])
      const grip=[[1.116,.001],[1.119,.011],[1.13,.032],[1.143,.037],[1.245,.037],[1.26,.027],[1.269,.003]]
      const path=grip.map(([y,d])=>[-1.06,y,1,0])
      for(let i=1;i<grip.length;i++){
        const section=[[-.025,-.019],[-.019,-.003],[-.01,0],[.012,0],[.018,-.004],[.024,-.02]]
        const Q=(j,k)=>side(path[j][0]+section[k][0],grip[j][0],grip[j][1]+section[k][1])
        for(let k=1;k<section.length;k++)quad(Q(i-1,k-1),Q(i-1,k),Q(i,k),Q(i,k-1),s,[0,0x141519,0x393939,0x1c1d21,0x27292d,0x19191a][k])
      }
    }
    // End cap of the driver's door and soft reveal below the glass.
    sweep(line(-2.14,-1.244,1.351),[[-.003,.001],[.001,.008],[.012,.008],[.022,.002]],[0x101015,0x15171b,0x535555])
  }
  const g=new T.BufferGeometry()
  for(const [name,arr] of Object.entries({position:pts,normal:norm,color:rgb}))g.setAttribute(name,new T.Float32BufferAttribute(arr,3))
  g.setIndex(ix);g.computeBoundingSphere()
  return g
}

// The decal sits on the rig's unwrapped side sheet. Each station defines
// panel Z in metres, pixel X in the supplied oblique view and the vertical
// pixel scale at that depth. Positions remain in door UV space when a
// triangle is cut, the door slides, the chassis rolls or the panel dents.
const cuts=[
  [-2.37,551,355],[-2.08,609,346],[-1.505,703,329],
  [-1.149,829,316],[-.98,862,315],[-.5,934,299],
  [.497,1076,278],[1.11,1150,263],[1.42,1189,256]
]
function projectRibbon(ctx,src,w){
  const U=z=>(z+2.75)*800/5.5
  const V=y=>(2.32-y)*323/2.22
  const z0=cuts[0][0],z1=cuts.at(-1)[0]
  const count=Math.round((z1-z0)*w/5.5)
  // Only the printed strip is sampled. No parked wheel, glass, street or
  // fixed shadows can follow the mesh when it moves. The existing alpha
  // mask supplies the actual front arch cut-out at every ride height.
  const temp=document.createElement('canvas')
  temp.width=src.width;temp.height=src.height
  const tc=temp.getContext('2d')
  tc.drawImage(src,0,0)
  const data=tc.getImageData(0,0,temp.width,temp.height).data
  const strip=document.createElement('canvas')
  strip.width=count;strip.height=Math.round(.48*w/5.5)
  const c=strip.getContext('2d')
  const ink=c.createImageData(strip.width,strip.height),p=ink.data
  const top=1.019,bottom=.539
  let i=1
  for(let col=0;col<count;col++){
    const z=z0+(z1-z0)*(col+.5)/count
    while(i<cuts.length-1&&cuts[i][0]<z)i++
    const [a,u,h]=cuts[i-1],[b,v,k]=cuts[i]
    const f=(z-a)/(b-a),x=u+(v-u)*f,scale=h+(k-h)*f
    const band=451.7-.016*(x-551)
    // Split the weave at the very top of the wheel opening. The source
    // was photographed slightly further forward than the axle centre.
    for(let row=0;row<strip.height;row++){
      const height=top-(top-bottom)*(row+.5)/strip.height
      const y=band+(1.071-height)*scale
      if(y<488||y>621||x>1181)continue
      const q=(Math.floor(y)*src.width+Math.floor(x))*4
      const du=x%1,dv=y%1,l=q+src.width*4
      const sample=n=>(data[q+n]*(1-du)+data[q+n+4]*du)*(1-dv)+(data[l+n]*(1-du)+data[l+n+4]*du)*dv
      const red=sample(0),green=sample(1),blue=sample(2)
      const max=Math.max(red,green,blue),min=Math.min(red,green,blue)
      const chroma=max-min
      const flag=x<597&&y>534+(x-550)*.477&&y<599-(x-550)*.913
      const inkColour=green>red+3||blue>red+5||red>green+18
      if(!flag&&(!inkColour||max<29||min>195))continue
      // Remove only the soft colour cast of the white paint at a vinyl
      // edge so illumination can come from the current street instead.
      const alpha=flag?1:smooth(chroma,6,22)
      const j=(row*count+col)*4
      p[j]=red*1.028;p[j+1]=green*1.032;p[j+2]=blue*1.062;p[j+3]=255*alpha
    }
  }
  c.putImageData(ink,0,0)
  ctx.drawImage(strip,U(z0),V(top),U(z1)-U(z0),V(bottom)-V(top))
  temp.width=strip.width=1
}

function vinyl(texture){
  const img=texture.image
  if(!img?.width||typeof document==='undefined')return texture
  const src=conceptImage()
  if(!src)return texture
  const sheet=document.createElement('canvas')
  sheet.width=img.width;sheet.height=img.height
  const ctx=sheet.getContext('2d')
  if(!ctx?.bezierCurveTo)return texture
  ctx.drawImage(img,0,0)
  const U=z=>(z+2.75)*800/5.5
  const V=y=>(2.32-y)*323/2.22
  const stripe=document.createElement('canvas')
  stripe.width=sheet.width;stripe.height=sheet.height/2
  const layer=stripe.getContext('2d')
  layer.scale(sheet.width/800,sheet.height/646)
  projectRibbon(layer,src,sheet.width)
  const gradient=(a,b,colours)=>{
    const g=ctx.createLinearGradient(0,a,0,b)
    for(const [t,c] of colours)g.addColorStop(t,c)
    return g
  }
  const line=(a,b,c,d,t,colour)=>{
    ctx.strokeStyle=colour;ctx.lineWidth=t
    ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke()
  }
  for(const panel of [0,1]){
    ctx.setTransform(sheet.width/800,0,0,sheet.height/646,0,panel*sheet.height/2)
    ctx.globalCompositeOperation='source-atop'
    // A single rolled shoulder and continuous reflecting tape. Keep the
    // genuine apertures of the painted shell, including all four arches.
    const x0=U(-2.37),x1=U(2.45)
    const base=gradient(152,280,[[0,'#f2f2ef'],[.16,'#f3f1ec'],[.38,'#f3f0ea'],[.67,'#f7f5ef'],
      [.71,'#efeee9'],[.747,'#fafafa'],[.76,'#fdfdfc'],[.80,'#efeee9'],[1,'#e9e7e3']])
    ctx.fillStyle=base;ctx.fillRect(x0,156,x1-x0,128)
    ctx.fillStyle='#f4f4f3';ctx.fillRect(756,242,44,19)
    ctx.fillStyle=base;ctx.fillRect(0,151,x0,26)
    ctx.fillStyle='#171619';ctx.fillRect(0,177,x0,108)
    ctx.fillRect(x0,V(.397),U(-1.911)-x0,23)
    ctx.fillStyle='#908880';ctx.fillRect(x0,V(.40),U(-1.91)-x0,1.2)
    ctx.fillStyle=gradient(175,187,[[0,'#fce97e'],[.12,'#ffc523'],[.67,'#ffb600'],[1,'#dfa005']])
    ctx.fillRect(x0,V(1.104),x1-x0,V(1.038)-V(1.104))
    // The sliding panel has a recessed roller track only on the left.
    if(panel){
      ctx.fillStyle=gradient(186,191,[[0,'#fcfcfb'],[.18,'#bebbb6'],[.42,'#484543'],[.56,'#222326'],[.94,'#f4f2eb'],[1,'#aaa9a4']])
      ctx.fillRect(U(.507),186,U(1.932)-U(.507),4)
      line(U(-1.11),V(1.018),U(.497),V(1.018),1.6,'#888785')
      line(U(-1.11),V(1.01),U(.497),V(1.01),1,'#fefefb')
    }
    ctx.drawImage(stripe,0,0,800,323)
    // Narrow pressed crease on the rocker, clipped by both wheelarches.
    ctx.fillStyle=gradient(262,274,[[0,'#edebe7'],[.25,'#fcfbfa'],[.54,'#fefefe'],[.74,'#edece7'],[1,'#e3e0dc']])
    ctx.fillRect(U(-1.11),262,U(1.3)-U(-1.11),12)
    // Flushed hinge seams continue across the moving panel.
    const edges=panel?[-1.149,.497]:[-1.149]
    for(const z of edges){
      const end=z<0?V(.62):V(.316)
      line(U(z),152,U(z),end,.87,'#686563')
      line(U(z)+1,152,U(z)+1,end,.6,'#fdfcf9')
    }
    line(U(-2.37),154,U(-2.37),282,.74,'#3c3b3b')
    // Form the indents below each front grip, and the black slider grip.
    const recess=gradient(153,169,[[0,'#8a817d'],[.58,'#d6d2ce'],[.83,'#fffef9'],[1,'#eeebe6']])
    ctx.fillStyle=recess;ctx.beginPath();ctx.roundRect(U(-1.356),155,22,14,4);ctx.fill()
    if(panel){
      ctx.fillStyle='#cfcac4';ctx.beginPath();ctx.roundRect(U(-1.096),151,16,24,5);ctx.fill()
      ctx.fillStyle='#1c1b1c';ctx.beginPath();ctx.roundRect(U(-1.084),152,11,22,3);ctx.fill()
    }
    // Restore only the inset headlamp return for the thin leading strip.
    ctx.fillStyle='#cbc6bd';ctx.fillRect(0,184,x0,V(.752)-184)
    // With a single sliding passenger door there is no vertical seam
    // between the two rows on the right-hand flank.
    ctx.fillStyle=gradient(0,61,[[0,'#e1e1e1'],[.51,'#f1f1f1'],[.80,'#f6f6f6'],[1,'#f9f9f9']])
    ctx.fillRect(0,0,800,51)
    ctx.fillRect(228,51,265,9.5)
    line(U(-1.15),V(1.91),U(-1.30),V(2.127),.75,'#a9a49d')
    line(U(-1.46),V(2.119),U(2.294),V(2.119),1.06,'#979692')
    line(U(-1.53),V(2.081),U(2.3),V(2.081),1.75,'#fcfdff')
    // Rubber cap below the front window and gently bevelled roof folds.
    const lower=gradient(55,64,[[0,'#f1f1f1'],[.35,'#ffffff'],[1,'#dfdfdd']])
    ctx.fillStyle=lower;ctx.fillRect(237,55,503,6)
    // The front door has a slightly larger painted region below the
    // glass. Keep the seal horizontal across the door cap.
    ctx.globalCompositeOperation='source-over'
    ctx.fillStyle='#f8f7f4';ctx.fillRect(69,141,155,14)
    ctx.fillStyle='#1c1b1d';ctx.fillRect(76,139,142,3)
    ctx.fillStyle='#6d6867';ctx.fillRect(76,142,142,1)
    ctx.globalCompositeOperation='source-atop'
  }
  const map=new T.CanvasTexture(sheet)
  map.colorSpace=texture.colorSpace;map.name=texture.name
  map.anisotropy=texture.anisotropy
  return map
}

const hardware=new T.MeshPhongMaterial({vertexColors:true,specular:0x282932,shininess:82})
hardware.name='Door seals and painted arches'
export function fitSesBody(root){
  const side=root.getObjectByName('side')
  if(!side?.material.map)return
  if(!sections.has(side.geometry)){
    const {g,shell}=pressing(side.geometry)
    const mat=new T.MeshStandardMaterial({vertexColors:true,color:0xffffff,
      map:vinyl(side.material.map),normalMap:side.material.normalMap,alphaTest:.52,
      roughness:.338,metalness:.042})
    mat.normalScale.set(.60,.60);mat.name='Sesfikile enamel paint'
    sections.set(side.geometry,{g,mat,trim:trim(shell)})
  }
  const entry=sections.get(side.geometry)
  side.material=entry.mat;side.geometry=entry.g
  const m=new T.Mesh(entry.trim,hardware)
  m.name='Door seals and sills';m.castShadow=m.receiveShadow=true
  root.add(m)
  for(const [name,opacity] of [['windshield',.53],['privacy',.55]]){
    const pane=root.getObjectByName(name)
    if(!pane)continue
    const original=pane.material,glass=original.clone()
    glass.onBeforeCompile=original.onBeforeCompile
    glass.customProgramCacheKey=original.customProgramCacheKey
    glass.color.setHex(name==='privacy'?0x768d88:0xabc0c6)
    glass.opacity=opacity;glass.name='Sesfikile '+name+' glass'
    pane.material=glass
  }
}
