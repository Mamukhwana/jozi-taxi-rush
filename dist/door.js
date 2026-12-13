// Passenger slider for the player minibuses. All coordinates are model
// metres: the kerb is on -X, the rear of the taxi is +Z.
// Cut the actual vehicle surfaces once. At rest the original, shared
// geometries are restored, so traffic and the garage never acquire doors.
import * as T from './three.module.js'

const doors=new WeakMap()
const railColour=0xa1a6aa, gasket=0x17181c, trim=0x2c2d31, yellow=0xf1b326
const eased=t=>t<=0?0:t>=1?1:t*t*(3-2*t)

// Clip a triangle against one convex opening. Every split interpolates the
// same weights for normals, UVs and colours, preserving the painted stripe,
// the glass mask and the highlights at the edges of the moving panel.
function split(source,planes,{panel=true,omit}={}){
  const attrs=Object.entries(source.attributes)
  const vertices=Array.from({length:source.attributes.position.count},(_,i)=>{
    const row=[]
    for(const [,a] of attrs)for(let j=0;j<a.itemSize;j++)row.push(a.array[i*a.itemSize+j])
    return row
  })
  const index=source.index.array, fixed=[],cut=[]
  function triangulate(out,polygon){
    for(let j=2;j<polygon.length;j++)out.push(polygon[0],polygon[j-1],polygon[j])
  }
  for(let i=0;i<index.length;i+=3){
    let inside=[index[i],index[i+1],index[i+2]]
    if(omit&&inside.every(k=>omit(vertices[k])))continue
    for(const distance of planes){
      let a=inside.at(-1),da=distance(vertices[a])
      const keep=[],reject=[]
      for(const b of inside){
        const db=distance(vertices[b])
        if((da<0)!==(db<0)){
          const t=da/(da-db),p=vertices[a],q=vertices[b]
          const v=vertices.push(p.map((x,k)=>x+t*(q[k]-x)))-1
          keep.push(v);reject.push(v)
        }
        if(db>=0)keep.push(b)
        else reject.push(b)
        a=b;da=db
      }
      triangulate(fixed,reject)
      if(keep.length<3){inside=[];break}
      inside=keep
    }
    if(panel)triangulate(cut,inside)
  }
  function part(indices){
    if(!indices.length)return null
    const ids=new Map(),geo=new T.BufferGeometry()
    geo.setIndex(indices.map(i=>{
      if(!ids.has(i))ids.set(i,ids.size)
      return ids.get(i)
    }))
    let offset=0
    for(const [name,{itemSize:n}] of attrs){
      const data=new Float32Array(n*ids.size)
      for(const [i,j] of ids)for(let k=0;k<n;k++)data[j*n+k]=vertices[i][offset+k]
      geo.setAttribute(name,new T.BufferAttribute(data,n))
      offset+=n
    }
    geo.normalizeNormals()
    geo.computeBoundingSphere()
    return geo
  }
  return [part(fixed),part(cut)]
}

// Batch interior fittings into a static draw and a second draw attached
// to the moving slider. Both use ordinary lit, vertex-coloured geometry.
const cube=new T.BoxGeometry(),tube=new T.CylinderGeometry(1,1,1,10)
const hardware=new T.MeshPhongMaterial({vertexColors:true,specular:0x24252a,shininess:40})
const up=new T.Vector3(0,1,0)
function fittings(parent,name){
  const pos=[],norm=[],rgb=[],indices=[]
  const vector=new T.Vector3(),tone=new T.Color(),direction=new T.Vector3()
  const centre=new T.Vector3(),scale=new T.Vector3(),rot=new T.Quaternion()
  function append(g,c){
    const offset=pos.length/3
    tone.setHex(c)
    const {position,normal}=g.attributes
    for(let i=0;i<position.count;i++){
      vector.fromBufferAttribute(position,i).multiply(scale).applyQuaternion(rot).add(centre)
      pos.push(vector.x,vector.y,vector.z)
      vector.fromBufferAttribute(normal,i).applyQuaternion(rot)
      norm.push(vector.x,vector.y,vector.z)
      rgb.push(tone.r,tone.g,tone.b)
    }
    for(let i of g.index.array)indices.push(i+offset)
  }
  function box(x,y,z,w,h,d,c){
    centre.set(x,y,z);scale.set(w,h,d);rot.identity();append(cube,c)
  }
  function link(a,b,w,c,depth=0){
    centre.fromArray(a)
    direction.fromArray(b).sub(centre)
    centre.addScaledVector(direction,.5)
    scale.set(w,direction.length()+.001,depth||w)
    rot.setFromUnitVectors(up,direction.normalize())
    append(depth?cube:tube,c)
  }
  function build(){
    const geom=new T.BufferGeometry()
    for(const [key,arr] of [['position',pos],['normal',norm],['color',rgb]])geom.setAttribute(key,new T.Float32BufferAttribute(arr,3))
    geom.setIndex(indices)
    const mesh=new T.Mesh(geom,hardware)
    mesh.name=name
    mesh.receiveShadow=mesh.castShadow=true
    parent.add(mesh)
  }
  return {box,link,build}
}

