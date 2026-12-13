// Pavement furniture. Work in a street-facing frame, with z pointing towards
// traffic, x along the kerb, and the origin on top of the paving.
import * as T from './three.module.js'
import {HALF,rng,stops} from './roads.js'

const iron=0x3b4142,steel=0x7e8889,charcoal=0x24272a,paint=0x245454
let artwork

// Sixteen small local prints share one mipmapped page. Use the same artwork
// on a variety of frames, from a clipped newspaper bill to a street banner.
function posters(){
  if(artwork)return artwork
  const c=document.createElement('canvas');c.width=1024;c.height=1536
  const ctx=c.getContext('2d'),rand=rng(1847)
  const cream='#f7ecd6',ink='#161b25',ochre='#f2af2c'
  const rect=(x,y,w,h,t)=>{ctx.fillStyle=t;ctx.fillRect(x,y,w,h)}
  function disc(x,y,r,t){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=t;ctx.fill()}
  function label(s,y,h,t,x=128,w=224){
    ctx.textAlign='center';ctx.font='900 '+h+'px sans-serif';ctx.fillStyle=t;ctx.fillText(s,x,y,w)
  }
  function city(y,c){
    for(let x=0;x<256;){
      const w=12+Math.floor(rand()*26),h=23+rand()*71
      rect(x,y-h,w,h+2,c)
      for(let a=0;a<h-16;a+=9)for(let b=3;b<w-5;b+=6)if(rand()>.7)rect(x+b,y-a-9,3,4,ochre)
      x+=w
    }
    rect(151,y-150,6,158,c);rect(145,y-113,19,15,c);rect(151,y-181,2,60,c)
  }
  for(let i=0;i<16;i++){
    ctx.save();ctx.translate(i%4*256,(i>>2)*384);ctx.beginPath();ctx.rect(0,0,256,384);ctx.clip()
    if(i<3){
      const bg=['#b23923','#332251','#086a76'][i]
      rect(0,0,256,384,bg);disc(120,233,109,ochre);disc(120,233,85,'#e6743c')
      city(299,ink);rect(0,300,256,84,ink)
      label(['BRAAM','JOZI','KASI'][i],66,66,cream)
      label(['MARKET','JAZZ','SOUL'][i],122,67,cream)
      label(['EVERY SATURDAY','LIVE IN NEWTOWN','FRIDAY NIGHTS'][i],340,24,cream)
      label('JOHANNESBURG   •   GP',367,14,ochre)
    }else if(i===3){
      rect(0,0,256,384,'#c03024');label('SISONKE',77,53,cream)
      rect(10,104,236,217,cream);disc(128,211,91,'#b8291c')
      label('10',229,107,cream);label('GB',275,47,cream);label('DATA BUNDLES',363,28,cream)
    }else if(i===4||i===5){
      rect(0,0,256,384,'#e5e1ca');rect(3,6,250,63,i===4?'#196749':'#a4271d')
      label('CITY DAILY',52,43,'white')
      const lines=i===4?['DERBY','FEVER','HITS','JOZI']:['RUSH','HOUR','IN THE','CBD']
      lines.forEach((s,k)=>label(s,134+64*k,68,k===1?'#c4371e':ink))
      label('TODAY   •   SPORT   •   NEWS',369,17,ink)
    }else if(i===6){
      rect(0,0,256,384,ochre);disc(127,150,112,ink);disc(127,150,104,'#f2af2c')
      rect(48,89,159,112,ink);rect(55,102,145,48,cream);rect(116,100,6,55,ink)
      for(const x of [72,183]){rect(x-13,189,26,24,ink);disc(x,174,11,cream)}
      label('TAXI',324,71,ink);label('STOP',364,32,ink)
    }else if(i===7){
      rect(0,0,256,384,'#225346');rect(11,13,234,357,cream);disc(128,140,103,'#c13b35')
      disc(128,140,87,'#164d82');ctx.save();ctx.translate(128,140);ctx.rotate(.79)
      for(let a=0;a<2;a++){rect(-9,-100,18,200,'#c13b35');ctx.rotate(Math.PI/2)}ctx.restore()
      label('NO',303,58,ink);label('STOPPING',347,39,ink)
    }else if(i===8||i===9){
      rect(0,0,256,384,i===8?'#1b5055':'#26313c')
      label('JOBURG',72,54,cream);label('CITY OF GOLD',108,22,ochre)
      disc(128,237,106,i===8?'#d46625':'#2b9290');city(334,ink)
      rect(0,335,256,49,ink);label(i===8?'INNER CITY':'NEWTOWN',368,27,cream)
    }else if(i===10){
      rect(0,0,256,384,'#14395e')
      for(let a=0;a<3;a++){
        ctx.save();ctx.translate(128,124);ctx.rotate(1.047*a);ctx.strokeStyle=cream;ctx.lineWidth=5
        ctx.beginPath();ctx.ellipse(0,0,103,38,0,0,2*Math.PI);ctx.stroke();ctx.restore()
      }
      disc(128,124,14,ochre);label('SCI-BONO',295,52,cream);label('DISCOVERY CENTRE',345,21,ochre)
    }else if(i===11){
      rect(0,0,256,384,'#481e16')
      for(let k=0;k<6;k++){rect(13,87+25*k,230,11,k%2?'#e1b678':'#8c4125')}
      label('SHISA',298,60,cream);label('NYAMA',353,60,ochre)
    }else{
      rect(0,0,256,384,i===12?'#cfba80':'#e2dbca')
      rect(9,10,238,57,'#303337');label(i===12?'DANGER':'ROUTE INFO',53,42,cream)
      if(i===12){
        ctx.fillStyle='#232423';ctx.beginPath()
        for(const [x,y] of [[160,85],[62,219],[122,212],[85,301],[191,174],[138,181]])ctx.lineTo(x,y)
        ctx.fill();label('HIGH VOLTAGE',345,29,ink)
      }else{
        for(let y=96;y<315;y+=32){
          rect(19,y,218,7,'#474449');rect(19,y+11,105,5,'#8a8378')
          rect(154,y+11,46,5,'#8a8378')
        }
        label('JOHANNESBURG',364,22,ink)
      }
    }
    for(let j=0;j<1300;j++)rect(rand()*256,rand()*384,rand()*4+1,rand()*3+1,j%2?'#38231122':'#fffbe414')
    ctx.restore()
  }
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  artwork=new T.MeshLambertMaterial({map})
  return artwork
}

