const sharp = require('sharp'),fs=require('node:fs')
const out=require('node:path').join(__dirname,'../dist/')
const colors={A:'#fafaf7',B:'#fff9ed',C:'#b7bec6',D:'#fcfbf8',E:'#49474b',F:'#f9faf9'}
const box=(x,y,w,h,fill,r=0,op=1)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" opacity="'+op+'"/>'
const path=(d,fill,op=1)=>'<path d="'+d+'" fill="'+fill+'" opacity="'+op+'"/>'
const line=(d,color,w=4,opacity=1)=>'<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+w+'" stroke-opacity="'+opacity+'" stroke-linejoin="round"/>'
function gradient(name,stops,horiz=false){return '<linearGradient id="'+name+'" x1="0" y1="0" x2="'+(horiz?100:0)+'%" y2="'+(horiz?0:100)+'%">'+stops.map((st,i)=>{let [c,f]=(typeof st==='string'?[st,i/(stops.length-1)]:st);return '<stop offset="'+f+'" stop-color="'+c+'"/>'}).join('')+'</linearGradient>'}
const yellow='#efb227',black='#121316',white='#fffdfa',red='url(#red)',green='url(#green)',navy='url(#blue)'
function decal(i){
 if(i==='A')return ['<g transform="translate(211 0) scale(.951 1)">',
 path('M205 1327L657 1415C881 1456 846 1224 1274 1375L1597 1465 Q1218 1405 1060 1365C961 1347 937 1439 782 1478L587 1464Z',navy),
 path('M205 1310L657 1373 Q880 1332 1076 1370 C1454 1444 1746 1640 2220 1466 Q2536 1316 2862 1339Q2610 1340 2309 1486C1832 1705 1555 1538 1202 1436Q908 1344 613 1438L205 1375Z',white),
 path('M205 1294L630 1370 C1199 1256 1620 1727 2261 1447Q2609 1292 2881 1331C2588 1310 2419 1513 2021 1549Q1692 1580 1310 1451 Q1018 1344 630 1433Z',red),
 path('M247 1733L766 1477 C1253 1463 1610 1643 2000 1595 Q2410 1557 2869 1449 Q3276 1356 4205 1457C3371 1407 3340 1436 2871 1556C2266 1712 1873 1674 1536 1625C1025 1548 891 1488 709 1597Z',white),
 path('M500 1661L791 1520C1237 1392 1692 1709 2316 1562 Q2676 1451 3056 1437 Q3390 1416 4290 1465 C3394 1462 3295 1454 2931 1526C2559 1615 2047 1699 1580 1612C1246 1564 1163 1475 705 1605Z',navy),
 path('M205 1266L746 1419C999 1334 1432 1654 2015 1572Q2240 1543 2685 1416Q2922 1315 3347 1389L3299 1393 Q3076 1385 2808 1470C2379 1622 1841 1750 1245 1530Q1082 1490 762 1533L282 1742Z',white),
 path('M205 1274L768 1433C1090 1347 1428 1649 2024 1585C2455 1539 2677 1323 3200 1372Q3100 1369 2951 1397C2637 1449 2420 1631 1887 1636 C1445 1636 1349 1460 735 1512L205 1737Z',green),
 path('M202 1266L625 1470L202 1694Z',yellow),
 path('M199 1290L576 1470L199 1663Z',black),
 path('M713 1572Q1024 1266 1435 1407C1131 1350 985 1388 767 1545Z',white),
 path('M1030 1355Q1084 1352 1139 1356C1665 1546 1666 1718 2297 1445Q2773 1297 3944 1402C2610 1330 2511 1367 2215 1529C1847 1675 1626 1533 1365 1438Z',red),
 path('M1896 1597 Q2197 1555 2704 1360Q3148 1254 4041 1426 Q3025 1286 2763 1383 C2521 1467 2243 1583 1896 1597Z',red),
 path('M956 1449C1466 1202 1604 1485 1953 1459Q1567 1472 1437 1397Q1287 1329 956 1449Z',navy),'</g>'
 ].join('')
 if(i==='B')return [
 path('M1608 1405L1787 1407L2064 1501 C2747 1551 3219 1301 4073 1395 C3358 1365 2883 1758 2113 1805L1608 1812Z',white),
 path('M1806 1410 Q2180 1461 2486 1445C3058 1410 3492 1259 4162 1386C3570 1313 2931 1552 2122 1505 Z',red),
 path('M1770 1797L2116 1677C2937 1581 3368 1371 4070 1427C3595 1404 3050 1715 2220 1784Z',navy),
 path('M1606 1404 L1685 1407L2092 1521 C3032 1550 3302 1316 4104 1403C3302 1374 2893 1570 2118 1656L1689 1803L1606 1807Z',green),path('M1606 1475L1919 1585L1606 1728Z',yellow),path('M1604 1505L1869 1588L1604 1694Z',black)
 ].join('')
 if(i==='C')return [
 path('M1565 1904L1576 1456 Q1810 1360 2200 1409 Q2820 1495 3512 1539L4038 1472 Q3786 1621 3705 1676Q3210 1698 2156 1831L1847 1860Z',white),
 path('M1719 1413 Q1880 1347 2301 1439Q2879 1520 3540 1533 L4024 1434L3748 1556Q3491 1533 2839 1561Q2298 1591 2173 1556 Z',red),
 path('M1878 1849L2327 1664Q2789 1595 3440 1603Q3594 1615 3814 1641 Q3513 1626 3343 1663 L2388 1794Z',navy),
 path('M1543 1482L1671 1427L2180 1577C2416 1623 2987 1519 3656 1582 Q3814 1599 3992 1504Q3869 1612 3724 1611Q2902 1561 2273 1665L1816 1852L1506 1915Z',green),
 path('M1535 1471L1981 1658L1501 1897Z',yellow),
 path('M1534 1508L1918 1658L1501 1854Z',black)
 ].join('')
 if(i==='D')return [
 path('M1800 1806 L2288 1438Q2349 1350 2482 1348Q2748 1338 3353 1354Q3600 1358 3942 1253Q3668 1498 3361 1563L2524 1656L2312 1756Z',white),
 path('M2501 1357Q2811 1341 3183 1354Q3576 1394 3971 1244 Q3709 1421 3412 1424Q2802 1448 2732 1439Z',red),
 path('M2360 1705L2707 1537Q2915 1517 3265 1501C3582 1490 3695 1441 3813 1373Q3698 1510 3329 1544L2657 1634Z',navy),
 path('M1788 1810L2235 1455Q2330 1370 2434 1369 L2715 1453Q3472 1466 3655 1398Q3595 1452 3351 1476L2717 1519L2312 1731Z',green),path('M1799 1808L2164 1496L2441 1545L2007 1766Z',yellow),path('M1795 1808L2128 1521L2378 1549L1966 1775Z',black)
 ].join('')
 if(i==='E')return [
 path('M2172 1720Q2571 1649 2946 1536Q3229 1437 3753 1517L4042 1517L3922 1678L3905 1795Q3419 1727 3015 1750L2449 1770Z',white),
 path('M1775 1741Q2216 1712 2912 1528Q3257 1434 3806 1525Q3338 1481 2983 1566Q2140 1740 1775 1741Z',red),
 path('M1997 1813Q2895 1655 3243 1650Q3508 1642 4146 1731L4124 1821Q3677 1737 3231 1755Z',navy),
 path('M1677 1849Q2253 1762 2737 1630Q3256 1481 3773 1527L4250 1501L4152 1729Q3725 1681 3380 1643Q3104 1601 2727 1717Q2119 1826 1677 1849Z',green),
 path('M4338 1522L3754 1650L4328 1777Z',yellow),path('M4335 1559L3828 1650L4327 1745Z',black)
 ].join('')
 return [
 path('M1588 1958L1600 1701L1954 1643Q2309 1550 2868 1616C3284 1668 3677 1562 3920 1450Q3685 1750 3241 1820L2129 1930Z',white),
 path('M2064 1605Q2327 1540 2699 1604C3131 1673 3493 1628 3758 1480Q3435 1735 3039 1704L2404 1665Z','#7d1a19'),
 path('M1815 1934L2352 1785Q3453 1853 3770 1660Q3558 1842 3119 1858L2247 1908Z',navy),
 path('M1602 1949L1901 1635L2019 1618L2398 1682Q3322 1820 3982 1441Q3660 1777 3179 1774L2341 1767L1786 1946Z','#1e4739'),path('M1600 1742L1891 1687L2204 1734L1685 1957L1600 1957Z',yellow),path('M1600 1746L1823 1711L2119 1747L1600 1958Z',black)
 ].join('')
}
function panel(i,side){
 const dark=i==='E',newer=i==='D'||dark,chrome=i==='B'||i==='C'||i==='D'||dark,nissan=i==='F'
 const metal='url(#bright)',ink='#18191d'
 const common=colors[i]
 const colour=v=>'#'+common.slice(1).match(/../g).map(h=>Math.min(255,Math.max(0,Math.round(parseInt(h,16)+v*(dark?.8:1)))).toString(16).padStart(2,'0')).join('')
 let d='',cuts=[],ribs=''
 const offset=side?2220:0
 const cab=newer?'M639 1028L725 821L1108 477Q1141 429 1212 428H1483Q1511 428 1511 464V887Q1511 910 1484 914L699 1044Q638 1059 639 1028Z':
  nissan?'M544 986L629 826L921 493Q992 411 1094 411H1463Q1504 411 1504 451V894Q1504 921 1475 926L603 1014Q538 1016 544 986Z':
  'M510 1010L608 831L861 501Q919 418 1011 418H1466Q1503 418 1503 451V915Q1503 942 1478 947L563 1036Q507 1040 510 1010Z'
 const top=newer?454:i==='C'?477:448,bottom=1031
 const pax='M1672 '+top+' H4864Q5042 '+top+' 5073 '+(top+103)+'L5197 931Q5223 '+bottom+' 5122 '+bottom+'H1996 Q1844 '+bottom+' 1799 910L1647 '+(top+45)+'Q1633 '+top+' 1672 '+top+'Z'
 const opaque=i==='E'?71:i==='A'?38:i==='D'?58:43
 const panes={A:[2183,2759,3260,3837,4461,4846],B:[2195,2706,3259,3816,4394,4850],C:[2029,2607,3258,3897,4492],D:[2243,2707,3253,3884,4441],E:[2149,2726,3267,3877,4520],F:[1967,2626,3251,3821,4448]}[i]
 const sliders=i==='C'?[0,3]:i==='F'?[0,3]:i==='E'?[]:i==='B'?[0,4]:[0,3]
 const gs=gradient('paint'+side,[[colour(-18),0],[colour(-3),.04],[colour(-4),.08],[colour(-17),.12],[colour(-2),.175],[colour(0),.18],[colour(-7),.24],[colour(-4),.355],[colour(-4),.45],[colour(-5),.463],[colour(-12),.481],[colour(-5),.506],[colour(-14),.543],[colour(-23),.547],[colour(-5),.56],[colour(-4),.63],[colour(-8),.722],[colour(-11),.753],[colour(0),.77],[colour(3),.786],[colour(-11),.793],[colour(-16),.868],[colour(-23),.9],[colour(-7),.912],[colour(-6),.916],[colour(-45),.921],[colour(-29),.937],[colour(-45),1]])
 d+=box(0,0,5500,2220,'url(#paint'+side+')')
 d+=box(0,286,5500,9,'#141925',0,.13)+box(0,296,5500,5,'white',0,.44)
 // Aperture perimeter trim. Original mesh has a recessed glass panel.
 for (const q of [cab,pax]){
   d+=line(q,'#11131a',37,.17)+line(q,'#060710',24,.85)+line(q,'#98a1ad',16,.64)+line(q,'#191a1f',10)+path(q,'#090c10')
   cuts.push(path(q,'black'))
 }
 let pillars=line(cab,'white',25)+line(pax,'white',opaque)
 for(let j=0;j<panes.length;j++){
   const x=panes[j],w=(i==='A'&&j===2)?15:j===2?24:30
   pillars+=box(x-w/2,top-10,w,bottom-top+22,'white')
   d+=box(x-w/2,top-10,w,bottom-top+22,'#111318')+box(x+7,top,w/6,bottom-top,'#4e545b')
   if(sliders.includes(j)){
     const q=panes[j+1]-x
     pillars+=box(x,top,q,68,'white')+box(x+7,top+42,q-12,25,'white')+box(x,bottom-62,q,62,'white')
     d+=box(x,top+52,q,9,'#34363d')+box(x,top+61,q,16,'#171920')+box(x,bottom-57,q,7,'#4b4e51')+box(x,bottom-64,q,5,'#08080a')+box(x+28,bottom-54,83,21,'#262829',6)
   }
 }
 if(newer||nissan){
   d+=path('M468 1067L929 685L975 1004L651 1054Z',ink)
   pillars+=path('M468 1067L929 685L975 1004L651 1054Z','white')
 }
 if(dark){
   d+=path('M367 1096L1235 1069L3042 1063L5200 1060L5450 1080L5440 1096Q3800 1074 1589 1093L367 1122Z',metal)
   d+=box(1839,1738,2310,26,metal)
 }
 // Pressed metal swage and curved arch quarters.
 const bump=i==='A'||i==='F'
 for(let x of [1245,4355]){
   d+=line('M'+(x-584)+' 1973A584 584 0 0 1 '+(x+584)+' 1973',colour(-19),46,.6)
   d+=line('M'+(x-578)+' 1973A578 578 0 0 1 '+(x+578)+' 1973',colour(-27),18,.77)
   d+=line('M'+(x-527)+' 1973A527 527 0 0 1 '+(x+527)+' 1973',colour(0),82)
   d+=line('M'+(x-512)+' 1973A512 512 0 0 1 '+(x+512)+' 1973',colour(-9),9,.55)
   d+=line('M'+(x-468)+' 1973A468 468 0 0 1 '+(x+468)+' 1973',colour(-42),10)
   cuts.push(path('M'+(x-452)+' 2140 V1973A452 452 0 0 1 '+(x+452)+' 1973V2140Z','black'))
 }
 d+=decal(i)
 if(!side&&(i==='A'||i==='B'||i==='C')){
   const fuel='M1409 1424L1460 1280Q1466 1265 1483 1265L1555 1265Q1570 1265 1570 1281L1570 1427Q1570 1440 1558 1440H1420Q1406 1440 1409 1424Z'
   d+=line(fuel,'#181d24',9,.42)+line(fuel,'#15171b',4,.69)
 }
 const tape=i==='D'||i==='E'?'M178 1143Q708 1115 2121 1115L5421 1115V1178H2083Q618 1178 178 1198Z':'M240 1126H5432V1190H240Z'
 d+=path(tape,'url(#tape)')+line(tape,'#d78215',3,.55)
 // Miniature embossed adhesive bands, small enough to disappear at street distance.
 for(let j=395;j<5400;j+=270)d+=box(j,newer?1121:1138,24,5,'#fff6ce',1,.34)+box(j+24,newer?1121:1138,39,5,'#fff6ce',1,.25)
 if(bump){
   d+=box(0,nissan?1540:1562,516,567,'url(#black)')
   d+=box(0,1897,538,208,'url(#black)')
   d+=box(0,1548,510,14,ink)
 }else{
   d+=box(0,1929,818,17,'#31333b')+box(0,1940,818,9,'#131518')
 }
 if(side){
  d+='<g transform="translate(0 96)">'
  d+=box(3246,1112,1467,83,'#0e1115',12,.27)+box(3245,1115,1462,73,colour(-10),10)
  d+=box(3245,1122,1437,8,colour(-37),3)+box(3245,1146,1438,19,'#232329',4)+box(3245,1150,1435,8,'#101115',3)
  d+=box(3249,1176,1454,9,colour(8))+'</g>'
 }
 const seam=(q)=>line(q,'#14171b',13,dark?.62:.16)+line(q,'#111318',6,.77)+line(q+'','black',2,.28)
 d+=seam('M1584 128L1557 401L1560 1230Q1560 1290 1504 1390L1439 1490')
 d+=seam(newer?'M286 1929L618 1926L620 978L1119 429Q1140 395 1248 395L1554 395':'M286 1929L618 1926L595 1120L621 990L759 745L921 498Q979 385 1099 382L1554 382')
 
 d+=seam('M406 270L1548 287L3248 287L5107 285')
 if(side){
   d+=seam('M1601 373V1518L1751 1987L3247 1987V370Z')
   d+=line('M1610 379V1515L1759 1981L3240 1981V378','#ffffff',5,.24)
 }
 // Handle recesses, distinguish black commercial and polished passenger trim.
 for(let slider of [false,true]){
   if(slider&&!side)continue
   let x=slider?1699:1476,y=slider?1115:1096
   const type=slider?'translate('+x+' '+y+') rotate(-90)':'translate('+x+' '+y+')'
   d+='<g transform="'+type+'">'+box(-82,-59,164,116,'#0c0e12',29,.13)+box(-75,-52,150,104,'url(#recess)',25)+box(-74,-27,148,54,'#131419',17)+box(-70,-22,140,38,chrome?metal:'url(#black)',15)+box(-61,-17,120,4,'#ffffff',2,.32)+box(40,-5,10,11,chrome?'#121318':'#9da0a3',4)+'</g>'
 }
 // Short wrapped turn-signal lens near the rear and front corners.
 const fy=newer?1240:nissan?1281:1274
 if(!newer){
   const end=nissan?390:400
   d+=box(0,fy,end,1548-fy,'url(#lens)',8)
   d+=box(0,fy+3,end,5,'#323031')
   for(let k=244;k<end-4;k+=8)d+=box(k,fy+8,3,1535-fy,k%16===4?'#373132':'#fff',1,.33)
   d+=box(end,fy,7,1546-fy,'#2c282a')
 }
 d+=box(5212,1124,288,682,'url(#lamp)',27)
 d+=box(5172,1797,382,309,bump?'url(#black)':'url(#rear)',13)
 // We use alphaTest on this layer, so opaque gaskets remain over glass.
 return '<defs>'+gs+'<mask id="skin'+side+'">'+box(0,0,5500,2220,'white')+cuts.join('')+pillars+'</mask></defs><g transform="translate(0 '+offset+')" mask="url(#skin'+side+')">'+d+'</g>'
}
function svg(i){
 let defs=gradient('bright',['#262834','#e9eaf0','#f8ffff','#838892','#30313a','#c9cdd3','#585756'])+
 gradient('black',['#393a3f','#1b1e22','#17181a','#242528','#16181b','#17171a','#101115'])+
 gradient('recess',[['#343137',0],[colors[i],.63],['#f1f1f1',1]])+
 gradient('rear',[colors[i],'#929496',colors[i],'#7b7f89'])+
 gradient('lens',['#2c2e32','#eaeced','#bcb9b5','#908179','#e8e8e7','#978576','#d9d7d4','#37363a'])+
 gradient('lamp',['#552221','#90180f','#c5241b','#f75d3d','#f1d7c5','#c8beb6','#7e2318','#d12519','#be1715','#701d18','#571b14'])+
 gradient('tape',[['#d3900b',0],['#fcbd1e',.17],['#eca611',.61],['#e5a01a',.94],['#ad6c0e',1]])+
 gradient('red',['#cc201e','#af201e','#bd1b19','#b21316'],true)+
 gradient('green',['#025d42','#0a6850','#045e47','#044630'],true)+
 gradient('blue',['#152b5d','#0a2460','#162857','#0c2858'],true)
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 5500 4440" width="4096" height="3308"><defs>'+defs+'</defs>'+panel(i,0)+panel(i,1)+'</svg>'
}
;(async()=>{
for(let id of (process.argv[2]||'ABCDEF')){
 const txt=svg(id),name=out+'side-'+id.toLowerCase()+'.webp'
 const im=sharp(Buffer.from(txt))
 await im.resize(2048,1654).webp({quality:95,alphaQuality:97,effort:4,smartSubsample:true}).toFile(name)
 console.log(id,fs.statSync(name).size)

}
})()
