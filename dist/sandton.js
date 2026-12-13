// An abbreviated M1 and a playable interpretation of the Sandton skyline.
// Footprints, towers and plaza details are made for this street grid.
import * as T from './three.module.js'
import {northX,northZ,northBlocks,rng} from './roads.js'
import {shopLighting,stripLight} from './glazing.js'
import {vehicle} from './fleet.js'
import {rankKind} from './variants.js'

const pi=Math.PI,limestone=0xe6dfd4,champagne=0xcdb180,aluminium=0xb4c1c3,
  granite=0x45484d,basalt=0x323b46,slate=0x29333d,plinth=0x989694
const palette=[0xa2dff8,0xc0f2f1,0xe1f2fa,0xa6d3eb,0xdac2a3,0x88bad8]
const basic=new T.MeshBasicMaterial({vertexColors:true})

// Each module is one storey tall. Build a 16 by 16 glazed curtain wall
// with independent blinds, reflections, floor plates and vertical gaskets.
function glazing(){
  const surface=document.createElement('canvas')
  surface.width=surface.height=1024
  const c=surface.getContext('2d'),rnd=rng(10705)
  c.fillStyle='#202932';c.fillRect(0,0,1024,1024)
  for(let j=0;j<16;j++)for(let i=0;i<16;i++){
    const x=i*64,y=j*64,shade=Math.floor(rnd()*29)
    c.fillStyle='rgb('+(43+shade)+','+(70+shade)+','+(88+shade)+')'
    c.fillRect(x+1,y+1,62,61)
    c.fillStyle='#f9fbff52';c.fillRect(x+1,y+1,1,63)
    c.fillStyle='#14172288';c.fillRect(x+2,y+3,60,4)
    for(const q of [x+2,x+33]){
      if(rnd()>.52)continue
      const h=4+rnd()*42
      c.fillStyle=rnd()>.5?'#e5ded039':'#cfdfed25'
      c.fillRect(q,y+5,29,h)
      c.fillStyle='#0e172f26'
      for(let l=4;l<h;l+=2)c.fillRect(q,y+5+l,29,1)
    }
    c.fillStyle='#101b27';c.fillRect(x+31,y,2,64)
    c.fillStyle='#1b2f3c';c.fillRect(x,y+55,64,8)
    c.fillStyle='#a7b9c5';c.fillRect(x,y+61,64,1)
  }
  const map=new T.CanvasTexture(surface)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return new T.MeshLambertMaterial({map,vertexColors:true})
}

// Glass and metal go into separate indexed batches per city block. Curved
// towers are faceted so adjacent windows reflect different parts of town.
function exterior(Batch,wall,solid,g,seed){
  const stone=new Batch(),glass=new Batch(),neon=new Batch(),uv=[],panes=[]
  const rnd=rng(seed)
  function tower(x,z,w,d,floors,color,y=0,shape='chamfer',floor=3.67){
    const ring=[],top=y+floors*floor,a=w/2,b=d/2
    if(shape==='oval'){
      for(let i=0;i<24;i++)ring.push([x+a*Math.sin(i*pi/12),z+b*Math.cos(i*pi/12)])
    }else{
      const k=shape==='chamfer'?Math.min(5,w*.12,d*.12):.14
      for(const [u,v] of [[-a+k,b],[a-k,b],[a,b-k],[a,-b+k],[a-k,-b],[-a+k,-b],[-a,-b+k],[-a,b-k]])ring.push([x+u,z+v])
    }
    const seed=rnd()*255
    let column=Math.floor(rnd()*16)
    for(let j=0;j<ring.length;j++){
      const [l,m]=ring[j],[r,n]=ring[(j+1)%ring.length]
      const count=Math.max(1,Math.round(Math.hypot(r-l,n-m)/3.28))
      glass.quad([l,y,m],[r,y,n],[r,top,n],[l,top,m],color)
      const u=column/16,U=(column+count)/16
      uv.push(u,0,U,0,U,floors/16,u,floors/16)
      for(let k=0;k<4;k++)panes.push(119,94,137,seed)
      column+=count
      stone.quad([l,top,m],[r,top,n],[x,top,z],[x,top,z],granite)
      if(floors<3)continue
      stone.box(l,(top+y)/2,m,.22,top-y,.22,aluminium)
      const ringBand=(batch,height,depth,tint)=>{
        const A=x+(l-x)*1.006,B=z+(m-z)*1.006,C=x+(r-x)*1.006,D=z+(n-z)*1.006
        batch.quad([A,height,B],[C,height,D],[C,height+depth,D],[A,height+depth,B],tint)
      }
      ringBand(stone,top-.43,.49,granite)
      ringBand(neon,top-.24,.105,0xf0e1be)
      for(let k=4;k<floors;k+=6)ringBand(stone,y+k*floor-.32,.38,aluminium)
    }
    return top
  }
  function cap(){
    const pane=glass.add(g,true,wall)
    pane.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    pane.geometry.setAttribute('paneData',new T.Uint8BufferAttribute(panes,4,true))
    stone.add(g,true,solid)
    if(neon.v.length)neon.add(g,false,basic)
    g.traverse(m=>{m.layers.enable(1);if(m.castShadow)m.userData.shadowCaster=true})
  }
  return {stone,tower,neon,cap}
}

