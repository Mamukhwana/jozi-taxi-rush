// Fictional dealer on the north side of Lilian Ngoyi St, between Harrison and Loveday.
// Coordinates are in world metres, so the bay, collision opening and wayfinding agree.
import * as T from './three.module.js'
import {vehicle} from './fleet.js'
import {tyreContact} from './finish.js'

export const workshop=Object.freeze({name:'Toyota Service',x:486,z:-22,entryX:486,entryZ:-5.6,yaw:0,road:'Lilian Ngoyi St'})
export function isWorkshopBlock(b){return b.i===6&&b.j===2}
export function inWorkshop(game){
  const {x,z}=game.p
  return Math.abs(x-workshop.x)<=2.7&&Math.abs(z-workshop.z)<=3.25
}
export function clearWorkshopCamera(b,cx,cz,p){
  return isWorkshopBlock(b)&&Math.abs(cx-workshop.x)<4.05&&cz>-28.6&&cz<0
}

const pi=Math.PI,red=0xb40923,bright=0xff1333,ink=0x20272b,dark=0x11151b,grey=0x49515c,
  steel=0x929da6,silver=0xc4c9cb,white=0xedece7,yellow=0xffb708,lamp=0xfff8e7

// Batch the frame, trim, lighting strips and fittings separately by finish.
// Project the surface texture in metres so its scale is continuous over the block.
function parts(group,material,shadows=true){
  const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(.5,.5,1,18)
  const pos=[],nor=[],rgb=[],ix=[],uv=[],color=new T.Color(),v=new T.Vector3(),n=new T.Vector3()
  function add(x,y,z,w,h,d,c,shape=cube,angle=0){
    const i=pos.length/3,cos=Math.cos(angle),sin=Math.sin(angle)
    color.set(c)
    for(let j=0;j<shape.attributes.position.count;j++){
      v.fromBufferAttribute(shape.attributes.position,j)
      n.fromBufferAttribute(shape.attributes.normal,j)
      const a=x+v.x*w*cos-v.y*h*sin,b=y+v.x*w*sin+v.y*h*cos,k=z+v.z*d
      pos.push(a,b,k);nor.push(n.x*cos-n.y*sin,n.x*sin+n.y*cos,n.z);rgb.push(color.r,color.g,color.b)
      if(material.map)uv.push((Math.abs(n.x)>.6?k:a)/3,(Math.abs(n.y)>.6?-k:b)/3)
    }
    for(let j of shape.index.array)ix.push(i+j)
  }
  add.disc=(x,y,z,w,h,c)=>add(x,y,z,w,h,w,c,round)
  add.diagonal=(x,y,z,w,h,d,c,a)=>add(x,y,z,w,h,d,c,cube,a)
  add.finish=()=>{
    const geo=new T.BufferGeometry()
    for(let [key,list] of [['position',pos],['normal',nor],['color',rgb]])geo.setAttribute(key,new T.Float32BufferAttribute(list,3))
    if(material.map)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(ix)
    const mesh=new T.Mesh(geo,material)
    mesh.castShadow=shadows;mesh.receiveShadow=true;group.add(mesh)
  }
  return add
}

