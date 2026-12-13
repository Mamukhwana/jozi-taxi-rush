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
    const crease=.0065*smooth(y,.45,.492)*(1-smooth(y,.508,.568))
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
        const tone=.81+.18*smooth(y,.25,.87)-.066*smooth(y,1.945,2.25)
        C.push(tone,tone*.988,tone*.959)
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
      sweep(arc,[[-.006,.008],[.001,.014],[.011,.015],[.019,.011],[.035,.003],[.054,-.003]],
        [0x272629,0x9a9591,0xd8d1c9,0xefece9,0xe3dfd9])
    }
    sweep(line(-1.014,1.12,.31),[[-.022,.001],[-.014,.014],[-.008,.016],[0,.016],[.005,.012],[.011,.003]],
      [0x26242a,0x69676b,0xdad5ce,0xfbfaf6,0xe0dbd5])
    sweep(line(-1.703,2.281,2.04),[[-.005,-.003],[0,.006],[.007,.008],[.014,.003],[.018,-.002]],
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
      sweep(line(.508,1.93,1.068),[[-.021,0],[-.017,.004],[-.009,.005],[.005,.005],[.011,.009],[.021,-.001]],
        [0x706e6e,0xd7d0c9,0x17171c,0x777674,0xf6f2e8])
      const grip=[[1.148,.001],[1.151,.011],[1.162,.032],[1.175,.037],[1.245,.037],[1.26,.027],[1.269,.003]]
      const path=grip.map(([y,d])=>[-1.06,y,1,0])
      for(let i=1;i<grip.length;i++){
        const section=[[-.025,-.019],[-.019,-.003],[-.01,0],[.012,0],[.018,-.004],[.024,-.02]]
        const Q=(j,k)=>side(path[j][0]+section[k][0],grip[j][0],grip[j][1]+section[k][1])
        for(let k=1;k<section.length;k++)quad(Q(i-1,k-1),Q(i-1,k),Q(i,k),Q(i,k-1),s,[0,0x141519,0x393939,0x1c1d21,0x27292d,0x19191a][k])
      }
    }
    // End cap of the driver's door and soft reveal below the glass.
    sweep(line(-2.194,-1.244,1.266),[[-.003,.001],[.001,.008],[.012,.008],[.022,.002]],[0x101015,0x15171b,0x535555])
  }
  const g=new T.BufferGeometry()
  for(const [name,arr] of Object.entries({position:pts,normal:norm,color:rgb}))g.setAttribute(name,new T.Float32BufferAttribute(arr,3))
  g.setIndex(ix);g.computeBoundingSphere()
  return g
}

// Draw the individual cut-vinyl ribbons in the livery UVs. The wave
// tapers ahead of the rear wheel and follows both halves of the slider.
// Source-atop leaves the wheel cut-outs and the moving panel mask intact.
function vinyl(texture){
  const img=texture.image
  if(!img?.width||typeof document==='undefined')return texture
  const sheet=document.createElement('canvas')
  sheet.width=img.width;sheet.height=img.height
  const ctx=sheet.getContext('2d')
  if(!ctx?.bezierCurveTo)return texture
  ctx.drawImage(img,0,0)
  ctx.globalCompositeOperation='source-atop'
  const ribbon=(colour,x,y,...curves)=>{
    ctx.fillStyle=colour;ctx.beginPath();ctx.moveTo(x,y)
    for(const c of curves)c.length===2?ctx.lineTo(...c):ctx.bezierCurveTo(...c)
    ctx.closePath();ctx.fill()
  }
  for(const panel of [0,1]){
    ctx.setTransform(sheet.width/800,0,0,sheet.height/646,0,panel*sheet.height/2)
    // Match the return on the corner lamp to its moulded housing.
    ctx.fillStyle='#f4f4f3';ctx.fillRect(757,242,43,19)
    const base=ctx.createLinearGradient(0,185,0,248)
    for(const [a,b] of [[0,'#f3f3f0'],[.49,'#fafaf8'],[.83,'#f2f2f1'],[1,'#efefed']])base.addColorStop(a,b)
    ctx.fillStyle=base;ctx.fillRect(76,187,570,58)
    ctx.fillRect(58,185,22,40)
    const blue='#142656',red='#ba0d1c',green='#006243',white='#fafaf7'
    ribbon(red,68,188,[112,202,133,186,181,198],[229,207,244,222,310,221],
      [268,229,230,221,192,213],[146,201,130,213,100,213])
    ribbon(blue,143,197,[172,174,224,206,274,206],[241,209,184,194,175,194],
      [226,193,268,213,312,214],[239,217,201,185,143,197])
    ribbon(red,191,200,[327,257,360,183,460,191],[499,191,543,196,588,203],
      [487,193,453,193,400,211],[341,234,279,245,191,200])
    ribbon(white,291,228,[366,224,390,193,455,193],[382,197,373,228,291,228])
    ribbon(green,73,243,[173,164,206,235,302,232],[415,228,383,178,602,208],
      [394,189,429,237,303,238],[199,240,195,196,116,228])
    ribbon(blue,99,244,[136,218,176,210,209,219],[151,216,158,235,99,244])
    ribbon(blue,237,231,[369,263,402,212,487,207],[537,205,574,208,624,211],
      [447,201,401,271,237,231])
    ribbon(white,99,230,[134,205,162,186,189,194],[151,194,152,208,138,218],[126,226,117,228,99,230])
    ribbon(green,58,185,[134,205],[143,211],[70,245])
    ribbon('#ffb31b',58,185,[112,211.5],[62,240])
    ribbon('#101018',58,188,[105,211.5],[58,237])
    // Door shut-lines pass through the vinyl.
    ctx.fillStyle='rgba(27,25,24,.67)'
    for(const x of [86.5,231,472])ctx.fillRect(x,187,.97,58)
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
  for(const [name,opacity] of [['windshield',.44],['privacy',.505]]){
    const pane=root.getObjectByName(name)
    if(!pane)continue
    const original=pane.material,glass=original.clone()
    glass.onBeforeCompile=original.onBeforeCompile
    glass.customProgramCacheKey=original.customProgramCacheKey
    glass.opacity=opacity;glass.name='Sesfikile '+name+' glass'
    pane.material=glass
  }
}
