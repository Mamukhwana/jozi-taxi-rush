import {league,localDate} from './career.js'

// The same session is updated in place. A pause or background tab never
// runs a timer. Optional telemetry contains no positions or profile fields.
export function activity(data,send=league){
  let state
  function reset(){state=null}
  function flush(g,mode){
    if(!data.sharePlay||!g){reset();return}
    const day=localDate()
    if(state?.game!==g||state.day!==day){
      if(mode)return
      state={day,game:g,id:crypto.randomUUID(),seq:0,start:g.time,
        crashes:g.hits,street:g.streetTotal,last:-Infinity}
    }
    const a=state
    const status=mode||(g.walker?'walk':g.strike?'strike':g.free?'roam':'shift')
    if(status===a.status&&g.time-a.last<40)return
    a.last=g.time;a.status=status
    send('activity',{key:data.key,session:a.id,seq:++a.seq,seconds:Math.min(86400,Math.floor(g.time-a.start)),
      mode:status,model:g.p.kind,street:g.streetTotal-a.street,crashes:g.hits-a.crashes}).catch(()=>{})
  }
  function update(g){
    if(data.sharePlay&&(!state||g.time-state.last>=40))flush(g)
  }
  return {flush,update,reset}
}

export function activityControl(data){
  return '<label class="sharePlay"><input id="sharePlay" type="checkbox" '+(data.sharePlay?'checked':'')+'><span><b>Share gameplay stats</b> · Optional<br>Let the game admin see your driver number, activity times, play mode, taxi, roadside pickups and collisions for 30 days. Change this in Driver profile. Completed shifts still count on the scoreboard.</span></label>'
}
