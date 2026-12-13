import {towingScene} from './towing.js'
import {showDamage} from './damage.js'

// Simulation owns the claim clock. Only nearby incidents rent a visual rig.
// Each rig is reused, including the bed, winch and beacon materials.
export function insuranceFleet(scene,cpu,make,spares){
  const slots=[],limit=cpu?1:3
  function release(slot){
    const {hero,key}=slot
    slot.tow({towing:0})
    showDamage(hero,{damage:0})
    hero.userData.hazard?.(false)
    hero.rotation.set(0,0,0)
    scene.remove(hero)
    if(!spares.has(key))spares.set(key,[])
    spares.get(key).push(hero)
    slot.hero=null;slot.claim=null
  }
  return (game,dt)=>{
    const jobs=game.claims,p=game.walker||game.p
    if(!jobs?.length&&!slots.length)return
    const near=c=>(c.x-p.x)**2+(c.z-p.z)**2<(cpu?52:93)**2
    for(const slot of slots)if(slot.claim&&(!jobs?.includes(slot.claim)||!near(slot.claim.car)))release(slot)
    if(!jobs?.length)return
    for(const job of jobs){
      const car=job.car
      if(!near(car))continue
      let slot=slots.find(s=>s.claim===job)
      if(!slot){
        slot=slots.find(s=>!s.claim)
        if(!slot){
          if(slots.length>=limit)continue
          slot={tow:towingScene(scene,cpu)}
          slots.push(slot)
        }
        slot.key=car.model+car.color
        const hero=slot.hero=spares.get(slot.key)?.pop()||make(car)
        slot.claim=job
        hero.visible=true
        hero.position.set(car.x,.012,car.z)
        hero.rotation.set(0,-car.yaw,0)
        hero.userData.lod?.(8,false)
        hero.userData.brake?.(true)
        showDamage(hero,car)
        scene.add(hero)
      }
      const elapsed=game.time-job.start
      if(elapsed<1.2){slot.hero.userData.hazard?.(Math.sin(elapsed*10)>0);continue}
      // Slow loading movement followed by an accelerating departure.
      const drive=Math.max(0,elapsed-8)
      slot.tow({p:car,provider:job.provider,towing:Math.max(.001,5-(elapsed-1.2)/1.36),
        insured:true,departure:drive*drive*2.25},null,dt)
    }
  }
}
