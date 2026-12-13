// Jozi Taxi Rush • Original South African E170 Quest-inspired saloon.
// Datum in metres from the 2020 SA model sheet: 4620 × 1775 × 1465,
// front axle -1.380, rear +1.320, wheelbase 2.700. The texture is
// independently drawn. Its alpha channel masks out the painted metal.
import * as T from './three.module.js'
const sky={value:null},reflections={value:null}
const colours=new Map(),plateGeometries=[]
let pending,texture,levels,plates,lampMat
export function setQuestEnvironment(panorama,cube){
  sky.value=panorama;reflections.value=cube
}
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n))
const mix=(a,b,t)=>a+(b-a)*t
const ink=(n)=>[32+n*65,987]
const BODY=ink(0),UNDER=ink(1),TRIM=ink(2),CHROME=ink(3),RUBBER=ink(4),SHINE=ink(5),MIRROR=ink(6),SEAM=ink(7),STEEL=ink(8)
function atlas(im){
  const c=document.createElement('canvas')
  c.width=2048;c.height=1024
  const ctx=c.getContext('2d')
  ctx.drawImage(im,0,0,2048,1024)
  const chips=['rgba(249,250,253,.45)','#121315','#20262a','#afbac1','#191b1d','#f5f7fa','#455366','#343b40','#525960','#828a8d']
  chips.forEach((col,i)=>{ctx.clearRect(i*65,956,64,64);ctx.fillStyle=col;ctx.fillRect(i*65,956,64,64)})
  // An unoccupied strip above the tailgate artwork is the bonnet chart.
  // Keep opacity at the same coverage as the original neutral paint.
  const cols=ctx.createLinearGradient(670,0,1340,0)
  ;[[0,'#c7c8cb'],[.049,'#ecedef'],[.084,'#c4c6c9'],[.11,'#fcfcff'],[.19,'#ededef'],[.5,'#dadce0'],[.81,'#ededef'],[.89,'#fcfcff'],[.916,'#c4c6c9'],[.951,'#ecedef'],[1,'#c7c8cb']].forEach(([t,c])=>cols.addColorStop(t,c))
  ctx.clearRect(666,477,685,65)
  ctx.save();ctx.globalAlpha=.45;ctx.fillStyle=cols;ctx.fillRect(666,477,685,65);ctx.restore()
  // The grille surrounds and front lamp assembly have alternating
  // metallic and dark surfaces. Draw through the actual UVs.
  for(let s of [-1,1]){
    ctx.save();ctx.translate(342,718);ctx.scale(s,1)
    for(const [x,y,r] of [[147,-14,18],[195,-23,16],[241,-34,13]]){
      const lens=ctx.createRadialGradient(x,y+4,1,x,y,r)
      lens.addColorStop(0,'#060b16');lens.addColorStop(.64,'#344256')
      lens.addColorStop(.72,'#171c28');lens.addColorStop(.82,'#818c93');lens.addColorStop(1,'#f5fafee9')
      ctx.fillStyle=lens;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
      ctx.fillStyle='#f8f8f8';ctx.beginPath();ctx.ellipse(x-4,y-6,r*.54,2,-.16,0,Math.PI*2);ctx.fill()
      ctx.fillStyle='#aebbd1';ctx.fillRect(x-7,y+6,15,2)
    }
    ctx.restore()
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}
export function preloadQuest(){
  return pending??=(async()=>{
    if(typeof Image==='undefined')return
    const url=new URL('./quest.webp',import.meta.url),img=new Image()
    const ok=await new Promise(resolve=>{
      img.onload=()=>resolve(true);img.onerror=()=>resolve(false)
      img.src=url.protocol==='file:'?decodeURIComponent(url.pathname):url.href
    })
    if(!ok)return
    texture=atlas(img)
    plates=plateMaterial()
    lampMat=new T.MeshBasicMaterial({color:0xff240c,side:T.DoubleSide})
    lampMat.color.multiplyScalar(1.88)
    levels=[0,1,2].map(build)
  })()
}
class Geometry {
  constructor(){this.v=[];this.uv=[];this.ix=[]}
  // Indexed grids retain the smooth transitions across the rolled shoulders.
  grid(arr,mapping,flip=false){
    const n=arr[0].length,start=this.v.length/3
    for(let i=0;i<arr.length;i++)for(let j=0;j<n;j++){
      const v=arr[i][j],idx=start+n*i+j
      const [u,w]=typeof mapping==='function'?mapping(v,i,j):mapping
      this.v.push(...v);this.uv.push(u/2048,1-w/1024)
      if(!i||!j)continue
      const a=idx-n-1,b=idx-1,c=idx,d=idx-n
      if(flip)this.ix.push(a,d,c,a,c,b)
      else this.ix.push(a,b,c,a,c,d)
    }
  }
  quad(a,b,c,d,chip){this.grid([[a,d],[b,c]],chip)}
  box(x,y,z,w,h,d,chip){
    let x0=x-w*.5,x1=x+w*.5,y0=y-h*.5,y1=y+h*.5,z0=z-d*.5,z1=z+d*.5
    const a=[x0,y0,z1],b=[x1,y0,z1],c=[x1,y1,z1],e=[x0,y1,z1],f=[x0,y0,z0],g=[x1,y0,z0],h1=[x1,y1,z0],i=[x0,y1,z0]
    this.quad(a,b,c,e,chip);this.quad(g,f,i,h1,chip);this.quad(f,a,e,i,chip)
    this.quad(b,g,h1,c,chip);this.quad(e,c,h1,i,chip);this.quad(f,g,b,a,chip)
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.v,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setIndex(this.ix);g.computeVertexNormals();g.computeBoundingSphere()
    // Different texture projections meet on the wing returns. Weld only
    // their normals, leaving the edges of the lamp artwork independent.
    const normals=g.attributes.normal,joins=new Map()
    for(let i=0;i<this.v.length;i+=3){
      const x=this.v[i],y=this.v[i+1],z=this.v[i+2]
      if((z!==-2.070&&z!==2.103)||y<.283||Math.abs(x)<.709)continue
      const k=x+','+y+','+z
      if(!joins.has(k))joins.set(k,[])
      joins.get(k).push(i/3)
    }
    for(let indices of joins.values()){
      if(indices.length!==2)continue
      const avg=new T.Vector3()
      for(let id of indices)avg.add(new T.Vector3().fromBufferAttribute(normals,id))
      avg.normalize()
      for(let id of indices)normals.setXYZ(id,avg.x,avg.y,avg.z)
    }
    return g
  }
}
function sample(points,z){
  let i=0
  while(i<points.length-2&&z>points[i+1][0])i++
  const a=points[i],b=points[i+1],t=clamp((z-a[0])/(b[0]-a[0]),0,1)
  return a.map((v,j)=>mix(v,b[j],t))
}
// Longitudinal stations. The quarter window and sill heights come from
// the side elevation, not a generic elliptical cabin.
// z, roof centre, roof edge, gutter x at edge, centreline sweep, body half-width
const roof=[
  [-2.070,.756,.803,.771,-.165,.817],
  [-1.990,.797,.838,.766,-.147,.844],
  [-1.808,.851,.884,.768,-.111,.870],
  [-1.580,.897,.902,.792,-.095,.882],
  [-1.380,.931,.924,.794,-.111,.8875],
  [-1.160,.976,.955,.803,-.126,.877],
  [-1.045,1.002,.969,.81,-.124,.873],
  [ -.861,1.125,1.054,.773,-.116,.872],
  [ -.582,1.301,1.233,.700,-.062,.871],
  [ -.388,1.386,1.324,.659,-.039,.870],
  [ -.265,1.421,1.372,.644,-.023,.869],
  [ -.137,1.440,1.402,.637,-.018,.867],
  [  .104,1.460,1.428,.638,0,.867],
  [  .338,1.465,1.433,.641,0,.868],
  [  .535,1.455,1.421,.648,.02,.872],
  [  .754,1.422,1.391,.667,.044,.876],
  [  .955,1.38,1.321,.691,.061,.879],
  [ 1.125,1.310,1.246,.728,.069,.885],
  [ 1.320,1.225,1.161,.774,.061,.8875],
  [ 1.565,1.118,1.112,.817,.055,.878],
  [ 1.697,1.083,1.079,.817,.057,.873],
  [ 1.880,1.071,1.067,.79,.071,.871],
  [ 2.035,1.069,1.061,.773,.133,.854],
  [ 2.103,1.059,1.032,.762,.14,.841]
]
const f=-1.38,a=1.32
function strip(z,side,detail){
  const [,top,shoulder,w0,sweep,w]=sample(roof,z)
  const axle=z>0?a:f,offset=z-axle,ad=Math.abs(offset)
  const arch=ad<.373?.318+Math.sqrt(Math.max(0,.373*.373-offset*offset)):0
  const fw=clamp(1-ad/.524,0,1)
  // Keep the belt above the shoulder bead through the front lamp wrap.
  // An inverted UV strip here made the indicator repeat over the wing.
  const ridge=Math.min(.916+.043*z,shoulder-.047)
  const belt=Math.max(ridge+.022,Math.min(shoulder-.021,.985+.052*z))
  const lower=.213+Math.max(0,z-1.7)*.2+Math.max(0,-z-1.82)*.025
  const y=arch||lower
  const verts=[]
  function vertex(x,yy){verts.push([side*x,yy,z])}
  const pushed=(yy)=>yy+clamp((arch-lower)/(ridge-lower),0,1)*(ridge-yy)
  const outer=mix(.948,1,Math.min(1,arch*1.6))
  vertex(w*outer,y)
  if(detail===0)vertex(w*Math.min(1,outer+.017),pushed(lower+.033))
  vertex(w*(.961+.039*Math.min(1,arch*1.5)),pushed(.308))
  if(detail<2)vertex(w*(.973+fw*.026),pushed(.378))
  vertex(w*(.997+fw*.003),pushed(.610))
  if(detail===0)vertex(w*.998,pushed(ridge-.052))
  vertex(w*.997,ridge)
  if(detail<2)vertex(w*.986,ridge+.014)
  const beltX=Math.min(w*.964,w0+(shoulder-belt)*.49+.016)
  vertex(beltX,belt)
  if(detail===0)vertex(mix(beltX,w0,.52)+Math.min(.011,(shoulder-belt)*.09),mix(belt,shoulder,.52))
  vertex(w0,shoulder)
  return verts
}
function crossSection(z,u,detail){
  const [,y,sy,w,dz]=sample(roof,z),k=Math.abs(u)
  let h=mix(y,sy,k**3)
  const bonnet=clamp((-z-.972)/.21,0,1)
  h+=bonnet*(k>.74?.022:0)*(1-k)*2
  if(z>-1.03&&z<1.6&&k>=.968)h-=.005*(1-k)*24
  return [u*w,h,z+dz*(1-k*k)]
}
function build(detail){
  const body=new Geometry(),lamp=new Geometry()
  const quality=detail===0,low=detail===2
  let stations=roof.map(p=>p[0])
  if(low)stations=[-2.07,-1.808,-1.045,-.582,-.265,.338,.754,1.32,1.697,2.103]
  if(detail===1)stations=stations.filter((v,i)=>![1,3,5,9,11,12,14,16,17,19,21,22].includes(i))
  const u=quality?[0,.21,.46,.61,.764,.884,.948,.983,1]:low?[0,.68,1]:[0,.44,.77,.956,1]
  const transverse=[...u.slice(1).reverse().map(v=>-v),...u]
  const seg=[17,8,4][detail]
  for(let z of [f,a]){
    stations.push(z-.374,z+.374)
    for(let j=0;j<=seg;j++)stations.push(z+.37299*Math.cos(j*Math.PI/seg))
  }
  const zs=[...new Set(stations)].sort((a,b)=>a-b).filter((z,i,arr)=>i===0||z-arr[i-1]>.0001)
  for(const side of [-1,1]){
    const sides=zs.map(z=>strip(z,side,detail))
    body.grid(sides,([x,y,z])=>[650+300*z,474-300*y],side>0)
    // Inner liners and underbody leave real space around all four tyres.
    body.grid(sides.map(col=>[col[0],[side*.605,col[0][1],col[0][2]]]),UNDER)
  }
  body.box(0,.233,-.021,1.25,.136,3.721,UNDER)
  for(const [start,end,mode] of [[-2.07,-1.045,'hood'],[-1.045,-.265,'windscreen'],[-.265,.754,'roof'],[.754,1.697,'back'],[1.697,2.103,'boot']]){
    const top=zs.filter(z=>z>=start&&z<=end)
    const mapper=([x,y,z],i,j)=>{
      const t=(top[i]-start)/(end-start)
      if(mode==='hood')return [1005+transverse[j]*334,483+48*t]
      if(mode==='windscreen')return[1688+x*398,15+400*t]
      if(mode==='back')return[1688+x*398,451+279*(1-t)]
      return BODY
    }
    body.grid(top.map(z=>transverse.map(k=>crossSection(z,k,detail))),mapper)
  }
  for(let s of [-1,1]){
    const rear=s>0
    const z=rear?2.103:-2.07
    const base=strip(z,1,detail)
    const curves=rear?
      [[.225,.753,2.198],[.282,.815,2.275],[.338,.829,2.301],[.437,.868,2.31],[.61,.862,2.293],[.679,.852,2.272],[.703,.847,2.248],[.86,.835,2.258],[.97,.831,2.262],[1.038,.802,2.259],[1.059,.762,2.243]]:
      [[.192,.727,-2.298],[.22,.806,-2.307],[.345,.844,-2.258],[.399,.855,-2.266],[.527,.866,-2.31],[.575,.852,-2.305],[.641,.844,-2.279],[.695,.839,-2.255],[.711,.814,-2.246],[.742,.781,-2.241],[.756,.771,-2.235]]
    const idx=quality?[0,1,2,3,4,5,6,7,8,9,10]:low?[0,2,4,6,8,10]:[0,2,3,4,6,7,8,10]
    const end=transverse.map(t=>base.map(([x,y,z],j)=>{
      const q=Math.abs(t),[h,,d]=curves[idx[j]]
      if(j===base.length-1)return crossSection(z,t,detail)
      // Shoulder of the bumper gently rounds the final few centimetres.
      const along=mix(d,z,.4*q*q+.6*(1-Math.sqrt(1-q*q)))
      const ht=mix(h,y,q**3)
      return[x*t,ht,along]
    }))
    body.grid(end,([x,y,z])=>[(rear?1022:342)+360*x,940-360*y],s<0)
    if(!low && rear) {
      // Fine boot and bumper lip details on the formed metal.
      const trim=Array.from({length:23},(_,i)=>{
        const x=(i-11)*.041
        const k=x/.847,d=2.248-.145*(.4*k*k+.6*(1-Math.sqrt(1-k*k)))
        return [[x,.692+.038*Math.pow(k,6),d+.015],[x,.699+.038*Math.pow(k,6),d+.006]]
      })
      body.grid(trim,STEEL)
    }
    const floor=end.map(line=>[line[0],[line[0][0],line[0][1],z]])
    body.grid(floor,UNDER)
    if(!low){
      body.box(0,rear?.798:.435,rear?2.263:-2.301,.518,.125,.014,TRIM)
      if(rear)body.box(0,.866,2.269,.545,.012,.012,CHROME)
    }
    // Parametric cross-sections through each wheel. A separate inner rim
    // keeps the tread broad and the contact patch visually grounded.
    for(const wheel of [f,a]){
      const radii=low?[[.647,.301],[.861,.313],[.866,0]]:quality?
        [[.66,.289],[.672,.309],[.694,.316],[.826,.316],[.85,.311],[.861,.29],[.865,.26],[.866,.216],[.862,.205],[.866,.2],[.87,.18],[.866,.105],[.877,.063],[.878,0]]:
        [[.66,.296],[.685,.316],[.829,.316],[.863,.293],[.865,.211],[.871,.197],[.874,0]]
      const count=[32,16,10][detail],ring=[]
      for(let j=0;j<=count;j++){
        const angle=2*Math.PI*j/count,u=Math.sin(angle),v=Math.cos(angle)
        ring.push(radii.map(([x,r])=>[s*x,.316+v*r,wheel+u*r]))
      }
      body.grid(ring,([x,y,z],i,j)=>[1705+(z-wheel)*422,877-(y-.316)*422])
      body.box(.628*s,.487,wheel,.027,.481,.818,UNDER)
      if(quality){
        // An embossed lip at the tyre bead and a raised hub centre cap.
        for(let [r,d,n] of [[.202,.870,.004],[.191,.871,.003],[.034,.879,.002]]){
          body.grid(ring.map((row,i)=>{
            const a=i/count*Math.PI*2
            return [r,r+n].map(r=>[s*d,.316+Math.cos(a)*r,wheel+Math.sin(a)*r])
          }),CHROME)
        }
      }
    }
    if(quality){
      body.box(.33*s,.286,-2.256,.016,.135,.027,TRIM)
      // Four deep-set horizontal grille bars and lower valance.
      for(let row=0;row<4;row++){
        const y=.221+row*.041,half=.71-row*.012
        const holes=Array.from({length:13},(_,j)=>{
          let x=half*j/12,k=x/.835
          const z=-2.282+.212*(.4*k*k+.6*(1-Math.sqrt(1-k*k)))
          return [[s*x,y+.025*k*k,z],[s*x,y+.025*k*k+.009,z-.008]]
        })
        body.grid(holes,SEAM)
      }
      // Raised chrome blades leading into the badge. Vertical surfaces
      // close the leading return and give it a narrow, shaded underside.
      const bar=[]
      for(let j=0;j<=12;j++){
        const x=.061+j*.0225,k=x/.85
        const z=-2.3+.218*(.4*k*k+.6*(1-Math.sqrt(1-k*k)))
        const y=.619+x*.077
        bar.push([[x*s,y,z],[x*s,y+.011,z-.002],[x*s,y+.014,z+.009]])
      }
      body.grid(bar,CHROME)
      // Raised dark wipers curve across the lower laminate.
      const wiper=[]
      for(let j=0;j<=9;j++){
        const u=.035+.09*j
        const point=t=>{
          const [x,y,z]=crossSection(-.945+.04*u+t,s*u,detail)
          return [x,y+.004,z-.006]
        }
        wiper.push([point(0),point(.011)])
      }
      body.grid(wiper,TRIM)
      // Panel breaks and flush roof channels.
      let seam=zs.filter(z=>z>=-.265&&z<=.754)
      body.grid(seam.map(z=>[.928,.945].map(u=>{
        const [x,y,zz]=crossSection(z,s*u,detail);return[x,y+.002,zz]
      })),SEAM)
      const hood=zs.filter(z=>z<=-1.045)
      body.grid(hood.map(z=>[.871,.878].map(u=>{
        const [x,y,zz]=crossSection(z,s*u,detail);return[x,y+.002,zz]
      })),STEEL)
      const sill=zs.filter(z=>z>-1.01&&z<.951)
      body.grid(sill.map(z=>[[s*.849,.248,z],[s*.85,.254,z]]),SEAM)
      body.grid(sill.map(z=>[[s*.837,.216,z],[s*.828,.199,z],[s*.783,.206,z]]),STEEL)
      for(const z of [-.104,.849]){
        const y=.894+.043*z
        body.box(s*.873,y,z,.023,.02,.203,BODY)
        body.box(s*.885,y+.011,z,.005,.007,.181,CHROME)
      }
      for(const z of [-1.001,1.706])body.box(.747*s,.243,z,.178,.181,.02,RUBBER)
      // Mirror-mounted indicator lenses and trim.
      body.box(.84*s,.995,-.832,.14,.052,.098,TRIM)
      const shell=[[.992,.078,.057],[1.006,.103,.064],[1.036,.111,.071],[1.05,.112,.073],[1.103,.099,.056],[1.124,.062,.039],[1.129,0,0]]
      const bands=[TRIM,TRIM,CHROME,BODY,BODY,BODY]
      for(let t=0;t<shell.length-1;t++){
        let profile=[]
        for(let j=0;j<=10;j++){
          const q=2*Math.PI*j/10
          profile.push(shell.slice(t,t+2).map(([yy,rx,rz])=>[s*(.925+rx*Math.cos(q)),yy,-.803+rz*Math.sin(q)]))
        }
        body.grid(profile,bands[t])
      }
      body.box(.932*s,1.054,-.733,.151,.076,.009,MIRROR)
      body.box(.928*s,1.043,-.874,.121,.012,.012,SHINE)
    }else if(!low){
      body.box(.921*s,1.049,-.813,.184,.102,.116,BODY)
      body.box(.887*s,.99,-.824,.173,.04,.083,TRIM)
    }
  }
  // Brake strips follow the curve of the inner and outer rear lenses.
  for(let side of [-1,1]){
    const span=[.369,.424,.53,.572,.61,.701,.764]
    const z=x=>2.27-.16*(.4*(x/.826)**2+.6*(1-Math.sqrt(1-(x/.826)**2)))
    lamp.grid(span.map(x=>[[side*x,.833+.015*x,z(x)+.004],[side*x,.878+.019*x,z(x)+.006]]),SHINE)
  }
  if(!low)lamp.box(0,1.136,1.606,.171,.014,.014,SHINE)
  if(quality){
    // Elliptical raised crest on each end. The etched backing sits on the
    // same chart as the lamp lenses, the outer rim catches the street light.
    for(const s of [-1,1]){
      const cy=s<0?.612:.986,cz=s<0?-2.303:2.271,scale=s<0?1.16:.96
      const edge=Array.from({length:23},(_,k)=>{
        const a=k*Math.PI/11
        return [[.063,.043],[.058,.038]].map(([w,h])=>[scale*w*Math.cos(a),cy+scale*h*Math.sin(a),cz])
      })
      body.grid(edge,CHROME)
    }
    const pipe=Array.from({length:17},(_,k)=>{
      const t=k*Math.PI/8,dx=Math.cos(t),dy=Math.sin(t)
      return [[.394+.042*dx,.192+.03*dy,1.705],[.394+.042*dx,.192+.03*dy,2.142],[.394+.037*dx,.192+.026*dy,2.148]]
    })
    body.grid(pipe,STEEL)
    body.grid(pipe.map(row=>[row.at(-1),[.394,.192,2.14]]),UNDER)
  }
  return {body:body.geometry(),lamp:lamp.geometry()}
}
function plateMaterial(){
  const c=document.createElement('canvas')
  c.width=1024;c.height=1024
  const g=c.getContext('2d')
  const letters='BCDFGHJKLMNPRSTVWXYZ'
  const pair=(n)=>letters[n%20]+letters[Math.floor(n/20)%20]
  for(let i=0;i<64;i++){
    const label=pair(i*101+203)+' '+String((i*17+15)%100).padStart(2,'0')+' '+pair(i*133+33)
    const x=i%4*256,y=(i>>2)*64
    g.save();g.translate(x,y);g.fillStyle='#182231';g.fillRect(0,0,256,64)
    g.fillStyle='#c7ced4';g.fillRect(6,5,244,54)
    g.fillStyle='#f2f2ed';g.fillRect(7,7,242,50)
    g.fillStyle='#152d54';g.font='bold 43px Arial,sans-serif';g.textAlign='center'
    g.fillText(label,85,47,139);g.fillText('GP',218,47,52)
    g.fillStyle='#a99153';g.beginPath();g.arc(173,27,10,0,Math.PI*2);g.fill()
    g.fillStyle='#254b7f';g.fillRect(169,22,8,11)
    for(let k of [10,242])for(let yy of [9,52])g.fillRect(k,yy,3,3)
    g.restore()
    const geo=new Geometry()
    for(const side of [-1,1]){
      const z=side<0?-2.31:2.275,h=side<0?.433:.795
      const px=[x+1,x+255],py=[y+61,y+3]
      geo.grid([-1,1].map(s=>[[s*.25*side,h-.058,z],[s*.25*side,h+.058,z]]),(_,i,j)=>[2*px[i],py[j]])
    }
    plateGeometries.push(geo.geometry())
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return new T.MeshPhongMaterial({map,specular:0x0d0f12,shininess:43})
}
// The software renderer uses the same hand-drawn atlas with paint baked
// into a compact derivative. GPU cars all share the full 2K atlas.
function recolour(hex){
  const c=document.createElement('canvas')
  c.width=1024;c.height=512
  const ctx=c.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(texture.image,0,0,c.width,c.height)
  const pixels=ctx.getImageData(0,0,c.width,c.height),d=pixels.data
  const rgb=[hex>>16,(hex>>8)&255,hex&255]
  for(let i=0;i<d.length;i+=4){
    const mask=clamp((255-d[i+3])/140,0,1)
    for(let k=0;k<3;k++)d[i+k]*=1-mask+mask*rgb[k]/255
    d[i+3]=255
  }
  ctx.putImageData(pixels,0,0)
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}
function finish(hex){
  const key=String(hex)+'/'+!!sky.value+'/'+!!reflections.value
  if(colours.has(key))return colours.get(key)
  const mat=new T.MeshPhongMaterial({map:sky.value||reflections.value?texture:recolour(hex),side:T.DoubleSide,specular:0x333c44,shininess:73})
  mat.name='face-paint'
  if(sky.value||reflections.value){
    mat.customProgramCacheKey=()=> 'quest-v1-'+!!sky.value+'-'+!!reflections.value
    mat.onBeforeCompile=shader=>{
      shader.uniforms.finishColour={value:new T.Color(hex)}
      shader.uniforms.clouds=sky;shader.uniforms.cityGlass=reflections
      shader.vertexShader='varying vec2 spoke;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        float dir=dot(modelMatrix[3].xyz,modelMatrix[2].xyz)/.316;
        spoke=vec2(cos(dir),sin(dir));
        #include <project_vertex>
      `)
      const read=T.ShaderChunk.map_fragment.replace('vMapUv','uvDetail')
      const uniforms='varying vec2 spoke; uniform vec3 finishColour;\n'+(sky.value?'uniform sampler2D clouds;\n':'')+(reflections.value?'uniform samplerCube cityGlass;\n':'')
      shader.fragmentShader=uniforms+shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 px=vec2(vMapUv.x,1.-vMapUv.y)*vec2(2048.,1024.);
        vec2 wheel=px-vec2(1705.,877.);
        vec2 uvDetail=vMapUv;
        if(dot(wheel,wheel)<8500.)uvDetail+=(mat2(spoke,vec2(-spoke.y,spoke.x))*wheel-wheel)*vec2(1./2048.,-1./1024.);
        ${read}
        float painted=clamp((1.-diffuseColor.a)*1.818,0.,1.);
        diffuseColor.rgb*=mix(vec3(1.),finishColour,painted);
        diffuseColor.a=1.;
      `).replace('#include <opaque_fragment>',`
        vec3 eye=normalize(vViewPosition);
        vec3 reflected=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
        float facing=1.-clamp(dot(normal,eye),0.,1.);
        vec3 town=vec3(.118,.152,.218);
        ${sky.value?'town=texture2D(clouds,equirectUv(reflected)).rgb;':''}
        ${reflections.value?'town=mix(town,textureCube(cityGlass,reflected).rgb,.685);':''}
        float isGlass=step(.98,1.-painted)*((px.y<193.&&px.x<1300.)||(px.x>1350.&&px.y<733.)?1.:0.);
        float gloss=mix(.012,.048,painted)+.076*isGlass+.156*facing*facing*facing*(painted+isGlass);
        // Matte rubber and the black lower grille should not take the
        // high-gloss highlight from the bonnet.
        float plastic=((px.x<675.&&px.y>795.&&px.y<950.)||dot(wheel,wheel)<18700.) ? 1. : 0.;
        if(plastic>0.&&painted<.2)outgoingLight=mix(outgoingLight,diffuseColor.rgb,.42);
        outgoingLight=outgoingLight*(.963-.04*isGlass)+town*gloss;
        #include <opaque_fragment>
      `)
    }
  }
  colours.set(key,mat);return mat
}
let sequence=0
export function createQuest(colour=0xeeeeee,variant=sequence++){
  if(!levels)return null
  const group=new T.Group()
  group.name='quest'
  const car=new T.Mesh(levels[0].body,finish(colour)),plate=new T.Mesh(plateGeometries[variant&63],plates)
  const lamp=new T.Mesh(levels[0].lamp,lampMat)
  car.name='paint';car.castShadow=car.receiveShadow=true
  plate.name='registration';plate.receiveShadow=true
  lamp.visible=false;lamp.name='tail'
  group.add(car,plate,lamp)
  group.userData.brake=v=>{lamp.visible=!!v}
  group.userData.lod=(distance,cpu=false)=>{
    const lod=cpu?(distance<15?1:2):distance<31?0:distance<66?1:2
    car.geometry=levels[lod].body;lamp.geometry=levels[lod].lamp
    car.castShadow=distance<56;plate.visible=distance<(cpu?22:59)
  }
  return group
}
