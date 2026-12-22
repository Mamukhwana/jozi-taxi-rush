import * as T from './three.module.js';

const TAU = Math.PI * 2;
const random = seed => () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
const vec = (...v) => new T.Vector3(...v);
const colours = new Map();
function rgb(c) {
  if (!colours.has(c)) colours.set(c,new T.Color(c));
  return colours.get(c);
}

// Preload into shared canvases so both the software and WebGL renderer
// sample the same fine-grained alpha and bark detail.
let leafArt,barkArt,bloomArt,loadLife;
export function preloadLife(){
  if(loadLife)return loadLife;
  async function load(name){
    if(typeof Image==='undefined')return null;
    return new Promise(resolve=>{
      const img=new Image();
      img.onerror=()=>resolve(null);
      img.onload=()=>{
        let c=document.createElement('canvas');c.width=img.width;c.height=img.height;
        c.getContext('2d').drawImage(img,0,0);
        resolve(c);
      };
      img.src=new URL(name,import.meta.url).href;
    })
  }
  loadLife=Promise.all([load('plant-celtis.webp'),load('plant-bark.webp'),load('plant-jacaranda.webp')])
    .then(([leaves,bark,flowers])=>{leafArt=leaves;barkArt=bark;bloomArt=flowers;});
  return loadLife;
}
function barkMaterial(){
  if(!barkArt)return null;
  const t=new T.CanvasTexture(barkArt);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.anisotropy=4;t.colorSpace=T.SRGBColorSpace;
  return new T.MeshLambertMaterial({map:t,vertexColors:true,side:T.DoubleSide});
}
// Continuous UVs for each trunk and branch. Split triangles crossing the
// cylindrical seam while retaining the smooth normals.
function unwrapBark(mesh){
  const src=mesh.geometry,phases=src.userData.uvPhase;
  if(!phases)return;
  const geo=src.toNonIndexed(),coords=[];
  for(let i=0;i<src.index.count;i+=3){
    let ids=[src.index.getX(i),src.index.getX(i+1),src.index.getX(i+2)];
    let us=ids.map(id=>phases[2*id]);
    const seam=Math.max(...us)-Math.min(...us)>.5;
    for(let j=0;j<3;j++)coords.push(us[j]+(seam&&us[j]<.5?1:0),phases[2*ids[j]+1]);
  }
  geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
  mesh.geometry=geo;src.dispose();
}
function shadeMap(type,seed){
  const r=random(seed),c=document.createElement('canvas');c.width=512;c.height=160;
  const ctx=c.getContext('2d');
  function stroke(x,y,u,v,size){
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.lineWidth=size;ctx.stroke();
  }
  ctx.lineCap='round';ctx.strokeStyle='#11151d';ctx.fillStyle='#11151d';
  if(type==='tree'){
    stroke(19,80,215,79,7.7);stroke(123,80,264,97,4);stroke(123,80,295,74,4.5);
    for(let i=0;i<25;i++){
      let x=202+r()*170,y=40+r()*79;
      stroke(157,80,x,y,1.5);
      for(let j=0;j<78;j++){
        let a=r()*TAU,rad=Math.sqrt(r());
        ctx.beginPath();ctx.ellipse(x+Math.cos(a)*rad*96,y+Math.sin(a)*rad*31,3+r()*4,.8+r()*1.9,a,0,TAU);
        ctx.fill();
      }
    }
  }else{
    stroke(26,65,221,70,14);stroke(25,94,221,90,14);
    stroke(208,80,351,80,39);
    stroke(355,64,223,45,12);stroke(351,95,221,118,12);
    stroke(350,80,387,80,17);stroke(391,80,442,80,20);
  }
  const clean=document.createElement('canvas');clean.width=c.width;clean.height=c.height;
  const cc=clean.getContext('2d');
  cc.filter='blur(1.45px)';cc.drawImage(c,0,0);
  let tex=new T.CanvasTexture(clean);
  return new T.MeshBasicMaterial({map:tex,transparent:true,opacity:type==='tree'?.27:.38,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
}
function putShade(obj,source){
  const tree=source.userData.isCanopy;
  const shade=source.clone();
  obj.add(shade);
  let prev=Infinity;
  obj.updateMatrixWorld=function(force){
    const yaw=this.rotation.y;
    if(yaw!==prev){
      prev=yaw;
      const rot=-yaw+Math.atan2(28,162);
      shade.rotation.y=rot;
      const d=tree?6.05:1.72;
      shade.position.set(d*Math.cos(rot),.012,-d*Math.sin(rot));
    }
    T.Group.prototype.updateMatrixWorld.call(this,force);
  };
}

// Bake solid shapes into a single indexed mesh, with per-vertex occlusion.
export function model(recordUV=false) {
  const pos=[], colour=[], index=[],uvPhase=[];
  function vertex(x,y,z,c,light=1) {
    const col=rgb(c);
    colour.push(col.r*light,col.g*light,col.b*light);
    pos.push(x,y,z);
    return pos.length/3-1;
  }
  function quad(a,b,c,d,tint,l=1) {
    let n=vertex(...a,tint,l);
    vertex(...b,tint,l); vertex(...c,tint,l); vertex(...d,tint,l);
    index.push(n,n+1,n+2,n,n+2,n+3);
  }
  function box(x,y,z,w,h,d,c) {
    const a=x-w/2,b=x+w/2,k=y-h/2,t=y+h/2,f=z+d/2,r=z-d/2;
    quad([a,k,f],[b,k,f],[b,t,f],[a,t,f],c);
    quad([b,k,r],[a,k,r],[a,t,r],[b,t,r],c,.9);
    quad([b,k,f],[b,k,r],[b,t,r],[b,t,f],c,.92);
    quad([a,k,r],[a,k,f],[a,t,f],[a,t,r],c,.93);
    quad([a,t,f],[b,t,f],[b,t,r],[a,t,r],c,1.04);
    quad([b,k,f],[a,k,f],[a,k,r],[b,k,r],c,.67);
  }
  function join(n,count){
    for(let i=0;i<count;i++){
      const a=n+i,b=n+(i+1)%count;
      index.push(a,a+count,b+count,a,b+count,b);
    }
  }
  // [height, x radius, z radius, x offset, z offset, brightness]
  function loft(rows,c,N=9) {
    let n=pos.length/3;
    for(const [y,w,d=w,x=0,z=0,l=1] of rows) {
      for(let i=0;i<N;i++){
        const t=TAU*i/N;
        vertex(x+Math.cos(t)*w,y,z+Math.sin(t)*d,c,l);
        if(recordUV)uvPhase.push(i/N,y*1.42);
      }
      if(n !== pos.length/3-N) join(pos.length/3-2*N,N);
    }
  }
  function ell(x,y,z,a,h,d,c,N=8) {
    loft([[y-h,.001,.001,x,z,.6],[y-.6*h,.80*a,.80*d,x,z,.82],[y+.1*h,a,d,x,z],[y+.73*h,.68*a,.68*d,x,z],[y+h,.001,.001,x,z]],c,N);
  }
  function tube(from,to,r,s,c,N=7,top=1) {
    const a=vec(...from), b=vec(...to), dir=b.clone().sub(a).normalize();
    const u=dir.clone().cross(Math.abs(dir.z)>.93?vec(0,1,0):vec(0,0,1)).normalize();
    const v=u.clone().cross(dir), n=pos.length/3;
    for(const [o,w,f] of [[a,r,.84],[b,s,top]]) for(let i=0;i<N;i++){
       const t=TAU*i/N,p=o.clone().addScaledVector(u,w*Math.cos(t)).addScaledVector(v,w*Math.sin(t));
       vertex(p.x,p.y,p.z,c,f);
       if(recordUV)uvPhase.push(i/N,p.y*1.8+p.x*.53);
    }
    join(n,N);
  }
  function mesh(material) {
    const g=new T.BufferGeometry();
    g.setIndex(index);
    if(recordUV)g.userData.uvPhase=uvPhase;
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colour,3));
    g.computeVertexNormals();
    const m=new T.Mesh(g,material);
    m.castShadow=true;m.receiveShadow=true;
    return m;
  }
  function offset(dx,dy,dz) {
    for(let k=0;k<pos.length;k+=3){pos[k]+=dx;pos[k+1]+=dy;pos[k+2]+=dz;}
  }
  return {loft,box,ell,tube,quad,mesh,offset,count:()=>pos.length/3};
}

