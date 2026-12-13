// Passenger slots are in the same local metres as the seat backs in
// vehicles.js and siyaya.js. Fill rear to front and far side to aisle.
// That leaves the shortest path to the door for street pickups.
import * as T from './three.module.js'
const clamp=u=>Math.max(0,Math.min(1,u))
const step=u=>clamp(u)**2*(3-2*clamp(u))
const mix=(a,b,f)=>a+(b-a)*f
const plan=[false,true].map(small=>{
  const rows=small?[2.018,1.224,.457,-.326]:[2.139,1.338,.483,-.369]
  const width=small?.343:.392,edge=small?-.51:-.59
  return Array.from({length:14},(_,i)=>{
    const back=rows[Math.floor(i/4)],x=(1.5-i%4)*width
    const z=back-(small?.19:.218),walk=back-(small?.52:.55)
    const start=small?-.31:-.326,aisle=edge+.076
    const toRow=Math.abs(walk-start)/1.48,across=Math.abs(x-aisle)/1.29
    return {x,z,walk,aisle,start,toRow,across,seconds:toRow+across+.59,
      hip:small?.904:1.16,floor:small?.472:.637,small}
  })
})
export function seat(small,index){return plan[+small][index]}
export function seatPath(s,seconds){
  // Walk down the aisle, pivot to sidestep along the row, plant both
  // feet, ease back onto the cushion and finally straighten the spine.
  const line=step(seconds/s.toRow),cross=step((seconds-s.toRow)/s.across)
  const lower=step((seconds-s.toRow-s.across)/.59)
  const shoulder=step((seconds-s.toRow+.23)/.44)
  const pivot=step((seconds-s.toRow-s.across+.22)/.45)
  const forward=s.walk<s.start
  return {
    x:mix(s.aisle,s.x,cross),
    z:mix(mix(s.start,s.walk,line),s.z,lower),
    turn:mix(mix(forward?Math.PI:0,Math.PI*.53,shoulder),Math.PI,pivot),
    lower
  }
}

// Behind the tinted glass, combine occupied seats in one taxi-local
// draw. Their uniforms, hair and complexion come from the same costume
// IDs as the detailed actors at the door. No pose work while driving.
export function cabin(life){
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const group=new T.Group()
  group.name='Seated commuters'
  let small,lastCount=-1,passengers=[],pending,mesh
  function rebuild(count){
    if(count===lastCount)return
    lastCount=count
    if(mesh){group.remove(mesh);mesh.geometry.dispose();mesh=null}
    if(!count)return
    const parts=[]
    let vertices=0,indices=0
    for(let i=0;i<count;i++){
      const target=seat(small,i)
      const solid=life.seated(passengers[i],target)
      parts.push({target,solid})
      vertices+=solid.attributes.position.count;indices+=solid.index.count
    }
    const positions=new Float32Array(vertices*3),colours=new Float32Array(vertices*3)
    const topology=vertices<65536?new Uint16Array(indices):new Uint32Array(indices)
    let v=0,k=0
    for(const {target,solid} of parts){
      const p=solid.attributes.position.array
      colours.set(solid.attributes.color.array,v*3)
      for(const ix of solid.index.array)topology[k++]=ix+v
      for(let i=0;i<p.length;i+=3){
        positions[v*3]=target.x-p[i]
        positions[v*3+1]=p[i+1]+target.floor
        positions[v*3+2]=target.z-p[i+2]
        v++
      }
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.BufferAttribute(positions,3))
    geometry.setAttribute('color',new T.BufferAttribute(colours,3))
    geometry.setIndex(new T.BufferAttribute(topology,1));geometry.computeVertexNormals()
    mesh=new T.Mesh(geometry,material)
    mesh.name='Occupied seats'
    mesh.receiveShadow=true
    group.add(mesh)
  }
  return {
    reset(){
      pending=undefined;passengers=[];group.removeFromParent();rebuild(0)
    },
    rider(i){return passengers[passengers.length-1-i]},
    update(game,door,hail){
      if(!door.host||!life.seated)return
      if(group.parent!==door.host){
        group.removeFromParent();door.host.add(group)
        small=door.width<1.4;lastCount=-1
      }
      group.position.y=door.step-(small?.36:.38)
      const active=game.hold>0&&game.visit
      // A stop commits atomically when the simulation increments board.
      if(pending&&pending.visit!==active){
        passengers=pending.list
        pending=undefined;lastCount=-1
      }
      const occupied=Math.max(0,Math.min(14,game.board|0))
      if(occupied!==passengers.length){
        passengers.length=Math.min(occupied,passengers.length)
        while(passengers.length<occupied)passengers.push((passengers.length+9)%24)
        lastCount=-1
      }
      let count=occupied
      if(active){
        const {off,add}=game.service
        if(!pending){
          const list=passengers.slice(0,Math.max(0,occupied-off))
          for(let i=0;i<add;i++)list.push(hail??(game.index*5+i)%24)
          pending={visit:active,list}
        }
        // As each commuter rises, the matching articulated actor takes
        // over in the exact same spot. Seated riders keep their seats.
        for(let i=0;i<off&&count;i++){
          const target=seat(small,count-1)
          if(game.hold<active.alight+i*active.spacing-.52-target.seconds)break
          count--
        }
      }
      rebuild(count)
      group.userData.occupants=passengers
      group.userData.visibleSeats=count
    }
  }
}
