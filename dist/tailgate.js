// The end-cap UVs use millimetres from the centre line and ground plane.
// Once per paint, put the pressed hatch, lamps and reflective tape on the
// same texture as the body. The entire rank reuses the result. No extra
// mesh, texture fetch or draw for the surrounding traffic.
const metallic=['#252732','#83868e','#f1f4f8','#7b838c','#383c44','#cfd3dd','#ffffff']
const black='#15161c'
export function tailgate(c,id){
  const cam=id==='inyathi',classic=cam||id==='siyaya',van=id==='impendulo'
  const vx=id==='quantumvx',gd=vx||id==='quantumgl',silver=id==='hiacegl'
  const base=id==='taxi',champagne=id==='commuter'
  const paint=vx?'#49474b':silver?'#b7bec6':champagne?'#fff9ed':'#f8f8f6'
  const shade=vx?'#25252b':silver?'#84878d':'#b0b0b4'
  const light=vx?'#7b7b82':silver?'#d7dbe1':'#ffffff'
  const wash=vx?'#353438':silver?'#a9afb7':'#e4e3e1'
  c.save()
  c.translate(classic?2900:1050,classic?5980:2320)
  c.scale(1,-1)
  function fade(x,y,w,h,stops){
    const g=c.createLinearGradient(x,y,x+w,y+h)
    stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s))
    return g
  }
  const up=(y,h,stops=metallic)=>fade(0,y,0,h,stops)
  function shape(ink,x,y,w,h,r=0){
    c.fillStyle=ink;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
  }
  function disc(x,y,r,ink){
    c.fillStyle=ink;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
  }
  function seam(points,w,col){
    c.beginPath();for(const p of points)c.lineTo(...p)
    c.strokeStyle=col;c.lineWidth=w;c.stroke()
  }
  function text(str,x,y,w,h,ink,slant=0){
    c.save();c.translate(x,y);c.transform(1,0,slant,-1,0,0)
    c.font='bold '+h+'px Arial,sans-serif';c.textAlign='center'
    c.fillStyle=ink;c.fillText(str,0,0,w);c.restore()
  }
  function letters(str,x,y,w,h=49){
    text(str,x+2,y-6,w,h,'#0006',-.13)
    text(str,x,y-2,w,h,'#191a1c',-.13)
    text(str,x,y+3,w,h,up(0,h*.7,['#727986','#454857','#ffffff','#888d93']),-.13)
  }
  // Red prismatic borders, separate amber and reversing cells, faceted
  // reflectors behind the lens and vertical highlights over the ribs.
  function cell(x,y,w,h,colour){
    const red=colour==='red',amber=colour==='amber'
    const tones=red?['#49081b','#8d0a1c','#dc1021','#820016','#f5383b','#720319']:
      amber?['#642608','#c5740c','#ffb858','#fc9803','#d7750d','#783217']:
      ['#4b4549','#9098a3','#f2f2f5','#fff','#747988','#e1dfdd']
    shape(up(y,h,tones),x,y,w,h,7)
    const centre=x+w*.48,cy=y+h*.52
    const g=c.createRadialGradient(centre,cy,2,centre,cy,w*.48)
    for(const [k,tone] of [[0,red?'#ff411e':amber?'#ffed96':'#fff'],[.35,red?'#e12012':'#fff6'],
      [.58,'#1418245c'],[.68,red?'#f6544859':'#fff5'],[.78,'#553c4156'],[1,'#321e2100']])g.addColorStop(k,tone)
    shape(g,x,y,w,h,7)
    for(let d=10;d<h-6;d+=11)shape('#ffffff24',x+7,y+d,w-14,3)
    for(let d=8;d<w-4;d+=13)shape('#220f1f32',x+d,y+4,3,h-8)
    if(red&&h>100){
      const count=h>160?4:2
      for(let k=0;k<count;k++)shape('#fa433c8c',x+11,y+14+k*(h-35)/(count-1),w-22,6,3)
    }
  }
  function lights(){
    const x=classic?698:gd?774:van?791:807
    const y=classic?602:gd?616:van?625:662
    const h=classic?427:gd?768:van?589:516
    const w=(classic?870:953)-x
    const r=classic?9:gd?26:18
    shape('#241823',x,y,w,h,r)
    shape(up(y,h,['#47011a','#e90f23','#730315','#bd101e']),x+5,y+6,w-6,h-11,r)
    const levels=classic?[613,752,763,821,830,889,898,1013]:
      [y+13,784,793,868,878,951,960,y+h-20]
    for(let i=0;i<4;i++){
      const clr=i===1?(classic?'amber':'clear'):i===2?(van?'amber':'clear'):'red'
      cell(x+11,levels[i*2],w-15,levels[i*2+1]-levels[i*2],clr)
    }
    shape(fade(x,y,w,0,['#10020b9c','#ffdcdd26','#fbf7ff0b','#ffddde2a','#47081b7d','#22081c94']),x+5,y+4,w-6,h-10,r)
    if(gd){
      seam([[x+14,993],[x+14,1334],[x+29,1359],[927,1359]],18,'#6d0012')
      seam([[x+14,993],[x+14,1334],[x+29,1359],[927,1359]],10,'#ff3d49')
      if(vx)for(let b=0;b<5;b++)seam([[x+37,1006+65*b],[932,1040+65*b]],16,'#ff4a4d')
    }
    if(van)seam([[x+13,y+39],[x+13,1186],[933,1186]],8,'#ff6267')
    shape('#fff5',x+7,y+20,4,h-40)
  }
  function tape(width,y){
    shape('#af7a1a',-width,y,2*width,49,3)
    shape(up(y,46,['#dea024','#f6bd34','#ffdc62','#efae1c']),-width+2,y+2,width*2-4,45)
    for(let x=-width+50;x<width-5;x+=97){
      shape('#b181264a',x,y+3,2,42)
      shape('#b98624',x-7,y+18,14,10,3)
    }
  }
  function limit(x,y,r){
    disc(x+2,y-3,r+3,'#10101045');disc(x,y,r,'#f2e1a9')
    disc(x,y,r-2,'#a61519');disc(x,y,r*.79,'#ffca28')
    text('100',x,y-r*.29,r*1.39,r*.91,'#10111b')
  }
  function bumper(){
    const y=classic?258:247,end=classic?496:518,w=classic?860:956
    const painted=cam||gd||silver||champagne
    const rubber=['#141518','#19191b','#2f3035','#383a40','#2c2d33','#44454a','#15161b']
    shape(up(y,end-y,painted?[shade,wash,paint,paint,light,wash,shade]:rubber),-w,y,2*w,end-y)
    const span=classic?655:gd?672:740
    shape(up(end-42,42,['#16171b','#282a2e','#34373d','#0a0b0d']),-span,end-42,span*2,42,11)
    for(let x=-span+21;x<span-20;x+=21)shape('#56575c',x,end-35,5,24,2)
    shape(up(y+18,32,['#0002','#15151733','#ffffff27']),-w,y+18,w*2,32)
    if(classic)shape('#17181c',-835,405,1670,8)
    if(gd||silver){
      for(const s of [-1,1]){
        for(const x of [358,721]){
          disc(x*s,407,14,'#111219');disc(x*s,407,10,paint)
        }
        c.save();c.scale(s,1)
        shape('#292837',611,316,202,49,15)
        shape(up(318,44,['#50040c','#e7291d','#8d0216','#fb3935']),616,320,192,42,13)
        c.restore()
      }
    }
  }
  c.lineJoin='round'
  if(classic){
    // The hero and remote registration cells share the classic atlas.
    // The gate has a raised, mapped number panel directly over this crop.
    c.beginPath();c.rect(-1000,240,2000,1150);c.rect(-263,638,526,133);c.clip('evenodd')
  }
  if(!classic){
    // The driver sees this panel at all times. Match the curved lamp
    // returns to the upper glass and keep the window fully transparent.
    shape(up(488,769,[shade,wash,paint,paint,wash,paint]),-960,484,1920,766)
    shape(fade(-950,0,1900,0,['#140f173f','#fff1','#18192205','#fff1','#140f173f']),-960,484,1920,766)
    const gate=gd?765:van?786:807
    for(const s of [-1,1]){
      seam([[s*gate,514],[s*gate,1216],[s*802,1290]],10,'#19151a55')
      seam([[s*gate,514],[s*gate,1216],[s*802,1290]],5,'#262429')
    }
    // Draw the three-dimensional plate recess bevels into the finish.
    const tray=gd?447:van?363:399
    shape(up(718,330,[light,shade,paint,shade]),-tray,718,tray*2,320,27)
    shape(up(736,297,[wash,paint,wash,shade,'#38373d']),-tray+14,736,2*tray-28,297,18)
    shape('#07081050',-280,813,560,142,7)
    const x=gd?593:617
    letters(van?'NV350':base||silver?'HIACE':'QUANTUM',-x,926,234)
    letters(van?'IMPENDULO':base?'Ses’fikile':vx?'VX':champagne?'2.5 D-4D':'GL',x,926,217)
    if(vx)letters('PREMIUM',x,887,163,32)
    if(!gd){
      // An intertwined ribbon on the SA taxi derivatives only, with
      // a clear centre for the brand emblem and a tapered outer end.
      for(const s of [-1,1]){
        c.save();c.scale(s,1)
        for(const [i,col] of ['#182957','#bf1723','#efbc26','#00654d'].entries()){
          const a=van?1170:1183,b=van?1110:1119
          c.beginPath();c.moveTo(75,a+i*8)
          c.bezierCurveTo(228,b+i*83-116,503,b+218-i*80,757,b+i*25)
          c.bezierCurveTo(496,b+268-i*80,233,b+i*83-59,75,a+i*8)
          c.fillStyle=col;c.fill()
        }
        c.restore()
      }
    }else{
      for(const s of [-1,1]){
        c.save();c.scale(s,1)
        seam([[0,1024],[370,1024],[746,vx?1170:1070]],vx?79:57,'#24232a')
        seam([[0,1034],[370,1034],[746,vx?1180:1080]],vx?70:48,up(1000,202))
        c.restore()
      }
    }
    if(van){
      disc(0,1137,79,up(1058,162));disc(0,1137,60,black)
      shape(up(1118,48),-95,1114,190,46,7)
      text('NISSAN',0,1126,158,35,'#181b21')
    }
    if(!van){
      const oval=(x,y,dx,dy,ink)=>{
        c.beginPath();c.ellipse(x,y,dx,dy,0,0,Math.PI*2);c.fillStyle=ink;c.fill()
      }
      const metal=up(1083,111)
      oval(0,1139,80,51,metal);oval(0,1139,71,44,black)
      oval(0,1139,22,45,metal);oval(0,1137,12,34,black)
      oval(0,1160,59,25,metal);oval(0,1165,50,17,black)
    }
    tape(gate-9,570)
    limit(gd?611:643,gd?751:782,gd?89:98)
  }else{
    shape(up(506,390,[shade,wash,paint,wash]),-697,500,1394,396)
    for(const s of [-1,1])seam([[s*695,504],[s*695,894]],7,'#212227')
    shape(up(617,188,[light,shade,wash,'#45454d']),-290,617,580,176,12)
    shape(up(630,143,[paint,wash,shade]),-277,630,554,145,9)
    shape(up(776,93,['#0b0d10','#28282c','#38383d','#14161d','#53545d']),-347,776,694,93,6)
    text(cam?'C A M':'TOYOTA',0,802,248,54,'#dfe0e1')
    disc(242,821,16,up(805,33));disc(242,821,9,black)
    letters(cam?'INYATHI':'SIYAYA',518,802,220,52)
    letters(cam?'C.A.M':'2200',-518,802,183,44)
    limit(514,689,72)
    tape(686,524)
  }
  for(const s of [-1,1]){c.save();c.scale(s,1);lights();c.restore()}
  bumper()
  c.restore()
}
