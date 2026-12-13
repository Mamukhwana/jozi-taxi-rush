// Original metric model of the Uitenhage-built five-door Citi 1.4i.
// +X is the driver's side, -Z is forward. The 2.400 m wheelbase and
// compact overhangs are independent of the longer Polo's proportions.
import {panelMap,projectPanels} from './car-panels.js'
import * as T from './three.module.js'
const street={value:null}, probe={value:null}
const PAINT=-1, WHITE=0xffffff, RUBBER=0x1d2024, BLACK=0x0d1014, SEAL=0x272a2d
const FRONT=[0,0,-1], BACK=[0,0,1], TOP=[0,1,0]
const axle=[-1.182,1.218]
const tau=Math.PI*2
const colors=new Map()
const rgb=hex=>{
  if(!colors.has(hex))colors.set(hex,new T.Color(hex).toArray())
  return colors.get(hex)
}
const lerp=(a,b,t)=>a+(b-a)*t
const mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t))
const clamp=t=>Math.max(0,Math.min(1,t))

// All small graphics are drawn locally. No dealership photos or 3rd party
// artwork are stored in the vehicle. One shared atlas covers all colours.
function graphics(){
  const c=document.createElement('canvas');c.width=c.height=1024
  const p=c.getContext('2d')
  function rect(x,y,w,h,col,r=0){
    p.fillStyle=col
    if(!r){p.fillRect(x,y,w,h);return}
    p.beginPath();p.roundRect(x,y,w,h,r);p.fill()
  }
  const fade=(x,y,xx,yy,...stops)=>{
    const g=p.createLinearGradient(x,y,xx,yy)
    stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g
  }
  function dot(x,y,r,col){
    p.fillStyle=col;p.beginPath();p.arc(x,y,r,0,tau);p.fill()
  }
  function line(x,y,xe,ye,w,col){
    p.strokeStyle=col;p.lineWidth=w;p.beginPath();p.moveTo(x,y);p.lineTo(xe,ye);p.stroke()
  }
  function emblem(x,y,r){
    p.save();p.translate(x,y);p.scale(r,r)
    const silver=fade(0,-1,0,1,'#fff','#b8c5ca','#62676d','#f4f4f4')
    dot(0,0,1,'#070b0d');dot(0,0,.963,silver);dot(0,0,.837,'#141723')
    for(const s of [-1,1]){
      line(s*.34,-.816,0,-.063,.158,silver)
      line(s*.753,-.41,s*.29,.8,.152,silver)
      line(s*.29,.8,0,.096,.151,silver)
    }
    p.restore()
  }
  function type(str,x,y,w,size,font='bold',color='#182032'){
    p.textAlign='center';p.textBaseline='middle';p.font=font+' '+size+'px Arial, Helvetica, sans-serif'
    p.fillStyle=color;p.fillText(str,x,y,w)
  }
  // Satin steel edge, reflector bowl, concentric seal and fluted glass.
  rect(0,0,1024,1024,'#fff')
  rect(0,0,240,240,'#0d1014')
  dot(120,120,117,'#36363a');dot(120,120,112,'#020306')
  dot(120,120,109,fade(34,42,181,189,'#edf3f7','#8a8d89','#494d55','#d5e2ec'))
  dot(120,120,103,'#1e2328')
  dot(120,120,100,fade(120,22,120,207,'#fefefe','#adbac0','#53545a','#777678','#dee3ee','#ecf2f4'))
  dot(120,120,84,fade(120,45,125,206,'#c4cad2','#757580','#414751','#ccd9e8','#e9f0f4'))
  for(let a=0;a<56;a++){
    const angle=a/56*tau,b=Math.sin(angle),d=Math.cos(angle)
    line(120+d*34,120+b*34,120+d*92,120+b*92,2,a%2?'#fff4':'#0003')
  }
  for(let x=-94;x<=94;x+=5){
    let h=Math.sqrt(98*98-x*x)
    line(120+x,120-h,120+x,120+h,1.9,'#fff5')
  }
  for(let y=-24;y<=24;y+=4)line(26,120+y,214,120+y,1.3,'#0005')
  line(23,138,217,138,3,'#ffffffac')
  dot(120,120,24,'#282832');dot(120,118,21,fade(120,95,120,140,'#f6f5e8','#484140','#aba6a7'))
  dot(113,111,7,'#fff');dot(82,48,9,'#fffa')
  line(51,63,131,51,11,'#ffffffe1');line(73,178,171,171,7,'#fffc')
  line(76,76,118,70,5,'#22242dc0')
  // Moulded horizontal slats. A raised surround and separate steel
  // lamp bezels sit in front of this dark recessed fascia.
  rect(246,0,778,146,'#0c0e12')
  for(let y=9;y<144;y+=26)rect(247,y,776,12,fade(247,y,247,y+12,'#6a6d75','#2f3236','#15181b','#040608'))
  for(let x=328;x<966;x+=82)rect(x,1,5,143,'#0004')
  rect(249,154,200,200,'#101317')
  emblem(349,254,98)
  // Faceted red lamp with the smoked strip across the reverse lights.
  rect(0,251,239,96,'#161519',9)
  rect(4,255,231,88,fade(0,255,0,343,'#ae0d16','#dc1c1d','#62030a','#990811'),6)
  rect(6,278,227,39,fade(0,276,0,317,'#252729','#778487','#222b31'))
  rect(153,281,75,32,'#9eabb2')
  for(let x=7;x<230;x+=5)rect(x,258,1.7,79,'#fef5e954')
  for(let y=259;y<340;y+=4)rect(7,y,224,1.6,'#0004')
  dot(75,298,43,'#52080e');dot(75,298,40,fade(66,252,82,338,'#fe3d37','#a90b14','#6b0108','#e11121'))
  for(let i=0;i<32;i++){
    let t=i*tau/32
    line(75+21*Math.cos(t),298+21*Math.sin(t),75+38*Math.cos(t),298+38*Math.sin(t),2,'#ff999951')
  }
  line(12,261,218,261,2,'#fc756699')
  // Hub, disc, lug nuts, alloy spokes and tyre. Bake at 420 px then
  // rotate with the actual wheel rather than scrolling a body texture.
  p.save();p.translate(232,580)
  dot(0,0,225,'#131516')
  for(let r=222;r>=147;r-=3){
    const grey=Math.floor(29+10*Math.sin((r-148)/74*Math.PI)+(r%5)*.75)
    dot(0,0,r,'rgb('+grey+','+(grey+1)+','+(grey+4)+')')
  }
  for(let i=0;i<140;i++){
    const a=i/140*tau
    line(215*Math.cos(a),215*Math.sin(a),224*Math.cos(a+.014),224*Math.sin(a+.014),3,'#101114')
  }
  for(const r of [149,195,203,212]){p.strokeStyle='#12151a';p.lineWidth=2;p.beginPath();p.arc(0,0,r,0,tau);p.stroke()}
  dot(0,0,146,'#090c11')
  dot(0,0,143,'#d6d9dc')
  dot(0,0,138,'#6f7680')
  dot(0,0,132,'#bbc0c9')
  dot(0,0,127,'#202126')
  dot(0,0,101,'#666872')
  dot(0,0,95,'#4b4d53')
  for(let i=0;i<9;i++){
    p.rotate(tau/9)
    for(const k of [-1,1]){
      p.save();p.rotate(.105*k)
      line(-3,22,-1,129,17,'#3c4048')
      line(0,29,0,130,12,'#aeb4b9')
      line(3,36,3,131,4,'#eef0ef')
      p.restore()
    }
  }
  dot(0,0,51,'#b4bac3');dot(0,0,46,'#999da3')
  for(let i=0;i<4;i++){
    p.rotate(tau/4)
    dot(35,0,10,'#4f565e');dot(35,0,8,'#12151c');dot(36,0,5,'#c4c8cd')
  }
  emblem(0,0,23);p.restore()

  // Longitudinal reflections and headrests behind the laminate.
  const pane=(x,y,w,h,front,back)=>{
    rect(x,y,w,h,fade(x,y,x+.07*w,y+h,'#182027','#526876','#929da4','#38424a','#131e28'))
    p.save();p.beginPath();p.rect(x,y,w,h);p.clip()
    for(let i=0;i<9;i++){
      const a=x+i*w/8,r=(i%4)*h*.14
      rect(a,y+.16*h+r,w*.133,h*.65,'#14233344')
      for(let j=0;j<6;j++)rect(a+j*w*.025,y+.18*h+r,1.5,h*.58,'#c6e1ee22')
    }
    rect(x,y+h*.86,w,h,'#0e111a96')
    if(front||back){
      for(const f of [.23,.77]){
        rect(x+w*f-w*.126,y+h*.67,w*.252,h*.49,'#0e161da4',19)
        rect(x+w*f-w*.086,y+h*.48,w*.172,h*.206,'#0a11199f',13)
      }
      if(front){
        rect(x+w*.45,y+h*.113,w*.10,h*.066,'#161c24',7)
        rect(x+w*.496,y,w*.009,h*.16,'#161c24')
        dot(x+w*.871,y+h*.822,15,'#e0dccb');dot(x+w*.871,y+h*.822,11,'#bdbdbc')
        for(let k=-2;k<=2;k++)line(x+w*.865,y+h*.822+k*2,x+w*.88,y+h*.822+k*2,1,'#52565b')
        p.strokeStyle='#0d151ee6';p.lineWidth=h*.046;p.beginPath();p.arc(x+w*.274,y+h*.927,h*.225,0,tau);p.stroke()
      }
    }
    if(back)for(let i=1;i<10;i++)rect(x,y+i*h/10,w,1.55,'#26171377')
    p.restore()
  }
  pane(462,155,555,188,true,false)
  pane(462,355,555,175,false,true)
  pane(462,540,555,191,false,false)
  rect(456,741,568,87,'#fff')
  p.clearRect(468,743,498,81)
  type('VELOCITI',648,791,306,59,'italic bold','#1f2428')
  type('1.4i',898,791,130,64,'italic bold','#1f2428')
  const raised=fade(0,763,0,811,'#303235','#e2e4e6','#73767c','#303334')
  type('VELOCITI',646,788,306,59,'italic bold',raised)
  type('1.4i',896,788,130,64,'italic bold',raised)
  for(let i=0;i<8;i++){
    const x=i%4*256,y=835+(i>>2)*94
    rect(x,y,256,88,'#0c1119')
    rect(x+5,y+5,246,78,'#eff1eb',5)
    rect(x+7,y+7,242,74,'#16457a',4)
    rect(x+9,y+9,238,70,'#f7f8f1',3)
    type(['LF 36 NJ','DJ 85 HX','MX 55 GK','KL 07 TT','PC 96 QV','CN 32 ZR','VS 38 CY','JM 69 HW'][i],x+101,y+45,174,59,'bold','#0b2750')
    type('GP',x+223,y+44,39,56,'bold','#0b2851')
    dot(x+197,y+40,7,'#cf9d34');dot(x+197,y+50,5,'#117446')
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}

class Surface{
  constructor(){
    this.v=[];this.n=[];this.c=[];this.uv=[];this.idx=[]
  }
  quad(a,b,c,d,face,col,uv){
    if(col===PAINT&&this.painted)return this.painted.quad(a,b,c,d,face,col,uv)
    const i=this.v.length/3,A=new T.Vector3(...a),B=new T.Vector3(...b),C=new T.Vector3(...c)
    let n=B.sub(A).cross(C.sub(A)).normalize()
    if(!n.lengthSq())return
    if(n.x*face[0]+n.y*face[1]+n.z*face[2]<0){this.idx.push(i,i+2,i+1,i,i+3,i+2);n.negate()}
    else this.idx.push(i,i+1,i+2,i,i+2,i+3)
    const value=col===PAINT?[1,1,1]:rgb(col)
    this.v.push(...a,...b,...c,...d)
    for(let j=0;j<4;j++){
      this.c.push(...value);this.n.push(n.x,n.y,n.z)
      const u=uv?.[2*j]??995,v=uv?.[2*j+1]??785
      this.uv.push(u/1024,1-v/1024)
    }
  }
  tile(a,b,c,d,face,col,rect){
    const [x,y,w,h]=rect
    this.quad(a,b,c,d,face,col,[x,y,x+w,y,x+w,y+h,x,y+h])
  }
  box(x,y,z,w,h,l,col){
    const a=x-w/2,b=x+w/2,c=y-h/2,d=y+h/2,e=z-l/2,f=z+l/2
    for(const s of [-1,1]){
      const X=s>0?b:a,Y=s>0?d:c,Z=s>0?f:e
      this.quad([X,c,e],[X,c,f],[X,d,f],[X,d,e],[s,0,0],col)
      this.quad([a,Y,e],[a,Y,f],[b,Y,f],[b,Y,e],[0,s,0],col)
      this.quad([a,c,Z],[a,d,Z],[b,d,Z],[b,c,Z],[0,0,s],col)
    }
  }
  geo(){
    const g=new T.BufferGeometry()
    for(const [key,values] of [['position',this.v],['normal',this.n],['color',this.c],['uv',this.uv]])g.setAttribute(key,new T.Float32BufferAttribute(values,key==='uv'?2:3))
    g.setIndex(this.idx);g.computeBoundingSphere()
    return g
  }
}

function build(level){
  const full=level===0,near=level<2
  const q=new Surface(),paint=q.painted=new Surface(),signal=new Surface()
  // Horizontal cross sections of the shell. z is longitudinal. The
  // opening sides are separate from the cowl, hatch and upper body.
  const sideX=y=>.772-.039*clamp((.47-y)/.27)-.013*clamp((y-.677)/.019)-.012*clamp((y-.70)/.16)
  const cabinX=y=>.747-.133*clamp((y-.861)/.494)
  const nose=-1.827,tail=1.829
  q.box(0,.246,0,1.254,.164,3.435,BLACK)
  function strip(u,v,r,face,color){
    const a=new T.Vector3(...u),b=new T.Vector3(...v)
    let off=b.clone().sub(a).cross(new T.Vector3(...face)).normalize().multiplyScalar(r/2)
    const f=(x,k)=>x.clone().addScaledVector(off,k).toArray()
    q.quad(f(a,-1),f(b,-1),f(b,1),f(a,1),face,color)
  }
  function arch(s,z,r,pad){
    const n=full?16:8
    const list=[[z-r,.22]]
    for(let i=0;i<=n;i++){
      const a=i/n*Math.PI
      list.push([z-r*Math.cos(a),.32+r*Math.sin(a)])
    }
    list.push([z+r,.22])
    return list.map(([Z,Y])=>[s*(sideX(Y)+pad),Y,Z])
  }
  for(const s of [-1,1]){
    const side=[s,0,0]
    const p=(z,y,k=0)=>[s*(sideX(y)+k),y,z]
    const roof=(z,y,k=0)=>[s*(cabinX(y)+k),y,z]
    // Roll back the lower quarter panels behind each wheel.
    const spans=[[nose,axle[0]-.36],[axle[0]+.36,axle[1]-.36],[axle[1]+.36,tail]]
    for(const [a,b] of spans){
      let row=.214
      for(const h of (near?[.27,.356,.366,.47,.686]:[.47,.686])){
        q.quad(p(a,row),p(b,row),p(b,h),p(a,h),side,PAINT)
        row=h
      }
      if(near&&Math.abs(a)<1)q.quad(p(a,.356,.006),p(b,.356,.006),p(b,.368,.002),p(a,.368,.002),side,PAINT)
    }
    for(let i=0;i<2;i++){
      const z=axle[i],outer=arch(s,z,.36,0),mid=arch(s,z,.331,.033),inner=arch(s,z,.319,.033)
      for(let k=1;k<outer.length;k++){
        const a=outer[k-1],b=outer[k]
        if(k>1&&k<outer.length-1)q.quad(a,b,p(b[2],.686),p(a[2],.686),side,PAINT)
        q.quad(a,b,mid[k],mid[k-1],side,PAINT)
        q.quad(mid[k-1],mid[k],inner[k],inner[k-1],side,PAINT)
        const u=inner[k-1],v=inner[k],backA=[s*.589,u[1],u[2]],backB=[s*.589,v[1],v[2]]
        q.quad(u,v,backB,backA,[0,.282-u[1],z-u[2]],BLACK)
        if(k>1&&k<outer.length-1)q.quad(backA,backB,[s*.589,.169,v[2]],[s*.589,.169,u[2]],side,BLACK)
      }
      if(near){
        q.box(s*.701,.187,z+.337,.216,.206,.034,0x16191e)
        if(i&&full)q.box(s*.701,.139,z+.355,.127,.021,.008,0x94999a)
      }
    }
    const frontZ=-.84,rearZ=1.796
    const stitch=(a,b,ha,hb)=>{
      for(const [y,Y] of [[.686,.699],[.699,.711]]){
        q.quad(p(a,y),p(b,y),p(b,Y),p(a,Y),side,PAINT)
      }
      q.quad(p(a,.711),p(b,.711),roof(b,hb),roof(a,ha),side,PAINT)
    }
    stitch(nose,frontZ,.764,.861);stitch(frontZ,rearZ,.861,.861)
    q.quad(p(rearZ,.686),p(tail,.686),roof(tail,.861),roof(rearZ,.861),side,PAINT)
    // C-pillar, dark rubber gaskets and the four doors' metal window frames.
    q.quad(roof(-.84,.861),roof(1.829,.861),roof(1.337,1.349),roof(-.315,1.349),side,PAINT)
    function glass(coords,a,b){
      const centre=coords.reduce((p,[x,y])=>[p[0]+x/coords.length,p[1]+y/coords.length],[0,0])
      const width=b-a
      const ring=(fraction,pad)=>coords.map(([x,y])=>roof(lerp(x,centre[0],fraction*.43/width),lerp(y,centre[1],fraction),pad))
      const rubber=ring(0,.006),glazing=ring(.07,.007)
      for(let j=0;j<coords.length;j++){
        const k=(j+1)%coords.length
        q.quad(rubber[j],rubber[k],glazing[k],glazing[j],side,RUBBER)
      }
      const uv=x=>[466+545*clamp((x[2]-a)/(b-a)),544+184*clamp((1.344-x[1])/.461)]
      for(let j=1;j<coords.length-1;j++){
        const A=glazing[0],B=glazing[j],C=glazing[j+1]
        q.quad(A,B,C,C,side,WHITE,[...uv(A),...uv(B),...uv(C),...uv(C)])
      }
    }
    glass([[-.753,.887],[.099,.886],[.123,1.305],[.094,1.324],[-.319,1.312],[-.349,1.302],[-.737,.933],[-.752,.917]],-.76,.126)
    glass([[.192,.891],[.228,.886],[.917,.899],[.978,.978],[.977,1.013],[.693,1.295],[.668,1.31],[.227,1.322],[.21,1.309]],.19,.98)
    if(near){
      // Bent underside of the window frame and chrome-tipped pull.
      strip(roof(-.755,.878,.011),roof(.941,.878,.011),.006,side,0x9a9ea2)
      strip(roof(-.553,.89,.014),roof(-.536,1.112,.014),.023,side,SEAL)
      strip(roof(.743,.894,.014),roof(.756,1.246,.014),.022,side,SEAL)
      strip(roof(-.775,.89,.006),roof(.109,.887,.006),.018,side,BLACK)
      strip(roof(.192,.895,.006),roof(.9,.902,.006),.014,side,BLACK)
      // Pressed recess in the rear sail panel of the South African shell.
      strip(roof(.787,1.302,.007),roof(1.101,.963,.007),.006,side,0x63686e)
      strip(roof(1.1,.963,.007),roof(1.656,.98,.007),.006,side,0x55575b)
      strip(roof(.799,1.307,.009),roof(1.111,.978,.009),.013,side,PAINT)
      strip(roof(1.054,.998,.01),roof(.735,1.337,.01),.007,side,0x36393b)
      const seam=(a,b)=>strip(p(a[0],a[1],.006),p(b[0],b[1],.006),.006,side,0x43474c)
      for(const z of [-.819,.145]){
        let y=.264
        for(const cy of [.476,.684,.707,.859]){seam([z,y],[z,cy]);y=cy}
      }
      strip(roof(.145,.854,.006),roof(.160,1.343,.006),.008,side,0x23252a)
      seam([.845,.401],[.933,.585]);seam([.933,.585],[1.032,.681]);seam([1.032,.681],[1.053,.864])
      strip(roof(1.056,.856,.01),roof(1.054,.998,.01),.007,side,0x24252a)
      strip(p(-.82,.264,.007),p(.839,.264,.007),.006,side,0x33373a)
      // Black waist moulding, bright leading edge and side repeater.
      // Split around the door gaps so it wraps the quarter panels.
      for(const [a,b] of [[-1.813,-.83],[-.807,.137],[.159,1.019],[1.039,1.787]]){
        strip(p(a,.688,.01),p(b,.688,.01),.027,side,0x1c2027)
        strip(p(a,.697,.014),p(b,.697,.014),.004,side,0x67696a)
      }
      for(const z of [-.009,.881]){
        q.box(s*.767,.799,z,.024,.035,.182,BLACK)
        q.box(s*.781,.803,z,.015,.017,.151,0x3c4143)
        if(full)q.box(s*.789,.811,z,.008,.005,.116,0x90989c)
      }
      q.box(s*.763,.738,-.936,.023,.033,.073,0x26292e)
      q.box(s*.777,.738,-.936,.008,.026,.065,0xe4e3e1)
      q.box(s*.782,.737,-.936,.003,.015,.026,0xcc7e24)
      if(s===1){
        for(let i=0;i<12;i++){
          const p0=t=>p(1.365+.068*Math.cos(t),.785+.068*Math.sin(t),.008)
          q.quad(p0(i*tau/12),p0((i+1)*tau/12),p(1.365,.785,.008),p(1.365,.785,.008),side,0x191c20)
        }
      }
    }
    // Small black mirrors on separate angled stalks.
    q.box(s*.795,.953,-.659,.195,.048,.054,SEAL)
    if(near){
      const points=[[-.063,-.054],[.066,-.054],[.083,-.037],[.085,.030],[.070,.054],[-.058,.057],[-.083,.035],[-.083,-.031]]
      const ring=(k,depth,t)=>{const [x,y]=points[k%8];return [s*(.9+x*t),.989+y*t,-.653+depth+x*.19]}
      for(let k=0;k<8;k++){
        const face=[s*points[k][0],points[k][1],-.01]
        q.quad(ring(k,.04,1),ring(k+1,.04,1),ring(k+1,-.027,1),ring(k,-.027,1),face,RUBBER)
        q.quad(ring(k,-.027,1),ring(k+1,-.027,1),ring(k+1,-.051,.75),ring(k,-.051,.75),FRONT,k>2&&k<5?0x42464b:0x242933)
        q.quad(ring(k,-.051,.75),ring(k+1,-.051,.75),[s*.9,.989,-.707],[s*.9,.989,-.707],FRONT,0x262a2c)
        q.quad(ring(k,.04,1),ring(k+1,.04,1),ring(k+1,.036,.86),ring(k,.036,.86),BACK,BLACK)
        q.quad(ring(k,.036,.86),ring(k+1,.036,.86),[s*.9,.989,-.618],[s*.9,.989,-.618],BACK,0x89969d)
      }
    }else q.box(s*.899,.987,-.649,.169,.109,.084,RUBBER)
  }
  // Hood sculpted over the front axle with two inset creases.
  for(const s of [-1,1]){
    let prev=null
    for(const [x,h] of [[0,.023],[.426,.019],[.469,.016],[.486,.008],[.66,.006],[.717,.005],[.75,0]]){
      let next=[[x*s,.764+h,nose],[x*s,.861+h*.68,-.84]]
      if(prev)q.quad(...prev,next[1],next[0],TOP,PAINT)
      prev=next
    }
    if(near)strip([s*.716,.771,nose],[s*.714,.867,-.84],.006,TOP,0x2b2e30)
  }
  // Longitudinal roof bead and subtly crowned centre panel.
  let prev
  for(const [x,y] of [[-.618,1.349],[-.6,1.365],[-.549,1.383],[-.382,1.393],[0,1.395],[.382,1.393],[.549,1.383],[.6,1.365],[.618,1.349]]){
    let next=[[x,y,-.315],[x,y,1.337]]
    if(prev)q.quad(...prev,next[1],next[0],TOP,PAINT)
    prev=next
  }
  if(near)for(const s of [-1,1])q.box(s*.612,1.355,.511,.022,.013,1.665,0x515459)
  for(const s of [-1,1]){
    const dir=[0,.93,s],front=s===-1,z0=front?-.84:tail,z1=front?-.315:1.337
    const glass=(u,v,pad=0)=>[(u*2-1)*(.747-.133*v),.861+.488*v,lerp(z0,z1,v)+s*(pad+.018*(1-Math.abs(u*2-1)))]
    const map=[465,front?157:358,547,front?182:168]
    const rows=[0,.067,.098,.905,.941,1]
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i]
      const p0=front ? .048 : .103,p1=p0+.015
      const columns=[0,p0,p1,.5,1-p1,1-p0,1]
      for(let j=1;j<columns.length;j++){
        const u=columns[j-1],v=columns[j]
        const A=glass(u,a),B=glass(v,a),C=glass(v,b),D=glass(u,b)
        if(i===3&&(j===3||j===4)){
          const x=map[0]+((j===3)===front?map[2]/2:0)
          if(front)q.tile(C,D,A,B,dir,WHITE,[x,map[1],map[2]/2,map[3]])
          else q.tile(D,C,B,A,dir,WHITE,[x,map[1],map[2]/2,map[3]])
        }else q.quad(A,B,C,D,dir,i===1||i===5||j===1||j===6?PAINT:RUBBER)
      }
    }
    if(near){
      const trim=front ? .048 : .103
      for(const sign of [1,-1]){
        for(const a of [.067,.941]){
          const direction=a<.5?1:-1
          const cutCorner=(v,pad,size,dy,col)=>{
            const u=sign>0?v:1-v
            const tip=glass(u,a+dy,pad)
            q.quad(tip,glass(u+sign*size,a+dy,pad),glass(u,a+dy+direction*size*2.2,pad),tip,dir,col)
          }
          cutCorner(trim+.011,.004,.029,.025*direction,RUBBER)
          cutCorner(trim-.004,.006,.024,-.004*direction,PAINT)
        }
      }
    }
    // Fill the crown above the windscreens.
    q.quad([-.614,1.348,z1],[.614,1.348,z1],[.542,1.385,z1],[-.542,1.385,z1],dir,PAINT)
    q.quad([-.549,1.383,z1],[.549,1.383,z1],[.38,1.395,z1],[-.38,1.395,z1],dir,PAINT)
    if(front){
      q.quad([-.747,.861,-.84],[.747,.861,-.84],[.68,.88,-.84],[-.68,.88,-.84],FRONT,BLACK)
      for(let i=0;i<2;i++)strip(glass(.12+i*.402,.119,.012),glass(.48+i*.402,.19,.012),.018,dir,BLACK)
    }else{
      strip(glass(.49,.131,.013),glass(.751,.187,.014),.012,dir,BLACK)
      strip(glass(.598,.158,.019),glass(.82,.156,.019),.017,dir,BLACK)
      strip(glass(.49,.162,.012),glass(.49,.091,.013),.023,dir,BLACK)
    }
    // Corner-wrapping bumpers with twin mould lines.
    const f=front ? 1.828 : 1.835
    const base=front?.309:.274
    q.box(0,base-.034,s*(f-.053),1.453,.134,.152,PAINT)
    if(near){
      const path=[[0,.695],[.47,.695],[.677,.691],[.766,.642],[.779,.55],[.783,.474]]
      for(const k of [-1,1])for(let i=1;i<path.length;i++){
        const point=(a,y,d)=>[path[a][0]*k,base+y,s*(f+path[a][1]-.668+d)]
        const face=[path[i][0]*k,-.28,s]
        q.quad(point(i-1,-.112,-.018),point(i,-.112,-.018),point(i,-.081,0),point(i-1,-.081,0),face,0x21242a)
        q.quad(point(i-1,-.109,0),point(i,-.109,0),point(i,-.088,.004),point(i-1,-.088,.004),face,0x25282d)
        q.quad(point(i-1,-.089,-.015),point(i,-.089,-.015),point(i,.02,0),point(i-1,.02,0),face,PAINT)
      }
    }
    const outline=[[-.761,-.244],[-.795,-.178],[-.795,.017],[-.748,.064],[-.594,.072],[0,.073],[.594,.072],[.748,.064],[.795,.017],[.795,-.178],[.761,-.244]]
    const ring=(i,y,dx)=>[outline[i][0]*(1+dx),base+y,s*(f+outline[i][1]+dx)]
    for(let i=1;i<outline.length;i++){
      const dir=[(outline[i][0]+outline[i-1][0])*.5,0,s]
      let prev=null
      for(const [y,d] of (near?[[.003,-.017],[.014,-.008],[.037,0],[.052,0],[.058,-.003],[.063,0],[.123,0],[.143,-.004],[.151,-.009],[.153,-.012]]:[[0,-.014],[.02,0],[.14,0],[.155,-.014]])){
        const next=[ring(i-1,y,d),ring(i,y,d)]
        if(prev)q.quad(...prev,next[1],next[0],dir,y===.153?RUBBER:PAINT)
        prev=next
      }
      const U=ring(i-1,.153,-.012),V=ring(i,.153,-.012)
      q.quad(U,V,[V[0]*.936,V[1],V[2]-s*.102],[U[0]*.936,U[1],U[2]-s*.102],TOP,PAINT)
    }
  }
  // Recessed horizontal grille, larger outer H4 lamps and inner spots.
  function plaque(x,y,z,w,h,col,tex){
    const r=Math.sign(z)*w/2,t=h/2
    const args=[[x-r,y+t,z],[x+r,y+t,z],[x+r,y-t,z],[x-r,y-t,z],[0,0,Math.sign(z)],col]
    if(tex)q.tile(...args,tex)
    else q.quad(...args)
  }
  q.box(0,.527,-1.778,1.485,.475,.089,PAINT)
  q.box(0,.617,-1.814,1.486,.265,.049,BLACK)
  plaque(0,.618,-1.843,1.462,.254,WHITE,[253,4,756,138])
  for(const s of [-1,1]){
    // Three-dimensional convex fluted glass, stepped lamp recess and
    // narrow silver bezel. All four lights share the same trim batch.
    for(const [x,r] of [[s*.586,.122],[s*.373,.096]]){
      const n=full?24:12
      const at=(k,t,d)=>[x+r*t*Math.cos(k*tau/n),.614+r*t*Math.sin(k*tau/n),-1.844-d]
      const uv=(k,t)=>[120-117*t*Math.cos(k*tau/n),120-117*t*Math.sin(k*tau/n)]
      for(let k=0;k<n;k++){
        q.quad(at(k,1,0),at(k+1,1,0),at(k+1,.963,.014),at(k,.963,.014),FRONT,0x181b1e)
        q.quad(at(k,.963,.014),at(k+1,.963,.014),at(k+1,.883,.016),at(k,.883,.016),FRONT,k<n/2?0x343940:0xc6cbd2)
        q.quad(at(k,.883,.016),at(k+1,.883,.016),at(k+1,.684,.028),at(k,.684,.028),FRONT,WHITE,[...uv(k,.91),...uv(k+1,.91),...uv(k+1,.69),...uv(k,.69)])
        q.quad(at(k,.684,.028),at(k+1,.684,.028),at(0,0,.034),at(0,0,.034),FRONT,WHITE,[...uv(k,.69),...uv(k+1,.69),120,120,120,120])
      }
    }
    q.box(s*.599,.398,-1.895,.174,.062,.013,BLACK)
    q.box(s*.599,.398,-1.902,.166,.051,.003,0xc77522)
    q.box(s*.599,.412,-1.904,.159,.013,.003,0xffce8d)
    if(full)for(let j=-6;j<=6;j++)plaque(s*.599+j*.012,.396,-1.906,.002,.044,0x643427)
    if(near)plaque(s*.432,.268,-1.861,.126,.047,0x191c20)
  }
  if(full){
    for(let j=0;j<5;j++){
      const y=.527+.045*j
      q.box(0,y,-1.849,.528,.009,.01,0x212328)
      plaque(0,y+.005,-1.855,.529,.0025,0x585b5c)
    }
    for(const s of [-1,1])q.box(s*.686,.484,-1.843,.084,.018,.013,0x181b21)
  }
  plaque(0,.613,-1.861,.142,.142,WHITE,[250,155,198,198])
  plaque(0,.28,-1.86,.597,.072,0x14191d)
  if(near)for(let j=-5;j<=5;j++)plaque(j*.047,.28,-1.861,.006,.071,0x34353a)
  q.box(0,.393,-1.9,.483,.148,.008,BLACK)
  // The tailgate has a chamfered shoulder, lower pressed plate indent,
  // marker lenses spanning its width and a narrow recessed hatch seam.
  q.box(0,.54,1.783,1.504,.351,.083,PAINT)
  q.quad([-.758,.715,tail],[.758,.715,tail],[.747,.861,tail],[-.747,.861,tail],BACK,PAINT)
  plaque(0,.706,1.834,1.498,.01,0x4f5153)
  plaque(0,.435,1.834,1.474,.012,BLACK)
  plaque(0,.591,1.837,.719,.19,0x5b5f62)
  plaque(0,.585,1.845,.575,.15,0x12151a)
  for(const s of [-1,1]){
    q.box(s*.56,.595,1.834,.417,.183,.038,BLACK)
    plaque(s*.56,.596,1.854,.407,.169,WHITE,s>0?[238,252,-237,93]:[1,252,237,93])
    // A second emissive face is enabled by the traffic solver.
    const x=.634*s,r=.068
    const ticks=full?16:8
    for(let j=0;j<ticks;j++){
      const a=j*tau/ticks,b=(j+1)*tau/ticks
      const edge=t=>[x+r*Math.cos(t),.595+r*Math.sin(t),1.856]
      const middle=[x,.595,1.856]
      signal.quad(middle,edge(a),edge(b),middle,BACK,0xff1605)
      if(full){
        const hot=t=>[x+.03*Math.cos(t),.595+.03*Math.sin(t),1.858]
        const centre=[x,.595,1.858]
        signal.quad(centre,hot(a),hot(b),centre,BACK,0xff7352)
      }
    }
    if(near)q.box(s*.157,.688,1.846,.078,.019,.038,RUBBER)
  }
  // Metallic hatch script, steel lock and the short exhaust outlet.
  if(near){
    plaque(-.531,.756,1.838,.28,.046,WHITE,[487,751,317,71])
    plaque(.571,.756,1.838,.137,.046,WHITE,[828,751,135,71])
    plaque(0,.788,1.834,.044,.042,0x22242a)
    plaque(0,.79,1.835,.021,.022,0x999b9f)
    plaque(.527,.235,1.857,.086,.033,BLACK)
    for(let x of [-.51,-.432]){
      q.box(x,.171,1.783,.068,.061,.22,0xb4b6b8)
      plaque(x,.17,1.895,.059,.053,BLACK)
    }
    strip([.38,1.37,.815],[.442,1.692,1.07],.006,BACK,0x111317)
    strip([.38,1.37,.815],[.442,1.692,1.07],.006,[1,0,0],0x111317)
    q.box(.38,1.388,.822,.039,.031,.06,RUBBER)
  }
  return [projectPanels(paint.geo(),'citi'),q.geo(),signal.geo()]
}

