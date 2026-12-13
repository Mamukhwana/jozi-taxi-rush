import {compact,compactFile} from './device.js'
// Baked aggregate, ambient occlusion and crack layers use the following CC0
// scans from Poly Haven. All files are local and no texture APIs run in-game.
// https://polyhaven.com/a/asphalt_02       https://polyhaven.com/a/worn_asphalt
// https://polyhaven.com/a/road_damaged_clean   https://polyhaven.com/a/concrete_pavement
import * as T from './three.module.js'
import {night} from './time.js'
import {Batch,sign} from './street.js'
import {HALF,rng} from './roads.js'
const pi=Math.PI,metal=0x60666b
const atlas={},mat={}
let loading
function texture(image,srgb=true,repeat=true){
  let map=new T.Texture(image);map.needsUpdate=true
  if(srgb)map.colorSpace=T.SRGBColorSpace
  if(repeat)map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=compact?4:8
  return map
}
export function preloadAsphalt(){
  return loading??=Promise.all(['lanes','normal','junction','pavers'].map(async name=>{
    try{
      const im=new Image()
      const address=new URL(name==='junction'?'asphalt-junction.webp':compactFile('asphalt-'+name+'.webp'),import.meta.url)
      im.src=address.protocol==='file:'?decodeURIComponent(address.pathname):address.href
      if(im.decode)await im.decode()
      else if(!im.complete)await new Promise((res,rej)=>{im.onload=res;im.onerror=rej})
      if(!im.width)return
      atlas[name]=texture(im,name!=='normal')
      if(name==='normal')atlas[name].repeat.set(5,10)
    }catch{/* A failed surface tile falls back to a plain material. */}
  }))
}
// One shared cutout sheet for markings and cast-iron road furniture.
function markings(){
  let c=document.createElement('canvas');c.width=1024;c.height=1024
  let g=c.getContext('2d'),rand=rng(1219)
  const rect=(colour,x,y,w,h)=>{g.fillStyle=colour;g.fillRect(x,y,w,h)}
  const circle=(colour,x,y,r)=>{
    g.fillStyle=colour;g.beginPath();g.arc(x,y,r,0,pi*2);g.fill()
  }
  let image=g.createImageData(1024,1024),d=image.data
  // 0–255 white paint with a battered edge, 256–383 yellow, 384–511 rubber.
  for(let y=0;y<1024;y++)for(let x=0;x<512;x++){
    let i=(y*1024+x)*4,v=rand()**2,r=rand(),w=x%128
    const wear=w<5||w>122?.17:.015
    let opaque=r>wear
    let a=1-v*.23-.07*Math.sin(y*.046+x*.035)-.05*Math.cos(x*.34+y*.015)
    d[i]=(x<256?234:255)*a;d[i+1]=(x<256?231:181)*a;d[i+2]=(x<256?220:32)*a
    d[i+3]=opaque?255:0
  }
  // A scuffed tyre print. Thin ribs break up the interrupted rubber, and
  // each end is feathered so a mark fades into the road at the tyre load.
  const tyreRand=rng(9312)
  for(let y=0;y<1024;y++){
    const force=Math.min(1,y/120,(1024-y)/275)*(.93+.07*Math.cos(.107*y))
    for(let x=0;x<128;x++){
      const i=(y*1024+x+384)*4,tread=x%29
      let a=Math.min(1,x*.052,(128-x)*.052)*force
      if(tread<3&&x>20&&x<110)a*=.28
      const gray=59+(1-a)*23+tyreRand()*16
      d[i]=gray-1;d[i+1]=gray;d[i+2]=gray+2
      d[i+3]=tyreRand()<a*.88?255:0
    }
  }
  g.putImageData(image,0,0)
  for(let k=0;k<440;k++){
    let x=rand()*374,y=rand()*1024
    if(k%3===0)g.clearRect(x,y,rand()*12,rand()*19)
    else rect('#36342f9e',x,y,rand()*7,rand()*27)
  }
  // Cast-iron access cover, bolted rim and a diamond-grip surface.
  for(let [r,color] of [[248,'#373431'],[231,'#211f1f'],[220,'#6d6860'],[214,'#353534'],[194,'#17191a'],[187,'#595854'],[177,'#464744']])circle(color,768,256,r)
  g.save();g.translate(768,256);g.rotate(.76)
  for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
    if(i*i+j*j>62)continue
    rect('#282927',i*21-5,j*21-2,11,8)
    rect('#817e78',i*21-5,j*21-4,11,4)
  }
  for(let i=0;i<8;i++){
    circle('#1b1b1b',205,0,7);circle('#807d72',204,-1,4);g.rotate(pi/4)
  }
  g.restore()
  // Storm-water grate, road studs and an arrow.
  rect('#2c2a2b',520,520,232,300);rect('#767067',526,527,220,285);rect('#424340',534,534,204,272)
  for(let i=0;i<9;i++)for(let j=0;j<2;j++){
    rect('#777671',547+j*98,545+i*29,80,18)
    rect('#191e23',548+j*98,548+i*29,80,15)
  }
  rect('#393831',539,864,187,99);rect('#dbc483',543,867,179,90);rect('#fffdb5',566,872,141,26)
  rect('#ffb722',566,928,141,19)
  g.beginPath();g.moveTo(893,520);g.lineTo(1016,705);g.lineTo(928,669)
  g.lineTo(928,1016);g.lineTo(858,1016);g.lineTo(858,669);g.lineTo(770,705)
  g.closePath();g.fillStyle='#d5d3c8';g.fill()
  for(let i=0;i<340;i++)g.clearRect(770+rand()*242,520+rand()*496,rand()*9,rand()*10)
  // The unused hem of the same texture holds tiny leaves and a folded
  // paper scrap for the gutters. Their contact shading is baked in.
  g.clearRect(0,990,384,34)
  const polygon=(col,x,y,pts)=>{
    g.fillStyle=col;g.beginPath()
    for(const [u,v] of pts)g.lineTo(x+u,y+v)
    g.closePath();g.fill()
  }
  for(const [i,col] of ['#b8904b','#91723d','#b56f31','#6b7345','#d1a55e'].entries()){
    const x=i*64+2,y=992
    polygon('#342f29',x+1,y+2,[[3,12],[25,4],[48,9],[57,18],[37,24],[17,21]])
    polygon(col,x,y,[[3,12],[21,3],[39,4],[57,18],[37,24],[17,21]])
    polygon('#543d2666',x,y,[[3,12],[57,18],[38,24],[17,21]])
    polygon('#eac379',x,y,[[2,12],[17,12],[52,17]])
  }
  polygon('#40352a',322,993,[[2,10],[42,3],[57,20],[19,26]])
  polygon('#d9d2ba',322,991,[[2,9],[42,3],[57,20],[19,26]])
  polygon('#999183',322,991,[[2,9],[18,11],[19,26]])
  polygon('#63534c',322,991,[[17,11],[38,8],[41,11],[22,14]])
  return texture(c,true,false)
}
// The reflection pass uses this exact same metre-space water table. Keep it
// independent of tile UVs, the camera and time so pools stay put when a car
// crosses a junction. The four corners of each cell are hashed together.
export const wetGLSL=`
float tarNoise(vec2 p){
  ivec2 ij=ivec2(floor(p));
  highp uvec4 j=uvec4(ij.x,ij.x+1,ij.x,ij.x+1)*0x9e3779b1u;
  j^=uvec4(ij.y,ij.y,ij.y+1,ij.y+1)*0x85ebca77u;
  j=(j^(j>>16u))*0x7feb352du;
  j=(j^(j>>15u))*0x846ca68bu;
  vec4 h=vec4((j^(j>>16u))>>8u)*(1./16777216.);
  vec2 f=fract(p); f=f*f*(3.-2.*f);
  return dot(mix(h.xy,h.zw,f.y),vec2(1.-f.x,f.x));
}
float wetness(vec2 worldXZ){
  vec2 p=worldXZ;
  float water=.47*tarNoise(mat2(.136,.092,-.080,.192)*p+vec2(38.,-84.))
             +.287*tarNoise(mat2(.374,-.166,.156,.437)*p)
             +.163*tarNoise(mat2(1.17,.55,-.29,1.21)*p)
             +.080*tarNoise(mat2(3.46,-3.84,3.46,3.84)*p);
  // Softer gradient at the damp fringe, much sharper at the waterline.
  return .34*smoothstep(.358,.608,water)+.66*smoothstep(.568,.606,water);
}
`

