// Taxi Wars is a contest for the next rank's fares. The other driver
// belongs to the traffic simulation and keeps its lane, signals and brakes.
import * as T from './three.module.js'

const drivers=['Vusi','Kea','Lebo','Thabo','Zinhle','Dumi','Sbu','Lindi']
const calls=[
  'Eish, driver! Watch my taxi!',
  'Hayi! Give me space, my brother!',
  'Enough hooting! We are all waiting!'
]
const minibus=c=>c.kind==='taxi'||c.kind==='siyaya'
const racing=g=>!g.free&&!g.strike&&!g.roam&&!g.done
const square=x=>x*x
const distance2=(a,b)=>square(a.x-b.x)+square(a.z-b.z)
const reasonFor={crash:'Collision',ticket:'JMPD fine',recover:'Recovery',towing:'Tow'}

export class Rivals{
  constructor(){
    this.message='';this.challenge=''
    this.score=0;this.theirs=0;this.wins=0
    this.lastStop=-1;this.round=-1;this.leg=-1;this.hits=0
    this.driver=null;this.anger=0;this.opponent=null
    this.notice='';this.remaining=0;this.quiet=0
    this.pressed=0;this.double=0;this.blast=false
    this.scan=0;this.prev=null;this.fast=0;this.reason=''
    this.seen=new WeakSet()
  }
  say(text,seconds=3){
    this.notice=text;this.remaining=seconds
  }
  // Take a real minibus in or near the driver's line of sight. Do this
  // once per three-stop match, avoiding a search of the fleet each frame.
  choose(game){
    const p=game.p,dx=Math.sin(p.yaw),dz=-Math.cos(p.yaw)
    let best=Infinity,car=null
    for(const c of game.cars.all){
      if(!minibus(c))continue
      const behind=(c.x-p.x)*dx+(c.z-p.z)*dz<0
      const weight=distance2(p,c)+(behind?2304:0)+(Math.cos(c.yaw-p.yaw)<.85?900:0)
      if(weight<best){car=c;best=weight}
    }
    this.opponent=car
    this.name=drivers[((car?.id||0)+this.round*3)%drivers.length]
    this.rank=this.round===0?'MTN':'Bree'
  }
  contest(game){
    this.active=racing(game)
    if(!this.active){this.challenge='';return}
    const round=Math.floor(game.index/3)
    if(round!==this.round){
      this.round=round;this.score=0;this.theirs=0
      this.choose(game)
      if(this.opponent&&!this.remaining)this.say('Taxi Wars · Win 2 clean stops including '+this.rank,5)
    }
    if(this.leg!==game.index){
      this.leg=game.index;this.reason=''
    }
    this.active=!!this.opponent
  }
  scoreline(){
    if(!this.active){this.challenge='';return}
    const prize=this.theirs>=2?'Lost':this.reason?'Point lost':this.theirs===0?'R75':'R45'
    this.challenge=this.rank+' · You '+this.score+'–'+this.theirs+' '+this.name+' · '+prize
  }
  fault(reason){
    if(!this.active||this.reason)return
    this.reason=reason
    this.say(reason+' · '+this.name+' takes this stop')
  }
  release(){
    if(this.driver&&Number.isFinite(this.cruise))this.driver.cruise=this.cruise
    this.driver=null;this.anger=0
  }
  react(game,car,kind){
    if(this.driver!==car){
      this.release()
      this.driver=car;this.cruise=car.cruise
    }
    this.anger=Math.min(100,this.anger+[100,74,53][kind])
    // Never accelerate or steer into the player. The driver lets the
    // throttle off and opens a gap until everyone has room to move.
    if(Number.isFinite(this.cruise))car.cruise=this.cruise*(1-.004*this.anger)
    this.fault(['Collision','Cut-off','Excess hooting'][kind])
    if(this.quiet>0)return
    this.quiet=3.8
    const voice=kind===0&&!minibus(car)?1:kind
    game.events.push({name:'rival',text:calls[voice],horn:true,clip:'rival'+voice})
  }
  scanRoad(game,crash,hoot){
    const p=game.p,prev=this.prev,dx=Math.sin(p.yaw),dz=-Math.cos(p.yaw)
    let collision=null,cut=null,ahead=null,closest=42,front=20
    const moved=prev&&distance2(prev,p)<25
    for(const car of game.cars.all){
      const x=p.x-car.x,z=p.z-car.z
      if(Math.abs(x)>21||Math.abs(z)>21)continue
      const d=x*x+z*z
      if(crash&&d<closest&&(car.ignore>0||d<16)){collision=car;closest=d}
      if(hoot){
        const gap=-x*dx-z*dz
        if(gap>0&&gap<front&&Math.abs(x*dz-z*dx)<2.9){ahead=car;front=gap}
      }
      if(!moved||p.v<1.65||car.v<3||car.ignore>0)continue
      const ux=Math.sin(car.yaw),uz=-Math.cos(car.yaw)
      const heading=dx*ux+dz*uz
      if(heading<.76)continue
      const along=x*ux+z*uz
      const bumper=along-(car.length||4.5)*.5-(p.siyaya?2.36:2.62)
      if(bumper<-.2||bumper>Math.max(2.3,car.v*.79))continue
      // Only entering the lane can trigger this. A queue already in lane,
      // a normal overtake, or crossing perpendicular traffic cannot.
      const now=Math.abs(x*uz-z*ux)
      const was=Math.abs((prev.x-car.x)*uz-(prev.z-car.z)*ux)
      if(was>=2.02&&now<2.02&&(car.v-heading*p.v>1.1||bumper<1.75))cut=car
    }
    if(collision)this.react(game,collision,0)
    else if(cut)this.react(game,cut,1)
    else if(ahead)this.react(game,ahead,2)
    this.prev={x:p.x,z:p.z}
  }
  tick(game,keys,dt){
    this.contest(game)
    this.remaining=Math.max(0,this.remaining-dt)
    this.quiet=Math.max(0,this.quiet-dt)
    const p=game.p
    const busy=game.walker||game.hold||game.washing||game.towing||game.done
    let crash=(game.hits||0)>this.hits
    this.hits=game.hits||0
    for(const e of game.events){
      if(!Object.hasOwn(reasonFor,e.name)||this.seen.has(e))continue
      this.seen.add(e)
      if(e.name==='crash')crash=true
      this.fault(reasonFor[e.name])
    }
    if(crash)this.fault('Collision')
    // The same grace period as JMPD keeps a small overshoot from costing
    // a point while also covering shifts without a staffed checkpoint.
    this.fast=Math.round(Math.abs(p.v)*3.6)>60?this.fast+dt:0
    if(this.fast>=.8)this.fault('Speeding')
    const horn=!busy&&keys.horn
    this.double=Math.max(0,this.double-dt)
    if(horn){
      if(!this.pressed){this.blast=this.double>0;this.double=1.55}
      const was=this.pressed
      this.pressed+=dt
      if(was<1.3&&this.pressed>=1.3)this.blast=true
    }else this.pressed=0
    this.scan-=dt
    if(busy){this.prev=null;this.blast=false}
    else if(this.scan<=0||crash||this.blast){
      this.scanRoad(game,crash,this.blast)
      this.scan=.083;this.blast=false
    }
    if(this.driver){
      const room=distance2(p,this.driver)>144
      this.anger=Math.max(0,this.anger-dt*(room?48:horn?0:9))
      if(this.anger<=0){
        this.release()
        this.say('Driver calmed down',1.9)
      }else if(Number.isFinite(this.cruise)){
        this.driver.cruise=this.cruise*(1-.004*this.anger)
      }
    }
    this.message=this.driver?'Road rage '+Math.ceil(this.anger)+'% · Give space':
      this.remaining>0&&this.active?this.notice:''
    this.scoreline()
  }
  finishStop(game,onTime){
    if(game.index<=this.lastStop)return
    this.lastStop=game.index
    this.contest(game)
    if(!this.active)return
    const clean=onTime&&!this.reason&&(game.hits||0)===this.hits
    if(clean)this.score++
    else this.theirs++
    const line=this.rank+' · You '+this.score+'–'+this.theirs+' '+this.name
    if(game.index%3!==2){
      this.say((clean?'Clean stop':'Point to '+this.name)+' · '+this.score+'–'+this.theirs)
      this.scoreline()
      return
    }
    // The rank itself must be won cleanly. The accounts handler owns the
    // wallet and any trip totals, so a replay cannot pay a second time.
    if(clean&&this.score>=2&&this.score+this.theirs===3){
      const amount=this.score===3?75:45
      const text=line+' · +R'+amount
      this.wins++
      game.events.push({name:'rivalBonus',amount,text})
      this.say(text,4)
    }else this.say(line+' · No bonus',4)
    this.challenge=''
    this.message=this.notice
  }
}