// Below about forty visible wheel pixels, the changing wheel transform
// is subpixel. Fuse four static tyre silhouettes and hub discs into the
// trim batch. Body, glazing and wheels then cost just two draw calls.
function distant(){
  const q=new Surface(),paint=q.painted=new Surface(),signal=new Surface()
  for(const s of [-1,1]){
    const norm=[s,0,0]
    const p=(z,y,k=0)=>[s*(.77-.155*clamp((y-.86)/.49)+k),y,z]
    const contour=[[-1.84,.223]]
    for(const z of axle){
      contour.push([z-.334,.223],[z-.32,.42],[z-.235,.57],[z,.645],[z+.235,.57],[z+.32,.42],[z+.334,.223])
      const ring=(a,x)=>[s*x,.291+.291*Math.cos(a),z+.291*Math.sin(a)]
      const uv=a=>[232+220*Math.sin(a),580-220*Math.cos(a)]
      for(let j=0;j<10;j++){
        const a=tau*j/10,b=tau*(j+1)/10
        q.quad(ring(a,.78),ring(b,.78),ring(b,.601),ring(a,.601),[0,Math.cos(a),Math.sin(a)],RUBBER)
        q.quad([s*.78,.291,z],ring(a,.78),ring(b,.78),[s*.78,.291,z],norm,WHITE,[232,580,...uv(a),...uv(b),232,580])
      }
    }
    contour.push([1.835,.223])
    for(let i=1;i<contour.length;i++){
      const a=contour[i-1],b=contour[i]
      q.quad(p(...a),p(...b),p(b[0],.694),p(a[0],.694),norm,PAINT)
    }
    q.quad(p(-1.84,.694),p(-.84,.694),p(-.84,.865),p(-1.84,.776),norm,PAINT)
    q.quad(p(-.84,.694),p(1.835,.694),p(1.835,.865),p(-.84,.865),norm,PAINT)
    q.quad(p(-.84,.865),p(1.835,.865),p(1.337,1.374),p(-.315,1.374),norm,PAINT)
    q.tile(p(-.306,1.31,.01),p(.106,1.31,.01),p(.104,.899,.01),p(-.72,.899,.01),norm,WHITE,[468,541,540,180])
    q.tile(p(.216,1.31,.01),p(.66,1.31,.01),p(1.01,.91,.01),p(.188,.91,.01),norm,WHITE,[468,541,540,180])
    q.box(s*.87,.983,-.652,.183,.105,.091,SEAL)
    const f=s<0,z=f?-1.84:1.835,z1=f?-.315:1.337,d=[0,.8,s]
    const sheet=(u,v,h=0)=>[u*(.77-.155*v),lerp(.865,1.374,v),lerp(f?-.84:z,z1,v)+s*h]
    q.quad(sheet(-1,0),sheet(1,0),sheet(1,1),sheet(-1,1),d,PAINT)
    const w=f?.89:.8
    q.tile(sheet(-w,.916,.012),sheet(w,.916,.012),sheet(w,.087,.012),sheet(-w,.087,.012),d,WHITE,[466,f?157:358,546,f?182:167])
    const plate=(x,y,w,h,depth,map,col=WHITE)=>{
      const a=x+s*w*.5,b=x-s*w*.5,v=y-h*.5,t=y+h*.5,r=z+s*depth
      const args=[[b,t,r],[a,t,r],[a,v,r],[b,v,r],[0,0,s],col]
      if(map)q.tile(...args,map)
      else q.quad(...args)
    }
    plate(0,f?.496:.533,1.54,f?.56:.662,0,null,PAINT)
    q.box(0,f?.381:.349,s*1.814,1.597,.151,.179,PAINT)
    if(f){
      plate(0,.615,1.475,.271,.011,[252,4,754,136])
      for(const k of [-1,1]){
        plate(k*.588,.614,.241,.241,.022,[1,1,238,238])
        plate(k*.377,.614,.191,.191,.022,[1,1,238,238])
      }
      plate(0,.615,.142,.142,.022,[250,155,198,198])
      plate(0,.385,.49,.133,.066,null,BLACK)
      plate(0,.385,.442,.105,.067,null,0xcacbd0)
    }else{
      for(const k of [-1,1]){
        const x=.58*k
        plate(x,.59,.404,.184,.012,k>0?[238,252,-237,93]:[1,252,237,93])
        signal.quad([x-.063,.53,1.856],[x+.063,.53,1.856],[x+.063,.65,1.856],[x-.063,.65,1.856],BACK,0xff1003)
      }
      plate(0,.59,.515,.155,.012,null,SEAL)
      plate(0,.59,.454,.113,.018,null,0xc8cace)
    }
  }
  q.quad([-.77,.776,-1.84],[.77,.776,-1.84],[.77,.865,-.84],[-.77,.865,-.84],TOP,PAINT)
  q.quad([-.62,1.374,-.315],[.62,1.374,-.315],[.62,1.374,1.337],[-.62,1.374,1.337],TOP,PAINT)
  return [projectPanels(paint.geo(),'citi'),q.geo(),signal.geo()]
}