function canvasMap(w,h,paint){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
  paint(canvas.getContext('2d'),w,h)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
  return tex
}
function concrete(){
  const tex=canvasMap(384,384,(ctx,w,h)=>{
    const pixels=ctx.createImageData(w,h)
    let seed=17303
    for(let i=0;i<pixels.data.length;i+=4){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const v=248-(seed>>26&31)-(seed%47===1?48:0)
      pixels.data.set([v,v,v,255],i)
    }
    ctx.putImageData(pixels,0,0)
    ctx.fillStyle='rgba(34,29,26,.25)';ctx.fillRect(0,0,1,h);ctx.fillRect(0,0,w,1)
  })
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  return tex
}
function oval(ctx,x,y,w){
  ctx.save();ctx.translate(x,y);ctx.scale(w,w)
  ctx.strokeStyle='#e40c2b'
  for(let [cy,rx,ry,size] of [[0,.47,.306,.05],[-.069,.339,.127,.039],[.012,.112,.249,.052]]){
    ctx.beginPath();ctx.ellipse(0,cy,rx,ry,0,0,pi*2);ctx.lineWidth=size;ctx.stroke()
  }
  ctx.restore()
}
function signs(group){
  const sheets=new Map()
  return function(x,y,z,w,h,label,bg='#f9f9f7',fg='#1c252d',yaw=0){
    const key=[w,h,label,bg,fg].join()
    if(!sheets.has(key)){
      const tall=w<h
      const map=canvasMap(tall?384:1024,tall?1024:Math.round(1024*h/w),(ctx,W,H)=>{
        ctx.fillStyle=bg;ctx.fillRect(0,0,W,H)
        ctx.textAlign='center';ctx.textBaseline='middle'
        function text(str,a,b,size,color,width){
          ctx.fillStyle=color;ctx.font='bold '+Math.round(size*H)+'px Arial, DejaVu Sans, sans-serif'
          ctx.fillText(str,a*W,b*H,width*W)
        }
        if(label==='dealer'){
          oval(ctx,.115*W,H/2,.178*W)
          text('TOYOTA',.6,.54,.72,'#e40c2b',.75)
        }else if(label==='pylon'){
          oval(ctx,.5*W,H*.18,.77*W)
          text('TOYOTA',.5,.354,.078,'#e40c2b',.87)
          ctx.fillStyle='#d90728';ctx.fillRect(0,H*.51,W,H*.49)
          text('SERVICE',.5,.61,.065,'white',.89)
          text('01',.5,.748,.135,'white',.9)
          text('24 HOURS',.5,.91,.047,'white',.83)
        }else if(label==='MTN'){
          ctx.strokeStyle='white';ctx.lineWidth=6;ctx.strokeRect(10,10,W-20,H-20)
          text('↑   MTN Taxi Rank',.5,.30,.34,'white',.89)
          text('←   Park Station',.5,.72,.34,'white',.89)
        }else text(label,.5,.536,.685,fg,.91)
      })
      sheets.set(key,new T.MeshBasicMaterial({map}))
    }
    const panel=new T.Mesh(new T.PlaneGeometry(w,h),sheets.get(key))
    panel.position.set(x,y,z);panel.rotation.y=yaw
    group.add(panel)
  }
}

