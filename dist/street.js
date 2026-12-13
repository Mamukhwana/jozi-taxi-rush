import {stopWatch} from './stop-watch.js'
import {rankFrame} from './precision.js'
import {compact} from './device.js'
import {isWashBlock,washBay} from './wash.js'
import {isWorkshopBlock,dealership} from './workshop.js'
import {rankKind} from './variants.js'
import {sandton} from './sandton.js'
import {riders} from './riders.js'
import {curb} from './curb.js'
import {newtown} from './newtown.js'
import {roadSurface,lines,pavement,forecourt} from './asphalt.js'
import * as T from './three.module.js'
import {edges,nodes,lights,street,blocks,northBlocks,X,west,Z,HALF,rng,dist,stops} from './roads.js'
import {createArchitecture} from './architecture.js'
import {vehicle} from './fleet.js'
import {createLife} from './life.js'

const pi=Math.PI
const solid=new T.MeshLambertMaterial({vertexColors:true}),metal=0x586064,tar=0x333735,black=0x191e20
const col=new T.Color()
export class Batch{
  constructor(){this.v=[];this.c=[];this.ix=[]}
  quad(a,b,c,d,color){
    let i=this.v.length/3
    this.v.push(...a,...b,...c,...d)
    col.set(color);for(let k=0;k<4;k++)this.c.push(col.r,col.g,col.b)
    this.ix.push(i,i+1,i+2,i,i+2,i+3)
  }
  tile(x,y,z,w,h,c){
    let l=x-w/2,r=x+w/2,f=z+h/2,b=z-h/2
    this.quad([l,y,f],[r,y,f],[r,y,b],[l,y,b],c)
  }
  box(x,y,z,w,h,d,color){
    let l=x-w/2,r=x+w/2,f=z+d/2,b=z-d/2,u=y+h/2,v=y-h/2
    this.tile(x,u,z,w,d,color)
    this.quad([l,v,f],[r,v,f],[r,u,f],[l,u,f],color)
    this.quad([r,v,b],[l,v,b],[l,u,b],[r,u,b],color)
    this.quad([l,v,b],[l,v,f],[l,u,f],[l,u,b],color)
    this.quad([r,v,f],[r,v,b],[r,u,b],[r,u,f],color)
    this.quad([l,v,b],[r,v,b],[r,v,f],[l,v,f],color)
  }
  add(g,shadow=false,material=solid,metres=4){
    let geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.v,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    geo.setIndex(this.ix);geo.computeVertexNormals()
    if(material.map){
      const uv=[]
      for(let i=0;i<this.v.length;i+=12){
        // Project each rectangular face in world metres, so adjacent
        // sections share mortar courses even when they are separate piers.
        const v=this.v,flat=v[i+1]===v[i+7],side=v[i]===v[i+6]
        for(let j=i;j<i+12;j+=3)uv.push((side?v[j+2]:v[j])/metres,(flat?-v[j+2]:v[j+1])/metres)
      }
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    }
    let m=new T.Mesh(geo,material);m.castShadow=shadow;m.receiveShadow=true
    g.add(m);return m
  }
}
function texture(w,h,draw){
  let c=document.createElement('canvas');c.width=w;c.height=h
  draw(c.getContext('2d'),w,h)
  let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
  return t
}
const signs=new Map()
export function sign(g,text,x,y,z,w,h,yaw=0,background='#126342',fontColor='white',sub=''){
  let key=text+background+sub+w+h
  if(!signs.has(key)){
    let map=texture(768,Math.max(64,Math.floor(768*h/w)),(ctx,W,H)=>{
      ctx.fillStyle=background;ctx.fillRect(0,0,W,H)
      ctx.strokeStyle=fontColor;ctx.lineWidth=H*.02;ctx.strokeRect(6,6,W-12,H-12)
      ctx.fillStyle=fontColor;ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.font='bold '+Math.floor(H*(sub?.38:.66))+'px sans-serif'
      ctx.fillText(text,W/2,H*(sub?.32:.53),W*.93)
      if(sub){ctx.font='bold '+Math.floor(H*.34)+'px sans-serif';ctx.fillText(sub,W/2,H*.74,W*.92)}
    })
    signs.set(key,new T.MeshBasicMaterial({map}))
  }
  let m=new T.Mesh(new T.PlaneGeometry(w,h),signs.get(key));m.position.set(x,y,z);m.rotation.y=yaw;g.add(m)
}
// A black visor, prismatic lens and a faint halo at the edge of each robot.
let lightsM,dot
function lenses(){
  dot=new T.PlaneGeometry(.495,.495)
  lightsM=['#ff2e12','#ffb409','#01e783'].map(tint=>{
    const map=texture(128,128,ctx=>{
      let g=ctx.createRadialGradient(64,63,0,64,64,63)
      g.addColorStop(0,'#fff5bf');g.addColorStop(.24,tint)
      g.addColorStop(.48,tint);g.addColorStop(.54,tint+'ca')
      g.addColorStop(.57,tint+'43');g.addColorStop(1,tint+'00')
      ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
      ctx.fillStyle='#ffffff87'
      for(let i=0;i<10;i++)for(let j=0;j<10;j++){
        let x=35+i*6,y=35+j*6
        if((x-64)**2+(y-64)**2<29**2)ctx.fillRect(x,y,2.8,2.8)
      }
    })
    const m=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
    m.color.setRGB(1.85,1.85,1.85)
    return m
  })
}
function junction(n){
  if(!dot)lenses()
  let g=new T.Group(),b=new Batch(),signals=[]
  for(let i=0;i<4;i++){
    let h=i%2===0,dir=i<2?1:-1,dx=h?dir:0,dz=h?0:dir
    let x=n.x+(dx+dz)*9.18,z=n.z+(dz-dx)*9.18
    b.box(x,1.83,z,.117,3.66,.117,0xf8ac0c)
    b.box(x,.45,z,.18,.8,.18,tar)
    b.box(x,3.26,z,h?.29:.56,1.34,h?.56:.29,black)
    b.box(x-dx*.14,3.26,z-dz*.14,h?.05:.5,1.24,h?.5:.05,0xe7aa15)
    b.box(x-dx*.17,3.26,z-dz*.17,h?.075:.435,1.16,h?.435:.075,0x101519)
    for(let k=0;k<3;k++)b.box(x-dx*.29,3.811-k*.39,z-dz*.29,h?.31:.36,.044,h?.36:.31,black)
    for(let k=0;k<3;k++){
      b.box(x-dx*.211,3.64-k*.39,z-dz*.211,h?.016:.29,.29,h?.29:.016,0x272529)
    }
    let lamp=new T.Mesh(dot,lightsM[0])
    lamp.rotation.y=Math.atan2(-dx,-dz)
    lamp.position.set(x-dx*.223,3.65,z-dz*.223);g.add(lamp);signals.push(lamp)
    if(i===0||i===2){
      b.box(x,4.1,z,.067,1,.067,metal)
      b.box(x,4.3,z,.12,.47,2.85,metal)
      sign(g,street(false,n.i,n.x,n.z),x-dx*.065,4.3,z,2.8,.42,-dx*pi/2,'#175e52')
    }else{
      b.box(x,4.1,z,.067,1,.067,metal)
      b.box(x,4.3,z,2.85,.47,.12,metal)
      sign(g,street(true,n.j,n.x,n.z),x,4.3,z-dz*.065,2.8,.42,dir===1?pi:0,'#175e52')
    }
  }
  b.add(g,true)
  g.userData.step=t=>{
    let a=lights(n,t)
    signals.forEach((m,i)=>{let v=a[i%2];m.material=lightsM[v];m.position.y=3.64-v*.39})
  }
  return g
}
const masonry={}
export async function preloadRanks(imageFile){
  await Promise.all(['metro-brick','rank-concrete'].map(async name=>{
    const img=await imageFile(name+'.webp')
    if(!img)return
    const map=new T.Texture(img)
    map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping
    map.anisotropy=8;map.needsUpdate=true
    masonry[name]=new T.MeshLambertMaterial({vertexColors:true,map})
  }))
}
function rank(b,city,life,cpu){
  const parked=[]
  let g=new T.Group(),q=new Batch(),mtn=b.rank==='MTN',front=b.z+b.d/2-12,x0=mtn?1160:84
  let w=b.w-26,d=b.d-26
  const left=b.x-w/2,right=left+w,accent=mtn?0xf5b616:0x226041,steel=0x637078
  q.box(b.x,.165,b.z,w,.07,d,0x58585b)
  forecourt(g,b)
  city.rankShops(g,b.x,front-42,w,mtn)
  q.box(b.x,2.8,front-45,w,5.4,5.95,0x666761)
  const rand=rng(mtn?136:456)
  for(let j=0;j<2;j++){
    let z=front-11-j*16
    for(let i=-7;i<=7;i++){
      let x=x0+i*4.55
      if(i%5===0)continue
      q.tile(x+.03,.215,z,2.77,5.56,0x282727)
      q.tile(x+2.1,.22,z,.12,9,0xeeeace)
      const berth=i+7+j*15+(mtn?4:0)
      let v=vehicle(rankKind(berth),0xfafaf7,false,berth);v.position.set(x,.215,z+rand()*.73);v.rotation.y=pi+(rand()-.5)*.06
      v.traverse(o=>{if(o.isMesh)o.receiveShadow=true})
      g.add(v);parked.push([v,!!j])
      if(!j){
        q.tile(x,.223,z+4.6,2.95,.14,0xf1d961)
        q.box(x,3.83,z+2.68,1.99,.67,.11,0x292b2b)
        q.box(x,4.46,z+2.68,.051,.75,.07,steel)
        sign(g,'BAY  '+String(i+8).padStart(2,'0'),x,3.83,z+2.75,1.88,.59,0,'#243739')
      }
    }
  }
  // Double girders, concrete plinths and sections of handrail along the
  // passenger walkway. The approach drive remains open at each end.
  for(let x=left+1,k=0;x<=right-.7;x+=8.85,k++){
    const z=front-3
    q.box(x,2.72,z,.41,5.26,.46,0xaaa598)
    q.box(x,.59,z,.56,.75,.59,0x535757)
    q.box(x,1.43,z,.455,1.63,.5,accent)
    q.box(x,.41,z,.59,.32,.64,0x373b39)
    for(let yy of [.84,.97,2.13])q.box(x,yy,z,.46,.066,.506,0x212023)
    q.box(x,4.87,z,.67,.41,.72,0x454849)
    for(let a of [-1,1]){
      q.box(x+a*.22,4.98,front-5.95,.13,.34,11.65,0x636464)
      q.box(x+a*.22,4.84,front-5.95,.22,.048,11.65,0x303536)
    }
    if(x+8.8>=right)continue
    if(x+8.85<=right-.7)rankFrame(q,x,z,compact||cpu)
    q.box(x+4.44,5.39,front+.165,.053,.95,.055,0x333433)
    q.box(x+4.44,4.89,z,1.83,.09,.28,0xfff0d4)
    if(k%4!==0){
      for(let y of [.46,.88,1.23])q.box(x+3.22,y,z+1.53,5.32,.053,.057,steel)
      for(let i=0;i<=3;i++)q.box(x+.58+i*1.76,.75,z+1.53,.068,1.05,.068,steel)
    }
    if(k%2){
      const bench=x+4.6
      q.box(bench,.63,z-.5,3.5,.16,.62,0x897d69)
      q.box(bench,.96,z-.79,3.5,.5,.072,0x58493c)
      for(let side of [-1,1])q.box(bench+side*1.42,.42,z-.5,.13,.4,.54,0x42454a)
    }
    for(let i=0,n=cpu?1:2;i<n;i++){
      let person=life.person(k*5+i)
      person.position.set(x+1.47+rand()*5,.232,z+.2+rand()*.82)
      person.rotation.y=(rand()-.5)*2.75;g.add(person)
    }
  }
  q.box(b.x,5.42,front-6,w,.57,12,0x535e64)
  q.box(b.x,5.4,front,w,.94,.3,accent)
  q.box(b.x,5.92,front,w+.05,.12,.51,0x9a9a8c)
  q.box(b.x,4.94,front,w+.05,.11,.48,0x39393c)
  for(let z=front-14;z>front-42;z-=8){
    q.box(b.x,5.11,z,w,.2,6.3,0x686d6e)
    q.box(b.x,4.8,z+3,w,.38,.21,0x393b3a)
    for(let x=left+3;x<right;x+=13)q.box(x,2.62,z+2,.38,4.9,.38,0x58544c)
  }
  const brick=new Batch(),stone=new Batch()
  const mortar=masonry['rank-concrete']?0xffffff:0xb7b2ac,clay=masonry['metro-brick']?0xfad9c9:0xa54d30
  if(!mtn){
    // Metro Mall. Face brick, open trading galleries, a projecting
    // steel roof and the tall concrete-framed screened entrance.
    stone.box(b.x,6.55,front-d/2-.1,w,1.16,d,mortar)
    q.box(b.x,7.21,front-.45,w,.17,1.3,0x514944)
    brick.box(b.x,9.58,front-d/2-3.8,w-1.2,4.97,d-7.6,clay)
    stone.box(b.x,12.18,front-d/2-3,w-.4,.31,d-6,mortar)
    brick.box(b.x,13.24,front-d/2-4.55,w-.8,1.83,d-9.1,clay)
    q.box(b.x,14.93,front-d/2-2,w+1,.27,d-3,0x485358)
    q.box(b.x,15.13,front-d/2-2,w+1.18,.18,d-2.82,0xbfc1b7)
    for(let x=left+1,k=0;x<right-2;x+=8.85,k++){
      if(k%4!==0){
        q.box(x+4.25,10.43,front-3.73,6.47,2.38,.25,0x1e272a)
        for(let y=9.4;y<=11.56;y+=.4)q.box(x+4.25,y,front-3.46,6.47,.11,.41,0x757372)
        for(let off of [1.3,3.45,5.57,7.3])q.box(x+off,10.4,front-3.34,.08,2.46,.1,0x4e5555)
        stone.box(x+4.25,9.11,front-3.5,6.56,.18,.86,mortar)
      }else{
        brick.box(x+3.85,9.65,front-2.3,7.1,5.1,3.7,clay)
        q.box(x+3.85,12.32,front-2.2,7.51,.25,4.6,steel)
      }
      q.box(x,11,front-1.59,.19,7.74,.21,0x444b4b)
      q.box(x,14.59,front-2.73,.23,.4,5.3,0xa4a9a5)
      q.box(x,8.05,front-.77,.11,1.83,.15,0x525959)
      for(let y of [7.62,8.03,8.45])q.box(x+4.21,y,front-.77,8.43,.071,.068,0x8d908a)
    }
    const tx=54,tz=front-4.02
    brick.box(tx,13.1,tz-1.54,8.91,15.78,5.94,clay)
    q.box(tx,13.68,tz+2.08,8.07,14.48,3.8,0x263035)
    for(let s of [-1,1]){
      stone.box(tx+s*4.24,12.77,tz,.57,17.68,9.28,mortar)
      stone.box(tx+s*4.24,2.13,tz+4.19,.56,4,.88,mortar)
      q.box(tx+s*4.58,12.83,tz+.46,.17,14.2,5.85,0x27343a)
      for(let y of [6.72,10.3,14.1,17.9,20.66])stone.box(tx+s*4.46,y,tz+.57,.54,.38,6.55,mortar)
      for(let off of [-2.45,.55,3.5])q.box(tx+s*4.63,13.22,tz+off,.33,14.82,.15,0x595754)
      for(let y=7.15;y<20.35;y+=.5)q.box(tx+s*4.67,y,tz+.52,.17,.17,5.77,0x8e9898)
    }
    for(let y=6.96,k=0;y<20.87;y+=.39,k++){
      q.box(tx,y,tz+4.17,7.98,.216,.49,k%10<2?0x6e777a:0xd2d1c8)
      q.box(tx,y-.119,tz+4.42,8,.06,.028,0x4b5356)
    }
    for(let x of [-3.85,-1.93,0,1.93,3.85])q.box(tx+x,13.65,tz+4.49,.098,14.6,.18,0x505952)
    for(let y of [6.42,10.48,14.29,18.23,20.82])q.box(tx,y,tz+4.52,8.02,.127,.22,0x444b4a)
    stone.box(tx,21.28,tz,9.28,.71,9.37,mortar)
    q.box(tx,21.83,tz,12.5,.38,12.82,0x51585a)
    q.box(tx,22.12,tz,12.79,.23,13.1,0xbcc4c3)
    q.box(tx,5.61,tz+4.7,8.3,1.26,.21,0x3b3b3d)
    sign(g,'METRO MALL',tx,5.62,tz+4.84,8.21,1.17,0,'#393537','#fff2dc')
  }else{
    // Jack Mincer / Noord. Open upper holding deck over the loading
    // bays, low edge barriers and raised signs visible from Plein.
    stone.box(b.x,5.66,front-d*.5-1.2,w,.59,d-1.9,mortar)
    stone.box(b.x,6.16,front-1.22,w,.58,.41,mortar)
    for(let x=left+1,i=0;x<=right-1;x+=4.39,i++){
      q.box(x,6.84,front-1.22,.104,1.04,.14,0x596267)
      if(i%2===0)stone.box(x,6.44,front-1.22,.55,1.06,.55,mortar)
      if((i%7===3||i%7===4)&&x<right-3){
        const v=vehicle(rankKind(i),0xfafaf7,false,i)
        v.position.set(x,5.96,front-5.1-rand()*.65);v.rotation.y=pi+.44
        v.traverse(o=>{if(o.isMesh)o.receiveShadow=true});g.add(v);parked.push([v,false])
        q.tile(x,5.98,front-5.36,3.4,5.55,0x393b3a)
      }
    }
    for(let y of [6.56,6.85,7.22])q.box(b.x,y,front-1.22,w,.071,.09,0x414749)
    for(let x=left+5;x<right-9;x+=26.43){
      q.box(x,8.01,front-12.3,.18,4.12,.23,steel)
      q.box(x+8.7,8.01,front-12.3,.18,4.12,.23,steel)
      q.box(x+4.35,10.18,front-12.3,10.83,.31,6.9,0x6e7778)
      q.box(x+4.35,10.39,front-12.3,10.94,.12,7,0xb5bbb6)
      q.box(x+4.35,10.15,front-8.82,10.73,.31,.15,accent)
    }
    stone.box(b.x,7,front-61,w,5,12,mortar)
    q.box(b.x,9.58,front-61,w,.55,14,metal)
    for(let x=left;x<right-3;x+=4)q.box(x+1.77,7.49,front-54.96,3.15,1.58,.16,0x46474d)
    for(let x of [x0-15.3,x0+15.3])q.box(x,7.56,front-1.16,.11,3.28,.16,steel)
    q.box(x0,8.37,front-1.14,31.18,1.67,.25,0x303137)
    sign(g,'NOORD    /    JACK MINCER',x0,8.39,front-.97,31,1.57,0,'#272d32','#ffe191')
  }
  for(let [batch,key,width] of [[stone,'rank-concrete',4.2],[brick,'metro-brick',1.94]]){
    if(!batch.v.length)continue
    let part=batch.add(g,true,masonry[key]||solid,width)
    part.layers.enable(1);part.userData.shadowCaster=true
  }
  q.box(x0,5.65,front+.34,19,2.5,.32,black)
  sign(g,mtn?'MTN TAXI RANK':'BREE TAXI RANK',x0,5.65,front+.51,18.8,2.37,0,mtn?'#ffcb12':'#0d5b3a',mtn?'#111820':'#ffffff')
  for(let s of [-1,1]){
    sign(g,mtn?'JACK MINCER':'METRO MALL',x0+s*18,5.4,front+.2,9,.86,0,mtn?'#ffc825':'#115d40',mtn?'#101821':'white')
    q.box(x0+s*8.5,4.6,front+.31,.15,1.04,.09,steel)
    sign(g,mtn?'MTN TAXI RANK':'BREE TAXI RANK',x0+s*8.5,3.88,front+.33,4.85,1.08,pi*.5*s,mtn?'#fac00a':'#0f5b40',mtn?'#111820':'#ffffff')
  }
  let building=q.add(g,true);building.layers.enable(1);building.userData.shadowCaster=true
  // The rear row is hidden behind the first row at street height.
  g.userData.parked=parked
  return g
}
function fixedTransform(){}
function boundary(){
  let b=new Batch()
  for(let s of [-1,1]){
    for(let x of [...X,...west])for(let j=-7;j<=7;j++)
      if(s===1||x!==620)b.box(x+j,.56,(s===1?Z.at(-1):Z[0])+s*8,1,1.12,.48,j%2===0?0xff5f22:0xe7e4d8)
    for(let z of Z)if(s===1||z!==282)for(let j=-7;j<=7;j++)
      b.box((s===1?X.at(-1):west.at(-1))+s*8,.56,z+j,.48,1.12,1,j%2===0?0xff5f22:0xe7e4d8)
  }
  return b
}
// Yield only while building the map so the loading screen and mobile
// OS can paint between expensive groups of blocks.
export function* buildStreets(scene,cpu,environment){
  yield .02
  const random=rng(772),city=createArchitecture(9,environment),life=createLife(35,cpu),set=[]
  yield .12
  roadSurface(scene,random,environment)
  const base=scene.children.at(-1)
  boundary().add(scene)
  let area=new T.Group();scene.add(area)
  const streetFurniture=scene.userData.streetFurniture=[]
  function slot(o,p,r,update){
    if(!update){
      o.updateMatrixWorld(true)
      o.traverse(m=>{m.matrixAutoUpdate=false;m.matrixWorldAutoUpdate=false})
      // World-space static blocks have already been transformed. Three's
      // default updater otherwise visits every hidden child each frame.
      // Walkers animate via their own updateMatrixWorld() in life.js.
      o.updateMatrixWorld=fixedTransform
    }
    o.visible=false;area.add(o);set.push({o,x:p.x,z:p.z,r,update})
  }
  yield .18
  let parts=new Map()
  for(let e of edges){
    if(e.a.north){
      const g=new T.Group()
      lines(e).add(g)
      g.traverse(m=>m.layers.enable(1))
      slot(g,{x:(e.a.x+e.b.x)*.5,z:(e.a.z+e.b.z)*.5},e.length*.5+(cpu?268:488))
      continue
    }
    let key=Math.floor(e.a.i/2)*100+Math.floor(e.a.j/2)
    if(!parts.has(key))parts.set(key,{g:new T.Group(),x:e.a.x+85,z:e.a.z+85})
    lines(e).add(parts.get(key).g)
  }
  for(let a of parts.values()){a.g.traverse(m=>m.layers.enable(1));slot(a.g,a,cpu?300:510)}
  for(let n of nodes){
    if(n.edges.length<3)continue
    let o=junction(n);slot(o,n,cpu?108:200,o.userData.step)
  }

  let washSite
  yield .23
  function buildBlock(b,i){
    if(isWashBlock(b)){
      const rear=city.block(b.x,-57.4,b.w-27,45.8,i)
      rear.position.y=.13;rear.traverse(m=>m.layers.enable(1))
      slot(rear,b,cpu?262:535)
      washSite=washBay(Batch,sign,cpu)
      slot(washSite,b,cpu?160:360)
      return
    }
    if(isWorkshopBlock(b)){
      slot(dealership(),b,cpu?262:535)
      return
    }
    let obj=b.newtown?newtown(Batch,sign,b.x,b.z,b.w-27,b.d-27,b.newtown):b.rank?rank(b,city,life,cpu):city.block(b.x,b.z,b.w-27,b.d-27,i)
    if(!b.rank){obj.position.y=.13;obj.traverse(m=>m.layers.enable(1))}

    slot(obj,b,b.rank?(cpu?155:320):(cpu?262:535))
    slot(pavement(b),b,cpu?167:370)
    const furniture=curb(b,Batch,sign,cpu)
    if(furniture){
      streetFurniture.push(furniture)
      slot(furniture,b,b.rank||b.newtown?(cpu?155:264):(cpu?99:173))
    }
    // Reserve the solid footprint of street furniture before scattering
    // people. Keep the random sequence independent of placement retries.
    const occupied=furniture?.userData.occupied||[],g=new T.Group()
    if(b.rank)for(const x of b.rank==='MTN'?[1138,1187]:[43,103])
      occupied.push([x,b.rank==='MTN'?-105.5:-11.5,6.55,2.42])
    const clear=(x,z,w,d)=>!occupied.some(([u,v,a,c])=>Math.abs(x-u)<w+a&&Math.abs(z-v)<d+c)
    function prop(mesh,x,z,yaw,w=.327,d=w){
      occupied.push([x,z,w,d])
      mesh.position.set(x,.14,z);mesh.rotation.y=yaw;g.add(mesh)
    }
    for(let s of [-1,1]){
      let w=b.w*.5-10,d=b.d*.5-10,x=b.x+s*w,z=b.z+s*d,yaw=s>0?0:pi
      for(let t=0;t<Math.floor(w/14);t++){
        if(b.rank&&t===1)continue
        const id=Math.floor(random()*30),tx=b.x-w+10+t*30
        if(clear(tx,z+s*.35,.42,.42))prop(life.tree(id),tx,z+s*.35,yaw,.42)
      }
      if(random()>.36){
        for(const a of [9,14,5])if(clear(b.x+a*s,z-1.1*s,1.52,1.115)){
          prop(life.vendor(i+s+5),b.x+a*s,z-1.1*s,yaw,1.52,1.115)
          break
        }
      }
      if(b.newtown&&Math.abs(x+275)<13){
        for(let t of [-.68,-.45,-.14,.24,s>0?.613:.433])prop(life.tree(i+Math.round((t+2)*8)),x,b.z+d*t,yaw)
      }else prop(life.tree(i+3),x,b.z+s*d*.38,yaw)
      // The walking lane is 3.1 m back from the kerb. Offset its
      // centre when a stop already has a queue at the block midpoint.
      if(life.walker){
        const station=stops.find(a=>Math.abs(a.z-z)<10&&Math.abs(a.x-b.x)<w)
        for(const u of [-.5,.53,-.7,0,.7]){
          const lane=b.x+s*u*(w-8.5)
          if(station&&Math.abs(station.x-lane)<13.5||!clear(lane,z-1.35*s,8.5,.458))continue
          prop(life.walker(i*7+s*3),lane,z-1.35*s,yaw,8.5,.458)
          break
        }
        if(!cpu||b.newtown)prop(life.walker(i*13+s),x-1.35*s,b.z-s*13,s*pi/2,.458,8.5)
      }
      let number=b.rank?17:cpu?4:9
      for(let t=0;t<number;t++){
        let u=(random()-.5)*1.8,v=random()*2.9-2,side=t%3===2
        let px=side?x+v*s:b.x+w*u,pz=side?b.z+d*u:z+v*s
        if(!side&&stops.some(a=>Math.abs(a.z-pz)<10 && Math.abs(a.x-px)<5))continue
        const id=Math.floor(random()*24),turn=yaw+random()*3.4-1.7
        for(const delta of [0,1.29,-1.29,2.46,-2.46]){
          const a=side?px:px+delta,c=side?pz+delta:pz
          if(clear(a,c,.361,.361)&&!stops.some(t=>Math.abs(t.x-a)<4&&Math.abs(t.z-c)<10)){
            prop(life.person(id),a,c,turn)
            break
          }
        }
      }
    }
    if(furniture)delete furniture.userData.occupied
    slot(g,b,cpu?103:175)
  }
  for(let i=0;i<blocks.length;i++){
    buildBlock(blocks[i],i)
    if(i%3===0)yield .23+.64*i/blocks.length
  }
  yield .88
  for(const b of northBlocks)slot(pavement(b),b,cpu?212:410)
  sandton({scene,base,environment,Batch,sign,city,life,slot,cpu})
  yield .96
  let outer=new T.Group()
  for(let i=0;i<80;i++){
    let b=new Batch(),x=-300+random()*2100,z=-430+random()*1160,h=random()*90+15
    if(i%2)x=i%4===1?-475:1660
    else z=i%4===0?-370:640
    if(z===-370&&Math.abs(x-620)<90)continue
    b.box(x,h/2,z,38,h,39,0x98a2a6);b.add(outer)
  }
  scene.add(outer)
  for(let [kind,x,z] of [['hillbrow',1240,-710],['carlton',1136,622],['ponte',1990,-570]])scene.add(city.landmark(kind,x,z))
  const ride=riders(scene,life,cpu),watch=stopWatch(scene,life,cpu)
  return function renderStreet(game,door,lodScale=1){
    let p=game.walker||game.p
    for(let {o,x,z,r,update} of set){
      let d=(p.x-x)**2+(p.z-z)**2
      o.visible=d<r*r
      if(!o.visible)continue
      update?.(game.time)
      o.userData.lod?.(Math.sqrt(d)*(cpu?1.8:1)*lodScale)
      if(o.userData.parked)for(const [v,behind] of o.userData.parked){
        const r2=(p.x-v.position.x)**2+(p.z-v.position.z)**2
        const full=lodScale<=1&&!cpu
        const range=behind?(full?110:64):(full?180:cpu?84:125)
        v.visible=r2<range*range
        if(v.visible)v.userData.lod?.(Math.sqrt(r2)*lodScale,cpu)
      }
    }
    washSite?.userData.animateWash(game)
    watch(game)
    ride(game,door)
  }
}

export function streets(...args){
  const work=buildStreets(...args)
  let state
  do state=work.next();while(!state.done)
  return state.value
}
