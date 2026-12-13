// H200 high-roof rear. Local metres project onto the millimetre-scaled
// end-cap atlas. The base fleet shell remains shared and unmodified.
import * as T from './three.module.js'
import {capDepth} from './cap-depth.js'
import {compact} from './device.js'

const assemblies=new WeakMap()
const hardware=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:43,specular:0x28292c})
const fittings='Hatch seals and moulded step'
function surface(){
  const p=[],col=[],uv=[],index=[],c=new T.Color()
  return {
    // Cross sections of a pressing share vertices along the length.
    sweep(along,across,point,reverse=false){
      const base=p.length/3,w=along.length
      across.forEach((row,j)=>along.forEach((u,i)=>{
        const [x,y,z,ink=0xffffff,uMap=x]=point(u,row,i,j)
        p.push(x,y,z)
        uv.push((uMap+1.05)/4.2,(y-.09)/2.23)
        c.setHex(ink);col.push(c.r,c.g,c.b)
        if(i&&j){
          const n=base+j*w+i
          if(reverse)index.push(n-w-1,n,n-w,n-w-1,n-1,n)
          else index.push(n-w-1,n-w,n,n-w-1,n,n-1)
        }
      }))
    },
    geometry(){
      const g=new T.BufferGeometry()
      for(const [name,array,size] of [['position',p,3],['color',col,3],['uv',uv,2]])
        g.setAttribute(name,new T.Float32BufferAttribute(array,size))
      g.setIndex(index)
      g.computeVertexNormals()
      g.computeBoundingSphere()
      return g
    }
  }
}
const mirror=a=>[...a.slice(1).reverse().map(x=>-x),...a]
const gasket=0x18171b
const curvature=x=>.017*Math.sin((x-.807)/.127*Math.PI)
function make(shell){
  const depth=capDepth(shell),rubber=surface(),press=surface()
  const z=(x,y)=>depth(1,x,y)??depth(1,x*.97,y)
  const point=(x,y,d,c)=>[x,y,z(x,y)+d,c]
  // The body-colour return rounds into the gasket below the rear glass.
  // Map the ribbon and tape onto the rolled edge of the door as well.
  const gateY=compact?[.524,.62,.708,.89,1.052,1.177,1.248]:[.524,.533,.571,.612,.66,.708,.788,.897,.976,1.05,1.104,1.159,1.178,1.209,1.248]
  const lensX=compact?[.807,.822,.85,.884,.907,.924,.934]:[.807,.813,.824,.843,.865,.887,.904,.919,.929,.934]
  const lift=x=>.004+curvature(x)
  for(const s of [-1,1]){
    press.sweep([[.766,.001],[.793,.004],[.8,.005],[.805,.002]],gateY,
      ([x,d],y)=>point(s*x,y,d),s<0)
    rubber.sweep([[.803,.004,0x6a6a6b],[.805,.004,gasket],[.81,.007,0x201e24],[.812,.003,0x53535c]],gateY,
      ([x,d,c],y)=>point(s*x,y,d,c),s<0)
    // Convex ruby/clear lens and its return around the rear quarter.
    // The live stop and flasher inserts are fitted over this surface.
    const rows=[.663,.674,.694,.782,.87,.96,1.048,1.118,1.16,1.175]
    press.sweep(lensX,rows,(x,y)=>{
      const edge=Math.min(1,(y-.663)/.016,(1.175-y)/.016)
      return point(s*x,y,.003+edge*lift(x))
    },s<0)
    rubber.sweep([[.808,.008,gasket],[.812,.013,0x610318],[.815,.015,0xbe1b2d],[.817,.012,0xf47675]],
      rows,(a,y)=>point(s*a[0],y,a[1],a[2]),s<0)
    for(const h of [.665,.788,.873,.956,1.17]){
      const outside=h===.665||h===1.17
      const strip=compact?[[-.003,.003,0x370717],[.003,.004,0xad1429]]:outside?[[-.004,.003,0x28131d],[0,.009,0x520715],[.003,.004,gasket]]:
        [[-.004,.004,0x590619],[0,.006,0x91031b],[.002,.005,0xe54d53],[.004,.003,0x580a16]]
      rubber.sweep(lensX,strip,(x,[dy,d,col])=>point(s*x,h+dy,d+(outside?.003:lift(x)),col),s<0)
    }
  }
  // Rolled top edge under the roof skin. The rounded corners meet the
  // vertical weatherstrips in the body atlas at 2.20 m.
  const lid=mirror([0,.228,.423,.565,.622,.657,.674,.687,.696])
  rubber.sweep(lid,[[-.007,.002,0xbebdbd],[-.003,.004,0x343338],[.002,.004,0x24222a],[.005,.002,0xb2b0b2]],
    (x,[h,d,c])=>point(x,2.225+h-.028*((Math.max(0,Math.abs(x)-.615)/.081)**3),d,c))
  rubber.sweep(mirror([0,.217,.432,.605,.715,.778,.795,.805]),
    [[1.24,.002,0xaaa9ab],[1.245,.008,0x3f3d42],[1.252,.011,gasket],[1.259,.004,0x242329]],
    (x,[y,d,c])=>point(x,y,d,c))

  // Wiper hinge cap and the rubber bush seated against the lower
  // glass. The arm already belongs to the polished fittings batch.
  const nCap=compact?8:14
  const angles=Array.from({length:nCap+1},(_,i)=>2*Math.PI*i/nCap)
  rubber.sweep(angles,[[.024,.005,0x101114],[.021,.032,0x17181b],[.016,.039,0x3c3d45],[.003,.04,0x252529]],
    (a,[r,d,c])=>point(-.042+r*Math.cos(a),1.264+r*Math.sin(a),d,c))

  // A continuous U-shaped pressing around the plate pocket. Sample a
  // neighbouring blank portion of enamel so the old flat border does
  // not show through the raised fold.
  const loop=[[0,.74,0,-1],[.18,.74,0,-1],[.308,.74,0,-1],[.351,.74,0,-1],
    [.371,.745,.5,-.866],[.386,.76,.866,-.5],[.391,.78,1,0],[.391,.819,1,0],
    [.391,.888,1,0],[.391,.954,1,0],[.391,.989,1,0]]
  const both=[...loop.slice(1).reverse().map(([x,y,a,b])=>[-x,y,-a,b]),...loop]
  press.sweep(both,[[.034,.001,0xffffff],[.022,.008,0xfcfcfc],[.009,.013,0xfbfafa],
    [-.006,.016,0xf5f5f6],[-.016,.016,0xe7e8e9],[-.024,.015,0xdedfe2],[-.034,.012,0xf7f7f7]],
    ([x,y,a,b],[w,d,c])=>{
      const u=x+a*w,v=y+b*w
      return [u,v,z(u,v)+d,c,.46]
    })
  const tray=mirror([0,.14,.26,.328,.366,.389])
  rubber.sweep(tray,[[.946,.005,0xdbdadb],[.961,.008,0xa4a4aa],[.977,.011,0x74747a],[.989,.014,0x232124]],
    (x,[y,d,c])=>point(x*.98,y,d,c))
  // The grab handle rolls over the pocket and down at the ends.
  // Keep a clear aperture around the original chrome lock barrel.
  const grip=mirror([0,.146,.191,.227,.318,.373,.386,.393])
  rubber.sweep(grip,[[.98,2.666,0x17171d],[.986,2.68,0x0f1015],[.994,2.687,0x202027],
    [1.004,2.685,0x191a1e]],(x,[y,d,c])=>{
      const end=Math.max(0,(Math.abs(x)-.372)/.021)
      return [x,y+.011*end*end,d-.008*end*end,c]
    })
  // Black plate carrier, downturned lip and the rubber seal behind it.
  const frame=[[.27,.064,2.646,0x101115],[.27,.064,2.675,0x24252b],[.264,.059,2.678,0x53565c]]
  rubber.sweep([[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]],frame,
    ([a,b],[w,h,d,c])=>[a*w,.886+b*h,d,c])

  // Full-width thermoplastic bumper. The upper ledge projects beyond
  // the skin, tapering into the tighter radius of each corner.
  const radius=mirror(compact?[0,.36,.61,.76,.823,.866,.898,.915,.924]:[0,.24,.43,.61,.718,.76,.791,.821,.852,.873,.89,.902,.915,.924])
  rubber.sweep(radius,[
    [.312,.002,0x101116],[.318,.006,0x202026],[.327,.009,0x313136],
    [.343,.011,0x24242b],[.37,.012,0x27282d],[.416,.011,0x303138],
    [.454,.01,0x34353c],[.48,.009,0x292a2f],[.496,.008,0x44464d],
    [.509,.009,0x45464a],[.515,.008,0x1b1b20],[.519,.005,0x111217]],
    (x,[y,d,c])=>point(x,y,d+Math.max(0,.82-Math.abs(x))*.008,c))
  const step=mirror([0,.215,.421,.609,.678,.704,.719,.733,.743,.749])
  rubber.sweep(step,[
    [.461,.018,0x15151a],[.467,.027,0x111116],[.474,.035,0x222227],
    [.493,.036,0x2b2b31],[.506,.043,0x45454b],[.515,.046,0x36373e],
    [.52,.029,0x28282b],[.521,.006,0x17171c]],
    (x,[y,d,c])=>{
      const t=Math.min(1,(.749-Math.abs(x))/.042)
      return point(x,y+(1-t)*(.493-y)*.65,.009+t*(d-.009),c)
    })
  // Raised grip ribs turn down over the outer edge. Use wider spacing on
  // low-memory devices, where these end up subpixel in the chase camera.
  const n=compact?18:31
  for(let i=-n;i<=n;i++){
    const x=.688*i/n
    rubber.sweep([[-.005,0,0x17171d],[0,.006,0x61626b],[.005,0,0x292a2d]],
      [[.475,.036],[.499,.041],[.514,.047],[.52,.03]],
      ([dx,h,c],[y,d])=>point(x+dx,y+h*Math.max(0,(y-.507)*75),d+h,c))
  }
  return [rubber.geometry(),press.geometry()]
}

