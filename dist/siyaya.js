import {compactFile} from './device.js'
// Jozi Taxi Rush | original editable Siyaya model, glTF 2.0 loader and LOD.
// ZA Hi-Ace 2200. The asymmetric atlas is hand-drawn from metric panels.
// Twin rectangular lamps, steel rims and the passenger-side sliding rail
// follow South African 2005–07 models. All geometry and textures are local.
// Vehicle trademarks remain with their owners.
// Metres. +Y up, -Z forward, origin under the centre of the cabin.
// 2200 body dimensions https://www.car-specs.za.net/toyota/hiace/2200-siyaya-february-2002/
import * as T from './three.module.js'

const TAU=Math.PI*2, WHITE=0xffffff,TRIM=0x202228,STEEL=0x777b80,TYRE=0x1b1a1b
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],lerp=(a,b,t)=>a+(b-a)*t
const wheelZ=[-1.334,1.161], R=.321
const colours=new Map()
function color(c){
  if(!colours.has(c))colours.set(c,new T.Color(c).toArray())
  return colours.get(c)
}
function unit(v){let n=Math.hypot(...v)||1;return v.map(t=>t/n)}
function minus(a,b){return a.map((v,j)=>v-b[j])}
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
const uv=(x,y)=>[x/5000,1-y/6000]
class Part {
  p=[]; n=[]; c=[]; uv=[]; ix=[]
  face(pts,dir,c,tex=null,normal=null){
    const start=this.p.length/3
    let v=unit(cross(minus(pts[1],pts[0]),minus(pts[2],pts[0])))
    if(dot(v,v)<.25&&pts.length===4)v=unit(cross(minus(pts[2],pts[0]),minus(pts[3],pts[0])))
    let inv=dot(dir,v)<0
    if(inv)v=v.map(t=>-t)
    const rgb=color(c)
    pts.forEach((p,i)=>{
      this.p.push(...p);this.c.push(...rgb);this.n.push(...(normal?normal[i]:v))
      if(tex)this.uv.push(...tex[i])
    })
    for(let i=2;i<pts.length;i++)this.ix.push(start,start+i-(inv?0:1),start+i-(inv?1:0))
  }
  box(x,y,z,sx,sy,sz,c){
    let a=x-sx/2,b=x+sx/2,l=y-sy/2,h=y+sy/2,f=z-sz/2,r=z+sz/2
    for(let s of [-1,1]){
      const i=s>0?b:a,j=s>0?h:l,k=s>0?r:f
      this.face([[i,l,f],[i,l,r],[i,h,r],[i,h,f]],[s,0,0],c)
      this.face([[a,j,f],[b,j,f],[b,j,r],[a,j,r]],[0,s,0],c)
      this.face([[a,l,k],[b,l,k],[b,h,k],[a,h,k]],[0,0,s],c)
    }
  }
  // Round sections for wiper arms, mirror stalks, axle and tow hardware.
  rod(a,b,r,c,n=8,r2=r){
    let axis=unit(minus(b,a)),right=unit(cross(axis,Math.abs(axis[1])>.95?X:Y)),up=cross(axis,right)
    const sample=i=>right.map((v,k)=>v*Math.cos(TAU*i/n)+up[k]*Math.sin(TAU*i/n))
    const rim=(v,i,r)=>v.map((a,j)=>a+sample(i)[j]*r)
    for(let i=0;i<n;i++){
      const d=sample(i),e=sample(i+1)
      this.face([rim(a,i,r),rim(b,i,r2),rim(b,i+1,r2),rim(a,i+1,r)],d,c,null,[d,d,e,e])
    }
    this.face(Array.from({length:n},(_,i)=>rim(b,i,r2)),axis,c)
  }
  finish(){
    const g=new T.BufferGeometry()
    for(let [name,data,width] of [['position',this.p,3],['normal',this.n,3],['color',this.c,3],['uv',this.uv,2]]){
      if(data.length)g.setAttribute(name,new T.Float32BufferAttribute(data,width))
    }
    g.setIndex(this.ix);g.computeBoundingSphere();return g
  }
}
// H50/60-series cab-over sections. Values are height, half-width, nose,
// tailgate, radius, optional wheel opening. UVs follow metres
// in four separate elevations so the right door never mirrors the slider.
const levels=[
 [.266,.796,-2.254,2.300,.069,.388],
 [.287,.831,-2.278,2.317,.070,.388],
 [.300,.835,-2.333,2.342,.078,.388],
 [.324,.838,-2.358,2.358,.080,.386],
 [.356,.840,-2.3625,2.3625,.080,.381],
 [.448,.843,-2.3625,2.3625,.084,.371],
 [.478,.845,-2.353,2.349,.078,.362],
 [.492,.843,-2.329,2.327,.072,.357],
 [.500,.836,-2.278,2.307,.073,.354],
 [.523,.850,-2.286,2.311,.075,.348],
 [.555,.850,-2.308,2.312,.065,.338],
 [.610,.852,-2.311,2.314,.066,.319],
 [.662,.853,-2.312,2.316,.065,.277],
 [.696,.854,-2.313,2.317,.066,.211],
 [.711,.855,-2.313,2.317,.066,.133],
 [.715,.855,-2.313,2.317,.066,0],
 [.823,.856,-2.314,2.319,.067],
 [.861,.856,-2.312,2.321,.068],
 [.872,.858,-2.287,2.321,.070],
 [.892,.859,-2.289,2.321,.072],
 [.905,.854,-2.290,2.316,.074],
 [.921,.859,-2.291,2.320,.075],
 [1.074,.860,-2.291,2.319,.075],
 [1.102,.854,-2.288,2.318,.076],
 [1.143,.849,-2.255,2.314,.080],
 [1.161,.841,-2.235,2.309,.085],
 [1.196,.838,-2.213,2.306,.085],
 [1.264,.831,-2.164,2.294,.088],
 [1.513,.795,-1.975,2.248,.090],
 [1.755,.754,-1.791,2.191,.095],
 [1.797,.749,-1.753,2.184,.096],
 [1.822,.745,-1.731,2.175,.101],
 [1.844,.741,-1.709,2.166,.107],
 [1.866,.737,-1.685,2.157,.116],
 [1.890,.702,-1.652,2.130,.119],
 [1.900,.620,-1.610,2.052,.129]
]
const aperture=levels.filter(v=>v.length>5).map(v=>v[5])
const sideUV=(s,y,z)=>uv(2450+z*1000,(s===-1?1980:3980)-y*1000)
const capUV=(s,x,y)=>uv((s===1?2900:980)+s*x*1000,5980-y*1000)
function atHeight(y,k){
  let j=levels.findIndex(pt=>pt[0]>=y)
  if(j<=0)return levels[j===0?0:levels.length-1][k]
  const a=levels[j-1],b=levels[j]
  return lerp(a[k],b[k],(y-a[0])/(b[0]-a[0]))
}
const curvZ=(s,x,y)=>atHeight(y,s>0?3:2)-s*x*x*(s===1?.029:.045)
function shell(high){
  const p=new Part(),g=new Part(),t=new Part()
  const selection=high?levels:levels.filter((a,i)=>i<=15||[17,19,21,24,25,27,28,30,33,35].includes(i))
  for(let k=0;k<selection.length-1;k++){
    const a=selection[k],b=selection[k+1],window=a[0]>=1.143&&a[0]<1.797
    function slope(row,index){
      const j=row===a?k:k+1
      const c=j===0||j===selection.length-1||[.3,.492,.5,.523,.861,.872,.905,1.143,1.161,1.822,1.844].includes(row[0])
      const l=c?a:selection[j-1],h=c?b:selection[j+1]
      return (h[index]-l[index])/(h[0]-l[0])
    }
    for(const s of [-1,1]){
      const rear=s>0,axis=[0,0,s],idx=rear?3:2
      function cap(row,q){
        const w=row[1]-row[4],A=Math.max(0,Math.abs(q)-1)*TAU/4
        const x=w*Math.max(-1,Math.min(1,q))+Math.sign(q)*row[4]*Math.sin(A)
        const z=curvZ(s,Math.min(w,Math.abs(x)),row[0])-s*row[4]*(1-Math.cos(A))
        const n=unit([Math.sign(q)*Math.sin(A)+(rear?.058:.09)*x,-s*slope(row,idx)*Math.cos(A)-slope(row,1)*Math.sin(A),s*Math.cos(A)])
        return {v:[x,row[0],z],tex:capUV(s,x,row[0]),n}
      }
      const widths=high?[-2,-1.65,-1.33,-1,-.9,-.72,-.48,0,.48,.72,.9,1,1.33,1.65,2]:[-2,-1.48,-1,-.7,0,.7,1,1.48,2]
      for(let i=1;i<widths.length;i++){
        const l=widths[i-1],r=widths[i]
        const corners=[cap(a,l),cap(a,r),cap(b,r),cap(b,l)]
        const q=window&&l>=-1&&r<=1?g:p
        q.face(corners.map(x=>x.v),axis,WHITE,corners.map(x=>x.tex),corners.map(x=>x.n))
      }
    }
    for(const s of [-1,1]){
      const axis=[s,0,0]
      const cuts=window?[-1.01,-.86,.29,.38,2.015]:high?[-.948,.337]:[]
      function rowStops(row,j){
        const [y,w,,,r]=row,front=curvZ(-1,w-r,y)+r,end=curvZ(1,w-r,y)-r,gap=aperture[j]
        let markers=j<aperture.length?[wheelZ[0]-gap,wheelZ[0]+gap,wheelZ[1]-gap,wheelZ[1]+gap]:cuts
        if(j===aperture.length-1&&k===j)markers=cuts
        return [front,...markers,end].map(z=>[s*w,y,z])
      }
      const l=rowStops(a,k),h=rowStops(b,k+1)
      const lowerN=unit([s,-slope(a,1),0]),upperN=unit([s,-slope(b,1),0])
      for(let i=0;i<l.length-1;i++){
        if(k<aperture.length-1&&i%2)continue
        const corners=[l[i],l[i+1],h[i+1],h[i]],part=window&&i%2===0?g:p
        part.face(corners,axis,WHITE,corners.map(v=>sideUV(s,v[1],v[2])),[lowerN,lowerN,upperN,upperN])
      }
    }
  }
  // Painted and folded steel roof with convex shoulders and a rolled gutter.
  let upper=levels.at(-1),back=upper[3]-.016-upper[4],nose=upper[2]+.026+upper[4]
  const roof=(x,z)=>[x,1.92-.02*(x/upper[1])**2,z]
  t.face([roof(-.62,nose),roof(.62,nose),roof(.62,back),roof(-.62,back)],Y,0xe7e7e3)
  for(let end of [-1,1]){
    const z=end<0?nose:back
    const arc=[]
    for(let j=-4;j<=4;j++){
      const r=1-Math.abs(j)/4,theta=Math.PI*.5*r
      arc.push([Math.sign(j)*(.491+.129*Math.cos(theta)),1.9,z+end*.129*Math.sin(theta)])
    }
    t.face(arc,Y,0xe7e7e3)
  }
  if(high)for(let i=-4;i<=4;i++){
    let x=i*.122,a=nose+.18,b=back-.03
    const ridge=(x,z)=>[x,1.918-.018*(x/.62)**2,z]
    for(let s of [-1,1]){
      t.face([[x+s*.039,1.9001,a],[x+s*.039,1.9001,b],ridge(x+s*.027,b),ridge(x+s*.027,a)],Y,0xd7d9d9)
    }
    t.face([ridge(x-.027,a),ridge(x-.027,b),ridge(x+.027,b),ridge(x+.027,a)],Y,0xf4f2ee)
  }
  for(let s of [-1,1]){
    t.box(s*.746,1.853,.233,.028,.025,3.652,0xd5d7d7)
    t.box(s*.746,1.836,.233,.02,.011,3.654,0x37393d)
    // The shallow, horizontal, black door mirrors are characteristic of
    // the late ZA 2200. Separate covers, glass and lower brackets.
    t.box(s*.843,1.204,-1.876,.044,.074,.179,TRIM)
    t.rod([s*.846,1.196,-1.907],[s*.95,1.234,-1.896],.022,TRIM,7)
    t.rod([s*.944,1.223,-1.896],[s*.95,1.313,-1.888],.024,TRIM,7)
    const outline=[[-.127,-.066],[-.108,-.089],[.105,-.089],[.128,-.065],[.128,.062],[.104,.086],[-.108,.086],[-.128,.065]]
    const cover=(z,r)=>outline.map(([x,y])=>[s*(.972+x*r),1.363+y*r,-1.884+z+x*.24])
    let side=cover(.017,1),edge=cover(-.033,1),housing=cover(-.052,.82)
    t.face(cover(.018,.99),Z,TRIM)
    t.face(cover(.021,.89),Z,0x657582)
    t.face(housing,[0,0,-1],0x24262b)
    for(let j=0;j<8;j++){
      let m=(j+1)%8,dir=[outline[j][0]*s,outline[j][1],0]
      t.face([side[j],edge[j],edge[m],side[m]],dir,TRIM)
      t.face([edge[j],housing[j],housing[m],edge[m]],dir,0x31343a)
    }
    // Recessed wheel housings, rocker panels and inner black arch liners.
    for(let z of wheelZ){
      t.box(s*.563,.495,z,.023,.486,.855,0x101216)
      for(let j=0;j<aperture.length-1;j++){
        for(let a of [-1,1]){
          const photopoint=(k,r)=>[s*r,levels[k][0],z+aperture[k]*a]
          t.face([photopoint(j,.55),photopoint(j,levels[j][1]-.004),photopoint(j+1,levels[j+1][1]-.004),photopoint(j+1,.55)],[0,-.5,-a],0x121316)
          if(high){
            const lip=(k,h)=>[s*(levels[k][1]+h*.5),levels[k][0]+(k===15?h:0),z+(aperture[k]+(k===15?0:h))*a]
            t.face([lip(j,0),lip(j,.011),lip(j+1,.011),lip(j+1,0)],[s,0,0],0xb8b5ae)
          }
        }
      }
    }
    if(high){
      t.box(s*.548,.204,2.128,.042,.048,.241,0x14151a)
      t.box(s*.748,.221,1.588,.205,.217,.025,TRIM)
      t.box(s*.851,.354,-1.978,.101,.039,.452,0x27292a)
      for(let j=0;j<4;j++)t.box(s*(.842+j*.017),.375,-1.977,.007,.005,.429,0x101010)
      t.box(s*.759,.247,-.927,.174,.26,.024,0x1d1f22)
      t.box(s*.863,1.085,-1.156,.025,.036,.143,0x1d1c1c)
      t.box(s*.876,1.098,-1.156,.003,.005,.137,0x57585b)
      t.rod([s*.857,1.029,-1.081],[s*.867,1.029,-1.081],.013,STEEL,10)
      // Flat side moulding only on the opening passenger door.
      if(s<0){
        t.box(-.863,.90,1.096,.015,.029,1.497,0x242323)
        t.box(-.869,.915,1.097,.01,.009,1.493,0xacaead)
        t.box(-.865,1.01,-.77,.026,.154,.043,TRIM)
        t.box(-.88,1.01,-.789,.005,.137,.006,0x52565c)
      }
      for(let z of [-.3,1.14]){
        const sample=(y,z,d)=>[s*(atHeight(y,1)+d),y,z]
        for(let [y1,y2] of [[1.195,1.51],[1.51,1.745]]){
          const strip=(dz,w,d,col)=>t.face([sample(y1,z+dz,d),sample(y1,z+dz+w,d),sample(y2,z+dz+w,d),sample(y2,z+dz,d)],[s,0,0],col)
          strip(-.02,.03,.008,0x28282a);strip(-.014,.008,.010,0x898c90)
        }
      }
    }
  }
  t.box(0,.307,0,1.25,.102,4.41,0x18191c)
  t.box(0,.308,2.137,1.453,.22,.22,0x252627)
  const last=levels[0]
  t.face([[-last[1],last[0],last[2]+.12],[-last[1],last[0],last[3]-.12],[last[1],last[0],last[3]-.12],[last[1],last[0],last[2]+.12]],[0,-1,0],0x201f21)
  for(let z of wheelZ)t.rod([-.7,.27,z],[.7,.27,z],.055,0x1a191b)
  t.rod([.536,.242,1.61],[.536,.242,2.115],.075,0x454445)
  t.box(0,.226,2.29,.118,.076,.258,0x282727)
  t.rod([0,.226,2.411],[0,.316,2.411],.022,STEEL,9,.018)
  t.rod([0,.296,2.411],[0,.329,2.411],.027,0x655e57,9,.026)
  t.rod([.536,.184,2.022],[.536,.187,2.336],.033,0x77726f,10)
  t.rod([.536,.187,2.335],[.536,.187,2.339],.028,0x171718,10)
  // Modelled reflector and indicator relief. The black air intakes sit
  // behind the polished horizontal grille spars, with two lamps per side.
  function capPanel(s,x,y,w,h,d,mat=p){
    const corner=(u,v,q)=>[u,v,curvZ(s,u,v)+s*q]
    const a=corner(x,y,d),b=corner(x+w,y,d),c=corner(x+w,y+h,d),k=corner(x,y+h,d)
    mat.face([a,b,c,k],[0,0,s],WHITE,[a,b,c,k].map(v=>capUV(s,v[0],v[1])))
    if(high)for(let [l,r,axis] of [[a,b,[0,-1,0]],[b,c,X],[c,k,Y],[k,a,[-1,0,0]]])
      t.face([l,r,corner(r[0],r[1],-.004),corner(l[0],l[1],-.004)],axis,0x292a2b)
  }
  for(let a of [-1,1]){
    const left=a<0
    capPanel(-1,left?-.692:.525,.702,.166,.141,.010)
    capPanel(-1,left?-.692:.525,.542,.166,.146,.010)
    if(high){
      const curve=(u,y,d)=>[u,y,curvZ(-1,u,y)-d]
      const band=(y,h,d,w,col)=>{
        for(let j=0;j<3;j++){
          let l=a*w*j/3,r=a*w*(j+1)/3
          t.face([curve(l,y,d),curve(r,y,d),curve(r,y+h,d),curve(l,y+h,d)],[0,0,-1],col)
          t.face([curve(l,y+h,d),curve(r,y+h,d),curve(r,y+h,-.002),curve(l,y+h,-.002)],Y,col)
        }
      }
      for(let y of [.563,.60,.637,.674,.735,.765,.796,.824])band(y,.011,.019,.526,0x15171a)
      band(.691,.008,.021,.705,0xbabbbb)
      band(.851,.009,.004,.665,0xc7c8cd)
      band(.534,.005,.008,.742,0xb6bbb9)
      t.box(a*.697,.688,-2.302,.009,.294,.021,0xb3b4b7)
      // Side profiles of the polycarbonate tail-light housings.
      const tail=[.605,.613,.752,.763,.821,.83,.889,.898,1.01,1.024]
      for(let j=1;j<tail.length;j++){
        const u=tail[j-1],v=tail[j]
        const quad=[[a*.862,u,2.253],[a*.861,u,2.296],[a*.861,v,2.296],[a*.862,v,2.253]]
        p.face(quad,[a,0,0],WHITE,[[a*.79,u],[a*.829,u],[a*.829,v],[a*.79,v]].map(([x,y])=>capUV(1,x,y)))
      }
    }
  }
  capPanel(1,-.337,.778,.674,.089,.021)
  const plateVertex=p.p.length/3
  capPanel(1,-.262,.639,.524,.131,.010)
  capPanel(-1,-.233,.339,.466,.134,.012)
  // Rear sweep and paired right-hand-drive screen wipers.
  t.rod([-.053,1.113,2.332],[.351,1.22,2.332],.009,0x191b1e,6)
  t.rod([.136,1.211,2.344],[.58,1.236,2.324],.009,0x1e1f20,6)
  t.rod([-.05,1.115,2.315],[-.05,1.115,2.344],.02,0x343539,8)
  for(let a of [-1,1]){
    const w=(x,y,d)=>[x,y,curvZ(-1,x,y)-d]
    const base=a*.343-.158
    t.rod(w(base,1.131,-.005),w(base,1.131,.029),.018,0x222324,7)
    t.rod(w(base,1.131,.029),w(base+.185,1.20,.028),.009,0x17191a,6)
    t.rod(w(base-.023,1.206,.021),w(base+.373,1.20,.023),.009,0x16171a,6)
    if(high){
      t.rod(w(base+.005,1.206,.021),w(base+.182,1.219,.027),.006,0x353638,6)
      t.rod(w(base+.182,1.219,.027),w(base+.352,1.201,.022),.006,0x353638,6)
    }
  }
  const body=p.finish();body.userData.plateVertex=plateVertex
  return {'face-paint':body,'face-glass':g.finish(),trim:t.finish(),...lamps()}
}

