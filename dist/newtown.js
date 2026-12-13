// Newtown, looking along Miriam Makeba Street. Mapped footprint anchors
// are simplified from OSM ways 26347052, 845023349 and 845023348,
// © OpenStreetMap contributors, ODbL. Heights and elevations are modelled.
// The former electricity workshops and the brewery sit behind different
// setbacks from the road. Their courtyards open towards the north.
import * as T from './three.module.js'
const clay=0xe6b48a,stone=0xc4b4a1,tile=0xb4563d,pale=0xede3cd,
  iron=0x44454a,slate=0x535b5d,teal=0x356962,red=0x973a2e
let wallMat,windowMat
function makeTexture(size,fn){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const c=canvas.getContext('2d')
  let seed=6594
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  fn(c,rand)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8
  return map
}
function brickwork(){
  return wallMat??=new T.MeshLambertMaterial({vertexColors:true,map:makeTexture(512,(c,r)=>{
    c.fillStyle='#b7b8b7';c.fillRect(0,0,512,512)
    for(let j=0;j<64;j++)for(let i=-1;i<21;i++){
      const x=i*25.6+(j&1)*12.8,y=j*8,t=202+r()*49|0
      c.fillStyle='rgb('+t+','+(t-r()*9|0)+','+(t-r()*11|0)+')'
      c.fillRect(x+.4,y+.2,24.9,7.35)
      c.fillStyle='#2b292526';c.fillRect(x+.4,y,24.7,.8)
    }
    for(let k=0;k<11000;k++){
      c.fillStyle=k%2?'#fff2':'#18141021'
      c.fillRect(r()*512,r()*512,r()*4,r()*2)
    }
    for(let i=0;i<60;i++){
      const t=c.createLinearGradient(0,0,0,512)
      t.addColorStop(0,'#321c1000');t.addColorStop(r(), '#241d1411');t.addColorStop(1,'#16131000')
      c.fillStyle=t;c.fillRect(r()*512,0,r()*17,512)
    }
  })})
}
function windowAtlas(){
  return windowMat??=new T.MeshLambertMaterial({alphaTest:.45,side:T.DoubleSide,map:makeTexture(1024,(c,r)=>{
    for(let k=0;k<4;k++){
      c.save()
      c.translate((k%2)*512,Math.floor(k/2)*512)
      if(k<2){
        // Segmental brick arches, a separate stone reveal, wire glass
        // with narrow glazing bars and workshop doors at ground level.
        c.beginPath();c.moveTo(4,506);c.lineTo(4,114);c.bezierCurveTo(82,-26,430,-26,508,114)
        c.lineTo(508,506);c.closePath();c.clip()
        c.fillStyle='#a46b46';c.fillRect(0,0,512,512)
        for(let i=-11;i<=11;i++){
          c.beginPath();c.moveTo(256+i*27,0);c.lineTo(256+i*20,188)
          c.strokeStyle='#fcd4a8';c.lineWidth=2;c.stroke()
        }
        c.beginPath();c.moveTo(22,510);c.lineTo(22,120);c.bezierCurveTo(116,-12,396,-12,490,120)
        c.lineTo(490,510);c.closePath();c.fillStyle='#382d25';c.fill();c.clip()
        c.translate(0,17)
      }
      const g=c.createLinearGradient(20,10,250,489)
      g.addColorStop(0,'#11181c');g.addColorStop(.32,'#465561')
      g.addColorStop(.59,k===1?'#293338':'#686967');g.addColorStop(1,'#1a2328')
      c.fillStyle=g;c.fillRect(32,20,448,472)
      const dx=k===1?112:k===2?74.67:28,dy=k===1?128:k===2?88:27
      for(let x=32;x<476;x+=dx)for(let y=22;y<478;y+=dy){
        c.fillStyle='rgba(2,12,21,'+(r()*.38)+')';c.fillRect(x,y,dx,dy)
        c.fillStyle='#121a20';c.fillRect(x,y,3,dy);c.fillRect(x,y,dx,3)
        c.fillStyle='#c0c4c557';c.fillRect(x+3,y,1,dy);c.fillRect(x,y+3,dx,1)
      }
      if(k<2){
        c.fillStyle='#232229';c.fillRect(250,5,12,495)
        c.fillRect(30,142,457,9);c.fillRect(31,371,456,8)
        if(k===1){
          c.fillStyle='#142125a6';c.fillRect(35,152,439,332)
          for(let x of [226,278]){c.fillStyle='#cec0a1';c.fillRect(x,311,7,56)}
        }
      }
      c.restore()
    }
  })})
}
export function newtown(Batch,sign,x,z,w,d,side){
  const west=side==='west',into=west?-1:1,group=new T.Group()
  group.position.set(x,0,z)
  group.name=west?'CBD • Sci-Bono Discovery Centre':'CBD • SAB World of Beer'
  group.userData.landmarks=[west?'Sci-Bono Discovery Centre':'SAB World of Beer']
  const q=new Batch(),brick=new Batch(),fine=new Batch()
  const panes=[],uv=[],tri=[]
  // Local u is metres inland from the roadside, v metres from the north.
  const X=u=>into*(u-w/2),Z=v=>v-d/2
  const point=(u,y,v)=>[X(u),y,Z(v)]
  const box=(u,y,v,a,h,b,color,g=q)=>g.box(X(u),y,Z(v),a,h,b,color)
  const slab=(a,b,l,r,h,col,m=brick)=>box((a+b)/2,h/2,(l+r)/2,b-a,h,r-l,col,m)
  const road=(str,v,y,width,h,col,fg,sub='',u=.12)=>sign(group,str,X(u),y,Z(v),width,h,-into*Math.PI/2,col,fg,sub)
  function screen(u,y,v,a,h,style,along=false){
    let i=panes.length/3
    for(const [k,t] of [[-1,0],[1,0],[1,1],[-1,1]]){
      panes.push(...point(u+(along?k*a/2:0),y+t*h,v+(along?0:k*a/2)))
      uv.push((style%2+(k>0 ? .991 : .009))/2,1-((style>>1)+(t ? .009 : .991))/2)
    }
    tri.push(i,i+1,i+2,i,i+2,i+3)
  }
  // Two pitches with zinc seams and a recessed ventilation ridge.
  function roof(a,b,v0,v1,y,rise,col){
    const r=(a+b)/2
    for(const u of [a,b]){
      let p=[point(u,y,v0),point(r,y+rise,v0),point(r,y+rise,v1),point(u,y,v1)]
      if((r-u)*into>0)p=p.reverse()
      q.quad(...p,col)
      for(const v of [v0,v1]){
        let pts=[point(u,y,v),point(r,y,v),point(r,y+rise,v),point(u,y,v)]
        if((r-u)*into*(v===v0?-1:1)<0)pts=[pts[0],pts[2],pts[1],pts[3]]
        q.quad(...pts,west?0xb88258:0x99422d)
      }
      for(let v=v0+1.5;v<v1;v+=2.4){
        let p=[point(u,y+.036,v),point(r,y+rise+.036,v),point(r,y+rise+.036,v+.065),point(u,y+.036,v+.065)]
        if((r-u)*into>0)p=p.reverse()
        fine.quad(...p,slate)
      }
    }
    box(r,y+rise+.035,(v0+v1)/2,.38,.12,v1-v0,iron)
  }
  function railing(from,to,offset=1.24){
    box(offset,.29,(from+to)/2,.32,.54,to-from,0xa29482)
    for(let v=from+.08;v<to;v+=2.65){
      box(offset,1.36,v,.14,2.47,.14,iron)
      const n=Math.min(2.65,to-v)
      for(let y of [.69,2.31])box(offset,y,v+n/2,.092,.087,n,iron)
      for(let t=.19;t<n;t+=.196)box(offset,1.5,v+t,.036,1.95,.034,0x313a3b,fine)
    }
  }
  const south=d-1.24,north=south-90
  slab(0,w,0,d,.061,west?0x8b8681:0xae836a,q)
  if(west){
    // The retained electric workshops. Arched industrial windows above
    // solid bearing walls, continuous pilasters, high roof and raised vents.
    const u=2.6,v=north+2.5,main=w-1.1
    slab(u,main,v,south,19.4,clay)
    for(let a=u;a<main-5;a+=18.2){
      let b=Math.min(a+18.2,main)
      roof(a,b,v,south,19.4,2.65,0x86544a)
      box((a+b)/2,22.45,(v+south)/2,3.2,.99,south-v-13,iron)
      box((a+b)/2,23.05,(v+south)/2,3.74,.21,south-v-12.5,red)
    }
    function workshop(U,V,length,n,along=false){
      const unit=length/n
      function part(t,y,front,span,height,depth,color,g=q){
        box(U+(along?t:front),y,V+(along?front:t),along?span:depth,height,along?depth:span,color,g)
      }
      for(let i=0;i<n;i++){
        const t=(i+.5)*unit
        for(let j=0;j<2;j++){
          const level=j?13.17:.42,h=j?5.28:4.19
          screen(U+(along?t:-.12),level,V+(along?-.12:t),unit*.779,h,j?0:1,along)
          part(t,level,-.17,unit*.82,.22,.39,0xba8c68)
          part(t,level-.16,-.065,unit*.81,.092,.145,0x775039)
        }
        if(i%5===1||i%5===2){
          for(let y=5.93;y<12.42;y+=1.37)part(t,y,-.035,unit*.925,.092,.13,0xa87450,fine)
        }
      }
      for(let i=0;i<=n;i++){
        let t=i*unit
        part(t,9.67,-.106,.59,19.24,.44,0xd39d71,brick)
        for(let y of [.751,5.56,12.74,18.82])part(t,y,-.204,.842,.279,.489,0xbb865e)
        part(t,9.67,-.33,.166,18.49,.072,0xc48a62)
        part(t+.33,9.69,-.035,.108,17.61,.078,0x946044)
      }
      for(let [y,h,depth,color] of [[.205,.31,.26,0x847363],[5.51,.29,.44,0xb68861],[12.76,.28,.45,0xbd895d],[19.1,.25,.77,0x815b42],[19.48,.33,.98,red]]){
        part(length*.5,y,-depth*.3,length+.72,h,depth,color)
      }
    }
    workshop(u,v,south-v,16)
    workshop(u,v,main-u,13,true)
    // The north forecourt and central name board face the parking area.
    const centre=u+(main-u)/2
    box(centre,15.52,v-.56,17,7.65,.25,pale)
    sign(group,'SCI-BONO',X(centre),15.42,Z(v-.709),16.83,7.44,Math.PI,'#ece9de','#213953','DISCOVERY CENTRE')
    box(centre,4.87,v-1.8,11.9,.24,3.62,0x615c57)
    for(let a of [-5.39,5.39])box(centre+a,2.4,v-3.28,.16,4.8,.16,slate)
    // Rainwater leaders and tall utility ties bolted into the brickwork.
    for(let k=1;k<16;k+=4)box(u-.451,9.51,v+(south-v)*k/16,.113,18.78,.124,0x464744)
    for(let a of [16,21.16]){
      box(a,9.1,v-.401,.188,6.68,.18,iron)
      for(let y=6.1;y<12.3;y+=.93)box(a,y,v-.423,.835,.28,.285,iron)
    }
    // Repeated windows down the south return.
    for(let a=5;a<main-1.95;a+=5.35){
      screen(a,12.98,south+.05,4.26,5.35,0,true)
      screen(a,.26,south+.051,4.26,4.51,1,true)
      box(a+2.37,9.75,south+.187,.474,19.47,.42,clay,brick)
    }
    box(w/2,19.39,south+.29,w-2,.33,.54,red)
    // The tall grille stands out from the shaded concrete by the street.
    const start=south-62,stop=south-3
    const mid=(start+stop)/2
    box(2.065,9.491,mid,.551,18.85,stop-start+.32,0x948f84)
    for(let k=0;k<10;k++){
      const a=start+2.95+k*5.9
      for(let j=0;j<3;j++){
        const y=1+j*5.9
        box(1.77,y+2.705,a,.124,5.49,5.46,0x424445)
        screen(1.68,y-.26,a,6.065,5.92,3)
      }
    }
    for(let i=0;i<=50;i++)box(1.39,9.493,start+1.18*i,.362,18.91,i%5===0?.153:.069,0x292f31)
    for(let k=0;k<=16;k++)box(1.369,.126+1.17*k,mid,.301,k%5===0?.133:.069,stop-start+.121,0x353839)
    box(1.568,19.12,mid,.92,.404,stop-start+.41,0x888482)
    railing(v+.5,south-.38,.452)
    // Northern parking, perimeter rail, apron and directional board.
    slab(1.1,w-.8,.65,north-5.75,.094,0x636467,q)
    for(let a=7.3;a<w-8;a+=16.25){
      for(let i=0;i<north-13;i+=2.64)box(a,.103,i+3.25,5.2,.013,.083,0xdbd4c5,fine)
    }
    railing(1,north-20);railing(north-10,north+1)
    box(.808,2.16,north-25,.357,4.21,8,0x193956)
    road('SCI-BONO',north-25,2.26,7.91,3.62,'#163755','#ffffff','DISCOVERY CENTRE',.619)
    for(let k=0;k<3;k++)box(.61,4.29,north-25+(k-1)*2.63,.185,.207,2.63,[0xec9b17,0xcc3f36,0x3aa19f][k])
    box(1.58,5.7,north+12.8,.665,2.57,9.78,iron)
    road('SCI-BONO',north+12.8,5.71,9.58,2.39,'#eae6db','#183953','DISCOVERY CENTRE',1.232)
  }else{
    // SAB. Staggered brickwork descends to the gate, with a curved
    // glazed reception drum and a courtyard behind the green roof.
    const corner=south-43
    slab(6.35,w-1,corner,south,14.85,0x9b593f)
    slab(7,26,north+4,corner,12.06,0xb95436)
    slab(26,37,north+17,corner,10.6,0xb46447)
    slab(37,w-1,north+33,corner,8.9,tile)
    roof(6.11,27.92,corner,south,14.85,4.7,teal)
    roof(28,w-1.11,corner,south,14.85,5.61,0x497b70)
    roof(7,26,north+4,corner,12.06,3.1,teal)
    slab(31,w-1,1.19,42,10.51,0xb0634a)
    roof(31,w-1,1.19,42,10.51,4.1,teal)
    for(let k=0;k<7;k++){
      const a=4.06+k*5.84
      box(30.91,5.284,a-2.67,.52,10.526,.626,0xa15339,brick)
      screen(30.91,4.98,a,4.11,4.9,0)
      screen(30.89,.19,a,4.09,3.98,1)
      box(30.8,4.951,a,.58,.182,4.33,0xc89878)
    }
    for(let k=0;k<6;k++){
      const a=33.84+k*5.93
      box(a-2.56,5.284,1.111,.626,10.526,.52,0xa15339,brick)
      screen(a,4.98,1.056,4.11,4.9,0,true)
      screen(a,.19,1.061,4.09,3.98,1,true)
      box(a,4.951,1.009,4.33,.182,.58,0xc89878)
    }
    box(30.86,10.52,21.59,.56,.27,41.07,0x7c4231)
    box(49,10.52,1.03,36.47,.27,.59,0x7c4231)
    for(let a of [26,54]){
      const tall=a===26?17.7:16.8
      box(a,tall*.5,south-5.5,5.24,tall,7.28,0xba6141,brick)
      box(a,tall+.12,south-5.5,5.58,.31,7.6,0x7f4833)
      box(a,tall+.44,south-5.5,5.17,.32,7.34,stone)
    }
    for(let k=0;k<7;k++){
      const v=corner+3.07+k*6.10
      box(6.26,7.41,v-2.92,.42,14.79,.61,0x8c4f39,brick)
      for(let y of [1.14,4.63,8.12,11.61]){
        screen(6.27,y,v,4.36,2.5,3)
        box(6.162,y-.065,v,.46,.174,4.43,0xad8565)
        box(6.25,y+2.55,v,.364,.235,4.43,0x744433)
        box(6.21,y+1.25,v,.156,2.47,.115,iron)
      }
    }
    for(let y of [.45,7.69,14.56,14.84])box(6.17,y,corner+21.49,.684,.26,43.37,y===.45?stone:0x914b38)
    for(let i=1;i<=6;i++){
      const v=north+1+6*i
      box(6.93,5.92,v,.49,11.79,.62,tile,brick)
      screen(6.91,5.42,v+2.78,3.63,4.84,0)
      box(6.82,5.32,v+2.78,.5,.18,4.06,stone)
    }
    for(let a=9.41;a<w-3;a+=5.54){
      box(a-2.75,6.75,south+.11,.48,13.43,.31,0x9b4933,brick)
      screen(a,8.19,south+.08,3.57,3.97,0,true)
      screen(a,1.33,south+.07,3.74,3.75,3,true)
    }
    // High service wall, the paired green doors, and the retaining
    // wall beside a flight of steps down towards the northern entrance.
    const landing=south-32,base=landing-8.04
    slab(.32,6.47,north,south,.116,0xb3664d,brick)
    slab(1.17,6.43,landing,south,4.917,0xa64933)
    box(1.24,4.98,(landing+south)/2,.578,.168,32.16,0x75342c)
    for(let k=0;k<6;k++){
      const a=landing+11.1+3.45*k
      box(1.107,3.71,a,.18,1.124,2.59,0x422e28)
      box(.988,3.682,a,.084,.886,2.32,0x191e20)
      box(1.031,3.066,a,.435,.149,2.66,0x846152)
      box(1.038,2.412,a+1.638,.819,4.81,.515,0xa04a34,brick)
    }
    for(let s of [0,1]){
      const a=landing+2.82+3.83*s
      box(1.081,2.077,a,.194,4.085,3.753,0x25241d)
      box(.962,2.046,a,.128,3.821,3.499,0x264f43)
      for(let i=-10;i<=10;i++)box(.88,2.046,a+i*.161,.056,3.813,.059,0x3b6254,fine)
      for(let y of [.249,2.088,3.875])box(.818,y,a,.075,.109,3.474,0x133c35)
      box(.801,2.054,a,.087,3.796,.082,0x274437)
      box(.765,1.38,a-.118,.082,.265,.054,0x93836c)
    }
    box(1.049,4.178,landing+4.743,.677,.202,7.941,0xb88a6b)
    slab(1.1,6.476,north+1,base,1.661,0xa4412b)
    box(1.18,1.704,(base+north+1)/2,.58,.148,base-north-.99,0x753d2e)
    railing(north+1,base,1.85)
    for(let i=0;i<24;i++){
      const a=base+(i+.5)*.335,y=.116+(i+1)*.165
      box(3.81,y*.5,a,5.046,y,.337,0x898073)
      box(3.811,y,a,5.112,.072,.349,0xb1a79a)
      box(1.22,(y+.447)/2,a,.361,y+.447,.338,0x89857f)
      if(i%3===1)box(1.208,y+.679,a,.063,.926,.066,slate)
    }
    for(let h of [.48,1.169]){
      let p=[point(.998,h+.19,base),point(.998,h+.277,base),point(.998,h+4.237,landing),point(.998,h+4.15,landing)]
      q.quad(...p.reverse(),h<1?stone:iron)
    }
    box(1.57,3.89,north+7,.417,3.64,10.1,0x863c29,brick)
    road('SAB',north+7,4.08,9.71,3.07,'#ede6cf','#ad3822','WORLD OF BEER',1.347)
    // Wide apron at the reception entrance and bridge towards the courtyard.
    slab(.16,31,.8,north-1.9,.121,0xaf7e67,q)
    for(let i=0;i<28;i++)box(14.81,.132,2.3+2.31*i,29,.012,.042,0x92614d,fine)
    const cx=22.35,cv=north-10.4
    const drum=(r0,r1,y,height,color,step=36)=>{
      const pt=(i,r,h)=>point(cx+r*Math.cos(2*Math.PI*i/step),h,cv+r*Math.sin(2*Math.PI*i/step))
      for(let i=0;i<step;i++){
        q.quad(pt(i,r0,y),pt(i,r1,y+height),pt(i+1,r1,y+height),pt(i+1,r0,y),color)
        if(r1>0)q.quad(pt(i+1,r1,y+height),pt(i,r1,y+height),point(cx,y+height,cv),point(cx,y+height,cv),color)
      }
    }
    drum(17.03,17.03,.13,3.82,0x243e3e)
    drum(17.37,17.37,3.86,.54,red)
    drum(17.55,17.55,4.38,2.56,tile)
    drum(17.82,17.82,6.94,.225,0x723f33)
    for(let j=0;j<44;j++){
      const ang=Math.PI*2*j/44
      box(cx+17.07*Math.cos(ang),2.05,cv+17.07*Math.sin(ang),.145,3.81,.145,teal)
      if(j%5===1)box(cx+17.1*Math.cos(ang),2.2,cv+17.1*Math.sin(ang),.998,4.29,.973,tile,brick)
    }
    slab(12.21,33.49,cv+1,cv+19,10.44,tile)
    roof(12,33.7,cv+1,cv+19.3,10.44,4.9,teal)
    for(const s of [-1,1]){
      box(cx+s*3.71,3.59,cv-17.34,1.55,7.08,2.31,tile,brick)
      box(cx+s*1.3,1.96,cv-17.03,2.38,3.6,.131,0x1d3432)
      box(cx+s*2.61,1.96,cv-17.26,.146,3.64,.18,teal)
    }
    box(cx,5.56,cv-17.56,6.14,3.76,.54,pale)
    sign(group,'SAB',X(cx),5.55,Z(cv-17.88),6.04,3.69,Math.PI,'#eee8d8','#b43924','WORLD OF BEER')
    for(let i=0;i<5;i++){
      const a=i*Math.PI/5,b=(i+1)*Math.PI/5
      const pt=t=>point(cx+3.08*Math.cos(t),7.4+1.87*Math.sin(t),cv-17.804)
      q.quad(pt(a),point(cx,7.392,cv-17.804),pt(b),pt(b),pale)
    }
    railing(1.5,cv-22)
    for(let u of [2.61,8.74,14.9,21.06,27.22]){
      box(u,.425,cv-22.41,.24,.779,.249,iron)
      box(u,.716,cv-22.41,.248,.091,.256,0xe9d5ae)
    }
  }
  function cast(mesh){mesh.userData.shadowCaster=true;mesh.layers.enable(1)}
  cast(q.add(group,true));cast(brick.add(group,true,brickwork(),5.51))
  const small=fine.add(group)
  small.layers.enable(1)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(panes,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(tri)
  geo.computeVertexNormals()
  const screenMesh=new T.Mesh(geo,windowAtlas())
  screenMesh.receiveShadow=true;screenMesh.layers.enable(1);group.add(screenMesh)
  group.userData.lod=distance=>{small.visible=distance<236}
  return group
}
