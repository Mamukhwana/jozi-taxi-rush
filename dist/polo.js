// Original 1:1 traffic mesh. The second-generation five-door SA Polo Vivo
// Comfortline is the reference. Design stations use millimetres and the
// MY21 South African spec sheet. Axles at -1172 and +1298. Front = -Z.
import {compact} from './device.js'
import * as T from './three.module.js'
const PI=Math.PI, TAU=PI*2, sin=Math.sin,cos=Math.cos
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x)),lerp=(a,b,f)=>a+(b-a)*f
const front=-1172,rear=1298,R=301
const street={value:null},probe={value:null}
const paints=new Map(),registrations=[],levels=[]
let wheelMat,plateMap,serial=0
export function setPoloEnvironment(panorama,cube){street.value=panorama;probe.value=cube}

function canvas(w,h){
  let c=document.createElement('canvas');c.width=w;c.height=h
  return c
}
function map(c){
  let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  return t
}
function tools(c){
  function gradient(x,y,X,Y,...colours){
    const g=c.createLinearGradient(x,y,X,Y)
    colours.forEach((col,i)=>g.addColorStop(i/(colours.length-1),col))
    return g
  }
  const grad=(a,b,...col)=>gradient(0,a,0,b,...col)
  function shape(points,fill,stroke,line,clip=false){
    c.beginPath()
    for(let i=0;i<points.length;){
      let n=points[i],k=Array.isArray(n)
      if(k){
        if(n.length===4)c.quadraticCurveTo(...n);else c.bezierCurveTo(...n)
        i++
      }else{
        if(i===0)c.moveTo(n,points[1]);else c.lineTo(n,points[i+1])
        i+=2
      }
    }
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(stroke){c.lineWidth=line;c.strokeStyle=stroke;c.stroke()}
    if(clip)c.clip()
  }
  function line(points,s,w){shape(points,null,s,w)}
  function ellipse(x,y,w,h,col,border,thick=4){
    c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);c.fillStyle=col;c.fill()
    if(border){c.lineWidth=thick;c.strokeStyle=border;c.stroke()}
  }
  function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
  function text(str,x,y,h,w,col){
    c.save();c.translate(x,y);c.scale(1,-1)
    c.fillStyle=col;c.font='bold '+h+'px sans-serif';c.textAlign='left'
    c.scale(w/c.measureText(str).width,1);c.fillText(str,0,0);c.restore()
  }
  function roundel(x,y,r){
    c.save();c.translate(x,y);c.scale(r/80,r/80)
    const alloy=grad(-80,80,'#707780','#fbfdff','#67717a','#edf1fc','#c8cdd9','#ffffff')
    ellipse(0,0,82,82,'#24282c','#111317',5)
    ellipse(0,0,73,73,'#0e1318',alloy,9)
    const a=[-33,63,-1,6,1,6,33,63],b=[-64,20,-33,-62,0,-8,33,-62,64,20]
    for(const p of [a,b]){line(p,'#64686c',16);line(p,alloy,11)}
    c.restore()
  }
  c.lineJoin='round';c.lineCap='round'
  return {gradient,grad,shape,line,ellipse,rect,text,roundel}
}
// One continuous atlas per finish. Glazing, pressed seams and reflectors
// use metre-space UVs so the door cuts are consistent across all LODs.
function shellTexture(col){
  const scale=col===0xeeeeee?1:col===0xffffff||col===0||col===0x97151b?(compact?.75:1):(compact?.5:.625)
  const tex=canvas(1280*scale,960*scale),c=tex.getContext('2d')
  c.scale(scale,scale)
  const {gradient,grad,shape,line,ellipse,rect,text,roundel}=tools(c)
  const tint=(m,a=0)=>'rgb('+[16,8,0].map(n=>clamp(Math.round((col>>n&255)*m+a),0,255)).join(',')+')'
  let seam='#111720ad',rubber='#0d1117',spec='#fcffff9a'
  function panel(x,y){
    c.save();c.translate(x,y);c.scale(.32,-.32)
    c.beginPath();c.rect(x===0?0:-1000,0,x===0?4000:2000,1500);c.clip()
    if(!x)c.translate(2000,0)
    rect(-2000,0,4000,1500,grad(0,1500,tint(.57),tint(.86),tint(.91),tint(.95),tint(.93),tint(.96),tint(.93),tint(.99),tint(.99),tint(1)))
  }
  function cut(p,width=4){
    c.save();c.translate(0,-3);line(p,'#ffffff52',width+2);c.restore()
    line(p,seam,width)
  }
  function both(fn){
    c.save();fn();c.scale(-1,1);fn();c.restore()
  }
  function cabin(x,yy,width,side){
    const n=side?2:3,dw=width/n
    for(let i=0;i<n;i++){
      let cx=x+(i+.5)*dw
      const u=side?1:.75
      ellipse(cx,yy-125,195*u,151,'#060a1288')
      rect(cx-55*u,yy-16,6,104,'#191e29');rect(cx+55*u,yy-16,6,104,'#151921')
      c.beginPath();c.roundRect(cx-119*u,yy+25,238*u,143*u,27)
      c.fillStyle=grad(yy,yy+168,'#080c16','#101620','#20242b');c.fill()
      line([cx-94*u,yy+55,cx-94*u,yy+133*u,[cx-94*u,yy+157*u,cx-75*u,yy+154*u],cx+90*u,yy+154*u],'#959ba723',5)
    }
  }
  function glassSheen(x,y,w,h){
    rect(x,y,w,h,gradient(x,y,x+w*.8,y+h,'#030c1763','#6a909e14','#9db4c136','#405a7220','#e8ebfc1f','#a5bedb0f'))
    for(let i=0;i<21;i++){
      let left=x+i*w/21,r=h*(.24+.16*sin(i*42)),b=y+h*.75
      rect(left,y,w/21+1,r,'#0a111a3d')
      if(i%4===1)shape([left,b,left+w*.08,b+14,left+w*.09,y,left+35,y],'#d8ecff09')
    }
    rect(x,y+h*.74,w,h*.27,grad(y+h*.74,y+h,'#0f162000','#030815ad'))
  }

  panel(0,480)
  // Lower swage, sills and shoulder fold.
  shape([-1850,185,-1840,278,1810,308,1700,160],grad(156,305,tint(.67),tint(.81),tint(.95)))
  // Feathered occlusion falls from the sill into the arch return.
  for(const axle of [front,rear]){
    const ring=c.createRadialGradient(axle,R,348,axle,R,532)
    ;['#0308136a','#fafcff14','#1723331b','#17233400'].forEach((v,i)=>ring.addColorStop(i/3,v))
    rect(axle-540,170,1080,676,ring)
  }
  shape([-1096,750,-670,837,1488,1007,1005,805,167,719,-649,684],
    gradient(-218,702,-241,896,'#11172700','#15162209','#161b2427','#26283123','#fff2'))
  shape([-980,433,-770,465,812,488,1160,521,833,409,-800,366],grad(361,493,tint(.95,11),tint(.96),tint(.9)))
  line([-835,272,-611,279,825,307],'#e5f1ff40',9)
  line([-914,838,-672,862,964,956,1626,1019],'#f6fbff4c',10)
  line([-940,850,-670,870,972,966,1626,1026],'#151e2628',7)
  cut([-1720,625,-1400,605]);cut([1554,688,1780,750])
  cut([-720,246,733,253,[833,254,872,338],1012,598,[1215,889,1134,1065],1030,1312])
  cut([-670,246,[-714,595,-669,911],-636,1006])
  cut([286,247,[254,816,341,1074],392,1409])
  line([-832,212,951,222],'#151b2426',9)
  for(let [x,y] of [[154,829],[985,888]]){
    ellipse(x,y,69,52,grad(y-53,y+54,tint(1.05,19),tint(.64),tint(.68),tint(1)))
    ellipse(x-8,y-5,88,16,'#090e1688')
    c.beginPath();c.roundRect(x-99,y-11,186,33,14)
    c.fillStyle=grad(y-11,y+21,tint(.52),tint(.98),tint(1.05,16));c.fill()
    line([x+57,y-8,x+57,y+18],seam,3.5)
  }
  ellipse(-795,778,44,18,'#454a50',tint(.68),7)
  ellipse(-795,781,34,15,grad(767,796,'#acb3b2','#242d35','#fffce7'))
  rect(-803,771,12,15,'#dfb773')
  // The short fixed pane behind the rear door is part of the glass outline.
  const win=[-757,951,[-645,1068,-294,1258,-157,1317],[104,1423,746,1400,956,1377],[1066,1364,1102,1326],1224,1199,[1300,1128,1250,1116],[1166,1060,1033,1052],-640,923,[-797,908,-757,951]]
  c.save()
  shape(win,grad(908,1410,'#191f28','#333f44','#283137','#131a20'),rubber,22,true)
  cabin(-480,1002,1570,true)
  glassSheen(-825,895,2200,509)
  shape([116,942,238,1416,375,1420,315,972],'#0d1219')
  line([298,960,354,1412],'#020507',11)
  line([310,966,367,1415],'#363a42',5)
  line([317,965,375,1418],'#0a0b0f',7)
  line([1087,1040,1031,1387],'#10131a',28)
  line([1103,1040,1045,1373],'#4d4f56',4)
  shape([-795,894,-699,1039,-608,1063,-582,909],rubber)
  line([-795,921,1104,1052],'#0c1115',26)
  c.restore();line(win,'#0f1217',8)
  line([-686,907,996,1037],'#b2c1c7',4)
  // Wrap the headlamp and tail cluster across the panel seam.
  shape([-1560,821,-1501,815,[-1479,814,-1493,780],-1546,634,-1561,632],grad(634,820,'#282c32','#242931','#38404a','#191f25'),'#181b1d',6)
  shape([1670,969,1574,968,[1556,965,1567,936],1632,704,1679,699],
    gradient(1593,738,1668,967,'#580512','#780711','#ac1016','#5d0812'),'#300916',5)
  line([1586,953,1675,949],'#ed514b82',5)
  c.restore()

  // Front valance, chrome bars and two reflector bowls in each lamp.
  panel(320,960)
  both(()=>{
    shape([0,186,450,186,[475,186,513,204],770,269,[811,279,807,306],805,380,[803,425,778,420],592,372,[503,357,0,356]],grad(184,422,'#1e242c','#0b0f15','#131920','#323740'),'#16191d',6)
    shape([0,211,412,211,[452,211,463,239],516,358,0,358],'#0c0e13','#30383e',5)
    for(let i=0;i<4;i++){
      const y=220+i*38,x=430+i*22
      line([0,y,x,y+3],'#030509',22)
      line([0,y+11,x,y+14],'#383b40',7)
    }
    for(let i=0;i<4;i++)line([48+i*107,221,48+i*107,350],'#161b21',9)
    shape([594,299,633,363,755,403,[783,409,779,349],627,303],gradient(600,310,782,401,'#171b24','#7a8285','#22242b','#ced7e0','#5b6368','#1c2028'),'#020408',5)
    line([628,311,765,358],'#bbc2c8',6)
    for(let i=0;i<8;i++)line([640+16*i,330+5*i,643+16*i,352+5*i],spec,3)
    // Headlight lens sweeps around the outer edge of the wing.
    const light=[461,572,506,690,704,795,[795,855,825,816],845,683,767,601,578,550,[528,551,461,572]]
    c.save()
    shape(light,grad(542,843,'#595d61','#101418','#242a33','#1c222a','#acbec5'),rubber,10,true)
    for(let k=0;k<2;k++){
      const cx=564+k*136,cy=650+k*47,rx=49+k*31,ry=48+k*22
      ellipse(cx,cy,rx,ry,grad(cy-ry,cy+ry,'#dbe1e4','#383c43','#090f1c','#778189','#23252d'),'#131820',8)
      c.save()
      c.beginPath();c.ellipse(cx,cy,rx*.96,ry*.95,0,0,TAU);c.clip()
      // Ribbed parabolic cups with a dark brow and a bright lower lip.
      for(let i=-10;i<=10;i++){
        const x=cx+i*rx*.094,y=cy-ry,l=i*rx*.038
        line([x,y,x-l,cy-4,x-l*.5,cy+ry],['#cad2d671','#81929a43','#fffefe64','#070c1785','#dfe5e859'][Math.abs(i+10)%5],i%5===0?6:3)
      }
      rect(cx-rx,cy,2*rx,ry,grad(cy,cy+ry,'#080e1972','#02060fdc'))
      shape([cx-rx,cy-4,cx-12,cy-ry*.62,cx+rx*.87,cy-ry*.31,cx+rx*.6,cy-ry*.56,cx-2,cy-ry*.79],
        gradient(cx-rx,cy,cx+rx,cy,'#33454e','#c6ccd1','#25262b','#939496'))
      ellipse(cx,cy,rx*.29,ry*.385,grad(cy-26,cy+26,'#697780','#080b0e','#bac6c8'))
      ellipse(cx-7,cy+7,8,6,'#c4cecf')
      ellipse(cx-rx*.66,cy+ry*.42,8,17,'#dee2e1')
      ellipse(cx-rx*.48,cy+ry*.32,5,12,'#e7e3ce')
      c.restore()
    }
    // Faceted position lamp and indicator in the curved outer corner.
    shape([747,741,809,797,824,727,811,693,770,671],grad(670,811,'#556574','#c4cbcb','#aaa291','#dfd9ce','#727775'))
    for(let i=0;i<6;i++)line([770+i*8,698,762+i*8,748+i*7],i%2?'#fffff488':'#3b48586c',4)
    shape([505,578,749,629,808,673,802,635,571,559],grad(562,634,'#4f5455','#9a9fa1','#fffef8','#2a3035'))
    line([478,603,583,586,808,649],'#b7ccd532',10)
    rect(465,541,382,282,gradient(510,561,711,787,'#070a1065','#3e4a5427','#cfebf717','#11171f27'))
    line([471,586,576,563,739,612,814,653],'#f6fbffbb',7)
    line([518,682,625,728,795,798],'#c2ccdc71',5)
    c.restore();line(light,'#16191e',6)
    shape([0,579,462,579,522,704,0,704],grad(575,703,'#181c22','#030509','#12161d'),'#0f1319',4)
    for(let y of [587,622,656,695]){
      line([0,y,461+(y-587)*.44,y],'#252932',10)
      line([0,y+4,461+(y-587)*.44,y+3],y===587?'#dfe3e9':'#484f50',5)
    }
    shape([295,709,435,714,562,962,447,946],gradient(404,747,484,708,'#faf8ff03','#d9f3ff38','#11152416','#14161500'))
    shape([0,761,309,833,493,947,0,962],grad(779,954,'#25293400','#f5fbff12','#1e283845'))
    line([0,704,515,704,778,834,659,995],seam,4)
    // Distinct crease separating the front fender from the hood.
    line([0,714,505,716,746,832],'#fffcf633',5)
    line([504,711,773,841],'#fafdff94',5)
    line([426,719,564,944],'#ffffff42',12)
  })
  roundel(0,635,73)
  // Curved windscreen, right-hand driver and demist band.
  const wind=[-733,983,[-634,1332,-548,1416],[-65,1447,548,1416],[634,1332,733,983],[50,956,-733,983]]
  c.save();shape(wind,grad(949,1450,'#142029','#354550','#1c252d'),'#0c1116',20,true)
  cabin(-638,1030,1276,false)
  ellipse(379,1004,148,103,'#00000000','#10161d',17)
  rect(-765,957,1532,80,'#101420')
  rect(-14,1334,28,110,'#12151a');rect(-110,1322,220,45,'#14171c')
  glassSheen(-783,980,1557,438);c.restore()
  line(wind,'#11161c',11)
  both(()=>{line([-22,989,569,1011],'#0d1117',12);line([460,983,236,1001],'#13171b',9)})
  ellipse(-532,1079,40,34,'#c5c6bb','#e1d6ba',2)
  ellipse(-532,1079,33,28,'#b0af9d','#66685d',2)
  for(let h of [1069,1079,1089])line([-548,h,-514,h],'#545753',4)
  c.restore()

  // Rear light clusters wrap into the haunches. Plate is in the bumper.
  panel(960,960)
  both(()=>{
    const outline=[576,764,605,878,[620,958,672,975],[724,982,808,975],849,969,847,693,648,692,[625,692,575,744],576,764]
    c.save()
    shape(outline,gradient(605,727,828,925,'#6c0710','#a80414','#440612','#9b0511','#850109','#c41a23'),'#270d14',9,true)
    shape([598,803,629,885,736,882,732,810],'#c80b18','#730713',11)
    for(let j=0;j<5;j++)line([604,812+j*13,727,819+j*13],j%2?'#ed1c23':'#d61923',6)
    shape([601,774,755,784,762,885,779,884,784,767,596,744],'#c00c16','#8e0a16',7)
    shape([616,739,776,753,798,707,647,704],gradient(633,716,789,720,'#434147','#dfe8ec','#4a4547','#8c8a86','#d7d6c7','#514a4b','#dddede','#434449'),'#480e12',6)
    line([631,738,773,751],'#222328',7)
    for(let i=0;i<18;i++)line([640+i*8,711,644+i*8,734+i*.6],'#dcdcdc7c',3)
    line([630,949,768,960,844,954],'#fd746e9d',6)
    line([681,965,793,970,844,964],'#fabfba7f',5)
    line([785,744,792,940],'#ff4a4d92',5)
    rect(585,900,275,65,grad(894,964,'#2a090d20','#1d0c14b9','#ff627439'))
    c.restore();line(outline,'#250812',6)
    cut([0,565,465,565,[532,564,556,601],629,695,577,750,612,907,[614,957,703,980],637,1099])
    line([0,584,463,585,[527,578,559,615]],'#ffffff8e',7)
    shape([0,317,549,319,449,463,[429,488,371,489],0,489],grad(317,490,tint(.97),tint(.94),tint(.92),tint(.91),tint(.68)))
    line([0,489,377,489,[428,489,451,465],554,316],'#ffffff75',6)
    shape([572,262,768,276,787,247,612,227],grad(228,279,'#702129','#bc1621','#620e16'),'#2a1116',5)
    line([0,807,580,807],'#fefefe5a',6)
    line([0,523,764,535],'#ffffff70',7)
  })
  roundel(0,873,68)
  text('POLO',-530,716,36,147,'#22272c');text('VIVO',-530,686,22,89,'#242a2f')
  const back=[-690,1022,-570,1341,[-110,1363,570,1341],690,1022,[0,1018,-690,1022]]
  c.save();shape(back,grad(1014,1365,'#13181f','#26363f','#151c26'),'#0b0d13',21,true)
  cabin(-580,1011,1160,false)
  glassSheen(-701,1020,1400,367)
  for(let i=0;i<10;i++)line([-595,1061+27*i,587,1061+27*i],'#02081399',3)
  rect(-697,1023,1400,47,'#101217')
  rect(-694,1301,1400,50,'#0e1319')
  c.restore()
  line([0,1082,377,1096],'#111217',15)
  line([0,1087,231,1098],'#0a0c0f',29)
  line([11,1096,227,1106],'#3c4148',4)
  rect(-191,1346,382,25,'#270c14')
  rect(-158,1354,316,9,'#a51d1d')
  c.restore()
  // Independent white UV island for chromed and rubber components.
  c.fillStyle='#ffffff';c.fillRect(972,895,72,56)
  return map(tex)
}