export function ambientMap() {
  const d=new Uint8Array(64*64*4);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++) {
    const r=((x-31.5)**2+(y-31.5)**2)/992.25;
    d[(y*64+x)*4+3]=Math.round(133*Math.max(0,1-r)**2);
  }
  const t=new T.DataTexture(d,64,64);t.magFilter=T.LinearFilter;t.needsUpdate=true;
  return t;
}

// Opaque surface variation for baked garments, denim and hair. Fine grain
// mips to a neutral grey when characters are more than a few metres away.
function weave(){
  const w=256,data=new Uint8Array(w*w*4),rand=random(697);
  for(let j=0;j<w;j++)for(let i=0;i<w;i++){
    const k=(j*w+i)*4,x=i/w*TAU,y=j/w*TAU;
    const folds=Math.sin(6*x+.52*Math.sin(y*2)+.48*Math.sin(x*2));
    const seam=Math.pow(.5+.5*Math.cos(4*y+Math.sin(x*2)+.34*Math.sin(y*6+x)),8);
    const shade=239+8*folds-20*seam+(rand()-.5)*17+4*Math.cos(x*77-y*66);
    data[k]=data[k+1]=data[k+2]=Math.min(255,shade);data[k+3]=255;
  }
  const map=new T.DataTexture(data,w,w);
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map;
}
function drape(mesh,id){
  const g=mesh.geometry, p=g.attributes.position, uv=[];
  const r=random(id*1297+16),curve=r()*.046-.023,source=1.21;
  // Slight weight shift, inward-facing toe and turn of the head.
  const turn=(r()-.5)*.75, c=Math.cos(turn),s=Math.sin(turn);
  const shape=.85+r()*.35;
  for(let i=0;i<p.count;i++){
    let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const head=i>=mesh.geometry.userData.head;
    if(head){[x,z]=[x*c+z*s,z*c-x*s];z+=.02;}
    else if(y>.25&&y<1.43){
      const shapeTaper=Math.min(1,(y-.25)*2.6,(1.43-y)*5.1)*(shape-1);
      x*=1+shapeTaper;z*=1+shapeTaper;
      if(y>1.24)y+=curve*x*2;
    }
    x+=Math.sin(Math.max(0,Math.min(1,y/1.59))*2.57)*curve;
    p.setXYZ(i,x,y,z);
    uv.push((x+z*.63)*source,y*source+x*.175);
  }
  p.needsUpdate=true;
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
}
function makePedestrian(m,id,hail,rng,walk=false,vendor=false,grill=false) {
  const {ell,loft,tube,box}=m;
  // One or two people signal for the group, others check phones and bags.
  if(hail&&(id%4===1||id%4===2))hail=false;
  const pick=arr=>arr[Math.floor(rng()*arr.length)];
  const dark=0x201b20, white=0xeee9d9;
  const skin=pick([0x734834,0x864c35,0x9a6749,0x684335,0xa76c4d,0xb47f5a,0x5f3c2f,0x8f5c42,0xc99270]);
  const top=[0xcca560,0xa2534d,0x35616c,0xe6ded1,0x343846,0x7f354e,0x365a4e,0x527391,0x333131,0xb85b38,0x5a424f,0xbac9cc,
    0x445458,0x892e25,0x536892,0xf1debe,0x75716a,0xd8b38b,0x887c68,0x344463,0x4f3426,0x824a37,0x7e86a1,0xb6b5b0][id%24];
  const jeans=pick([0x313946,0x2b3342,0x354a62,0x47618a,0x25242d,0x383332,0x897968]);
  const hair=pick([0x1e1513,0x221c1b,0x191618,0x2c1c16]);
  const skirt=id%5===0,cap=id%4===2&&id!==10, jacket=id%4===0, female=skirt||id%4===1;
  const hiVis=id===6||id===18, wrap=id===5||id===15, scarf=id===1||id===13;
  const phonePose=!hail&&!walk&&!vendor&&[2,5,7,10,13,17,22].includes(id);
  const carry=!hail&&!vendor&&[0,4,9,12,16,22].includes(id);
  const windbreaker=[7,14,19].includes(id)&&!vendor&&!hiVis;
  const longSleeves=windbreaker||jacket||id===3||id===11||id===21||id===15;
  const vest=id===6?0xff851e:0xb8d338;
  const shirt=hiVis?vest:top;
  const parts=m.parts={id,walk,hail,phonePose,vendor,skin,shirt,hair,jeans,cap,skirt,sw:0,sections:[]};
  const section=kind=>parts.sections.push([kind,m.count()]);
  const shoe=pick([dark,dark,0x56443c,white]);
  const hip=female?.175:.163, sw=female?.185:.214;
  parts.sw=sw;
  const stagger=walk?0:(rng()-.5)*.28;
  parts.stagger=stagger;
  for(const s of [-1,1]){
    section(s<0?'legL':'legR')
    const footX=s*((walk?.072:.093)+rng()*.027), footZ=s*stagger;
    loft([[.015,.06,.127,footX,.051+footZ,.52],[.04,.062,.128,footX,.05+footZ],[.051,.054,.121,footX,.051+footZ]],white,7);
    loft([[.042,.062,.125,footX,.05+footZ],[.078,.059,.119,footX,.047+footZ],[.115,.052,.075,footX,.003+footZ],[.134,.045,.051,footX,footZ]],shoe,7);
    if(id%3!==1){
      for(const d of [.066,.095])tube([footX-.031,.099-(d-.066)*.27,footZ+d],[footX+.031,.099-(d-.066)*.27,footZ+d],.005,.005,shoe===white?0xb9b6ab:white,4);
    }
    loft([[.095,.057,.069,footX,footZ,.63],[.148,.059,.071,footX,footZ],[.164,.062,.074,footX,footZ,.8],[.28,.062,.076,s*.112,footZ*.74],[.387,.058,.069,s*.11,footZ*.65,.87],[.456,.058,.063,s*.108,.03+footZ*.55,.82],[.5,.065,.073,s*.11,.029+footZ*.52],[.532,.065,.071,s*.11,.026+footZ*.50,.75],[.645,.078,.086,s*.098,.025+footZ*.38,1.08],[.788,.097,.101,s*.096,.01,.93],[.92,.075,.082,s*.085,-.01,.78]],skirt?skin:jeans,7);
  }
  section('torso');
  if(skirt){
    let base=.434+(id%4)*.031;
    loft([[base,.284,.236,0,.017,.72],[base+.028,.28,.239,0,.017,1.04],[.76,.218,.166],[.849,.201,.146],[.898,.174,.119],[.991,.14,.091]],id===0?0x264b66:jeans,12);
    if(id===10||id===15)loft([[base+.013,.285,.24,0,.018],[base+.043,.284,.24,0,.018]],0xc2ae7f,12);
  }
  else loft([[.775,.132,.079],[.82,.17,.105],[.9,.172,.112],[.971,.137,.101]],jeans,8);
  tube([0,1.344,0],[0,1.542,.015],.065,.06,skin);
  loft([[.903,hip+.015,.13,0,0,.64],[.924,hip+.026,.135],[.948,hip+.021,.129,0,0,.71],[.974,hip+.019,.137],[1.027,hip,.118,0,0,.83],[1.037,hip+.005,.12],[1.085,hip+.008,.121,0,0,.9],[1.134,hip,.119],[1.26,sw,.133,0,.005],[1.353,sw,.102],[1.405,.086,.081],[1.411,.056,.065,0,0,.72]],top,10);
  loft([[1.393,.102,.09,0,0,.53],[1.41,.092,.084],[1.415,.069,.079,0,0,.71]],top,12);
  if(hiVis){
    // Reflective waist tape and over-shoulder stripes on two work waistcoats.
    loft([[.94,.194,.145,0,0,.67],[1.07,.188,.136],[1.258,.225,.142,0,.005],[1.354,.204,.113],[1.384,.132,.094]],vest,12);
    for(const y of [1.032,1.11])loft([[y,.201,.145],[y+.034,.202,.146]],0xd6d8d1,12);
    for(const sign of [-1,1]){
      tube([.116*sign,1.137,.119],[.128*sign,1.285,.13],.017,.017,0xe3e4de,5);
      tube([.128*sign,1.285,.13],[.118*sign,1.379,.038],.017,.016,0xdcdedb,5);
      tube([.118*sign,1.379,.038],[.123*sign,1.26,-.123],.016,.017,0xdcdedb,5);
      tube([.123*sign,1.26,-.123],[.123*sign,1.141,-.11],.017,.017,0xdcdedb,5);
    }
    tube([0,.942,.147],[0,1.339,.14],.006,.006,0x444442,4);
    box(.064,1.243,.148,.073,.048,.005,0x15243d);
  } else if(jacket) {
    for(const side of [-1,1]){
      tube([.132*side,1.361,.095],[.069*side,1.147,.145],.018,.009,top,4,.68);
      tube([.079*side,1.146,.143],[.052*side,.942,.139],.009,.011,0x262327,4,.8);
      tube([.169*side,1.063,.073],[.104*side,.983,.112],.009,.008,0x25252a,4);
    }
    m.quad([-.054,.927,.131],[.054,.927,.131],[.082,1.277,.138],[-.082,1.277,.138],white,.8);
    m.quad([-.082,1.277,.138],[.082,1.277,.138],[.067,1.392,.097],[-.067,1.392,.097],white);
  } else if(windbreaker) {
    // Different practical layers for commuters sharing the same rig.
    const binding=id===7?0x213e49:id===14?0x37495a:0x222831;
    const panel=id===7?0x7b94a4:id===14?0x818b9e:0x657171;
    for(const s of [-1,1]){
      m.quad([s*.004,1.214,.142],[s*.181,1.25,.114],[s*.166,1.318,.114],[s*.004,1.304,.129],panel);
      tube([s*.056,1.006,.135],[s*.124,1.076,.117],.004,.004,binding,4);
    }
    tube([0,.951,.14],[0,1.274,.14],.005,.005,binding,4);
    tube([0,1.274,.14],[0,1.378,.102],.005,.005,binding,4);
    box(0,1.241,.15,.015,.028,.013,0xb5aaa1);
  } else if(id%3===0) {
    for(const y of [1.17,1.204,1.238])loft([[y,sw+.005,.14],[y+.018,sw+.006,.14]],white,10);
  } else if(!female) box(.083,1.27,.13,.051,.023,.005,white);
  if(scarf){
    const col=id===1?0xdbc6a9:0x383531;
    loft([[1.329,.108,.111,0,.014,.72],[1.371,.151,.122,0,.02],[1.406,.142,.12,0,.019,.84],[1.426,.107,.095]],col,11);
    for(const side of [-1,1]){
      const x=.067*side,u=x*1.5,k=1.076+side*.052;
      m.quad([u-.029,k,.138],[u+.029,k,.138],[x+.04,1.277,.164],[x-.04,1.277,.164],col);
      m.quad([x-.04,1.277,.164],[x+.04,1.277,.164],[x+.036,1.389,.132],[x-.036,1.389,.132],col,.84);
    }
  }
  if(vendor){
    loft([[.697,.218,.177,0,.016,.79],[.89,.206,.152,0,.01],[1.056,.181,.119,0,.006]],0x215357,12);
    m.quad([-.151,1.04,.147],[.151,1.04,.147],[.112,1.3,.151],[-.112,1.3,.151],0x215357);
    for(let sign of [-1,1])tube([.102*sign,1.294,.153],[.068*sign,1.416,0],.011,.011,0x24545a,4);
    // Nearby vendors have a visible seam and pocket on work aprons.
    const stitch=grill?0xca9762:0x7a9c91;
    m.quad([-.104,.973,.151],[.103,.973,.151],[.091,1.101,.15],[-.089,1.101,.15],grill?0x334947:0x2a6465);
    tube([-.088,1.101,.153],[.091,1.101,.153],.004,.004,stitch,4);
    tube([-.102,.975,.154],[.102,.975,.154],.003,.003,stitch,4);
  }
  if(id===3||id===11||id===23) {
    for(let side of [-1,1])m.quad([side*.034,1.338,.128],[side*.103,1.354,.086],[side*.107,1.401,.043],[side*.018,1.404,.093],top,1.24);
    for(let k=0;k<4;k++)box(0,1.279-.081*k,.142,.009,.009,.005,0xe5dbbd);
    tube([0,1.392,.098],[0,1.263,.142],.009,.008,0x423735,4);
    tube([0,1.265,.142],[0,.943,.135],.005,.004,top,5);
  }
  // Articulated hailing pose with the index finger pointed up.
  for(const s of [-1,1]){
    const up=hail&&s===-1;
    const phone=s===1&&phonePose;
    const handOnHip=!walk&&!vendor&&!up&&!phone&&s===1&&[0,3,6,9,11,15,16,21].includes(id);
    section(up?'signal':phone?'phone':handOnHip?'hip':s<0?'armL':'armR')
    const a=[s*sw*.905,1.319,0], b=up?[-.352-rng()*.064,1.49+rng()*.06,.072]:handOnHip?[sw+.127,1.107,-.063]:phone?[sw+.054,1.138,.127]:[s*(sw+.049),1.068,-.023-s*stagger*.56];
    const w=up?[-.389-rng()*.132,1.731+rng()*.067,.146]:handOnHip?[sw+.01,.993,.066]:phone?[.138,1.223,.306]:[s*(sw+.031),.83,.073-s*stagger*.84];
    if(vendor){
      b.splice(0,3,s*(sw+.027),1.039,.039);
      w.splice(0,3,s*.146,.967,.283);
    }
    const l=longSleeves?1:.54;
    const hem=a.map((v,i)=>v+l*(b[i]-v));
    ell(...a,.077,.077,.085,top,7);
    tube(a,hem,.081,.072,top);
    const cuff=hem.map((v,i)=>v+(a[i]-v)*.138);
    if(!longSleeves){
      tube(cuff,hem,.076,.073,hiVis||id%3===0?white:top,7,.73);
      tube(hem,b,.055,.048,skin);
    }
    ell(...b,longSleeves?.063:.048,.053,longSleeves?.064:.049,longSleeves?top:skin,6);
    tube(b,w,longSleeves?.068:.051,longSleeves?.046:.033,longSleeves?top:skin);
    if(longSleeves)tube(w,w.map((v,i)=>v+.15*(b[i]-v)),.046,.05,top,7,.65);
    if(s===-1)tube(w,w.map((v,i)=>v+.11*(b[i]-v)),.041,.044,0xc69749,7);
    const [x,y,z]=w;
    ell(x,y+(up?.035:-.047),z+.012,.039,.065,.043,skin,6);
    if(grill&&s===-1){
      // The tongs belong to the hand section so they follow the wrist.
      for(let d of [-1,1]){
        const jaw=[x+.041*d,y-.156,z+.346];
        tube([x,y-.029,z-.049],jaw,.009,.007,0xbab5a8,5);
        ell(...jaw,.012,.015,.043,0x887666,5);
      }
    }
    if(phone){
      box(x-.026,y+.001,z+.03,.074,.144,.016,0x15171b);
      box(x-.026,y+.003,z+.02,.065,.124,.004,0x55727a);
      box(x-.045,y+.053,z+.042,.02,.02,.006,0x333844);
    }
    ell(x-s*.028,y+(up?.02:-.029),z+.041,.016,.031,.015,skin,5);
    if(up) tube([x+.01,y+.067,z+.021],[x+.019,y+.146,z+.03],.013,.01,skin,5);
    if(carry&&s===-1){
      // A soft shopping bag, stitched handles following the wrist.
      const fabric=id%3===0?0xa7795e:id%2===0?0xd6c8a4:0x373c49;
      loft([[y-.497,.079,.126,x-.046,z,.52],[y-.46,.104,.141,x-.046,z],[y-.276,.093,.145,x-.047,z,.85],[y-.186,.071,.124,x-.04,z],[y-.184,.067,.12,x-.043,z,.55]],fabric,9);
      for(let sign of [-1,1]){
        tube([x,y-.043,z+.017],[x-.039,y-.194,z+sign*.085],.012,.011,fabric,5);
        tube([x-.12,y-.452,z+sign*.079],[x-.12,y-.217,z+sign*.072],.005,.005,fabric,4,.7);
      }
    }
  }
  section('bag');
  if(!vendor&&(female||id%3===0)&&id%4!==2){
    tube([-.139,1.388,.078],[-.047,1.269,.151],.016,.016,0x432d23,5);
    tube([-.047,1.269,.151],[.181,.959,.136],.016,.02,0x432d23,5);
    box(.186,.89,.148,.186,.169,.087,0x563223);
    box(.186,.92,.201,.191,.085,.017,0x754e36);
    box(.186,.886,.215,.028,.022,.012,0xd0a962);
  }
  if(!vendor&&(id%4===2||id===7)){
    const pack=id%2?0x5b4132:0x292934;
    loft([[.865,.103,.079,0,-.14,.64],[.894,.156,.099,0,-.16],[1.271,.16,.089,0,-.143],[1.346,.092,.054,0,-.138],[1.374,.006,.005,0,-.132]],pack,9);
    for(let side of [-1,1]){
      tube([.114*side,1.322,-.163],[.14*side,1.393,.008],.022,.019,pack);
      tube([.14*side,1.393,.008],[.148*side,1.293,.11],.019,.022,pack);
      tube([.148*side,1.293,.11],[.194*side,1.091,.03],.022,.015,pack);
      tube([.194*side,1.091,.03],[.148*side,1.021,-.13],.015,.017,pack,5);
    }
    box(0,1.036,-.239,.234,.173,.053,0x39383e);
    box(0,1.082,-.269,.229,.011,.008,0x27282d);
  }
  section('head');
  // Sculpted jaw, brow and temples, with a shadow below the cheekbone.
  loft([[1.453,.029,.039,0,.066,.57],[1.469,.053,.064,0,.045,.7],[1.498,.074,.081,0,.035,.89],[1.531,.083,.089,0,.029,.98],[1.561,.088,.102,0,.017,1.07],[1.579,.086,.099,0,.017,.78],[1.596,.089,.101,0,.018],[1.636,.086,.101,0,.014],[1.69,.057,.063,0,.007],[1.7,.004,.005]],skin,12);
  const shades=id%4===0||id===19;
  for(const s of [-1,1]){
    ell(s*.086,1.55,.016,.013,.026,.017,skin,5);
    if(female)ell(s*.089,1.524,.027,.006,.012,.006,0xfbd69b,5);
    if(shades){
      ell(s*.04,1.577,.117,.038,.026,.013,0x212329,7);
      tube([s*.072,1.582,.116],[s*.089,1.58,.014],.005,.004,0x18181a,4);
      tube([s*.013,1.59,.126],[s*.061,1.59,.12],.003,.002,0x726b62,4);
    }else{
      tube([s*.013,1.589,.117],[s*.04,1.593,.109],.0045,.004,hair,5);
      tube([s*.04,1.593,.109],[s*.058,1.586,.095],.004,.002,hair,5);
      tube([s*.018,1.574,.115],[s*.049,1.576,.103],.0039,.003,0x3b2621,6);
      ell(s*.032,1.575,.111,.005,.005,.004,0x281e1d,5);
    }
  }
  if(shades)box(0,1.58,.123,.021,.006,.008,hair);
  loft([[1.535,.013,.009,0,.121,.62],[1.543,.02,.016,0,.122,.9],[1.551,.014,.017,0,.124],[1.572,.009,.012,0,.117],[1.59,.007,.009,0,.11]],skin,7);
  for(let s of [-1,1]){
    tube([0,1.512,.119],[s*.022,1.514,.114],.005,.002,female?0x864939:0x69332a,6);
    tube([0,1.506,.118],[s*.021,1.512,.115],.004,.002,0x824533,5);
  }
  loft([[1.536,.044,.043,0,-.045,.6],[1.602,.092,.086,0,-.009],[1.627,.094,.113,0,.008],[1.675,.079,.088,0,.008],[1.702,.051,.05,0,.005],[1.709,.005,.008]],hair,10);
  if(cap){
    ell(0,1.654,.005,.1,.068,.121,top,10);
    ell(0,1.633,.129,.099,.009,.083,top,10);
    box(0,1.662,.128,.046,.018,.005,white);
  }else if(wrap){
    const textile=id===15?0x2c594b:0x95522b;
    loft([[1.607,.082,.09,0,.011],[1.639,.108,.129,0,.004,.76],[1.681,.119,.133,0,-.006],[1.733,.104,.103,0,-.029,.81],[1.767,.061,.067,-.016,-.035],[1.783,.006,.007,-.019,-.031]],textile,10);
    for(const y of [1.657,1.681])loft([[y,.12,.138,0,-.006],[y+.009,.12,.137,0,-.006]],0xcfaf74,10);
    ell(.061,1.732,.031,.062,.057,.057,textile,8);
  }else if(female){
    if(id%3===0)ell(0,1.698,-.071,.084,.083,.084,hair);
    else if(id%3===1){
      for(let i=0;i<9;i++) {
        let a=i*TAU/9;
        ell(.074*Math.cos(a),1.643+.02*Math.cos(a*5),-.037+Math.min(.05,.085*Math.sin(a)),.069,.093,.066,hair,6);
      }
    }else for(let i=0;i<13;i++){
      const a=Math.PI*(i/12-.037),h=1.283+rng()*.161;
      tube([Math.cos(a)*.085,1.66,-Math.sin(a)*.088],[Math.cos(a)*.099,1.527,-Math.sin(a)*.102],.018,.016,hair,5);
      tube([Math.cos(a)*.099,1.527,-Math.sin(a)*.102],[Math.cos(a)*.124,h,-Math.sin(a)*.13],.016,.008,hair,5);
    }
  }
  if(!female&&id%3===1){
    loft([[1.449,.022,.037,0,.053],[1.47,.056,.073,0,.04],[1.495,.078,.084,0,.028]],hair,10);
  }
  section('fixed');
  return .936+rng()*.139;
}