function lamps(){
  const e=new Part(),f=new Part()
  for(const s of [-1,1]){
    const lamp=(part,x,y,z,dx,dy,c,skew=0)=>{
      part.face([[s*x,y,z],[s*(x+dx),y,z-skew],[s*(x+dx),y+dy,z-skew],[s*x,y+dy,z]],[0,0,Math.sign(z)],c)
    }
    lamp(e,.711,.622,2.316,.12,.12,0xc30704,.017)
    lamp(e,.711,.901,2.318,.12,.108,0xff1c06,.017)
    lamp(e,.735,.944,2.319,.073,.032,0xff6542,.012)
    lamp(f,.711,.765,2.318,.117,.057,0xff9703,.017)
    lamp(f,.71,.544,-2.296,.121,.126,0xff9204,-.016)
  }
  return {brake:e.finish(),turn:f.finish()}
}

function wheel(detail){
  let p=new Part()
  const steps=detail?48:16
  const vertex=(x,r,i)=>[x,Math.cos(TAU*i/steps)*r,Math.sin(TAU*i/steps)*r]
  const texture=(r,i)=>uv(4380+Math.sin(TAU*i/steps)*r,5110-Math.cos(TAU*i/steps)*r)
  const blank=uv(4000,4600)
  function face(polygon,dir,col){
    p.face(polygon,dir,col,polygon.map(()=>blank))
  }
  const ring=(x0,r0,x1,r1,tone=WHITE,u0=-1,u1=-1)=>{
    for(let i=0;i<steps;i++){
      const j=i+1,dir=[r0-r1,(x1-x0)*Math.cos(TAU*(i+.5)/steps),(x1-x0)*Math.sin(TAU*(i+.5)/steps)]
      const points=[vertex(x0,r0,i),vertex(x0,r0,j),vertex(x1,r1,j),vertex(x1,r1,i)]
      const v=u0<0?[blank,blank,blank,blank]:[texture(u0,i),texture(u0,j),texture(u1,j),texture(u1,i)]
      if(!r1){points.pop();v.pop()}
      p.face(points,dir,tone,v)
    }
  }
  // Radial van tyres with round shoulders, recessed tread channels,
  // a raised bead and the narrow rolled lip of a 14 inch steel wheel.
  ring(-.092,.292,-.092,0,0x202020)
  ring(-.092,.292,-.078,R,0x232427)
  if(detail){
    let start=-.078
    for(let x of [-.047,-.017,.017,.047]){
      ring(start,R,x-.004,R,0x242427)
      ring(x-.004,R,x+.004,R,0x101113)
      start=x+.004
    }
    ring(start,R,.078,R,0x28292c)
  }else ring(-.078,R,.078,R,0x27282b)
  ring(.078,R,.093,.304,WHITE,321,304)
  ring(.093,.304,.105,.267,WHITE,304,267)
  ring(.105,.267,.108,.23,WHITE,267,230)
  ring(.108,.23,.103,.195,WHITE,230,195)
  ring(.103,.195,.098,.19,0x191a1b)
  ring(.098,.19,.096,.183,0xcdcfd2)
  ring(.096,.183,.079,.173,0xa1a2a3)
  if(!detail){
    ring(.079,.173,.095,0,WHITE,173,0)
    return p.finish()
  }
  ring(.079,.173,.046,.16,0x77787c)
  ring(.046,.16,.056,.124,0xbdbfbe)
  ring(.056,.124,.098,.088,0x9c9e9e)
  ring(.098,.088,.101,.071,0xb5b7b9)
  ring(.101,.071,.091,.064,0x696b6e)
  ring(.091,.064,.091,.044,0x909192)
  ring(.091,.044,.114,.039,0x33363c)
  ring(.114,.039,.124,.032,0x55575a)
  ring(.124,.032,.124,0,0x403e3d)
  const o=(x,r,a)=>[x,r*Math.cos(a),r*Math.sin(a)]
  for(let i=0;i<14;i++){
    const a=TAU*i/14
    function aperture(h,r){
      return Array.from({length:10},(_,j)=>{
        const l=TAU*j/10,t=.143+r*Math.cos(l)
        return o(.056+h+(.143-t)*.268,t,a+.103*Math.sin(l))
      })
    }
    let top=aperture(.006,.013),bottom=aperture(.003,.010)
    face(bottom,X,0x101113)
    for(let j=0;j<10;j++){
      let k=(j+1)%10
      face([top[j],top[k],bottom[k],bottom[j]],X,j<5?0x555756:0xe0e1df)
    }
  }
  for(let i=0;i<5;i++){
    const a=TAU*i/5
    const nut=(x,r)=>Array.from({length:6},(_,j)=>[x,.055*Math.cos(a)+r*Math.cos(TAU*j/6),.055*Math.sin(a)+r*Math.sin(TAU*j/6)])
    const lo=nut(.092,.011),hi=nut(.109,.009)
    face(hi,X,0xe9e7dd)
    for(let j=0;j<6;j++){
      let k=(j+1)%6
      face([lo[j],lo[k],hi[k],hi[j]],[0,Math.cos(TAU*j/6),Math.sin(TAU*j/6)],j%2?0x838181:0xadaaa6)
    }
  }
  return p.finish()
}

