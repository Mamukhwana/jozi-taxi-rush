import {foldedEdge} from './precision.js'
import {compact} from './device.js'
// City blocks use indexed meshes, sharing office, retail and landmark
// texture sheets. No external downloads or live map tiles.
import * as THREE from './three.module.js';
import {createCBD} from './city3d.js';
import {night} from './time.js';
import {shopLighting,stripLight} from './glazing.js';

function random(seed) {
  let n = seed >>> 0;
  return () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
}
// Complete retail and tower atlases are built only once. The source images
// contain rectified photographic detail, with no street or sky around them.
let offices=null,stores=null,loading;
export function preloadArchitecture(load=loadLocal){
  return loading??=Promise.all([
    load('facade-office.webp').then(image=>offices=image),
    load('facade-retail.webp').then(image=>stores=image)
  ]).then(()=>undefined);
}
function loadLocal(src){
  return new Promise(resolve=>{
    if(typeof Image==='undefined'){resolve(null);return}
    const image=new Image();
    image.onload=()=>resolve(image);
    image.onerror=()=>resolve(null);
    image.src=src;
  });
}
const towerPhoto=[0,1,3,2,1,1,1,2,3,2,0,1,2,0,3,1];
// Pixel bounds of four bays and four floors in the straight-on source.
const columns=[
  [9,178,327,479,624],[642,797,954,1108,1251],
  [3,165,314,460,624],[630,793,950,1103,1251]
];
const levels=[
  [2,170,334,490,625],[2,163,330,492,625],
  [632,801,960,1122,1251],[633,791,949,1109,1250]
];
function officeTile(ctx,t,box,grad){
  const s=towerPhoto[t],xx=columns[s],yy=levels[s];
  const tones=['#ffe6c6','#ffefcf','#c3d9f2','#f8f4de','#a1bebe','#f6d294','#ce8f84','#d9d3ca',
    '#e6e4e0','#edd6bd','#bf5e40','#a2ada8','#8d9eab','#ffeea1','#788e9a','#fffffc'];
  const r=random(91713+t*571);
  for(let y=0;y<4;y++)for(let x=0;x<4;x++){
    const j=(x+t)%4,i=(y+Math.floor(t/3))%4,u=x*128,v=y*128;
    ctx.drawImage(offices,xx[j],yy[i],xx[j+1]-xx[j],yy[i+1]-yy[i],u,v,128,128);
    if(s!==3){
      grad(u,v,128,s===2?28:12,'#0e131d40','#19212400');
      if(t%3===2)grad(u,v,19,128,'#141b2366','#141b2300',true);
      // Darker units, different blinds and curtains interrupt repetition.
      if(r()<.19)box('#09162431',u+15,v+19,96,94);
      if(s===1&&r()<.11)box('#e5bd8b1f',u+15,v+15,101,97);
    }else{
      grad(u,v,127,128,r()<.4?'#aecbe129':'#fcdbac21','#08141517');
    }
    if(t===5||t===11){
      box('#17191e55',u+1,v,14,128);
      box('#ebe0c9ae',u+1,v,5,128);
    }
    if(t===4||t===7||t===9||t===12){
      grad(u,v,128,22,'#403f3b','#bdb3a6');
      box('#62605c',u,v+20,128,2);
      grad(u,v+22,128,10,'#131b24a1','#1d262d00');
    }
  }
  ctx.save();ctx.globalCompositeOperation='multiply';
  ctx.globalAlpha=.42;box(tones[t],0,0,512,512);ctx.restore();
  for(let k=0;k<80;k++) grad(r()*511,r()*510,r()*6+1,34+r()*180,r()<.6?'#060d151a':'#fff6d819','#0a141a00');
}
const storefronts=[4,0,1,3,2,3,1,4,5,2,0,3,0,3,0,6,7,2,1,1,5,6,4,3];
const originalSigns=new Set([1,2,4,7,8,13,16,21]);
const retailBounds=[[3,83,312],[2,79,312],[315,411,625],[315,414,625],[630,709,939],[630,710,939],[943,1025,1252],[943,1025,1252]];
function retailTile(ctx,i,box,grad,label){
  const k=storefronts[i],srcX=k%2?630:3;
  const [top,split,bottom]=retailBounds[k];
  if(originalSigns.has(i))ctx.drawImage(stores,srcX,top,621,split-top,0,0,512,84);
  ctx.drawImage(stores,srcX,split,621,bottom-split,0,84,512,172);
  if(!originalSigns.has(i)){
    // Tinted security glass and paint weathering.
    grad(0,84,512,172,'#14253c47',i%2?'#29271e53':'#3e52623d');
    const [name,sub,bg,fg]=shops[i];
    // Replace the side advertisements to match each neighbouring business.
    if(k===1||k===3||k===2){
      const bank=k===1;
      const words=bank?['CASH','DEPOSIT']:k===2?['REPAIRS','AUDIO']:['SPECIAL','ORDER'];
      for(let side=0;side<2;side++){
        const x=side?413:14;
        box('#211d1a',x,110,85,129);box('#e2ded3',x+2,112,81,125);
        grad(x+4,114,77,121,bg,'#131622');
        label(words[side],x+42,126,12,fg,71);
        if(bank){
          box('#9ca3a8',x+12,140,60,88);
          box('#191b21',x+15,143,54,54);
          grad(x+20,152,44,29,'#5681a8','#263047');
          label('ATM',x+42,166,12,'#effbff',34);
          box('#0d1014',x+25,207,37,5);
        }else{
          label(k===2?'Hi-Fi':side?'R59':'R29',x+42,166,27,'#f9eee5',68);
          box(bg,x+8,196,69,24);
          label(k===2?'INSTALL':side?'FAMILY':'MEAL',x+42,208,13,fg,65);
        }
        grad(x,111,85,126,'#ffffff36','#050a1336',true);
      }
    }
    if(k===6){
      ctx.drawImage(stores,42,1032,103,217,24,89,460,163);
      box('#1d243344',24,89,460,163);
      for(let y=94;y<250;y+=6)box('#23232342',24,y,460,1);
      box('#152635',198,141,122,48);
      label(name,259,157,14,fg,116);
      label(sub,259,174,10,fg,108);
    }
    if(i===6||i===14||i===18||i===15||i===19){
      for(let x=7;x<510;x+=13){
        if(x>=187&&x<=320)continue;
        box('#080f17b8',x,84,2,169);box('#d4c8a67d',x+2,84,1,169);
      }
      for(let y=94;y<240;y+=45)box('#1e2329a2',0,y,512,2);
    }
  }
  grad(0,84,512,54,'#0d121ad9','#131e2800');
  grad(0,225,512,31,'#060c1200','#1d19169e');
  grad(0,84,38,172,'#111116a7','#14162000',true);
  grad(478,84,34,172,'#11111600','#0b1119c9',true);
  box('#2b2725bd',0,81,512,3);
}