function district(b,api,wall,solid){
  const {Batch,sign,slot,life,cpu,city}=api
  const g=new T.Group(),people=new T.Group(),trees=new T.Group()
  const seed=b.i*471+b.j*97,rnd=rng(seed)
  const {tower,stone:q,neon,cap}=exterior(Batch,wall,solid,g,seed)
  const {x,z,w,d,col,row}=b,f=z+d/2-14
  const pos=(parent,obj,x,z,yaw=0,height=.15)=>{
    obj.position.set(x,height,z);obj.rotation.y=yaw;parent.add(obj)
    return obj
  }
  const hedge=(x,z,w,d)=>{
    q.box(x,.42,z,w,.56,d,plinth)
    q.box(x,.9,z,w-.16,.57,d-.16,0x49603e)
  }
  const label=(name,cx,cy,cz,width,height,fill='#242329',ink='#fff4cf')=>{
    q.box(cx,cy,cz,width+.24,height+.2,.23,granite)
    sign(g,name,cx,cy,cz+.13,width,height,0,fill,ink)
  }
  const doors=(cx,cz,width,height,spacing)=>{
    const n=Math.floor(width/spacing)
    for(let i=0;i<=n;i++){
      const u=cx+(i/n-.5)*width
      q.box(u,height*.5,cz,.25,height,.58,aluminium)
      if(i<n)q.box(u+width/(2*n),1.35,cz+.18,.078,.6,.15,champagne)
    }
    q.box(cx,height,cz+.74,width+.55,.34,2.81,basalt)
    neon.box(cx,height-.2,cz+1.58,width-.33,.065,.082,0xffe8c0)
  }
  q.tile(x,.135,z,w-26,d-26,0xb6b6b5)
  if(col===1 && row===2){
    // Sandton City's folded, gold-edged shopping arcade and glazed atrium.
    g.name='Sandton City'
    tower(x,z,115,108,4,0xc6d8db,0,'box',4.5)
    q.box(x,10,z-12,116,15,83,limestone)
    tower(x-23,z-21,39,37,19,palette[2],17)
    for(const a of [-1,1]){
      q.box(x+a*40.5,11,f-.82,32,9.4,3.65,0xc5b099)
      for(let i=-3;i<=3;i++)q.box(x+a*40.5+i*4.15,11,f+1.15,.29,9.4,.43,limestone)
    }
    for(let i=-4;i<4;i++){
      const l=x+i*6,r=l+6,t=i%2?f+2:f+4,u=i%2?f+4:f+2
      q.quad([l,6,t],[r,6,u],[r,16,u],[l,16,t],i%2?0xceb784:0xb29467)
      q.box(l,11,t,.125,10,.22,limestone)
      neon.box(l,11,t+.14,.06,9.99,.06,0xffedbd)
    }
    label('S A N D T O N   C I T Y',x,10.4,f+4.32,31,3.42)
    doors(x,f-1.8,45,5.1,2.34)
    for(let a of [-1,1])hedge(x+a*39,f+1.45,24,2.32)
    for(let i=-3;i<=3;i++){
      const ax=x+i*5
      q.quad([ax-2.5,18,f-3],[ax+2.5,18,f-3],[ax+2.5,24,f-16],[ax-2.5,24,f-16],0x89b7bf)
      q.box(ax-2.5,18,f-3,.21,.22,.32,limestone)
    }
  }else if(col===1 && row===1){
    // The sandstone piazza between the shopping centre and the hotels.
    g.name='Nelson Mandela Square'
    q.tile(x,.152,z+12,113,94,0xc8b59f)
    for(let i=-5;i<=5;i++){
      q.tile(x+i*9,.163,z+12,.12,94,0x9d8f83)
      q.tile(x,.162,z+12+i*9,107,.11,0xa39180)
    }
    tower(x,z-27,111,41,9,0xdac9bb,0,'box')
    q.box(x,10,z-7,112,3.5,3,0xd8b691)
    for(let s of [-1,1]){
      const ax=x+43*s
      tower(ax,z+17,23,76,5,0xdac7ad,0,'box')
      for(let i=0;i<7;i++){
        const az=z-3+i*8.6
        q.box(x+s*31.3,7.8,az,1.4,15.46,.84,limestone)
        q.box(x+s*31.3,8.8,az,.91,1.61,8.66,0xc5a883)
        q.box(x+s*30.5,5.6,az,2,.32,8.66,limestone)
        if(i%2===0){
          const ux=x+s*24
          q.box(ux,1.46,az,.105,2.63,.105,granite)
          q.box(ux,.83,az,1.66,.09,1.66,limestone)
          q.box(ux,2.68,az,4.27,.15,4.27,0xe7dfcb)
          pos(people,life.person(i+9*s),ux+1.36,az,1.1)
        }
      }
      q.box(ax,11.7,z+54.9,24.7,2.9,1.42,0xdac4a9)
      q.box(ax,17.94,z+54.9,25,.6,1.66,limestone)
      hedge(x+s*30,f-1.4,6.4,3.15)
    }
    // Raised fountain with water jets and an entrance colonnade.
    for(let k=0;k<3;k++)q.box(x,.25+k*.17,z+21,24-k*.6,.18,14-k*.6,limestone)
    q.tile(x,.69,z+21,21,11,0x4f919d)
    for(let i=-4;i<=4;i++)for(let s of [-1,1]){
      const h=1.7+Math.cos(i)*.57
      q.box(x+i*2,.69+h/2,z+21+s*3,.12,h,.12,0xb6e0ec)
    }
    for(let i of [-1,1])q.box(x+i*20,3.31,f,1.04,6.4,1.2,limestone)
    label('NELSON  MANDELA  SQUARE',x,6.42,f,42,2.12,'#534639','#ffeed9')
    label('Michelangelo',x,10.4,z-5.28,21,2.7)
  }else if(col===2 && row===1){
    g.name='Gautrain Taxi Rank'
    const cx=x-12
    tower(x,z-30,103,45,10,palette[0])
    q.tile(x,.157,z+26,111,65,0x555963)
    city.rankShops(g,x,f-49,102,false)
    for(let i=0;i<12;i++){
      const u=cx-25+i*4.93
      q.tile(u,.171,f-12,2.77,5.27,0x22282c)
      q.tile(u+2.32,.175,f-12,.13,8.42,0xede5bd)
      if(i!==4&&i!==9)pos(people,vehicle(rankKind(i),0xfafaf7,false,i),u,f-12,pi-.16,.176)
      if(i%2===0){
        q.box(u,2.85,f-15,.31,5.7,.33,aluminium)
        q.box(u,5.19,f-11,.26,.21,14.3,slate)
      }
      pos(people,life.person(i+13),u,f-3-rnd()*2,pi*rnd(),.18)
    }
    q.box(cx,5.49,f-11,63,.37,16,basalt)
    q.box(cx,5.5,f-3,63,.49,.24,0xe7b33d)
    neon.box(cx,5.11,f-5.4,60,.078,.16,0xfff5c7)
    label('GAUTRAIN    /    SANDTON',cx,6.31,f-3,28,2.65,'#103964','#ffce44')
    label('TAXI  RANK',cx-19,4.18,f-3,8.25,1.4,'#edbd39','#16223c')
    tower(x+40,z+33,26,43,2,palette[1],0,'chamfer',5.7)
    for(let i=0;i<8;i++)q.box(x+31+i*2.71,5.72,f-6,.21,11.23,1.2,champagne)
    q.box(x+19,6.52,f,2.88,13,1.4,0x1b3a54)
    label('G',x+19,11.4,f+.8,2.66,2.6,'#143557','#ffcd32')
  }else if(col===1&&row===0){
    g.name='The Leonardo'
    const top=tower(x+11,z-4,38,38,52,palette[2],0,'chamfer',4.1)
    tower(x-7,z+7,24,29,44,palette[1])
    tower(x,z+18,99,60,5,palette[4])
    for(let s of [-1,1]){
      q.box(x+11+s*16,top*.5,z+11,4.12,top,4.12,limestone)
      q.box(x+11+s*13.4,top*.5,z+15,1.53,top,1.08,0xcab697)
      neon.box(x+11+s*12.5,top*.5,z+15,.21,top,.21,0xffdda8)
    }
    q.box(x+11,top+3,z-4,31,6,32,granite)
    q.box(x+11,top+6.42,z-4,13,.94,13,champagne)
    doors(x,z+48,44,5.39,2.3)
    label('THE  LEONARDO',x,7.47,z+48.4,21,2.32)
    for(let s of [-1,1])hedge(x+s*29,f-6.65,13,4.26)
  }else{
    const tall=row<3,floors=tall?12+Math.floor(rnd()*19):5+Math.floor(9*rnd())
    const tint=palette[Math.floor(rnd()*palette.length)],oval=(col+row)%3===2
    const ax=x+(rnd()-.5)*32,az=z-19
    tower(x,z+4,106,d-51,2,tint,0,'box',4.49)
    tower(ax,az,50+rnd()*22,41+rnd()*16,floors,tint,8.93,oval?'oval':'chamfer')
    tower(x+22,z+26,42,30,Math.ceil(floors*.55),palette[(col+row)%6],8.93,'box')
    q.box(x,9,z+4,108,.56,d-49,limestone)
    const face=z+4+(d-51)*.5
    doors(x,face+.1,41,4.4,3.2)
    for(let i=-7;i<=7;i++){
      const u=x+i*7.1
      q.box(u,4.42,face+.81,.74,8.83,1.16,i%2?plinth:limestone)
      if(i%3===0)q.box(u,8.88,face+1.1,.21,.28,4.3,aluminium)
    }
    for(const s of [-1,1]){
      hedge(x+s*38,face+4,24,2.24)
      for(let i=0;i<7;i++)q.box(x+s*53.4,4.56,z+i*12-36,1.77,9,.77,plinth)
    }
    if(col===0&&row===1)label('SANDTON  CONVENTION  CENTRE',x,7.06,face+1.62,42,2.51)
    if(col===2&&row===3)label('SANDTON   /   RIVONIA ROAD',x,6.91,face+1.62,35,2.2,'#20463e')
  }
  if(g.name){
    // A projecting entrance sign remains readable from both directions,
    // even when the upper façade has moved out of the chase camera.
    const u=col===2?x+20:x-28,v=f+2.52
    q.box(u,2.65,f+.48,.21,5.3,.21,granite)
    q.box(u,5.19,v,.16,1.28,5.34,granite)
    const station=col===2
    for(const side of [-1,1]){
      sign(g,g.name.toUpperCase(),u+.088*side,5.19,v,5.25,1.18,side*pi/2,
        station?'#163c66':'#272729',station?'#ffc745':'#ffe3ab')
    }
    for(let i=0;i<4;i++){
      const a=x-21+14*i
      q.box(a,.59,f+1,.19,.91,.19,slate)
      neon.box(a,.93,f+1,.206,.075,.206,0xffddab)
    }
  }
  for(const side of [-1,1]){
    for(let i=-2;i<=2;i++){
      const u=x+w*side*.5-side*10.63,v=z+d*i*.146
      if(i%2===0)pos(trees,life.tree((rnd()*9)|0),u,v,rnd()*pi)
      else pos(people,life.person((rnd()*22)|0),u+side*1.14,v,rnd()*pi)
      if(Math.abs(i)===2)pos(trees,life.tree((rnd()*9)|0),x+i*21,z+side*(d*.5-10.76),rnd()*pi)
    }
    for(let i=0;i<3;i++){
      const u=x+side*(i*13.7+6.4),v=z+side*(d*.5-11.4)
      pos(people,life.person((rnd()*22)|0),u,v,rnd()*pi)
    }
  }
  cap()
  slot(g,b,cpu?365:842)
  slot(trees,b,cpu?150:275)
  slot(people,b,cpu?130:231)
}