function makeVendor(m,id,rng){
  const {box,ell,tube,quad}=m;
  const metal=0x515354, wood=0x97744e;
  const shade=[0xb9382a,0x128161,0xe7aa24,0x265e82][id%4];
  const painted=[0x762b20,0x196047,0xb97518,0x163c5a][id%4];
  const canvas=[0xe3d2b0,0xece6c8,0xefddc1,0xe1d7c5][id%4];
  const frame=0x656868;
  for(const x of [-.805,.805])for(const z of [-.33,.33]){
    box(x,.396,z,.053,.792,.049,metal);
    box(x,.104,z,.073,.208,.067,0x39332c);
  }
  box(0,.792,0,1.824,.058,.843,wood);
  box(0,.71,0,1.801,.128,.799,wood);
  // Painted cart with rough wooden slats, two market wheels, a pull bar,
  // faded fabric skirting and small price cards clipped onto the crates.
  for(let x of [-.77,.77]){
    tube([x-.072,.168,-.34],[x+.072,.168,-.34],.172,.172,0x252629,10);
    for(let side of [-1,1])ell(x+side*.078,.168,-.34,.017,.14,.14,metal,8);
    box(x,.523,.435,.039,.536,.029,frame);
  }
  for(let i=0;i<4;i++){
    let c=[0x927955,0x977656,0x81614a,0x997356][i];
    box(.47,.326+i*.118,.363,.737,.106,.057,c);
    box(.812,.326+i*.118,.005,.057,.106,.699,c);
    box(-.812,.326+i*.118,.005,.057,.106,.699,c);
  }
  for(let i=0;i<11;i++){
    let x=-.885+i*.106;
    const point=(u,v)=>[x+.106*u,v+(v<.3?.015*Math.sin((i+u)*1.6):0),.431+.019*Math.sin((i+u)*2.33)];
    const light=.79+.15*Math.sin(i*2.33);
    quad(point(0,.17),point(1,.17),point(1,.83),point(0,.83),shade,light);
    quad([x,.203,.46],[x+.106,.203,.46],[x+.106,.222,.46],[x,.222,.46],canvas,light);
  }
  tube([.756,.695,.117],[1.127,.86,.117],.021,.021,frame);
  tube([.756,.695,-.279],[1.127,.86,-.279],.021,.021,frame);
  tube([1.127,.86,.117],[1.127,.86,-.279],.026,.026,0x282824);
  for(let i=0;i<3;i++){
    const x=.583*(i-1), c=[0x294835,0x3d444c,0x725030][i];
    box(x,.863,0,.551,.1,.765,c);
    for(const s of [-1,1]){
      box(x+s*.261,.948,0,.021,.137,.772,c);
      box(x,.917,s*.368,.546,.069,.022,c);
      box(x,.997,s*.37,.546,.029,.024,c);
    }
    box(x,.94,.399,.196,.129,.022,0x342e28);
    box(x,.944,.412,.173,.101,.009,canvas);
    // Price cards use simple vector strokes in the same batch as the cart.
    const ink=0x33251d;
    const stroke=(x1,y1,x2,y2)=>{
      const u=x+x1*.014,v=.944+y1*.015,h=x+x2*.014,k=.944+y2*.015;
      const l=Math.hypot(h-u,k-v),a=.004*(v-k)/l,b=.004*(h-u)/l;
      quad([u+a,v+b,.418],[h+a,k+b,.418],[h-a,k-b,.418],[u-a,v-b,.418],ink);
    };
    stroke(-5,-2,-5,2);stroke(-5,2,-3,2);stroke(-3,2,-3,.1);
    stroke(-3,.1,-5,.1);stroke(-4.4,.1,-3,-2);
    const labels=['R10','R15','R20'];
    for(let n=1;n<3;n++){
      const glyph=labels[i][n],side=n===2?3:-1;
      const marks=[[0,2,2,2],[2,2,2,0],[2,0,2,-2],[2,-2,0,-2],[0,-2,0,0],[0,0,0,2],[0,0,2,0]];
      const notation={'0':'012345','1':'12','2':'01643','5':'05623'}[glyph];
      for(const mark of notation){
        const [a,b,c,d]=marks[mark];
        stroke(a+side,b,c+side,d);
      }
    }
    const fruit=[[0x779124,0x879c30],[0xc34927,0xaa321e],[0xf59822,0xcd7322]][(i+id)%3];
    for(let row=0;row<6;row++)for(let col=0;col<4;col++) {
      const h=(1-Math.abs(row-2.5)/3)*(1-Math.abs(col-1.5)/2);
      const cx=x+.123*(col-1.5)+(rng()-.5)*.02,cy=.963+h*.124+rng()*.022,cz=(row-2.5)*.121;
      ell(cx,cy,cz,.063,.069,.065,fruit[rng()>.5?1:0],5);
      if(row>1&&row<5&&col%2===0)
        tube([cx,cy+.062,cz],[cx+.005,cy+.08,cz],.006,.004,0x415431,3);
    }
  }
  tube([0,0,-.39],[0,2.52,-.39],.028,.024,metal);
  ell(0,2.539,-.39,.061,.059,.061,metal);
  function p(i,r,h){return [Math.cos(i*TAU/12)*r,h,Math.sin(i*TAU/12)*r-.39];}
  for(let i=0;i<12;i++){
    const c=i%2===0?shade:canvas;
    quad(p(i,.028,2.53),p(i+1,.028,2.53),p(i+1,.77,2.307),p(i,.77,2.307),c);
    quad(p(i,.77,2.307),p(i+1,.77,2.307),p(i+1,1.139,2.064),p(i,1.139,2.064),c);
    for(let j=0;j<3;j++){
      let a=i+j/3,b=i+(j+1)/3;
      const sag=u=>1.957-.052*Math.sin(Math.PI*(u-i));
      const seam=u=>p(u,1.14,sag(u));
      quad(p(a,1.14,2.064),p(b,1.14,2.064),seam(b),seam(a),c,.76+.11*Math.sin(j*2.2));
      quad(seam(a),seam(b),p(b,1.14,sag(b)-.013),p(a,1.14,sag(a)-.013),painted);
    }
    tube(p(i,.04,2.53),p(i,.766,2.315),.005,.008,painted,4);
    tube(p(i,.766,2.315),p(i,1.14,2.064),.008,.007,painted,4);
    tube([0,1.87,-.39],p(i,.741,2.301),.012,.009,metal,4);
  }
}