const styles = [
  // Wall, shadow tone, glazing, facade type, window width, window height
  ['#bd6943','#7d4030','#618096','brick', .64,.62],
  ['#dbcca9','#ab9673','#42717f','fins', .72,.74],
  ['#324c5a','#29343a','#578fa7','glass', .95,.92],
  ['#e4dcc9','#b1aca1','#566771','strip', .97,.66],
  ['#699a90','#386362','#568391','grid', .80,.70],
  ['#e5c686','#957350','#59676e','deco', .64,.75],
  ['#c19b8b','#997b70','#514d58','fins', .80,.80],
  ['#a9aba6','#8f8e8b','#637682','strip', .98,.57],
  ['#b0bfc3','#647780','#53809c','glass', .97,.75],
  ['#e5dcce','#586568','#36808c','grid', .83,.74],
  ['#a96044','#653f36','#415268','brick', .76,.59],
  ['#9d9889','#5c5855','#38516a','fins', .77,.88],
  ['#655c55','#313136','#677d85','strip', .96,.61],
  ['#ddba8d','#9b775d','#5b6068','brick', .68,.63],
  ['#274456','#122935','#4d8a9b','glass', .95,.96],
  ['#e7d6b7','#b5a382','#718591','deco', .61,.74],
];
const shops = [
  ['JOZI','FASHION MARKET','#a12435','#fff2d0'],
  ['eKasi','SPAZA • GROCERIES','#27644a','#fff3d2'],
  ['PHARMACY','HEALTH & WELLNESS','#137b77','#fbffef'],
  ['SHISA NYAMA','BRAAI  &  TAKEAWAYS','#312621','#ffba39'],
  ['CITY CELL','PHONES • ACCESSORIES • REPAIRS','#163f76','#eff9fd'],
  ['PIES 2 GO','BAKED FRESH DAILY','#fac044','#951f1d'],
  ['UBUNTU','BANK • ATM','#045974','#f5faff'],
  ['SNEAKER DEN','SHOES  &  SPORTSWEAR','#262731','#fbfbf9'],
  ['MAKOTI','FABRICS  &  TEXTILES','#9b2c63','#ffecd7'],
  ['N°1 ELECTRONICS','TV • AUDIO • APPLIANCES','#255197','#fbf4f1'],
  ['GOLD CITY','CASH & CARRY','#f3bc16','#211c24'],
  ['NYAMA CUTS','PREMIUM BUTCHERY','#912415','#fff5da'],
  ['MZANSI','WHOLESALE TRADERS','#303037','#f8c051'],
  ['TAKE 5','CHICKEN & CHIPS','#d03824','#fff8d5'],
  ['CENTRAL','WHOLESALE SUPERMARKET','#3d6a37','#fffbe2'],
  ['SISONKE','FUNERAL SERVICES','#252b4c','#e8cb9a'],
  ['GENTS','BARBERS & BEAUTY','#52271e','#ffddac'],
  ['HI-FI DEPOT','SOUND • TV • INSTALLATIONS','#e7e7db','#285997'],
  ['CASH LOANS','SAME DAY APPROVAL','#bd3b32','#fff4d9'],
  ['RAND','SAVINGS BANK','#077984','#fff7e3'],
  ['VINTAGE','HAIR SALON & NAILS','#4c315b','#efc7ea'],
  ['JHB HARDWARE','BUILDING SUPPLIES','#f5a824','#1c2722'],
  ['DOWNTOWN','DEPARTMENT STORE','#1e272f','#fbf6ec'],
  ['BREE BITES','FAST FOOD & TAKEAWAY','#f3e4cb','#bc3025'],
];
const billboards = [
  ['Yebo!','5G IN JOZI','#d12034','#fffce7','5G'],
  ['Moja','More data. More life.','#ffc21b','#131c28','R49'],
  ['GOLD REEF','THE CITY OF GOLD','#033d58','#ffe69b','JHB'],
  ['DISKI','LOCAL IS LEKKER','#247551','#ffffff','10'],
  ['Bank smart.','Your money, on the move.','#0a6790','#fff8db','R'],
  ['JOZI FM','THE SOUND OF THE CITY','#2a2039','#ffba42','FM'],
  ['Joburg','a world class African city','#16191a','#ffca39','Jozi'],
  ['Mzansi','CONNECT EVERY DAY','#df4b26','#fff3ee','SA'],
];
const S=2048;
function sheet() {
  const el=document.createElement('canvas');
  el.width=el.height=S;
  return el.getContext('2d',{alpha:false,willReadFrequently:true});
}
function renderAtlas(ctx,rand,amount) {
  const grain=document.createElement('canvas');
  grain.width=grain.height=256;
  const stamp=grain.getContext('2d'), im=stamp.createImageData(256,256), a=im.data;
  let bits=rand()*0x7fffffff|1;
  for(let j=0;j<a.length;j+=4) {
    bits^=bits<<13;bits^=bits>>>17;bits^=bits<<5;
    a[j]=a[j+1]=a[j+2]=bits>>>24;a[j+3]=255;
  }
  stamp.putImageData(im,0,0);
  ctx.save();
  ctx.globalCompositeOperation='overlay';
  ctx.globalAlpha=amount/255;
  ctx.fillStyle=ctx.createPattern(grain,'repeat');
  ctx.fillRect(0,0,S,S);
  ctx.restore();
  let source=ctx.canvas;
  if(compact){
    const small=document.createElement('canvas');
    small.width=small.height=1280;
    const dest=small.getContext('2d');
    dest.drawImage(source,0,0,1280,1280);
    source.width=source.height=1;
    source=small;
  }
  const map=new THREE.CanvasTexture(source);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=compact?4:8;
  return new THREE.MeshLambertMaterial({map,vertexColors:true});
}
function paint(ctx) {
  function box(c,x,y,w,h){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
  function grad(x,y,w,h,c1,c2,horizontal=false) {
    const g=ctx.createLinearGradient(x,y,x+(horizontal?w:0),y+(horizontal?0:h));
    g.addColorStop(0,c1);g.addColorStop(1,c2);box(g,x,y,w,h);
  }
  function label(txt,x,y,h,col,limit,font='Arial',weight=900) {
    ctx.fillStyle=col; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.font=weight+' '+h+'px '+font+',sans-serif';ctx.fillText(txt,x,y,limit);
  }
  return {box,grad,label};
}
function facadeSheet(rand) {
  const ctx=sheet(),{box,grad}=paint(ctx);
  for(let t=0;t<16;t++) {
    const [wall,shade,glass,type,pw,ph]=styles[t];
    const curtain=type==='glass', strip=type==='strip', brick=type==='brick';
    ctx.save();ctx.translate(t%4*512,(t>>2)*512);
    ctx.beginPath();ctx.rect(0,0,512,512);ctx.clip();box(wall,0,0,512,512);
    if(offices&&t!==15) {
      officeTile(ctx,t,box,grad);
      ctx.restore();
      continue;
    }
    // Mortar, uneven masonry, board marks and rain streaks.
    if(brick) {
      for(let r=0;r<128;r++){
        for(let c=-1;c<46;c++){
          const x=c*11+r%2*5.5;
          box(rand()<.5?'#361b1860':'#f9c7a027',x,r*4,10.3,3.4);
          if(rand()<.2) box('#311c1a24',x,r*4,10,3);
        }
      }
    } else if(!curtain) {
      for(let j=0;j<512;j+=128) {
        box(shade,0,j,512,2);box('#ffffff44',0,j+2,512,1);
        for(let x=0;x<512;x+=64) {
          box('#10101025',x,j,1,128);box('#fff9df39',x+1,j,1,128);
          if(rand()<.4) box('#28201612',x,j,64,128);
        }
      }
    }
    if(!curtain) for(let j=0;j<545;j++) {
      const x=rand()*512,y=rand()*512;
      grad(x,y,rand()*6,5+rand()*95,rand()<.4?'#ffffff19':'#15120e1a','#23201600');
    }
    for(let iy=0;iy<4;iy++)for(let ix=0;ix<4;ix++) {
      const x=ix*128,y=iy*128;
      const w=Math.round(128*pw),h=Math.round(128*ph);
      const u=x+(128-w)/2,v=y+(128-h)/2-1;
      if(strip){
        box(shade,x,v-6,128,h+12);box('#18212a',x,v-3,128,h+6);
        box('#fff5db71',x,v-9,128,2);grad(x,v+h+5,128,14,'#08090b8a','#0d0d0d00');
      }
      if(type==='fins'||type==='grid'||type==='deco') {
        const pad=type==='deco'?7:4;
        box(shade,u-pad,y,w+pad*2,128);box('#00000038',u-pad,y,w+pad*2,128);
        grad(u-pad,y,7,128,'#0607096f','#10111200',true);
        box('#fff9e583',u+w+pad,y,3,128);
        if(type==='deco') {
          box('#efe3c6bd',x+3,y,4,128);box('#47342684',x+9,y,3,128);
          for(let k=0;k<4;k++) box('#e7d5a97f',u+6,v+h+5+k*4,w-12,2);
        }
      }
      box('#101a20',u-3,v-3,w+6,h+6);
      box('#a7b1af',u-1,v-1,w+2,h+2);
      grad(u,v,w,h,glass,'#17222a');
      // Reflections of the opposite building and its skyline.
      for(let s=0;s<4;s++) {
        const ww=w/4;
        const ry=h*Math.max(.06,Math.min(.92,.16+.31*Math.sin((ix*4+s)*.61)+.17*iy));
        box('#0f1c2a65',u+s*ww,v+ry,ww,h-ry);
        for(let k=ry+3;k<h-7;k+=11) box('#a9c1c829',u+s*ww+2,v+k,ww-5,5);
      }
      if(rand()<.32) box('#04091369',u,v,w,h);
      const panes=strip?4:brick||type==='deco'?3:2;
      for(let p=0;p<panes;p++) {
        const l=u+p*w/panes,b=w/panes;
        if(rand()<(curtain?.13:.34)) {
          const drop=(rand()<.35?.95:.1+rand()*.7)*h;
          box(rand()<.8?'#d3cbb29b':'#fff8d566',l,v,b,drop);
          for(let j=0;j<drop;j+=4) box('#312c294d',l,v+j,b,1);
        } else if(!curtain&&rand()<.11) {
          box('#162124',l,v,b,h);
          grad(l,v+h*.27,b,h*.52,glass,'#253f49');
          box('#b8c3c8',l,v+h*.79,b,2);
        }
        if(p) {
          box('#192226',l-2,v,3,h);box('#bfc6c277',l+1,v,1,h);
        }
      }
      if(!curtain) {
        box('#202628',u,v+h*.29,w,3);box('#a1a9a8',u,v+h*.29+2,w,1);
        grad(u,v,w,12,'#030606bd','#00000000');grad(u,v,7,h,'#020407b8','#00000000',true);
        if(!strip) {
          grad(u-5,v+h+5,w+11,18,'#130f0d8d','#231d1900');
          box('#e3dace',u-6,v+h+2,w+12,3);box('#6c6555',u-6,v+h+5,w+12,3);
          for(let s=0;s<22;s++) grad(u+rand()*w,v+h+8,1+rand()*5,rand()*29,'#2e2b2425','#1a181400');
        }
      } else box('#d1e6ea98',u,v,w,2);
      // Individual split-system compressors with a wire grille.
      if(!curtain&&rand()<.17) {
        const ax=u+w-30,ay=v+h-9;
        box('#1c202491',ax+3,ay+5,32,18);box('#d9d3c2',ax,ay,32,18);
        box('#ffffeb',ax,ay,32,2);box('#999890',ax,ay+16,32,2);
        ctx.fillStyle='#494f4b';ctx.beginPath();ctx.arc(ax+10,ay+9,7,0,7);ctx.fill();
        for(let k=0;k<7;k++) box('#c5c4b6cc',ax+3,ay+3+k*2,14,1);
        box('#8e948f',ax+20,ay+5,8,3);
      }
    }
    ctx.restore();
  }
  return renderAtlas(ctx,rand,18);
}
function shopSheet(rand) {
  const ctx=sheet(),{box,grad,label}=paint(ctx);
  const clothes=['#f34b30','#f0a92c','#377c63','#c6c0a7','#d8ddde','#8a375c','#282f40','#6298ae'];
  function disc(x,y,r,c) {
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  }
  shops.forEach(([name,sub,bg,fg],i)=>{
    ctx.save();ctx.translate(i%4*512,(i>>2)*256);
    ctx.beginPath();ctx.rect(0,0,512,256);ctx.clip();
    box('#524f47',0,0,512,256);
    // Painted metal sign ledge above retail entrance.
    box(bg,0,0,512,80);
    grad(0,0,512,77,'#ffffff27','#03132236');
    const bank=[6,18,19].includes(i),food=[3,5,11,13,23].includes(i),tech=[4,9,17].includes(i);
    const font=bank?'Verdana':food?'Georgia':tech?'Impact':i%3?'Arial':'Trebuchet MS';
    if(bank||i===2){
      disc(47,39,28,fg);disc(47,39,24,bg);
      if(bank)label('R',47,39,36,fg,31,'Arial');
      else {box(fg,42,23,10,32);box(fg,31,34,32,10)}
    }
    const offset=(bank||i===2)?32:0;
    label(name,257+offset,32,49,'#12131b55',466-2*offset,font);
    label(name,256+offset,30,49,fg,466-2*offset,font);
    label(sub,256+offset,64,13,fg,469-2*offset,'Arial',700);
    box('#dedacc',0,78,512,3);box('#202325',0,81,512,6);
    box('#00000077',0,0,512,4);box('#fff8e43d',0,4,512,2);
    for(let x=10;x<512;x+=82){disc(x,9,1.3,'#14181780');disc(x,72,1.3,'#14181780')}
    if(stores) {
      retailTile(ctx,i,box,grad,label);
      ctx.restore();
      return;
    }
    // Windows looking in on stacked merchandise and strip lights.
    grad(0,87,512,169,'#242921','#1e2429');box('#6b6459',0,238,512,12);
    for(let x=10;x<512;x+=67){
      box('#fae8a4',x,102+rand()*5,36,3);box('#ffefae21',x-2,102,39,8);
    }
    for(let k=0;k<5;k++){
      const x=k*102+4;
      if(k===2) {
        grad(x,89,96,161,'#0e1113','#352e27');
        box('#3a3430',x,116,96,31);box('#fff2bf',x+22,111,49,3);
        box('#f9da9d',x+31,127,32,2);box('#1a2023',x+17,146,61,92);
        box('#beb7a4',x+48,90,3,154);box('#ded9bb',x+46,179,1,25);box('#ded9bb',x+53,179,1,25);
        if(rand()<.75) {box('#f9f3e2',x+5,144,39,18);label('OPEN',x+25,154,11,'#95232a',35)}
      } else {
        if(food) {
          box('#37281e',x,118,100,113);
          box(bg,x+4,122,91,33);
          label(['CHIPS','MEALS','', 'DRINKS','SPECIALS'][k],x+49,130,11,fg,81);
          for(let n=0;n<3;n++) {
            box('#faf5d9',x+14,139+n*5,34+rand()*19,2);
            box('#faf5d9',x+70,139+n*5,16,2);
          }
          box('#b2a992',x,178,98,16);
          box('#8099a2',x,181,98,10);
          for(let n=0;n<6;n++)box('#c87829',x+3+n*16,184,14,6);
          box(bg,x,194,98,45);box(fg,x,199,98,4);
          if(k===0||k===4) {
            disc(x+51,182,38,bg);disc(x+51,182,34,fg);
            label('R'+(k===0?29:59),x+51,182,29,bg,55);
          }
        } else if(bank){
          grad(x,118,98,123,'#aab6bc','#566871');
          if(k===1||k===3){
            box(bg,x+10,121,79,115);label('ATM',x+50,134,16,fg,53);
            box('#2b333a',x+20,146,59,84);
            box('#7799af',x+30,156,37,26);box('#c8c3b5',x+26,189,44,12);
            box('#10191e',x+28,209,41,6);
          }else{
            box(bg,x,173,98,22);label(name,x+48,183,13,fg,87);
          }
        } else if(tech) {
          grad(x,118,98,122,'#373939','#dad8cd');
          for(let n=0;n<2;n++) {
            box('#131618',x+7,123+n*56,84,48);
            grad(x+10,126+n*56,78,42,clothes[(k+n)%8],'#212735');
            label(n?'HD':'4K',x+49,146+n*56,24,'#fff9e8',63);
          }
        } else if([0,7,8,20,22].includes(i)) {
          box('#5a483d',x,121,100,114);box('#cfcab7',x+2,123,96,3);
          for(let m=0;m<14;m++){
            let c=clothes[(rand()*8)|0];
            box(c,x+3+m*6.6,127+rand()*7,6,46+rand()*14);
          }
          const g=x+35;
          disc(g+15,147,9,'#beb5a5');box('#aba693',g+10,151,10,9);
          box('#131b25',g,192,13,40);box('#121b22',g+17,192,13,40);
          box(i%2?'#cbc4b1':bg,g-1,156,32,39);
          box('#d8d0ba',g-6,158,6,39);box('#e1d7ba',g+31,158,6,39);
          box('#d8cebb',x+5,226,90,7);
        } else {
          for(let r=0;r<4;r++){
            const top=122+r*26;
            for(let n=0;n<9;n++) {
              const p=x+n*10.2+3,hh=10+rand()*13;
              box(clothes[(rand()*8)|0],p,top+24-hh,8,hh);
              box('#fffddd88',p,top+28-hh,8,3);
            }
            box('#a19884',x,top+23,97,3);
          }
        }
        if(!bank&&!food&&rand()<.33){
          const u=x+12+rand()*28,v=126+rand()*26;
          box('#fff3cd',u,v,43,59);box('#be431f',u+2,v+3,39,12);
          label('SALE',u+22,v+9,10,'#fff',34);
          label('R'+((rand()*9)|0)+'9',u+21,v+32,20,'#1a1a21',37);
          box('#dd9627',u+2,v+47,39,6);
        }
      }
      grad(x,88,98,150,'#60798b9c','#1e303737');
      box('#a7bfcb26',x,107,21,125);
      box('#302f2a',x-4,86,7,163);box('#e0dcd0',x-2,86,2,160);
      box('#111216',x,116,99,4);
    }
    if(i===15||i===9||i===21) {
      for(let x=6;x<500;x+=102) {
        if(x===210) continue;
        for(let y=89;y<243;y+=4) {
          box(i===9?'#566262':'#898b82',x,y,98,3);
          box('#474d43',x,y+3,98,1);
        }
        grad(x,86,98,160,'#fafafa28','#05050452',true);
      }
    }
    grad(0,84,512,63,'#06080bb5','#10161d00');
    box('#a09984',0,247,512,9);box('#4f4e4b',0,250,512,2);
    if(rand()<.32) { // concertina security grilles
      for(let x=4;x<504;x+=13) {
        if(x>193&&x<307)continue;
        box('#1416179c',x,90,2,155);
        box('#afac9694',x+2,90,1,155);
      }
      for(let y=94;y<247;y+=27)box('#222929bb',0,y,512,2);
    }
    ctx.restore();
  });
  billboards.forEach(([name,sub,bg,fg,badge],i)=>{
    ctx.save();ctx.translate(i%4*512,(i>>2)*256+1536);
    ctx.beginPath();ctx.rect(0,0,512,256);ctx.clip();
    box(bg,0,0,512,256);grad(0,0,512,256,'#ffffff19','#07071526');
    for(let j=0;j<26;j++){
      let width=rand()*37+8,height=rand()*58+11;
      box('#05091636',j*21,255-height,width,height);
      for(let k=0;k<height-12;k+=9)
        box('#ffffff1c',j*21+2,261-height+k,width-6,3);
    }
    disc(438,117,135,'#ffffff19');disc(423,119,103,'#ffffff33');
    disc(414,124,85,fg);disc(414,124,79,bg);disc(414,124,72,fg);
    label(badge,414,125,67,bg,123);
    label(name,169,102,81,fg,290);
    label(sub,168,168,20,fg,274);
    box(fg,33,201,60,3); box(fg,98,201,9,3);
    box('#fff3c525',0,0,512,6);
    ctx.restore();
  });
  return renderAtlas(ctx,rand,11);
}

// Indexed surfaces. Coordinates are local to each frontage: positive X is
// screen right as you face the facade, positive Z projects out of the wall.
const paintCache=new Map();
function linear(c) {
  if(!paintCache.has(c))paintCache.set(c,new THREE.Color(c));
  return paintCache.get(c);
}
// Aperture half-width, half-height and centre in each 128 px office bay.
// The four source photos have different mullions and spandrel depths.
const openings=[[.37,.337,.498],[.393,.325,.488],[.456,.308,.435],[.468,.417,.507]];
class Batch {
  constructor(mat){this.mat=mat;this.pos=[];this.nor=[];this.rgb=[];this.uv=[];this.ids=[];this.panes=mat.userData.cityWall?[]:null;this.basis(0,0,0,1)}
  basis(x,z,nx,nz){this.x=x;this.z=z;this.nx=nx;this.nz=nz}
  // Counterclockwise corners: bottom left, bottom right, top right, top left.
  q(c0,c1,c2,c3,ax,ay,az,tint=0xffffff,u=0,v=0,sw=0,sh=0,ao=1,light=1) {
    const p=this.pos.length/3, c=linear(tint),{x,z,nx,nz}=this;
    const a=nz*ax+nx*az,b=-nx*ax+nz*az;
    let i=0;
    for(const k of [c0,c1,c2,c3]){
      const br=255*(i++<2?ao:light);
      this.pos.push(x+k[0]*nz+k[2]*nx,k[1],z-k[0]*nx+k[2]*nz);
      this.nor.push(a,ay,b);
      this.rgb.push(Math.min(255,br*c.r+.5),Math.min(255,br*c.g+.5),Math.min(255,br*c.b+.5));
    }
    this.ids.push(p,p+1,p+2,p,p+2,p+3);
    if(this.panes){
      const t=Math.floor(u/512)+4*Math.floor(v/512),style=styles[t];
      const [w,h,centre]=offices&&t!==15?openings[towerPhoto[t]]:[style[4]*.48,style[5]*.48,.5];
      const seed=Math.abs(Math.round(x*61+z*83+c0[0]*127+c0[1]*229+p*13))%255;
      for(let i=0;i<4;i++)this.panes.push(w*255,h*255,centre*255,seed);
    }
    if(this.mat.map){
      const l=(u+1.3)/S,r=(u+sw-1.3)/S,bt=1-(v+sh-1.3)/S,tp=1-(v+1.3)/S;
      this.uv.push(l,bt,r,bt,r,tp,l,tp);
    }
  }
  panel(x,y,z,w,h,...uv) {
    this.q([x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z],0,0,1,...uv);
  }
  cap(x,y,z,w,d,col,up=true){
    const l=[x,y,z],r=[x+w,y,z],rb=[x+w,y,z-d],lb=[x,y,z-d];
    if(up)this.q(l,r,rb,lb,0,1,0,col);
    else this.q(lb,rb,r,l,0,-1,0,col);
  }
  // Box placed against the plane of the wall. The front is at z.
  box(x,y,z,w,h,d,col,base=false,back=false){
    this.panel(x,y,z,w,h,col);
    const r=x+w,t=y+h,b=z-d;
    this.q([x,y,b],[x,y,z],[x,t,z],[x,t,b],-1,0,0,col);
    this.q([r,y,z],[r,y,b],[r,t,b],[r,t,z],1,0,0,col);
    if(base)this.cap(x,y,z,w,d,col,false);
    this.cap(x,t,z,w,d,col);
    if(back)this.q([r,y,b],[x,y,b],[x,t,b],[r,t,b],0,0,-1,col);
  }
  mesh(parent,cast=true){
    if(!this.pos.length)return;
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.pos,3));
    g.setAttribute('normal',new THREE.Int8BufferAttribute(this.nor.map(k=>Math.round(k*127)),3,true));
    g.setAttribute('color',new THREE.Uint8BufferAttribute(this.rgb,3,true));
    if(this.panes)g.setAttribute('paneData',new THREE.Uint8BufferAttribute(this.panes,4,true));
    if(this.uv.length)g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
    g.setIndex(this.ids);
    g.computeBoundingSphere();
    const m=new THREE.Mesh(g,this.mat);
    m.castShadow=cast; m.receiveShadow=true; m.matrixAutoUpdate=false;
    parent.add(m);
    return m;
  }
}
const lightWall=['#dfd6c5','#cfc5a9','#cdc9bb','#ddd1bc','#bab5a6','#ebdfc9'];
const metal=['#464b50','#5e625e','#45494c','#4c5658'];
const canopies=['#c3bca6','#dedcd0','#7b7f78','#898679','#aea998','#c6bca9'];
const pick=(a,r)=>a[Math.floor(r()*a.length)];
// Clear openings of each photographed shop's door. Three-dimensional
// glazing bars, overhead rails and handles line up with the recessed print.
const doors=[[.368,.536,.712],[.382,.634,.796],[.392,.556,.832],[.54,.76,.707],
             [.38,.604,.839],[.362,.496,.889],null,[.365,.599,.824]];