// Each station gives height, half-width, centre front/back and outboard
// front/back. The upper deck and tail taper independently of the doors.
const stations=[
[171,773,-1911,1900,-1528,1652],
[190,786,-1951,1932,-1528,1652],
[211,797,-1972,1957,-1528,1652],
[247,804,-1978,1973,-1528,1652],
[280,807,-1982,1978,-1528,1652],
[302,808,-1983,1982,-1528,1652],
[359,812,-1986,1986,-1528,1652],
[402,817,-1984,1986,-1528,1652],
[443,819,-1980,1982,-1528,1652],
[493,820,-1976,1976,-1528,1652],
[528,821,-1971,1972,-1528,1652],
[562,823,-1967,1942,-1528,1652],
[576,824,-1955,1937,-1528,1652],
[625,825,-1941,1935,-1528,1652],
[678,825,-1926,1932,-1528,1652],
[705,825,-1916,1930,-1528,1652],
[722,825,-1894,1929,-1526,1651],
[757,825,-1802,1925,-1522,1649],
[790,825,-1687,1920,-1508,1648],
[818,824,-1551,1914,-1474,1646],
[852,820,-1386,1908,-1324,1645],
[870,816,-1293,1905,-1249,1644],
[898,812,-1147,1902,-1069,1644],
[923,810,-1020,1896,-944,1644],
[957,805,-935,1884,-824,1641],
[974,801,-913,1877,-793,1634],
[1006,793,-865,1866,-734,1621],
[1044,783,-795,1847,-669,1603],
[1116,763,-663,1805,-535,1560],
[1200,737,-507,1745,-375,1507],
[1298,698,-298,1659,-177,1431],
[1348,675,-186,1609,-57,1397],
[1361,667,-153,1655,-16,1395],
[1385,649,-90,1646,57,1385],
[1410,631,-12,1533,112,1360],
[1430,598,63,1448,181,1302],
[1440,554,142,1382,235,1262],
[1455,386,322,1208,363,1171],
[1462,175,542,1002,548,983]
]
function station(y){
  let k=1
  while(k+1<stations.length&&stations[k][0]<y)++k
  const p=stations[k-1],q=stations[k]
  return p.map((x,i)=>lerp(x,q[i],(y-p[0])/(q[0]-p[0])))
}
function width(y,z,src=station(y)){
  const [,x,,,zf,zb]=src
  const centre=clamp((z-zf)/(zb-zf),0,1)
  const waist=(y-840-.067*z)
  const arc=Math.hypot((z<0?z-front:z-rear),Math.max(0,y-R))
  const flare=clamp((498-arc)/112,0,1)*clamp((504-arc)/49,0,1)*clamp((705-y)/50,0,1)*16
  return Math.min(841,x+flare+clamp((y-705)/40,0,1)*Math.max(0,7-Math.abs(waist)*.24)+
    (sin(PI*centre)*13-12*(2*centre-1)**6)*clamp((y-760)/340,0,1))
}
function capPoint(src,u,s,extra=0){
  let y=src[0],j=s===-1?2:3,start=src[j],end=src[j+2]
  const t=Math.abs(u),q=clamp((y-691)/190,0,1)
  let shape=lerp(.251*t*t+.749*t**7.5, .73*t*t+.27*t**6,q)
  if(s===1)shape=.24*t*t+.76*t**8
  let z=lerp(start,end,shape)
  let x=width(y,end,src)*u
  if(s===1){
    const indent=clamp((521-Math.abs(x))/105,0,1)*clamp(Math.min((y-309)/44,(501-y)/33),0,1)
    z-=indent*37
  }
  return [x,y,z+s*extra]
}