// A thin film darkens the stone between grains. Standing water smooths the
// aggregate, giving a narrower sun glint and a brighter grazing reflection.
// The dry tyre paths and grit at the kerb follow both road orientations.
function roadFinish(m,env,kind){
  if(!env||!m.map)return m
  const lane=kind==='lane',concrete=kind==='pavers',paint=kind==='paint'
  m.onBeforeCompile=shader=>{
    shader.uniforms.asphaltPanorama={value:env}
    shader.uniforms.roadNight=night
    shader.vertexShader='varying vec3 tarWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      tarWorld=(modelMatrix*vec4(transformed,1.)).xyz;`)
    shader.fragmentShader='varying vec3 tarWorld;uniform sampler2D asphaltPanorama;uniform float roadNight;\n'+wetGLSL+
      shader.fragmentShader.replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        float water=wetness(tarWorld.xz);
        // The paving and rank platform are above the roadway.
        water*=mix(1.,.26,smoothstep(.035,.117,tarWorld.y));
        float coat=smoothstep(.27,.91,water);
        float tyre=0.;
        ${lane?`
          float across=abs(vMapUv.x-.5)*16.5;
          float offset=min(abs(across-1.94),abs(across-5.63));
          float path=abs(offset-.775);
          tyre=(1.-smoothstep(.086,.42,path))*(1.-coat);
          float kerb=smoothstep(7.25,8.2,across);
          // Slightly warmer silt and a darker gutter adjoining the kerb.
          diffuseColor.rgb*=mix(vec3(1.),vec3(.89,.79,.66),kerb);
          diffuseColor.rgb*=1.-tyre*.115-.27*smoothstep(8.,8.25,across);
        `:''}
        ${paint?`
          // Patchy, embedded grime on horizontal paint and cast iron.
          float grit=tarNoise(tarWorld.xz*3.06);
          diffuseColor.rgb*=.74+.28*grit;
        `:''}
        ${concrete?`
          float grit=tarNoise(tarWorld.xz*.735);
          diffuseColor.rgb*=.76+.24*grit;
        `:''}
        diffuseColor.rgb*=mix(vec3(1.),vec3(.405,.437,.465),water${paint?'*.57':''});
        normal=normalize(mix(normal,nonPerturbedNormal,coat*.91));
      `).replace('#include <lights_phong_fragment>',`
        #include <lights_phong_fragment>
        material.specularShininess+=coat*107.+water*29.+tyre*11.;
        material.specularColor*=1.+.46*water+.23*tyre;
      `).replace('#include <opaque_fragment>',`
        vec3 roadEye=normalize(vViewPosition);
        vec3 roadRay=inverseTransformDirection(reflect(-roadEye,normal),viewMatrix);
        float roadFresnel=pow(1.-clamp(dot(normal,roadEye),0.,1.),3.);
        vec3 roadSky=texture2D(asphaltPanorama,equirectUv(roadRay),3.8-2.2*coat).rgb;
        // A broad off-screen lobe remains visible beyond the reflection
        // buffer and on lower graphics settings. It intentionally stays soft.
        float roadFilm=(.009+.118*water+.045*coat+.013*tyre)*(.21+roadFresnel);
        outgoingLight=mix(outgoingLight,roadSky*vec3(.84,.90,1.),roadFilm*(1.-roadNight));
        #include <opaque_fragment>
      `)
  }
  m.customProgramCacheKey=()=> 'jozi-damp-'+kind
  return m
}
export function roadSurface(scene,random,environment){
  const finish=(kind,p)=>roadFinish(new T.MeshPhongMaterial(p),environment,kind)
  mat.road=finish('lane',{
    map:atlas.lanes||null,normalMap:atlas.normal||null,normalScale:new T.Vector2(.49,.49),
    specular:0x272625,shininess:21,color:atlas.lanes?0xffffff:0x474747
  })
  mat.paint=finish('paint',{map:markings(),alphaTest:.49,vertexColors:true,specular:0x292929,shininess:26})
  mat.pave=finish('pavers',{map:atlas.pavers||null,vertexColors:true,specular:0x181817,shininess:11})
  mat.patches=finish('patches',{map:atlas.junction||null,vertexColors:true,specular:0x302f2b,shininess:15})
  const surface=new T.PlaneGeometry(2440,1560,61,39)
  const under=new T.Mesh(surface,finish('junction',{
    map:atlas.junction||null,specular:0x242324,shininess:16,color:atlas.junction?0xffffff:0x494949
  }))
  // Fill visible junctions after nearer opaque surfaces, so early depth
  // rejection skips the water shader under lanes, buildings and pavements.
  under.renderOrder=1
  const uv=surface.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)*2440+690-1220)/16.5+.5,(uv.getY(i)*1560-130-780)/16.5+.5)
  under.rotation.x=-pi*.5;under.position.set(690,-.014,130);under.receiveShadow=true
  scene.add(under)
}
const tint=new T.Color()
// u is along the route, v across the road. Shared tile orientation is kept
// valid for both road directions without mirrored triangle windings.
class Deck{
  constructor(h,x,z){this.h=h;this.x=x;this.z=z;this.p=[];this.uv=[];this.c=[];this.i=[]}
  face(u0,u1,v0,v1,y,a,b,c,d,color=0xffffff){
    let n=this.p.length/3
    tint.set(color)
    for(let u of [u0,u1])for(let v of [v0,v1]){
      this.p.push(this.x+(this.h?u:v),y,this.z+(this.h?v:u))
      this.c.push(tint.r,tint.g,tint.b)
    }
    this.uv.push(a,b,c,b,a,d,c,d)
    if(this.h)this.i.push(n,n+1,n+2,n+1,n+3,n+2)
    else this.i.push(n,n+2,n+1,n+1,n+2,n+3)
  }
  stamp(u,v,len,width,x,y,w,h,color=0xffffff,level=.016){
    if(len<0){len=-len;y+=h;h=-h}
    this.face(u-len*.5,u+len*.5,v-width*.5,v+width*.5,level,x/1024,1-y/1024,(x+w)/1024,1-(y+h)/1024,color)
  }
  mesh(parent,material){
    if(!this.p.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    g.setIndex(this.i);g.computeVertexNormals()
    const m=new T.Mesh(g,material);m.receiveShadow=true;parent.add(m)
  }
}
export function lines(e){
  const road=new Deck(e.h,e.a.x,e.a.z),paint=new Deck(e.h,e.a.x,e.a.z),patch=new Deck(e.h,e.a.x,e.a.z)
  const len=e.length,r=rng(e.a.id*7317+(e.h?194:276)),shift=r()
  road.face(HALF,len-HALF,-HALF,HALF,0,0,shift,1,shift+(len-HALF*2)/33)
  const stripe=(u,v,l,w,yellow=false,shade=0xffffff)=>{
    const stripeUV=r()<.5?1:129
    paint.stamp(u,v,l,w,yellow?257:stripeUV,12+r()*48,125,927,shade)
  }
  for(let s of [-1,1]){
    if(!e.h&&e.a.x===-275&&e.a.z===188){
      for(let u=13;u<len-10;u+=3.35)stripe(u,s*7.64,1.82,.125,true,0xd2c9a0)
      if(s>0)stripe(len/2,0,len-23,.085,false,0xaaa9a7)
    }else{
      stripe(len/2,s*7.83,len-17,.135,true)
      stripe(len/2,s*.11,len-23,.09,false,0xeeeeec)
    }
    for(let a=15;a<len-13;a+=7.1)stripe(a,s*3.79,3,.13)
    for(let a=14;a<len-14;a+=13)paint.stamp(a,s*.26,.1,.12,536,861,195,106)
    const t=s===1?10:len-10
    for(let v=-7.5;v<7.7;v+=1.25)stripe(t,v,2.35,.51,false,r()<.37?0xd0cecb:0xe3e1de)
    // Incoming vehicles on the left stop just before the crossing.
    stripe(t+2*s,s*(e.h?4:-4),.28,7.3)
    paint.stamp(t+s*12,s*(e.h?1.9:-1.9),s*3.35,1.32,765,516,255,502)
    for(let a=17;a<len-15;a+=36)paint.stamp(a,s*7.99,.7,.45,516,516,241,313)
    // Sealed cuts and flat utility repairs below the paint.
    if(r()<.64){
      let u=24+r()*(len-48),v=s*(r()<.58?6.8:2),l=1.42+r()*5.5,w=.62+r()*1.9
      patch.face(u-l*.5-.057,u+l*.5+.057,v-w*.5-.057,v+w*.5+.057,.006,.09,.17,.45,.68,0x8e8a82)
      patch.face(u-l*.5,u+l*.5,v-w*.5,v+w*.5,.009,.09,.17,.45,.68,r()<.65?0xcecec9:0xfaf6ec)
    }
    if(r()<.65)paint.stamp(len*(.3+r()*.4),s*(r()<.5?2.28:6.67),.85,.85,513,1,510,510,0xffffff,.020)
  }
  // A few paired brake marks on approaches. Use separate seeds so the
  // layout of repairs, drains and signage is unchanged between releases.
  const scuff=rng(e.a.id*58517+(e.h?691:73067))
  for(const s of [-1,1]){
    if(scuff()>.29)continue
    const start=s===1?0:len,roadSide=s*(e.h?1:-1)
    const from=13.25+scuff()*3.5,run=7+scuff()*12
    const centre=roadSide*(scuff()>.53?5.62:1.94)+scuff()*.45-.225
    const drift=(scuff()-.5)*.96,span=.675+scuff()*.12
    for(const tyre of [-1,1]){
      const end=start+s*(from+scuff()*.76)
      const length=run+scuff(),v=centre+tyre*span
      paint.stamp(end+s*length/2,v,s*length,.205,386,3,123,1017,0xf9f9f9,.011)
      // Shift both tracks to the same side during braking.
      const axis=paint.p.length-12+(e.h?2:0)+(s===1?6:0)
      paint.p[axis]+=drift;paint.p[axis+3]+=drift
    }
  }
  // Leaf litter collects at the kerb and against storm-water drains.
  // It shares the road-marking batch and has no collision or depth volume.
  const fall=rng(e.a.id*62311+(e.h?56123:8429))
  for(let s of [-1,1])for(let drain=17;drain<len-15;drain+=36){
    const cluster=drain+(fall()<.5?.75:fall()*13-6)
    const count=2+Math.floor(5*fall())
    for(let i=0;i<count;i++){
      const u=cluster+fall()*1.9-.95,v=(8.04-fall()**3*.8)*s
      const shape=fall()<.08?5:Math.floor(fall()*5),size=.089+.113*fall()
      const dir=fall()*pi,co=Math.cos(dir),si=Math.sin(dir)
      const offset=paint.p.length
      paint.stamp(u,v,size,size*.53,64*shape+1,992,61,29,0xffffff,.021+i*.001)
      const centreX=paint.x+(e.h?u:v),centreZ=paint.z+(e.h?v:u)
      for(let n=offset;n<offset+12;n+=3){
        const x=paint.p[n]-centreX,z=paint.p[n+2]-centreZ
        paint.p[n]=centreX+x*co-z*si;paint.p[n+2]=centreZ+z*co+x*si
      }
    }
  }
  return {add(g){road.mesh(g,mat.road);patch.mesh(g,mat.patches);paint.mesh(g,mat.paint)}}
}
export function pavement(b){
  const g=new T.Group(),q=new Batch(),w=b.w-HALF*2,d=b.d-HALF*2,rand=rng(181*b.i+313*b.j)
  // A bevel along the kerb catches the late sun above its darker dirty rim.
  const base=new Deck(true,b.x,b.z),detail=new Deck(true,b.x,b.z)
  const tone=[0xfffaf3,0xe0e0e0,0xece9e6,0xf8f6f1,0xefe6de][(b.i*7+b.j*3)%5]
  const pu=rand(),pv=rand(),tile=2.8+rand()*.52
  q.box(b.x,.048,b.z,w,.096,d,0x746f67)
  const pavers=(u,v,l,k,color)=>{
    base.face(u,u+l,v,v+k,.125,pu+v/tile,pv+u/tile,pu+(v+k)/tile,pv+(u+l)/tile,color)
  }
  const halfW=w/2,halfD=d/2
  for(let s of [-1,1]){
    let z=b.z+s*halfD,x=b.x+s*halfW
    for(let [depth,span,color] of [[0,3.32,tone],[3.32,.82,0xded9d3],[4.14,1.25,0xb8b5af]]){
      pavers(-halfW+depth,s===-1?-halfD+depth:halfD-depth-span,w-depth*2,span,color)
      pavers(s===-1?-halfW+depth:halfW-depth-span,-halfD+depth+span,span,d-2*(depth+span),color)
    }
    for(let horizontal of [true,false]){
      const half=horizontal?halfW:halfD,opposite=horizontal?halfD:halfW
      const n=Math.round(half*2/1.62)
      for(let i=0;i<n;i++){
        const l=half*2/n-.025,side=opposite*s,offset=(i+.5)*half*2/n-half
        let tint=[0xaea79c,0xc2b9ab,0xb7b2aa,0xb6afa4,0xaca69a,0xb8b2a8][Math.floor(rand()*6)]
        let a=side-s*.1435
        let u=horizontal?offset:a,v=horizontal?a:offset,wu=horizontal?l:.231,wv=horizontal?.231:l
        const ku=.17*((i*7+b.j)%6),kv=pv+.16*((i*11+b.i)%7)
        base.face(u-wu/2,u+wu/2,v-wv/2,v+wv/2,.142,ku,kv,ku+.12,kv+.57,0xebe7dd)
        let worldU=b.x+u,worldV=b.z+v
        if(horizontal){
          let X=worldU+l*.5*s,L=worldU-l*.5*s
          q.quad([L,.007,z],[X,.007,z],[X,.115,z],[L,.115,z],tint)
          q.quad([L,.115,z],[X,.115,z],[X,.142,z-s*.027],[L,.142,z-s*.027],0xd7d1c7)
        }else{
          let Z=worldV+l*.5*s,L=worldV-l*.5*s
          q.quad([x,.007,Z],[x,.007,L],[x,.115,L],[x,.115,Z],tint)
          q.quad([x,.115,Z],[x,.115,L],[x-s*.027,.142,L],[x-s*.027,.142,Z],0xd7d1c7)
        }
      }
      // A narrow contact shadow marks the joint where concrete meets tar.
      if(horizontal)q.tile(b.x,.009,z+s*.055,w,.11,0x302f2c)
      else q.tile(x+s*.055,.009,b.z,.11,d,0x302f2c)
    }
    detail.stamp((rand()-.5)*w*.62,s*(halfD-1.12),.7,.7,513,1,510,510,0xd8d3cc,.135)
    detail.stamp(s*(halfW-1.62),(rand()-.5)*d*.66,.62,.56,516,516,241,313,0xf2f2f0,.135)
    for(let t=17;t<w;t+=47){
      let a=b.x+(t-w*.5)*s,c=z-s*.74
      q.box(a,4.46,c,.14,8.92,.14,metal)
      q.box(a,.55,c,.23,1.1,.23,0x393c3d)
      q.box(a,.16,c,.43,.074,.43,0x646360)
      q.box(a,1.155,c,.19,.12,.19,0x828280)
      q.box(a,8.9,c+1.68*s,.11,.12,3.44,metal)
      q.box(a,8.88,c+3.6*s,.51,.16,1.21,0x2c373c)
      q.box(a,8.8,c+3.6*s,.42,.06,1,0xfff2cc)
    }
    for(let t=-d*.5+5;t<d*.5;t+=8){
      q.box(x-s*.6,.55,b.z+t,.135,1.04,.135,metal)
      q.box(x-s*.6,.95,b.z+t,.14,.13,.14,0xf5cd27)
    }
  }
  base.mesh(g,mat.pave)
  detail.mesh(g,mat.paint)
  if(b.j===2&&[6,10].includes(b.i)||b.j===4&&[8,12].includes(b.i)){
    let east=b.j===2,a=east?b.x+b.w/2-17:b.x-b.w/2+17,z=east?-9:103,sg=east?1:-1
    q.box(a,3.3,z,.23,6.6,.23,metal)
    q.box(a,.39,z,.44,.54,.44,0x8b867e)
    q.box(a,.68,z,.38,.06,.38,0x555359)
    q.box(a,6.4,z+sg*2.95,.19,.15,6,metal)
    q.box(a,6.35,z+sg*5,.24,2.27,7.05,metal)
    // Steel rails and brackets on the back of the gantry, visible on return trips.
    for(let y of [5.6,6.35,7.1])q.box(a+sg*.18,y,z+sg*5,.12,.10,6.94,0x888b8e)
    for(let offset of [2.04,4.89,7.91])q.box(a+sg*.265,6.35,z+sg*offset,.06,2.05,.14,0x454c51)
    q.box(a+sg*.3,6.35,z+sg*4.1,.19,.19,8.14,metal)
    sign(g,east?'↑   MTN Taxi Rank':'↑   Bree Taxi Rank',a-sg*.13,6.35,z+sg*5,6.95,2.17,-sg*pi/2,'#13583b','white',east?(b.i===6?'←   Park Station':'←   Joubert Park'):'Newtown   ↑')
  }
  q.add(g,true);return g
}

// Parking courts gently darken underneath the covered loading platforms.
export function forecourt(parent,b){
  const w=b.w-26,d=b.d-26,front=b.z+d/2
  const floor=new Deck(true,b.x,front)
  const runs=[[-d,-58,0xa59fa0],[-58,-12,b.rank==='Bree'?0x928e86:0xe9e2db],[-12,0,0xb4aeaa]]
  for(let [a,z,tint] of runs){
    floor.face(-w/2,w/2,a,z,.205,a/12,0,z/12,w/12,tint)
  }
  floor.mesh(parent,mat.patches)
  const step=new Deck(true,b.x,front)
  step.face(-w/2,w/2,-5.2,0,.228,-2,0,0,w/2.6,0xc5bfb6)
  step.mesh(parent,mat.pave)
}