function shopHardware(b,pos,base,w,z,shopNo){
  const style=storefronts[shopNo],door=doors[style];
  if(!door){
    b.panel(pos+w*.06,.18,z+.061,w*.88,.082,0x2f363b);
    b.panel(pos+w*.06,.235,z+.066,w*.88,.018,0xbdc0b9);
    return;
  }
  const [a,c,t]=door,u=pos+w*a,v=pos+w*c,h=t*base,y=.125;
  const aluminum=style%2?0x8a8980:0x3a3937;
  // Chamfered effect from sun-facing bright trim flanking the darker return.
  b.box(u-.04,h,z+.155,v-u+.08,.094,.15,aluminum,true);
  b.panel(u-.04,h+.075,z+.158,v-u+.08,.016,0xd9d4be);
  for(const x of [u,v]){
    b.panel(x-.043,y,z+.108,.086,h-y,aluminum);
    b.panel(x-.039,y,z+.115,.018,h-y,0xb7b9b5);
    b.q([x+.043,y,z+.108],[x+.043,y,z],[x+.043,h,z],[x+.043,h,z+.108],1,0,0,0x24252a);
  }
  if(style===1 || style===2 || style===4){
    const x=(u+v)*.5;
    b.panel(x-.022,y,z+.068,.044,h-y,0x989895);
    for(const offset of [-.087,.087]){
      b.panel(x+offset-.017,.79,z+.184,.034,.54,0xdfd9c8);
      b.panel(x+offset+.016,.79,z+.18,.026,.54,0x414044);
    }
  }
  // Concrete step and a metallic anti-slip strip.
  b.cap(u-.11,.15,z+.33,v-u+.22,.33,0xaca697);
  b.panel(u-.11,.04,z+.33,v-u+.22,.11,0x655f57);
  b.panel(u-.11,.13,z+.335,v-u+.22,.016,0xc5bba9);
}
function detailSwitch(detail,coarse,sign) {
  coarse.visible=false;
  return metres=>{
    detail.visible=metres<140;
    coarse.visible=!detail.visible;
    sign.visible=metres<275;
  };
}