// A printed route strip sits on the opponent's actual front and rear
// glass. Build both curved strips in one draw. Keep them outside pooled
// meshes so a taxi returning to the traffic pool never takes the sign.
function routeBoards(classic){
  const pos=[],uv=[],index=[]
  for(const s of [-1,1]){
    const first=pos.length/3
    for(let j=0;j<2;j++)for(let i=0;i<=6;i++){
      const u=i/6,x=(u-.5)*s*(classic?1.17:1.29)
      const y=(classic?1.544:1.695)+j*.169
      const z=classic?
        (s<0?-1.975+.764*(y-1.513)+.045*x*x:2.248-.236*(y-1.513)-.029*x*x):
        (s<0?-2.235+.724*(y-1.738)+.124*x*x:2.621-.147*(y-1.738)-.035*x*x)
      pos.push(x,y,z+s*.019);uv.push(u,j)
      if(!j&&i<6){
        const k=first+i
        index.push(k,k+1,k+8,k,k+8,k+7)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(index);geo.computeVertexNormals()
  return geo
}
export function rivalView(scene,cpu){
  const sheets=[routeBoards(false),routeBoards(true)]
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=72
  const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=cpu?1:4
  const strip=new T.Mesh(sheets[0],new T.MeshPhongMaterial({map,specular:0x252527,shininess:33}))
  strip.name='Rival rank board';strip.visible=false;scene.add(strip)
  let last=''
  return game=>{
    const r=game.rivals,car=r?.opponent
    strip.visible=!!(r?.active&&car?.mesh?.visible&&car.mesh.parent===scene&&!game.done)
    if(!strip.visible){
      if(strip.parent!==scene)scene.add(strip)
      return
    }
    // Photo mode can hide a foreground car later in the render pass.
    // Parenting the board makes it disappear with that car.
    if(strip.parent!==car.mesh)car.mesh.add(strip)
    const label=r.name+' '+r.rank
    if(last!==label){
      last=label
      ctx.fillStyle='#171a1c';ctx.fillRect(0,0,512,72)
      ctx.fillStyle='#f9bc32';ctx.fillRect(3,3,506,66)
      ctx.fillStyle='#17303e';ctx.fillRect(7,7,284,58)
      ctx.fillStyle='#f8f4dc';ctx.textAlign='center';ctx.font='bold 54px sans-serif'
      ctx.fillText(r.name.toUpperCase(),149,56,258)
      ctx.fillStyle='#1b242d';ctx.fillText(r.rank.toUpperCase(),400,56,189)
      map.needsUpdate=true
    }
    strip.geometry=sheets[Number(car.kind==='siyaya')]
  }
}
