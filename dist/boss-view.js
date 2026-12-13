import * as T from './three.module.js'
import {createLife} from './life.js'
import {vehicle} from './fleet.js'
import {stops} from './roads.js'
export function bossView(world){
 const root=new T.Group(),pool=new Map(),path=[]
 world.scene.add(root)
 const life=createLife(7,world.cpu)
 const guards=[0,1].map(i=>{
  const guard=life.rider(2+12*i)
  guard.name='Personal security'
  const vest=new T.Mesh(new T.BoxGeometry(.42,.49,.295),new T.MeshStandardMaterial({color:0x111824}))
  vest.position.y=1.22;guard.add(vest);root.add(guard)
  const cap=new T.Mesh(new T.SphereGeometry(.123,12,8),vest.material)
  cap.position.y=1.72;cap.scale.y=.66;guard.add(cap)
  return guard
 })
 function car(id,model,color){
  if(!pool.has(id)){
   const o=vehicle(model,color,false,3)
   world.shadow(o,model,false);o.userData.lod?.(5,false)
   if(id==='vip'+model){
    o.scale.set(1.07,1.04,1.12)
    o.traverse(m=>{
     if(m.isMesh&&m.material?.isMeshStandardMaterial&&/paint|body/i.test(m.name)){
      m.material=m.material.clone();m.material.metalness=.6;m.material.roughness=.19
     }
    })
   }
   pool.set(id,o);root.add(o)
  }
  const o=pool.get(id);o.visible=true;return o
 }
 let last
 return (game,dt)=>{
  const b=game.convoy,p=game.p
  root.visible=!!b
  if(!b)return
  if(last!==b){path.length=0;last=b}
  for(const o of pool.values())o.visible=false
  const vip=car('vip'+b.style,b.style,b.style==='sedan'?0x171827:0x273441)
  vip.position.copy(world.hero.position);vip.rotation.copy(world.hero.rotation)
  vip.visible=world.hero.visible;world.hero.visible=false
  vip.userData.drive?.(p.v,-p.steer*.34,dt);vip.userData.brake?.(p.braking||!p.v)
  vip.userData.hazard?.(b.stage==='conflict'&&Math.sin(game.time*14)>0)
  const dist=(a,c)=>Math.hypot(a.x-c.x,a.z-c.z)
  if(!path.length||dist(path[0],p)>.28){path.unshift({x:p.x,z:p.z,yaw:p.yaw});path.length=Math.min(path.length,64)}
  const lag=path.find(q=>dist(q,p)>10.5)||{x:p.x-11*Math.sin(p.yaw),z:p.z+11*Math.cos(p.yaw),yaw:p.yaw}
  const escort=car('escort','suv',0x111319)
  escort.position.set(lag.x,.012,lag.z);escort.rotation.y=-lag.yaw;escort.userData.drive?.(p.v,0,dt)
  for(let i=0;i<2;i++){
   const a=guards[i],side=i?1:-1,who=game.walker||p
   a.visible=!!game.walker||Math.abs(p.v)<1.5
   if(a.visible){
    a.position.set(who.x+side*1.54*Math.cos(who.yaw)-1.34*Math.sin(who.yaw),.03,who.z+side*1.54*Math.sin(who.yaw)+1.34*Math.cos(who.yaw))
    a.rotation.y=-who.yaw+side*1.1;a.userData.pose(game.time*5+i,Math.min(1,Math.abs(game.walker?.v||0)/2))
   }
  }
  b.fleet.slice(0,18).forEach((kind,i)=>{
   const s=stops[i%6],dir=s.z<0?1:-1
   if(dist(p,s)>105)return
   const taxi=car('unit'+i+kind,kind,0xfafafa)
   taxi.position.set(s.x+dir*(10+7*Math.floor(i/6)),.02,s.z-dir*1.2)
   taxi.rotation.y=-dir*Math.PI/2
   taxi.userData.hazard?.(Math.sin(game.time*6+i)>0)
  })
 }
}
