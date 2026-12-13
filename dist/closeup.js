// Hero-only pressed trim and optical fittings. Coordinates are in rig
// space and ride with the stamped panel during a drop or an impact.
import {compact} from './device.js'
import {capDepth} from './cap-depth.js'
import * as T from './three.module.js'
import {night} from './time.js'

const remounted=new WeakMap(),cache=new Map(),tau=2*Math.PI
const black=0x101218,edge=0x474c56,silver=0xbcc3cc,white=0xf8fbff
const chrome=new T.MeshPhongMaterial({vertexColors:true,specular:0x9296a2,shininess:94})
chrome.name='Polished metal'
const covers=new T.MeshPhongMaterial({vertexColors:true,specular:0xfafaff,shininess:157,
  transparent:true,depthWrite:false,opacity:.135})
covers.name='Lens glass'
covers.onBeforeCompile=s=>{
  s.uniforms.trafficDark=night
  s.vertexShader='varying vec3 lensLocal;varying vec2 lensCell;\n'+s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nlensLocal=position;lensCell=uv;')
  s.fragmentShader='varying vec3 lensLocal;varying vec2 lensCell;uniform float trafficDark;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    float head=step(lensLocal.z,0.)*step(.52,diffuseColor.b);
    float tail=step(.1,lensLocal.z)*step(diffuseColor.b,.21);
    vec2 aperture=(lensCell-.5)*vec2(2.05,2.32);
    float radius=dot(aperture,aperture);
    float core=exp(-3.1*radius);
    float fresnelRing=exp(-11.*abs(radius-.49));
    float shine=trafficDark*(head*(.27+.77*core+.14*fresnelRing)+tail*(.26+.42*exp(-1.35*radius)));
    float rim=1.-abs(dot(normal,normalize(vViewPosition)));
    vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    float grooves=.5+.5*cos(lensLocal.x*1320.);
    grooves*=1.-smoothstep(.001,.005,fwidth(lensLocal.x));
    float band=1.-smoothstep(.0,.083,abs(reflected.y-.28+.045*grooves));
    float catchlight=band*(.42+.58*grooves);
    outgoingLight+=vec3(.73,.8,.92)*catchlight*(1.-trafficDark);
    diffuseColor.a=min(1.,diffuseColor.a+.31*catchlight+.36*pow(rim,2.1)+shine*.59);
    vec3 filament=vec3(2.8,2.17,1.44)*(1.+.27*grooves+core);
    outgoingLight+=shine*(filament*head+vec3(1.9,.031,.002)*tail);
    #include <opaque_fragment>
  `)
}

class Batch{
  pos=[];rgb=[];ix=[];uv=[]
  quad(a,b,c,d,e,hex){
    const n=this.pos.length/3
    this.pos.push(...a,...b,...c,...d)
    const colour=new T.Color(hex)
    for(let i=0;i<4;i++)this.rgb.push(colour.r,colour.g,colour.b)
    if(((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))*e<0)
      this.ix.push(n,n+2,n+1,n,n+3,n+2)
    else this.ix.push(n,n+1,n+2,n,n+2,n+3)
  }
  finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    if(this.uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setIndex(this.ix);g.computeVertexNormals();g.computeBoundingSphere()
    return g
  }
}

function details(root,kind){
  const classic=kind==='siyaya'||kind==='inyathi',newer=kind==='quantumgl'||kind==='quantumvx'
  const shell=root.getObjectByName(classic?'face-paint':'rear')
  if(!shell)return null
  const trim=new Batch(),lens=new Batch()
  const zAt=capDepth(shell)
  function emblem(e,y,w){
    const start=zAt(e,0,y)
    if(start===null)return
    const slope=((zAt(e,0,y+.025)??start)-(zAt(e,0,y-.025)??start))/.05
    const project=(u,v,depth)=>[u*w,y+v*w,start+v*w*slope+e*(depth*w+(classic&&e<0?.029:.003))]
    // A dark enamel bed, the elliptical rolled outer lip and two
    // interlocking ovals with varying widths at the shoulder and foot.
    const loop=(rx,ry,cy,bx,by,depth,offset=0,count=48)=>{
      count=compact?16:Math.min(count,32)
      const section=[[0,0],[.16,.033],[.39,.047],[.78,.036],[1,.005]]
      const point=(a,j)=>{
        const [t,d]=section[j],s=Math.sin(a)
        return project((rx-t*bx)*Math.cos(a),cy+(ry-t*by)*s+offset*t,depth+d)
      }
      for(let i=0;i<count;i++){
        const a=i*tau/count,b=(i+1)*tau/count
        const top=Math.sin((a+b)*.5)
        const tone=top>.22?[edge,0xedeff3,0xa0a8b4,0x565960]:
          top<-.27?[0x3d444d,0x747c88,0xe8ecef,0x464955]:[0x484d56,silver,0xe1e6e9,0x535861]
        for(let j=0;j<4;j++)trim.quad(point(a,j),point(b,j),point(b,j+1),point(a,j+1),e,tone[j])
      }
    }
    const bed=(a,r,h)=>project(Math.cos(a)*r,Math.sin(a)*r*.65,h-.018)
    const bedCount=compact?16:32
    for(let i=0;i<bedCount;i++){
      const a=i*tau/bedCount,b=(i+1)*tau/bedCount
      trim.quad(bed(a,1.017,-.052),bed(b,1.017,-.052),bed(b,1,.043),bed(a,1,.043),e,black)
      trim.quad(bed(a,1,.043),bed(b,1,.043),bed(b,0,.058),bed(a,0,.058),e,i<24?0x1c232b:0x0d1013)
    }
    loop(1,.65,0,.127,.11,.059)
    loop(.261,.596,-.006,.142,.158,.084,.072,36)
    loop(.759,.323,.251,.159,.123,.102,.021,44)
  }
  if(kind!=='impendulo'&&kind!=='inyathi'){
    const centres={taxi:.963,commuter:1.061,hiacegl:1.061,quantumgl:.981,quantumvx:.958}
    if(!classic)emblem(-1,centres[kind],newer?.102:.092)
    emblem(1,classic?1.007:1.139,classic?.071:.084)
  }

  // Chrome highlight over a black return. Keep the undersides darker than
  // the edges so the louvers read even without a reflection probe.
  function bar(e,x1,x2,y,h,d,tones,steps=8){
    let prev
    for(let i=0;i<=steps;i++){
      const x=x1+(x2-x1)*i/steps,z=zAt(e,x,y)
      if(z===null){prev=null;continue}
      const q=(f,k)=>[x,y+f*h,z+e*(d+k)]
      const row=[q(0,-.004),q(.2,0),q(.79,.001),q(1,-.002)]
      if(prev)for(let j=0;j<3;j++)trim.quad(prev[j],row[j],row[j+1],prev[j+1],e,tones[j])
      prev=row
    }
  }
  const satin=[0x24292f,0x808994,0xd9e0e8],dark=[black,0x25282f,0x565b62]
  // Form a metal strip on the actual shell instead of a fixed plane.
  // The folded edges stay readable in silhouette and catch street lights.
  function pressing(x0,y0,x1,y1,width,depth,tones,count=6){
    let prev
    const len=Math.hypot(x1-x0,y1-y0),dx=(y0-y1)/len,dy=(x1-x0)/len
    for(let i=0;i<=count;i++){
      const t=i/count,x=x0+t*(x1-x0),y=y0+t*(y1-y0),z=zAt(1,x,y)
      if(z===null){prev=null;continue}
      const profile=(u,d)=>[x+dx*width*u,y+dy*width*u,z+d]
      const row=[profile(-.5,.001),profile(-.32,depth),profile(.32,depth),profile(.5,.001)]
      if(prev)for(let j=0;j<3;j++)trim.quad(prev[j],row[j],row[j+1],prev[j+1],1,tones[j])
      prev=row
    }
  }
  if(classic){
    // The classic's front fittings come from classics.js. Keep rear
    // hardware here so it shares the curved lens draw with the H200.
    bar(1,-.328,.328,.858,.007,.026,satin)
  }else{
    bar(1,-.382,.382,1.03,.009,.032,satin)
    for(const h of [.505,.516])bar(1,-.788,.788,h,.006,.01,dark,14)
  }
  if(!classic){
    const vx=kind==='quantumvx',van=kind==='impendulo'
    const tip=newer?.728:van?.689:.625
    const base=1.261,top=base+.052
    pressing(-.043,base,.39,top,.028,.035,[0x111216,0x17181c,0x34353b],7)
    pressing(.121,top-.009,tip,top+.013,.019,.044,[0x090a0c,0x141619,0x0a0c0e],8)
    pressing(.235,top+.002,.561,top+.022,.008,.046,[0x252626,0x303136,0x35363a],5)
    bar(1,-.073,-.004,base-.013,.031,.035,dark,3)
    if(newer){
      const brushed=[0x30313a,0x9fa6b1,0xf4f5f7]
      const end=vx?1.176:1.078,h=vx?.064:.044
      pressing(-.744,end,-.367,1.033,h,.036,brushed)
      pressing(.367,1.033,.744,end,h,.036,brushed)
      bar(1,-.376,.376,1.033-h*.5,h,.036,brushed)
    }
    // Shallow roof visor with a black lower return and stop lamp.
    // All coordinates stay in local space as body length varies by model.
    if(newer||kind==='hiacegl'){
      const y=vx?1.964:1.998,d=vx?.078:.054
      const shade=vx?[0x101115,0x39393e,0x55575f]:kind==='hiacegl'?
        [0x252a30,0x8b939f,0xc1c8d0]:[0x282b31,0xb4b7bb,0xf4f4f4]
      pressing(-.713,y,.713,y,.061,d,shade,14)
    }
    // Recessed grab handle and key barrel below the glass.
    bar(1,-.146,.146,.977,.015,.025,dark,4)
    for(const sign of [-1,1]){
      const side=newer?.772:van?.790:.806
      pressing(sign*side,.62,sign*side,newer?1.343:1.187,.008,.005,dark,9)
      const x=sign*.774
      pressing(x,.518,x,.593,.008,.006,dark,4)
    }
  }else{
    for(const s of [-1,1])pressing(s*.697,.56,s*.697,1.071,.008,.005,dark)
    bar(1,-.642,.642,.481,.009,.009,dark,8)
  }
  // A convex polycarbonate shell above the reflector cells.
  function light(e,x1,x2,y1,y2,colour,depth){
    const nx=compact?4:6,ny=compact?3:4
    let prev
    for(let i=0;i<=nx;i++){
      const tx=i/nx,x=x1+(x2-x1)*tx,row=[]
      for(let j=0;j<=ny;j++){
        const ty=j/ny,y=y1+(y2-y1)*ty+(e<0&&newer?.061*tx:0),z=zAt(e,x,y)
        if(z===null)return
        const bulge=Math.sin(tx*Math.PI)*Math.sin(ty*Math.PI)
        row.push([x,y,z+e*(depth+.011*bulge)])
      }
      if(prev)for(let j=0;j<ny;j++){
        lens.quad(prev[j],row[j],row[j+1],prev[j+1],e,colour)
        lens.uv.push((i-1)/nx,j/ny,tx,j/ny,tx,(j+1)/ny,(i-1)/nx,(j+1)/ny)
      }
      prev=row
    }
  }
  // Flush plate fasteners with a slotted cap. The H200 number plate is
  // mounted in a carrier, while the H100 has a stamped recess.
  function fastener(e,x,y,z,r){
    const q=(t,u,d)=>[x+u*r*Math.cos(t),y+u*r*Math.sin(t),z+e*d]
    for(let i=0;i<12;i++){
      const a=tau*i/12,b=tau*(i+1)/12
      trim.quad(q(a,1,.002),q(b,1,.002),q(b,.73,.005),q(a,.73,.005),e,edge)
      trim.quad(q(a,.73,.005),q(b,.73,.005),q(b,0,.006),q(a,0,.006),e,i<6?silver:0x6a6d78)
    }
  }
  for(const s of [-1,1]){
    for(const e of [-1,1]){
      const x=(classic&&e<0?.207:.237)*s,y=classic?(e<0?.406:.705):e<0?(newer?.532:.402):.886
      const reg=root.getObjectByName('registration')
      const z=capDepth(reg||shell)(e,x,y)
      if(z!==null)fastener(e,x,y,z,.008)
    }
    if(classic){
      light(1,.711*s,.811*s,.619,.756,0xd90c13,.006)
      light(1,.711*s,.811*s,.9,1.012,0xd90c13,.006)
      for(const h of [.753,.82,.89])bar(1,.712*s,.818*s,h,.004,.006,dark,3)
    }else{
      const van=kind==='impendulo'
      const low=newer?.887:van?.818:.788,high=newer?1.007:1.016
      light(-1,(newer?.478:van?.49:.538)*s,.807*s,low,high,white,.005)
      light(-1,.808*s,.895*s,low,high,0xffcc8f,.004)
      if(newer)light(-1,.671*s,.737*s,.416,.685,white,.005)
      const inner=newer?.783:van?.805:.819
      light(1,inner*s,.923*s,newer?.637:.682,.777,0xd91820,.005)
      light(1,inner*s,.923*s,.965,newer?1.35:van?1.197:1.143,0xd91820,.005)
      for(const h of [.78,.954])bar(1,.822*s,.908*s,h,.005,.006,dark,4)

    }
  }
  return [trim.finish(),lens.finish()]
}

export function closeup(root,kind){
  if(!['taxi','commuter','hiacegl','quantumgl','quantumvx','impendulo','siyaya','inyathi'].includes(kind))return
  // The fleet LOD carries a flat stamped badge in the trim batch. Drop
  // that piece only on the close model, without mutating shared geometry.
  const trim=root.getObjectByName('trim')
  if(kind!=='siyaya'&&kind!=='inyathi'&&trim){
    const src=trim.geometry
    if(!remounted.has(src)){
      const indices=src.index.array,p=src.attributes.position,keep=[]
      for(let i=0;i<indices.length;i+=3){
        const k=indices[i],x=p.getX(k),y=p.getY(k),z=p.getZ(k)
        const crest=Math.abs(x)<.09&&(
          (z< -2.58&&Math.abs(y-1.082)<.055)||(z>2.64&&Math.abs(y-1.139)<.056))
        if(!crest)keep.push(k,indices[i+1],indices[i+2])
      }
      const g=new T.BufferGeometry()
      for(const [name,attr] of Object.entries(src.attributes))g.setAttribute(name,attr)
      g.setIndex(keep);g.computeBoundingSphere()
      remounted.set(src,g)
    }
    trim.geometry=remounted.get(src)
  }
  if(!cache.has(kind))cache.set(kind,details(root,kind))
  const list=cache.get(kind)
  if(!list)return
  for(const [i,geometry] of list.entries()){
    const m=new T.Mesh(geometry,i?covers:chrome)
    m.name=i?'Lamp covers':'Polished badges and grille'
    m.receiveShadow=!i
    root.add(m)
  }
}