// Patchy dry grass on the cuttings, projected in road metres so textures
// continue across slope changes instead of stretching along the motorway.
function grass(){
  const c=document.createElement('canvas')
  c.width=c.height=256
  const ctx=c.getContext('2d'),r=rng(495)
  ctx.fillStyle='#e6e4e1';ctx.fillRect(0,0,256,256)
  for(let i=0;i<15000;i++){
    ctx.fillStyle=i%3?'#ffeda53b':'#191e1245'
    ctx.fillRect(r()*256,r()*256,i<500?6+r()*12:1,1+r()*5)
  }
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  return new T.MeshLambertMaterial({map,vertexColors:true})
}

function motorway(api,wall,solid){
  const {Batch,sign,life,slot,cpu}=api
  const rnd=rng(60347),green=grass()
  const from=-294,to=-1608,n=9,length=(from-to)/n
  for(let j=0;j<n;j++){
    const z=from-length*(j+.5),g=new T.Group(),flora=new T.Group()
    const {tower,stone:q,neon,cap}=exterior(Batch,wall,solid,g,300+j),bank=new Batch()
    for(const s of [-1,1]){
      const x=620+s*8.56,edge=x+s*.54
      // Spun galvanised steel with a double rail and amber reflectors.
      q.box(x,.107,z,.66,.22,length,0xaeada6)
      for(const y of [.58,.81])q.box(x,y,z,.18,.144,length,0x939ca0)
      for(let i=-14;i<=14;i++){
        const t=z+i*length/29
        q.box(x+s*.14,.46,t,.157,.924,.16,granite)
        if(i%2===0)neon.box(x-s*.12,.806,t,.126,.108,.19,s<0?0xffc567:0xfca890)
      }
      // Sloping banks along the motorway cut. Strips of grass and exposed
      // drainage concrete meet retaining walls behind the crash barriers.
      const span=length*.5,l=z-span,r=z+span
      for(let k=0;k<7;k++){
        const a=edge+s*k*2.8,b=a+s*2.8,h=k*.47
        const L=s>0?r:l,R=s>0?l:r
        bank.quad([a,h,L],[b,h+.47,L],[b,h+.47,R],[a,h,R],
          k===0?0x777372:[0x74754d,0x7b7b51,0x828255,0x727951][Math.floor(rnd()*4)])
      }
      bank.tile(x+s*96,3.29,z,152,length,0x72734a)
      const cut=(j+s+2)%3===0
      if(cut){
        const u=x+s*5
        q.box(u,2.56,z,1.26,5.14,length,plinth)
        q.box(u,5.12,z,1.5,.27,length,limestone)
        for(let i=-8;i<=8;i++){
          const t=z+i*length/17
          q.box(u-s*.71,2.52,t,.37,5.01,.34,0x888884)
          for(let h=1;h<=4;h++)q.box(u-s*.66,h,t,.074,.056,8.57,0x686963)
        }
      }
      for(let i=-1;i<=1;i++){
        const t=z+i*length/3,u=x+s*1.74
        q.box(u,5.35,t,.154,10.7,.155,0x585f62)
        q.box(u,1.4,t,.255,2.75,.255,granite)
        q.box(u-s*2.36,10.56,t,4.89,.137,.125,granite)
        q.box(u-s*4.33,10.42,t,1.32,.29,.6,basalt)
        q.box(u-s*4.33,10.25,t,1.09,.067,.54,stripLight)
      }
      for(let i=0;i<9;i++){
        const delta=(cut?12:4)+rnd()*12,tree=life.tree(Math.floor(9*rnd()))
        tree.position.set(edge+s*delta,Math.min(3.29,delta*.168),z+length*((i+rnd())/9-.5))
        tree.scale.multiplyScalar(1.09+rnd()*.75)
        tree.rotation.y=rnd()*pi
        flora.add(tree)
      }
      // Alternating apartment blocks and commercial campuses sit back
      // from the flyovers, keeping a long view toward Sandton.
      for(let i=-1;i<=1;i++){
        const h=j<2?11+Math.floor(rnd()*10):4+Math.floor(rnd()*11)
        const u=620+s*(52+rnd()*54),t=z+i*47
        tower(u,t,26+rnd()*21,25+rnd()*13,h,palette[Math.floor(rnd()*6)],0,i===0?'oval':'box')
        if(i!==0)q.box(u-s*6,h*1.84,t+13.7,8,h*3.72,8,plinth)
      }
    }
    // Road bridges and the concrete ribs underneath their decks.
    if(j===1||j===4||j===7){
      q.box(620,7.63,z,132,.97,14.1,0xa4a399)
      for(let i=-3;i<=3;i++)q.box(620,6.92,z+i*2,132,.68,.59,0x656469)
      for(const s of [-1,1]){
        q.box(620+11.44*s,3.49,z,2.16,6.98,10.4,plinth)
        q.box(620+11.44*s,6.17,z,3.8,.8,13.8,limestone)
        q.box(620,8.67,z+6.9*s,132,.91,.51,0xada99e)
        q.box(620,9.56,z+6.9*s,132,.122,.079,granite)
        for(let i=-16;i<=16;i++)q.box(620+3.87*i,9.29,z+6.9*s,.15,.89,.087,granite)
        q.box(620,6.531,z+s*4,7.54,.081,.37,stripLight)
      }
      sign(g,['','PARKTOWN','','','ROSEBANK','','','ILLOVO'][j],620,8.18,z+7.11,8.5,1.31,0,'#285846')
      sign(g,'JOHANNESBURG   /   M1',620,8.18,z-7.11,10.72,1.31,pi,'#285846')
    }else if(j===0||j===5||j===8){
      const t=z+19
      for(const s of [-1,1]){
        q.box(620+s*9,4.44,t,.31,8.8,.35,granite)
        q.box(620,7.29+s*.92,t,18,.24,.22,aluminium)
      }
      q.box(620,7.87,t,15,3.32,.27,slate)
      sign(g,j===8?'↑   Rivonia Rd    /    Sandton':'M1     ↑    Sandton',620,7.87,t+.16,14.85,3.2,0,'#0b4685','white',
        j===8?'Sandton City   ←        Gautrain   →':j===5?'Illovo      /      Sandton':'Parktown      /      Rosebank')
      sign(g,'M1    ↑    Johannesburg',620,7.87,t-.16,14.85,3.2,pi,'#0b4685','white',j===0?'Braamfontein    /    Rissik St':'Parktown      /      City Centre')
    }
    const turf=bank.add(g,false,green),attr=turf.geometry.attributes
    for(let k=0;k<attr.position.count;k++)attr.uv.setXY(k,attr.position.getX(k)/9,attr.position.getZ(k)/9)
    cap()
    slot(g,{x:620,z},cpu?332:560)
    slot(flora,{x:620,z},cpu?176:299)
  }
  const arrows=new T.Group(),q=new Batch()
  // Mark the Rissik turn from both directions and the final stoplight
  // before the freeway, leaving all four signal heads unobstructed.
  for(const s of [-1,1]){
    const x=620+s*31
    q.box(x,3.14,-291.47,.19,6.28,.21,granite)
    q.box(x,5.85,-287.74,.16,.17,7.66,granite)
    q.box(x,6.18,-286.2,.15,1.59,6.72,slate)
    sign(arrows,(s===1?'Sandton   ↱':'↰   Sandton'),x+s*.088,6.18,-286.2,6.63,1.53,pi/2*s,'#144a85')
  }
  q.box(610.8,3.32,-250,.255,6.64,.21,granite)
  q.box(614,6.34,-250,6.55,.156,.19,granite)
  q.box(615.7,6.35,-250,7.78,1.8,.19,slate)
  sign(arrows,'M1    ↑    Sandton',615.7,6.35,-249.89,7.72,1.74,0,'#11458f')
  q.add(arrows,true)
  slot(arrows,{x:620,z:-282},cpu?175:325)
}

