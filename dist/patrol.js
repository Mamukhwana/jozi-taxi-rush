// SPU hatchback inspired by Joburg's October 2019 Golf GTI fleet.
// The fleet announcement and press photographs are design references.
// Draw the vinyl, lettering, city seal and lamp details locally once.
// Reuse the wheel and GP plate rig with a longer, wider, lower body.
import * as T from './three.module.js'
import {createPolo} from './polo.js'
import {finishVehicle} from './finish.js'
const orange='#ff5714',black='#121621',lemon='#e9ef45',gold='#f5b922'
const converted=new WeakMap()
let paint,alloy

function decalPage(src){
  // The two doors have independent UVs to keep the lettering legible
  // on both sides. Copy only the approved civilian glazing and contours.
  const c=document.createElement('canvas');c.width=1440;c.height=1620
  const ctx=c.getContext('2d'),k=c.width/4000
  ctx.drawImage(src,0,0,c.width,1080)
  ctx.drawImage(src,0,0,src.width,src.height/2,0,1080,c.width,540)
  function panel(x,y,s=1){
    ctx.save();ctx.translate(x*k,y*k);ctx.scale(k*s,-k)
  }
  function poly(fill,points,stroke,width=1){
    ctx.beginPath()
    for(let i=0;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1])
    if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
  }
  function circle(x,y,r,col){
    ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
  }
  function type(str,x,y,w,h,colour,flip=1){
    ctx.save();ctx.translate(x,y);ctx.fillStyle=colour
    ctx.font='bold 100px Arial, DejaVu Sans, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.scale(flip*w/Math.max(1,ctx.measureText(str).width),-h/77)
    ctx.fillText(str,0,3);ctx.restore()
  }
  function badge(x,y,r,s=1){
    // Gold radiating star, enclosed civic device, gold crown and scroll.
    ctx.save();ctx.translate(x,y);ctx.scale(r*s/100,r/100)
    const star=[]
    for(let i=0;i<24;i++){
      const a=-Math.PI*i/12,d=i%2?76:104
      star.push(d*Math.sin(a),d*Math.cos(a))
    }
    poly(gold,star,black,4)
    for(let i=0;i<12;i++){
      ctx.rotate(Math.PI/6)
      poly('#855824',[0,99,0,56,19,67])
    }
    for(const [d,col] of [[73,black],[69,'#fdf8d7'],[56,'#212c42'],[50,gold],[45,'#16804e']])circle(0,0,d,col)
    poly(black,[-31,34,31,34,31,-12,0,-37,-31,-12],gold,3)
    poly(gold,[-27,9,29,9,29,-1,-27,-1])
    for(let i=-1;i<=1;i++){
      poly(gold,[-35+i*22,52,-28+i*22,87,-18+i*22,69,-11+i*22,94,-3+i*22,53],black,2)
      circle(i*18,20,6,gold)
    }
    poly(gold,[-97,-48,-45,-62,0,-65,45,-62,97,-48,90,-78,0,-95,-90,-78],black,4)
    type('METRO POLICE',0,-76,144,15,black)
    ctx.restore()
  }
  for(const s of [1,-1]){
    panel(2000,s>0?1500:4500)
    const orangePaint=ctx.createLinearGradient(0,180,0,940)
    for(const [p,col] of [[0,'#9b310d'],[.21,'#ef4309'],[.69,orange],[.92,'#ff6013'],[1,'#ff7a2b']])orangePaint.addColorStop(p,col)
    // Wrap the reflective lower sweep across the wheel arches. White
    // diagonal, amber return and the dark pinstripe meet the bonnet.
    poly(orangePaint,[-1550,184,1667,184,1667,989,1299,983,971,956,580,794,262,713,-191,586,-665,430,-1070,382,-1550,348])
    poly(lemon,[-1550,351,-1012,388,-656,436,0,644,558,803,967,966,1672,1009,1672,986,965,946,565,779,260,694,-190,564,-665,416,-1012,364,-1550,327])
    poly(null,[-1527,316,-1012,353,-665,406,-191,551,267,683,568,768,971,936,1672,977],black,13)
    poly(null,[-736,372,-210,484,602,669,1137,744,1672,775],'#ecead7',25)
    poly(null,[-736,354,-210,464,602,649,1137,724,1672,755],black,11)
    poly(null,[-941,222,980,227],black,33)
    // Preserve the door shuts across the reflective vinyl.
    for(const a of [[-670,245,-693,562,-671,803],[286,247,272,601,306,908],[733,253,831,263,1012,598,1145,938]]){
      poly(null,a,'#27180ec9',6)
      poly(null,a.map((x,i)=>i%2?x:x+6),'#fff6',3)
    }
    badge(-388,757,131,s)
    type('METRO POLICE',-388,591,417,54,black,s)
    type('JMPD',-357,316,354,72,'#fff',s)
    type('Joburg',504,886,315,77,black,s)
    type('a world class African city',507,828,308,20,black,s)
    type('SPECIAL PATROL UNIT',564,474,472,59,black,s)
    type('METRO POLICE',-1186,771,488,64,black,s)
    ctx.restore()
  }
  // The bonnet is viewed at a very shallow angle in the front chart.
  // Compress letters vertically to keep them upright over its slope.
  panel(1000,3000,-1)
  for(const s of [-1,1]){
    ctx.save();ctx.scale(s,1)
    poly(orange,[490,717,798,846,689,962,203,962])
    poly(lemon,[465,716,496,722,226,963,181,963])
    poly(orange,[518,203,826,189,827,349,757,341])
    poly('#191b1e',[0,185,517,185,760,231,763,254,489,215,0,214])
    poly('#20262c',[554,240,595,391,806,453,803,284])
    for(let j=0;j<3;j++)poly(null,[572,270+j*44,763,311+j*47],'#697176',9)
    // Facelift projector tubes and two signature L-shaped light guides.
    poly('#212730',[476,577,506,683,745,789,788,786,746,609,567,561])
    for(const [x,y,r] of [[571,630,39],[691,664,49]]){
      circle(x,y,r,'#939da9');circle(x,y,r-6,'#1c222c')
      circle(x,y,r-12,'#394756');circle(x+6,y-4,r-21,'#172232')
      circle(x+9,y+6,8,'#dce1e6')
      poly(null,[x-r-14,y-r-2,x+r-2,y-r-2,x+r+20,y+7],'#d9f6ff',12)
    }
    poly(null,[79,632,495,634,775,771],'#d51622',13)
    poly(null,[91,686,470,687],'#535359',6)
    // Wide honeycomb intake. The registration plate sits in its recess.
    poly('#0c1117',[0,205,432,205,537,387,434,397,0,397])
    for(let y=222,row=0;y<391;y+=31,row++)for(let x=(row%2)*17;x<430+(y-210)*.48;x+=34){
      poly(null,[x-16,y-9,x,y-18,x+16,y-9,x+16,y+8,x,y+17,x-16,y+8,x-16,y-9],'#353a40',4)
    }
    ctx.restore()
  }
  type('GTI',-343,661,109,31,'#f0eae5')
  type('METRO POLICE',0,789,639,45,'#111725')
  ctx.save();ctx.scale(1,.216);badge(0,4090,156);ctx.restore()
  ctx.restore()
  panel(3000,3000)
  poly(orange,[-840,187,840,187,840,698,608,696,569,757,527,971,-527,971,-569,757,-608,696,-840,698])
  poly(orange,[-833,940,833,940,833,997,-833,997])
  poly('#202128',[-822,178,822,178,813,226,-813,226])
  for(const s of [-1,1]){
    ctx.save();ctx.scale(s,1)
    poly('#9c1420',[367,933,597,936,580,743,395,741])
    poly('#530915',[367,909,595,914,575,762,406,759])
    poly(null,[388,901,517,898,546,851,573,842],'#ff493f',16)
    poly(null,[418,815,479,814,513,784,570,783],'#ef2725',11)
    poly(null,[379,936,750,942],'#ff7663',7)
    for(let i=0;i<5;i++)poly(lemon,[i*179,279,i*179+82,279,i*179+165,345,i*179+83,345])
    poly(null,[0,525,510,529,784,557],lemon,26)
    poly(null,[0,502,510,507,784,535],black,12)
    poly(null,[0,566,513,566,618,691],'#682a18',6)
    ctx.restore()
  }
  type('METRO POLICE',0,649,911,99,black)
  type('JMPD',0,1186,724,133,'#f5f7fa')
  type('GTI',-501,716,95,29,'#eeece4')
  badge(429,418,68)
  type('Joburg',-434,416,226,60,black)
  // Restore the raised rear roundel.
  ctx.restore()
  ctx.save();ctx.beginPath();ctx.arc(3000*k,1080-873*k,69*k,0,2*Math.PI);ctx.clip()
  ctx.drawImage(src,0,0,1440,1080);ctx.restore()
  ctx.fillStyle='#fff';ctx.fillRect(1092,1013,90,57)
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
  return texture
}

