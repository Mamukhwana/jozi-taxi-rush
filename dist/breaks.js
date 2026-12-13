// A driver can request a stop during unloading, or rest at the kerb
// after settling the fare. The clock is frozen by the normal pause state.
export function breakChoice(g){
  if(!g||g.done||g.free||g.roam||g.walker||g.towing||g.washing||
    g.pickup||g.police?.checking||g.police?.prompt||Math.abs(g.p.v)>.65)return ''
  if(g.hold){
    if(!g.service.off||g.restedHere)return ''
    if(g.hold<g.visit.board)return g.restRequested?'Cancel break':'Break after drop-off'
    return 'Take a break'
  }
  return g.restStop?'Take a break':''
}
export function requestBreak(g){
  const choice=breakChoice(g)
  if(!choice)return false
  if(g.hold&&g.hold<g.visit.board){
    g.restRequested=!g.restRequested
    return false
  }
  return true
}
export function beginBreak(g){
  const stop=g.hold?g.target.name:g.restStop
  g.restRequested=false
  g.restedHere=!!g.hold
  g.restStop=null
  return stop
}
export function updateBreak(g){
  if(g.restStop&&(Math.abs(g.p.v)>.65||g.walker||g.roam||g.washing||g.towing||g.hold||
     Math.hypot(g.p.x-g.restX,g.p.z-g.restZ)>1.8))g.restStop=null
  return !!(g.hold&&g.restRequested&&g.hold>=g.visit.board&&!g.police?.checking)
}
export function offerBreak(g,stop){
  if(stop.off&&!g.done&&!g.restedHere){
    g.restStop=stop.place;g.restX=g.p.x;g.restZ=g.p.z
  }
  g.restRequested=false;g.restedHere=false
}
