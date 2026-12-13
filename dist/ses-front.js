// Short-nose, black-bumper 16-seater. Dimensions below are in metres
// in the H200 rig, with -Z looking down the road. Preserve the moving
// registration, turn signals and the rear half of every shared mesh.
import * as T from './three.module.js'
import {compact} from './device.js'
import {conceptImage} from './ses-source.js'
import {night} from './time.js'
import {lampPositions} from './lamp-positions.js'

const abs=new T.MeshPhongMaterial({vertexColors:true,shininess:30,specular:0x171717})
abs.name='Moulded ABS fascia'
// Recover the low-end texture lost to the WebGL filmic toe on dark plastic.
abs.color.setScalar(1.85)
// A broad highlight slides over the rounded ABS return. A narrower glint
// picks up the top bevel without mirroring the shopfront on matte plastic.
abs.onBeforeCompile=s=>{
  s.uniforms.fasciaDusk=night
  s.vertexShader='varying vec3 fasciaLocal;\n'+s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nfasciaLocal=position;')
  s.fragmentShader='varying vec3 fasciaLocal;uniform float fasciaDusk;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    float plasticLuma=dot(outgoingLight,vec3(.24,.68,.08));
    float absMask=smoothstep(.002,.028,diffuseColor.r);
    vec3 viewN=normalize(normal);
    float curve=smoothstep(.835,.889,abs(fasciaLocal.x));
    float spread=abs(viewN.x+.37*sign(fasciaLocal.x));
    float broad=curve*exp(-22.*spread*spread-6.*viewN.y*viewN.y);
    float edge=curve*exp(-81.*spread*spread-10.*pow(abs(viewN.y-.36),2.));
    vec3 shoulder=vec3(1.,.846,.724)*(.041*broad+.085*edge);
    outgoingLight=mix(outgoingLight,plasticLuma*vec3(1.,.984,.976),.83);
    outgoingLight+=absMask*(vec3(.0065,.0068,.0071)+shoulder)*(1.-.87*fasciaDusk);
    #include <opaque_fragment>
  `)
}
abs.customProgramCacheKey=()=>'ses-abs-3'

// Rectified landmarks on the unobstructed, near-side lamp in the approved
// 1344×858 image. Each column marks a fold in the two physical reflectors,
// including the curved tops of the buckets and the fluted side return.
const opticColumns=[
  [390,396,475],[394,400,469],[400,406,465],[407,412,462],
  [417,421,459],[429,432,457],[439,442,456],[452,454,455],
  [461,464,454],[468,470,453],[474,476,452],[480,482,451],
  [487,489,451],[493,495,450],[499,500,450],[506,506,449],
  [512,512,449],[518,517,449],[523,522,448],[528,527,448],
  [533,532,448],[538,537,448],[542,541,448],[545,544,448]]
function approvedLight(image){
  const map=new T.Texture(image)
  map.name='Ses’fikile reference reflectors'
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=compact?2:6
  map.needsUpdate=true
  const light=new T.MeshPhongMaterial({map,vertexColors:true,shininess:128,specular:0x363636})
  light.name='H200 reflector cells'
  light.onBeforeCompile=s=>{
    // The supplied image contains the polished reflector texture. Retain
    // its tonal detail in shadow, while leaving moving highlights intact.
    s.uniforms.bowlDusk=night
    s.fragmentShader='uniform float bowlDusk;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 varnish=diffuseColor.rgb*1.21;
      outgoingLight=mix(outgoingLight,varnish,.58*(1.-bowlDusk));
      #include <opaque_fragment>
    `)
  }
  light.customProgramCacheKey=()=>'ses-bowl-1'
  return light
}
// The wide centre grille and narrow corner lamps share a single blend
// into the shoulders. Move every layer together including the flashers.
function alignFront(batch){
  const p=batch.pos
  for(let i=0;i<p.length;i+=3){
    const x=Math.abs(p[i]),y=p[i+1]
    const dx=Math.min(x*.126,.063)*Math.max(0,Math.min(1,(.92-x)/.167))
    p[i]+=Math.sign(p[i])*dx*(y>.87&&x<.105&&p[i+2]<-2.631?0:1)
    const lift=Math.max(0,1-Math.abs(y-.756)/(y<.756?.105:.174))
    p[i+1]+=(.017+.008*Math.min(1,x/.93))*lift
  }
}
const cache=new WeakMap(),mounts=new WeakMap()
function plateCarrier(source){
  if(mounts.has(source))return mounts.get(source)
  const geo=source.clone(),p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(z< -2.665&&Math.abs(x)<.275&&y>.32&&y<.49)
      p.setXYZ(i,x*1.154,.388+1.16*(y-.402),z-.003)
  }
  geo.computeBoundingSphere()
  mounts.set(source,geo)
  return geo
}
const mix=(a,b,k)=>a+(b-a)*k, sq=x=>x*x
const dark=0x0b0c0d,slot=0x08090a,graphite=0x232325,steel=0xaaa9a4
const front=[0,0,-1]
class Batch{
  pos=[];n=[];rgb=[];ix=[];uv=[]
  face(a,b,c,d,col,axis=front,uv=null,normals=null){
    const i=this.pos.length/3
    const u=new T.Vector3().subVectors(new T.Vector3(...b),new T.Vector3(...a))
    const v=new T.Vector3().subVectors(new T.Vector3(...d),new T.Vector3(...a))
    const dir=u.cross(v).normalize()
    if(dir.dot(new T.Vector3(...axis))<0){
      dir.negate()
      this.ix.push(i,i+2,i+1,i,i+3,i+2)
    }else this.ix.push(i,i+1,i+2,i,i+2,i+3)
    const tone=new T.Color(col)
    this.pos.push(...a,...b,...c,...d)
    for(let k=0;k<4;k++){
      this.rgb.push(tone.r,tone.g,tone.b)
      if(normals)this.n.push(...normals[k])
      else this.n.push(dir.x,dir.y,dir.z)
    }
    if(uv)this.uv.push(...uv.flat())
  }
  // Join adjacent ruled sections. Depth and width of each section can
  // change independently, including the inward returns behind the lip.
  strip(points,tones,axis=front){
    let prev
    for(const row of points){
      if(prev)for(let k=0;k<row.length-1;k++)
        this.face(prev[k],row[k],row[k+1],prev[k+1],tones[k],axis)
      prev=row
    }
  }
  geometry(){
    const geo=new T.BufferGeometry()
    for(const [k,v] of Object.entries({position:this.pos,normal:this.n,color:this.rgb,uv:this.uv}))
      if(v.length)geo.setAttribute(k,new T.Float32BufferAttribute(v,k==='uv'?2:3))
    geo.setIndex(this.ix)
    geo.computeBoundingSphere()
    return geo
  }
}
const series=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i))
const crown=x=>-2.692+.064*x*x
// A rolled wing corner derived from the same section as the centre panel.
function bumper(batch){
  const point=(x,y,d=0)=>[x,y,crown(x)+d+.008*sq((y-.51)/.24)]
  function duct(x,y,w,h,openingX,openingY,width,height,rad,centre){
    // The flat outer patch is continuous across the top and bottom
    // mouldings. Each inward ring bevels the rounded socket a little more.
    const path=[]
    for(let k=0;k<4;k++){
      const sx=[1,1,-1,-1][k],sy=[-1,1,1,-1][k]
      const count=compact?2:4
      for(let j=0;j<=count;j++){
        const t=j/count,a=(k-1+t)*Math.PI*.5
        const outerX=x+w*sx*(1-.19*Math.max(0,k%2?t*2-1:1-t*2))
        const outerY=y+h*sy*(1-.19*Math.max(0,k%2?1-t*2:t*2-1))
        path.push([outerX,outerY,sx*(width-rad)+rad*Math.cos(a),sy*(height-rad)+rad*Math.sin(a)])
      }
      const segments=k%2?(centre?(compact?6:10):(compact?2:4)):3
      for(let j=1;j<segments;j++){
        const t=1-2*j/segments
        path.push([x+sx*w*(k%2?.81*t:1),y+sy*h*(k%2?1:.81*t),
          sx*(k%2?(width-rad)*t:width),sy*(k%2?height:(height-rad)*t)])
      }
    }
    let prior
    for(const [ox,oy,dx,dy] of [...path,path[0]]){
      // The upper edge of the centre intake is wider than its base.
      const ax=openingX+dx*(centre?1+dy*.43:1),ay=openingY+dy
      const inner=(inset,d)=>point(ax-dx*inset/width+(!centre?Math.sign(x)*d*.24:0),ay-dy*inset/height,d)
      const row=[point(ox,oy),inner(0,0),inner(.005,.001),inner(.011,.005),
        inner(.017,.016),inner(.025,.051),inner(.029,.057)]
      if(prior){
        const band=dy<0?0x464447:0x171719
        const tones=[graphite,0x242323,band,dy<0?0x353435:0x171819,dy<0?0x202022:0x0c0d0f,dark]
        for(let k=0;k<tones.length;k++)
          batch.face(prior[k],row[k],row[k+1],prior[k+1],tones[k],
            k===0?front:[-dx/width,-dy/height,-1],null,
            k===0?[prior[0],row[0],row[1],prior[1]].map(([x,y])=>[.128*x,.28*(y-.51),-1]):null)
        const mid=point(openingX,openingY,.058)
        batch.face(prior.at(-1),row.at(-1),mid,mid,slot)
      }
      prior=row
    }
    if(!centre){
      // Deep dark back panel. The long fluted cap is chamfered inboard.
      const back=(u,v)=>point(x+u*width,y-.06+v*height,.07)
      batch.face(back(-1,-1),back(1,-1),back(1,1),back(-1,1),dark)
    }
    const fins=centre?4:8
    for(let k=0;k<fins;k++){
      const py=openingY+(k/(fins-1)-.5)*(height-.04)*2
      const span=(width-(centre?.018:.029))*(centre?1+(py-openingY)*.43:1)
      const row=series(centre?(compact?3:7):1,t=>{
        const px=openingX+(2*t-1)*span+(centre?0:Math.sign(x)*.012)
        const d=centre?.022:.043
        return [point(px,py-.005,d+.011),point(px,py-.002,d+.001),point(px,py+.002,d),point(px,py+.005,d+.011)]
      })
      batch.strip(row,[0x101112,0x191a1c,0x252628])
    }
    if(centre)for(const px of [-.332,-.177,0,.177,.332]){
      const strip=(x,y)=>point(x,openingY+y,.042)
      batch.face(strip(px-.004,-.08),strip(px+.004,-.08),strip(px+.004,.08),strip(px-.004,.08),0x171718)
    }
  }
  duct(0,.517,.578,.205,0,.55,.487,.101,.029,true)
  for(const s of [-1,1])duct(.710*s,.517,.132,.205,.719*s,.454,.115,.103,.026,false)
  // The grille and vent surrounds share their upper and lower ledges
  // with a continuous quarter-round return to the wheel arch.
  const levels=[[.26,.056,0x101113],[.273,.024,0x171819],[.287,.011,0x1a1a1b],
    [.312,.006,graphite],[.34,.006,graphite],[.57,.006,graphite],
    [.596,.006,0x2a2826],[.61,.006,0x211f20],[.624,.006,graphite],[.722,.006,0x292a2b],[.737,.008,0x303134],
    [.746,.014,0x252629],[.754,.038,0x121314],[.762,.085,dark]]
  for(const s of [-1,1]){
    const rows=series(compact?6:10,t=>levels.map(([y,d])=>point(.842*s*t,y,y===.312||y===.722?0:d-.006)))
    for(let i=1;i<rows.length;i++)for(let j=0;j<levels.length-1;j++){
      if(j>=3&&j<=8)continue
      const a=rows[i-1],b=rows[i]
      batch.face(a[j],b[j],b[j+1],a[j+1],levels[j][2])
    }
    // The lower edge falls away into the black air dam.
    batch.strip(series(8,t=>{
      const x=s*t*.742
      const y=.271+.024*Math.max(0,(t-.77)/.23)
      return [point(x,y,.025),point(x,y+.009,.012),point(x,y+.018,.01)]
    }),[0x0f1011,0x1b1b1c])
    // A swept chamfer links each blanking plug to the lower lip.
    const contour=[[.606,.378,.002],[.614,.356,-.002],[.633,.339,-.002],
      [.67,.315,-.003],[.714,.306,-.003],[.813,.306,-.003],[.842,.307,-.003]]
    batch.strip(contour.map(([x,y,d])=>[point(s*x,y-.019,d+.005),point(s*x,y,d),point(s*x,y+.005,d+.002)]),
      [0x161718,0x353639])
    const corner=t=>levels.map(([y,d])=>{
      const dx=d-.006,arc=t*Math.PI*.5
      return [s*(.842+(.115-dx*.7+.0018*Math.tanh((y-.603)*120))*Math.sin(arc)),y,
        point(.842,y,dx)[2]+(.151-dx)*(1-Math.cos(arc))+.014*Math.sin(arc)]
    })
    let prior=corner(0)
    for(let i=1;i<=12;i++){
      const row=i<=9?corner(i/9):corner(1).map(([x,y,z])=>[x-s*[.001,.004,.017][i-10],y,[-2.403,-2.376,-2.370][i-10]])
      const angle=Math.min(1,(i-.5)/9)*Math.PI*.5
      const bend=(j,k)=>{
        const y=levels[k][0]
        const a=Math.min(1,j/9)*Math.PI*.467+.103
        return [s*Math.sin(a),y<.287?-.75:y<.34?-.16:y>=.74?.81:y>.71?.21:y===.61?-.16:(y-.51)*.27,-Math.cos(a)]
      }
      for(let k=0;k<levels.length-1;k++)
        batch.face(prior[k],row[k],row[k+1],prior[k+1],i===12?dark:levels[k][2],[s*Math.sin(angle),0,-Math.cos(angle)],null,
          i===12?null:[bend(i-1,k),bend(i,k),bend(i,k+1),bend(i-1,k+1)])
      prior=row
    }
  }
}