export function dealership(){
  const group=new T.Group()
  group.name='Lilian Ngoyi • Toyota Service'
  const concreteBox=parts(group,new T.MeshLambertMaterial({vertexColors:true,map:concrete()}))
  const box=parts(group,new T.MeshPhongMaterial({vertexColors:true,specular:0x343537,shininess:38,emissive:0x07080a}))
  const glass=parts(group,new T.MeshPhongMaterial({vertexColors:true,opacity:.22,transparent:true,depthWrite:false,specular:0xe2faff,shininess:86}),false)
  const lit=parts(group,new T.MeshBasicMaterial({vertexColors:true,color:new T.Color(1.7,1.7,1.7)}),false)
  const label=signs(group)
  const x=workshop.x

  // Dropped kerb, sealed apron, painted runway and wheel alignment recesses.
  for(let [l,r] of [[438.25,481.9],[490.1,516.75]]){
    concreteBox((l+r)/2,.011,-47,r-l,.216,77.5,0xc6c2bb)
    box((l+r)/2,.061,-8.34,r-l,.158,.18,silver)
    for(let a=l+1.7;a<r;a+=1.7)box(a,.076,-8.34,.017,.13,.19,grey)
  }
  concreteBox(x,-.051,-57.25,8.2,.34,57,0xc6c2bb)
  concreteBox(x,-.059,-18.5,8.2,.126,20.5,0x909697)
  for(let s of [-1,1]){
    box(x+s*3.87,.006,-18.67,.105,.012,20.12,yellow)
    box(x+s*1.53,.006,-19.5,.093,.012,17.16,yellow)
    box(x+s*1.14,.006,-22,.53,.012,7.83,grey)
    for(let i=0;i<45;i++)box(x+s*1.14,.013,-25.74+i*.17,.44,.009,.044,ink)
    for(let j=0;j<11;j++)box(x+s*3.38,.008,-25.98+j*1.61,.8,.01,.15,yellow)
    for(let i=0;i<6;i++)box(x+s*(.075+i*.15),.012,-10.25+i*.14,.18,.012,.43,white)
  }
  box(x,.01,-10.97,.32,.017,1.48,white)
  box(x,.01,-25.96,3.16,.013,.21,yellow)
  box(x,.01,-14.82,7.71,.012,.32,grey)
  for(let i=0;i<90;i++)box(x-3.74+i*.084,.018,-14.82,.041,.008,.24,dark)

  // Parking decks behind the showroom, open slots between parapets.
  concreteBox(477.5,8.2,-55.2,64,16.4,45.2,ink)
  for(let floor=0;floor<5;floor++){
    const y=.18+floor*3.37
    concreteBox(477.5,y,-55.4,68.6,.32,49.9,silver)
    concreteBox(477.5,y+.7,-55.4,68.5,1.14,49.7,0x918d86)
    box(477.5,y+1.3,-55.4,68.66,.085,49.84,steel)
    for(let s of [-1,1]){
      for(let j=0;j<10;j++)lit(447+j*6.76,y+2.72,-55.4+s*22.85,1.46,.092,.13,0xffd397)
      for(let j=0;j<7;j++)lit(477.5+s*32.7,y+2.74,-77+j*7.2,.11,.084,1.48,0xffdbac)
    }
  }
  for(let s of [-1,1]){
    for(let j=0;j<=10;j++)concreteBox(443.55+j*6.79,8.65,-55.4+s*24.68,.52,17.1,.69,silver)
    for(let j=1;j<7;j++)concreteBox(477.5+s*33.9,8.65,-80.17+j*7.08,.63,17.1,.51,silver)
  }
  concreteBox(477.5,16.87,-55.4,68.8,.44,50.1,silver)
  concreteBox(454.4,9.93,-32.92,9,19.5,6.33,0xb9b6af)
  for(let i=0;i<8;i++)box(451.31+i*.87,13.76,-29.73,.28,11.4,.17,grey)

  // Showroom, double height glazing and aluminium mullions.
  box(477.4,5.53,-22.6,69.2,.44,16.84,ink)
  box(477.4,6.53,-22.7,69.2,1.84,16.8,steel)
  box(477.4,7.49,-22.7,69.36,.13,16.96,ink)
  box(477.4,2.72,-30.15,69.2,5.27,.32,white)
  for(let a of [443.1,480.85,511.69])box(a,2.72,-22.41,.57,5.29,15.86,silver)
  for(let j=0;j<24;j++)box(444.34+j*2.88,6.36,-14.25,2.854,2.10,.16,j%3===1?0xd6d8d8:0xced1d2)
  box(477.4,5.39,-14.115,69.33,.15,.25,ink)
  lit(477.4,5.62,-14.13,69.31,.105,.22,0xcb001b)
  glass(462.26,2.66,-14.57,37.64,5.05,.025,0x6497ab)
  for(let j=0;j<13;j++)box(443.54+j*3.12,2.69,-14.49,.09,5.16,.195,ink)
  for(let y of [.22,3.89,5.19])box(462.3,y,-14.49,37.85,.112,.205,ink)
  for(let z of [-16.1,-20.8,-25.5,-29]){
    for(let j=0;j<6;j++)lit(446.46+j*6.29,5.263,z,4.11,.1,.23,lamp)
  }
  box(462.33,2.7,-29.7,37.55,5.4,.53,ink)
  box(462.33,1.26,-29.31,37.55,.16,.26,red)
  box(468.29,.69,-23.64,3.7,1.12,1.11,white)
  box(468.29,1.26,-23.64,3.82,.14,1.16,grey)
  label(463.12,3.44,-29.4,6.63,1.43,'dealer')
  label(465.6,6.5,-14.14,10.17,1.76,'dealer')
  label(450.1,6.5,-14.14,10.03,1.43,'JOHANNESBURG CBD','#303941','white')

  // Service lanes and red portals.
  for(let a of [x,496,506]){
    for(let s of [-1,1]){
      box(a+s*4.55,2.56,-14.7,.9,5.18,.95,red)
      box(a+s*4.37,2.52,-14.095,.48,4.96,.28,red)
      box(a+s*4.43,.62,-13.56,.52,1.16,.39,dark)
      for(let j=0;j<3;j++)box(a+s*4.43,.23+j*.36,-13.552,.53,.173,.40,yellow)
      box(a+s*4.85,2.65,-22.7,.21,5.3,14.4,ink)
      box(a+s*4.64,3.94,-22.7,.33,2.73,14.4,0xdee0dc)
      box(a+s*4.46,1.27,-29.1,.17,2.47,1.34,grey)
      box(a+s*4.46,1.27,-20.80,.17,2.47,10.50,grey)
      box(a+s*4.46,2.71,-22.68,.19,.22,14.24,red)
      box(a+s*4.46,2.53,-22.68,.18,.13,14.24,ink)
      box(a+s*4.37,.113,-20.76,.15,.21,10.34,steel)
    }
    box(a,5.025,-14.44,9.98,.62,.97,red)
    box(a,4.7,-14.71,8.17,.14,.74,ink)
    for(let z of [-16.4,-19.8,-23.2,-26.6,-29.16]){
      box(a,5.1,z,8.77,.34,.17,grey)
      box(a,4.92,z,8.77,.055,.31,steel)
      for(let s of [-1,1])lit(a+s*2.19,4.82,z,2.8,.10,.31,lamp)
    }
    if(a>x){
      let low=a===496?3.77:.18
      box(a,(4.66+low)/2,-14.72,8.16,4.66-low,.11,steel)
      for(let y=low;y<4.67;y+=.14)box(a,y,-14.65,8.16,.028,.07,grey)
      box(a,low,-14.63,8.16,.105,.11,ink)
    }
  }
  label(x,6.52,-14.156,8.31,1.59,'01   SERVICE','#bc0521','white')
  label(496,6.52,-14.156,8.31,1.59,'02   REPAIRS')
  label(506,6.52,-14.156,8.31,1.59,'PARTS')
  label(x,5.028,-13.945,4.71,.485,'DRIVE  IN   •   4.5 m','#ad0520','white')
  lit(x,4.624,-14.56,3.19,.072,.28,0x19e28f)

  // Pools of fluorescent light fade out across the ceramic blockwork.
  // These pre-lit panels keep the fixture count independent of shader cost.
  const lining=canvasMap(1024,384,(ctx,w,h)=>{
    const shade=ctx.createLinearGradient(0,0,0,h)
    for(const [t,c] of [[0,'#383d45'],[.17,'#73797f'],[.465,'#616269'],[.481,'#393d40'],[.545,'#363741'],[.93,'#2a3037'],[1,'#141b1f']])shade.addColorStop(t,c)
    ctx.fillStyle=shade;ctx.fillRect(0,0,w,h)
    for(let k=0;k<4;k++){
      const u=128+256*k,v=64
      const glow=ctx.createRadialGradient(u,v,6,u,v,165)
      glow.addColorStop(0,'rgba(255,249,232,0.73)');glow.addColorStop(1,'rgba(248,244,224,0)')
      ctx.fillStyle=glow;ctx.fillRect(u-176,0,352,280)
    }
    for(let y=0;y<h;y+=19){
      ctx.fillStyle='rgba(18,23,28,.16)';ctx.fillRect(0,y,w,1)
      for(let x=y%38?19:0;x<w;x+=38)ctx.fillRect(x,y,1,19)
    }
  })
  const liningMat=new T.MeshBasicMaterial({map:lining})
  for(let s of [-1,1]){
    const tiles=new T.Mesh(new T.PlaneGeometry(10.49,5.2),liningMat)
    tiles.position.set(x+s*4.355,2.65,-20.80);tiles.rotation.y=-s*pi/2
    group.add(tiles)
    box(x+s*4.33,2.71,-20.8,.09,.22,10.52,red)
    box(x+s*4.33,2.53,-20.8,.1,.13,10.52,ink)
    for(let i=0;i<4;i++){
      const z=-16.87-2.625*i
      box(x+s*4.30,4.60,z,.19,.35,1.03,ink)
      lit(x+s*4.18,4.56,z,.06,.17,.92,lamp)
      for(let u of [-.37,.37])box(x+s*4.13,4.56,z+u,.05,.23,.035,grey)
    }
    for(let y of [3.15,3.32])box(x+s*4.31,y,-20.76,.12,.052,10.44,steel)
    for(let i=0;i<6;i++)box(x+s*4.21,3.23,-16.1-i*1.93,.08,.33,.091,grey)
    label(x+s*4.3,1.61,-18.75,1.34,.78,s===1?'OIL':'TYRES','#26323a','#fafafa',-s*pi/2)
    box(x+s*3.12,5.18,-22.65,.4,.24,14.48,steel)
    for(let j=0;j<13;j++)box(x+s*3.12,5.11,-15.93-j*1.1,.425,.16,.054,ink)
  }

  // Twin post lifts. All protruding parts stay outside the clear width of lane 01.
  for(let a of [x,496])for(let s of [-1,1]){
    const l=a+s*(a===x?4.34:1.67)
    box(l,2.08,-21.77,.39,4.12,.63,red)
    box(l,.126,-21.77,.48,.22,.72,ink)
    box(l,2.15,-21.42,.182,3.45,.074,grey)
    box(l,2.10,-21.365,.071,3.36,.041,silver)
    box(l,1.49,-21.32,.26,.44,.16,ink)
    for(let j=0;j<3;j++)lit(l,1.37+j*.11,-21.23,.076,.049,.031,j===1?bright:yellow)
    if(a!==x)box(a+s*1.13,.95,-21.77,1.36,.15,2.75,yellow)
  }

  // Back wall, shadow boards, red drawer units, tyres and worktops.
  box(x,1.3,-29.87,8.28,2.5,.28,grey)
  box(x,2.72,-29.87,8.28,.22,.28,red)
  label(x,3.78,-29.969,6.92,1.42,'01    TOYOTA SERVICE','#242a30','white')
  for(let s of [-1,1]){
    const a=x+s*2.71
    box(a,.74,-29.32,2.15,1.22,.79,red)
    box(a,1.38,-29.32,2.22,.11,.88,steel)
    for(let j=0;j<7;j++){
      box(a,.25+j*.156,-28.907,2.08,.034,.041,ink)
      box(a,.288+j*.156,-28.88,1.74,.032,.046,silver)
      let height=.22+j*.074
      box(a-.78+j*.25,2.36-height*.5,-29.66,.068,height,.047,silver)
      box(a-.78+j*.25,2.36-height,-29.65,.087,.19,.064,j%2?red:yellow)
    }
    lit(a,2.83,-29.57,2.04,.064,.41,lamp)
    for(let j=0;j<4;j++){
      box(x+s*4.49,.24+j*.61,-27.35,.76,.078,2.32,steel)
      for(let z of [-27.88,-26.96])for(let k=0;k<2;k++){
        box.disc(x+s*4.49,.40+j*.61+k*.238,z,.714,.231,dark)
        box.disc(x+s*4.49,.40+j*.61+k*.238,z,.722,.048,ink)
      }
    }
  }

  // Double-sided roadside pylon and the route gantry kept from this city block.
  box(477,.25,-10.05,1.16,.45,3.07,grey)
  box(477,3.92,-10.05,.61,7.09,2.63,silver)
  for(let s of [-1,1])label(477+s*.312,3.92,-10.05,2.58,7.05,'pylon',undefined,undefined,s*pi/2)
  box(508,3.3,-9,.23,6.6,.23,steel)
  box(508,.39,-9,.44,.54,.44,grey)
  box(508,6.4,-6.05,.19,.15,6,steel)
  box(508,6.35,-4,.24,2.27,7.05,grey)
  for(let y of [5.6,6.35,7.1])box(508.18,y,-4,.12,.10,6.94,steel)
  label(507.87,6.35,-4,6.95,2.17,'MTN','#13583b','white',-pi/2)
  for(let batch of [box,lit,concreteBox,glass])batch.finish()
  group.traverse(m=>m.layers.enable(1))

  for(let [kind,color,a,z,turn,y] of [
    ['hilux',0xf2f1ed,450,-18.24,.56,.12],['quest',0xce192e,460,-18.14,.44,.12],
    ['taxi',0xfefcf6,473.18,-18.8,.48,.12],['quest',0x98a4ae,496,-21.77,0,.96]
  ]){
    const car=vehicle(kind,color,false,2)
    car.userData.lod?.(15,false)
    car.position.set(a,y,z);car.rotation.y=pi+turn
    const shadow=tyreContact(kind)
    shadow.position.set(a,.145,z);shadow.rotation.y=pi+turn
    group.add(car,shadow)
  }
  return group
}
