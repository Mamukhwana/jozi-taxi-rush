import {adminOwner,canPatrol} from './career.js'
import {stops} from './roads.js'
export const rivals=[
 {name:'Copper Loop',fleet:['siyaya','taxi']},
 {name:'Orchid Line',fleet:['commuter','hiacegl']},
 {name:'Sunset Circle',fleet:['quantumgl','taxi','impendulo']}
]
export function convoy(driver,identity,style,wars){
 const d=driver.d
 if(!canPatrol(d,identity)||!['sedan','suv'].includes(style))return null
 d.fleet??=[]
 d.acquired??=[]
 const rivalsLeft=()=>rivals.find(r=>!d.acquired.includes(r.name))
 let position=0,started=null,opponent=null
 const trip={style,armoured:adminOwner(identity),wars,guards:2,stage:'drive',target:stops[0],fleet:d.fleet,
  tick(g,signal){
   if(g.walker||g.washing||g.towing||g.police?.checking)return
   if(started===null){
    if(g.roam!==trip.target||!g.near||Math.abs(g.p.v)>1.5)return
    started=g.time
    opponent=wars?rivalsLeft():null
    trip.stage=opponent?'conflict':'inspection'
    signal(opponent?'Gunfire nearby · '+opponent.name+' · Security responding':'Fleet inspection · '+trip.target.name,3,!!opponent)
    return
   }
   if(g.time-started<4)return
   if(opponent){
    // Fictional, automatic story encounter. No combat controls or aiming.
    if(!trip.armoured&&Math.random()<.45){
     trip.stage='evacuated';return
    }
    if(!d.acquired.includes(opponent.name)){
     d.acquired.push(opponent.name);d.fleet.push(...opponent.fleet);driver.save()
     signal('Rival boss killed · '+opponent.name+' acquired · +'+opponent.fleet.length+' taxis',5)
    }
   }else signal('Inspection complete · '+d.fleet.length+' taxis in service',3)
   started=null;trip.stage='drive'
   trip.target=stops[++position%stops.length]
   g.explore(trip.target,true)
  }}
 return trip
}