export function curb(b,Batch,sign,cpu){
  const g=new T.Group(),solid=new Batch(),near=new Batch(),cards=new Batch(),uv=[]
  const r=rng(1013*b.i+73*b.j+13944),fine=rng(4568+b.i*39+b.j)
  const occupied=g.userData.occupied=[]
  const metals=[0x36625c,0x556069,0x6f7673,0x3b453c]
  // Orient a run of fixtures to its pavement. Sign faces are emitted in
  // the same winding as the vehicle models and are legible on both sides.
  let x0=0,z0=0,nx=0,nz=1
  function orient(x,z,a,c){x0=x;z0=z;nx=a;nz=c}
  const P=(x,y,z)=>[x0+nz*x+nx*z,.125+y,z0-nx*x+nz*z]
  const box=(x,y,z,w,h,d,c,q=solid)=>q.box(...P(x,y,z),nx?d:w,h,nx?w:d,c)
  function reserve(x,z,w,d){
    const [cx,,cz]=P(x,0,z)
    occupied.push([cx,cz,(nx?d:w)/2,(nx?w:d)/2])
  }
  // A few fallen leaves and torn scraps at collection points. The
  // rolled edge lifts slightly above the paving to catch raking light.
  function sweep(x,z){
    if(cpu)return
    const inks=[0x877248,0x795134,0x887151,0x5c593e,0x504639,0xd8ccad]
    for(let i=0;i<16;i++){
      const u=x+(fine()-.5)*2.55,v=z+(fine()-.5)*.81
      const a=fine()*6.28,c=Math.cos(a),s=Math.sin(a)
      const l=.033+fine()*.052,w=l*(.21+fine()*.52),y=.007+fine()*.009
      const pt=(i,j,h)=>P(u+c*i+s*j,y+h,v+c*j-s*i)
      near.quad(pt(-l,w*.15,.005),pt(.08*l,w,0),pt(l,-w*.16,.008),pt(-.27*l,-w,0),inks[Math.floor(fine()*inks.length)])
    }
  }
  function print(id,x,y,z,w,h,side=0){
    const dx=Math.cos(side*Math.PI/2)*w*.5,dz=-Math.sin(side*Math.PI/2)*w*.5
    cards.quad(P(x-dx,y-h/2,z-dz),P(x+dx,y-h/2,z+dz),P(x+dx,y+h/2,z+dz),P(x-dx,y+h/2,z-dz),0xffffff)
    const l=(id%4+.021)/4,t=1-((id>>2)+.021)/4,u=l+.2395,v=t-.2395
    uv.push(l,v,u,v,u,t,l,t)
  }
  function board(x,y,z,w,h,id){
    box(x,y,z,.084,h+.044,w+.05,iron)
    for(const s of [-1,1])print(id,x+s*.045,y,z,w,h,s)
  }
  // Municipal litter bin with inset bag, raised lid, painted ribs and a
  // bright collar. Tapered profiles and baked seams stay in a single draw.
  function bin(x,z,colour){
    reserve(x,z,.635,.635)
    sweep(x,z)
    const n=cpu?6:10
    for(let i=0;i<n;i++){
      const pt=(j,y,rad)=>P(x+Math.cos(j*2*Math.PI/n)*rad,y,z+Math.sin(j*2*Math.PI/n)*rad)
      const ring=(y,a,Y,A,tint)=>solid.quad(pt(i+1,y,a),pt(i,y,a),pt(i,Y,A),pt(i+1,Y,A),tint)
      ring(0,.209,.105,.23,iron);ring(.105,.23,.724,.289,colour)
      ring(.724,.289,.765,.294,0xb3ad8c);ring(.765,.304,.808,.305,charcoal)
      ring(.808,.305,.813,.232,iron);ring(.813,.232,.805,0,0x17191b)
      if(!cpu){
        ring(.931,.299,.992,.275,colour);ring(.992,.275,1.027,0,colour)
        box(x+Math.cos(i*2*Math.PI/n)*.255,.381,z+Math.sin(i*2*Math.PI/n)*.255,.026,.48,.026,iron,near)
      }
    }
    if(!cpu)for(const s of [-1,1])box(x+.245*s,.869,z,.036,.161,.036,iron)
  }
  function utility(x,z){
    reserve(x,z,1.19,.62)
    sweep(x,z+.52)
    const colour=metals[Math.floor(r()*4)]
    box(x,.083,z,1.162,.166,.595,0x646366)
    box(x,.729,z,1.041,1.13,.475,colour)
    box(x,1.324,z,1.118,.103,.51,0x707878)
    box(x,1.274,z,1.093,.034,.51,iron)
    box(x,.712,z+.24,.018,1.096,.015,iron)
    box(x+.091,.752,z+.254,.035,.193,.037,charcoal)
    for(const s of [-1,1])for(let i=0;i<6;i++)
      box(x+s*.259,.274+i*.045,z+.241,.353,.018,.028,0x313333,near)
    print(12,x-.23,.859,z+.243,.145,.213)
    print(4,x+.304,.908,z+.244,.305,.455)
  }
  function rails(x,z,n){
    reserve(x,z,n*1.81+.13,.135)
    for(let y of [.435,.968])box(x,y,z,n*1.81,.063,.063,steel)
    for(let k=0;k<=n;k++){
      const u=x+1.81*(k-n/2)
      box(u,.505,z,.084,1.015,.09,iron)
      box(u,.118,z,.131,.235,.132,iron,near)
      if(k===n)break
      box(u+.905,.698,z,1.81,.05,.046,steel,near)
      for(let i=1;i<4;i++)box(u+i*.4525,.694,z,.033,.523,.033,steel,near)
    }
  }
  function shelter(id,title){
    reserve(0,-3.623,4.95,1.251)
    reserve(-3.814,-.652,.2,.2)
    const trim=[0x275c54,0x34535c,0x3e5455,0x914433,0x275c54][id]
    for(const x of [-2.31,0,2.31]){
      box(x,1.32,-3.94,.111,2.64,.127,steel)
      box(x,.144,-3.94,.236,.288,.227,iron)
      box(x,2.484,-3.15,.084,.139,2.082,iron)
      box(x,2.442,-2.944,.124,.043,2.021,steel,near)
    }
    box(0,2.647,-3.106,5.062,.124,2.298,0x8b9394)
    box(0,2.565,-2.031,5.116,.215,.139,trim)
    box(0,2.675,-2.012,5.156,.027,.172,0xadada7)
    for(let i=0;i<4;i++)box(0,2.581,-2.368-.511*i,5.062,.077,.063,charcoal,near)
    // Aluminium-framed advertising case and the slatted seat.
    box(2.294,1.216,-3.438,.145,2.411,1.267,iron)
    box(2.294,1.134,-3.438,.184,1.882,1.223,charcoal)
    print(id%4,2.39,1.134,-3.438,1.138,1.783,1)
    print(13,2.2,1.134,-3.438,1.138,1.783,-1)
    for(let x of [-1.91,.631])box(x,.24,-3.67,.108,.48,.427,iron)
    for(let i=0;i<4;i++)box(-.62,.473,-3.848+i*.119,3.067,.079,.104,i%2?0x776454:0x866956)
    for(let i=0;i<3;i++)box(-.62,.731+i*.088,-3.871,3.067,.066,.066,0x85654e)
    box(0,2.197,-2.076,3.792,.465,.094,iron)
    sign(g,title.toUpperCase(),...P(0,2.197,-2.021),3.706,.421,nz>0?0:Math.PI,'#214542','#f0efdc')
    box(-3.814,1.46,-.652,.068,2.92,.068,steel)
    box(-3.814,.126,-.652,.171,.252,.171,iron)
    board(-3.814,2.495,-.652,.512,.763,6)
    bin(3.92,-.869,paint)
  }
  function rank(id){
    const accent=id===2?0xeab235:0x266047
    const run=(u,n)=>rails(u,-.418,n)
    run(-7.62,2);run(5.93,2)
    bin(-5.108,-1.021,iron)
    // A street-facing information totem marks where the open space for
    // boarding begins, leaving an unobstructed view of the bay numbers.
    reserve(4.731,-1.134,.31,1.024)
    box(4.731,1.273,-1.134,.198,2.543,.934,iron)
    box(4.731,.176,-1.134,.31,.352,1.024,charcoal)
    box(4.731,2.461,-1.134,.217,.244,.96,accent)
    for(const s of [-1,1]){
      print(s===1?13:6,4.731+s*.103,1.588,-1.134,.842,1.296,s)
      box(4.731+s*.103,.772,-1.134,.022,.031,.833,accent,near)
    }
  }
  function banner(x,z,id){
    for(const y of [3.942,5.604])box(x+.621,y,z,1.267,.038,.035,steel)
    for(const y of [3.92,4.018,5.512,5.633])box(x,y,z,.169,.051,.167,iron,near)
    box(x+.675,4.771,z,1.097,1.636,.014,0x68523f)
    for(const s of [-1,1])print(id,x+.675,4.771,z+s*.009,1.087,1.629,s>0?0:2)
  }
  function news(x,z,id){
    box(x,1.371,z,.074,.101,.249,iron)
    box(x,1.779,z,.074,.055,.224,iron)
    board(x,1.578,z+.106,.362,.559,id)
  }
  const hasStop=stops.some(t=>Math.abs(t.x-b.x)<b.w/2&&Math.abs(t.z-b.z)<b.d/2+1)
  if((cpu||r()>.62)&&!b.newtown&&!b.rank&&!hasStop&&b.z!==-47&&b.z!==47&&b.z!==141)return
  if(b.newtown){
    const face=b.newtown==='west'?1:-1
    orient(-275-face*HALF,b.z,face,0)
    // Local direction on a west-side frontage is north. The vertical
    // banners are on their own poles set in from the existing bollards.
    for(const z of [228,284,face===1?323:331]){
      const u=(b.z-z)*face
      reserve(u,-1.172,.315,.315)
      box(u,2.88,-1.172,.122,5.76,.122,iron)
      box(u,.322,-1.172,.198,.636,.198,0x303234)
      box(u,.074,-1.172,.314,.148,.314,steel)
      banner(u,-1.172,face===1?10:9)
      if(z!==228)bin(u+1.141,-1.068,paint)
    }
    utility(-49*face,-4.383)
    if(face<0)rails(44,-.44,3)
    else rails(32,-.44,3)
  }else{
    for(const s of [-1,1]){
      const half=b.w/2-HALF,z=b.z+s*b.d/2
      const stop=stops.findIndex(t=>Math.abs(t.x-b.x)<b.w/2&&Math.abs(t.z-z)<7&&Math.sign(t.z-z)===-s)
      if(stop>=0){
        orient(stops[stop].x,z-s*HALF,0,s)
        if(b.rank)rank(stop)
        else shelter(stop,stops[stop].name)
      }
      orient(b.x,z-s*HALF,0,s)
      const active=z===0||z===94||z===-94||stop>=0
      if(!active&&(cpu||r()>.28))continue
      let k=0
      for(let x=17-half;x<half;x+=47,k++){
        reserve(x,-.74,.43,.43)
        if(active&&((b.i+b.j+k+(s>0?1:0))%3===0||b.rank&&k===1))banner(x,-.74,k%2?8:b.i%4)
        else if(!cpu&&r()<.53)news(x,-.74,r()<.5?4:5)
      }
      if(!b.rank){
        // Vary the frontage by block, with only short lengths of steel
        // rail beside the busiest corners. Never block the pickup zone.
        const at=stops[stop],u=at?(at.x-b.x)*s:Infinity
        if(Math.abs(u+half-9.625)>8&&active&&(b.i+b.j+s)%3!==0)rails(-half+9.625,-.473,3)
        if(Math.abs(u-half+9.92)>6&&active&&r()<.78)bin(half-9.92,-.895,metals[b.i%4])
        if(Math.abs(u+half-6.51)>6&&r()<.64)utility(-half+6.51,-4.238)
        if(Math.abs(u-half+12.4)>7&&r()<.35&&!cpu){
          reserve(half-12.4,-.679,.1,.1)
          box(half-12.4,1.352,-.679,.069,2.704,.069,steel)
          board(half-12.4,2.351,-.679,.469,.697,7)
        }
      }
    }
  }
  if(!solid.v.length)return
  // Keep only the furniture footprints before street.js adds pedestrians.
  g.userData.curbBounds=occupied.slice()
  const large=solid.add(g,true)
  large.userData.shadowCaster=true
  large.layers.enable(1)
  // Fine trim casts no independent shadow. Keep its extra draw local.
  const details=!cpu&&near.v.length?near.add(g):null
  let prints=null
  if(cards.v.length){
    prints=cards.add(g)
    prints.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    prints.material=posters()
    prints.layers.enable(1)
  }
  g.userData.lod=d=>{if(details)details.visible=d<(b.rank||b.newtown?158:92)}
  return g
}