function interior(frame,slider,classic,edge,edgeEnd,front,rear,low,top,step){
  const {box,link,build}=fittings(frame,'Step well and passenger rails')
  const panel=fittings(slider,'Pressed door lining')
  const z=(front+rear)/2,w=rear-front
  const belt=classic?1.14:1.277, floor=classic?.46:.625
  // Profile follows the inward curve from the shoulder to the roof.
  const side=y=>classic?
    -.85+Math.max(0,y-1.12)*.158:
    -.936+Math.max(0,y-1.28)*.047+Math.max(0,y-1.58)*.098
  const left=side(step)
  const breaks=[low,edgeEnd,belt,classic?1.51:1.58,top]
  for(let j=1;j<breaks.length;j++){
    const a=breaks[j-1],b=breaks[j]
    for(let dir of [-1,1]){
      const corner=(y,inset,dz)=>[side(y)+inset,y,(dir<0?edge(y):rear)+dir*dz]
      link(corner(a,.052,.002),corner(b,.052,.002),.105,trim,.051)
      link(corner(a,.015,.003),corner(b,.015,.003),.024,gasket,.036)
      link(corner(a,.011,-.013),corner(b,.011,-.013),.019,0xc8c9c3,.023)
      panel.link(corner(a,.034,-.019),corner(b,.034,-.019),.053,0xbab9b4,.032)
      panel.link(corner(a,.045,-.031),corner(b,.045,-.031),.038,gasket,.031)
    }
  }
  box(side(top)+.059,top,z,.113,.053,w,trim)
  box(side(top)+.007,top-.016,z,.029,.025,w,gasket)
  box(side(top)+.018,top-.004,z,.017,.006,w-.025,railColour)
  panel.box(side(top)+.034,top-.013,z,.066,.035,w-.033,trim)
  panel.box(left+.039,belt-.028,z,.045,.041,w-.039,0x5d6062)
  panel.box(left+.039,(low+belt)/2,z+.053,.039,belt-low-.068,w-.15,0x383b3f)
  panel.box(left+.046,low+.029,z+.063,.042,.048,w-.162,trim)
  panel.box(left+.062,belt-.23,front+.22,.017,.14,.095,gasket)
  panel.box(left+.077,belt-.23,front+.22,.019,.087,.022,railColour)
  // Roller bracket and the concealed lower track.
  box(left+.032,low,z+.051,.066,.059,w-.104,gasket)
  box(left+.012,low+.022,z+.054,.023,.011,w-.117,railColour)
  panel.box(left+.058,low+.025,rear-.064,.088,.039,.072,gasket)

  // Two tread levels, recessed rubber strips and contrasting safety nosing.
  const z0=edge(low)+.042,z1=rear-.039,length=z1-z0,middle=(z0+z1)*.5
  const rise=(floor-step)*.5
  for(let i=0;i<2;i++){
    const y=step+i*rise,x=left+i*.204
    box(x+.104,(y+low-.025)/2,middle,.208,y-low+.025,length,trim)
    box(x+.104,y,middle,.206,.012,length-.011,0x55575a)
    for(let j=0;j<8;j++)box(x+.029+j*.022,y+.008,middle,.013,.005,length-.044,0x212225)
    box(x+.009,y-.004,middle,.016,.023,length-.014,i?railColour:yellow)
    for(let dir of [-1,1])box(x+.103,y+.005,middle+dir*(length/2-.016),.202,.022,.028,gasket)
  }
  box(left+.445,floor-.098,middle,.096,.192,length,trim)
  box(left+.424,floor-.008,middle,.045,.018,length,railColour)
  // The closed Quantum has a single dark under-seat volume. The open
  // model uses a walkable deck, a clear aisle and individual seat bases.
  if(classic){
    // Recessed footwell in the classic cab. Keep the lowered floor
    // continuous through the doorway and below all passenger benches.
    box(.119,floor-.038,.674,1.174,.076,3.368,0x292b2d)
    box(-.596,floor-.038,1.204,.345,.076,1.861,0x292b2d)
    for(const z of [-.326,.457,1.224,2.018]){
      for(const x of [-.182,.45]){
        if(x<0&&z===-.326)continue
        box(x,.609,z-.157,.083,.286,.317,0x292a2d)
      }
    }
  }else{
    box(.168,floor-.052,.042,1.45,.104,4.57,0x282a2e)
    box(0,floor-.046,1.361,1.699,.085,1.91,0x26282b)
    box(.855,.913,.291,.063,.661,4.199,0x24252a)
    for(let row of [-1.257,-.369,.483,1.338,2.139]){
      for(let x of row<-1?[-.505,.515]:[-.464,.358]){
        if(x<0&&row===-.369)continue
        const aisle=x<0&&row>0&&row<2
        const width=aisle?.319:row<-1?.531:.779
        const centre=aisle?-.224:x
        box(centre,.848,row-.185,width-.131,.418,.391,0x1e2023)
        box(centre,1.048,row-.174,width,.126,.464,0x35363a)
        box(centre,1.103,row-.165,width-.017,.038,.446,0x45464b)
        box(centre,1.135,row,width,.101,.121,0x292b30)
      }
    }
  }
  // Far window jambs, runners and the inner window tint can now be
  // seen across the vehicle through the doorway.
  const roof=top-.04
  const jambs=classic?[-.936,-.3,.335,1.14,2.015]:[-1.15,-.587,-.059,.497,.975,1.552,2.079]
  for(const [i,z] of jambs.entries()){
    const trimWidth=i%2?.027:.058
    link([-side(belt)-.06,belt,z],[-side(roof)-.058,roof,z],.043,trim,trimWidth)
    if(i%2)link([-side(belt)-.083,belt,z],[-side(roof)-.081,roof,z],.004,railColour,.006)
  }
  box(-left-.079,belt-.019,.387,.077,.071,3.252,trim)
  box(-side(roof)-.072,roof,.379,.094,.081,3.27,0x4d4c4b)
  if(classic){
    const pane=new T.Mesh(new T.PlaneGeometry(2.922,roof-belt),
      new T.MeshBasicMaterial({color:0x25303c,transparent:true,opacity:.58,depthWrite:false}))
    pane.rotation.set(0,-Math.PI/2,.15,'ZXY')
    pane.position.set(.758,(belt+roof)*.5,.491)
    pane.name='Siyaya inner privacy glass'
    frame.add(pane)
  }
  // Upholstery welts and an aisle-side seat grip under the first bench.
  const cushion=classic?.795:1.077,seatEdge=classic?-.226:-.03
  const seatBack=classic?-.326:-.369
  box(seatEdge-.003,cushion+.018,seatBack-.185,.011,.016,.366,0x636665)
  link([seatEdge-.008,cushion-.009,seatBack],[seatEdge-.008,cushion+.423,seatBack+.051],.012,0x5a5e62)
  link([seatEdge+.051,floor,seatBack-.304],[seatEdge+.051,cushion-.026,seatBack-.304],.024,0x575b61)
  link([seatEdge+.051,floor,seatBack-.314],[seatEdge+.051,floor,seatBack],.019,0x626365)
  const grip=cushion+(classic?.52:.408)
  for(let d of [0,.134])link([seatEdge+.072,grip-.117,seatBack+d],[seatEdge+.072,grip-.024,seatBack+d],.012,railColour)
  link([seatEdge+.072,grip-.024,seatBack],[seatEdge+.072,grip-.024,seatBack+.134],.015,0xc7c2aa)
  for(let i=0;i<8;i++)box(left+.513+i*.037,floor+.008,z-.174,.01,.006,.588,0x545454)
  // Satin trim and tread fixings catch the light around the door sill.
  for(let j of [-1,1]){
    const at=middle+j*(length*.5-.072)
    for(let k of [0,1])link([left+.204*k-.004,step+rise*k-.009,at],[left+.204*k+.004,step+rise*k-.009,at],.006,gasket)
  }
  for(let k of [0,1])box(left+.204*k+.003,step+rise*k-.039,middle,.008,.011,length-.035,0x636469)
  box(side(top)+.076,top-.04,middle,.067,.041,.225,0x5b5c5d)
  box(side(top)+.067,top-.061,middle,.041,.011,.18,0xfaf0c1)
  // Curved grab rail on the B-pillar, with dark rubber ferrules, a
  // warm enamel grip and bare stainless returns.
  const gripZ=front+.093
  for(let sign of [-1,1]){
    const a=sign<0?.762:top-.206, base=side(a),h=a-sign*.061
    box(base+.064,a,front+.022,.083,.076,.052,gasket)
    link([base+.059,a,front+.036],[base+.059,a,gripZ],.017,railColour)
    link([base+.059,a,gripZ],[left+.078,h,gripZ+.044],.017,railColour)
    link([left+.078,h,gripZ+.044],[left+.078,h-sign*.039,gripZ+.044],.020,gasket)
  }
  link([left+.078,.852,gripZ+.044],[left+.078,top-.302,gripZ+.044],.017,yellow)
  // Black rubber kick panel and a small red edge reflector.
  box(left+.109,step+.192,rear-.033,.187,.31,.04,0x222427)
  panel.box(left+.029,step+.16,edge(step+.16)-.004,.034,.079,.007,0xb32215)
  build();panel.build()
}