// Keep the original light meshes attached to their animation callbacks.
// The covers and flashers contain both front and rear components.
const raised=new WeakMap()
function fitLight(mesh){
  if(!mesh)return
  if(!raised.has(mesh.geometry)){
    const geo=mesh.geometry.clone(),{position:p,normal}=geo.attributes
    const n=new T.Vector3()
    for(let i=0;i<p.count;i++){
      const x=Math.abs(p.getX(i))
      if(p.getZ(i)<=2||x<=.8)continue
      p.setZ(i,p.getZ(i)+.012+curvature(x))
      // Transform only rearward normals by the local inverse transpose.
      n.fromBufferAttribute(normal,i)
      const slope=Math.sign(p.getX(i))*(curvature(x+.001)-curvature(x-.001))/.002
      n.x-=n.z*slope
      n.normalize()
      normal.setXYZ(i,n.x,n.y,n.z)
    }
    geo.computeBoundingSphere()
    raised.set(mesh.geometry,geo)
  }
  mesh.geometry=raised.get(mesh.geometry)
}
export function fitSesRear(root){
  const shell=root.getObjectByName('rear')
  if(!shell?.material.map||root.getObjectByName(fittings))return
  if(!assemblies.has(shell.geometry))assemblies.set(shell.geometry,make(shell))
  const [moulding,pressed]=assemblies.get(shell.geometry)
  for(const name of ['tail','indicators','Lamp covers'])fitLight(root.getObjectByName(name))
  for(const [name,geometry,material] of [[fittings,moulding,hardware],['Pressed liftgate and lamp pods',pressed,shell.material]]){
    const mesh=new T.Mesh(geometry,material)
    mesh.name=name
    mesh.receiveShadow=true
    root.add(mesh)
  }
}