function grille(b){
  const face=(x,y,d)=>[x,y,-2.65+.061*x*x+d]
  const edge=y=>.501+.102*(y-.757)+.023*Math.max(0,(y-.918)/.094)
  const rib=(y,h,d,tones,width=edge(y))=>{
    const rows=series(compact?6:10,t=>{
      const x=(2*t-1)*width
      return [face(x,y,d+.016),face(x,y+.003,d+.005),face(x,y+h-.004,d),face(x,y+h,d+.008)]
    })
    b.strip(rows,tones)
  }
  // Cooling channels set in shadow behind the horizontal bars.
  for(const y of [.759,.895]){
    const end=y===.759?.895:1.012
    b.strip(series(compact?6:10,t=>{
      const u=2*t-1
      return [face(u*edge(y),y,.041),face(u*edge(end),end,.041)]
    }),[0x070809])
    for(let i=-6;i<=6;i++){
      const x=i*.072
      b.face(face(x-.004,y,.031),face(x+.003,y,.031),face(x+.003,end,.031),face(x-.004,end,.031),0x131417)
    }
  }
  rib(.749,.035,-.001,[0x131416,graphite,0x36383a])
  rib(.818,.009,.023,[dark,0x151617,0x262729])
  rib(.853,.062,.002,[0x111213,0x33312e,0x464442])
  rib(.919,.009,.016,[dark,0x131314,0x222425])
  rib(.978,.016,.016,[dark,0x17181a,0x262728],.555)
  // Underside of the painted nose above the upper radiator slot.
  b.strip(series(compact?6:10,t=>{
    const x=(2*t-1)*.555
    return [face(x,.997,.039),face(x,.997,.006),face(x,1.001,.004)]
  }),[0x141418,0x202123])
  // The black boss bridges both grille openings behind the badge.
  const count=compact?20:36
  b.strip(series(count,t=>{
    const x=Math.cos(Math.PI*2*t),y=Math.sin(Math.PI*2*t)
    return [[x*.099,.947+y*.071,-2.632],[x*.096,.947+y*.068,-2.657],
      [x*.09,.947+y*.064,-2.661],[0,.947,-2.661]]
  }),[dark,0x191a19,0x09090a])
  for(const s of [-1,1]){
    const x=s*.424
    for(const h of [.782,.921]){
      const top=h+.075
      b.face(face(x,h,.019),face(x+s*.083,h,.01),face(x+s*.099,top,.01),face(x+s*.024,top,.019),0x202123)
    }
  }
}