// Visible cabin for the close-up model. The passenger benches, elevated
// driving position and right-hand wheel are real geometry behind the panes.
function cabin(){
  const m=new Part(),cloth=0x494b4e,brown=0x333134,headliner=0x656461
  m.box(0,.69,.03,1.54,.07,4.32,0x161617)
  m.box(0,1.805,.225,1.321,.027,3.764,0x3d3e3f)
  for(const s of [-1,1]){
    m.box(s*.762,.94,.037,.052,.427,4.22,0x26272b)
    for(const z of [-.95,.33,2.026])m.rod([s*.779,1.14,z],[s*.681,1.758,z],.044,0x4d4c4b,8)
    m.rod([s*.667,1.781,-1.686],[s*.667,1.776,2.023],.043,headliner,8)
    m.rod([s*.762,1.164,-2.143],[s*.654,1.774,-1.681],.039,headliner,8)
  }
  for(let z of [-1.59,-.835,-.071,.678,1.35,2.01])m.rod([-.672,1.766,z],[.672,1.766,z],.02,headliner,8)
  const seat=(x,y,z,w,h)=>{
    let unit=(a,b)=>[x+a,y+b,z+.13*b]
    m.box(x,y,z-.205,w-.012,.094,.446,0x38393a)
    let profile=[[-.46,0],[-.49,.12],[-.492,.9],[-.466,.971],[-.413,1],[.41,1],[.466,.972],[.49,.91],[.49,.12],[.46,0]]
    const loop=(offset,scale)=>profile.map(([a,b])=>{let v=unit(a*w*scale,b*h*scale);v[2]+=offset;return v})
    let a=loop(-.059,.962),b=loop(-.024,1),d=loop(.026,1),e=loop(.055,.974)
    m.face(a,[0,0,-1],cloth);m.face(e,Z,brown)
    for(let i=0;i<a.length;i++){
      let j=(i+1)%a.length,axis=[profile[i][0],profile[i][1]-.5,0]
      m.face([a[i],a[j],b[j],b[i]],axis,0x535559)
      m.face([b[i],b[j],d[j],d[i]],axis,0x4e5054)
      m.face([d[i],d[j],e[j],e[i]],axis,0x59595a)
    }
  }
  seat(.406,.889,-1.09,.56,.571)
  seat(-.34,.889,-1.09,.80,.551)
  for(const z of [-.326,.457,1.224,2.018])for(let i=-1;i<=1;i++)seat(i*.474,.794,z,.474,.535)
  m.box(0,1.086,-2.044,1.477,.142,.314,0x1b1e24)
  m.box(.388,1.159,-1.941,.452,.095,.211,0x2f3236)
  m.rod([.389,1.039,-1.94],[.389,1.188,-1.769],.039,0x202225,9)
  const rim=i=>[.389+Math.cos(i*TAU/20)*.187,1.198+Math.sin(i*TAU/20)*.095,-1.739-Math.sin(i*TAU/20)*.165]
  for(let j=0;j<20;j++){
    m.rod(rim(j),rim(j+1),.015,0x252629,5)
    if(j===0||j===10||j===15)m.rod([.389,1.198,-1.739],rim(j),.012,0x27292a,5)
  }
  m.rod([0,1.727,-1.696],[0,1.642,-1.736],.011,TRIM,7)
  m.box(0,1.632,-1.736,.211,.06,.029,TRIM)
  return m.finish()
}

