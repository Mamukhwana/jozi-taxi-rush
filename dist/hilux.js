// SA-spec Legend double cab. Original parametric panel model in metres.
// 5325 L, 1900 W, 1815 H, 3085 wheelbase. Tyres 265/60 R18.
// See Toyota SA document 43080MMS, Double Cab Legend, for specifications.
// West and east body surfaces share profiles. Forward is negative Z.
import {panelMap,projectPanels} from './car-panels.js'
import * as T from './three.module.js'
const white=0xffffff,metal=0xa2aaae,satin=0x78818a,shadow=0x12141a,dark=0x282b32,rubber=0x1c1f23,
  red=0x9a0a18,ruby=0xc8111d,chrome=0xd7dfe3,front=[0,0,-1],rear=[0,0,1],up=[0,1,0],f=-1.6725,r=1.4125
const cache=new Map(),colours=new Map(),paints=new Map(),env={value:null},probe={value:null}
const lerp=(a,b,u)=>a+(b-a)*u
function sample(t,keys){
  for(let i=1;i<keys.length;i++){
    const [a,b]=keys[i-1],[c,d]=keys[i]
    if(t<=c)return lerp(b,d,Math.max(0,(t-a)/(c-a)))
  }
  return keys.at(-1)[1]
}
function rgb(col){
  if(!colours.has(col))colours.set(col,new T.Color(col).toArray())
  return colours.get(col)
}
const down=[0,-1,0],black=0x0b0c10,side=s=>[s,0,0]
class Batch {
  constructor(){this.p=[];this.c=[];this.n=[];this.u=[];this.i=[]}
  face(points,col,axis,uv,soft){
    const start=this.p.length/3
    let [a,b,c]=points
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2]
    let i=y*w-z*v,j=z*u-x*w,k=x*v-y*u
    const rev=(i*axis[0]+j*axis[1]+k*axis[2])<0,l=(rev?-1:1)*(Math.hypot(i,j,k)||1)
    for(let n=0;n<points.length;n++){
      this.p.push(...points[n])
      this.c.push(...rgb(Array.isArray(col)?col[n]:col))
      this.n.push(i/l,j/l,k/l)
      this.u.push(...(uv?.[n]||[0,0]))
      if(n>1)this.i.push(start,start+n-(rev?0:1),start+n-(rev?1:0))
    }
    if(soft)for(let n=0;n<points.length;n++){
      const key=points[n].join('_')
      if(!soft.has(key))soft.set(key,[])
      soft.get(key).push((start+n)*3)
    }
  }
  connect(A,B,col,axis,soft=false){
    const normals=soft?new Map():null
    for(let j=0;j<A.length-1;j++)this.face([A[j],A[j+1],B[j+1],B[j]],col,axis,null,normals)
    if(normals)this.smooth(normals)
  }
  smooth(groups){
    for(const vs of groups.values()){
      if(vs.length<2)continue
      let x=0,y=0,z=0
      for(let v of vs){x+=this.n[v];y+=this.n[v+1];z+=this.n[v+2]}
      const den=Math.hypot(x,y,z)||1
      for(let v of vs){this.n[v]=x/den;this.n[v+1]=y/den;this.n[v+2]=z/den}
    }
  }
  box(x,y,z,w,h,d,col){
    const xx=w/2,yy=h/2,zz=d/2
    for(let s of [-1,1]){
      this.face([[x+s*xx,y-yy,z-zz],[x+s*xx,y+yy,z-zz],[x+s*xx,y+yy,z+zz],[x+s*xx,y-yy,z+zz]],col,[s,0,0])
      this.face([[x-xx,y+s*yy,z-zz],[x+xx,y+s*yy,z-zz],[x+xx,y+s*yy,z+zz],[x-xx,y+s*yy,z+zz]],col,[0,s,0])
      this.face([[x-xx,y-yy,z+s*zz],[x+xx,y-yy,z+s*zz],[x+xx,y+yy,z+s*zz],[x-xx,y+yy,z+s*zz]],col,[0,0,s])
    }
  }
  geom(){
    const g=new T.BufferGeometry()
    for(const [slot,a,stride] of [['position',this.p,3],['normal',this.n,3],['color',this.c,3],['uv',this.u,2]])g.setAttribute(slot,new T.Float32BufferAttribute(a,stride))
    g.setIndex(this.i);g.computeBoundingSphere();return g
  }
}
// Synthetic wheel alloy with machined chamfers and 6-lug centre cap. Other
// atlas regions contain a two-tone registration, raised badges and fine type.
function design(){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024
  const ctx=canvas.getContext('2d')
  const path=(p,c)=>{ctx.beginPath();for(let [x,y] of p)ctx.lineTo(x,y);ctx.closePath();ctx.fillStyle=c;ctx.fill()}
  function dot(x,y,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill()}
  function text(t,x,y,w,h,c){ctx.fillStyle=c;ctx.font='bold '+h+'px sans-serif';ctx.textAlign='center';ctx.fillText(t,x,y,w)}
  const gradient=(x,y,d,c)=>{let g=ctx.createLinearGradient(x,y,x,y+d);c.forEach((v,i)=>g.addColorStop(i/(c.length-1),v));return g}
  const iron=gradient(0,0,512,['#666a6d','#27282b','#0e0f12','#45484a','#161617'])
  dot(256,256,258,'#0c0c0d')
  dot(256,256,245,iron)
  dot(256,256,235,'#0b0b0d')
  dot(256,256,196,'#56565a')
  dot(256,256,190,'#6e6d6c')
  dot(256,256,127,'#3a3a3a')
  path([[364,210],[413,177],[449,254],[427,347],[375,321]],'#93928e')
  ctx.save();ctx.translate(256,256)
  for(let k=0;k<6;k++){
    ctx.rotate(Math.PI/3)
    path([[-47,-238],[46,-238],[45,-216],[24,-134],[59,-84],[29,-63],[0,-75],[-31,-63],[-57,-84],[-26,-132],[-47,-216]],'#191a1b')
    path([[-41,-219],[-32,-225],[-16,-135],[-31,-100],[-36,-107],[-25,-138]],'#a5abad')
    path([[41,-219],[35,-220],[16,-130],[37,-103],[45,-105],[28,-138]],'#717981')
    path([[-21,-220],[20,-218],[12,-136],[2,-119],[-7,-136]],'#101113')
    path([[-114,-146],[-73,-182],[-28,-117],[-20,-88],[-62,-89]],'#212325')
    path([[116,-145],[75,-179],[28,-117],[20,-88],[63,-88]],'#2c2d30')
    path([[-123,-146],[-109,-151],[-62,-91],[-75,-94]],'#8b9299')
    path([[122,-146],[102,-159],[68,-89],[74,-94]],'#49494f')
  }
  dot(0,0,108,'#161719');dot(0,0,91,'#2b2c2e')
  for(let k=0;k<6;k++){ctx.rotate(Math.PI/3);dot(0,70,20,'#121214');dot(0,70,11,'#8d9196');dot(0,73,9,'#363737');dot(0,67,5,'#b2b4b6')}
  dot(0,0,44,'#65686c');dot(0,0,41,'#111315')
  for(const [y,a,b] of [[0,34,22],[0,11,21],[-10,27,10]]){
    ctx.beginPath();ctx.ellipse(0,y,a,b,0,0,6.29);ctx.strokeStyle='#ebecee';ctx.lineWidth=4;ctx.stroke()
  }
  ctx.restore()
  for(let i=0;i<8;i++){
    const y=i*111
    ctx.fillStyle='#16171b';ctx.fillRect(516,y,507,111)
    ctx.fillStyle='#e9e8df';ctx.fillRect(523,y+6,493,99)
    ctx.strokeStyle='#28355e';ctx.lineWidth=2;ctx.strokeRect(530,y+12,480,87)
    const reg=['KT 22 LT','DL 58 HX','LG 47 PT','JS 63 FH','JT 23 XR','FR 80 NR','HV 87 HN','HC 36 ZB'][i]
    text(reg,688,y+83,294,79,'#1e2f59')
    dot(866,y+56,18,'#b78d3f');dot(866,y+56,10,'#285278')
    text('GP',943,y+83,97,79,'#1e2f59')
    text('GAUTENG',867,y+96,72,12,'#213453')
    dot(540,y+55,5,'#373d43');dot(1003,y+55,5,'#373d43')
  }
  for(const [j,v] of ['HILUX','LEGEND','TOYOTA','2.8  GD-6','4×4'].entries()){
    if(!j){ctx.fillStyle='#242529';ctx.fillRect(0,512+j*100,500,100)}
    const y=590+j*100
    ctx.save();ctx.transform(1,0,-(j===2?0:.18),1,0,0)
    const x=245+(j===2?0:.18*y)
    text(v,x+3,y+5,448,103,'#0b0d11')
    text(v,x,y,448,103,gradient(0,y-80,78,['#fff','#bfcad5','#484b4e','#e5eaf1']))
    ctx.restore()
  }
  // Clear-cover projector and outer indicator. Use the unused strip
  // beneath the plate chart and share the existing badges draw call.
  ctx.save();ctx.translate(516,890)
  ctx.fillStyle=gradient(0,0,130,['#12151c','#4f5d68','#1d2a3a','#121721','#8996a3'])
  ctx.fillRect(0,0,508,134)
  for(let i=0;i<37;i++){
    const x=i*13.5
    path([[x,28],[x+3,25],[x+11,109],[x+6,111]],i%3?'#d5dff02e':'#080a134a')
  }
  path([[7,52],[374,10],[475,23],[479,32],[376,21],[5,59]],gradient(0,8,52,['#292c35','#f4faff','#9caabb','#fff']))
  path([[22,74],[364,38],[257,64],[195,70],[190,79],[71,80]],gradient(0,50,33,['#f8fafc','#687580','#edf5ff']))
  path([[0,109],[299,96],[395,87],[498,52],[502,71],[400,102],[276,112],[4,121]],gradient(0,77,45,['#8ba3b8','#f5f8ff','#87a0b8','#fff']))
  for(const [x,y,r] of [[132,84,27],[321,68,37]]){
    dot(x,y,r+4,'#121622')
    dot(x,y,r,gradient(0,y-r,2*r,['#bcc8d2','#efe9e2','#28313d','#758598','#fdffff']))
    dot(x,y,r-5,'#232934')
    dot(x,y,r-8,gradient(0,y-r,2*r,['#f6fcff','#485565','#16212f','#040609','#63778b','#e3edff']))
    dot(x-r*.34,y-r*.42,r*.17,'#e1f7ff')
    dot(x-r*.03,y-r*.38,r*.09,'#f2fcffb3')
  }
  for(let i=0;i<9;i++){
    const x=398+i*10
    path([[x,29],[x+5,30],[x+9,72],[x+3,73]],i%2?'#f7e1b5a4':'#d9e3f48a')
  }
  ctx.restore()
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return map
}
// Laminate chart, one image for all four doors and the windscreen.
// Interior silhouettes stay fixed as the street reflection moves.
function laminate(){
  const c=document.createElement('canvas');c.width=512;c.height=512
  const g=c.getContext('2d')
  const rect=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)}
  for(let i=0;i<2;i++){
    g.save();g.translate(0,256*i)
    const grad=g.createLinearGradient(15,0,40,256)
    ;['#172330','#263541','#384652','#53636e','#43525c','#23303a','#121a23'].forEach((c,k)=>grad.addColorStop(k/6,c))
    rect(0,0,512,256,grad)
    for(const x of (i?[137,381]:[128,384])){
      rect(x-25,160,4,33,'#152028');rect(x+25,160,4,33,'#152028')
      g.fillStyle='#1a252b';g.beginPath();g.roundRect(x-41,109,82,58,12);g.fill()
      g.fillStyle='#10171d';g.beginPath();g.roundRect(x-79,181,158,129,30);g.fill()
    }
    if(!i){
      rect(0,207,512,48,'#11171ccc')
      g.beginPath();g.arc(146,221,54,0,Math.PI*2);g.strokeStyle='#10171bcf';g.lineWidth=9;g.stroke()
    }
    for(let j=0;j<7;j++){
      const x=48+j*77
      g.fillStyle=j===1||j===5?'#a0bcc72b':'#a0bfc711'
      g.beginPath();g.moveTo(x,0);g.lineTo(x+36,0);g.lineTo(x-117,256);g.lineTo(x-174,256);g.fill()
    }
    if(!i){
      g.beginPath();g.arc(423,187,14,0,Math.PI*2);g.fillStyle='#b2b5aa';g.fill()
      for(let j=0;j<4;j++)rect(415,180+j*4,16,1,'#444c54')
    }
    g.restore()
  }
  const t=new T.CanvasTexture(c);t.anisotropy=2;t.colorSpace=T.SRGBColorSpace
  return t
}
function windshieldUV(g){
  const {uv,position,normal,color}=g.attributes
  for(let i=0;i<uv.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    const front=normal.getZ(i)<-.35&&Math.abs(x)<.92
    const u=front?.5-x/1.60:(z+1.18)/1.87
    uv.setXY(i,Math.max(.009,Math.min(.991,u)),(front?.5:0)+Math.max(.01,Math.min(.49,(y-1.24)*.962)))
    const k=Math.abs(x)>.929?1.7:front?1:.75
    color.setXYZ(i,k,k,k)
  }
  return g
}
const mats={}
function reflect(mat,amount,glass=false){
  mat.onBeforeCompile=shader=>{
    shader.uniforms.cityEnv=env;shader.uniforms.localEnv=probe
    const uniforms=(env.value?'uniform sampler2D cityEnv;\n':'')+(probe.value?'uniform samplerCube localEnv;\n':'')
    shader.fragmentShader=uniforms+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 refl=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float fresnel=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      vec3 sky=mix(vec3(.055,.065,.08),vec3(.41,.52,.64),smoothstep(0.,.47,refl.y));
      ${env.value?'sky=texture2D(cityEnv,equirectUv(refl)).rgb;':''}
      ${probe.value?'sky=mix(sky,textureCube(localEnv,refl).rgb,.64);':''}
      outgoingLight=outgoingLight*(${glass?'.46':'.94'}-.31*fresnel)+sky*(${amount}+.29*fresnel);
      #include <opaque_fragment>
    `)
  }
  mat.customProgramCacheKey=()=>['hilux',amount,!!env.value,!!probe.value].join(':')
  return mat
}
function materials(){
  if(mats.trim)return
  mats.trim=new T.MeshPhongMaterial({vertexColors:true,specular:0x151619,shininess:49})
  mats.glass=reflect(new T.MeshPhongMaterial({map:laminate(),vertexColors:true,shininess:121,specular:0x434958}),.152,true)
  mats.glass.name='face-paint'
  mats.labels=new T.MeshPhongMaterial({map:design(),vertexColors:true,alphaTest:.31,shininess:38,specular:0x292929})
  mats.stop=new T.MeshBasicMaterial({color:0xff1b09})
  mats.stop.color.multiplyScalar(2)
  mats.trim.name='bumper-trim'
}
export function setHiluxEnvironment(photo,cube){env.value=photo;probe.value=cube}
export async function preloadHilux(){
  if(typeof document==='undefined')return
  materials();panelMap('hilux')
  for(let i=0;i<3;i++)shared(i)
  for(let i=0;i<8;i++)registration(i)
}
function build(level){
  const near=level===0,detail=level<2,shell=new Batch(),trim=new Batch(),glass=new Batch(),labels=new Batch(),stop=new Batch(),wheels=new Batch()
  function decal(b,p,axis,x,y,w,h){
    const u=x/1024,v=1-y/1024,j=u+w/1024,k=v-h/1024
    b.face(p,white,axis,[[u,v],[j,v],[j,k],[u,k]])
  }
  function plate(y,z){
    const sign=Math.sign(z)
    trim.box(0,y,z-sign*.008,.56,.138,.027,shadow)
    return [[-.26*sign,y+.056,z+sign*.008],[.26*sign,y+.056,z+sign*.008],[.26*sign,y-.056,z+sign*.008],[-.26*sign,y-.056,z+sign*.008]]
  }
  const glassGroups=new Map()
  const zNodes=[[-2.61,.58],[-2.57,.695],[-2.505,.785],[-2.414,.86],[-2.286,.895],[-2.13,.912],[-1.55,.92],[-1.25,.91],[-.3,.905],[.61,.91],[.795,.88],[.81,.898],[2.26,.902],[2.395,.895],[2.464,.85],[2.515,.756]]
  const yNodes=[[.36,-.044],[.451,-.025],[.528,-.003],[.612,-.003],[.704,-.006],[.807,-.012],[.912,-.011],[1.06,.009],[1.179,.002],[1.212,-.003],[1.247,-.019],[1.265,-.033],[1.285,-.047],[1.573,-.102],[1.71,-.153],[1.782,-.202],[1.803,-.245]]
  const width=(z,y)=>sample(z,zNodes)+sample(y,yNodes)
  const top=z=>sample(z,[[-2.61,1.126],[-2.45,1.167],[-2.20,1.211],[-1.85,1.226],[-1.34,1.25],[-1.245,1.26],[.6,1.268],[.75,1.25],[.799,1.245],[.812,1.265],[2.46,1.265],[2.515,1.225]])
  const base=z=>sample(z,[[-2.61,.49],[-2.34,.405],[-1.02,.398],[.75,.398],[.812,.393],[1.79,.393],[2.42,.555],[2.53,.585]])
  const wheelAt=z=>z<0?f:r
  const arc=near?[[0,.881],[.17,.874],[.255,.851],[.325,.808],[.391,.738],[.441,.646],[.467,.552],[.48,.406],[.49,.366]]:[[0,.884],[.213,.87],[.361,.781],[.451,.64],[.486,.389]]
  const edge=z=>Math.max(base(z),sample(Math.abs(z-wheelAt(z)),arc))
  const bonnetZ=[-2.61,-2.57,-2.505,-2.414,-2.286,-2.13,-1.81,-1.50,-1.33,-1.245]
  const skirtH=near?[.453,.511,.618,.779,.911,1.06,1.177,1.221,1.25]:[.542,.928,1.208]
  const toSide=(s,z,y,pad=0)=>[s*(width(z,y)+pad),y,z]
  for(const s of [-1,1]){
    const sideFace=side(s),point=(z,y,o=0)=>toSide(s,z,y,o)
    function line(points,w,c=dark,pad=.003){
      const a=[],b=[]
      if(!near&&w<.009)return
      const pts=[points[0]]
      for(let i=1;i<points.length;i++){
        const [a,b]=points[i-1],[c,d]=points[i],cuts=[]
        for(const [k] of yNodes){let t=(k-b)/(d-b);if(t>.008&&t<.992)cuts.push(t)}
        for(const [k] of zNodes){let t=(k-a)/(c-a);if(t>.008&&t<.992)cuts.push(t)}
        for(const t of cuts.sort((p,q)=>p-q))pts.push([lerp(a,c,t),lerp(b,d,t)])
        pts.push([c,d])
      }
      if(near)points=pts
      for(let i=0;i<points.length;i++){
        const [z,y]=points[i],prev=points[Math.max(0,i-1)],next=points[Math.min(i+1,points.length-1)]
        const dx=next[0]-prev[0],dy=next[1]-prev[1],h=w*.5/(Math.hypot(dx,dy)||1)
        a.push(point(z-dy*h,y+dx*h,pad+.003));b.push(point(z+dy*h,y-dx*h,pad+.003))
      }
      trim.connect(a,b,c,sideFace)
    }
    for(const [start,end] of [[-2.61,.779],[.812,2.515]]){
      const zlist=[start,end,...zNodes.map(p=>p[0]).filter(z=>z>start&&z<end)]
      for(const [distance] of arc){
        const center=start<0?f:r
        zlist.push(center-distance,center+distance)
      }
      const sorted=[...new Set(zlist)].sort((a,b)=>a-b)
      const rows=sorted.map(z=>[edge(z),...skirtH.map(y=>Math.min(top(z),Math.max(y,edge(z)))),top(z)])
      const groups=new Map()
      for(let j=1;j<sorted.length;j++){
        const z0=sorted[j-1],z1=sorted[j],H=rows[j-1],J=rows[j]
        for(let k=1;k<H.length;k++){
          if(H[k]===H[k-1]&&J[k]===J[k-1])continue
          const quad=[point(z0,H[k-1]),point(z1,J[k-1]),point(z1,J[k]),point(z0,H[k])]
          if(H[k]===H[k-1])quad.pop()
          if(J[k]===J[k-1])quad.splice(1,1)
          const paint=(p)=>p[1]<.49?0xa6a7a8:p[1]<.58?0xd1d2d3:p[1]<.72?0xdfe0e1:p[1]<.825?0xeaebec:p[1]<.95?0xf8f8f8:white
          shell.face(quad,quad.map(paint),sideFace,null,groups)
        }
        const toEdge=(z,w)=>[s*w,edge(z),z]
        trim.face([point(z0,H[0]),point(z1,J[0]),toEdge(z1,.585),toEdge(z0,.585)],black,down)
      }
      shell.smooth(groups)
    }
    // Four sculpted arch mouldings and the graphite insert on each shoulder.
    for(let ax of [f,r]){
      const inner=[],ridge=[],outer=[],lip=[]
      const sections=[[-.495,.52],[-.47,.638],[-.41,.781],[-.358,.877],[-.301,.933],[-.225,.954],[-.144,.959],[0,.962],[.17,.957],[.258,.947],[.337,.914],[.409,.822],[.473,.668],[.493,.532]]
      for(const [off,H] of (near?sections:sections.filter((el,i)=>i!==2&&i!==4&&i!==6&&i!==9&&i!==11))){
        const z=ax+off,low=edge(z)
        const m=(H+low)/2
        inner.push([s*.946,low,z]);ridge.push([s*.95,m,z])
        outer.push(point(z,Math.max(H,low+.013),.009));lip.push([s*.896,low-.012,z])
      }
      trim.connect(inner,ridge,0x23262c,sideFace,true);trim.connect(ridge,outer,0x414449,sideFace,true)
      trim.connect(inner,lip,rubber,down)
      if(detail){
        const q=(x,y,w)=>[w*s,y,ax+x]
        trim.face([q(-.169,.957,.938),q(.162,.957,.938),q(.133,.895,.953),q(-.132,.895,.953)],0x6c7076,sideFace)
        trim.face([q(-.135,.934,.95),q(.13,.934,.95),q(.11,.914,.954),q(-.113,.914,.954)],shadow,sideFace)
        trim.box(s*.761,.316,ax+.481,.262,.266,.035,rubber)
      }
      trim.face([[s*.6,.36,ax-.493],[s*.6,.927,ax-.493],[s*.6,.927,ax+.499],[s*.6,.36,ax+.499]],black,sideFace)
    }
    // Cabin pillars and side windows. Narrower roof than lower doors.
    const roofZ=[-1.245,-1.14,-.969,-.788,-.678,-.556,-.42,-.219,.486,.604,.673,.735,.779]
    const crown=[1.26,1.356,1.501,1.637,1.703,1.753,1.779,1.799,1.802,1.79,1.76,1.674,1.253]
    const ribs=roofZ.map((z,i)=>[top(z),Math.min(crown[i],1.422),Math.min(crown[i],1.608),Math.min(crown[i],1.718),crown[i]])
    const roofNormals=new Map()
    for(let j=1;j<roofZ.length;j++){
      const z0=roofZ[j-1],z1=roofZ[j],H=ribs[j-1],J=ribs[j]
      for(let k=1;k<H.length;k++){
        if(H[k-1]===H[k]&&J[k-1]===J[k])continue
        const quad=[point(z0,H[k-1]),point(z1,J[k-1]),point(z1,J[k]),point(z0,H[k])]
        if(H[k]===H[k-1])quad.pop()
        if(J[k]===J[k-1])quad.splice(1,1)
        shell.face(quad,white,sideFace,null,roofNormals)
      }
    }
    shell.smooth(roofNormals)
    const roofWing=(z,y,t)=>[s*width(z,y)*t,y+(1-t*t)*Math.min(.013,(y-1.26)*.09),z]
    const cabin=(z,y,t)=>[s*width(z,y)*t,y+(1-t*t)*Math.min(.013,(y-1.26)*.09),z-(1-t*t)*Math.max(0,1.725-y)*.18]
    if(detail){
      // A shaded mirror mount on the central laminate.
      if(s>0){
        trim.box(0,1.636,-.858,.217,.051,.043,0x191f27)
        trim.box(0,1.676,-.844,.018,.049,.023,shadow)
      }
      // Wipers parallel the base of the glass. The rear carries a slender
      // sliding pane frame and rubber sill just above the load bin.
      const wp=(u,h)=>[u*s,h,-1.355+u*u*.129+(h-1.27)*1.108]
      trim.face([wp(.044,1.312),wp(.573,1.296),wp(.573,1.307),wp(.044,1.324)],rubber,front)
      trim.face([wp(.29,1.282),wp(.571,1.298),wp(.571,1.309),wp(.29,1.292)],shadow,front)
      const backPost=(x,y)=>[s*x,y,.782-(y-1.261)*.09]
      trim.face([backPost(.174,1.289),backPost(.186,1.289),backPost(.186,1.662),backPost(.174,1.662)],0x191c21,rear)
      trim.face([backPost(0,1.279),backPost(.719,1.279),backPost(.719,1.3),backPost(0,1.3)],0x151619,rear)
      trim.face([backPost(0,1.64),backPost(.641,1.64),backPost(.641,1.671),backPost(0,1.671)],0x151619,rear)
    }
    const band=near?[0,.5,.87,.91,.96,1]:[0,.54,.879,.939,1]
    for(let j=1;j<roofZ.length;j++){
      const z0=roofZ[j-1],z1=roofZ[j]
      const sideAt=(k,t)=>k<6?cabin(roofZ[k],crown[k],t):roofWing(roofZ[k],crown[k],t)
      for(let k=1;k<band.length;k++){
        const p=[sideAt(j-1,band[k-1]),sideAt(j-1,band[k]),sideAt(j,band[k]),sideAt(j,band[k-1])]
        const dir=[s*.08,.58,j<6?-1:j>10?1:0]
        if((j>=1&&j<=5||j===12)&&k<4)glass.face(p,j===12?0x14202a:0x29343b,dir,null,glassGroups)
        else if((j>=1&&j<=5||j===12)&&k===4||j>5&&j<11&&k===4&&detail)trim.face(p,shadow,dir)
        else shell.face(p,white,dir)
      }
    }
    const panes=[[
      [-1.14,1.258,1.284],[-1.068,1.262,1.378],[-.851,1.268,1.565],[-.696,1.27,1.664],[-.551,1.272,1.709],[-.343,1.277,1.738],[-.202,1.28,1.743]],
      [[-.143,1.28,1.746],[.342,1.29,1.749],[.49,1.304,1.744],[.533,1.362,1.736],[.581,1.477,1.699],[.607,1.572,1.646]]]
    for(const pane of panes){
      for(let j=1;j<pane.length;j++){
        const A=pane[j-1],B=pane[j]
        const unit=(t,h)=>point(t[0],lerp(t[1],t[2],h),.024)
        for(let n=0;n<(near?3:1);n++){
          const u=n/3,v=near?(n+1)/3:1
          glass.face([unit(A,u),unit(B,u),unit(B,v),unit(A,v)],[0x18232a,0x1f2932,0x15232e][n],sideFace,null,glassGroups)
        }
      }
      const poly=pane.map(([z,y])=>[z,y]).concat(pane.slice().reverse().map(([z,,h])=>[z,h]),[[pane[0][0],pane[0][1]]])
      line(poly,.026,shadow,.03)
    }

    for(let y=0;y<4;y++){
      const A=1.265+y*.122,B=A+.122
      trim.face([point(-.224,A,.031),point(-.095,A,.031),point(-.095,B,.031),point(-.224,B,.031)],rubber,sideFace)
    }
    if(detail){
      line([[.43,1.298],[.433,1.473],[.439,1.609],[.446,1.748]],.019,shadow,.034)
      line([[-1.17,1.241],[-.55,1.25],[-.224,1.257],[.495,1.271]],.009,satin,.027)
      line([[-1.163,1.247],[-1.184,1.186],[-1.202,1.07],[-1.201,.924],[-1.18,.71],[-1.135,.527],[-1.106,.464],[-1.071,.445],[-.163,.445],[.539,.447],[.595,.469],[.636,.551],[.679,.773],[.709,1.052],[.719,1.234],[.712,1.395],[.689,1.578],[.644,1.69],[.604,1.741],[.55,1.76]],.0055,0x4f5355,.013)
      line([[-.14,.442],[-.16,.511],[-.156,.758],[-.168,1.062],[-.159,1.237],[-.156,1.429],[-.157,1.737],[-.157,1.792]],.006,0x4f5558,.018)
      line([[-1.1,.484],[-.141,.475],[.576,.484]],.008,0xb4b4b4,.005)
      for(const z of [-.362,.445]){
        trim.box(s*.913,1.121,z,.022,.049,.168,0x545557)
        trim.box(s*.929,1.121,z,.027,.042,.214,shadow)
        if(near)trim.box(s*.941,1.136,z,.006,.007,.176,satin)
      }
      // Mirror with split cap, reflector and base.
      trim.face([point(-1.211,1.247,.03),point(-1.058,1.247,.03),point(-1.044,1.404,.036)],shadow,sideFace)
      trim.box(s*.947,1.276,-1.079,.185,.036,.074,shadow)
      const shape=[[.94,1.325],[.954,1.383],[1.064,1.388],[1.119,1.361],[1.128,1.327],[1.115,1.275],[1.094,1.262],[.964,1.272],[.94,1.325]]
      const mirror=(z,t)=>shape.map(([x,y])=>[s*lerp(1.036,x,t),lerp(1.327,y,t),z])
      const mid=mirror(-1.087,1)
      trim.connect(mid,mirror(-1.144,.73),dark,front,true)
      trim.face(mirror(-1.144,.73),dark,front)
      trim.connect(mid,mirror(-1.052,.94),shadow,rear)
      glass.face(mirror(-1.05,.88),0x8895a5,rear)
      trim.box(1.045*s,1.303,-1.141,.13,.013,.012,metal)
      if(near&&s<0)line([[.963,.914],[.948,.94],[.949,1.074],[.964,1.096],[1.132,1.096],[1.153,1.071],[1.153,.928],[1.142,.911],[.963,.914]],.006,0x65676a,.006)
    }
    trim.box(s*.89,.365,-.2,.157,.049,1.956,shadow)
    if(near){
      // Step tread grooves.
      for(let i=0;i<3;i++){
        const x=s*(.914+i*.017)
        trim.face([[x,.391,-1.156],[x+s*.007,.391,-1.156],[x+s*.007,.391,.737],[x,.391,.737]],0x494b4c,up)
      }
    }
    if(detail)trim.box(s*.964,.366,-.21,.017,.029,1.881,0x51575c)
    // Open and ribbed load bed.
    trim.box(s*.821,1.266,1.664,.16,.026,1.692,0x191c21)
    shell.box(s*.814,1.17,2.427,.126,.159,.153,white)
    shell.face([[s*.746,1.092,2.521],[s*.873,1.092,2.51],[s*.857,1.25,2.501],[s*.746,1.25,2.501]],white,rear)
    shell.box(s*.817,.643,2.418,.123,.117,.168,white)
    shell.face([[s*.746,.578,2.513],[s*.865,.578,2.51],[s*.868,.709,2.501],[s*.746,.709,2.517]],white,rear)
    trim.box(s*.816,1.018,1.661,.115,.482,1.641,0x303339)
    trim.box(s*.685,.875,r,.154,.224,.791,dark)
    trim.box(s*.683,.761,1.666,.095,.07,1.54,0x1c1d20)
    if(near)for(let j=0;j<5;j++)trim.box(s*(.055+.105*j),.784,1.669,.048,.014,1.45,0x48494c)
    // Longitudinal character lines of the bonnet.
    const section=(z,t)=>{
      const y=top(z),wide=width(z,y)
      return [wide*t*s,y+sample(t,[[0,.043],[.48,.038],[.58,.051],[.73,.051],[.9,.031],[1,0]]),z-(1-t*t)*Math.min(.026,(z+2.61)*.06)]
    }
    for(let j=1;j<bonnetZ.length;j++){
      const marks=detail?[0,.48,.58,.73,.9,1]:[0,.62,1]
      for(let k=1;k<marks.length;k++){
        shell.face([section(bonnetZ[j-1],marks[k-1]),section(bonnetZ[j],marks[k-1]),section(bonnetZ[j],marks[k]),section(bonnetZ[j-1],marks[k])],white,up,null,roofNormals)
      }
    }
    shell.smooth(roofNormals)
    trim.connect([section(-1.245,0),section(-1.245,.74),section(-1.245,1)],[cabin(-1.245,1.26,0),cabin(-1.245,1.26,.74),cabin(-1.245,1.26,1)],shadow,up)
  }
  glass.smooth(glassGroups)
  trim.box(0,.421,.015,1.161,.193,4.869,shadow)
  trim.box(0,.615,-.625,1.114,.186,3.525,0x121318)
  trim.box(0,.39,r,1.416,.107,.115,black)
  trim.box(0,.762,1.662,1.494,.04,1.673,0x2d2e32)
  trim.box(0,.99,.873,1.51,.531,.084,dark)
  trim.box(0,.99,2.43,1.55,.531,.09,dark)
  shell.box(0,.816,.761,1.745,.814,.035,0xcac9c7)
  trim.box(0,.816,.795,1.725,.823,.036,0x292a2b)
  // Radiator, grille surround, hood lip and skid plate.
  const cap=(z,X,Y,c,B=trim)=>B.face(X.map(([x,y])=>[x,y,z]),c,Y)
  const ff=(x0,y0,x1,y1,z,c,B=trim)=>cap(z,[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],front,c,B)
  const rr=(x0,y0,x1,y1,z,c,B=trim)=>cap(z,[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],rear,c,B)
  const facepath=(path,z,s=1)=>path.map(([x,y])=>[s*x,y,z])
  const sweep=(P,Q,z,t,s,c,B=trim,axis=front)=>B.connect(facepath(P,z,s),facepath(Q,t,s),c,axis)
  ff(-.644,.45,.644,.808,-2.611,shadow)
  cap(-2.612,[[-.65,.794],[.65,.794],[.485,1.171],[-.485,1.171]],front,shadow)
  trim.box(0,.486,-2.566,1.19,.138,.096,dark)
  trim.box(0,.45,-2.43,1.26,.073,.264,black)
  const lower=[[0,.443],[.542,.443],[.619,.442],[.704,.49],[.809,.549],[.858,.619],[.893,.636],[.909,.622]]
  const rib=[[0,.837],[.556,.834],[.687,.83],[.734,.856],[.838,.892],[.883,.929],[.909,.962],[.913,.977]]
  const depth=[-2.61,-2.61,-2.576,-2.548,-2.491,-2.428,-2.292,-2.126]
  for(let s of [-1,1]){
    const zFace=(x,y,z)=>[s*x,y,z]
    const cornerAt=(k,section)=>zFace(section[k][0],section[k][1],depth[k])
    for(let k=1;k<depth.length;k++){
      const z0=depth[k-1],z1=depth[k]
      const ring=n=>[cornerAt(n,lower),cornerAt(n,rib),toSide(s,depth[n],top(depth[n]))]
      const A=ring(k-1),B=ring(k)
      if(k<6)shell.face([A[0],B[0],B[1],A[1]],white,[s,0,-1])
      if(k>1&&k<7)shell.face([A[1],B[1],B[2],A[2]],white,[s,0,-1])
      if(k>1&&k<6)shell.face([A[0],B[0],toSide(s,z1,B[1][1]),toSide(s,z0,A[1][1])],white,[s,0,-1])
      if(k>1&&k<6)shell.face([A[0],B[0],toSide(s,z1,edge(z1)),toSide(s,z0,edge(z0))],0xb2b1b0,down)
    }
    // Broad charcoal C-shaped surround, canted inward above the beam.
    const outer=[[0,1.178],[.42,1.173],[.518,1.167],[.583,1.137],[.738,.867],[.748,.803],[.729,.451],[.629,.398],[0,.398]]
    const inner=[[0,1.112],[.412,1.112],[.49,1.107],[.52,1.087],[.648,.842],[.652,.797],[.647,.594],[.586,.526],[0,.526]]
    const raised=outer.map(([x,y],i)=>[lerp(x,inner[i][0],.19),lerp(y,inner[i][1],.19)])
    const recess=inner.map(([x,y],i)=>[lerp(x,outer[i][0],.13),lerp(y,outer[i][1],.13)])
    sweep(outer,raised,-2.584,-2.642,s,0x34373c)
    sweep(raised,recess,-2.642,-2.65,s,0x30333b)
    if(near){
      const crest=raised.map(([x,y],j)=>[lerp(x,recess[j][0],.09),lerp(y,recess[j][1],.09)])
      sweep(raised,crest,-2.645,-2.646,s,0x646974)
      const groove=recess.map(([x,y],j)=>[lerp(x,raised[j][0],.14),lerp(y,raised[j][1],.14)])
      sweep(groove,recess,-2.65,-2.653,s,0x22242b)
    }
    sweep(recess,inner,-2.65,-2.634,s,0x14161c)
    sweep(inner,inner,-2.634,-2.61,s,shadow)
    cap(-2.628,[[0,.847],[s*.59,.847],[s*.652,.812],[s*.653,.684],[0,.684]],front,dark)
    cap(-2.639,[[0,.757],[s*.429,.757],[s*.463,.711],[0,.711]],front,black)
    ff(0,.705,s*.457,.71,-2.642,0x62666a)
    if(near)for(let j=0;j<6;j++){
      const y=.85+j*.042
      for(let n=0;n<10-j*.39;n++){
        const x=(n+(j%2)*.5)*.059
        const sides=[[x,y],[x+.012,y+.014],[x+.044,y+.014],[x+.056,y]]
        sweep(sides,sides.map(([x,y])=>[x,y+.004]),-2.6355,-2.637,s,0x4c5157)
      }
    }
    for(let k=0;k<(detail?6:3);k++){
      const y=.845+k*(detail?.042:.079),w=sample(y,[[.845,.506],[.885,.605],[1.097,.499]])
      ff(0,y,s*w,y+.021,-2.635,0x202227)
      if(near)ff(0,y+.021,s*w,y+.025,-2.636,0x44484b)
    }
    for(let y of [.554,.59,.623,.656])ff(0,y,s*.64,y+.009,-2.632,0x33363b)
    if(near)for(let x of [.181,.324,.477]){
      ff(s*x,.848,s*(x+.011),1.08,-2.623,0x202326)
      ff(s*x,.543,s*(x+.009),.678,-2.625,0x202326)
    }
    const topRail=[[0,1.095],[.46,1.095],[.496,1.088],[.513,1.067],[.581,.95]]
    const bottomRail=[[0,1.052],[.455,1.052],[.468,1.049],[.479,1.039],[.534,.943]]
    sweep(topRail,bottomRail,-2.639,-2.648,s,0xabb1b4)
    sweep(topRail,topRail.map(([x,y])=>[x,y-.012]),-2.646,-2.647,s,chrome)
    const a=[[0,.578],[.527,.578],[.577,.558],[.609,.528],[.665,.415],[.652,.392]]
    const b=[[0,.529],[.489,.529],[.512,.522],[.538,.507],[.56,.447],[.555,.441]]
    sweep(a,b,-2.654,-2.647,s,satin)
    sweep(a,a.map(([x,y])=>[x,y-.016]),-2.654,-2.658,s,metal)
    sweep([[0,.439],[.53,.439],[.558,.454],[.536,.503]],[[0,.384],[.584,.384],[.65,.397],[.579,.528]],-2.654,-2.634,s,satin)
    cap(-2.633,[[0,.521],[s*.507,.521],[s*.551,.434],[0,.434]],front,shadow)
    if(s===1)labels.plateA=plate(.481,-2.6545)

    // The headlamp outer lens wraps into each fender behind the bumper.
    const lamp=(x,y,z)=>zFace(x+.017,y,z-.016)
    const eye=([x,y,z])=>lamp(x,y,z)
    const L1=[[.552,1.082,-2.614],[.609,.943,-2.613],[.653,.915,-2.607],[.776,.939,-2.558],[.87,.975,-2.446],[.904,1.074,-2.314],[.9,1.158,-2.281],[.858,1.171,-2.4],[.786,1.15,-2.513],[.552,1.082,-2.624]].map(eye)
    const scale=(P,t,dx,dy,dz,pad)=>P.map(([x,y,z])=>[lerp(dx*s,x,t)+s*pad*.52,lerp(dy,y,t),lerp(dz,z,t)-pad])
    const rim=L1.map(([x,y,z])=>[x-s*.053,y,z+.057])
    trim.connect(L1,rim,0x282a30,[s,0,-1],true)
    const L2=scale(L1,.94,.76,1.049,-2.582,.005)
    const L3=scale(L1,.855,.76,1.049,-2.582,.009)
    const facing=[s,0,-1]
    trim.connect(L1,L2,0x17181c,facing)
    trim.connect(L2,L3,0x747981,facing)
    if(detail){
      const lensUv=([x,y,z])=>{
        const t=(Math.abs(x)-.57)*1.68+(z+2.64)*1.19
        return [(521+491*Math.min(1,Math.max(0,t)))/1024,1-(896+119*Math.min(1,Math.max(0,(1.089+t*.088-y)/.176)))/1024]
      }
      const centre=lamp(.76,1.052,-2.623)
      for(let i=0;i<L3.length-1;i++){
        const poly=[L3[i],L3[i+1],centre]
        labels.face(poly,white,facing,poly.map(lensUv))
      }
    }
    const ledA=[[.627,.956,-2.634],[.699,.967,-2.61],[.784,.999,-2.561],[.846,1.005,-2.493]].map(eye)
    const ledB=[[.627,.974,-2.634],[.696,.984,-2.61],[.783,1.016,-2.562],[.846,1.024,-2.493]].map(eye)
    trim.connect(ledA.map(([x,y,z])=>[x+s*.004,y,Math.max(-2.661,z-.03)]),ledB.map(([x,y,z])=>[x+s*.004,y,Math.max(-2.661,z-.03)]),0xc4ced7,facing)
    if(near){
      const blade=[[.636,1.035,-2.645],[.689,1.036,-2.635],[.749,1.046,-2.619],[.773,1.057,-2.605]].map(eye)
      trim.connect(blade,blade.map(([x,y,z])=>[x,y-.025,z]),0xa8adb0,facing)
      trim.connect(blade,blade.map(([x,y,z])=>[x,y+.008,z]),0xedfbfd,facing)
    }
    trim.connect([[.605,1.069,-2.632],[.744,1.104,-2.592],[.847,1.13,-2.501],[.892,1.135,-2.401]].map(eye),
      [[.621,1.046,-2.632],[.746,1.078,-2.592],[.845,1.108,-2.5],[.889,1.104,-2.401]].map(eye),0x9babb5,facing)
    function optic(x,y,z,w,h,depth,axis,bands){
      const ring=scale=>Array.from({length:near?13:7},(_,i)=>{
        let a=Math.PI*i/(near?6:3)
        return [s*(x+.022+w*Math.cos(a)*scale),y+h*Math.sin(a)*scale,z-.029+depth*Math.cos(a)*scale]
      })
      for(let j=1;j<bands.length;j++){
        const [d,c]=bands[j]
        trim.connect(ring(bands[j-1][0]),ring(d),c,axis)
      }
    }


    const fog=[[.772,.631,-2.564],[.781,.735,-2.54],[.873,.789,-2.404],[.908,.778,-2.308],[.91,.633,-2.265],[.876,.619,-2.411],[.772,.631,-2.564]].map(eye)
    const surround=scale(fog,.78,.853,.695,-2.488,.012)
    trim.connect(fog,surround,0x32363a,facing)
    trim.face(surround,0x151619,facing)
    trim.connect(fog.slice(0,3),fog.slice(0,3).map(([x,y,z])=>[x+s*.003,y+.007,z-.005]),0x525455,facing)
    const div=[[.876,.786,-2.437],[.92,.796,-2.293],[.937,.711,-2.218],[.937,.623,-2.19],[.913,.608,-2.32]].map(([x,y,z])=>[s*x,y,z])
    trim.face(div,0x292b2e,[s,0,-.27])
    trim.connect(fog,fog.map(([x,y,z])=>[x-.062*s,y,z+.049]),dark,facing)
    if(detail){
      optic(.821,.695,-2.519,.036,.039,.035,facing,[[1],[.86,metal],[.70,0x16181e],[.44,0x505864],[0,0xd7e6f3]])
      for(let j=0;j<3;j++){
        const y=.645+j*.034
        const rib=[[s*.88,y,-2.435],[s*.912,y-.005,-2.34],[s*.935,y-.006,-2.255]]
        trim.connect(rib,rib.map(([x,y,z])=>[x,y+.007,z-.005]),j===1?0x555961:0x383d45,facing)
      }
    }
    if(detail){
      trim.connect([[.601,1.087,-2.625],[.766,1.144,-2.528],[.856,1.168,-2.411],[.906,1.168,-2.278],[.901,1.185,-2.204],[.909,1.215,-1.728],[.903,1.215,-1.25]].map(eye),[[.603,1.094,-2.626],[.766,1.15,-2.528],[.857,1.174,-2.411],[.906,1.174,-2.278],[.901,1.191,-2.204],[.909,1.222,-1.728],[.903,1.222,-1.25]].map(eye),0x383d45,facing)
    }
  }
  // Chrome three-oval badge at the centre of the upper grille.
  const ellipse=(y,z,w,h,t,col,panel=false)=>{
    const count=near?24:10
    const ring=u=>Array.from({length:count+1},(_,i)=>{
      const a=2*Math.PI*i/count
      return [Math.cos(a)*w*u,y+Math.sin(a)*h*u,z]
    })
    if(panel)trim.face(ring(1),col,front)
    else trim.connect(ring(1),ring(t),col,front)
  }
  ellipse(1.001,-2.652,.149,.103,0,0x14171d,true)
  ellipse(1.001,-2.655,.13,.083,.89,chrome)
  ellipse(1.001,-2.657,.042,.079,.7,chrome)
  ellipse(1.034,-2.658,.107,.042,.768,chrome)

  // The load bin drops below the window line, with real inner walls, a
  // recessed gate and wraparound red lamp carriers either side of the hinge.
  trim.box(0,1.263,2.455,1.73,.028,.12,dark)
  const faceH=[[.574,2.46],[.606,2.511],[.647,2.52],[.749,2.517],[.859,2.528],[1.093,2.529],[1.212,2.518],[1.247,2.50]]
  const Xs=[-.744,-.67,-.484,0,.484,.67,.744]
  const close=(x,k)=>[x,faceH[k][0],faceH[k][1]-.014*Math.pow(x/.738,4)]
  for(let j=1;j<faceH.length;j++)for(let k=1;k<Xs.length;k++){
    const x=Xs[k-1],X=Xs[k]
    shell.face([close(x,j-1),close(X,j-1),close(X,j),close(x,j)],j<3?0xdddedd:white,rear)
  }
  trim.box(0,.591,2.451,1.523,.047,.054,shadow)
  for(let s of [-1,1]){
    trim.box(s*.748,.913,2.492,.013,.672,.024,0x292929)
    for(let j=1;j<faceH.length;j++){
      const y0=faceH[j-1][0],y1=faceH[j][0]
      shell.face([[.752*s,y0,2.5],[.752*s,y1,2.5],toSide(s,2.397,y1),toSide(s,2.397,y0)],white,[s,0,1])
    }
    const lensSurround=[[.755,1.109,2.521],[.834,1.112,2.51],[.903,1.09,2.466],[.933,1.031,2.42],[.936,.772,2.419],[.909,.715,2.469],[.858,.694,2.512],[.75,.688,2.524]]
    const skinEdge=lensSurround.map(([x,y,z])=>[s*(x-.025),y+(y>.9?.015:-.012),z-.097])
    trim.connect(lensSurround.map(([x,y,z])=>[s*x,y,z]),skinEdge,0x570816,[s,0,1])
    const lampProfile=[[.754,.693,2.533],[.839,.699,2.514],[.89,.728,2.472],[.923,.781,2.427],[.931,.887,2.412],[.924,1.036,2.41],[.886,1.087,2.465],[.839,1.105,2.512],[.754,1.104,2.533],[.754,.693,2.533]]
    const lamp=lampProfile.map(([x,y,z])=>[x*s,y,z])
    const reduced=(t,d)=>lamp.map(([x,y,z])=>[s*lerp(.829,Math.abs(x),t),lerp(.889,y,t),lerp(2.517,z,t)+d])
    trim.connect(lamp,reduced(.95,.004),0x520916,[s,0,1])
    trim.connect(reduced(.95,.004),reduced(.874,.009),0xef1f24,[s,0,1])
    trim.face(reduced(.874,.009),red,[s,0,1])
    const ext=[[.931,.72,2.394],[.923,.715,2.225],[.922,.747,2.168],[.92,.795,2.162],[.912,1.105,2.452]].map(([x,y,z])=>[s*x,y,z])
    trim.face(ext,0x7e0a15,[s,0,-.17])
    trim.face([ext[0],ext[4],[s*.938,1.039,2.432],[s*.942,.784,2.436]],0xab1023,[s,0,1])
    const ext2=ext.map(([x,y,z])=>[x+s*.004,lerp(.828,y,.87),lerp(2.374,z,.94)])
    trim.face(ext2,0xb20f1e,[s,0,-.15])
    trim.connect([[s*.932,.85,2.235],[s*.934,.85,2.408]],[[s*.932,.869,2.239],[s*.934,.869,2.412]],0x610812,[s,0,0])
    trim.face([[.93*s,.736,2.266],[.931*s,.736,2.414],[.932*s,.839,2.414],[.93*s,.839,2.31]],0x381c23,[s,0,0])
    for(const height of [.749,.943]){
      const n=height>.9?.082:.104
      const corners=[[.769,height,2.546],[.837,height+.003,2.537],[.874,height+.022,2.51],[.869,height+n-.005,2.51],[.842,height+n,2.536],[.768,height+n,2.546]]
      trim.face(corners.map(([x,y,z])=>[s*x,y,z]),0xbbbdbe,[s,0,1])
      if(near)for(let i=0;i<4;i++){
        let y=height+.015+i*.018
        trim.face([[s*.775,y,2.55],[s*.865,y,2.526],[s*.865,y+.006,2.526],[s*.775,y+.006,2.55]],i===2?0x676772:0xe8eef5,[s,0,1])
      }
    }
    const led=[[.761,.895,2.549],[.853,.895,2.54],[.899,.922,2.492],[.907,.975,2.478],[.897,1.037,2.486],[.857,1.073,2.526],[.759,1.079,2.548]]
    const ledB=[[.761,.921,2.549],[.845,.921,2.54],[.879,.947,2.506],[.885,.973,2.496],[.879,1.018,2.504],[.848,1.048,2.531],[.759,1.051,2.548]]
    for(let [batch,pad] of [[trim,0],[stop,.004]]){
      const path=a=>a.map(([x,y,z])=>[s*(x+pad),y,z+pad])
      batch.connect(path(led),path(ledB),ruby,[s,0,1])
    }
    // Rear step bumper with central foothold and sunken plate frame.
    const edgePath=[[.316,2.482],[.342,2.571],[.36,2.611],[.387,2.638],[.429,2.647],[.742,2.647],[.826,2.631],[.864,2.585],[.889,2.528],[.89,2.399],[.879,2.364],[.851,2.345]]
    const row=(y,offset)=>edgePath.map(([x,z])=>[(x-offset*.008)*s,y,z-offset])
    const rows=near?[[.307,.075],[.342,.022],[.396,.006],[.494,0],[.51,.005],[.528,.004],[.568,.019],[.584,.037]]:[[.305,.077],[.343,.026],[.494,0],[.581,.034]]
    const shades=[0x191a1c,0x27292d,0x424345,0x6c6d70,0x232427,0x1f2021,0x313335]
    const smooth=new Map()
    for(let k=1;k<rows.length;k++){
      const A=row(...rows[k-1]),B=row(...rows[k])
      for(let i=1;i<A.length;i++){
        const axis=[i<4?-s:s,0,i>9?-.3:1]
        trim.face([A[i-1],A[i],B[i],B[i-1]],shades[k-1],axis,null,smooth)
      }
    }
    trim.smooth(smooth)
    trim.face(row(.584,.037),0x303236,up)
    trim.box(.603*s,.446,2.447,.47,.229,.242,shadow)
    if(near){
      trim.box(.433*s,.488,2.649,.021,.021,.01,shadow)
      trim.box(.818*s,.488,2.634,.021,.021,.01,shadow)
      trim.box(.335*s,.453,2.514,.029,.216,.186,dark)
    }
  }
  trim.box(0,.444,2.482,.781,.253,.128,shadow)
  trim.box(0,.351,2.567,.729,.068,.191,0x202329)
  if(near)for(let z of [2.573,2.588,2.605,2.622,2.639])trim.box(0,.388,z,.601,.005,.008,0x333434)
  labels.plateB=plate(.485,2.568)
  const panel=[[-.289,1.124],[-.237,1.203],[-.207,1.215],[.207,1.215],[.237,1.203],[.289,1.124],[.289,1.095],[.2,.996],[.122,.981],[-.122,.981],[-.208,.996],[-.289,1.095],[-.289,1.124]]
  const inset=panel.map(([x,y])=>[x*.947,lerp(1.103,y,.938)])
  sweep(panel,inset,2.533,2.553,1,0x3a3d41,trim,rear)
  cap(2.553,inset,rear,0x242529)
  rr(-.19,1.163,.19,1.186,2.555,black)
  rr(-.184,1.167,.184,1.181,2.557,0x7c0a15)
  rr(-.184,1.167,.184,1.181,2.558,white,stop)
  rr(-.115,1.001,.115,1.045,2.557,black)
  trim.box(0,1.05,2.569,.258,.036,.032,0x2e3033)
  const type=(x,y,z,w,h,index)=>{
    const p=[[x-w*.5,y+h*.5,z],[x+w*.5,y+h*.5,z],[x+w*.5,y-h*.5,z],[x-w*.5,y-h*.5,z]]
    decal(labels,p,rear,0,512+index*100,500,100)
  }
  type(0,1.11,2.557,.251,.051,0)
  if(detail){
    type(-.487,.66,2.524,.301,.048,1)
    type(-.578,1.075,2.533,.197,.039,2)
    for(let s of [-1,1]){
      const p=[[-1.183,1.122],[-.979,1.122],[-.979,1.091],[-1.183,1.091]].map(([z,y])=>toSide(s,z,y,.008))
      decal(labels,s===1?[p[1],p[0],p[3],p[2]]:p,side(s),0,812,500,100)
    }
  }
  const chassis=trim
  // Four independent contact patches, rolled six-stud wheel atlas and
  // rounded tyre shoulders. Shader rotates the hub UVs with distance.
  const segments=near?32:14
  for(let s of [-1,1])for(let z of [f,r]){
    const profile=near?[[.643,.25],[.644,.339],[.662,.377],[.692,.388],[.832,.388],[.866,.384],[.889,.366],[.899,.336],[.906,.285],[.904,.248],[.911,.243]]:
      detail?[[.646,.317],[.667,.387],[.868,.387],[.896,.355],[.904,.245]]:[[.648,.367],[.885,.38],[.9,.236]]
    const point=(x,rad,t)=>[s*x,Math.max(0,.385+Math.cos(t)*rad),z+Math.sin(t)*rad]
    const ring=(x,rad)=>Array.from({length:segments+1},(_,i)=>point(x,rad,Math.PI*2*i/segments))
    for(let j=1;j<profile.length;j++){
      const [x0,d0]=profile[j-1],[x1,d1]=profile[j],R1=ring(x0,d0),R2=ring(x1,d1)
      for(let k=0;k<segments;k++){
        const a=Math.PI*2*(k+.5)/segments
        const axis=[s*(d0-d1),Math.cos(a)*(x1-x0),Math.sin(a)*(x1-x0)]
        const col=near?[0,shadow,rubber,0x1c1d1f,0x1c1e21,0x212328,0x19191d,0x232427,0x1e1f21,0x191a1d,0x3f4143][j]:rubber
        chassis.face([R1[k],R1[k+1],R2[k+1],R2[k]],col,axis)
      }
    }
    if(near){
      for(let x of [.735,.807]){
        const A=ring(x,.3885),B=ring(x+.006,.3885)
        for(let k=0;k<segments;k++){
          const a=Math.PI*2*(k+.5)/segments
          chassis.face([A[k],A[k+1],B[k+1],B[k]],0x0f1113,[0,Math.cos(a),Math.sin(a)])
        }
      }
    }
    const [x,rad]=profile.at(-1),rim=ring(x,rad)
    if(near){
      const A=ring(.912,.246),B=ring(.912,.242)
      for(let k=0;k<segments;k++)chassis.face([A[k],A[k+1],B[k+1],B[k]],k<9||k>23?0x9ba1a8:0x4e5157,side(s))
    }
    const uv=p=>[(256-s*(p[2]-z)*252/rad)/1024,1-(256-(p[1]-.385)*252/rad)/1024]
    const centre=[s*(x-.021),.385,z]
    for(let k=0;k<segments;k++){
      const p=[rim[k],rim[k+1],centre]
      wheels.face(p,white,side(s),p.map(uv))
    }
  }
  return {body:projectPanels(shell.geom(),'hilux'),trim:trim.geom(),glass:windshieldUV(glass.geom()),labels:labels.geom(),stop:stop.geom(),wheels:wheels.geom(),front:labels.plateA,rear:labels.plateB}
}
// Distant vehicles share a thin shell. Keep the open bed, tyre openings,
// bright chrome across the radiator, fender shapes and the rake of the cab.
function distant(){
  const body=new Batch(),trim=new Batch(),glass=new Batch(),stop=new Batch(),wheels=new Batch()
  const frame=[[-2.61,.66,1.166],[-2.37,.871,1.194],[-1.27,.892,1.266],[-.914,.801,1.558],[-.583,.728,1.746],[-.351,.671,1.799],[.596,.682,1.793],[.71,.74,1.743],[.775,.858,1.261]]
  const arch=[[-.5,.418],[-.46,.674],[-.35,.841],[-.224,.883],[.185,.884],[.346,.836],[.451,.695],[.48,.41]]
  const nose=front,tail=rear
  const plane=(B,p,q,c,n)=>B.connect(p,q,c,n)
  const flat=(x0,y0,x1,y1,z,c,B=trim)=>B.face([[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]],c,[0,0,z])
  for(let j=1;j<frame.length;j++){
    const [z,x,y]=frame[j-1], [Z,X,Y]=frame[j]
    const b=j===3||j===4||j===8?glass:body
    b.face([[-x,y,z],[x,y,z],[X,Y,Z],[-X,Y,Z]],b===glass?0x202733:white,[0,.6,j===8?1:-1])
  }
  trim.box(0,.479,0,1.276,.174,4.75,shadow)
  for(let s of [-1,1]){
    const dir=[s,0,0]
    for(let C of [f,r]){
      const base=C===f?[-2.61,.463,.659,1.166]:[.807,.417,.876,1.264]
      const end=C===f?[.768,.412,.886,1.266]:[2.503,.562,.855,1.248]
      const sides=[base,...arch.map(([d,h])=>[C+d,h,.904,C===r?1.267:1.24]),end]
      const outer=sides.map(([z,y,w])=>[w*s,y,z])
      const upper=sides.map(([z,y,w,t])=>[w*s,t,z])
      plane(body,outer,upper,white,dir)
      const a=outer.slice(1,-1).map(([,y,z])=>[s*.95,y,z])
      const b=a.map(([,y,z])=>[s*.914,y+.085,z])
      plane(trim,a,b,dark,dir)
      trim.face([[s*.646,.363,C-.496],[s*.646,.894,C-.496],[s*.646,.894,C+.497],[s*.646,.363,C+.497]],black,dir)
      const n=10, p=(x,rad,i)=>[x*s,.38+rad*Math.cos(Math.PI*2*i/n),C+rad*Math.sin(Math.PI*2*i/n)]
      const center=p(.902,0,0)
      for(let i=0;i<n;i++){
        const k=i+1,y=Math.cos((i+.5)*Math.PI*2/n),z=Math.sin((i+.5)*Math.PI*2/n)
        trim.face([p(.64,.381,i),p(.64,.381,k),p(.879,.381,k),p(.879,.381,i)],rubber,[0,y,z])
        trim.face([p(.879,.381,i),p(.879,.381,k),p(.901,.246,k),p(.901,.246,i)],rubber,dir)
        const tri=[center,p(.902,.246,i),p(.902,.246,k)]
        wheels.face(tri,white,dir,tri.map(([x,y,z])=>[.25-s*(z-C),.75+(y-.38)]))
      }
    }
    const roof=frame.slice(2).map(([z,w,y])=>[s*w,y,z])
    const base=roof.map(p=>[s*.886,1.26,p[2]])
    plane(body,roof,base,white,dir)
    const window=(z,y)=>[s*(.913-(y-1.26)*.338),y,z]
    const panes=[[[-1.181,1.274],[-.879,1.532],[-.59,1.699],[-.182,1.738],[-.182,1.276]],[[-.139,1.276],[-.139,1.739],[.524,1.739],[.594,1.554],[.505,1.294]]]
    for(let pane of panes)glass.face(pane.map(([z,y])=>window(z,y)),0x1f262c,dir)
    trim.box(s*.999,1.327,-1.061,.209,.111,.127,dark)
    trim.box(s*.837,1.241,1.665,.144,.042,1.694,rubber)
    trim.box(s*.806,.997,1.671,.118,.46,1.626,dark)
    trim.box(s*.899,.374,-.16,.134,.046,1.896,dark)
    trim.face([[.888*s,.701,2.493],[s*.901,.726,2.201],[s*.9,.834,2.206],[s*.88,1.113,2.491]],red,dir)
    flat(.733*s,.698,.873*s,1.112,2.522,red)
    flat(.765*s,.94,.859*s,1.026,2.526,metal)
    flat(.76*s,.867,.865*s,.925,2.529,ruby,stop)
    trim.face([[s*.534,1.111,-2.625],[s*.626,.928,-2.625],[s*.915,.992,-2.435],[s*.901,1.18,-2.423]],satin,[s,0,-1])
    trim.face([[s*.568,1.08,-2.622],[s*.623,1.036,-2.627],[s*.85,1.103,-2.486],[s*.832,1.132,-2.486]],chrome,[s,0,-1])
  }
  body.box(0,.816,.759,1.76,.842,.022,white)
  trim.box(0,.762,1.667,1.551,.031,1.71,dark)
  trim.box(0,.987,.836,1.51,.514,.067,0x30343a)
  trim.box(0,.997,2.451,1.519,.51,.092,dark)
  flat(-.852,.57,.852,1.246,2.51,white,body)
  trim.box(0,.443,2.52,1.733,.259,.21,dark)
  flat(-.26,.433,.26,.539,2.627,0xd1d0ca)
  flat(-.229,1.02,.229,1.196,2.517,shadow)
  flat(-.2,1.158,.2,1.176,2.523,ruby,stop)
  flat(-.658,.421,.658,1.168,-2.613,dark)
  flat(-.543,.851,.543,1.102,-2.615,shadow)
  flat(-.631,.57,.631,.691,-2.617,black)
  flat(-.488,1.058,.488,1.098,-2.62,chrome)
  flat(-.119,.946,.119,1.095,-2.623,satin)
  flat(-.601,.434,.601,.551,-2.625,satin)
  flat(-.248,.427,.248,.524,-2.63,white)
  return {body:projectPanels(body.geom(),'hilux'),glass:windshieldUV(glass.geom()),trim:trim.geom(),wheels:wheels.geom(),stop:stop.geom(),labels:shared(1).labels}
}

function shared(level){
  if(!cache.has(level))cache.set(level,level===2?distant():build(level))
  return cache.get(level)
}
const plates=[]
function registration(variant){
  const key=variant&7
  if(plates[key])return plates[key]
  const geo=new Batch(),mesh=shared(0),v=1-(key*111+3)/1024,w=v-105/1024
  const uv=[[518/1024,v],[1021/1024,v],[1021/1024,w],[518/1024,w]]
  geo.face(mesh.front,white,front,uv);geo.face(mesh.rear,white,rear,uv)
  return plates[key]=geo.geom()
}
function spin(){
  const paint=mats.labels.clone();paint.name='rotating-alloy'
  paint.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      float along=-dot(modelMatrix[3].xyz,modelMatrix[2].xyz);
      float phase=along*sign(position.x)/.387;
      vec2 dir=vec2(cos(phase),sin(phase));
      vMapUv=vec2(.25,.75)+mat2(dir,vec2(-dir.y,dir.x))*(vMapUv-vec2(.25,.75));
    `)
  }
  paint.customProgramCacheKey=()=> 'hilux-wheels-v1'
  return paint
}
export function createHilux(color=0xeeeae6,variant=0){
  materials()
  if(!paints.has(color)){
    const mat=reflect(new T.MeshPhongMaterial({color,map:panelMap('hilux'),vertexColors:true,specular:0x404344,shininess:72}),.048)
    mat.name='body-paint';paints.set(color,mat)
  }
  mats.wheels??=spin()
  const truck=new T.Group();truck.name='hilux'
  const base=shared(0),components={}
  for(const [name,mat] of Object.entries({body:paints.get(color),trim:mats.trim,glass:mats.glass,labels:mats.labels,stop:mats.stop,wheels:mats.wheels})){
    const part=components[name]=new T.Mesh(base[name],mat)
    part.name=name;part.castShadow=name==='body'||name==='trim'
    part.receiveShadow=true;truck.add(part)
  }
  const reg=new T.Mesh(registration(variant),mats.labels);reg.name='registration';truck.add(reg)
  const lamp=components.stop;lamp.visible=false
  truck.userData.brake=pressed=>lamp.visible=!!pressed
  let previous=0
  truck.userData.lod=(d,cpu=false)=>{
    const level=cpu?(d<14?1:2):d<19?0:d<41?1:2
    if(previous===level)return
    const shape=shared(level)
    for(const name of Object.keys(components))components[name].geometry=shape[name]
    reg.visible=components.labels.visible=level<2;previous=level
    components.trim.castShadow=components.body.castShadow=level<2
  }
  return truck
}
