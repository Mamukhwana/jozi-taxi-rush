// Keep the gas pedal and steering thumb independent. Sliding along the
// two buttons gives a variable steering angle and can cross the centre.
export function steerPad(pad,keys,walking){
  const left=pad.children[0],right=pad.children[1]
  let pointer=null,centre,reach
  function move(e){
    if(pointer!==e.pointerId)return
    const u=(e.clientX-centre)/reach
    const value=Math.sign(u)*Math.min(1,Math.max(0,(Math.abs(u)-.10)/.9))
    keys.steer=value
    keys.left=walking()&&value<-.12;keys.right=walking()&&value>.12
    left.classList.toggle('held',value<-.04)
    right.classList.toggle('held',value>.04)
    pad.style.setProperty('--steer',value.toFixed(2))
  }
  function release(e){
    if(pointer===null||e&&pointer!==e.pointerId)return
    pointer=null
    keys.steer=0;keys.left=keys.right=false
    left.classList.remove('held');right.classList.remove('held')
    pad.style.setProperty('--steer',0)
  }
  pad.onpointerdown=e=>{
    if(pointer!==null)return
    e.preventDefault()
    const rect=pad.getBoundingClientRect()
    centre=rect.x+rect.width/2;reach=rect.width*.30
    pointer=e.pointerId;pad.setPointerCapture(pointer);move(e)
  }
  pad.onpointermove=move
  pad.onpointerup=pad.onlostpointercapture=pad.onpointercancel=release
  pad.oncontextmenu=e=>e.preventDefault()
  return ()=>release()
}