// Small foliage cards: a shared, mipmapped texture made from layered leaflets.
function foliageMap(seed,flowering){
  const rng=random(seed), side=384;
  const d=new Uint8Array(side*side*4);
  function stamp(x,y,r,a,t,flower) {
    const u=Math.sin(a),v=Math.cos(a),l=(flower?[146,97,204]:[96,129,46]);
    const red=Math.min(255,Math.round(t*l[0])),green=Math.min(255,Math.round(t*l[1])),blue=Math.min(255,Math.round(t*l[2]));
    for(let j=Math.max(0,Math.floor(y-r));j<Math.min(side,y+r);j++){
      for(let i=Math.max(0,Math.floor(x-r));i<Math.min(side,x+r);i++){
        const dx=i-x,dy=j-y,p=u*dx+v*dy,q=v*dx-u*dy;
        if(p*p+3.9*q*q<r*r) {
          const n=(j*side+i)*4;
          d[n]=red; d[n+1]=green; d[n+2]=blue; d[n+3]=255;
        }
      }
    }
  }
  const groups=[];
  for(let i=0;i<149;i++) {
    const a=rng()*TAU,r=Math.sqrt(rng())*.366;
    groups.push({x:(.5+r*Math.cos(a))*side,y:(.51+r*Math.sin(a))*side,t:rng()*.37+.48+r*.79});
  }
  groups.sort((a,b)=>a.t-b.t);
  for(const g of groups) {
    const flower=flowering&&rng()>.54;
    const az=rng()*TAU;
    for(let i=0;i<59;i++){
      const a=rng()*TAU,r=Math.sqrt(rng())*.095*side;
      stamp(g.x+r*Math.cos(a),g.y+r*Math.sin(a),3+rng()*6,a+az,(g.t+(rng()-.54)*.55)*(1.29-.56*g.y/side),flower);
    }
  }
  const tex=new T.DataTexture(d,side,side);
  tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.colorSpace=T.SRGBColorSpace; tex.needsUpdate=true;
  return tex;
}