// The two reflector buckets sit behind a common clear cover. Reuse the
// optical artwork on the interior facets, the black seal stays outside.
function headlights(body,metal,cells,cover,flash,s,picture){
  // X, fore/aft station, sampled X in the light atlas, local normal.
  const sections=[
    [.476,-2.641,.475,0],[.49,-2.641,.492,.025],[.515,-2.641,.517,.03],[.54,-2.64,.546,.04],
    [.581,-2.639,.588,.05],[.62,-2.637,.624,.055],[.651,-2.635,.65,.06],
    [.69,-2.632,.681,.075],[.721,-2.63,.709,.09],[.735,-2.628,.728,.11],
    [.763,-2.625,.751,.12],[.796,-2.621,.781,.18],[.824,-2.615,.812,.23],
    [.854,-2.606,.837,.36],[.882,-2.592,.862,.53],[.902,-2.577,.874,.72],
    [.922,-2.555,.889,.92],[.938,-2.526,.9,1.14],[.946,-2.497,.906,1.36],
    [.95,-2.46,.911,1.51],[.95,-2.431,.915,1.57],[.951,-2.405,.923,1.57],
    [.95,-2.39,.928,1.57],[.947,-2.379,.931,1.57]]
  const samples=compact?[0,.09,.28,.52,.73,.9,1]:[0,.04,.10,.18,.25,.34,.45,.52,.59,.69,.78,.88,.96,1]
  const at=(i,t,d)=>{
    const [x,z,,a]=sections[i]
    const lift=.028*t+.031*Math.pow(Math.max(0,(t-.64)/.36),3)
    const y=mix(.761,1.044+.024*i/23,t)+.011*i/23-.041*Math.exp(-i*.5)*t
    const X=x+lift*Math.max(0,(.72-x)/.244)-.007*t*t*Math.max(0,x-.87)/.08
      +.028*Math.min(1,Math.max(0,(.88-x)/.145))
    return [s*(X+d*Math.sin(a)),y,z+(.026*t+.009*t*t)*Math.min(1,(23-i)/6)-d*Math.cos(a)]
  }
  const dir=i=>[s*Math.sin(sections[i][3]),0,-Math.cos(sections[i][3])]
  const uv=(i,t)=>{
    if(picture){
      const [bottom,top,height]=opticColumns[i]
      const x=mix(bottom,top,t),y=mix(547.5-i*.036,height,t)
      return [x/1344,1-y/858]
    }
    const x=sections[i][2]+.064*Math.max(0,t-.4)*Math.max(0,(.72-sections[i][2])/.244)
    return [(s*x+3.15)/4.2,(mix(.776,1.031,t)-.09)/2.23]
  }
  const concavity=(i,t)=>{
    const x=sections[i][2],cx=i<9?.607:.812
    return Math.max(0,1-sq((x-cx)/(i<9?.13:.106))-sq((t-.501)/.492))
  }
  const cup=(i,t)=>at(i,t,-.003-(i<9?.024:.015)*concavity(i,t))
  const lens=(i,t)=>at(i,t,.004+.012*Math.sin(t*Math.PI)*Math.sin(i*Math.PI/23))
  const lensNormal=(i,t)=>{
    const a=sections[i][3]-.046*Math.cos(i*Math.PI/23)*Math.sin(t*Math.PI)
    return [s*Math.sin(a),.1-.143*Math.cos(t*Math.PI)*Math.sin(i*Math.PI/23),-Math.cos(a)]
  }
  for(let i=0;i<sections.length-1;i++){
    const normal=dir(i)
    for(let j=1;j<samples.length;j++){
      const a=samples[j-1],b=samples[j]
      const corners=[[i,a],[i+1,a],[i+1,b],[i,b]]
      cells.face(...corners.map(([k,t])=>cup(k,t)),0xffffff,normal,corners.map(([k,t])=>uv(k,t)))
      // Retain the night material and centre its beam on the main bowl.
      cover.face(...corners.map(([k,t])=>lens(k,t)),i<9?0xeaf3fe:0xffdb99,normal,
        corners.map(([k,t])=>[i<9?k/9:(k-9)/14,t]),corners.map(([k,t])=>lensNormal(k,t)))
    }
    for(const t of [0,1]){
      const f=t?1:-1
      const ring=(k,offset,d)=>at(k,t+offset*f,d)
      body.strip([i,i+1].map(k=>[ring(k,.026,-.05),ring(k,.023,.002),ring(k,0,.006)]),
        [0x181919,0x262628],normal)
      metal.strip([i,i+1].map(k=>[ring(k,0,.005),ring(k,-.014,.003),ring(k,-.02,-.013)]),
        [t?0x626266:0xdddeda,t?steel:0x66676c],normal)
    }
  }
  // Close the curved underside of the lamp all the way into the
  // bumper ledge, so the painted quarter cannot show through its seal.
  for(let i=8;i<23;i++){
    const bottom=k=>{
      const a=at(k,0,.001),b=at(k,0,.002),c=at(k,0,-.003)
      b[1]-=.013
      c[1]=.737
      return [a,b,c]
    }
    body.strip([bottom(i),bottom(i+1)],[rubber,graphite],dir(i))
  }
  // Place the working turn bulb inside the clear shell. The same mesh
  // is driven by the hazard switch and still contains the rear lenses.
  for(let k=10;k<17;k++){
    const extent=.21-.011*sq(k-13)
    const q=(i,t)=>at(i,.49+t*extent,.001)
    flash.face(q(k,-1),q(k+1,-1),q(k+1,1),q(k,1),0xff941d,dir(k))
  }
  // End caps seal against the painted quarter and the grille uprights.
  for(const i of [0,23]){
    const f=i===0?-1:1
    const end=(t,k,d)=>{
      const p=at(i,t,d);p[i===0?0:2]+=k*f*(i===0?s:1)
      return p
    }
    body.strip(samples.map(t=>[end(t,.012,-.057),end(t,.009,0),end(t,0,.006),end(t,-.003,-.012)]),
      [dark,rubber,0x38383a],dir(i))
  }
  if(picture){
    // The amber bulb and prismatic grooves already exist on the supplied
    // reflector. Polish just the divider and edge of the two bezels here.
    metal.strip(samples.map(t=>{
      const v=at(9,t,.001)
      return [[v[0]-s*.005,v[1],v[2]+.005],v,[v[0]+s*.003,v[1],v[2]+.005]]
    }),[0x76716a,0xd0c9bd])
    return
  }
  // Narrow polished facets pick up separate highlights as the two
  // curved reflectors rotate past the forecourt light.
  for(const [lo,hi] of [[2,8],[10,15]]){
    for(let i=lo;i<hi;i++){
      const t=Math.abs(i-(lo+hi-1)/2)/(hi-lo)
      const foot=.135+.43*t*t,head=.78-.31*t*t
      for(const j of [foot,head]){
        const ray=(k,v)=>at(k,v,-.002-.028*concavity(k,v))
        metal.face(ray(i,j),ray(i+1,j+.032),ray(i+1,j+.043),ray(i,j+.006),
          j<.5?0xf1f0eb:0xbdbab8,dir(i))
      }
    }
  }
  // A vertical prism divides the long/short-beam reflector and amber
  // indicator well, with a rolled silver crown along the leading edge.
  metal.strip(samples.map(t=>[[8,-.01],[9,.002],[9,-.01]].map(([k,d])=>at(k,t,d))),[0x858688,0xe4e5e7])
  for(const i of [5,12]){
    const [x,z,,a]=sections[i]
    const lamp=(r,phi,d)=>{
      const rad=(i===5?.014:.015)*r
      return [s*(x+.028*Math.min(1,Math.max(0,(.88-x)/.145))+rad*Math.cos(phi)*Math.cos(a)+d*Math.sin(a)),
        .906+rad*.88*Math.sin(phi),z+rad*Math.cos(phi)*Math.sin(a)+.016-d*Math.cos(a)]
    }
    const count=compact?10:16
    for(let j=0;j<count;j++){
      const a=j*Math.PI*2/count,b=(j+1)*Math.PI*2/count
      metal.strip([a,b].map(k=>[lamp(1.1,k,-.027),lamp(.84,k,-.016),lamp(.51,k,-.013)]),
        [j<count/2?0xf2f0e9:0x555259,i===5?0x838480:0xc07527],dir(i))
      const centre=lamp(0,a,-.014)
      metal.face(lamp(.51,a,-.015),lamp(.51,b,-.015),centre,centre,i===5?0x34353a:0xdb892a,dir(i))
    }
  }
  // Transverse and vertical flutes in the indicator return. The small
  // variation of each rib's normal catches passing highlights in turn.
  const flutes=compact?6:10
  for(let j=1;j<=flutes;j++){
    const t=j/(flutes+1)
    const row=series(6,(_,k)=>[at(17+k,t,.001),at(17+k,t+.012,.003)])
    metal.strip(row,[j%3?0xb4b3ae:0xd3d2cf],dir(19))
  }
  for(let i=18;i<23;i+=2){
    const row=samples.map(t=>{
      const p=at(i,t,.002)
      return [p,[p[0]+s*.001,p[1],p[2]+.003]]
    })
    metal.strip(row,[0xd2d3d4],dir(19))
  }
}
const rubber=0x18191b