class Geometry{
  constructor(){this.p=[];this.c=[];this.uv=[];this.ix=[]}
  point(v,col,uv){
    this.p.push(v[0]*.001,v[1]*.001,v[2]*.001)
    this.c.push(...col);this.uv.push(...uv)
  }
  grid(rows,cols,fn,face,col=[1,1,1],chart=0){
    const start=this.p.length/3
    for(let i=0;i<=rows;i++){
      for(let j=0;j<=cols;j++){
        const v=fn(i,j),[x,y,z]=v
        const uv=typeof chart==='function'?chart(i,j):
          chart===0?[.5+z/4000,.5+y/3000]:chart===1?[.25+x/4000,y/3000]:
          chart===2?[.75+x/4000,y/3000]:chart
        const shade=typeof col==='function'?col(i,j):col
        if(Array.isArray(chart)){
          const [u,w]=(shade===black||shade===dark||shade===silver||shade[2]!==shade[1])?neutralUV:chart
          this.point(v,shade,[u+.009*i/rows,w+.012*j/cols])
        }else this.point(v,shade,uv)
        if(i>0&&j>0){
          const d=start+i*(cols+1)+j,a=d-cols-2,b=a+1,c=d-1
          const N=typeof face==='function'?face(i,j):face
          let A=this.p,ax=A[b*3]-A[a*3],ay=A[b*3+1]-A[a*3+1],az=A[b*3+2]-A[a*3+2]
          let bx=A[c*3]-A[a*3],by=A[c*3+1]-A[a*3+1],bz=A[c*3+2]-A[a*3+2]
          // Summed normals stay well-defined on the tapering ends of
          // arches and hubs, where one of the two triangles degenerates.
          ax+=A[d*3]-A[c*3];ay+=A[d*3+1]-A[c*3+1];az+=A[d*3+2]-A[c*3+2]
          bx+=A[d*3]-A[b*3];by+=A[d*3+1]-A[b*3+1];bz+=A[d*3+2]-A[b*3+2]
          let dot=(ay*bz-az*by)*N[0]+(az*bx-ax*bz)*N[1]+(ax*by-ay*bx)*N[2]
          if(dot>0)this.ix.push(a,b,c,c,b,d);else this.ix.push(a,c,b,c,d,b)
        }
      }
    }
  }
  quad(a,b,c,d,n,col,uv){
    this.grid(1,1,(i,j)=>[a,b,d,c][2*i+j],n,col,uv)
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setIndex(this.ix);g.computeVertexNormals();g.computeBoundingSphere()
    return g
  }
}
const up=[0,1,0],dn=[0,-1,0],black=[.016,.018,.021],dark=[.046,.049,.056],silver=[.68,.69,.71]
const white=[1,1,1],bodyUV=[.51,.748],neutralUV=[.78,.044]
function shade(v){return [v,v,v]}
function shell(lod){
  const g=new Geometry(),brakes=new Geometry()
  const high=lod===0,low=lod===2
  const cuts=high?stations:stations.filter((st,i)=>(
    low?[0,6,11,15,20,25,29,31,35,37,38]:
    [0,2,6,9,11,12,15,18,20,22,25,28,30,31,33,35,36,37,38]).includes(i))
  for(let s of [-1,1]){
    const values=high?[0,.27,.475,.557,.648,.737,.82,.889,.946,.986,1]:
      low?[0,.65,.90,1]:[0,.33,.55,.68,.8,.91,.973,1]
    const u=[...values.slice(1).reverse().map(x=>-x),...values]
    g.grid(cuts.length-1,u.length-1,(i,j)=>capPoint(cuts[i],u[j],s),[0,0,s],
      (i,j)=>shade(cuts[i][0]<190?.5:cuts[i][0]<218?.83:1),s===-1?1:2)
    const side=[s,0,0]
    const upper=cuts.filter(a=>a[0]>=705),columns=high?10:low?4:6
    g.grid(upper.length-1,columns,(i,j)=>{
      const st=upper[i],z=lerp(st[4],st[5],j/columns),y=st[0]
      return [s*width(y,z,st),y,z]
    },side)
    const cols=[],segments=high?15:low?6:10
    cols.push([-1528,171])
    for(let p of [front,rear]){
      if(p===rear)for(let k of [-735,231,752])cols.push([k,171])
      cols.push([p-351,174])
      for(let k=0;k<=segments;k++){
        let a=k*PI/segments
        cols.push([p-350*cos(a),R+353*sin(a)])
      }
      cols.push([p+351,174])
    }
    cols.push([1652,171])
    const fractions=high?[0,.08,.252,.454,.637,.85,1]:low?[0,.34,1]:[0,.081,.485,.72,1]
    g.grid(fractions.length-1,cols.length-1,(i,j)=>{
      const [z,min]=cols[j],y=lerp(min,705,fractions[i])
      return [s*width(y,z),y,z]
    },side,(i,j)=>{
      const y=lerp(cols[j][1],705,fractions[i])
      return shade(y<189?.48:y<216?.78:1)
    })
    for(let p of [front,rear]){
      const arch=a=>[p-350*cos(a),R+353*sin(a)]
      // Extruded lips and dark wheel-house liners keep the arches open.
      g.grid(1,segments,(i,j)=>{
        const [z,y]=arch(PI*j/segments)
        return [s*(i?545:width(y,z)),y,z]
      },(i,j)=>[0,-sin((j-.5)*PI/segments),cos((j-.5)*PI/segments)],black,bodyUV)
      g.grid(1,segments,(i,j)=>{
        const [z,y]=arch(PI*j/segments)
        return [s*545,i?y:145,z]
      },side,black,bodyUV)
      if(!low)g.grid(1,segments,(i,j)=>{
        const a=PI*j/segments,z=p-(350+i*20)*cos(a),y=R+(353+i*20)*sin(a)
        return [s*(width(y,z)+1+i),y,z]
      },side,i=>shade(i?1:.72))
    }
    // Bumper reflectors, segmented stop light and centre high-level lamp.
    const sections=low?2:5
    brakes.grid(1,sections,(i,j)=>capPoint(station(807+i*59),s*(.735+.149*j/sections+.018*i),1,7),[0,0,1],white,bodyUV)
    brakes.grid(1,sections,(i,j)=>capPoint(station(753+i*23+j*12/sections),s*(.728+.182*j/sections),1,8),[0,0,1],white,bodyUV)
    brakes.grid(1,1,(i,j)=>capPoint(station(1351+i*14),s*(.22*j),1,6),[0,0,1],white,bodyUV)
    if(!low){
      // Quartz repeater mirror, a dark bracket and a painted upper shell.
      g.quad([s*783,952,-705],[s*903,959,-575],[s*903,1010,-569],[s*775,1015,-685],side,black,bodyUV)
      g.quad([s*783,956,-694],[s*930,962,-564],[s*952,990,-555],[s*783,994,-649],[0,0,1],black,bodyUV)
      const mirrorN=high?14:7
      const bands=[[964,4,3],[985,74,46],[1000,86,59],[1011,91,62],[1024,90,62],[1059,77,56],[1081,1,1]]
      g.grid(6,mirrorN,(i,j)=>{
        const a=j*TAU/mirrorN,[y,w,d]=bands[i]
        return [s*(884+w*cos(a)),y,-580+d*sin(a)]
      },(i,j)=>[s*cos((j-.5)*TAU/mirrorN),0,sin((j-.5)*TAU/mirrorN)],
      i=>[black,black,dark,silver,silver,white,white][i],bodyUV)
      g.grid(1,mirrorN,(i,j)=>{
        const a=j*TAU/mirrorN
        return [s*(884+73*i*cos(a)),1026+41*i*sin(a),-513-i*6]
      },[0,0,1],[.35,.41,.47],bodyUV)
    }
    if(high){
      for(let [z,y] of [[154,829],[985,888]]){
        g.grid(6,8,(i,j)=>{
          const a=TAU*i/6,b=PI*j/8,q=z+94*cos(b),h=y+16*sin(b)*sin(a)
          return [s*(width(h,q)+11+15*cos(a)*sin(b)),h,q]
        },(i)=>[s*cos(TAU*(i-.5)/6),sin(TAU*(i-.5)/6),0],i=>shade(i>3?.56:1),bodyUV)
      }
      g.grid(1,6,(i,j)=>[s*(593+6*i),1432+sin(PI*j/6)*15,165+j*194],up,dark,bodyUV)
    }
  }
  if(high){
    // Pressed central release and radiator roundel. Sample the artwork
    // with the same vertical projection as the adjacent grille and hatch.
    for(let s of [-1,1]){
      const yf=s===-1?635:873,r=s===-1?75:69
      const surf=(i,j)=>{
        const a=j*TAU/20,x=i*r*cos(a),y=yf+i*r*sin(a),src=station(y)
        const q=capPoint(src,x/width(y,src[s<0?4:5],src),s,i<1?19:12)
        q[0]=x;return q
      }
      g.grid(1,20,surf,[0,0,s],white,s===1?2:1)
      g.grid(1,20,(i,j)=>{
        const q=surf(1,j);q[2]-=s*i*15;return q
      },(i,j)=>[cos((j-.5)*TAU/20),sin((j-.5)*TAU/20),0],silver,bodyUV)
    }
    for(let y of [227,267,305,342,587,624,660]){
      const upper=y>550,w=upper?462+(y-587)*.39:422+(y-227)*.47
      g.grid(2,10,(i,j)=>{
        const src=station(y+4*i)
        const pt=capPoint(src,w*(j-5)/(width(src[0],src[4],src)*5),-1,i===1?8:3)
        pt[2]=Math.max(-1990,pt[2]);return pt
      },[0,0,-1],i=>i===0?black:y===587?silver:dark,bodyUV)
    }
  }
  // Short roof panel and underside.
  g.quad([-175,1462,542],[175,1462,542],[175,1462,1002],[-175,1462,1002],up,white,bodyUV)
  g.quad([-764,171,-1855],[764,171,-1855],[764,171,1830],[-764,171,1830],dn,black,bodyUV)
  for(let s of [-1,1]){
    g.quad([s*794,175,-822],[s*794,175,939],[s*805,225,949],[s*805,225,-825],[s,0,0],shade(.72),bodyUV)
    if(!low)g.quad([s*560,149,-1662],[s*560,149,1640],[s*560,630,1658],[s*560,637,-1670],[s,0,0],black,bodyUV)
  }
  if(!low){
    // Raised tapered wiper blades and stalks follow the curved glass.
    for(const s of [-1,1]){
      g.grid(1,8,(i,j)=>{
        const src=station(991+i*9+j*1.9)
        return capPoint(src,s*(.025+j*.082),-1,9)
      },[0,0,-1],black,bodyUV)
      g.grid(1,6,(i,j)=>{
        const src=station(990+i*11+j*1.5)
        return capPoint(src,s*(.291+j*.041),-1,14)
      },[0,0,-1],dark,bodyUV)
    }
    // Rear mast aerial.
    g.grid(2,6,(i,j)=>{
      const a=TAU*j/6,r=[25,7,4][i]
      return [r*cos(a),[1430,1474,1625][i],1100+r*sin(a)+[0,21,146][i]]
    },(i,j)=>[cos(TAU*(j-.5)/6),0,sin(TAU*(j-.5)/6)],black,bodyUV)
    // Clear the glass with a raised, rubber-edged wiper blade.
    g.grid(1,7,(i,j)=>capPoint(station(1073+i*14+j*1.7),j*.074,1,12),[0,0,1],black,bodyUV)
    g.grid(1,5,(i,j)=>capPoint(station(1075+i*22+j*2.5),j*.052-.015,1,19),[0,0,1],dark,bodyUV)
    g.grid(1,14,(i,j)=>{
      const a=TAU*j/14
      return [-467+41*cos(a),168+36*sin(a),1730+i*211]
    },(i,j)=>[cos(TAU*(j-.5)/14),sin(TAU*(j-.5)/14),0],dark,bodyUV)
    g.grid(1,14,(i,j)=>{
      const a=TAU*j/14
      return [-467+41*i*cos(a),168+36*i*sin(a),1941]
    },[0,0,1],black,bodyUV)
  }
  return {shell:g.geometry(),lamps:brakes.geometry()}
}