// The wheels use a rounded tyre casing and a separate coplanar rim map.
// The rim and sidewall rotate together about the axle at the rolling radius.
function tyre(level){
  const q=new Surface(),n=[28,13][level]
  const ring=!level?[[-.086,.256],[-.074,.282],[-.056,.291],[.056,.291],[.074,.284],[.086,.269]]:[[-.086,.291],[.069,.291],[.086,.271]]
  const polar=(a,r,x)=>[x,r*Math.cos(a),r*Math.sin(a)]
  for(let i=0;i<n;i++){
    const a=i/n*tau,b=(i+1)/n*tau
    for(let j=1;j<ring.length;j++){
      const [x,r]=ring[j-1],[u,s]=ring[j]
      q.quad(polar(a,r,x),polar(b,r,x),polar(b,s,u),polar(a,s,u),[0,Math.cos(a),Math.sin(a)],j===3?0x191c20:0x292c30)
    }
    const r=ring.at(-1)[1],x=ring.at(-1)[0]
    const at=angle=>[232+221*Math.sin(angle),580-221*Math.cos(angle)]
    q.quad([x,0,0],polar(a,r,x),polar(b,r,x),[x,0,0],[1,0,0],WHITE,[232,580,...at(a),...at(b),232,580])
    if(!level){
      const lip=(a,r,x)=>[x,r*Math.cos(a),r*Math.sin(a)]
      q.quad(lip(a,.178,.087),lip(b,.178,.087),lip(b,.166,.095),lip(a,.166,.095),[1,0,0],0xf5f6fa)
      q.quad(lip(a,.166,.095),lip(b,.166,.095),lip(b,.159,.087),lip(a,.159,.087),[1,0,0],0x9399a0)
    }
    if(!level)q.quad([-.087,0,0],polar(a,.256,-.087),polar(b,.256,-.087),[-.087,0,0],[-1,0,0],BLACK)
  }
  return q.geo()
}
function tags(which){
  const uv=[which%4*256+1,835+(which>>2)*94+1,254,86]
  const q=new Surface()
  for(const [z,y] of [[-1.907,.393],[1.86,.585]]){
    const w=.226*Math.sign(z),h=.065
    q.tile([-w,y+h,z],[w,y+h,z],[w,y-h,z],[-w,y-h,z],[0,0,Math.sign(z)],WHITE,uv)
  }
  return q.geo()
}
const materials=new Map()
let models,tires,numbers,parts,wheelSurface
const stops=new T.MeshBasicMaterial({vertexColors:true});stops.color.multiplyScalar(2.9)
function gloss(m,paint){
  m.name=paint?'body-paint':'face-paint'
  m.onBeforeCompile=shader=>{
    shader.uniforms.citiStreet=street;shader.uniforms.citiSky=probe
    let code=(street.value?'uniform sampler2D citiStreet;\n':'')+(probe.value?'uniform samplerCube citiSky;\n':'')
    shader.fragmentShader=code+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      float edge=1.-clamp(dot(eye,normal),0.,1.);
      vec3 city=mix(vec3(.085,.093,.103),vec3(.43,.52,.71),smoothstep(0.,.45,ray.y));
      ${street.value?'city=texture2D(citiStreet,equirectUv(ray)).rgb;':''}
      ${probe.value?'city=mix(city,textureCube(citiSky,ray).rgb,.68);':''}
      ${paint?
        'outgoingLight=outgoingLight*(.974-.13*edge)+city*(.06+.31*pow(edge,3.));':
        'if(vMapUv.x>.45 && vMapUv.y>.284 && vMapUv.y<.85)outgoingLight=outgoingLight*.55+city*(.22+.39*pow(edge,2.));else outgoingLight+=city*.019;'}
      #include <opaque_fragment>
    `)
  }
  m.customProgramCacheKey=()=> 'citi4'+paint+!!street.value+!!probe.value
  return m
}
export function setCitiEnvironment(panorama,cube){
  street.value=panorama;probe.value=cube
}
function prepare(){
  if(models)return
  const map=graphics();panelMap('citi')
  parts=gloss(new T.MeshPhongMaterial({map,vertexColors:true,alphaTest:.35,shininess:55,specular:0x191a1b}),false)
  wheelSurface=new T.MeshPhongMaterial({map,vertexColors:true,shininess:30,specular:0x121418})
  models=[build(0),build(1),distant()]
  tires=[0,1].map(tyre)
  numbers=Array.from({length:8},(_,i)=>tags(i))
}
export async function preloadCiti(){prepare()}
export function createCiti(color=0xf5f6f2,variant=0){
  prepare()
  if(!materials.has(color))materials.set(color,gloss(new T.MeshPhongMaterial({color,map:panelMap('citi'),specular:0x444749,shininess:77}),true))
  const g=new T.Group();g.name='Citi Golf'
  function put(geo,mat,cast=false){
    const m=new T.Mesh(geo,mat);m.receiveShadow=true;m.castShadow=cast;g.add(m);return m
  }
  const shell=put(models[0][0],materials.get(color),true)
  const fittings=put(models[0][1],parts,true)
  const stop=put(models[0][2],stops);stop.visible=false
  shell.name='paint';fittings.name='trim';stop.name='tail'
  const wheels=[]
  const registration=put(numbers[variant&7],parts)
  for(const s of [-1,1])for(let i=0;i<2;i++){
    const m=put(tires[0],wheelSurface)
    m.position.set(s*(i ? .679 : .695),.291,axle[i]);m.scale.x=s
    m.name='tyre'
    wheels.push(m)
  }
  let detail=0
  g.userData.brake=on=>{stop.visible=!!on}
  g.userData.drive=(speed,steer,dt)=>{
    if(detail>1||!dt)return
    for(const wheel of wheels)wheel.rotation.x-=speed*dt/.291
  }
  g.userData.lod=(d,cpu=false)=>{
    const next=cpu?(d<14?1:2):d<32?0:d<65?1:2
    registration.visible=next<2
    if(next===detail)return
    detail=next
    shell.geometry=models[detail][0];fittings.geometry=models[detail][1];stop.geometry=models[detail][2]
    shell.castShadow=fittings.castShadow=detail<2
    for(const wheel of wheels){wheel.visible=detail<2;if(wheel.visible)wheel.geometry=tires[detail]}
  }
  return g
}