export function fitDoor(root,kind){
  if(doors.has(root))return doors.get(root)
  const classic=kind==='siyaya'
  const front=classic?-.937:-1.149,rear=classic?.316:.497
  const low=classic?.316:.333,step=classic?.36:.38,top=classic?1.81:1.95
  const width=rear-front
  const angle=classic?.36:.32
  const bevel=y=>(classic?-.894:-.999)-(y-low)*angle
  const edge=y=>Math.max(front,bevel(y))
  const frame=new T.Group(),slider=new T.Group(),parts=[]
  frame.name='Passenger entrance';slider.name='Left sliding door'
  const shellPlanes=[p=>-.684-p[0],p=>p[2]-front,p=>rear-p[2],p=>p[1]-low,p=>top-p[1],p=>p[2]-bevel(p[1])]
  // Give only the player's classic a slightly clearer pane when there
  // are people inside. Keep parked, traffic and showroom glass shared.
  const pane=classic&&root.getObjectByName('face-glass')
  let glass
  if(pane?.material?.transparent){
    const original=pane.material
    glass=pane.material=original.clone()
    glass.onBeforeCompile=original.onBeforeCompile
    glass.customProgramCacheKey=original.customProgramCacheKey
  }
  const shell=classic?['face-paint','face-glass','trim']:['side','inward','privacy','trim','Door seals and sills']
  // Retain an aperture on the vertex-colour fallback if a texture could
  // not be decoded. The fallback shell is made of paint and glass.
  if(!classic&&!root.getObjectByName('side'))shell.push('paint','glass')
  for(const mesh of root.children){
    if(!mesh.isMesh)continue
    const original=mesh.geometry
    if(mesh.name==='interior'||mesh.name==='cabin'){
      // Make room for an aisle at the left end of the first bench.
      const cabPlanes=[p=>-(classic?.239:.061)-p[0],p=>p[2]-front-.039,p=>(classic?.013:.252)-p[2],p=>p[1]-.611,p=>1.694-p[1]]
      const underSeat=([x,y,z])=>Math.abs(Math.abs(x)-.875)<1e-4&&Math.abs(y-.955)>.246&&Math.abs(Math.abs(z-.036)-2.35)<1e-4
      const floorSlab=([x,y,z])=>Math.abs(Math.abs(x)-.77)<.001&&y<.728&&y>.65&&Math.abs(Math.abs(z-.03)-2.16)<.06
      const [entry]=split(original,cabPlanes,{panel:false,omit:classic?floorSlab:underSeat})
      // Clear the tip-up seats beside the centre rows as each rider
      // passes. The matching cushions below fold back down into place.
      const [open]=split(entry,[p=>-.349-p[0],p=>p[0]+(classic?.732:.889),
        p=>p[2]+.002,p=>1.7-p[2],p=>p[1]-.745,p=>1.7-p[1]],{panel:false})
      entry.dispose()
      parts.push({mesh,original,open,skipCPU:mesh.userData.skipCPU})
    }else if(shell.includes(mesh.name)){
      const [open,moving]=split(original,shellPlanes)
      if(!moving)continue
      const panel=new T.Mesh(moving,mesh.material)
      panel.name='Slider '+mesh.name
      panel.castShadow=mesh.castShadow;panel.receiveShadow=mesh.receiveShadow
      slider.add(panel)
      parts.push({mesh,original,open,skipCPU:mesh.userData.skipCPU})
    }
  }
  const edgeEnd=low+(edge(low)-front)/angle
  interior(frame,slider,classic,edge,edgeEnd,front,rear,low,top,step)
  frame.add(slider);frame.visible=false
  const tips=[]
  const sesCabin=!!root.getObjectByName('Ses’fikile dashboard')
  for(const [i,z] of (classic?[1.224,.457]:[1.338,.483]).entries()){
    const tipped=new T.Group(),x=classic?-.352:-.357,y=classic?.792:1.056,w=classic?.342:.466
    tipped.position.set(x,y,z)
    const cushion=fittings(tipped,'Folding aisle seat')
    cushion.box(-w*.5,0,-.193,w,.098,.414,sesCabin?0x877559:0x474649)
    cushion.box(-w*.5,.226,.016,w,.391,.095,classic?0x4e5054:sesCabin?0xa79476:0x897a67)
    cushion.box(-w*.5,.475,.043,w*.52,.17,.109,classic?0x49494a:sesCabin?0xaa9c7e:0x897a67)
    cushion.build()
    tips.push({tipped,slot:i?11:7})
    frame.add(tipped)
  }
  root.add(frame)
  const door={
    host:root,
    x:classic?-.85:-.936,z:(front+rear)/2,width,step,top,
    prepare(occupancy,boarding){
      // The tipped cushion tucks against its hinge, leaving the window
      // side clear. Unfold progressively before the rider sits down.
      for(const {tipped,slot} of tips){
        const opened=eased((occupancy-slot)*2.2)
        tipped.rotation.z=-(1-opened)*1.5
        tipped.children[0].scale.y=.135+.865*opened
      }
      if(glass)glass.opacity=(occupancy||boarding) ? .64 : 1
      if(this.boarding!==boarding)this.set(this.amount||0,boarding)
    },
    set(t,boarding=this.boarding){
      this.amount=t;this.boarding=boarding
      const active=t>0||!!boarding
      if(active!==frame.visible){
        for(const {mesh,original,open,skipCPU} of parts){
          mesh.geometry=active?open:original
          mesh.userData.skipCPU=active?false:skipCPU
        }
        frame.visible=active
      }
      // First clear the body seals. The carriage then rolls aft and
      // decelerates into its stop, following the same rail in reverse.
      slider.position.set(-(classic?.119:.134)*eased(t/.241),0,width*.906*eased((t-.123)/.877))
    }
  }
  doors.set(root,door)
  return door
}