// Each geometry is converted once per detail level, then instanced by
// the fleet. Leave the donor available to regular city traffic.
function profile(src,panels=false){
  if(converted.has(src))return converted.get(src)
  const g=src.clone(),{position:p,uv}=g.attributes
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.max(0,(y-.67)/.8)
    const deck=Math.max(0,Math.min(1,(z-.28)/.88))
    if(panels){
      const v=uv.getY(i),u=uv.getX(i),body=v>.746&&v<.762&&u>.508&&u<.522
      // A body vertex may fall within the mirror handles' tiny white
      // island. Remap only taps that do not follow the metre-space UV.
      if(body&&(Math.abs(.5+z/4-u)>1e-5||Math.abs(.5+y/3-v)>1e-5))uv.setXY(i,.789,.362)
      else uv.setY(i,(v+.5-(x>0&&v>=.5?1:0))*2/3)
    }
    // Golf's 2.63 m wheelbase, shorter roof at the front, stronger
    // haunches and a more upright C-pillar. Preserve tyre contact.
    p.setXYZ(i,x*(1.069+.016*deck),y*1.06-Math.max(0,y-.614)*.122,
      z*1.064+.049*deck*a-.095*(1-deck)*a)
  }
  g.computeVertexNormals();g.computeBoundingSphere()
  converted.set(src,g);return g
}
function alloys(source){
  const c=document.createElement('canvas');c.width=c.height=384
  const ctx=c.getContext('2d')
  ctx.drawImage(source.map.image,0,0,384,384)
  ctx.translate(192,192)
  function circle(r,col){ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fillStyle=col;ctx.fill()}
  const edge=ctx.createLinearGradient(0,-139,0,139)
  for(const [k,col] of [[0,'#f9faf6'],[.52,'#646769'],[1,'#d8dddf']])edge.addColorStop(k,col)
  circle(142,'#121417');circle(137,edge);circle(131,'#15161b');circle(105,'#535354')
  for(let i=0;i<5;i++){
    ctx.rotate(Math.PI*.4)
    for(const col of ['#15171a',edge]){
      const d=col===edge?9:0
      ctx.beginPath();ctx.moveTo(-33+d,16);ctx.lineTo(-50+d,123)
      ctx.lineTo(29-d,131);ctx.lineTo(1,93);ctx.lineTo(33-d,14);ctx.fillStyle=col;ctx.fill()
    }
  }
  circle(32,'#17191e');circle(28,edge);circle(21,'#161921')
  ctx.drawImage(source.map.image,227,227,58,58,-18,-18,36,36)
  const mat=source.clone();mat.onBeforeCompile=source.onBeforeCompile
  mat.customProgramCacheKey=source.customProgramCacheKey
  mat.map=new T.CanvasTexture(c);mat.map.colorSpace=T.SRGBColorSpace
  return mat
}
export function specialPatrol(id=40){
  const car=createPolo(0xeeeeee,id)
  car.name='JMPD · Special Patrol Unit'
  const shell=car.getObjectByName('paint'),wheel=car.getObjectByName('tyres')
  const tail=car.getObjectByName('tail')
  if(!paint){
    paint=new T.MeshPhongMaterial({name:'patrol-paint',map:decalPage(shell.material.map.image),
      vertexColors:true,specular:0x232934,shininess:78})
    alloy=alloys(wheel.material)
  }
  shell.material=paint;wheel.material=alloy
  const plate=car.getObjectByName('plates')
  plate.scale.set(1.069,1.06,1.064)
  const lod=car.userData.lod
  car.userData.lod=(d,cpu=false)=>{
    lod(d,cpu)
    shell.geometry=profile(shell.geometry,true)
    wheel.geometry=profile(wheel.geometry)
    tail.geometry=profile(tail.geometry)
  }
  for(const d of [85,35,0])car.userData.lod(d)
  return finishVehicle(car)
}
