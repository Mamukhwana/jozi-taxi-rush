const sharp=require('sharp')
const work=''+require('node:path').resolve(__dirname,'../dist')+'/'
const source={G:process.argv[2],H:process.argv[3]}
const path=(d,fill,stroke='none',w=3,attr='')=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'" '+attr+'/>'
const rect=(x,y,w,h,c,r=0,attr='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" '+attr+'/>'
const grad=(name,list,h=false)=>'<linearGradient id="'+name+'" x1="0" x2="'+(h?1:0)+'" y1="0" y2="'+(h?0:1)+'">'+list.map(([k,col])=>'<stop offset="'+k+'" stop-color="'+col+'"/>').join('')+'</linearGradient>'
const shade=(name,stops,h)=>grad(name,stops.map((col,i)=>[i/(stops.length-1),col]),h)
const text=(x,y,t,s,c)=>'<text fill="'+c+'" font-family="DejaVu Sans" font-weight="bold" font-size="'+s+'" x="'+x+'" y="'+y+'" text-anchor="middle">'+t+'</text>'
const rim=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
const defs=[
grad('metal',[[0,'#886f5a'],[.035,'#ffeacf'],[.1,'#eef8ff'],[.2,'#b9bec5'],[.25,'#58646d'],[.37,'#303035'],[.46,'#d3d6d0'],[.51,'#f9fcff'],[.73,'#7f7362'],[.91,'#2d2d30'],[1,'#47403e']]),
grad('skin',[[0,'#adaca6'],[.04,'#e9e9ed'],[.085,'#f7f5f0'],[.46,'#f7f8f7'],[.61,'#eeedeb'],[.66,'#ebeae8'],[.84,'#f4f3f1'],[.95,'#e5e1da'],[1,'#827a72']]),
grad('black',[[0,'#121213'],[.03,'#292a2b'],[.09,'#454549'],[.11,'#222326'],[.45,'#1b1c1d'],[.8,'#121316'],[.965,'#0a0b10'],[1,'#18191c']]),
grad('white',[[0,'#797774'],[.02,'#e9e7e4'],[.06,'#fdfcfa'],[.22,'#efefed'],[.42,'#e6e4e3'],[.81,'#ece9e6'],[.91,'#fffdfb'],[1,'#908984']]),
shade('chrome',['#52575a','#e0e7eb','#f8fbfd','#999996','#292a2d','#3e4142','#c9c9cb','#5f6262','#2a2b2b']),
shade('glass',['#181f27','#323736','#252a30','#3b4249','#2d3742']),
shade('interior',['#111210','#534d45','#8b8071','#746757','#514940','#423b30','#222224'],true),
shade('kicker',['#ffffff','#d4d2ce','#c1bdb8','#e5e2df','#efeeed']),
shade('gold',['#996109','#e6a518','#e9af0f','#dda20d','#f4b414','#cc8b00']),
shade('crease',['#aba5a3','#ceccca','#f6f3f0','#ffffff','#e8e7e6']),
shade('grille',['#020304','#111214','#080808','#131416','#020306']),
shade('lens',['#554d49','#bfc6cb','#62656b','#d3d6d9','#69676b']),
shade('amber',['#7f3c00','#d87500','#ae5901','#ed8709','#763701']),
shade('side',['#b9b5b1','#d8d4d2','#ebe9e7','#fefdf8','#dfdcda']),
shade('paint',['#a6a4a2','#d9d6d3','#efedec','#f0efef','#e6e5e5','#f0efef','#efedec','#d9d6d3','#a6a4a2'],true)
].join('')
const url=k=>'url(#'+k+')'
const wrap=(s,x=0,y=0)=>'<g transform="translate('+x+' '+y+')">'+s+'</g>'
const mirror=(s,x)=>'<g transform="translate('+x+' 0) scale(-1 1)">'+s+'</g>'
function glass(sign,g){
 let out='',seq=0
 function pane(d,posts,heads){
  let id='g'+sign+'_'+(seq++)
  out+='<clipPath id="'+id+'">'+path(d,'white')+'</clipPath>'+path(d,url('glass'),'#0e0e0f',33)+path(d,'none','#484b4c',5)+'<g clip-path="url(#'+id+')">'
  out+=rect(0,176,4900,88,'#15171d',0,'opacity=".48"')
  for(const k of posts)out+=rect(k-130,200,60,670,'#181b20',0,'opacity=".35"')
  out+='<g opacity="'+(g?.73:.68)+'">'
  for(const k of heads){
   out+=rect(k-67,530,11,126,'#2a2927')+rect(k+67,530,11,126,'#151615')
   out+=rect(k-119,437,246,137,url('interior'),37,'stroke="#2d2a28" stroke-width="7"')
   out+=rect(k-109,445,174,108,'#685f53',29,'opacity=".35" stroke="#c2bbaa" stroke-width="5"')
   out+=rect(k-202,618,413,425,url('interior'),48,'stroke="#302c28" stroke-width="7"')
   out+=rect(k-177,631,257,379,'#706659',47,'stroke="#b1a697" stroke-width="5" opacity=".45"')
  }
  out+='</g>'+rect(0,285,4900,132,'#32373c',0,'opacity=".22"')+rect(0,756,4900,47,'#0e1012',0,'opacity=".5"')
  for(const k of posts)out+=rect(k-16,188,31,720,'#0e0f11')+rect(k-11,188,8,720,'#4a4b4d')+rect(k+7,188,5,720,'#27282b')
  out+='</g>'
 }
 pane('M378 788 L785 286 Q830 224 891 224 L1362 224 L1370 712 L852 712 C784 712 788 774 694 788 Z',[],[1110])
 pane('M1648 228 H2664 Q2737 228 2737 303 V726 Q2737 784 2676 784 L1651 784 Q1594 784 1594 719 L1591 298 Q1591 228 1648 228Z',[2137],[1730,2450])
 if(g){
  pane('M2905 227 H3557 Q3615 227 3615 288 V722 Q3615 782 3555 782 H2916 Q2854 782 2854 721 V289 Q2854 227 2905 227Z',[3239],[3370])
  pane('M3719 227 H4290 Q4362 227 4376 300 L4493 722 Q4505 782 4450 782 H3720 Q3667 782 3667 721 V288 Q3667 227 3719 227Z',[4095],[4110])
 }else{
  pane('M2910 227 H4290 Q4362 227 4376 300 L4493 722 Q4505 782 4450 782 H2910 Q2852 782 2852 722 V282 Q2852 227 2910 227Z',[3590],[3370,4110])
 }
 return out
}
function pennant(g){
 const r='#b32823',v='#00634a',b='#14335d',k='#171619',o='#f0b20e',paper='#fcfaf5'
 return g ?
 path('M1545 1273 Q1600 1223 1658 1222 L1880 1328 L1644 1466 L1564 1487Z',k)+
 path('M1553 1262 L1573 1247 L1910 1327 L1563 1490 L1561 1462 L1780 1348Z',o)+
 path('M1575 1246 C1613 1209 1657 1194 1714 1200 Q2215 1431 3036 1154 Q3647 956 4538 995 C3535 1039 3637 1237 2899 1289 Q2140 1327 1715 1479 L1563 1494 L1563 1469 L1841 1346 Z',v)+
 path('M1763 1197 Q2318 1356 2897 1160 Q3339 1009 4175 990 C3284 1053 3365 1062 2806 1235 Q2242 1387 1763 1197Z',paper)+
 path('M1770 1188 Q2318 1327 2897 1146 Q3392 990 4467 993 Q3544 1011 2945 1194 Q2301 1382 1770 1188Z',r)+
 path('M1742 1497 C2159 1345 2396 1351 3002 1311 Q2428 1419 1742 1497Z',b):
 path('M1520 1303 Q1573 1238 1627 1226 L1946 1302 L1515 1574Z',k)+
 path('M1515 1566 L1515 1543 L1776 1328 L1533 1281 L1550 1251 L1977 1275 L1596 1547 Z',o)+
 path('M1550 1251 Q1625 1170 1786 1169 L2090 1214 Q2989 971 4775 1034 Q3394 1082 2317 1343 Q2138 1384 2020 1384 L1619 1551 L1515 1570 L1856 1320 Z',v)+
 path('M1690 1142 Q1744 1094 1855 1110 L2110 1148 Q2824 966 4775 1014 L4775 1021 Q3130 991 2090 1194 Z',r)+
 path('M1711 1565 L2088 1398 Q2340 1369 2687 1266 Q3252 1114 3924 1091 Q3365 1155 2809 1337 Q2211 1529 1711 1565Z',b)
}
function side(sign,g){
 const driver=sign>0
 let out=rect(0,0,4970,1960,url('skin'))+rect(60,120,4800,25,url('metal'))
 out+=rect(60,838,4800,59,url('crease'),0,'opacity=".58"')
 out+=rect(60,g?1062:1095,4740,36,url('crease'),0,'opacity=".8"')
 out+=rect(60,g?1138:1387,4740,g?37:47,url('crease'),0,'opacity=".75"')
 out+=rect(181,1652,4611,33,url('kicker'))+rect(181,1686,4611,50,'#36302b')+rect(181,1703,4611,19,url('chrome'))
 out+=rect(269,981,4505,57,url('gold'),4)
 for(let i=307;i<4753;i+=91)out+=rect(i,986,2,46,'#fff6bd',0,'opacity=".34"')+rim(i+31,1009,2,'#996308')
 out+=pennant(g)
 const seam=d=>path(d,'none','#25221f',4,'opacity=".66"')+wrap(path(d,'none','#fdfbf7',5,'opacity=".9"'),5)
 out+=seam('M210 810 L742 255 Q785 185 874 177 L1430 177 L1472 1128 Q1477 1155 1454 1183 L1336 1277')
 if(!driver){
  out+=seam('M1510 1653 L1509 177 H2760 L2784 1656 Z')
  out+=rect(1635,881,60,168,'#3a3939',17)+rect(1644,877,43,166,url('black'),11)+rect(1641,888,7,143,'#575452',4)+rim(1740,1058,12,'#2a2625')+rim(1740,1054,7,'#bfbdbc')
  out+=rect(2823,g?1040:925,g?620:1480,g?12:30,url('black'),6)+rect(2823,g?1040:925,g?620:1459,6,'#686562')
 }else{
  out+=seam('M1508 172 V1640')+rect(4007,1060,185,160,'none',13,'stroke="#777" stroke-width="3"')
 }
 out+=rect(1209,874,161,48,'#69645c',13)+rect(1214,870,151,36,url('black'),8)+rim(1370,947,13,'#2c2b28')+rim(1370,944,7,'#adadac')
 for(let k of [1116,3611]){
  let d='M'+(k-394)+' 1676 C'+(k-390)+' 1490 '+(k-351)+' 1246 '+(k-154)+' 1222 H'+(k+151)+' C'+(k+350)+' 1243 '+(k+393)+' 1482 '+(k+394)+' 1676'
  out+=path(d,'none','#928e89',7,'opacity=".7"')+wrap(path(d,'none','#fffefa',9),0,5)
 }
 out+=rect(90,1156,124,232,url('amber'),10,'stroke="#1f1c1a" stroke-width="6"')+rect(4683,953,89,430,'#7b1516',12,'stroke="#1a191b" stroke-width="9"')
 out+=rect(80,1488,232,g?254:162,g?url('white'):url('black'),17)+rect(4603,1488,265,216,g?url('white'):url('black'),17)
 out+=glass(driver?1:0,g)
 return wrap(out,0,driver?2000:0)
}
async function ends(g){
 let top=g?5151:5125,height=g?248:287,mid=top+height/2
 let out=rect(85,4848,1790,894,url('paint'))+rect(252,4828,1450,25,'#14171b',12)+rect(272,4851,1416,9,'#383838',4)
 out+=rect(95,4860,1770,260,'#eeedeb',12,'opacity=".19"')
 out+=path('M277 4811 L327 5138 H1633 L1683 4811','none','#6b6865',4)
 out+=rect(90,top-4,1780,height+8,g?url('chrome'):url('black'),14,'stroke="#121314" stroke-width="4"')
 out+=rect(494,top+4,972,height-8,url('grille'),10)
 if(g){
   for(let i=0;i<4;i++)out+=rect(523,top+3+i*77,914,16,url('chrome'))
   for(let i=0;i<4;i++)out+=rect(628+i*233,top+11,12,height-18,'#101112')
   out+=rect(73,5400,1814,368,url('white'),24)+rect(301,5536,1358,87,'#11100f',12,'stroke="#616058" stroke-width="4"')+rect(323,5648,1314,47,'#1c1a1a',14,'stroke="#a8a19e" stroke-width="3"')+rect(329,5691,1302,7,'#ece7e4')
   for(let i=0;i<2;i++)out+=rect(i?1605:93,5507,260,37,url('crease'),11)
 }else{
   for(let i=0;i<7;i++)out+=rect(513,top+64+i*29,934,6,'#292728')
   for(let i=0;i<8;i++)out+=rect(560+i*119,top+43,9,height-70,'#161515')
   out+=rect(75,top+height+32,1810,56,url('skin'),5)+rect(76,5484,1810,258,url('skin'))+rect(70,5464,1820,164,url('black'),13)+rect(89,5619,1782,15,'#111215')+rect(700,5492,560,153,'#20232a',7)
   out+=rect(789,5182,382,95,'#101011',7)+text(980,5254,'TOYOTA',79,'#e7e7e4')
 }
 let tex=await sharp(source[g?'G':'H']).removeAlpha().raw().toBuffer({resolveWithObject:true})
 async function match(corners,x,y,w,h,reflection=false,contrast=1){
   let width=Math.ceil(w*.56),height=Math.ceil(h*.56),buf=Buffer.alloc(width*height*3)
   const {data,info}=tex
   for(let a=0;a<width;a++)for(let b=0;b<height;b++){
     const u=(a+.5)/width,v=(b+.5)/height
     let p=[0,1].map(i=>(corners[0][i]*(1-u)+corners[1][i]*u)*(1-v)+(corners[2][i]*(1-u)+corners[3][i]*u)*v)
     const ox=Math.floor(p[0]),oy=Math.floor(p[1]),rx=p[0]-ox,ry=p[1]-oy,index=(i,j,k)=>data[((oy+j)*info.width+(ox+i))*info.channels+k]
     for(let k=0;k<3;k++){
      let val=(index(0,0,k)*(1-rx)+index(1,0,k)*rx)*(1-ry)+(index(0,1,k)*(1-rx)+index(1,1,k)*rx)*ry
      buf[(b*width+a)*3+k]=Math.min(255,Math.max(0,(val-70)*contrast+78))
     }
   }
   let png=await sharp(buf,{raw:{width,height,channels:3}}).sharpen(.9,1,2).png().toBuffer()
   let image='<image x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" preserveAspectRatio="none" xlink:href="data:image/png;base64,'+png.toString('base64')+'"/>'
   return image+(reflection?mirror(image,1960):'')
 }
 if(g){
   out+=await match([[184,290],[250,290],[184,335],[250,335]],1324,top+1,388,height-2,true,1.15)
   out+=await match([[252,290],[289,290],[252,334],[291,334]],1715,top+1,196,height-2,true,1.04)
   out+='<ellipse cx="980" cy="5079" rx="93" ry="49" fill="#464649"/><ellipse cx="980" cy="5076" rx="88" ry="46" fill="url(#chrome)"/><ellipse cx="980" cy="5075" rx="80" ry="39" fill="#131417"/>'+text(980,5090,'CAM',45,'#d9dce0')
   out+=rect(885,4969,197,67,'none')
 }else{
   out+=await match([[249,285],[300,284],[249,339],[300,339]],1444,top+10,265,height-19,true,1.12)
   out+=await match([[301,284],[333,284],[301,339],[333,340]],1710,top+10,204,height-19,true,1.0)
 }
 out+=rect(744,5503,472,141,'#24262e',6)
 out+='<g transform="translate(288 968) scale(.8)">'+rect(1157,4603,372,128,'#f5f3ec',5,'stroke="#1e2336" stroke-width="6"')+rect(1169,4616,90,95,'#213842')
 out+=path('M1169 4615 H1258 V4645 H1224 L1169 4668 Z','#ad1e11')+path('M1169 4710 H1258 V4681 H1224 L1169 4657 Z','#153780')+path('M1169 4626 L1215 4652 H1259 V4674 H1215 L1169 4700 L1169 4682 L1196 4663 L1169 4641 Z','#0a682c')+text(1388,4688,'SA TAXI',57,'#223c5e')+rect(1280,4700,218,5,'#1d3044')+'</g>'
 if(g)out+=rect(2795,4899,210,136,'#f2f1f0',9)+'<ellipse cx="2900" cy="4968" rx="76" ry="42" fill="url(#chrome)"/><ellipse cx="2900" cy="4968" rx="68" ry="35" fill="#161619"/>'+text(2900,4982,'CAM',40,'#e8e8e8')+rect(2641,5123,519,80,url('black'))+text(2900,5181,'CAM',68,'#cacdd3')+rect(3296,5099,286,121,'#e7e5e3')+text(3439,5178,'INYATHI',58,'#464b52')+rect(1945,5467,1871,264,url('white'),26)
 return out
}
async function build(g){
 let name=g?'inyathi':'siyaya'
 let backdrop=sharp(work+'siyaya.webp').resize(2500,3000)
 let plate=await sharp(work+'siyaya.webp').extract({left:448,top:3304,width:280,height:81}).resize(233,67).png().toBuffer()
 let svg=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="2500" height="3000" viewBox="0 0 5000 6000"><defs>'+defs+'</defs>'+side(1,g)+side(-1,g)+await ends(g)+'</svg>')
 let raw=await backdrop.composite([{input:svg,top:0,left:0},{input:plate,top:2754,left:374}]).removeAlpha().png().toBuffer()
 console.log(await sharp(raw).webp({quality:91,effort:5,smartSubsample:true}).toFile(work+'classic-'+name+'.webp'))

}
build(false).then(()=>build(true))
