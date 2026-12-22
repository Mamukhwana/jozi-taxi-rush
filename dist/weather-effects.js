// The Bree pooling patch is geometry only. It does not enter the road or
// collision graphs and reuses one mesh in both renderers.
import * as T from './three.module.js'
import {breeFlood} from './weather.js'

const spots=new WeakMap()
const rim=[
  [-1,0],[-.87,-.70],[-.54,-.9],[-.27,-.72],[.02,-1],[.31,-.86],[.63,-.97],
  [.93,-.72],[1,-.17],[.91,.58],[.65,.84],[.34,.54],[.01,.96],[-.34,.83],[-.63,.94],[-.91,.51]
]
export function curbWater(scene,depth){
  let surface=spots.get(scene)
  const fraction=Math.max(0,Math.min(1,(depth||0)/breeFlood.maxDepth))
  if(fraction<.025){
    if(surface)surface.visible=false
    return
  }
  if(!surface){
    const v=[0,0,0],ix=[]
    rim.forEach(([x,z],i)=>{
      v.push(x,0,z);ix.push(0,(i+1)%rim.length+1,i+1)
    })
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(v,3))
    g.setIndex(ix);g.computeVertexNormals()
    const m=new T.MeshPhongMaterial({color:0x546b6b,specular:0x8f9c9c,shininess:75,
      transparent:true,depthWrite:false})
    surface=new T.Mesh(g,m);surface.name='Bree gutter pooling'
    spots.set(scene,surface);scene.add(surface)
  }
  surface.visible=true
  surface.material.opacity=.62*fraction
  // Start above road markings, stay well below the .125 m pavement.
  // Scale the footprint, not the map, as the gutter fills and drains.
  surface.position.set(breeFlood.x,.021+breeFlood.maxDepth*fraction,breeFlood.z)
  surface.scale.set(breeFlood.length*(.28+.22*fraction),1,breeFlood.width*(.19+.31*fraction))
}
