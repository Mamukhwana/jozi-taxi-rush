import assert from 'node:assert/strict'
import {Shift} from '../dist/sim.js'
import {lights} from '../dist/roads.js'

const g=new Shift()
const horizontal=g.cars.lines.find(({l,lane,side})=>l.h&&l.c===0&&side===1&&lane===-5.62)
const junction=horizontal.intersections.find(n=>n.x===525)
const vertical=g.cars.lines.find(({l,side,lane,intersections})=>!l.h&&side===1&&lane===junction.x+5.62&&intersections.includes(junction))
const clear=()=>g.cars.crossings.forEach(count=>count.fill(0))
const car=(id,length,u,config,v)=>({id,length,u,v,cruise:12,x:config.l.h?u:config.lane,
  z:config.l.h?config.lane:u,yaw:config.l.h?Math.PI/2:Math.PI,ignore:0,nextLight:0})
const install=(a,b=[])=>{
  horizontal.list=a;vertical.list=b
  g.cars.lines=[horizontal,vertical]
  g.cars.all=[...a,...b]
  g.cars.adjust=()=>{}
  g.cars.factor=1
  Object.assign(g.p,{x:junction.x-28,z:16,v:0})
  clear()
}
const tick=(n=1)=>{for(let i=0;i<n;i++)g.tick(1/60,{})}

// At a light change the preceding phase may still be clearing the right
// side of the box. The new phase waits even though its signal is green.
{
  const old=car(1,5.38,junction.x-7,horizontal,2)
  const waiting=car(2,5.38,-13,vertical,9)
  install([old],[waiting])
  old.crossing=junction
  g.cars.crossings[0][junction.id]=1
  g.time=0
  while(lights(junction,g.time)[1]!==2)g.time+=1/60
  tick(10)
  assert(waiting.u<=-13,'green approach entered before crossing cleared')
  tick(380)
  assert(old.u>junction.x+10.4,'previous crossing traffic never cleared')
  assert(waiting.u>0,'green approach failed to resume after clearance')
}

// Longer cars retain space for both full bodies; tests use heavier
// synthetic vehicles to exercise the part above the historic minimum.
{
  const rear=car(3,6.4,junction.x-35,horizontal,12)
  const lead=car(4,6.2,rear.u+7,horizontal,0)
  install([rear,lead])
  g.time=0
  for(let i=0;i<200;i++){
    tick()
    assert(lead.u-rear.u>=6.85-1e-9,'following cars overlapped')
  }
}
console.log('Junction occupancy survived signal hand-off; long vehicles kept full-body headway.')