const images={panorama:{value:null},local:{value:null}}
export function setSiyayaEnvironment(panorama,cube=null){
  images.panorama.value=panorama;images.local.value=cube
}
let texture=null,loading,highShapes,normalShapes
const batches=new Map()
function defaults(src){
  return new Promise((res,rej)=>{
    if(typeof Image==='undefined')return res(null)
    const image=new Image(),uri=new URL(src,import.meta.url)
    image.onload=()=>res(image);image.onerror=rej
    image.src=uri.protocol==='file:'?decodeURIComponent(uri.pathname):uri.href
  })
}
// Decode the bundled, uncompressed GLB 2.0 only. Its five reusable
// geometries are held once, including a single shared wheel. No network
// model service or add-on dependency is required.
async function readSiyayaGLB(){
  const response=await fetch(new URL(compactFile('siyaya.glb'),import.meta.url))
  if(!response.ok)throw Error('Siyaya model unavailable')
  const buffer=await response.arrayBuffer(),header=new DataView(buffer)
  if(header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2)throw Error('Siyaya model format')
  const len=header.getUint32(12,true),offset=len+28
  const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,len)))
  const geometries={}
  const sizes={SCALAR:1,VEC2:2,VEC3:3}
  function attribute(i){
    const a=gltf.accessors[i],v=gltf.bufferViews[a.bufferView],n=sizes[a.type]
    const ArrayType=a.componentType===5123?Uint16Array:Float32Array
    const data=new ArrayType(buffer,offset+v.byteOffset+(a.byteOffset||0),a.count*n)
    return new T.BufferAttribute(data,n)
  }
  for(let mesh of gltf.meshes){
    const item=mesh.primitives[0],g=new T.BufferGeometry()
    for(let [source,dest] of Object.entries({POSITION:'position',NORMAL:'normal',COLOR_0:'color',TEXCOORD_0:'uv'})){
      if(item.attributes[source]===undefined)continue
      const result=attribute(item.attributes[source])
      if(dest==='uv')for(let i=0;i<result.count;i++)result.setY(i,1-result.getY(i))
      g.setAttribute(dest,result)
    }
    g.setIndex(attribute(item.indices))
    g.computeBoundingSphere()
    geometries[mesh.name]=g
  }
  for(const key of ['face-paint','face-glass','trim','wheel'])if(!geometries[key])throw Error('Incomplete Siyaya')
  const view=gltf.bufferViews[gltf.images[0].bufferView]
  const photo=new Blob([new Uint8Array(buffer,offset+view.byteOffset,view.byteLength)],{type:'image/jpeg'})
  return {geometries,photo}
}
export function preloadSiyaya(loader=defaults){
  return loading??=(async()=>{
    let src
    try{
      const {geometries,photo}=await readSiyayaGLB()
      highShapes={...geometries,...lamps()}
      if(import.meta.url.startsWith('file:'))src=await loader('siyaya.webp')
      else{
        const url=URL.createObjectURL(photo)
        try{src=await defaults(url)}finally{URL.revokeObjectURL(url)}
      }
    }catch{
      // This also supports offline renderers without a URL fetcher. They
      // build the same surfaces at full resolution from the sections above.
      try{src=await loader('siyaya.webp')}catch{}
    }
    if(src){
      texture=new T.Texture(src);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;texture.needsUpdate=true
      batches.clear()
    }
  })()
}
function reflective(m,glass){
  m.onBeforeCompile=program=>{
    const env=!!images.panorama.value,cube=!!images.local.value
    program.uniforms.siyayaSky=images.panorama
    program.uniforms.siyayaStreet=images.local
    const prefix=(env?'uniform sampler2D siyayaSky;\n':'')+(cube?'uniform samplerCube siyayaStreet;\n':'')
    program.fragmentShader=prefix+program.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 looking=normalize(vViewPosition);
      float rim=1.-clamp(dot(looking,normal),0.,1.);
      vec3 direction=inverseTransformDirection(reflect(-looking,normal),viewMatrix);
      vec3 sceneColour=mix(vec3(.065,.073,.090),vec3(.56,.7,.9),smoothstep(.01,.58,direction.y));
      ${env?'sceneColour=texture2D(siyayaSky,equirectUv(normalize(direction))).rgb;':''}
      ${cube?'sceneColour=mix(sceneColour,textureCube(siyayaStreet,direction).rgb,.79);':''}
      sceneColour+=vec3(1.,.81,.57)*2.2*pow(max(dot(direction,normalize(vec3(-162.,90.,28.))),0.),186.);
      ${glass?`
        float glassMask=1.-smoothstep(.13,.5,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)));
        float fresnel=pow(rim,2.6);
        outgoingLight=outgoingLight*mix(.955,.408,glassMask)+sceneColour*(.028+glassMask*(.114+.31*fresnel));
        #ifdef USE_MAP
          float transparency=step(.017,diffuseColor.b)*glassMask;
          float windshield=step(vMapUv.x,.384)*step(vMapUv.y,.33);
          diffuseColor.a*=1.-transparency*mix(.16,.38,windshield)*(1.-fresnel);
        #endif`:`
        float value=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));
        float paintMask=smoothstep(.028,.28,value);
        outgoingLight=outgoingLight*(.98-.18*rim)+sceneColour*(.017+.048*paintMask+.264*pow(rim,3.6));
        #ifdef USE_MAP
          float trim=step(.005,vMapUv.x)*step(vMapUv.x,.370)*step(.084,vMapUv.y)*step(vMapUv.y,.15);
          outgoingLight+=sceneColour*trim*(.057+.14*paintMask);
        #endif`}
      #include <opaque_fragment>
    `)
  }
  m.customProgramCacheKey=()=> 'siyaya-'+glass+'-'+m.transparent+'-'+!!images.panorama.value+'-'+!!images.local.value
  return m
}
function getMaterials(col,hero){
  const key=col+(hero?0x1000000:0)
  if(batches.has(key))return batches.get(key)
  const coat=(color,glass)=>reflective(new T.MeshPhongMaterial({vertexColors:true,map:texture,color,shininess:glass?88:72,specular:glass?0x5a647a:0x303237}),glass)
  const light=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.86,depthWrite:false})
  light.color.setRGB(1.6,1.6,1.6)
  const m={'face-paint':coat(col,false),'face-glass':coat(texture?WHITE:0x182033,true),
    cabin:new T.MeshLambertMaterial({vertexColors:true}),
    trim:new T.MeshPhongMaterial({vertexColors:true,shininess:19,specular:0x1b1c20}),
    wheel:new T.MeshPhongMaterial({vertexColors:true,map:texture,color:texture?WHITE:TYRE,specular:0x212226,shininess:46}),brake:light,turn:light.clone()}
  for(let name in m)m[name].name=name
  if(hero&&texture)m['face-glass'].transparent=true
  batches.set(key,m);return m
}
// Keep all other attributes shared. Only the eight bumper UVs vary, so
// every nearby minibus can have a paired front and rear number, including
// in the software renderer, without a material change or another draw.
let fleetIndex=0
const bodyVariants=[]
function registered(body,index){
  if(bodyVariants[index])return bodyVariants[index]
  const copy=new T.BufferGeometry()
  for(const [key,value] of Object.entries(body.attributes))copy.setAttribute(key,key==='uv'?value.clone():value)
  copy.setIndex(body.index)
  copy.boundingSphere=body.boundingSphere
  const attr=copy.attributes.uv,base=body.userData.plateVertex
  const left=index%16*312,top=5750+Math.floor(index/16)*62
  for(let j=0;j<8;j++){
    const right=[1,2].includes(j%4)!==(j>=4)
    attr.setXY(base+j,...uv(left+(right?309:3),top+([0,1].includes(j%4)?60:2)))
  }
  bodyVariants[index]=copy
  return copy
}
function fleetRegistration(i){
  const letters='BCDFGHJKLMNPRSTVWXYZ'
  const pair=n=>letters[Math.floor(n/letters.length)%letters.length]+letters[n%letters.length]
  return pair(37*i+71)+' '+String(11+i*13%89)+' '+pair(199*i+7)+' GP'
}
export function createSiyaya(color=WHITE,hero=false){
  const geometry=hero?(highShapes??={...shell(true),wheel:wheel(true)}):(normalShapes??={...shell(false),wheel:wheel(false)})
  const mats=getMaterials(color,hero),root=new T.Group()
  root.name=hero?'Jozi Siyaya':'siyaya'
  const n=hero?0:fleetIndex++%64
  root.userData.registration=hero?'JL 16 ZH GP':fleetRegistration(n)
  const attach=name=>{
    const shape=!hero&&name==='face-paint'?registered(geometry[name],n):geometry[name]
    let m=new T.Mesh(shape,mats[name])
    m.castShadow=hero&&(!m.material.transparent||name==='face-glass');m.receiveShadow=true;m.name=name;root.add(m);return m
  }
  const wheels=[]
  for(let name of ['face-paint','face-glass','trim'])attach(name)
  if(hero){
    geometry.cabin??=cabin()
    const interior=attach('cabin')
    interior.castShadow=false;interior.userData.skipCPU=true
  }
  let brake=attach('brake'),flash=attach('turn')
  brake.visible=flash.visible=false
  for(let s of [-1,1])for(let i=0;i<2;i++){
    const m=attach('wheel');m.name=(i?'rear':'front')+(s===1?'-right':'-left')
    m.scale.x=s;m.position.set(s*(i?.700:.725),R,wheelZ[i]);m.rotation.order='YXZ'
    wheels.push(m)
  }
  root.userData.brake=on=>brake.visible=!!on
  root.userData.hazard=on=>flash.visible=!!on
  root.userData.drive=(speed,steer,dt)=>{
    for(let i=0;i<4;i++){
      let m=wheels[i];m.rotation.x-=speed*dt/R
      if(!(i%2))m.rotation.y=steer
    }
  }
  return root
}