export function createArchitecture(seed=9,environment){
  seed=seed|0;
  const rng=random(seed);
  const wall=facadeSheet(rng),print=shopSheet(rng);
  const solid=new THREE.MeshLambertMaterial({vertexColors:true});
  shopLighting(wall,print,solid,environment);
  const district=createCBD(Batch,wall,print,solid,shopHardware);
  function rankShops(group,x,z,w,mtn) {
    const stores=new Batch(print),fascia=new Batch(solid);
    const count=Math.floor(w/8.35),unit=w/count;
    stores.basis(x,z,0,1);fascia.basis(x,z,0,1);
    for(let i=0;i<count;i++){
      const u=i*unit-w/2,number=(i*7+(mtn?4:11))%24;
      stores.panel(u+.12,.24,0,unit-.24,4.18,0xffffff,(number%4)*512,(number>>2)*256,512,256,.59,.82);
      shopHardware(fascia,u+.12,3.03,unit-.24,0,number);
      fascia.box(u-.11,.2,.28,.27,4.35,.8,0xafb3ab,false,true);
    }
    fascia.box(-w*.5,4.34,1.55,w,.25,2,0x9e9e8c,true,true);
    for(const o of [stores.mesh(group),fascia.mesh(group)])o.layers.enable(1);
  }
  const shopGrid=new Map()
  function chooseShop(x,z,first){
    const cellX=Math.floor(x/43),cellZ=Math.floor(z/43)
    const occupied=new Set()
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      for(const item of shopGrid.get((cellX+i)+','+(cellZ+j))||[]){
        if((x-item.x)**2+(z-item.z)**2<38**2)occupied.add(item.name)
      }
    }
    let name=first
    for(let step=0;step<shops.length&&occupied.has(name);step++)name=(name+7)%shops.length
    const key=cellX+','+cellZ
    if(!shopGrid.has(key))shopGrid.set(key,[])
    shopGrid.get(key).push({x,z,name})
    return name
  }
  const block=(x,z,w,d,i=0)=>{
    const rand=random((seed+27)*27047+Math.imul(i+21,1103515245));
    const out=new THREE.Group(); out.position.set(x,0,z);out.name='CBD • '+i;
    const data=district(out,x,z,w,d);
    if(data.custom){data.finish();return out;}
    const wear=random(91613+i*65753);
    let previous=-1;
    const skin=new Batch(wall),color=new Batch(solid),sign=new Batch(print),coarse=new Batch(solid);
    const align=(ax,az,nx,nz)=>{for(const b of [skin,color,sign,coarse])b.basis(ax,az,nx,nz)};
    const frontage=pick([0xffffff,0xf3eee5,0xf2eeeb,0xfff6eb,0xe7e4d6],rand);
    const windows=pick([0xe8ebed,0xfce8da,0xf0f1ec,0xf6e3cc],rand);
    function ad(x,y,z,bw,bh,id) {
      color.box(x-.18,y-.18,z-.02,bw+.36,bh+.36,.25,0x383d40,true,true);
      sign.panel(x,y,z,bw,bh,0xffffff,id%4*512,1536+(id>>2)*256,512,256);
    }
    function retail(span,base,pillars,side){
      const left=-span/2,n=Math.max(1,Math.round(span/(7.4+rand()*3))),bw=span/n,
        canopy=rand()<.78,projection=1.5+rand()*1.25,
        trim=pick(canopies,rand),height=base*.68;
      color.panel(left,0,-.48,span,base,pillars);
      for(let k=0;k<n;k++) {
        const pos=left+k*bw;
        // Stagger neighbouring and opposing shop names across intersections.
        const centre=x+z+sign.x+sign.z+(sign.nz-sign.nx)*(pos+bw*.5);
        const slot=Math.floor(centre/6.5)+[0,22,16,6][side];
        let shopNo=((slot*5+seed)%shops.length+shops.length)%shops.length;
        if(previous===shopNo)shopNo=(shopNo+1)%shops.length;
        shopNo=chooseShop(x+sign.x+sign.nz*(pos+bw*.5),z+sign.z-sign.nx*(pos+bw*.5),shopNo);
        previous=shopNo;
        const u=shopNo%4*512,v=(shopNo>>2)*256,bg=shops[shopNo][2];
        sign.panel(pos,.05,-.42,bw,height-.05,windows,u,v+84,512,172,.80,1);
        shopHardware(color,pos,height,bw,-.42,shopNo);
        color.box(pos,.015,-.11,bw,.13,.36,0x7f7667);
        color.box(pos,height-.052,.093,bw,.068,.53,0x3a3633,true);
        if(k)color.box(pos-.03,height,.119,.045,base-height,.15,0x3c3b39);
        // The sign fascia is separate from the roller shutters and windows.
        // Glazed units have a narrow reflecting frame, solid units have the
        // metal rail that receives a shutter.
        if(stores&&storefronts[shopNo]===6){
          color.box(pos+.27,.04,-.338,.084,height,.11,0x494847);
        }
        if(canopy&&k%2===0){
          const ax=pos+bw*.22;
          color.box(ax,height-.23,.86,bw*.54,.09,.24,0x373836,true);
          color.panel(ax+.06,height-.223,.865,bw*.54-.12,.043,stripLight);
          color.cap(ax+.06,height-.233,.84,bw*.54-.12,.17,stripLight,false);
        }
        sign.panel(pos,height,.07,bw,base-height,frontage,u,v,512,84);
        data.shop(sign,pos,height,bw,base-height,side);
        color.box(pos,k===0?0:.03,.04,.24,height,.53,pillars);
        if(k===n-1)color.box(pos+bw-.23,0,.04,.23,height,.53,pillars);
        if(!canopy&&rand()<.68) {
          // Individual sloped shop canopy and contrasting trim.
          const a=1.29+rand()*.44, t=height-.56;
          color.q([pos,t,a],[pos+bw,t,a],[pos+bw,height,.08],[pos,height,.08],0,.943,.331,bg);
          color.q([pos,height,.08],[pos+bw,height,.08],[pos+bw,t,a],[pos,t,a],0,-.943,-.331,0x695d51);
          color.panel(pos,t-.15,a,bw,.15,bg);
          color.panel(pos,t-.17,a,bw,.037,0xe5dcc8);
        }
        if(k===0&&rand()<.25) {
          // Shop blade sign on both sides of a projecting frame.
          const p=pos+.86,l=.12,r=2.3,y=base+.12;
          color.box(p-.08,y-.05,r+.05,.16,.88,r+.05,0x373939,true);
          sign.q([p+.09,y,r],[p+.09,y,l],[p+.09,y+.78,l],[p+.09,y+.78,r],1,0,0,0xffffff,u,v,512,81);
          sign.q([p-.09,y,l],[p-.09,y,r],[p-.09,y+.78,r],[p-.09,y+.78,l],-1,0,0,0xffffff,u,v,512,81);
        }
      }
      if(canopy) {
        color.box(left,height-.15,projection,span,.21,projection+.5,trim,true);
        if(!foldedEdge(color,left,span,height,projection,trim,compact))
          color.panel(left,height-.16,projection+.01,span,.055,0x393e3e);
        if(rand()<.26) for(let k=1;k<n;k++)color.box(left+k*bw,0,projection-.19,.16,height,.16,pillars,false,true);
      } else color.box(left,height-.01,.14,span,.055,.63,0x5f6058,true);
      color.box(left,base-.05,.22,span,.16,.71,trim,true);
    }
    function building(cx,cz,bw,bd,sides) {
      const t=(rand()*styles.length)|0,[face,,,type]=styles[t];
      const glazed=type==='glass', narrow=type==='fins'||type==='deco';
      const rise=rand();
      let storeys=glazed?10+Math.floor(rand()*14):
        rise<.19?1+Math.floor(rand()*3):rise<.74?4+Math.floor(rand()*5):9+Math.floor(rand()*7);
      const mapped=data.height(cx,cz);
      const base=mapped<8?4.03:4.45+rand()*.63;
      let floor=3.05+rand()*.54;
      if(mapped){
        storeys=Math.max(1,Math.round((mapped-base)/3.4));
        floor=Math.max(2.12,(mapped-base)/storeys);
      }
      const h=base+floor*storeys;
      const tint=pick([0xfffefa,0xf8f4ec,0xf2f1f1,0xe6e7e8,0xfff8eb,0xffffff],rand);
      const trim=glazed?pick(metal,rand):pick(lightWall,rand);
      const plaster=pick(lightWall,rand);
      const mainWidth=glazed?2.72:3.1+rand()*.48;
      const strip=type==='strip', balconies=(type==='brick'||type==='grid')&&rand()<.58;
      const roofAd=storeys<9&&rand()<.15;
      for(let side=0;side<4;side++){
        const nx=[0,1,0,-1][side],nz=[-1,0,1,0][side];
        const span=nx?bd:bw, l=-span*.5;
        align(cx+nx*bw*.5,cz+nz*bd*.5,nx,nz);
        const street=sides.includes(side);
        coarse.panel(l,0,street?-.49:0,span,base,0x504e49);
        if(street)retail(span,base,plaster,side);
        else color.panel(l,0,0,span,base,0x776f63);
        const blind= !street&&rand()<.38;
        if(blind) {
          coarse.panel(l,base,0,span,h-base,face,0,0,0,0,.52,.90);
          color.panel(l,base,0,span,h-base,face,0,0,0,0,.52,.90);
          color.panel(l,base,.017,span*.28,h-base,trim,0,0,0,0,.54,.92);
          if(rand()<.29&&storeys>4) {
            const aw=Math.min(span*.79,(h-base)*1.35);
            ad(-aw*.5,h-aw*.5-1.1,.38,aw,aw*.5,(rand()*8)|0);
          }
        } else {
          const bays=Math.max(3,Math.round(span/mainWidth));
          const unit=span/bays;
          for(let j=0;j<storeys;j+=4){
            const count=Math.min(4,storeys-j);
            for(let k=0;k<bays;k+=4){
              const n=Math.min(4,bays-k);
              const v=t%4*512+Math.max(0,((rand()*(5-n))|0)*128);
              const u=(t>>2)*512+(4-count)*128;
              skin.panel(l+k*unit,base+floor*j,0,unit*n,floor*count,tint,v,u,128*n,128*count,
                j===0?.64:.86+.13*j/storeys,.87+.13*(j+count)/storeys);
            }
          }
          if(street) {
            // Deep lintels, soil pipes and compact external heat exchangers
            // at street level supply parallax where it is most visible.
            if(!glazed) {
              if(wear()<.76){
                const dx=l+span-.17;
                color.box(dx,base,.23,.14,h-base,.16,0x655d52,true);
                for(let j=0;j<Math.min(6,storeys);j++){
                  color.box(dx-.025,base+.24+j*floor,.275,.19,.078,.28,0x3b3b34);
                }
              }
              if(!balconies&&storeys>1&&wear()<.76) {
                const k=Math.floor(wear()*Math.min(3,storeys-1)),dx=l+unit*(1+Math.floor(wear()*(bays-2)))-.46;
                const dy=base+.1+floor*(1+k);
                color.box(dx-.04,dy-.08,.37,1.00,.075,.42,0x534841,true);
                color.box(dx,dy,.41,.93,.53,.41,0xa8a697,true);
                color.panel(dx+.056,dy+.056,.418,.48,.416,0x424242);
                for(let j=0;j<5;j++)
                  color.panel(dx+.058,dy+.08+j*.078,.42,.47,.021,0xb7b4a8);
                color.panel(dx+.62,dy+.29,.417,.18,.074,0x435767);
                color.box(dx+.75,dy-.27,.043,.068,.23,.05,0x413f3a);
              }
              if(type==='brick') {
                // Cast-stone sills under the first two rows of steel
                // casements. The more distant upper floors use the atlas.
                for(let row=0;row<Math.min(storeys,2);row++){
                  const y=base+(row+.115)*floor;
                  for(let bay=0;bay<bays;bay++){
                    const sx=l+unit*(bay+.096);
                    color.panel(sx,y,.168,unit*.805,.094,0x9b8b78);
                    color.cap(sx,y,.168,unit*.805,.176,0x645a4f,false);
                    color.cap(sx,y+.094,.168,unit*.805,.176,0xb5a693);
                  }
                }
                for(let f=1;f<Math.min(storeys,6);f++){
                  color.box(l,f*floor+base-.16,.14,span,.09,.15,0x756555,true);
                }
              }
            }
            if(narrow||type==='grid')for(let k=0;k<=bays;k+=narrow?2:3) {
              const ww=narrow?.43:.25;
              color.box(l+Math.max(0,Math.min(span-ww,k*unit-ww*.5)),base,.35,ww,h-base,.36,trim);
            }
            if(strip||balconies||type==='grid'){
              const every=balconies||storeys>10?2:1;
              for(let f=1;f<storeys;f+=every) {
                const y=base+f*floor;
                if(balconies) {
                  color.box(l+unit*.5,y-.13,1.12,span-unit,.20,1.13,trim,true);
                  color.panel(l+unit*.5,y,1.15,span-unit,.47,0x777067);
                  color.panel(l+unit*.5,y+.46,1.15,span-unit,.045,0xa09686);
                  for(let k=1;k<bays;k+=2)color.panel(l+unit*k,y+.46,1.15,.061,.26,0x3e3a36);
                  color.panel(l+unit*.5,y+.68,1.15,span-unit,.085,0x302e2a);
                } else color.box(l,y-.13,.24,span,.28,.26,trim,true);
              }
            }
            if(glazed) for(let k=0;k<bays;k+=4)
              color.box(l+k*unit,base,.1,.11,h-base,.13,0xb0b8b7);
            // Long vertical spine on selected mid-century office buildings.
            if((glazed||narrow||strip)&&bays>6&&rand()<.52){
              const u=rand()<.5?1:bays-2;
              color.box(l+u*unit,base,.54,unit,h-base+.57,.57,trim,true);
              for(let j=0;j<3;j++)color.panel(l+(u+.11+.30*j)*unit,base+.18,.55,unit*.15,h-base+.1,glazed?0x282e30:0x77736c);
            }
            if(roofAd&&sides[0]===side) {
              const a=Math.min(span*.73,14.7),y=h+1.6;
              for(let k=-1;k<2;k++)color.box(k*a*.36-.07,h,-.38,.14,1.65,.22,0x46433b,false,true);
              ad(-a/2,y,-.28,a,a*.5,(rand()*8)|0);
            } else if(storeys>2&&rand()<.14){
              const a=Math.min(10.2,span*.47),ax=rand()<.5?l+.88:-l-.88-a;
              ad(ax,base+.95,1.35,a,a*.5,(rand()*8)|0);
            }
          }
        }
        color.box(l-.07,h-.10,.21,span+.14,.34,.44,trim,true);
      }
      align(cx,cz,0,1);
      color.cap(-bw/2,h,bd/2,bw,bd,0x85817a);
      coarse.cap(-bw/2,h,bd/2,bw,bd,0x85817a);
      if(rand()<.8) {
        // Lift motor room and ventilation enclosure on the skyline.
        const rw=bw*(.18+rand()*.34),rd=bd*(.19+rand()*.25),rh=1.8+rand()*2.9;
        color.box(-rw*.5,h,rd*.5,rw,rh,rd,trim,false,true);
        if(rand()<.55){
          color.panel(-rw*.45,h+.34,rd*.5+.01,rw*.62,rh*.6,0x464744);
          color.box(-rw*.53,h+rh,rd*.53,rw*1.06,.22,rd*1.06,0x736d65,false,true);
        }
        if(h>25&&rand()<.37)color.box(-.06,h+rh,.06,.12,3+rand()*9,.12,0x3c4040,false,true);
      }
    }
    // Street walls touch at the block corners. Gaps between plots and
    // occasional setbacks give glimpses into service lanes.
    const dn=Math.min(d*.38,15+rand()*14),ds=Math.min(d*.37,15+rand()*14);
    for(let end=0;end<2;end++) {
      const n=Math.max(2,Math.round(w/(24+rand()*9)));
      const dep=end?ds:dn;
      let cur=-w*.5;
      for(let j=0;j<n;j++){
        const span=j===n-1?w*.5-cur:(w*.5-cur)/(n-j)*(.82+rand()*.36);
        const sides=[end?2:0];
        if(j===0)sides.push(3);if(j===n-1)sides.push(1);
        const alley=j===n-1?0:rand()<.21?1.85+rand()*2.4:.16;
        const setback=(j&&j!==n-1&&rand()<.42)?rand()*2.4:0;
        building(cur+(span-alley)*.5,(end?1:-1)*(d*.5-dep*.5-setback*.5),span-alley,dep-setback,sides);
        cur+=span;
      }
    }
    const remaining=d-dn-ds;
    if(remaining>5)for(let k=0;k<2;k++) {
      const n=Math.max(1,Math.round(remaining/(24+rand()*11)));
      const span=remaining/n;
      for(let j=0;j<n;j++) {
        const depth=Math.min(w*.38,16+rand()*9);
        building((k?1:-1)*(w-depth)*.5,dn-d*.5+span*(j+.5),depth,span-.28,[k?1:3]);
      }
    }
    skin.mesh(out);
    out.userData.lod=detailSwitch(color.mesh(out),coarse.mesh(out),sign.mesh(out,false));
    data.finish();
    return out;
  };
  const landmark=(kind,x,z)=>{
    const out=new THREE.Group();out.name=kind;out.position.set(x,0,z);
    const skin=new Batch(wall), color=new Batch(solid), logo=new Batch(print);
    const pi=Math.PI;
    function ring(y,h,r,rt,tint,n=28) {
      for(let j=0;j<n;j++){
        const a=j/n*2*pi, b=(j+1)/n*2*pi, mid=(a+b)/2;
        const u=Math.sin(a),v=Math.cos(a),w=Math.sin(b),q=Math.cos(b);
        const slope=(r-rt)/h, length=Math.hypot(1,slope);
        color.q([u*r,y,v*r],[w*r,y,q*r],[w*rt,y+h,q*rt],[u*rt,y+h,v*rt],
          Math.sin(mid)/length,slope/length,Math.cos(mid)/length,tint);
      }
    }
    if(kind==='hillbrow') {
      const concrete=0xd9cbb4,glass=0x31434c,trim=0xb3aa9a;
      ring(0,151,9.0,6.65,concrete);
      for(let j=0;j<5;j++)ring(38+j*23,.57,8.53-j*.36,8.53-j*.36,trim);
      ring(151,1.6,7,8.3,glass);ring(152.6,16,8.3,8.3,trim);
      for(let f=0;f<7;f++)ring(153.6+f*2.25,.4,8.47,8.47,concrete);
      ring(168.6,3,8.3,7.9,glass);
      ring(171.6,1.65,8,12.8,trim);
      for(let i=0;i<5;i++) {
        const y=173.25+i*5.8,r=i===0?11.45:12.62;
        ring(y,3.65,r,r,glass);ring(y+3.65,.31,r,r+.85,trim);
        ring(y+3.96,1.84,r+.85,r+.85,concrete);
      }
      ring(202.25,2.4,13.42,6.1,trim);ring(204.65,7,6.12,6.12,concrete);
      ring(211.65,1.2,6.12,8.1,glass);ring(212.85,1.9,8.1,8.1,concrete);
      ring(214.75,1,8.1,1.85,trim);
      for(let k=0;k<8;k++) {
        ring(215.75+k*6.7,6.7,1.83-k*.19,1.64-k*.19,k%2?0xb92e26:0xeeeae3,12);
        if(k%2===1&&k<7)ring(215.75+k*6.7,.85,4.2-k*.28,4.2-k*.28,glass,14);
      }
    } else if(kind==='ponte'){
      const R=27,n=28, chord=2*R*Math.sin(pi/n),dist=R*Math.cos(pi/n);
      ring(0,8,R,R,0xb1a99c,n);
      for(let j=0;j<n;j++) {
        const a=j/n*pi*2,nx=Math.sin(a),nz=Math.cos(a);
        for(const b of [skin,logo])b.basis(nx*dist,nz*dist,nx,nz);
        for(let f=0;f<13;f++) {
          skin.panel(-chord/2,8+f*11.6,0,chord,11.6,0xece6da,1536,0,256,512);
        }
        logo.panel(-chord/2,158.8,0,chord,13.2,0xffffff,(j%7)*512/7,1536,512/7,256);
      }
      ring(172,.9,R,R,0xb6b7ae,n);ring(172.9,.8,R,20,0x898b84,n);
    } else if(kind==='carlton'){
      const cream=0xd8cab4;
      for(let s=0;s<4;s++){
        const nx=[0,1,0,-1][s],nz=[-1,0,1,0][s];
        for(const b of [skin,color])b.basis(nx*23,nz*23,nx,nz);
        for(let j=0;j<4;j++)for(let k=0;k<12;k++)
          skin.panel(-23+j*11.5,9+16*k,0,11.5,16,0xf0e7dc,1536,512,512,512);
        color.panel(-23,0,0,46,9,0x363d3e);
        for(let j=0;j<17;j++)color.box(-23+j*2.825,0,.81,.8,218,.83,cream);
        color.panel(-23,201,0,46,4,0x292d32);
        color.box(-23,205,.09,46,12,.42,cream);
        color.box(-23.3,217,.82,46.6,1,.84,cream,true);
      }
      color.basis(0,0,0,1);color.cap(-23,218,23,46,46,0x85817a);
      color.box(-16,218,12,32,5,24,0x979183,false,true);
    }
    // The tallest skyline elements sit much farther away than street blocks.
    // Preserve the existing fog near the road but use a longer view above
    // the roofs, where the icons would otherwise disappear into the sky.
    for(const mesh of [color.mesh(out,false),skin.mesh(out,false),logo.mesh(out,false)]){
      if(!mesh)continue;
      const baseMaterial=mesh.material;
      const material=mesh.material=baseMaterial.clone();
      // Material.clone omits compile and render hooks. Carry them over so
      // the Ponte sign and Carlton offices also respond after sunset.
      material.onBeforeRender=baseMaterial.onBeforeRender;
      material.onBeforeCompile=(shader,renderer)=>{
        baseMaterial.onBeforeCompile(shader,renderer);
        shader.uniforms.towerNight=night;
        shader.fragmentShader='uniform float towerNight;\n'+shader.fragmentShader.replace('#include <fog_fragment>',`
          #ifdef USE_FOG
            float distanceHaze=1.-exp(-mix(.00000165,.00000084,towerNight)*vFogDepth*vFogDepth);
            gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,distanceHaze);
          #endif
        `);
      };
      material.customProgramCacheKey=()=> 'joburg-skyline-'+baseMaterial.customProgramCacheKey();
    }
    return out;
  };
  return {block,landmark,rankShops};
}