function makeTree(m,rng,mat) {
  const bark=barkArt?0xf6f3ed:0x6b5445;
  const {tube,loft}=m;
  const h=2.5+rng()*.5, tilt=(rng()-.5)*.28;
  loft([[0,.235,.207,0,0,.62],[.22,.153,.153],[1.55,.115,.12,tilt*.53,-.033],[h,.107,.109,tilt,0],[h+.44,.069,.075,tilt,.026],[h+.9,.027,.033,tilt+.032,0]],bark,10);
  for(let i=0;i<6;i++){
    let a=TAU*i/6+rng()*.4;
    tube([0,.38,0],[.374*Math.cos(a),.005,.317*Math.sin(a)],.108,.036,bark,6,.68);
  }
  const p=[],col=[], uv=[],idx=[],normal=[];
  function card(x,y,z,a,r,w,k){
    const n=p.length/3;
    const mirror=rng()>.5;const lean=(rng()-.5)*.69;
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      const dx=2*(u-.5)*w+(v-.5)*lean,dy=2*(v-.5)*r;
      p.push(x+Math.cos(a)*dx-Math.sin(a)*k*dy,y+dy*.87,z+Math.sin(a)*dx+Math.cos(a)*k*dy);
      // Smooth illumination across overlapping leaf clusters. Radial canopy
      // normals avoid the hard diagonal highlight on a flat billboard.
      const outward=vec(x+dx*Math.cos(a)*.67,.7+y-h-1.76+dy*.64,z+dx*Math.sin(a)*.67).normalize();
      normal.push(outward.x,outward.y,outward.z);
      uv.push(mirror?1-u:u,mat.map.flipY?v:1-v);
      const b=(.5+.64*v)*(.79+Math.min(.61,(y-3)*.242));
      const exposure=.93+.07*Math.sin(a*2.7+x*4.6);
      col.push(exposure*b*.88,exposure*b,exposure*b*1.23);
    }
    idx.push(n,n+1,n+2,n,n+2,n+3);
  }
  const offset=rng()*TAU;
  for(let i=0;i<9;i++){
    const a=offset+TAU*i*.382;
    const s=Math.cos(a),t=Math.sin(a);
    const r=1.13+rng()*.68-i*.08;
    const y=h+.78+i*.194+rng()*.54,by=h-.423+i*.14;
    const start=[tilt,by,0],bend=[tilt+s*.45,(by+y)*.5,t*.47],end=[s*r,y,t*r];
    tube(start,bend,.067,.045,bark,6);
    tube(bend,end,.049,.021,bark,5);
    for(const dir of [-1,1]){
      const x=end[0]+t*.53*dir,z=end[2]-s*.53*dir;
      tube(bend,[x,y-.155,z],.036,.013,bark,5);
      card(x,y+.41,z,a+dir*1.023,.86+rng()*.44,.93+rng()*.43,dir*.53);
      if(i%2===0){
        const ex=x+s*.64,ey=y+.37+rng()*.26,ez=z+t*.67;
        tube([x,y-.16,z],[ex,ey,ez],.025,.009,bark,5);
        card(ex,ey+.27,ez,a+dir*.62,.68+rng()*.15,.79+rng()*.34,dir*.54);
      }
    }
    card(end[0],y+.291,end[2],a+.04,1.092,1.334,.325);
  }
  for(let i=0;i<4;i++)card(tilt,h+2.16+rng()*.62,0,i*TAU/8,1.17,1.52,i%2?.69:-.59);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2)); g.setIndex(idx);
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  const mesh=new T.Mesh(g,mat);
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  return mesh;
}