function append(original,part,keep){
  const src=original.attributes,ix=original.index.array,p=src.position
  const n=part.pos.length/3
  for(let i=0;i<p.count;i++){
    part.pos.push(p.getX(i),p.getY(i),p.getZ(i))
    part.n.push(src.normal.getX(i),src.normal.getY(i),src.normal.getZ(i))
    part.rgb.push(src.color.getX(i),src.color.getY(i),src.color.getZ(i))
    if(src.uv)part.uv.push(src.uv.getX(i),src.uv.getY(i))
  }
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],d=ix[i+2]
    if(keep(p.getX(a),p.getY(a),p.getZ(a)))part.ix.push(a+n,b+n,d+n)
  }
  return part.geometry()
}
function build(root,shell){
  const body=new Batch(),metal=new Batch(),cells=new Batch(),cover=new Batch(),flash=new Batch()
  bumper(body)
  grille(body)
  const picture=conceptImage()
  for(const s of [-1,1])headlights(body,metal,cells,cover,flash,s,picture)
  for(const part of [body,metal,cells,cover,flash])alignFront(part)
  const src=shell.geometry
  const skin=src.clone(),p=skin.attributes.position
  // Retain the upper panel and the original cap UVs. Push the donor
  // surfaces inside the new sockets, leaving the shared side seam intact.
  for(let i=0;i<p.count;i++){
    const x=Math.abs(p.getX(i)),z=p.getZ(i),y=p.getY(i)
    if(z>0)continue
    // Keep the bonnet highlight out of the inspector sticker in the
    // donor texture where the end panel rolls into the driver's door.
    if(y>1.057&&y<1.322&&x>.875)
      skin.attributes.uv.setX(i,(3.15+Math.sign(p.getX(i))*.86)/4.2)
    if(y>1.056)continue
    const width=Math.min(1,Math.max(0,(.94-x)/.043))
    const v=Math.max(0,Math.min(1,(1.032-y)/.043))
    if(y>.94)skin.attributes.uv.setY(i,(1.086-.09)/2.23)
    if(y>1.031&&y<1.057&&x<.61)p.setZ(i,z-(x<.46?.019:.004))
    else p.setZ(i,z+.105*width*v)
  }
  const badge=root.getObjectByName('Polished badges and grille').geometry.clone()
  const q=badge.attributes.position
  for(let i=0;i<q.count;i++){
    const x=q.getX(i),y=q.getY(i),z=q.getZ(i)
    if(z< -2.665&&Math.abs(x)<.275&&y>.32&&y<.49)
      q.setXYZ(i,x*1.154,.388+1.16*(y-.402),z-.003)
    if(z<0&&Math.abs(x)<.11&&y>.885&&y<1.038){
      // The badge sits on a raised, slightly convex enamel pad.
      q.setXYZ(i,x*.965,.95+(y-.963)*1.106,z-.054)
      const rgb=badge.attributes.color
      if(rgb.getX(i)>.06)rgb.setXYZ(i,rgb.getX(i)*1.15,rgb.getY(i)*1.03,rgb.getZ(i)*.89)
    }
  }
  const light=picture?approvedLight(picture):new T.MeshPhongMaterial({
    name:'Faceted reflector cells',map:shell.material.map,vertexColors:true,
    shininess:122,specular:0x444442,color:new T.Color(1.25,1.24,1.19)
  })
  return {
    rear:skin,
    'Polished badges and grille':append(badge,metal,()=>true),
    'Wing mirrors and quarter lights':append(root.getObjectByName('Wing mirrors and quarter lights').geometry,new Batch(),(x,y)=>y>1.1),
    indicators:append(root.getObjectByName('indicators').geometry,flash,(x,y,z)=>z>0),
    'Lamp covers':append(root.getObjectByName('Lamp covers').geometry,cover,(x,y,z)=>z>0),
    'Grille louvres':body.geometry(),
    cells:cells.geometry(),light
  }
}

export function fitSesFront(root){
  const shell=root.getObjectByName('rear')
  if(!shell?.material.map||root.getObjectByName('Twin headlamp reflectors'))return
  for(const id of ['indicators','Wing mirrors and quarter lights','Polished badges and grille','Lamp covers','Grille louvres']){
    if(!root.getObjectByName(id))return
  }
  if(!cache.has(shell.geometry))cache.set(shell.geometry,build(root,shell))
  const parts=cache.get(shell.geometry)
  for(const mesh of root.children){
    if(mesh.name==='registration'||mesh.name==='trim')mesh.geometry=plateCarrier(mesh.geometry)
    if(!Object.hasOwn(parts,mesh.name))continue
    mesh.geometry=parts[mesh.name]
    if(mesh.name==='Grille louvres')mesh.material=abs
  }
  const lamps=new T.Mesh(parts.cells,parts.light)
  lamps.name='Twin headlamp reflectors'
  lamps.receiveShadow=true
  root.add(lamps)
  lampPositions.taxi[0]=.71
  lampPositions.taxi[1]=.908
  lampPositions.taxi[2]=-2.653
}
