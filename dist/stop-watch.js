import * as T from './three.module.js'
import {stops} from './roads.js'

function badge(){
  const c=document.createElement('canvas')
  c.width=256;c.height=68
  const ctx=c.getContext('2d')
  ctx.fillStyle='#151f2b';ctx.fillRect(0,0,256,68)
  ctx.fillStyle='#f8f5db';ctx.textAlign='center';ctx.font='900 45px sans-serif'
  ctx.fillText('MARSHAL',128,51,236)
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
  return new T.Mesh(new T.PlaneGeometry(.275,.074),new T.MeshBasicMaterial({map:tex}))
}

// Place staff ahead of the passenger queue, facing the approach. Reuse
// the high-visibility waistcoats and cap rigs from the rank scenes.
export function stopWatch(scene,life,cpu){
  const group=new T.Group();group.name='Stop marshals';scene.add(group)
  const posts=stops.map((stop,i)=>{
    const side=stop.z<0?1:-1
    return {stop,i,side,x:stop.x+side*2.78,z:stop.z-side*3.44}
  })
  let label
  return game=>{
    const {p,time}=game,eye=game.walker||p
    for(const post of posts){
      const {x,z,i,side}=post
      if((eye.x-x)**2+(eye.z-z)**2>(cpu?46:78)**2){
        if(post.actor)post.actor.visible=false
        continue
      }
      if(!post.actor){
        const actor=post.actor=life.rider(i%2?6:18)
        actor.name='Taxi marshal · '+post.stop.name
        actor.position.set(x,.135,z);group.add(actor)
        if(typeof document!=='undefined'){
          label??=badge()
          for(const s of [-1,1]){
            const b=label.clone();b.position.set(0,1.243,s*.16)
            b.rotation.y=s<0?Math.PI:0;actor.add(b)
          }
        }
      }
      const a=post.actor
      a.visible=true
      const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz)
      const watching=d<26&&dz*side>-.6
      const service=game.index===i&&game.hold&&!game.pickup
      const wrong=game.pickup&&game.check?.wrong
      const wave=watching&&d<17&&(service||wrong||dx*side<1)
      const frame=Math.floor(time*(cpu?8:16))
      if(post.frame===frame&&post.wave===wave)continue
      post.frame=frame;post.wave=wave
      a.rotation.y=watching?Math.atan2(dx,dz):Math.atan2(-.76*side,side)+.22*Math.sin(time*.87+i)
      a.userData.pose(time*1.2,0,0,0,wave?(wrong?1:service?.46+.12*Math.sin(time*3):.81+.14*Math.sin(time*5)):0)
      a.userData.watching=watching
      a.userData.signal=wave?(wrong?'return':service?'boarding':'pull in'):'watch'
    }
  }
}