function crownMaterial(flavour,leaf,bloom,cpu){
  const options={vertexColors:true,color:flavour===2?0xc7dbf3:0xffffff,
    map:flavour===1?bloom:leaf,side:T.DoubleSide,alphaTest:.42,alphaToCoverage:true};
  if(cpu)return new T.MeshBasicMaterial(options);
  const mat=new T.MeshLambertMaterial(options);
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal*=faceDirection;
    `).replace('#include <opaque_fragment>',`
      // Light passing through the upper leaves towards the camera.
      float backlit=0.;
      #if NUM_DIR_LIGHTS > 0
        backlit=max(0.,-dot(normalize(vViewPosition),directionalLights[0].direction));
      #endif
      vec3 transmit=vec3(.19,.21,.17)+vec3(.58,.48,.17)*pow(backlit,4.);
      outgoingLight=.84*outgoingLight+diffuseColor.rgb*transmit;
      #include <opaque_fragment>
    `);
  };
  return mat;
}

// A few millimetres of breeze at the branch tips, the same deformation
// in the reflected scene, depth texture and main view.
function moveLeaves(crowns,t){
  for(const {p,rest,phase} of crowns){
    const wind=.025*Math.sin(t*1.283+phase)+.017*Math.sin(t*.53+phase*.148);
    for(let i=0;i<rest.length;i+=12){
      const ripple=(Math.sin(2.7*t+phase+.59*i)+Math.sin(1.7*t+phase+.042*i))*.011;
      for(let j=i;j<i+12;j+=3){
        const amount=rest[j+1]-2.36;
        p.array[j]=rest[j]+amount*wind*.59+ripple;
        p.array[j+1]=rest[j+1]+ripple*.5;
        p.array[j+2]=rest[j+2]+ripple*.72+amount*wind*.18;
      }
    }
    p.needsUpdate=true;
  }
}

// Simplified, fully articulated silhouettes for the far pavement. Each
// performer still costs one solid draw, with a shared pose per costume.
function distantPerson(parts,material){
  const m=model(), {loft,box,tube}=m;
  const {skin,shirt,hair,jeans,cap,skirt,sw,stagger,hail,phonePose}=parts;
  m.parts={...parts,sections:[]};
  function mark(name){m.parts.sections.push([name,m.count()])}
  for(const s of [-1,1]){
    mark(s<0?'legL':'legR');
    const z=s*stagger;
    box(.105*s,.056,z+.043,.103,.108,.23,0x2a2424);
    loft([[.086,.055,.063,.105*s,z,.71],[.475,.068,.07,.097*s,z*.5+.034],[.907,.1,.104,.086*s,0,.87]],skirt?skin:jeans,5);
  }
  mark('torso');
  if(skirt)loft([[.465,.283,.209,0,0,.78],[.961,.166,.138]],jeans,7);
  else loft([[.8,.157,.084],[.96,.171,.1]],jeans,6);
  loft([[.917,.19,.136,0,0,.75],[1.113,.176,.124],[1.316,sw,.132],[1.411,.078,.064]],shirt,7);
  for(const s of [-1,1]){
    const up=hail&&s<0,phone=s>0&&phonePose;
    mark(up?'signal':phone?'phone':s<0?'armL':'armR');
    const a=[s*(sw-.017),1.326,.004];
    const b=up?[-.389,1.511,.065]:[s*(sw+.05),1.084,.012];
    const w=up?[-.44,1.837,.164]:phone?[.145,1.213,.274]:[s*(sw+.037),.742,.066-s*stagger];
    tube(a,b,.084,.058,shirt,5);
    tube(b,w,.058,.037,skin,5);
  }
  mark('head');
  loft([[1.379,.06,.057],[1.491,.063,.089,0,.023,.78],[1.632,.091,.105,0,.02]],skin,7);
  loft([[1.592,.088,.105],[1.662,.099,.103],[1.721,.009,.007]],cap?shirt:hair,7);
  mark('fixed');
  const mesh=m.mesh(material);mesh.geometry.userData.head=m.parts.sections.at(-2)[1];
  drape(mesh,parts.id);
  return rig(mesh.geometry,m.parts);
}

function rig(geometry,parts){
  // Keep the base pose immutable. Screen-space and depth passes use the
  // very same animated vertex buffer, including for self-shadowing.
  const p=geometry.attributes.position;
  p.setUsage(T.DynamicDrawUsage);
  const pose={geometry,parts,rest:p.array.slice(),stamp:-1};
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius+=.28;
  return pose;
}

const sat=x=>Math.min(1,Math.max(0,x));
const smooth=x=>x*x*(3-2*x);
function poseAt(pose,time,frame,cycle,cpu,intensity=1,reach=0,stoop=0,hail=0,entry=null){
  if(pose.stamp===frame)return;
  pose.stamp=frame;
  const {geometry,parts,rest}=pose;
  const {id,sections,walk,vendor,phonePose}=parts;
  const p=geometry.attributes.position,out=p.array;
  const offset=id*2.431;
  const seated=entry?.seated||0;
  const hip=entry?.hip||.51;
  const scale=parts.height||1;
  const hipY=hip/scale;
  // The seat cushion fixes pelvis height, independently of a rider's
  // standing height. Tall riders lean a little to clear the headliner.
  const reachUp=Math.min(1,(entry?.small?.852:.742)/scale);
  const lean=Math.sin(time*1.116+offset)*.014;
  const step=walk?cycle-Math.floor(cycle):0,gait=step*TAU;
  const lift=walk?Math.sin(gait)**2*.032*intensity:0;
  const swing=walk?Math.cos(gait)*intensity:0;
  const shift=walk?.024*Math.sin(gait)*intensity:lean;
  const hipPitch=.701*stoop,hipC=Math.cos(hipPitch),hipS=Math.sin(hipPitch);
  const gripAngle=reach*((entry?.grip??1.207)+hipPitch*.82),gripC=Math.cos(gripAngle),gripS=Math.sin(gripAngle);
  const crouch=.14*stoop;
  const wave=2.556*hail,waveC=Math.cos(wave),waveS=Math.sin(wave);
  const glance=Math.sin(time*.803+offset);
  const pitch=stoop?-.235*stoop:phonePose?.31+.08*glance:vendor?.131+.098*glance:.026*Math.sin(time*1.5+offset);
  const yaw=(phonePose?.18:0)+glance*(phonePose?.08:.233);
  const sx=Math.sin(pitch),cx=Math.cos(pitch),sy=Math.sin(yaw),cy=Math.cos(yaw);
  const breath=.004*Math.sin(time*2.071+offset);
  const arm=Math.sin(time*2.48+offset);
  const cart=vendor&&!parts.cook;
  const X=cart?(id%2?-.381:.381):0,Z=cart?-.698:0;
  for(let j=0;j<sections.length-1;j++){
    const [part,start]=sections[j],end=sections[j+1][1];
    const L=part==='legL'||part==='legR';
    const s=part==='legL'||part==='armL'?-1:1;
    const f=(step+(s<0?.5:0))%1;
    const swingLeg=f>.5;
    const envelope=swingLeg?Math.sin((f-.5)*TAU)*intensity:0;
    // Constant speed in stance keeps the planted shoe still on the paving.
    const stride=.604*intensity*(swingLeg?smooth((f-.5)*2)-.5:.5-f*2)/(parts.height||1);
    const armSwing=walk?s*.204*swing:.022*arm;
    const tread=L&&entry?.foot?entry.foot(stride):0;
    const signal=.069*Math.sin(3*time+offset)+.036*Math.sin(6*time+offset);
    for(let i=start*3;i<end*3;i+=3){
      let x=rest[i]-X,y=rest[i+1],z=rest[i+2]-Z;
      const torso=sat((y-.92)*2.1);
      if(L){
        let heel=sat((.885-y)/.724),knee=Math.max(0,1-Math.abs(y-.493)/.369);
        if(walk){
          z+=stride*heel+knee*envelope*.114;
          y+=heel*(envelope*(.104+stoop*.094)+tread)+lift*(1-heel)+knee*envelope*.026;
          // Lower the hip onto a bent supporting knee without moving the shoe.
          y-=crouch*(1-heel);
          z+=stoop*(.184*knee-.061*(1-heel))+.11*tread*knee;
        }
        x+=shift*(1-heel)*.74;
      }else {
        if(part==='head'){
          const h=y-1.458,d=z-.019;
          z=d*cx+h*sx;
          y=1.458+h*cx-d*sx;
          const nx=x*cy+z*sy;
          z=.019+z*cy-x*sy;x=nx;
        }else if(part==='signal'){
          const v=sat((y-1.46)*3.4);
          x+=v*signal;z+=v*.048*arm;
        }else if(part==='armL'||part==='armR'){
          const v=sat((1.319-y)/.53);
          const move=part==='armR'?armSwing*(1-reach):armSwing;
          z-=v*move;
          y+=v*move*move;
          if(part==='armR'&&reach){
            const a=y-1.319,d=z;
            y=1.319+a*gripC+d*gripS+v*.032*reach;
            z=d*gripC-a*gripS;
            x-=v*.073*reach;
          }
          if(part==='armR'&&hail){
            const ax=x-parts.sw*.944,ay=y-1.319;
            x=parts.sw*.944+ax*waveC-ay*waveS;
            y=1.319+ay*waveC+ax*waveS;
            z+=v*.088*hail;
          }
          if(vendor&&part==='armL'){
            x+=v*.059*arm;y+=v*.054*(1+glance);
          }
        }else if(part==='phone'){
          const t=sat((z-.145)*5);
          y+=t*.021*arm;z-=t*.011*glance;
        }
        y+=lift+torso*breath;
        x+=shift*(.74+.25*torso);
        z+=breath*torso;
        if(walk){
          z-=x*torso*.115*swing;
          if(part==='torso'&&parts.skirt)z+=sat((.825-y)*2.4)*Math.sign(x)*.105*swing;
        }
      }
      // Flex at the hips to enter the sliding door. The coat hem tilts
      // progressively so the transition to trousers and skirts is continuous.
      if(stoop&&!L){
        const weight=part==='torso'?sat((y-.82)*6):1;
        const h=y-.884;
        y+=weight*(h*(hipC-1)-z*hipS)-crouch;
        z+=weight*(z*(hipC-1)+h*hipS)-.061*stoop;
        if(parts.skirt&&part==='torso')z+=sat((.85-y)*2.8)*.19*stoop;
      }
      if(seated){
        // Retarget the standing mesh in its own anatomical frame (+Z
        // forward). Shins stay vertical as thighs roll towards horizontal,
        // hands rest over the lap, and the coat follows the pelvis.
        const h=rest[i+1],a=rest[i],d=rest[i+2]
        let u=a*(entry.small?.79:.87),v=hipY+(h-.88)*reachUp,w=d*.86-(h-.9)*.064
        if(L){
          const shank=sat(h/.49),thigh=sat((.891-h)/.401);
          const round=smooth(sat((h-.422)/.148));
          const forward=.333/scale;
          w=d*(1-round)+forward*(.93+.07*shank)*(1-round)
            +round*(forward*thigh+.02*(1-thigh));
          v=hipY*shank+round*((d-.012)*.86+.013*thigh);
          if(h>.89)v+=(h-.89)*.59;
        }else if(part==='torso'&&parts.skirt&&h<.89){
          const knee=sat((.89-h)/.411);
          w=.336*knee+d*(1-.61*knee);v=hipY+.017*knee+d*knee*.48;
        }else if(part==='armL'||part==='armR'){
          const elbow=sat((1.08-h)/.267);
          u*=.9-.38*elbow;
          v=hipY+Math.max(.119,(h-.9)*reachUp)+d*.42*elbow;
          w=d*.62+.061*sat((1.33-h)*4)+.186*elbow;
          if(h<.733){v+=(h-.733)*.8;w+=.162;u*=.61}
        }else if(part==='bag'){
          w=Math.max(-.11,w);v+=sat((1.1-h)*5)*.09;
        }else if(part==='head'){
          const h0=h-1.458;
          w=.014+(z-.019)*.87-.028;v=hipY+(h0+.578)*reachUp;
        }
        // Keep elbows in next to the ribs on the four-across benches.
        const width=entry.small?.166:.191
        const shoulder=width/scale
        if(Math.abs(u)>shoulder*.78)u=Math.sign(u)*Math.min(shoulder,shoulder*.78+(Math.abs(u)-shoulder*.78)*.24)
        x+=(u-x)*seated;y+=(v-y)*seated;z+=(w-z)*seated;
      }
      out[i]=x+X;out[i+1]=y;out[i+2]=z+Z;
    }
  }
  // Vary knee flexion to fit the actual rider's height and the model's door.
  if(entry?.clearance){
    let peak=0;
    const head=sections[sections.length-2][1]*3;
    for(let i=head+1;i<out.length;i+=3)peak=Math.max(peak,out[i]);
    const lower=Math.min(.282,peak-entry.clearance);
    if(lower>0){
      for(let i=0;i<out.length;i+=3){
        const y=rest[i+1];
        out[i+1]-=lower*sat((y-.122)/.734);
        out[i+2]+=lower*.49*Math.max(0,1-Math.abs(y-.5)*2.9);
      }
    }
  }
  // The software rasteriser already holds a reference to this array. Keep
  // its cached per-triangle colour and lighting records in place.
  if(!cpu)p.needsUpdate=true;
}

function followPavement(record,cycle){
  const {obj,anchor}=record;
  if(!record.ready){
    // The rest of each city block is baked. Only this small hierarchy moves.
    obj.traverse(child=>{child.matrixAutoUpdate=true;child.matrixWorldAutoUpdate=true});
    record.ready=true;
  }
  const u=cycle%28,leg=u%14,turn=smooth(sat(leg-13));
  const distance=(Math.min(13,leg)-6.5)*1.208*(u<14?1:-1);
  const {x,z,a}=anchor;
  obj.position.x=x+distance*Math.cos(a);
  obj.position.z=z-distance*Math.sin(a);
  obj.rotation.y=a+Math.PI*(.5+(u<14?0:1)+turn);
  obj.updateMatrixWorld(true);
}

export function createLife(seed=35,cpu=false){
  const bark=barkMaterial();
  const leaf=leafArt?new T.CanvasTexture(leafArt):foliageMap(seed*19+347,false);
  const bloom=bloomArt?new T.CanvasTexture(bloomArt):foliageMap(seed*19+347,true);
  for(const t of [leaf,bloom]){t.anisotropy=4;t.colorSpace=T.SRGBColorSpace;}
  const cache=new Map(), crowns=[],players=[],costumes=new Map(),branches=[];
  let leafFrame=-1;
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const clothing=new T.MeshLambertMaterial({vertexColors:true,map:weave(),side:T.DoubleSide});
  const shadowMaterial=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:ambientMap(),polygonOffset:true,polygonOffsetFactor:-1});
  const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  let treeShade,personShade;
  if(cpu){
    treeShade=new T.Mesh(plane,shadeMap('tree',seed*13+945));
    treeShade.scale.set(13.05,1,5.42);
    treeShade.userData.isCanopy=true;
    personShade=new T.Mesh(plane,shadeMap('person',seed));
    personShade.scale.set(3.85,1,1.23);
  }
  function instance(kind,index,waiting=false,walk=false){
    const n=kind==='person'||kind==='cook'||kind==='grill'?24:kind==='tree'?9:4;
    const id=Math.abs(Math.trunc(index||0))%n,key=kind+id+(waiting?'w':walk?'s':'');
    if(!cache.has(key)){
      const group=new T.Group();
      const rng=random(seed*73+id*41711),m=model(kind==='tree'&&!!bark);
      const shadow=new T.Mesh(plane,shadowMaterial);
      shadow.position.y=.014;
      if(kind==='person'||kind==='cook'||kind==='grill') {
        const cook=kind==='cook'||kind==='grill';
        const height=makePedestrian(m,id,waiting,rng,walk,cook,kind==='grill');
        m.parts.cook=cook;
        group.scale.setScalar(cook?1:height);
        m.parts.height=group.scale.y;
        shadow.scale.set(1.18,1,.74);
      } else if(kind==='vendor') {
        makePedestrian(m,3+id*5,false,rng,false,true);
        m.offset(id%2?.381:-.381,0,-.698);
        makeVendor(m,id,rng);
        shadow.scale.set(3.7,1,2.19);
      } else {
        // A few purple jacarandas between evergreen street trees.
        const flavour=id===4?1:id%3===0?2:0;
        crowns[flavour]??=crownMaterial(flavour,leaf,bloom,cpu);
        const canopy=makeTree(m,rng,crowns[flavour]);
        group.add(canopy);
        if(!cpu){
          const p=canopy.geometry.attributes.position;
          p.setUsage(T.DynamicDrawUsage);
          branches.push({p,rest:p.array.slice(),phase:id*.824});
        }
        group.scale.setScalar(.915+rng()*.36);
        shadow.scale.set(2.24,1,2.42);
      }
      const wood=kind==='tree'&&bark;
      const solid=m.mesh(wood||(kind!=='tree'?clothing:material));
      if(kind==='vendor'){
        const v=solid.geometry.attributes.position,uv=[];
        for(let k=0;k<v.count;k++)uv.push(.6*v.getX(k)+.32*v.getZ(k),v.getY(k));
        solid.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      }
      if(kind==='person'||kind==='cook'||kind==='grill'){solid.geometry.userData.head=m.parts.sections.find(s=>s[0]==='head')[1];drape(solid,id)}
      if(wood)unwrapBark(solid);
      if(m.parts){
        const near=rig(solid.geometry,m.parts);
        const far=kind==='vendor'?near:distantPerson(m.parts,clothing);
        costumes.set(key,{near,far});
      }
      group.add(solid,shadow);
      cache.set(key,group);
    }
    const obj=cache.get(key).clone();
    if(cpu&&kind!=='vendor')putShade(obj,kind==='tree'?treeShade:personShade);
    if(kind!=='tree'){
      const {near,far}=costumes.get(key);
      players.push({obj,solid:obj.children[0],near,far,id,walk,anchor:null,ready:false});
    }
    return obj;
  }
  // A stop passenger has an independent pose buffer. Caller controls path
  // and heading (+Z forward) and can reuse or dispose it after each journey.
  // One 2π cycle covers 1.208 m. Position the group origin on the foot plane.
  function rider(index){
    const obj=instance('person',index,false,true);
    const {solid,near}=players.pop();
    const geometry=near.geometry.clone(),pose=rig(geometry,near.parts);
    pose.rest=near.rest;
    solid.geometry=geometry;
    const contact=obj.children[1],cast=cpu?obj.children[2]:null;
    let frame=0;
    obj.userData.pose=(phase=0,intensity=0,reach=0,stoop=0,hail=0,entry=null)=>{
      const bend=sat(stoop);
      poseAt(pose,phase/TAU,++frame,phase/TAU,cpu,sat(intensity),sat(reach),bend,sat(hail),entry);
      const sitting=!!entry?.seated;
      if(!cpu&&(reach||bend||hail||sitting||frame===1))geometry.computeVertexNormals();
      contact.visible=!entry?.inside&&!sitting;
      solid.castShadow=contact.visible;
      contact.scale.set(1.13,1,.74+.29*sat(intensity));
      if(cast)cast.visible=contact.visible&&bend<.25;
    };
    obj.userData.dispose=()=>geometry.dispose();
    obj.userData.pose();
    return obj;
  }
  const occupants=new Map();
  function seated(index,target){
    const id=Math.abs(index)%24,key=id+(target.small?24:0);
    if(!occupants.has(key)){
      // Reuse the same rig and colours as the near actor. Keep only the
      // low detail geometry once behind the moving taxi's tinted windows.
      if(!costumes.has('person'+id+'s')){
        instance('person',id,false,true);players.pop();
      }
      const {far}=costumes.get('person'+id+'s');
      const geo=far.geometry.clone(),pose=rig(geo,far.parts);
      pose.rest=far.rest;
      poseAt(pose,0,0,0,cpu,0,0,0,0,{seated:1,hip:target.hip-target.floor,small:target.small});
      geo.scale(far.parts.height,far.parts.height,far.parts.height);
      occupants.set(key,geo);
    }
    return occupants.get(key);
  }
  function update(time,p,waiting,exiting){
    const frame=Math.floor(time*(cpu?15:36));
    if(!cpu&&frame!==leafFrame){moveLeaves(branches,time);leafFrame=frame}
    const threshold=cpu?24:52;
    let count=0;
    for(let i=0;i<players.length;i++){
      const record=players[i],{obj,solid,near,far,id,walk}=record;
      const host=obj.parent;
      if(!host)continue; // Stop passengers who were removed after boarding.
      players[count++]=record;
      if(!host.visible||!obj.visible)continue;
      if(!record.anchor)record.anchor={x:obj.position.x,z:obj.position.z,a:obj.rotation.y};
      const active=host===waiting||host===exiting;
      const location=active?obj.position:record.anchor;
      const dx=location.x-p.x,dz=location.z-p.z,d2=dx*dx+dz*dz;
      const tight=d2<threshold*threshold;
      const selected=tight?near:far;
      solid.geometry=selected.geometry;
      if(!tight&&!walk)continue;
      const cycle=walk?(time*(.89+.045*(id%6))+id*3.638):0;
      if(walk)followPavement(record,cycle);
      poseAt(selected,time,frame,cycle,cpu);
    }
    players.length=count;
  }
  return {
    update,rider,seated,
    person:(index,waiting=false)=>instance('person',index,waiting),
    walker:index=>instance('person',index,false,true),
    vendor:index=>instance('vendor',index),
    cook:(index,grill=false)=>instance(grill?'grill':'cook',index),
    tree:index=>instance('tree',index)
  };
}
