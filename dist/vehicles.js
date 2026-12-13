import {printGP,plateNumbers} from './fleet-plates.js'
import {compactFile} from './device.js'
// Original metre-scale models. Front is -Z, wheel contact at Y=0.
// Each traffic type shares geometry, liveries and materials across the fleet.
import * as THREE from './three.module.js';

const shapes=new Map(), paints=new Map(), materials={}, colours=new Map();
const Y=[0,1,0], Z=[0,0,1], FRONT=[0,0,-1];
const WHITE=0xffffff, STEEL=0x848c92, SILVER=0xc8cdd2, TRIM=0x1f2228, BLACK=0x0f1115, RUBBER=0x26282b;
const mix=(a,b,t)=>a+(b-a)*t;
function rgb(hex) {
  if(!colours.has(hex)) colours.set(hex,new THREE.Color(hex).toArray());
  return colours.get(hex);
}
function normal(a,b,c) {
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
  const i=y*w-z*v,j=z*u-x*w,k=x*v-y*u,l=Math.hypot(i,j,k)||1;
  return [i/l,j/l,k/l];
}
function dot(a,b) {return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
class Batch {
  constructor() {this.p=[];this.n=[];this.c=[];this.idx=[];this.uv=[]}
  quad(a,b,c,d,face,col,ns=null,tex=null) {
    const n=normal(a,b,c),i=this.p.length/3,invert=dot(n,face)<0;
    if (invert) this.idx.push(i,i+2,i+1,i,i+3,i+2);
    else this.idx.push(i,i+1,i+2,i,i+2,i+3);
    this.p.push(...a,...b,...c,...d);
    if(ns) this.n.push(...ns[0],...ns[1],...ns[2],...ns[3]);
    else {
      const N=invert?[-n[0],-n[1],-n[2]]:n;
      this.n.push(...N,...N,...N,...N);
    }
    const C=rgb(col);
    this.c.push(...C,...C,...C,...C);
    if(tex) this.uv.push(...tex);
  }
  // axis-aligned detail
  box(x,y,z,w,h,l,col) {
    let a=x-w/2,b=x+w/2,c=y-h/2,d=y+h/2,e=z-l/2,f=z+l/2;
    for(const s of [-1,1]) {
      let i=s>0?b:a,j=s>0?d:c,k=s>0?f:e;
      this.quad([i,c,e],[i,c,f],[i,d,f],[i,d,e],[s,0,0],col);
      this.quad([a,j,e],[a,j,f],[b,j,f],[b,j,e],[0,s,0],col);
      this.quad([a,c,k],[a,d,k],[b,d,k],[b,c,k],[0,0,s],col);
    }
  }
  // Flat strips and concentric ellipses on vertical front / back planes
  band(x0,y0,x1,y1,z,w,col) {
    const l=Math.hypot(x1-x0,y1-y0)||1, dx=(y1-y0)*w*.5/l,dy=(x1-x0)*w*.5/l;
    this.quad([x0+dx,y0-dy,z],[x0-dx,y0+dy,z],[x1-dx,y1+dy,z],[x1+dx,y1-dy,z],[0,0,Math.sign(z)],col);
  }
  ellipse(x,y,z,w,h,r,col,count=22) {
    const p=(i,k)=>[x+Math.cos(i*2*Math.PI/count)*w*k,y+Math.sin(i*2*Math.PI/count)*h*k,z];
    for(let i=0;i<count;i++) this.quad(p(i,1),p(i+1,1),p(i+1,r),p(i,r),[0,0,Math.sign(z)],col);
  }
  geometry(){
    const g=new THREE.BufferGeometry();
    for(const [k,a] of [['position',this.p],['color',this.c],['normal',this.n],['uv',this.uv]]) {
      if(a.length) g.setAttribute(k,new THREE.Float32BufferAttribute(a,k==='uv'?2:3));
    }
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

// Texture loading is optional. The sculpted, vertex-painted vehicle models
// remain available if decoding a texture is unsupported on the device.
let photos,loading;
const city={value:null},localCity={value:null},tints=new Map();
export function setVehicleEnvironment(panoramaTex,cubeTex=null){
  city.value=panoramaTex;localCity.value=cubeTex;
}
export async function preloadVehicles(loader=async path=>{
  const img=new Image();img.src=compactFile(path);await img.decode();return img;
}){
  loading??=Promise.all(['quantum.webp','quantum-side.webp','quantum-fleet.webp'].map(async path=>loader(path)))
    .then(([rear,side,fleet])=>{photos={rear,side,fleet}})
    .catch(()=>{photos=null});
  await loading;
}
const textureCache=new WeakMap();
function imageMaterial(image,glass=false){
  let t=textureCache.get(image);
  if(!t){
    t=new THREE.Texture(image);
    t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.needsUpdate=true;
    textureCache.set(image,t);
  }
  const m=new THREE.MeshPhongMaterial({map:t,vertexColors:true,shininess:76,specular:glass?0x5c5f68:0x24252b});
  m.name=glass?'face-glass':'face-paint';return reflect(m,glass,true);
}
// Only desaturated body panels are tinted. Number plates, lamps, glazing,
// chrome and the grille keep their original finish.
function fleetMaterial(hex){
  if(tints.has(hex))return tints.get(hex);
  const max=Math.max(hex>>16,hex>>8&255,hex&255);
  if((hex>>16)>225&&(hex>>8&255)>225&&(hex&255)>225)return materials.front;
  const c=document.createElement('canvas');c.width=768;c.height=512;
  const ctx=c.getContext('2d');ctx.drawImage(photos.fleet,0,0,768,512);
  const image=ctx.getImageData(0,0,768,512),p=image.data;
  const tint=[hex>>16,hex>>8&255,hex&255].map(v=>v/240);
  for(let y=0;y<512;y++)for(let x=0;x<768;x++){
    let j=(y*768+x)*4,r=p[j],g=p[j+1],b=p[j+2],lum=(r+g+b)/3;
    let a=x%256,v=y%256,u=Math.abs(a-128),n=(x>>8)+3*(y>>8);
    if(lum<66||Math.max(r,g,b)-Math.min(r,g,b)>55)continue;
    if(n===0&&((v>=136&&v<162&&u<113)||(v>172&&v<195&&u<47)))continue;
    if(n===1&&((v>=94&&v<145&&u<112)||(v>155&&v<179&&u<43)))continue;
    if(n===3&&((v>=100&&v<134&&u>83)||(v>168&&v<192&&u<47)))continue;
    if(n===4&&((v>=78&&v<130&&u>95)||v>=143))continue;
    if(n===5&&((v>=100&&v<125&&u>55)||(v>119&&v<144&&u<47)))continue;
    const weight=Math.min(1,(lum-66)/60),sheen=Math.max(0,lum-216)*(.95-max/275);
    for(let i=0;i<3;i++)p[j+i]=p[j+i]*(1-weight+weight*tint[i])+sheen;
  }
  ctx.putImageData(image,0,0);
  const m=imageMaterial(c);tints.set(hex,m);return m;
}
function reflect(mat,glass,photo=false){
  if(!photo)mat.name=glass?'window-glass':'body-paint';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.cityPano=city;
    shader.uniforms.cityProbe=localCity;
    const uniforms=(city.value?'uniform sampler2D cityPano;\n':'')+(localCity.value?'uniform samplerCube cityProbe;\n':'');
    shader.fragmentShader=uniforms+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 wr = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
      float edge = 1.0 - clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      vec3 envCol = mix(vec3(.045,.054,.068),vec3(.38,.56,.78),smoothstep(.01,.55,wr.y));
      ${city.value?'envCol = texture2D(cityPano, equirectUv(normalize(wr))).rgb;':''}
      ${localCity.value?'envCol = mix(envCol, textureCube(cityProbe,wr).rgb, .68);':''}
      envCol += vec3(1.,.86,.72)*pow(max(dot(wr,normalize(vec3(-162.,90.,28.))),0.),94.)*1.9;
      ${glass ?
        (photo?'outgoingLight = outgoingLight*.56 + envCol*vec3(.84,.94,1.)*(.154 + .39*pow(edge,2.5));':
        'outgoingLight = outgoingLight*.36 + envCol*vec3(.82,.92,1.)*(.163 + .43*pow(edge,2.5));') :
        'outgoingLight = outgoingLight*(.94-.23*edge) + envCol*(.063 + .47*pow(edge,3.5));'}
      #include <opaque_fragment>
    `);
  };
  mat.customProgramCacheKey=()=>mat.name+'-'+Number(!!city.value)+'-'+Number(!!localCity.value);
  return mat;
}
function stickers() {
  const a=document.createElement('canvas');
  a.width=1024;a.height=512;
  const ctx=a.getContext('2d');
  const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
  function text(t,x,y,size,c,max=480) {
    ctx.font='bold '+size+'px Arial, sans-serif'; ctx.fillStyle=c;ctx.textAlign='center';
    ctx.fillText(t,x,y,max);
  }
  text('Q U A N T U M',220,312,54,'#24313b',430);
  text("Ses’fikile",217,380,66,'#38424e',430);
  for(const [r,c] of [[116,'#eeeeea'],[108,'#ac1914'],[88,'#fcfcfa']]){
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(876,386,r,0,Math.PI*2);ctx.fill();
  }
  text('100',876,421,105,'#0a0c11',168);
  // Window decal with a simplified local flag
  for(let i=0;i<2;i++){
    const y=408+i*47;rect(0,y,187,47,i?'#122982':'#de2d25');
  }
  const poly=(c,pts)=>{ctx.fillStyle=c;ctx.beginPath();for(const p of pts)ctx.lineTo(...p);ctx.fill()};
  poly('#fff',[[14,408],[84,438],[187,438],[187,472],[84,472],[14,502],[0,502],[0,408]]);
  poly('#047c4e',[[0,408],[83,443],[187,443],[187,467],[83,467],[0,502]]);
  poly('#ffbd16',[[0,418],[69,455],[0,492]]);
  poly('#121313',[[0,426],[54,455],[0,484]]);
  text('JOZI',298,492,92,'white',192);
  const tex=new THREE.CanvasTexture(a);
  tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}
// A single atlas supports a whole rush-hour fleet. The signs on each pair of
// bumpers share a registration but keep independent UVs and headlight shading.
let nextRegistration=0;
const registrations=[];
function plates(){
  const atlas=document.createElement('canvas'), c=atlas.getContext('2d');
  atlas.width=2048;atlas.height=2048;
  const letters='BCDFGHJKLMNPRSTVWXYZ';
  const pair=n=>letters[Math.floor(n/letters.length)%letters.length]+letters[n%letters.length];
  c.textAlign='center';
  for(let n=0;n<256;n++){
    const x=n%8*256, y=(n>>3)*64;
    const reg=plateNumbers[n]??pair(n*137+98)+' '+String((n*57+21)%100).padStart(2,'0')+' '+pair(n*227+111);
    registrations.push(reg+' GP');
    c.save();c.translate(x,y);
    printGP(c,reg)
    c.restore();
  }
  const tex=new THREE.CanvasTexture(atlas);
  tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  return new THREE.MeshPhongMaterial({map:tex,color:0xe7e8ea,specular:0x050608,shininess:50});
}
function registrationMesh(positions,n){
  const g=new Batch();
  const u=(n%8*256+2)/2048, v=1-((n>>3)*64+2)/2048;
  for(const [x,y,z,w,h] of positions){
    const s=Math.sign(z),a=x-s*w/2,b=x+s*w/2;
    g.quad([a,y-h/2,z],[b,y-h/2,z],[b,y+h/2,z],[a,y+h/2,z],[0,0,s],WHITE,null,
      [u,v-60/2048,u+252/2048,v-60/2048,u+252/2048,v,u,v]);
  }
  return g.geometry();
}

function init() {
  if(materials.trim)return;
  const phong=(opts={})=>new THREE.MeshPhongMaterial({vertexColors:true,specular:0x242426,shininess:38,...opts});
  materials.trim=phong();
  materials.plates=plates();
  if(photos){
    materials.front=imageMaterial(photos.fleet);

    materials.rear=imageMaterial(photos.rear);
    materials.side=imageMaterial(photos.side);
    materials.side.alphaTest=materials.rear.alphaTest=.52
    const glazing=(opacity,colour)=>{
      const m=reflect(phong({transparent:true,opacity,depthWrite:false,
        shininess:170,specular:0x343c40,color:colour}),true)
      m.name='QuantumGlass';return m
    }
    materials.windshield=glazing(.63,0xc3d1d5)
    materials.privacy=glazing(.67,0x91a3a9)
    materials.inward=phong({transparent:true,opacity:.61,depthWrite:false,shininess:12,specular:0x080808})
    materials.interior=phong({shininess:39,specular:0x101114})
    materials.windowFront=imageMaterial(photos.fleet,true);
    materials.brakeGlow=new THREE.MeshBasicMaterial({color:0xffffff,vertexColors:true,transparent:true,opacity:.72,depthWrite:false});
  }
  materials.glass=reflect(phong({specular:0x545b61,shininess:156}),true);
  materials.labels=new THREE.MeshLambertMaterial({map:stickers(),color:0xeceef2,alphaTest:.44});
  materials.tail=phong({emissive:0x410401});
  materials.stop=phong({emissive:0xff1004,emissiveIntensity:1.12});
  materials.indicator=phong({emissive:0xff7100,emissiveIntensity:1.82});
}

function build(kind,hero) {
  const taxi=kind==='taxi', hatch=kind==='hatch', sedan=kind==='sedan', pickup=kind==='bakkie', suv=kind==='suv';
  // half width, half length, roof, belt, wheel radius, wheelbase/2
  const [W,L,H,S,R,A]=({
    taxi:[.94,2.69,2.285,1.245,.347,1.555],
    hatch:[.866,2.022,1.46,.92,.302,1.28],
    sedan:[.889,2.31,1.465,.923,.317,1.352],
    bakkie:[.931,2.636,1.833,1.148,.387,1.555],
    suv:[.928,2.324,1.718,1.064,.355,1.394]
  })[kind];
  const paint=new Batch(),trim=new Batch(),glass=new Batch(),tail=new Batch(),labels=new Batch(),flash=new Batch();
  const positions=[];
  function plateMount(x,y,z,w,h){
    const s=Math.sign(z);
    trim.box(x,y,z-.01*s,w+.008,h+.007,.018,0x181c24);
    positions.push([x,y,z,w,h]);
  }
  const rad=taxi?.153:.198, slices=hero?8:4;
  // Body cross sections [height, half width, front, rear, corner radius]
  function ring([y,w,f,b,r]){
    const points=[];
    for(const [sx,sz,start] of [[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]]) {
      for(let i=0;i<=slices;i++){
        const t=(start+i/slices)*Math.PI/2, nx=Math.cos(t),nz=Math.sin(t);
        points.push({p:[sx*(w-r)+nx*r,y,(sz===1?b:f)+r*(nz-sz)],n:[nx,0,nz]});
      }
    }
    return points;
  }
  // Each texture section follows the actual compound curves of the panel.
  // UVs are calibrated independently at the rear seam, glass and roof lip.
  const mapped=!!(photos&&materials.front),details={},skin=new Batch();
  const batch=name=>details[name]??=new Batch();
  // Rounded moulded ABS shell and recessed reflective mirror face.
  function mirror(s,x,y,z,w,h){
    const count=hero?20:8;
    trim.box(s*(x-.095),y-h*.54,z,.181,.041,.073,0x191b1d);
    const p=(i,r,d)=>{
      const angle=(i+.5)*Math.PI*2/count;
      const curve=q=>Math.sign(q)*Math.pow(Math.abs(q),.54);
      const u=curve(Math.cos(angle)),v=curve(Math.sin(angle));
      return [s*(x+r*(w*.5*u+.006*v)),y+h*r*.5*v,z+d-.018*r*u];
    };
    const rings=hero?[[.01,-.085],[.58,-.078],[.888,-.058],[1,-.013],[.995,.043],[.925,.054],[.853,.053]]:
      [[0,-.078],[.891,-.059],[1,.038],[.84,.05]];
    for(let k=1;k<rings.length;k++){
      const [r,d]=rings[k-1],[t,e]=rings[k];
      for(let i=0;i<count;i++){
        const a=(i+1)*2*Math.PI/count,normal=[s*Math.cos(a),Math.sin(a),Math.sign(r-t)];
        const col=(k===rings.length-1)?0x151719:(k===1?0x292b30:0x222429);
        trim.quad(p(i,r,d),p(i+1,r,d),p(i+1,t,e),p(i,t,e),normal,col);
      }
    }
    const [r,d]=rings.at(-1);
    for(let i=0;i<count;i++){
      const a=p(i,r,d),b=p(i+1,r,d),c=p(i,0,d+.005);
      const n=pt=>[(pt[0]-s*x)*1.12+.15*s,(pt[1]-y)*.88+.046,.98];
      glass.quad(a,b,c,c,Z,0x7d8d99,[n(a),n(b),n(c),n(c)]);
    }
  }
  function quantum(){
    // H200 high-roof South African Hiace Ses’fikile. Cross-sections in m.
    // y, half width, extremities, radius, nose/tail crown, panel tint.
    const rows=[
      [.266,.881,-2.611,2.611,.192,.043,.021,0xadacad],
      [.281,.915,-2.661,2.667,.189,.047,.026,0xbec1c7],
      [.319,.931,-2.680,2.685,.177,.042,.018,0xf1f1f1],
      [.368,.937,-2.683,2.69,.17,.045,.018],
      [.431,.94,-2.681,2.688,.169,.043,.018],
      [.487,.94,-2.681,2.685,.169,.042,.017],
      [.509,.936,-2.681,2.676,.165,.042,.016],
      [.521,.932,-2.679,2.645,.159,.043,.011],
      [.564,.936,-2.674,2.651,.157,.044,.012],
      [.593,.936,-2.653,2.652,.153,.045,.013],
      [.658,.939,-2.647,2.659,.152,.041,.013],
      [.745,.94,-2.638,2.664,.151,.042,.015],
      [.766,.94,-2.602,2.664,.15,.041,.014],
      [.817,.939,-2.612,2.664,.147,.036,.014],
      [.868,.939,-2.608,2.664,.147,.036,.014],
      [.884,.939,-2.614,2.665,.147,.037,.014],
      [.932,.94,-2.618,2.667,.146,.039,.014],
      [.96,.94,-2.613,2.668,.146,.04,.014],
      [1.032,.94,-2.615,2.667,.144,.047,.015],
      [1.056,.939,-2.614,2.667,.141,.048,.015],
      [1.103,.937,-2.609,2.667,.14,.053,.015],
      [1.129,.936,-2.607,2.667,.138,.058,.015],
      [1.143,.937,-2.606,2.665,.138,.059,.014],
      [1.229,.936,-2.581,2.662,.136,.065,.015],
      [1.289,.935,-2.552,2.659,.135,.068,.015],
      [1.35,.931,-2.513,2.655,.133,.072,.016],
      [1.407,.929,-2.47,2.653,.13,.076,.016],
      [1.582,.919,-2.349,2.64,.122,.076,.022],
      [1.738,.903,-2.235,2.621,.121,.071,.026],
      [1.86,.888,-2.147,2.603,.123,.068,.027],
      [1.93,.876,-2.094,2.591,.127,.064,.026],
      [1.994,.868,-2.035,2.58,.129,.066,.026],
      [2.069,.857,-1.952,2.559,.131,.074,.025],
      [2.12,.85,-1.886,2.538,.131,.077,.026],
      [2.166,.838,-1.814,2.517,.135,.083,.027],
      [2.22,.816,-1.696,2.482,.141,.094,.024],
      [2.257,.775,-1.531,2.424,.153,.101,.022],
      [2.274,.713,-1.326,2.31,.16,.09,.021],
      [2.277,.61,-1.164,2.13,.16,.083,.02]
    ]
    const rootSection=(r,u,end)=>{
      const [h,w,a,b,rad,fc,bc]=r
      const crown=end===1?bc:fc,z=(end===1?b:a)
      const m=w-rad
      const t=Math.abs(u)>1?(Math.abs(u)-1)*Math.PI*.5:0
      const n=Math.sign(u),x=Math.abs(u)>1?n*(m+rad*Math.sin(t)):m*u
      return [x,h,z-end*(crown*(x/m)**2+rad*(1-Math.cos(t)))]
    }
    const profile=(y)=>{
      const index=Math.max(1,rows.findIndex(r=>r[0]>=y)),l=rows[index-1],r=rows[index]
      return l.map((x,i)=>mix(x,r[i],(y-l[0])/(r[0]-l[0])))
    }
    const xAt=y=>profile(y)[1]
    const zAt=(x,y,end,offset=0)=>{
      const r=profile(y),w=r[1]-r[4],t=Math.abs(x)<=w?x/w:Math.sign(x)*(1+Math.asin(Math.min(1,(Math.abs(x)-w)/r[4]))*2/Math.PI)
      return rootSection(r,t,end)[2]+offset*end
    }
    const tangent=(v)=>{
      const l=Math.hypot(...v)||1
      return v.map(x=>x/l)
    }
    const signNormals=(u,r,e,k)=>{
      const hi=Math.min(1,Math.abs(u)),arc=(Math.abs(u)-hi)*Math.PI/2
      const c=Math.cos(arc),n=(e>0?r[6]:r[5])
      const x=(Math.sin(arc)+2*n*hi/(r[1]-r[4])*c)*Math.sign(u),z=e*c
      const slope=(j,i)=>{
        const p=rootSection(j,u,e),q=rootSection(i,u,e)
        return ((p[0]-q[0])*x+(p[2]-q[2])*z)/(q[1]-p[1])
      }
      const y=slope(rows[Math.max(0,k-1)],rows[Math.min(rows.length-1,k+1)])
      return tangent([x,y,z])
    }
    const profiles=hero?rows.map((_,i)=>i):[0,2,5,7,11,12,18,23,25,27,30,34,36,38]
    const spans=hero?[-2,-1.84,-1.66,-1.5,-1.32,-1.16,-1,-.84,-.67,-.47,-.255,0,.255,.47,.67,.84,1,1.16,1.32,1.5,1.66,1.84,2]:[-2,-1.65,-1.31,-1,-.52,0,.52,1,1.31,1.65,2]
    const faceUv=([x,y],e)=>[(x+1.05+(e<0?2.1:0))/4.2,(y-.09)/2.23]
    const sideUv=([x,y,z])=>[(z+2.75)/5.5,((y-.10)/2.22+(x>0?1:0))*.5]
    const cross=(e,k)=>spans.map(u=>({p:rootSection(rows[k],u,e),n:signNormals(u,rows[k],e,k),u}))
    function contour(k){
      const r=rows[k],front=cross(-1,k),rear=cross(1,k)
      function side(s){
        const f=front.at(s>0?-1:0),b=rear.at(s>0?-1:0)
        const list=hero?[-1.175,-.58,.49,1.553]:[-1.17]
        return [f,...list.map(z=>({p:[f.p[0],r[0],z],n:f.n})),b]
      }
      return [front,rear,side(-1),side(1)]
    }
    let a=contour(0)
    for(let j=1;j<profiles.length;j++){
      const k=profiles[j],b=contour(k)
      for(let side=0;side<4;side++){
        const e=side%2?1:-1,profileA=a[side],profileB=b[side]
        const horizontal=side>=2,face=horizontal?[e,0,0]:[0,0,e]
        for(let i=1;i<profileA.length;i++){
          const corners=[profileA[i-1],profileA[i],profileB[i],profileB[i-1]]
          const points=corners.map(d=>d.p),ns=corners.map(d=>d.n)
          const uv=horizontal?sideUv:p=>faceUv(p,e)
          const material=horizontal?'side':'rear'
          batch(material).quad(...points,face,rows[k][7]||WHITE,ns,points.flatMap(uv))
          if(k===profiles.at(-1)){
            const m=[0,2.277,.33]
            paint.quad(points[2],points[3],m,m,Y,0xe1e2e3)
          }
          // Real open apertures use inset glass instead of a city painted on
          // the panel. A view through the windscreen reveals the far panes.
          if(points[2][1]>1.265&&points[0][1]<1.942){
            const inner=corners.map(({p,n})=>[p[0]-n[0]*.007,p[1],p[2]-n[2]*.007])
            const cabin=side===0||(side>=2&&points[1][2]<=-1.17)
            const tint=side===1?0x223042:cabin?(points[2][1]>1.835?0x182d35:0x425563):0x19293b
            batch(cabin?'windshield':'privacy').quad(...inner,face,tint,ns)
            if(hero)batch('inward').quad(...inner,face.map(d=>-d),0x202831)
          }
        }
      }
      a=b
    }
    plateMount(0,.39,-2.69,.528,.119)
    plateMount(0,.886,2.679,.53,.12)
    badge(0,1.139,2.674,.079)
    // Deep handle profile for the hatch, recess surround, and brake LEDs.
    const lip=(x,y,z,w,h,l,col)=>trim.box(x,y,z,w,h,l,col)
    lip(0,1.018,2.668,.784,.053,.025,0x1b1c20)
    lip(0,1.038,2.68,.76,.005,.006,0x56585d)
    lip(0,.988,2.661,.74,.008,.023,0x3a3939)
    const endPatch=(g,e,x1,y1,x2,y2,pad,col,steps=4)=>{
      const pt=(x,y)=>[x,y,zAt(x,y,e,pad)]
      for(let i=0;i<steps;i++){
        const l=mix(x1,x2,i/steps),r=mix(x1,x2,(i+1)/steps)
        g.quad(pt(l,y1),pt(r,y1),pt(r,y2),pt(l,y2),[0,0,e],col)
      }
    }
    endPatch(tail,1,-.105,1.93,.105,1.952,.008,0xff0f06)
    if(hero){
      trim.ellipse(.209,1.019,2.683,.011,.011,0,0x9b9ea1,12)
      trim.band(.204,1.02,.214,1.02,2.685,.003,0x242424)
      endPatch(trim,1,-.791,.517,.791,.523,.011,0x423d3e,6)
      endPatch(trim,1,-.773,.524,.773,.53,.009,0xc2c1bf,6)
      // Grey rubber wiper blades with pivots on the windscreen.
      for(const x of [-.36,.36]){
        const p=(dx,y,pad)=>[x+dx,y,zAt(x+dx,y,-1,pad)]
        const stick=(x1,y1,x2,y2,depth,w,col)=>{
          trim.quad(p(x1,y1,depth),p(x2,y2,depth),p(x2,y2+w,depth),p(x1,y1+w,depth),FRONT,col)
        }
        stick(.253,1.363,.018,1.426,.025,.015,0x191a1d)
        stick(-.262,1.408,.261,1.437,.019,.013,0x161618)
        stick(-.102,1.422,.145,1.437,.024,.009,0x28292e)
        stick(-.084,1.432,.146,1.446,.026,.003,0x848488)
        trim.box(...p(.258,1.37,.019),.036,.018,.041,0x282729)
      }
      // Creases adjacent to the number plate tray and moulded hatch lip.
      for(let s of [-1,1]){
        const crease=(x,y,pad)=>[s*x,y,zAt(x,y,1,pad)]
        trim.quad(crease(.393,.761,.007),crease(.406,.747,.007),crease(.405,.99,.007),crease(.391,.993,.008),Z,s===1?0x99999b:0xc6c6c7)
        trim.quad(crease(.009,.764,.008),crease(.393,.773,.008),crease(.407,.75,.008),crease(.009,.747,.008),Z,0xc9c9cc)
      }
    }
    for(const s of [-1,1]){
      if(!hero)mirror(s,1.045,1.437,-2.142,.242,.238)
      const gasket=(y,z,w,h,t,co)=>trim.box(s*(xAt(y)+t),y,z,.013,h,w,co)
      gasket(1.218,-1.274,.146,.041,.006,0x222228)
      if(s<0){
        gasket(1.205,-1.051,.036,.111,.005,0x202124)
        gasket(1.066,1.217,1.395,.017,.003,0x242424)
        gasket(1.079,1.218,1.401,.012,.004,0xd5d8d9)
      }
      if(hero){
        // Standing seams and four overlapping glass sliders.
        const pillar=(z,y,y2,w,t,c)=>{
          const p=(a,b)=>[s*(xAt(b)+t),b,a]
          for(let i=0;i<5;i++){
            let u=mix(y,y2,i/5),v=mix(y,y2,(i+1)/5)
            trim.quad(p(z-w,u),p(z+w,u),p(z+w,v),p(z-w,v),[s,0,0],c)
          }
        }
        for(let z of [-1.19,.493]){
          if(s>0&&z>0)continue
          pillar(z,1.165,1.916,.0025,.002,0x3e3d3d)
        }
        gasket(1.224,-1.278,.108,.005,.014,0x54565c)
        gasket(2.109,.529,3.53,.015,.004,0xc3c5c6)
        gasket(2.12,.529,3.53,.012,.009,0xe9eae9)
        gasket(.305,.05,2.18,.013,.014,0x9a9c9f)
        gasket(.314,.05,2.18,.006,.017,0xe7e6e6)
        endPatch(flash,1,.819*s,.882,.918*s,.948,.012,0xff9517,9)
        endPatch(flash,-1,.799*s,.856,.921*s,.954,.012,0xffa425,10)
      }
      const lamp=(a,b,col)=>endPatch(tail,1,.819*s,a,.924*s,b,.008,col,hero?9:3)
      lamp(.694,.75,0xef1205);lamp(.978,1.011,0xd51a08)
      lamp(1.012,1.059,0xfc280b);lamp(1.06,1.103,0xf30904)
      endPatch(tail,1,.838*s,1.103,.921*s,1.158,.01,0xd10e09,hero?8:3)
    }
    // Lightly chamfered roof beads, skylight, spare and rolled exhaust tip.
    if(hero){
      for(let i=-3;i<=3;i++){
        const x=i*.163
        for(let j=0;j<3;j++){
          const col=[0xbfc3c6,0xe3e4e3,0xbcbfc3][j],pt=(k,z)=>[x+[-.035,-.025,.025,.035][k],[2.277,2.285,2.285,2.277][k],z]
          for(let [front,rear] of i===0?[[-.85,.916],[1.677,1.92]]:[[-.85,1.92]]){
            paint.quad(pt(j,front),pt(j+1,front),pt(j+1,rear),pt(j,rear),Y,col)
            for(let u of [1,-1]){
              const z=u>0?rear:front
              paint.quad(pt(j,z),pt(j+1,z),[pt(j+1,z)[0],2.277,z+u*.08],[pt(j,z)[0],2.277,z+u*.08],Y,col)
            }
          }
        }
      }
      trim.box(0,2.281,1.283,.238,.007,.477,0x596168)
      trim.box(0,2.283,1.283,.211,.004,.446,0x313941)
      trim.box(0,.242,2.012,.603,.095,.52,0x1a1917)
      for(let j=0;j<16;j++){
        const p=(k,z)=>[.614+.036*Math.cos(k*Math.PI/8),.222+.036*Math.sin(k*Math.PI/8),z]
        trim.quad(p(j,2.428),p(j,2.67),p(j+1,2.67),p(j+1,2.428),[Math.cos((j+.5)*Math.PI/8),Math.sin((j+.5)*Math.PI/8),0],0x3d3a36)
      }
      trim.ellipse(.614,.222,2.668,.036,.036,0,BLACK)
      trim.ellipse(.614,.222,2.67,.036,.036,.905,STEEL)
    }
    // Far windows receive dim light from outside. Seat rows and internal
    // overhead handles use solid 3D meshes to preserve true parallax.
    const cab=batch('interior')
    cab.box(0,.955,.036,1.75,.493,4.7,0x101213)
    cab.box(0,1.991,.341,1.614,.101,4.22,0x37383d)
    cab.box(0,1.943,-1.796,1.49,.051,.301,0x151619)
    // Front and rear window seals cast a narrow rim of shadow inside the cabin.
    if(hero){
      cab.box(0,1.279,2.544,1.55,.059,.129,0x181c23)
      cab.box(0,1.845,2.472,1.55,.099,.112,0x222327)
      for(let s of [-1,1]){
        cab.box(.771*s,1.542,2.416,.094,.71,.135,0x212124)
        cab.box(.842*s,1.28,.484,.087,.082,3.82,0x1c1f23)
      }
    }
    const seat=(x,y,z,w,h,d,col)=>{
      const point=(u,v,r)=>[x+u*w/2,y+v*h/2,z+r*d/2+v*.029]
      const profile=[[-1,-1],[1,-1],[1,.75],[.964,.913],[.863,1],[-.863,1],[-.968,.896],[-1,.738]]
      for(let i=0;i<profile.length;i++){
        let a=profile[i],b=profile[(i+1)%profile.length]
        cab.quad(point(...a,-1),point(...b,-1),point(...b,1),point(...a,1),[b[1]-a[1],a[0]-b[0],0],col)
        for(let r of [-1,1]){
          let o=point(0,0,r*1.1)
          cab.quad(point(...a,r),point(...b,r),o,o,[0,0,r],col)
        }
      }
    }
    for(let z of [-1.257,-.369,.483,1.338,2.139]){
      const driver=z<-1
      if(hero||driver){
        for(let x of driver?[-.505,.515]:[-.485,.352]){
          seat(x,1.315,z,driver?.521:.813,driver?.47:.389,.157,driver?0x817667:0x897a67)
          if(!driver){
            for(let i of [-1,1])seat(x+i*.197,1.584,z+.043,.25,.172,.111,0x8a7e6c)
          }
          if(driver){
            seat(x,1.651,z+.069,.291,.237,.135,0x8d806f)
            for(let s of [-1,1])cab.box(x+s*.075,1.54,z+.052,.013,.1,.013,0xbcc0c0)
          }
        }
      }else cab.box(0,1.327,z,1.66,.322,.098,0x222327)
    }
    cab.box(0,1.245,-2.17,1.65,.168,.449,0x222326)
    cab.box(0,1.343,-2.155,1.44,.029,.347,0x333438)
    cab.box(0,1.794,-2.074,.235,.069,.042,0x1e2023)
    cab.box(0,1.86,-2.051,.028,.082,.044,0x17191f)
    cab.ellipse(.51,1.362,-1.904,.205,.133,.844,0x211f20,hero?24:12)
    // Driver, right-hand steering column and lap belt. Each tapered section
    // uses independent widths/depths, e.g. jaw, brow, hairline and cap.
    const person=(x,z,sections,n=hero?12:6)=>{
      const pt=(a,s)=>[x+s[1]*Math.sin(a*2*Math.PI/n),s[0],z+s[2]*Math.cos(a*2*Math.PI/n)+s[3]]
      for(let i=1;i<sections.length;i++){
        let a=sections[i-1],b=sections[i]
        for(let j=0;j<n;j++){
          let ang=(j+.5)*2*Math.PI/n
          cab.quad(pt(j,a),pt(j+1,a),pt(j+1,b),pt(j,b),[Math.sin(ang),0,Math.cos(ang)],b[4])
        }
      }
    }
    person(.504,-1.554,[
      [1.155,.205,.152,.066],[1.405,.214,.153,.043,0x435065],[1.474,.21,.146,.037,0x526078],
      [1.514,.16,.113,.027,0x616f85],[1.549,.072,.078,.027,0x4b5b6f],[1.552,.064,.058,.026,0x96a2ad],
      [1.584,.054,.06,.024,0x5a3324],[1.589,.035,.107,-.005,0x613927],
      [1.63,.073,.108,-.005,0x754633],[1.706,.091,.111,.004,0x754939],
      [1.754,.087,.103,.008,0x6b4130],[1.762,.099,.124,.004,0x1e2125],
      [1.81,.088,.097,.013,0x20232a],[1.833,.057,.059,.018,0x2a2b32],[1.84,.002,.002,.018,0x2c2d32]])
    if(hero){
      person(.504,-1.699,[[1.759,.105,.112,0],[1.77,.104,.113,0,0x2a2a31],[1.781,.003,.002,.016,0x202632]],10)
      person(.504,-1.662,[[1.654,.023,.03,0],[1.671,.019,.022,0,0x754735],[1.709,.009,.01,.005,0x67422f]],6)
      cab.band(.489,1.636,.519,1.635,-1.672,.004,0x321f1c)
      const points=(a,b,y,z,col)=>cab.quad([a,y,z],[a+.047,y,z],[b+.047,1.48,-1.655],[b,1.48,-1.654],FRONT,col)
      points(.406,.631,1.304,-1.651,0x29282c)
      for(let s of [-1,1]){
        person(.504+s*.086,-1.543,[[1.643,.004,.003,0],[1.674,.016,.019,0,0x723f2f],[1.71,.009,.013,0,0x714431]],6)
        cab.ellipse(.504+s*.032,1.698,-1.662,.016,.003,.23,0x211614,8)
        cab.ellipse(.504+s*.033,1.685,-1.663,.01,.003,.15,0x2e2120,8)
        person(.504+s*.196,-1.621,[[1.246,.08,.073,.031],[1.359,.083,.11,.029,0x435269],[1.438,.072,.12,.036,0x56627b],[1.482,.031,.064,.063,0x495974],[1.49,.02,.022,.081,0x55637c]],7)
        for(let j=0;j<8;j++){
          const p=(u,v)=>[.504+s*(u?.174:.212)+.042*Math.sin(v*Math.PI/4),1.301+.129*u+.043*Math.cos(v*Math.PI/4),-1.668-u*.236]
          cab.quad(p(0,j),p(0,j+1),p(1,j+1),p(1,j),[Math.sin((j+.5)*Math.PI/4),Math.cos((j+.5)*Math.PI/4),0],0x724332)
        }
        person(.504+s*.17,-1.9,[[1.394,.025,.029,0],[1.425,.044,.041,0,0x6a3b2b],[1.456,.036,.038,0,0x814d33],[1.476,.013,.019,0,0x76442d]],7)
      }
    }

    for(let s of [-1,1]){
      cab.box(.838*s,1.489,-1.198,.062,.94,.102,0x26262a)
      cab.box(.793*s,1.838,-1.649,.02,.048,.391,0x555756)
      if(hero){
        cab.box(.797*s,1.878,.542,.017,.046,3.167,0x44444a)
        for(let z of [-.17,.66,1.56]){
          cab.box(.797*s,1.756,z,.012,.012,.133,0x696a6a)
          for(let dz of [-1,1])cab.box(.797*s,1.812,z+dz*.063,.014,.118,.013,0x6f7073)
        }
      }
    }
  }
  function fleetFace(r,k,axis,front){
    const [y,w,f,b,c]=r;
    const type=pickup||suv,centre=front?(type?768:258):(type?767:sedan?1282:256);
    let ranges;
    if(front){
      ranges=type?
        [[378,211],[355,232],[313,232],[307,232],[301,231],[213,227],[206,224],[185,200]]:
        [[442,220],[423,231],[377,232],[371,233],[365,233],[291,232],[284,232],[257,217]];
    }else{
      ranges=type?
        [[873,220],[850,235],[808,235],[800,235],[792,235],[692,228],[683,228],[647,214]]:
        sedan?
        [[922,217],[902,229],[832,233],[826,233],[821,233],[725,218],[717,215],[679,174]]:
        [[937,217],[911,232],[816,237],[809,237],[802,237],[733,219],[726,219],[698,188]];
    }
    let [v,rx]=ranges[k];
    let x=centre+rx*axis[0]/(w-.293*c)*(front?-1:1);
    return [x/1536,1-v/1024];
  }

  function loft(g,rows,col,cap=false) {
    if(mapped&&taxi)return;
    let down=ring(rows[0]);
    for(let k=1;k<rows.length;k++){
      const up=ring(rows[k]);
      const normals=down.map((v,i)=>{
        const p=v.p,q=up[i].p, slope=((p[0]-q[0])*v.n[0]+(p[2]-q[2])*v.n[2])/(q[1]-p[1]||.001);
        const l=Math.hypot(1,slope);
        return [v.n[0]/l,slope/l,v.n[2]/l];
      });
      for(let i=0;i<up.length;i++) {
        const j=(i+1)%up.length,a=normals[i],b=normals[j];
        const front=a[2]+b[2]<0;
        if(mapped&&!taxi&&g===paint&&rows.length===8&&Math.abs(a[2]+b[2])>Math.abs(a[0]+b[0])){
          const uv=(kk,v)=>fleetFace(rows[kk],kk,v,front);
          skin.quad(down[i].p,down[j].p,up[j].p,up[i].p,a,col,[a,b,b,a],[
            ...uv(k-1,down[i].p),...uv(k-1,down[j].p),...uv(k,up[j].p),...uv(k,up[i].p)]);
        }else if(mapped&&!taxi&&g===glass&&Math.abs(a[2]+b[2])>Math.abs(a[0]+b[0])){
          const van=pickup||suv;
          const center=front?(van?766:257):(van?768:sedan?1281:256);
          const [bot,top,rx,rt]=front?(van?[144,62,165,121]:[201,109,181,132]):
            (van?[635,548,156,131]:sedan?[676,596,166,128]:[695,610,181,142]);
          const uv=(r,v,t)=>[(center+(front?-1:1)*(t?rt:rx)*v[0]/(r[1]-.293*r[4]))/1536,1-(t?top:bot)/1024];
          batch('windowFront').quad(down[i].p,down[j].p,up[j].p,up[i].p,a,0xd9e1e2,[a,b,b,a],
            [...uv(rows[k-1],down[i].p,0),...uv(rows[k-1],down[j].p,0),...uv(rows[k],up[j].p,1),...uv(rows[k],up[i].p,1)]);
        }else g.quad(down[i].p,down[j].p,up[j].p,up[i].p,a,col,[a,b,b,a]);
      }
      down=up;
    }
    if(cap) {
      const last=rows.at(-1),p=[0,last[0],(last[2]+last[3])*.5];
      for(let i=0;i<down.length;i++)g.quad(down[i].p,down[(i+1)%down.length].p,p,p,Y,col);
    }
  }
  const base=pickup?.35:suv?.278:taxi?.29:.182;
  trim.box(0,base+.04,0,W*1.84,.125,L*1.83,BLACK);
  if(mapped&&taxi)quantum();
  loft(trim,[[base-.035,W-.082,-L+.106,L-.106,rad],[base+.032,W-.031,-L+.024,L-.024,rad]],TRIM);
  const belt=[S,W-.027,-L+(taxi?.21:.148),L-.054,rad];
  loft(paint,[
    [base+.01,W-.036,-L+.046,L-.046,rad],[base+.077,W-.012,-L,L,rad],
    [base+.202,W-.007,-L,L,rad],[base+.219,W-.02,-L+.019,L-.018,rad],
    [base+.242,W-.015,-L+.025,L-.022,rad],[S-.134,W,-L+.073,L-.032,rad],
    [S-.095,W-.008,-L+.094,L-.035,rad],belt
  ],WHITE,true);
  // Roof lines and cabin. The pick-up has an open bed behind the cab.
  const wf=taxi?belt[2]:-L+(pickup?1.39:suv?1.22:hatch?1.065:1.25);
  const wb=pickup?.813:sedan?L-.655:L-.056;
  const roofRear=pickup?.728:sedan?wb-.625:hatch?wb-.293:suv?wb-.253:wb-.092;
  const roofFront=wf+(taxi?.536:pickup?.486:suv?.666:.733);
  const roofW=W-(taxi?.087:pickup?.13:suv?.13:.183);
  const glassBase=[S+.026,belt[1]-.006,wf,wb,rad];
  const glassTop=[H-(taxi?.213:.112),roofW,roofFront,roofRear,rad*.9];
  loft(trim,[[S,belt[1],wf-.022,wb+.004,rad],glassBase],TRIM);
  loft(glass,[glassBase,glassTop],0x182737);
  loft(trim,[glassTop,[glassTop[0]+.017,roofW-.003,roofFront+.01,roofRear-.003,rad*.9]],BLACK);
  loft(paint,[[glassTop[0]+.014,roofW,roofFront+.005,roofRear-.003,rad*.9],
      [H-.068,roofW-.023,roofFront+.083,roofRear-.043,rad],
      [H-.021,roofW-.069,roofFront+.171,roofRear-.096,rad],
      [H,roofW-.198,roofFront+.261,roofRear-.208,rad]],WHITE,true);
  if(taxi&&hero&&!mapped) {
    for(let i=-3;i<=3;i++)paint.box(i*.19,H+.004,.36,.079,.018,3.58,0xebedef);
    for(const s of [-1,1]) {
      trim.box(s*(roofW-.03),H-.075,.4,.025,.023,4.14,STEEL);
      paint.box(s*(roofW-.016),H-.07,.4,.024,.025,4.13,WHITE);
    }
  }
  if(pickup) {
    trim.box(0,S+.013,1.698,W*1.83,.032,1.59,TRIM);
    for(let i=-5;i<=5;i++)trim.box(i*.125,S+.027,1.677,.04,.011,1.58,BLACK);
    for(const s of [-1,1]){
      trim.box(s*(W-.063),S+.047,1.69,.091,.068,1.76,BLACK);
      trim.box(s*(W-.18),S+.131,.983,.06,.265,.063,SILVER);
    }
    trim.box(0,S+.262,.983,1.52,.068,.063,SILVER);
  }
  const gx=(t)=>mix(glassBase[1],glassTop[1],t);
  const gy=(t)=>mix(glassBase[0],glassTop[0],t);
  const gz=(t,rear=true)=>mix(glassBase[rear?3:2],glassTop[rear?3:2],t);
  function rearGlass(x,y,pad=.005) {
    return [x,y,gz((y-glassBase[0])/(glassTop[0]-glassBase[0]))+pad];
  }
  // Cab framing, door details, mirrors and paintwork
  if(!(taxi&&mapped))for (const sign of [-1,1]) {
    const out=[sign,0,0];
    function sideBar(g,z0,z1,width,col,offset=.008){
      const p=(t,i)=>[sign*(gx(t)+offset),gy(t),mix(z0,z1,t)+width*i];
      g.quad(p(0,-.5),p(0,.5),p(1,.5),p(1,-.5),out,col);
    }
    // Wrap A and D pillars smoothly around the four cabin corners.
    for(const rear of [false,true]){
      const direction=rear?1:-1;
      const f=(k,t)=>{
        const r=rad*(1-.10*t),ang=k*Math.PI/2;
        return [sign*(gx(t)-r+(r+.009)*Math.sin(ang)),gy(t),gz(t,rear)+direction*((r+.009)*Math.cos(ang)-r)];
      };
      for(let i=0;i<slices;i++) {
        const ang=(i+.5)/slices*Math.PI/2;
        const n=[sign*Math.sin(ang),0,direction*Math.cos(ang)];
        paint.quad(f(i/slices,0),f((i+1)/slices,0),f((i+1)/slices,1),f(i/slices,1),n,WHITE);
      }
      sideBar(trim,gz(0,rear)-direction*(rad+.018),gz(1,rear)-direction*(rad*.90+.018),.047,BLACK);
      if(rear){
        const w=taxi?.057:pickup?.08:.123;
        sideBar(paint,wb-rad-w*.47,roofRear-rad*.9-w*.47,w,WHITE,.012);
      }
    }
    const first=taxi?-1.009:pickup?.048:-.099;
    sideBar(trim,first,first+.087,.118,TRIM);
    if(taxi) {
      sideBar(paint,first,first+.087,.064,WHITE,.012);
      for(const z of [.14,1.303])sideBar(trim,z,z,.065,BLACK);
      sideBar(trim,2.068,2.06,.031,BLACK);
      if(hero) {
        for(const z of [-.498,.685,1.707])sideBar(trim,z,z,.016,STEEL);
        for (const t of [.005,.969]) {
          const p=(j,z)=>[sign*(gx(j)+.011),gy(j),z];
          trim.quad(p(t,gz(t,false)+rad),p(t,gz(t,true)-rad),p(t+.026,gz(t+.026,true)-rad),p(t+.026,gz(t+.026,false)+rad),out,TRIM);
        }
        for(const z of [-.498,.685,1.707])trim.box(sign*(gx(.272)+.021),gy(.272),z,.017,.073,.034,TRIM);
      }
    }else if(!pickup){
      sideBar(trim,wb-(sedan?.623:.577),roofRear-.251,.087,BLACK);
    }
    const d=taxi?1.38:pickup?.723:sedan?1.012:1.153;
    for(const z of [first,d]) {
      trim.box(sign*(W+.001),S-.271,z,.007,.364,.009,0x4d5359);
      trim.box(sign*(W-.002),S-.082,z,.008,.136,.009,0x4d5359);
      if(hero)trim.box(sign*(W-.009),.55,z,.008,.50,.009,0x555b61);
      trim.box(sign*(W+.011),S-(taxi?.087:.17),z-.165,.028,.058,.195,TRIM);
      trim.box(sign*(W+.027),S-(taxi?.078:.161),z-.166,.022,.027,.163,taxi?0x555a61:SILVER);
    }
    trim.box(sign*(W-.001),base+.057,0,.039,.049,A*2-.725,TRIM);
    const mz=wf+(taxi?.203:.216), my=S+.155;
    mirror(sign,W+.12,my,mz,taxi?.178:.206,taxi?.228:.133);

    if(taxi) {
      // Retroreflective side tape and the flag motif on the sliding door.
      function stripe(g,points,col,offset=.008) {
        for(let i=1;i<points.length;i++){
          const [a,b,c]=points[i-1],[d,e,f]=points[i];
          g.quad([sign*(W+offset),b,a],[sign*(W+offset),c,a],[sign*(W+offset),f,d],[sign*(W+offset),e,d],out,col);
        }
      }
      stripe(trim,[[-2.43,1.015,1.104],[2.46,1.015,1.104]],0xb87b12);
      stripe(trim,[[-2.43,1.02,1.099],[2.46,1.02,1.099]],0xffc21a,.009);
      // The wide leading V breaks into three flowing bands above the wheel.
      const flag=(p,col,shift=0)=>stripe(trim,p,col,.012+shift*.001);
      const edge=[], count=hero?44:11;
      for(let i=0;i<=count;i++){
        const t=i/count, z=-2.43+3.86*t;
        const y=.777+.077*Math.sin(t*11.5-4.53)*Math.sin(Math.PI*t)+.045*t;
        const h=.193*(1-t)+.013*Math.cos(t*4.7);
        edge.push([z,y,h]);
      }
      const band=(a,b)=>edge.map(([z,y,h])=>[z,y+a*h,y+b*h]);
      flag(band(-1,1),0xf9f9f6);
      flag(band(.423,1),0xd72017,1);
      flag(band(-1,-.435),0x112e80,1);
      flag(band(-.295,.299),0x008250,1);
      flag([[-2.43,.574,.981],[-2.277,.574,.981],[-1.819,.742,.865],[-1.712,.768,.84]],0x008250,2);
      flag([[-2.43,.603,.951],[-1.917,.779,.782]],0xffc206,3);
      flag([[-2.43,.631,.921],[-1.991,.779,.781]],0x14171a,4);
      if(hero) {
        trim.box(sign*(W+.012),.933,1.594,.018,.021,1.646,0x7a8087);
        trim.box(sign*(W+.021),.923,1.594,.022,.008,1.646,WHITE);
        trim.box(sign*(W+.024),.434,0,.043,.019,2.327,STEEL);
      }
    }
  }

  function decal(points,u,v,w,h,face=Z) {
    const a=u/1024,b=(u+w)/1024,c=1-v/512,d=1-(v+h)/512;
    labels.quad(...points,face,WHITE,null,[a,d,b,d,b,c,a,c]);
  }
  function plaque(x,y,z,w,h,u,v,cw,ch) {
    const s=z<0?-1:1;
    decal([[x-s*w/2,y-h/2,z],[x+s*w/2,y-h/2,z],[x+s*w/2,y+h/2,z],[x-s*w/2,y+h/2,z]],u,v,cw,ch,[0,0,s]);
  }
  function glassDecal(x,y,w,h,u,v,cw,ch) {
    decal([rearGlass(x-w/2,y-h/2,.013),rearGlass(x+w/2,y-h/2,.013),rearGlass(x+w/2,y+h/2,.013),rearGlass(x-w/2,y+h/2,.013)],u,v,cw,ch);
  }
  function badge(x,y,z,w) {
    const dz=Math.sign(z)*.002;
    trim.ellipse(x,y,z,w,w*.657,0,TRIM,hero?28:12);
    trim.ellipse(x,y,z+dz,w*.96,w*.62,.81,SILVER,hero?28:12);
    if(hero||taxi) {
      trim.ellipse(x,y,z+dz*2,w*.243,w*.571,.605,WHITE,hero?18:8);
      trim.ellipse(x,y+w*.221,z+dz*3,w*.704,w*.275,.704,0xe2e8ee,hero?20:8);
    }else trim.ellipse(x,y,z+dz*2,w*.505,w*.33,.55,WHITE,8);
  }
  function plate(y,z) {
    trim.box(0,y,z,.546,.154,.046,TRIM);
    positions.push([0,y,z+.024*Math.sign(z),.52,.13]);
  }
  // Rear hatch, handle, plate recess and lamps
  if(mapped){
    if(!taxi){
      const high=pickup||suv;
      plateMount(high?0:-.018,base+(high?.121:.232),-L-.009,high?.606:.652,.148);
      plateMount(0,sedan?.602:base+(high?.134:.136),L+(sedan?-.011:.007),high?.605:.646,high?.137:sedan?.157:.124);
      for(const s of [-1,1]){
        const y=pickup?S-.214:suv?S-.187:S-.157;
        tail.box(s*(W-(pickup||suv?.142:sedan?.25:.151)),y,L-.023,pickup||suv?.092:sedan?.288:.164,pickup||suv?.119:.053,.014,0xf12c20);
        if(suv){
          trim.box(s*.562,H+.018,.484,.049,.036,1.839,TRIM);
          for(const z of [-.38,1.35])trim.box(s*.562,H-.012,z,.059,.062,.098,TRIM);
        }
        trim.box(s*(W-.079),y,L-.143,.019,.108,.12,0x8f1621);
      }
      if(!sedan&&!pickup) {
        paint.box(0,H-.063,roofRear-.001,1.28,.041,.169,0xdadedf);
        tail.box(0,H-.081,roofRear+.081,.343,.025,.021,0xd82a20);
        trim.band(-.178,S+.044,.356,S+.089,wb-.005,.015,0x1d1f21);
      }
    }
  }else if(taxi) {
    trim.box(0,.532,L-.007,1.582,.012,.021,0x373b3e);
    trim.box(0,.507,L+.001,1.681,.017,.019,STEEL);
    trim.box(0,.321,L-.026,1.583,.058,.026,TRIM);
    trim.box(0,.311,L-.011,1.579,.012,.022,BLACK);
    for(const s of [-1,1]) {
      const x=s*.808;
      // Wrap the lamp housing around each rounded rear quarter.
      const q=(y,off=0)=>[s*.873,y,L+.015+off],r=(y,off=0)=>[s*(.934+off),y,L-.074];
      trim.quad(q(.586),r(.586),r(1.212),q(1.212),Z,0xbe1018);
      trim.quad(q(.788,.002),r(.788,.002),r(.95,.002),q(.95,.002),Z,0xffbb51);
      trim.box(x,.883,L-.028,.028,.689,.043,TRIM);
      trim.box(x,.895,L-.006,.145,.658,.032,0x321d25);
      trim.box(x,.899,L+.014,.128,.642,.019,0xa5090e);
      tail.box(x,1.089,L+.025,.115,.224,.018,0xe9191e);
      tail.box(x,.687,L+.025,.115,.15,.018,0xce1622);
      trim.box(x,.913,L+.024,.117,.097,.019,0xda7513);
      if(hero) {
        flash.box(x,.913,L+.04,.118,.097,.012,0xf6a312);
        flash.box(s*.941,.892,L-.085,.018,.124,.115,0xf6a312);
        flash.box(.845*s,.816,-L-.009,.047,.201,.022,0xf6a312);
      }
      trim.box(x,.811,L+.024,.117,.083,.019,0xdde5e9);
      trim.box(s*.921,.891,L-.083,.047,.622,.107,0xb1121c);
      trim.box(s*.938,.892,L-.085,.014,.123,.112,0xf7bf5a);
      trim.box(s*.718,.404,L+.001,.148,.043,.018,0xab0711);
      if(hero){
        // Faceted reflector lenses, seams and tailgate weather seals
        trim.box(x-s*.055,.889,L+.037,.006,.582,.003,0xff9893);
        trim.box(x+s*.054,.884,L+.037,.008,.603,.004,0x861318);
        for(let i=0;i<19;i++)trim.band(x-.051,.641+i*.029,x+.051,.641+i*.029,L+.036,.004,0x66171b);
        trim.ellipse(x,1.093,L+.039,.046,.075,.72,0xff7976,20);
        trim.ellipse(x,.685,L+.039,.046,.061,.71,0xfc5653,20);
        trim.box(s*.718,.914,L-.028,.009,.711,.029,0x373b3e);
        trim.box(s*.728,.92,L-.027,.008,.687,.028,SILVER);
        const a=rearGlass(s*.711,glassBase[0]),b=rearGlass(s*.696,glassTop[0]);
        trim.quad(a,b,[b[0]-s*.021,b[1],b[2]],[a[0]-s*.021,a[1],a[2]],Z,BLACK);
        const ax=rearGlass(s*.782,glassBase[0],.014),bx=rearGlass(s*.706,glassTop[0],.014);
        paint.quad(a,b,bx,ax,Z,WHITE);
      }
    }
    // Reflective yellow strip. Centre gap accommodates badge and recessed handle.
    for(const s of [-1,1]){
      trim.box(s*.424,1.051,L-.031,.567,.066,.019,0xc87d0f);
      trim.box(s*.424,1.051,L-.021,.567,.055,.006,0xffc31b);
    }
    trim.box(0,.787,L-.019,.64,.194,.027,STEEL);
    trim.box(0,.794,L-.004,.605,.193,.009,0x757b83);
    trim.box(0,.932,L-.013,.706,.068,.035,0x232528);
    trim.box(0,.946,L+.006,.684,.025,.014,SILVER);
    trim.box(0,.952,L+.014,.661,.009,.003,0xf3f5f5);
    plate(.788,L-.002);
    badge(0,1.088,L-.017,.089);
    if(hero) {
      plaque(-.53,.925,L-.012,.32,.059,0,257,440,69);
      plaque(.536,.917,L-.012,.266,.052,0,326,440,69);
      trim.ellipse(.401,.851,L-.012,.016,.016,0,STEEL);
      trim.band(.392,.852,.41,.852,L-.011,.004,TRIM);
      // Lower rear window wiper, rubber window seals and demister.
      for(let n=1;n<11;n++) {
        let y=gy(n/11);
        glass.quad(rearGlass(-.657,y),rearGlass(.657,y),rearGlass(.657,y+.004),rearGlass(-.657,y+.004),Z,0x433d38);
      }
      trim.band(-.061,1.323,.429,1.374,L-.021,.025,BLACK);
      trim.band(.125,1.365,.673,1.397,L-.014,.022,TRIM);
      trim.band(.141,1.377,.649,1.406,L-.012,.004,STEEL);
      trim.ellipse(-.059,1.323,L-.009,.032,.032,0,BLACK);
      trim.ellipse(-.059,1.323,L-.007,.016,.016,0,TRIM);
      glassDecal(-.544,1.439,.171,.171,753,262,246,246);
      glassDecal(.558,1.953,.167,.082,0,408,188,95);
      trim.box(0,2.127,roofRear-.012,1.523,.061,.068,0xc3c5c6);
      paint.box(0,2.152,roofRear+.004,1.545,.038,.078,WHITE);
      trim.box(0,2.115,roofRear+.026,.391,.046,.014,0x52181e);
      tail.box(0,2.117,roofRear+.035,.362,.03,.009,0xe01e16);
      trim.box(.571,.233,L-.135,.104,.094,.211,STEEL);
      trim.ellipse(.571,.233,L-.026,.046,.042,0,BLACK);
    }
    // Black front bumper, grille and chrome crossbars
    trim.box(0,.481,-L+.006,1.709,.323,.046,TRIM);
    for(const s of [-1,1]){
      const side=[s,0,0];
      const corner=(t,y)=>[s*(.812+.166*Math.sin(t*Math.PI/2)),y,-L+.153-.166*Math.cos(t*Math.PI/2)];
      for(let j=0;j<4;j++){
        trim.quad(corner(j/4,.322),corner((j+1)/4,.322),corner((j+1)/4,.643),corner(j/4,.643),side,TRIM);
      }
      trim.quad([s*.966,.322,-L+.137],corner(1,.322),corner(1,.643),[s*.966,.643,-L+.137],side,TRIM);
      trim.quad([s*.966,.322,-L+.137],[s*.966,.322,-L+.359],[s*.966,.643,-L+.359],[s*.966,.643,-L+.137],side,TRIM);
    }
    trim.box(0,.477,-L-.018,1.034,.209,.012,BLACK);
    trim.box(0,.764,-L+.036,1.023,.25,.088,BLACK);
    for(const y of [.663,.766,.841]) {
      trim.box(0,y,-L-.013,1.019,.031,.021,SILVER);
      trim.box(0,y+.01,-L-.024,1.019,.008,.003,WHITE);
    }
    badge(0,.951,-L+.043,.092);
    plate(.458,-L-.026);
    for(const s of [-1,1]){
      trim.box(.705*s,.807,-L+.067,.387,.254,.111,STEEL);
      trim.box(.686*s,.809,-L+.013,.318,.224,.022,0xede4d4);
      trim.box(.845*s,.816,-L+.019,.047,.203,.038,0xffab33);
      trim.ellipse(.622*s,.808,-L-.004,.096,.094,0,0xfff4c8,hero?20:10);
      trim.box(.745*s,.448,-L-.017,.146,.084,.032,BLACK);
      trim.box(.745*s,.448,-L-.034,.084,.054,.009,0xece5d7);
      if(hero){
        const wp=(x,y)=>[x,y,gz((y-glassBase[0])/(glassTop[0]-glassBase[0]),false)-.009];
        trim.quad(wp(.106*s,1.317),wp(.628*s,1.351),wp(.628*s,1.369),wp(.106*s,1.335),FRONT,BLACK);
        trim.box(.627*s,1.317,wf+.024,.089,.053,.053,TRIM);
      }
    }
  } else {
    const low=S-.244;
    for(const s of [-1,1]){
      const x=s*(W-(pickup?.159:.251));
      trim.box(x,low,L-.056,pickup?.169:.384,pickup?.368:.146,.089,0x5e1b23);
      tail.box(x,low+.014,L-.014,pickup?.144:.367,pickup?.298:.105,.02,0xc50f16);
      trim.box(x-s*.012,low-.004,L+.001,pickup?.145:.224,.037,.016,0xeaf0f2);
      trim.box(s*(W-.065),low,L-.136,.029,pickup?.278:.122,.174,0xbd111a);
      trim.box(s*(W-.242),S-.22,-L+.06,.379,.119,.069,0xbfc9d3);
      trim.box(s*(W-.222),S-.2,-L+.021,.308,.057,.019,0xfff9e3);
      trim.box(s*(W-.195),base+.136,L,.139,.026,.014,0xc00910);
      if(suv) {
        trim.box(s*.562,H+.018,.484,.049,.036,1.839,TRIM);
        for(const z of [-.38,1.35])trim.box(s*.562,H-.012,z,.059,.062,.098,TRIM);
      }
    }
    trim.box(0,base+.095,L-.006,W*1.65,.116,.038,pickup?STEEL:TRIM);
    trim.box(0,low+.012,-L+.019,.913,pickup?.315:.188,.054,TRIM);
    trim.box(0,low,-L-.011,.918,.022,.011,SILVER);
    trim.box(0,base+.194,-L+.019,1.32,.138,.055,BLACK);
    trim.box(0,low-.068,L-.012,.609,.021,.022,STEEL);
    plate(low-.166,L-.006);
    plate(base+.225,-L-.007);
    badge(0,low+.025,L-.021,.063);
    if(!sedan&&!pickup) {
      paint.box(0,H-.063,roofRear-.001,1.28,.041,.169,WHITE);
      tail.box(0,H-.081,roofRear+.081,.343,.027,.021,0xc81817);
    }
  }

  // Wheels: a sectional sidewall with swept shoulder, wheel wells,
  // steel rims, central cap and individual bolts on the player vehicle.
  const wheels=[];
  for(const side of [-1,1])for(const axle of [-1,1]){
    const axis=[side,0,0],zc=axle*A+(taxi&&mapped ? .05 : 0),xc=side*(taxi&&mapped ? (axle<0 ? .8275 : .825) : W-.086);
    const segments=hero?32:taxi?12:18;
    const b=hero?new Batch():trim;
    const wy=hero?0:R,wz=hero?0:zc,wx=hero?0:xc;
    const p=(r,i,t)=>[wx+side*t,wy+Math.cos(i*2*Math.PI/segments)*R*r,wz+Math.sin(i*2*Math.PI/segments)*R*r];
    function bead(r1,t1,r2,t2,col) {
      for(let i=0;i<segments;i++){
        const a=p(r1,i,t1),b0=p(r1,i+1,t1),c=p(r2,i+1,t2),d=p(r2,i,t2);
        let n=axis;
        if(r1===r2)n=[0,Math.cos((i+.5)*2*Math.PI/segments),Math.sin((i+.5)*2*Math.PI/segments)];
        b.quad(a,b0,c,d,n,col);
      }
    }
    if(taxi&&mapped){
      // A 195-R15C commercial tyre on its true track, inside the formed arch.
      // Wheel-cover windows are real openings onto black steel.
      const section=(r,t,r2,t2,col)=>{
        for(let i=0;i<segments;i++){
          const n1=(i+.5)*2*Math.PI/segments
          const dr=r-r2,dt=(t2-t)/R
          b.quad(p(r,i,t),p(r,i+1,t),p(r2,i+1,t2),p(r2,i,t2),[side*dr,dt*Math.cos(n1),dt*Math.sin(n1)],col)
        }
      }
      if(hero){
        section(.971,-.086,1,-.061,0x1e1e1f)
        section(1,-.061,1,-.033,0x202125)
        section(1,-.033,.999,-.023,0x101014)
        section(.999,-.023,1,.024,0x242526)
        section(1,.024,1,.034,0x101114)
        section(1,.034,1,.069,0x242528)
      }else section(1,-.088,1,.069,0x232528)
      section(1,.069,.929,.091,0x1f2022)
      section(.929,.091,.832,.0975,0x272829)
      section(.832,.0975,.67,.095,0x232427)
      if(hero){
        section(.883,.098,.865,.099,0x353639)
        section(.81,.098,.792,.098,0x2f3034)
        section(.664,.095,.628,.095,0x353538)
      }
      section(.67,.095,.599,.09,0x212124)
      section(.599,.09,.568,.082,0x15151a)
      section(.568,.082,0,.058,0x0d0f11)
      section(.59,.091,.569,.104,0xbfc1c6)
      section(.569,.104,.521,.108,0xdadce0)
      section(.521,.108,.481,.09,0xacacac)
      section(.265,.121,.235,.128,0xbebfc1)
      section(.235,.128,.161,.133,0xd4d6d7)
      section(.161,.133,.136,.123,0x909294)
      section(.136,.123,0,.134,0xd7dbe0)
      const count=6
      for(let i=0;i<count;i++){
        const k=segments*(i+.5)/count
        const point=(f,r,t)=>p(r,k+segments*f/count,t)
        for(let s of [-1,1]){
          const seam=s*.169
          b.quad(point(0,.245,.129),point(.421*s,.245,.128),point(.198*s,.543,.104),point(0,.544,.111),axis,0xd3d5d7)
          b.quad(point(.421*s,.245,.128),point(.519*s,.245,.113),point(.234*s,.513,.087),point(.198*s,.543,.104),axis,s<0?0xbcbdbf:0xa3a4a8)
          if(hero){
            b.quad(point(.519*s,.245,.113),point(.56*s,.234,.085),point(.258*s,.515,.077),point(.234*s,.513,.087),axis,0x56575a)
            b.quad(point(.363*s,.272,.128),point(.38*s,.27,.129),point(seam,.51,.108),point(.162*s,.512,.109),axis,0xfafafa)
          }
        }
      }
      if(hero){
        const mark=(v,h,y,r,col)=>{
          const q=(a,t)=>[side*.136,h*Math.sin(a*Math.PI/9)*t+y,v*Math.cos(a*Math.PI/9)*t]
          for(let i=0;i<18;i++)b.quad(q(i,r),q(i+1,r),q(i+1,1),q(i,1),axis,col)
        }
        mark(.037,.024,0,.868,0x93969d);mark(.008,.02,0,.762,0x848789);mark(.023,.012,.008,.759,0x8c8f91)
        wheels.push({geo:b.geometry(),x:xc,y:R,z:zc,front:axle<0})
      }
      const arch=(r,t,x)=>[side*x,R+r*Math.sin(t),zc+r*Math.cos(t)]
      const countArch=hero?34:12
      for(let k=0;k<countArch;k++){
        const a=Math.PI*k/countArch,b=Math.PI*(k+1)/countArch,m=(a+b)*.5
        const wedge=(r,x,q,y,col,n=axis)=>{
          const g=col>0x888888?paint:trim
          g.quad(arch(r,a,x),arch(r,b,x),arch(q,b,y),arch(q,a,y),n,col)
        }
        wedge(.436,.947,.461,.944,0xceced0)
        wedge(.46,.944,.477,.937,0xdededc)
        wedge(.435,.945,.436,.711,0x222225,[0,-Math.sin(m),-Math.cos(m)])
        wedge(.435,.945,.448,.936,0x191919)
        wedge(.436,.711,0,.711,0x0b0b0d)
      }
      trim.box(side*.826,.28,zc+.45,.203,.188,.019,0x282728)
      for(let dx of [-1,1])trim.box(side*.82,.318,zc+.441*dx,.219,.078,.012,0x211f21)
      continue
    }
    if(hero){
      // Rounded commercial tyre shoulder, twin drainage channels, sidewall.
      bead(1,-.103,1,-.04,0x242526);
      bead(1,-.04,1,-.029,0x111214);
      bead(1,-.029,1,.028,0x27272a);
      bead(1,.028,1,.039,0x101114);
      bead(1,.039,1,.082,0x242528);
      bead(1,.082,.958,.104,0x202124);
      bead(.958,.104,.898,.112,0x25272a);
    }else{
      bead(1,-.103,1,.085,RUBBER);
      bead(1,.085,.898,.112,0x232326);
    }
    bead(.898,.112,.631,.113,RUBBER);
    bead(.631,.113,.569,.119,SILVER);
    bead(.569,.119,.525,.098,STEEL);
    bead(.525,.098,0,.099,0x36393e);
    bead(.277,.119,0,.127,SILVER);
    const spokes=taxi?10:pickup?6:5;
    for(let i=0;i<spokes;i++){
      const k=segments*i/spokes,s=segments/spokes;
      for(const d of [-1,1])b.quad(
        p(.204,k,.122),p(.204,k+s*.28*d,.12),
        p(.55,k+s*.27*d,.117),p(.55,k+s*.11*d,.12),axis,d>0?0x959fa5:0xd8dce0);
    }
    if(hero) {
      bead(.858,.114,.841,.114,0x34343a);
      bead(.738,.114,.711,.114,0x303034);
      bead(.178,.129,.135,.134,STEEL);
      bead(.135,.134,0,.134,TRIM);
      for(let i=0;i<6;i++){
        const a=p(.225,i*segments/6,.129);
        b.box(...a,.017,.017,.017,TRIM);
      }
      wheels.push({geo:b.geometry(),x:xc,y:R,z:zc,front:axle<0});
    }
    // A rounded fender lip masks each wheel opening from the outside.
    const arc=(r,t,off)=>[side*(W+off),R+Math.sin(t)*r,zc+Math.cos(t)*r];
    const count=hero?20:8;
    for(let i=0;i<count;i++){
      const t=i*Math.PI/count,u=(i+1)*Math.PI/count;
      trim.quad(arc(R*.84,t,.002),arc(R*.84,u,.002),arc(R+.049,u,.004),arc(R+.049,t,.004),axis,BLACK);
      paint.quad(arc(R+.049,t,.004),arc(R+.049,u,.004),arc(R+.068,u,.011),arc(R+.068,t,.011),axis,0xdcdfe0);
      if(hero)paint.quad(arc(R+.068,t,.011),arc(R+.068,u,.011),arc(R+.085,u,-.002),arc(R+.085,t,-.002),axis,0xe3e5e8);
    }
    if(taxi||pickup)trim.box(side*(W-.118),base-.045,zc+R+.058,.195,.138,.021,TRIM);
    if(hero)for (const s of [-1,1]) {
      const z=zc+s*(R+.014),x=side*(W+.003);
      trim.quad([x,base,z-.03],[x,base,z+.03],[x,R,z+.03],[x,R,z-.03],axis,BLACK);
    }
  }
  // A falling bonnet and slightly tucked front bumper soften the nose.
  // Taper both the fascia and adjacent side panels to keep the seams welded.
  if(mapped&&!taxi)for(const section of [paint,skin]){
    const inset=pickup?.07:suv?.085:hatch?.142:.124;
    for(let i=0;i<section.p.length;i+=3){
      const y=section.p[i+1],z=section.p[i+2];
      if(z>=wf||y>S+.001)continue;
      const h=Math.min(1,Math.max(0,(y-base-.1)/(S-base-.1)));
      const l=Math.min(1,(wf-z)/(wf+L));
      section.p[i+1]-=inset*l*h;
      section.n[i+2]-=section.n[i+1]*inset*h/(wf+L);
      section.p[i+2]+=.046*l*(1-h)**3;
    }
  }
  // Ground occlusion and softly shaded wheel arches keep the lower panels
  // readable in full sun, including on white taxis.
  for(let i=0;i<paint.p.length;i+=3){
    const y=paint.p[i+1];
    const ao=.58+.42*Math.min(1,Math.max(0,(y-base)/.625));
    paint.c[i]*=ao;paint.c[i+1]*=ao;paint.c[i+2]*=Math.min(1,ao+.021);
  }
  const faces=Object.entries(details).map(([name,part])=>[name,part.geometry()]);
  if(skin.idx.length)faces.push(['fleet',skin.geometry()]);
  return {mapped,faces,positions,paint:paint.geometry(),glass:glass.geometry(),trim:trim.geometry(),tail:tail.geometry(),labels:labels.geometry(),flash:flash.idx.length?flash.geometry():null,wheels};
}

export function createVehicle(kind='taxi',color=0xf7f7f7,hero=false,variant=undefined) {
  init();
  if(!['taxi','hatch','sedan','bakkie','suv'].includes(kind)) kind='sedan';
  const id=kind+(hero?'-hero':'');
  if(!shapes.has(id))shapes.set(id,build(kind,hero));
  const model=shapes.get(id);
  if(!paints.has(color))paints.set(color,reflect(new THREE.MeshPhongMaterial({
    color, vertexColors:true, specular:0x52575c, shininess:76
  }),false));
  const root=new THREE.Group();
  root.name=hero?'Jozi Quantum':kind;
  function attach(geo,mat,name) {
    const part=new THREE.Mesh(geo,mat);
    part.name=name;
    part.castShadow=hero && (name==='paint'||name==='glass'||name==='tyre');
    part.receiveShadow=hero;
    root.add(part);
    return part;
  }
  const n=hero?(variant??0)&255:8+((variant??nextRegistration++)&255)%248;
  root.userData.registration=registrations[n];
  attach(registrationMesh(model.positions,n),materials.plates,'registration');
  attach(model.paint,paints.get(color),'paint');
  if(model.glass.index.count)attach(model.glass,materials.glass,'glass');
  attach(model.trim,materials.trim,'trim');
  if(model.labels.index.count)attach(model.labels,materials.labels,'labels');
  const lamps=attach(model.tail,materials.tail,'tail');
  for(const [name,geo] of model.faces) {
    const material=name==='fleet'?fleetMaterial(color):materials[name];
    const face=attach(geo,material,name);
    face.castShadow=hero&&!material.transparent;face.receiveShadow=hero&&!material.transparent;
  }
  if(model.mapped){
    lamps.material=materials.brakeGlow;
    lamps.visible=false;
    root.userData.brake=on=>{lamps.visible=!!on};
  }else root.userData.brake=on=>{lamps.material=on?materials.stop:materials.tail};
  if(hero){
    if(model.flash){
      const indicators=attach(model.flash,materials.indicator,'indicators');
      indicators.visible=false;
      root.userData.hazard=on=>{indicators.visible=!!on};
    }
    const wheels=model.wheels.map(({x,y,z,geo,front})=>{
      const wheel=attach(geo,materials.trim,'tyre');

      wheel.position.set(x,y,z);
      wheel.rotation.order='YXZ';
      return {wheel,front};
    });
    root.userData.drive=(speed,steer,dt)=>{
      for(const {wheel,front} of wheels){
        wheel.rotation.x-=speed*dt/wheel.position.y;
        if(front)wheel.rotation.y=steer;
      }
    };
  }
  return root;
}