function wheelTexture(){
  const tex=canvas(512,512),c=tex.getContext('2d')
  c.translate(256,256);c.scale(.8,-.8)
  const {line,grad,ellipse,shape,roundel,gradient}=tools(c)
  const facing=grad(-198,198,'#818590','#d7d8dc','#a4aab1','#edf2f8','#9da4aa')
  ellipse(0,0,319,319,'#111319')
  ellipse(0,0,295,295,'#252729','#0d1014',6)
  ellipse(0,0,278,278,'#1c1d22','#242527',3)
  ellipse(0,0,226,226,'#1a1a1d','#363639',3)
  ellipse(0,0,205,205,'#121315','#0d0e11',7)
  for(let k=0;k<90;k++){
    c.rotate(TAU/90)
    line([0,282,2,290],'#17181b',4.5)
    if(k%30<8)line([0,252,4,264],'#343538',6)
  }
  ellipse(0,0,199,199,facing,'#202429',5)
  ellipse(0,0,181,181,'#14171a','#808386',6)
  ellipse(0,0,145,145,'#565758','#24272b',4)
  for(let r=89;r<143;r+=4)ellipse(0,0,r,r,'#00000000','#454547',1)
  for(let i=0;i<5;i++){
    c.save();c.rotate(i*TAU/5)
    shape([-56,177,-55,105,48,105,68,177],grad(116,175,'#262729','#151517','#18191b'))
    for(let s of [-1,1]){
      c.save();c.scale(s,1)
      shape([7,30,33,178,82,171,53,45],gradient(15,87,72,75,'#8c9194','#fff','#caccca','#282a31','#22232a'),'#575762',2)
      shape([11,32,31,183,65,174,50,51],facing,'#909398',1.6)
      line([17,56,33,181],'#f9ffff',2)
      c.restore()
    }
    c.restore()
  }
  ellipse(0,0,65,65,facing)
  for(let i=0;i<5;i++){
    c.save();c.rotate(i*TAU/5)
    ellipse(0,47,13,13,'#12141b','#7f7f84',3)
    ellipse(0,47,8,9,grad(39,56,'#363740','#21232b','#474d55'))
    c.restore()
  }
  roundel(0,0,29)
  return map(tex)
}
function wheels(lod){
  const g=new Geometry(),n=[30,14,8][lod]
  // 185/60 R15 on the optional Estrada-style rim. The two tracks differ.
  const rings=lod===0?[[0,87],[59,86],[125,73],[192,86],[244,93],[292,80],[301,62],[301,-62],[280,-84],[0,-84]]:
    lod===1?[[0,86],[194,85],[248,93],[301,66],[301,-64],[280,-87],[0,-87]]:
    [[0,84],[290,84],[301,-76],[0,-76]]
  for(let s of [-1,1])for(let z of [front,rear]){
    const off=z===front?731.5:728
    g.grid(rings.length-1,n,(i,j)=>{
      let [r,x]=rings[i],a=j*TAU/n
      return [s*(off+x),R+r*sin(a),z+r*cos(a)]
    },(i,j)=>{
      let a=TAU*(j-.5)/n
      return i===rings.length-1?[-s,0,0]:i>=Math.max(2,rings.length-3)?[0,sin(a),cos(a)]:[s,0,0]
    },i=>shade(i>=Math.max(2,rings.length-3)?.51:1),(i,j)=>{
      let f=rings[i][0]/640,a=TAU*j/n
      return [.5+s*f*cos(a),.5+f*sin(a)]
    })
  }
  return g.geometry()
}
function wheelMaterial(){
  const m=new T.MeshPhongMaterial({map:wheelTexture(),vertexColors:true,shininess:34,specular:0x22262a})
  m.onBeforeCompile=shader=>{
    // Keep the tread envelope fixed and rotate only the hub UVs.
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
    #include <uv_vertex>
    float spin = dot(modelMatrix[3].xyz,-modelMatrix[2].xyz) * sign(position.x) / .301;
    float a = sin(spin), b=cos(spin);
    vMapUv = mat2(b, -a, a, b) * (vMapUv-.5)+.5;
    `)
  }
  m.customProgramCacheKey=()=> 'polo-wheels'
  return m
}
function plates(){
  const c=canvas(512,1536),ctx=c.getContext('2d')
  // Registration glyphs are drawn as narrow strokes to prevent a
  // platform's font substitutions from changing the GP plate layout.
  const glyphs={
    B:'0800608283640484866808',C:'802002062888',D:'08006082866808',
    F:'080080 0464',G:'8020020628888444',H:'0008 8088 0484',J:'0080866808',
    K:'0008 800488',L:'000888',M:'0800448088',N:'08008880',P:'08006082846404',
    R:'08006082846404 4488',S:'8020020464866808',T:'0080 4048',V:'004880',
    W:'0028446880',X:'0088 8008',Y:'004480 4448',Z:'00800888',
    0:'206082866828060220',1:'224048 2868',2:'02206082840888',
    3:'006082644466866808',4:'600684 6068',5:'8000046484866808',
    6:'80200206286886846404',7:'008028',8:'2060828364040220 24060868868464',
    9:'84640402206082866808'
  }
  function type(str,x){
    ctx.lineWidth=5;ctx.lineJoin='round';ctx.lineCap='round'
    for(const ch of str){
      if(ch===' '){x+=7;continue}
      for(const part of glyphs[ch].split(' ')){
        ctx.beginPath()
        for(let j=0;j<part.length;j+=2)ctx.lineTo(x+part[j]*2.7,16+part[j+1]*4)
        ctx.stroke()
      }
      x+=34
    }
  }
  const letters='BCDFGHJKLMNPRSTVWXYZ'
  for(let i=0;i<24;i++){
    const letter=k=>letters[(i*k+3*k*k)%letters.length]
    const label=letter(3)+letter(7)+' '+String((i*23+37)%100).padStart(2,'0')+' '+letter(11)+letter(13)
    ctx.save();ctx.translate(0,i*64)
    ctx.fillStyle='#181d22';ctx.fillRect(0,0,512,64)
    ctx.fillStyle='#f3f2ee';ctx.fillRect(90,4,332,56)
    ctx.strokeStyle='#253349';ctx.lineWidth=1.8;ctx.strokeRect(95,7,322,50)
    ctx.strokeStyle='#1b2b48'
    type(label,112);type('GP',354)
    ctx.fillStyle='#b5964b';ctx.fillRect(334,23,17,16)
    ctx.fillStyle='#26715c';ctx.fillRect(338,18,10,19)
    ctx.restore()
    const plate=new Geometry()
    for(const s of [-1,1]){
      let y=s===1?406:460,z=s===1?1958:-1990
      plate.grid(1,1,(a,b)=>[s*(b-.5)*526,y+(a-.5)*121,z],[0,0,s],white,
        (a,b)=>[(77+b*358)/512,1-(i*64+62-a*60)/1536])
    }
    registrations.push(plate.geometry())
  }
  return new T.MeshPhongMaterial({map:map(c),shininess:35,specular:0x262626})
}
// Rasterise the two paint extremes once. Difference is the fraction of
// pigment under the lamps, handles, glass and mouldings at each texel.
// All WebGL traffic then shares one atlas, including shoulder highlights.
let paintMap
function sharedSkin(){
  if(paintMap)return paintMap
  const bright=shellTexture(0xffffff),dark=shellTexture(0)
  const c=bright.image,ctx=c.getContext('2d')
  const pix=ctx.getImageData(0,0,c.width,c.height),rgba=pix.data
  const base=dark.image.getContext('2d').getImageData(0,0,c.width,c.height).data
  for(let i=0;i<rgba.length;i+=4){
    const influence=Math.max(0,rgba[i]-base[i])/Math.max(1,rgba[i])
    rgba[i+3]=255-Math.round(144*influence)
  }
  ctx.putImageData(pix,0,0);bright.needsUpdate=true
  dark.dispose()
  return paintMap=bright
}
function bodyMaterial(color){
  // White remains an independent chart so the city livery can wrap it.
  if([0xfdfbf6,0xeeeae6,0xf4f4f4].includes(color))color=0xeeeeee
  if(color===0xc8cace)color=0xbec3c7
  const pigment=!!(street.value||probe.value)&&color!==0xeeeeee
  const key=color+'/'+pigment
  if(paints.has(key))return paints.get(key)
  let m=new T.MeshPhongMaterial({vertexColors:true,map:pigment?sharedSkin():shellTexture(color),shininess:86,specular:0x303437})
  m.name='face-paint'
  m.onBeforeCompile=shader=>{
    if(pigment){
      shader.uniforms.poloFinish={value:new T.Color(color)}
      shader.fragmentShader='uniform vec3 poloFinish;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        diffuseColor.rgb*=mix(vec3(1.),poloFinish,clamp((1.-diffuseColor.a)*1.770833,0.,1.));
        diffuseColor.a=1.;
      `)
    }
    shader.uniforms.poloSky=street
    shader.uniforms.poloCube=probe
    const header=(street.value?'uniform sampler2D poloSky;\n':'')+(probe.value?'uniform samplerCube poloCube;\n':'')
    shader.fragmentShader=header+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 e=normalize(vViewPosition);
      vec3 dir=inverseTransformDirection(reflect(-e,normal),viewMatrix);
      vec3 city=vec3(.14,.21,.27);
      ${street.value?'city=texture2D(poloSky,equirectUv(dir)).rgb;':''}
      ${probe.value?'city=mix(city,textureCube(poloCube,dir).rgb,.66);':''}
      float pane=smoothstep(.296,.32,mod(vMapUv.y,.5)) * (1.-smoothstep(.033,.143,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))));
      float f=1.-clamp(dot(normal,e),0.,1.);
      outgoingLight=outgoingLight*(.976-.14*f-.26*pane)+city*(.061+.162*pane+.329*f*f*f);
      #include <opaque_fragment>
    `)
  }
  m.customProgramCacheKey=()=> 'polo-'+!!street.value+'-'+!!probe.value+'-'+pigment
  paints.set(key,m);return m
}
const red=new T.MeshBasicMaterial({color:0xff2108})
red.color.multiplyScalar(2.1)
function prepare(){
  if(levels.length)return
  wheelMat=wheelMaterial();plateMap=plates()
  for(let k=0;k<3;k++)levels.push({...shell(k),wheels:wheels(k)})
}
export async function preloadPolo(){if(typeof document!=='undefined')prepare()}
export function createPolo(color=0xeeeef1,variant){
  prepare()
  if(variant===undefined)variant=serial++
  const group=new T.Group(),first=levels[0];group.name='polo'
  function part(name,geo,mat,shadow){
    const m=new T.Mesh(geo,mat);m.name=name;m.castShadow=shadow;m.receiveShadow=true
    group.add(m);return m
  }
  const body=part('paint',first.shell,bodyMaterial(color),true)
  const rims=part('tyres',first.wheels,wheelMat,true)
  const reg=part('plates',registrations[Math.abs(variant|0)%24],plateMap,false)
  const lamps=part('tail',first.lamps,red,false);lamps.visible=false
  group.userData.brake=on=>{lamps.visible=!!on}
  group.userData.lod=(distance,cpu=false)=>{
    let level=cpu?(distance<12?1:2):distance<22?0:distance<55?1:2
    let lod=levels[level]
    body.geometry=lod.shell;lamps.geometry=lod.lamps;rims.geometry=lod.wheels
    body.castShadow=rims.castShadow=distance<61;reg.visible=distance<99
  }
  return group
}