function outskirts(api,wall,solid){
  const {Batch,sign,slot,cpu,life}=api,r=rng(688)
  const bounds=new Batch(),edge=new T.Group()
  // Short concrete end barriers sit beyond the loop streets, never in
  // the through road. Their pattern matches the limits of the CBD grid.
  for(const s of [-1,1]){
    const z=s<0?northZ[0]-8:northZ.at(-1)+8
    const x=s<0?northX[0]-8:northX.at(-1)+8
    for(let j=-7;j<=7;j++){
      const paint=j%2===0?0xff5f22:0xe7e4d8
      for(const u of northX)if(s<0||u!==620)bounds.box(u+j,.57,z,1,1.14,.53,paint)
      for(const v of northZ)bounds.box(x,.57,v+j,.51,1.14,1,paint)
    }
    for(let i=-2;i<=2;i++){
      for(const side of [false,true]){
        if(!side&&i===0&&s>0)continue
        const u=side?x+75*s:620+i*147,v=side?-1910+i*139:z+77*s
        const group=new T.Group(),trees=new T.Group()
        const {tower,stone:q,cap}=exterior(Batch,wall,solid,group,(u+v)*113)
        q.tile(u,.035,v,side?124:151,side?148:126,0x89856f)
        q.tile(u,.083,v,side?124:144,side?145:124,0x676744)
        for(let k=-1;k<=1;k++){
          const a=u+(side?0:k*43),b=v+(side?k*43:0)
          tower(a,b,32+r()*7,29+r()*9,4+Math.floor(r()*12),palette[Math.floor(r()*6)])
          if(k===1)tower(a+(side?s*69:0),b+(side?0:s*69),42,42,13+Math.floor(r()*17),palette[2],0,'oval')
        }
        for(let k=-5;k<=5;k++){
          const tree=life.tree(Math.floor(r()*9))
          tree.position.set(side?x+s*(13+r()*11):u+12*k,.08,side?v+12*k:z+s*(13+r()*11))
          tree.rotation.y=r()*pi
          trees.add(tree)
        }
        cap()
        slot(group,{x:u,z:v},cpu?316:538)
        slot(trees,{x:u,z:v},cpu?196:288)
      }
    }
  }
  bounds.add(edge)
  slot(edge,{x:620,z:-1910},cpu?595:860)
  const gantry=new T.Group(),q=new Batch()
  for(const [z,left,right] of [[-1716,'Sandton City','Katherine St'],[-1856,'Mandela Square','Gautrain'],[-1999,'The Leonardo','Maude St']]){
    q.box(610.4,3.72,z,.236,7.48,.27,granite)
    q.box(617.38,7.31,z,14.16,.19,.25,granite)
    q.box(617.45,6.81,z,13,.168,.13,granite)
    q.box(617.45,6.82,z,12.66,1.86,.32,slate)
    sign(gantry,'←  '+left+'       '+right+'  →',617.45,6.82,z+.172,12.59,1.8,0,'#125747')
  }
  q.add(gantry,true)
  slot(gantry,{x:620,z:-1856},cpu?296:410)
}

export function sandton(api) {
  const {scene,base,environment}=api
  const ground=base.clone()
  ground.position.z-=1560
  scene.add(ground)
  const wall=glazing(),solid=new T.MeshLambertMaterial({vertexColors:true})
  shopLighting(wall,new T.MeshLambertMaterial(),solid,environment)
  for(const b of northBlocks)district(b,api,wall,solid)
  motorway(api,wall,solid)
  outskirts(api,wall,solid)
}
