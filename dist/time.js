// One in-game minute lasts 2.5 seconds. Lighting is shared by the sky,
// vehicles, buildings, asphalt and both renderers.
export const night={value:0}
export const shifts=[
  {title:'Morning rush',start:6*60+5},
  {title:'Daytime',start:11*60},
  {title:'Evening rush',start:17*60},
  {title:'Night shift',start:21*60},
  {title:'Early start',start:5*60},
  {title:'Peak traffic',start:7*60}
]
export function clockText(minutes){
  const n=Math.floor(minutes)%1440
  return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
}
export const peak=t=>(t>=360&&t<540)||(t>=930&&t<1140)
export function darkness(t){
  let n=Math.min(1,Math.max(0,t<720?(395-t)/95:(t-1040)/95))
  return n*n*(3-2*n)
}
export function serviceFor(game){
  const {target:t,index:i,minutes}=game,rush=peak(minutes)
  const extra=game.streetBoard||0,board=game.board-extra
  // Empty completely at both ranks. Between ranks alight the same share
  // of the larger load that would have got off in a quiet shift.
  const off=Math.min(board,Math.round(board*t.off/[1,5,6,8,6,5][i]))
  const demand=rush?[11,6,16,8,4,0][i]:t.add
  const add=Math.min(demand,14-(board-off))
  return {off:off+extra,add,queue:demand,rush}
}
export function visitFor(p,t,{add,off}){
  const yaw=t.yaw??(t.z>0?-1:1)*Math.PI/2
  const dx=t.x-3.62*Math.cos(yaw)-p.x+1.5*Math.cos(p.yaw)-.33*Math.sin(p.yaw)
  const dz=t.z-3.62*Math.sin(yaw)-p.z+1.5*Math.sin(p.yaw)+.33*Math.cos(p.yaw)
  const spacing=.95
  const approach=add?.45+Math.hypot(dx,dz)/1.7:.55
  // Give the first person at the rear time to get up and reach the door.
  const open=approach+.86,alight=off?Math.max(open,3.3):open
  const board=alight+(off?off*spacing+.65:0)
  const close=board+(add?add*spacing+.68:0)
  const latch=close+.96
  // Closing and settling overlap. Dispatch only after the last commuter
  // can reach even the back window seat. No fare time elapses at a stop.
  return {approach,open,alight,board,close,latch,end:latch+(add?1.81:.16),spacing}
}
export function slideAt(hold,v){
  const a=Math.max(0,Math.min(1,(hold-v.approach)/.86,(v.latch-hold)/.96))
  return a*a*(3-2*a)
}
export function passengerCount(game){
  const {visit:v,hold:h,board:b,service:s}=game
  if(!h)return b
  function count(start,max){return Math.min(max,Math.max(0,Math.floor((h-start)/v.spacing)))}
  return b-count(v.alight,s.off)+count(v.board,s.add)
}
