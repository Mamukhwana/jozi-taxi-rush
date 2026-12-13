// Ses’fikile high-roof cabin, in metres. Vehicle centre is X=0, front is −Z.
// Keep the seating batch separate from the fixed cockpit so the sliding
// door can fold just the two aisle seats while commuters are moving.
import * as T from './three.module.js'
import {compact} from './device.js'

const rubber=0x191a1e,black=0x101114,ash=0x33353b,gun=0x50535a,
  steel=0x92999e,bright=0xd4d3cd,vinyl=0xa79476,welt=0x796856
const pi=Math.PI,v=new T.Vector3(),up=new T.Vector3(0,1,0)
const cube=new T.BoxGeometry(),tube=new T.CylinderGeometry(1,1,1,compact?5:7),
  dial=new T.CylinderGeometry(1,1,1,compact?12:24),
  ball=new T.SphereGeometry(1,compact?6:8,compact?4:5)
const colours=new Map()
function rgb(hex){
  if(!colours.has(hex))colours.set(hex,new T.Color(hex).toArray())
  return colours.get(hex)
}

// Lit, indexed geometry with a soft roll around the edges of each pad.
// The radius in the plane and the return radius can vary independently.
function batch(){
  const p=[],c=[],n=[],ix=[]
  const q=new T.Quaternion()
  function put(g,x,y,z,w,h,d,col){
    const offset=p.length/3,tone=rgb(col),a=g.attributes
    for(let i=0;i<a.position.count;i++){
      v.fromBufferAttribute(a.position,i)
      v.set(v.x*w,v.y*h,v.z*d).applyQuaternion(q)
      p.push(x+v.x,y+v.y,z+v.z)
      v.fromBufferAttribute(a.normal,i)
      v.set(v.x/w,v.y/h,v.z/d).normalize().applyQuaternion(q)
      n.push(v.x,v.y,v.z)
      c.push(...tone)
    }
    for(const j of g.index.array)ix.push(j+offset)
  }
  function box(x,y,z,w,h,d,col,pitch=0,roll=0){
    q.setFromEuler(new T.Euler(pitch,0,roll));put(cube,x,y,z,w,h,d,col)
  }
  function oval(x,y,z,w,h,d,col){
    q.identity();put(ball,x,y,z,w,h,d,col)
  }
  function link(a,b,r,col,depth=0){
    const [x,y,z]=a,[u,h,d]=b
    v.set(u-x,h-y,d-z)
    const length=v.length()
    q.setFromUnitVectors(up,v.normalize())
    put(depth?cube:r>.024&&Math.abs(v.z)>.998?dial:tube,(x+u)*.5,(y+h)*.5,(z+d)*.5,r,length,depth||r,col)
  }
  function pad(x,y,z,w,h,d,r,col,tilt=0,taper=0,steps=2){
    if(compact)steps=Math.max(1,steps-1)
    const k=Math.min(d*.38,r*.81),offset=p.length/3
    const sides=(steps+1)*4
    for(const [depth,inset,nz] of [[-d/2,k,-1],[-d/2+k,0,0],[d/2-k,0,0],[d/2,k,1]]){
      for(let j=0;j<sides;j++){
        const side=Math.floor(j/(steps+1)),a=(side+j%(steps+1)/steps)*pi/2
        const dx=Math.cos(a),dy=Math.sin(a)
        const u=(side===0||side===3?1:-1)*(w/2-r)+dx*(r-inset)
        const t=(side<2?1:-1)*(h/2-r)+dy*(r-inset)
        p.push(x+u*(1-taper*t/h),y+t,z+depth+tilt*t)
        const s=nz?0:1
        v.set(dx*s,dy*s-nz*tilt,nz).normalize()
        n.push(v.x,v.y,v.z)
        const ao=nz?.92:.9-(t/h-.51)**2*.43
        const [R,G,B]=rgb(col)
        c.push(R*ao,G*ao,B*ao)
      }
    }
    for(let j=0;j<sides;j++){
      for(let r=0;r<3;r++){
        const a=offset+sides*r+j,b=offset+sides*r+(j+1)%sides
        ix.push(a,b,a+sides,b,b+sides,a+sides)
      }
      if(j>0&&j<sides-1){
        const rear=offset+sides*3
        ix.push(offset,offset+j+1,offset+j,rear,rear+j,rear+j+1)
      }
    }
  }
  // Preserve the existing driver, shoulder belt, overhead handholds and
  // seals. Replace the old low-detail foam, wheel and dashboard moulds.
  function retain(source,driver=false){
    const {position,normal,color}=source.attributes,index=source.index.array
    const remove=new Set([0x817667,0x897a67,0x8a7e6c,0x8d806f,0xbcc0c0,0x211f20,
      0x222326,0x333438,0x1e2023,0x17191f,0x37383d,0x151619,0x101213,0x29282c,
      0x1e2125,0x20232a,0x2a2b32,0x2c2d32])
    // Donor parts are flat swatches. Classify them before we add any
    // upholstery, so removing the figure can never remove a seat panel.
    const driverPaint=new Set([
      0x435065,0x526078,0x616f85,0x4b5b6f,0x96a2ad,0x5a3324,0x613927,0x754633,
      0x754939,0x6b4130,0x2a2a31,0x202632,0x754735,0x67422f,0x321f1c,0x723f2f,
      0x714431,0x211614,0x2e2120,0x435269,0x56627b,0x495974,0x55637c,0x724332,
      0x6a3b2b,0x814d33,0x76442d
    ])
    const tone=new T.Color(),remap=new Map()
    for(let j=0;j<index.length;j+=3){
      const paint=tone.fromBufferAttribute(color,index[j]).getHex()
      if(remove.has(paint)||driverPaint.has(paint)!==driver)continue
      for(let i=j;i<j+3;i++){
        const id=index[i]
        if(!remap.has(id)){
          remap.set(id,p.length/3)
          for(const [out,attr] of [[p,position],[n,normal],[c,color]]){
            out.push(attr.getX(id),attr.getY(id),attr.getZ(id))
          }
        }
        ix.push(remap.get(id))
      }
    }
  }
  function finish(){
    const g=new T.BufferGeometry()
    for(const [key,data] of [['position',p],['normal',n],['color',c]]){
      g.setAttribute(key,new T.Float32BufferAttribute(data,3))
    }
    g.setIndex(ix);g.computeBoundingSphere()
    return g
  }
  return {box,pad,link,oval,put,retain,finish}
}

function upholstery(b){
  const {pad,link,box}=b
  // Plinths and carpet sit below the door's deployed step and cushions.
  box(.161,.563,.014,1.369,.106,4.797,0x29292b)
  box(-.684,.563,1.496,.336,.106,1.868,0x262628)
  box(-.684,.563,-1.789,.336,.106,1.154,0x262628)
  for(const [row,z] of [-1.257,-.369,.483,1.338,2.139].entries()){
    const front=row===0
    const centres=front?[-.505,.515]:row===1?[.196,.588]:[-.588,-.196,.196,.588]
    for(const centre of centres){
      // A folding cushion, including its headrest, must fit the existing
      // tip-up cut in door.js (X<−.349 and .745<Y<1.7). Leave the adjacent
      // seat a few mm inside the cut so its outside bolster stays intact.
      const hinged=row===2||row===3,fold=hinged&&centre<-.4
      const nextToFold=hinged&&centre===-.196,x=nextToFold?-.17:centre
      const width=front?.523:nextToFold?.339:.389,y=front?1.317:1.312
      const top=front?1.54:1.522
      const lean=front?.186:.145
      const count=front?3:2
      if(fold)box(x,.876,z-.18,width*.78,.238,.36,0x292a2c)
      else box(x,.814,z-.18,width*.78,.375,.36,0x292a2c)
      // Padded tops sit above the charcoal supports of the working door.
      pad(x,1.073,z-.176,width,.124,.48,.041,0x877559,0,0,1)
      pad(x,y,z,width,front?.485:.424,.148,.068,vinyl,lean,.08,count)
      // Inset textile panels, twin bolsters and a seam across the back.
      if(front||!compact)pad(x,y+.009,z-.08,width*.693,front?.389:.353,.022,.038,0x998568,lean,.08,1)
      if(front){
        for(const s of [-1,1]){
          pad(x+s*.212,y,z-.066,.101,.431,.09,.049,0xa49074,lean,.087)
          link([x+s*.177,1.218,z+.059],[x+s*.157,1.483,z+.107],.0028,welt)
          link([x+s*.228,1.208,z-.172],[x+s*.222,1.213,z-.105],.013,rubber)
        }
        pad(x,1.356,z+.084,.327,.199,.017,.022,0x9c8768,lean)
        pad(x,1.277,z+.079,.346,.148,.027,.025,0x958061,lean)
        box(x,1.347,z+.107,.314,.006,.006,0x79664d)
      }
      const height=front?.211:.153
      const base=front?1.598:1.542
      for(const s of [-1,1]){
        const u=x+s*.069
        box(u,top+.006,z+.042,.029,.014,.036,0x595144)
        box(u,(base+top)/2,z+.042,.012,base-top+.012,.012,steel)
      }
      // The head restraints sit proud of the seat, with light between
      // the stainless posts and an upholstered welt down either side.
      const cy=base+height*.5,cz=z+.045,w=front?.292:.267
      pad(x,cy,cz,w,height,.143,.052,0xaa9c7e,.077,.1,count)
      if(front){
        pad(x,cy,cz-.065,w-.024,height-.026,.029,.04,0x9f9175,.077,.1,1)
        for(const s of [-1,1])link([x+s*w*.491,cy-.062,cz-.02],[x+s*w*.483,cy+.056,cz-.013],.0016,welt)
      }
    }
  }
}

function controls(b){
  const {box,pad,link,oval}=b
  // The padded cowl wraps the cab-over footwells. Vent strip, upper
  // storage lids and glovebox are separate from the upright centre stack.
  box(0,.934,-2.197,1.724,.555,.369,0x25262b)
  pad(0,1.194,-2.204,1.73,.34,.418,.082,ash)
  pad(0,1.332,-2.2,1.741,.098,.473,.04,0x414449)
  pad(-.442,1.174,-1.991,.461,.187,.041,.021,0x161719)
  pad(-.442,1.174,-1.986,.45,.179,.043,.022,0x47484a)
  pad(-.452,1.224,-1.962,.112,.028,.012,.008,rubber)
  box(-.452,1.222,-1.954,.084,.005,.01,steel)
  box(-.44,1.291,-1.964,.45,.006,.024,0x888989)
  pad(-.44,1.325,-1.959,.426,.056,.017,.01,0x27282d)
  box(-.44,1.33,-1.948,.396,.005,.008,0x646467)
  for(const s of [-1,1]){
    box(s*.408,1.383,-2.351,.505,.003,.039,rubber)
    for(let i=-8;i<=8;i+=compact?2:1)box(s*.408+i*.028,1.385,-2.351,.005,.004,.038,gun)
  }
  function vent(x,y,z,w){
    pad(x,y,z,w,.079,.023,.012,0x73767c)
    pad(x,y,z+.009,w-.009,.071,.023,.01,black)
    for(let i=-2;i<=2;i++)box(x,y+i*.0122,z+.021,w-.019,.005,.007,gun,-.23)
    box(x,y,z+.026,.022,.009,.012,0x86888b)
  }
  for(const s of [-1,1])vent(s*.759,1.301,-1.961,.11)
  // Moulded instrument binnacle with a deep hood and recessed dials.
  pad(.49,1.341,-2.095,.392,.222,.269,.081,gun,-.14,.063,4)
  pad(.49,1.34,-1.956,.379,.209,.031,.078,0x282931,-.14,.052,4)
  pad(.49,1.334,-1.94,.355,.178,.026,.068,black,-.11,.06,4)
  for(const s of [-1,1]){
    const x=.49+s*.085,y=1.353
    link([x,y,-1.954],[x,y,-1.91],.071,steel)
    link([x,y,-1.916],[x,y,-1.906],.067,rubber)
    for(let j=0;j<=24;j++){
      const a=pi*(1.22-j*.06),r=j%3===0?.055:.058
      box(x+r*Math.cos(a),y+r*Math.sin(a),-1.9035,j%3===0?.012:.006,.002,.002,
        j>18&&s===-1?0xff643e:bright,0,a)
    }
    box(x-.022,y-.011,-1.901,.062,.003,.003,0xf64a24,0,.479)
    box(x,y-.033,-1.902,.039,.012,.003,0xbe8748)
  }
  pad(-.006,1.219,-1.965,.372,.365,.121,.032,0x77797a,-.06,.03)
  pad(-.006,1.22,-1.951,.352,.346,.113,.029,0x24252a,-.06,.02)
  for(const s of [-1,1])vent(-.006+s*.083,1.335,-1.903,.128)
  box(-.006,1.336,-1.878,.031,.036,.012,0x505158)
  for(const s of [-1,1])box(-.006+s*.005,1.338,-1.87,.018,.002,.004,0xef5842,0,-s*1.03)
  box(-.006,1.33,-1.87,.022,.002,.004,0xef5842)
  // Double-DIN stereo, blue segmented display and rotary HVAC controls.
  pad(-.006,1.232,-1.887,.299,.097,.026,.009,black)
  box(-.006,1.244,-1.872,.193,.027,.006,0x1b4158)
  for(let i=0;i<18;i++)box(-.091+i*.01,1.244,-1.867,.005,.008+.004*(i%3),.006,0x7ed4ed)
  for(let i=0;i<7;i++)box(-.092+i*.029,1.203,-1.871,.025,.012,.007,gun)
  for(const s of [-1,1]){
    const x=-.006+s*.121
    link([x,1.232,-1.88],[x,1.232,-1.86],.021,0xa9abae)
    link([x,1.232,-1.86],[x,1.232,-1.857],.017,ash)
  }
  for(const x of [-.104,-.006,.092]){
    link([x,1.119,-1.91],[x,1.119,-1.865],.039,0x999999)
    link([x,1.119,-1.866],[x,1.119,-1.854],.032,0x1b1c20)
    box(x,1.119,-1.849,.014,.053,.018,gun,0,.38)
    box(x-.008,1.139,-1.838,.005,.007,.003,bright,0,.38)
  }
  pad(.019,.964,-1.954,.293,.18,.224,.051,ash)
  oval(.066,.962,-1.841,.061,.062,.038,rubber)
  link([.066,.951,-1.847],[.094,1.116,-1.659],.015,steel)
  oval(.094,1.116,-1.659,.039,.047,.042,rubber)
  oval(.094,1.149,-1.649,.029,.017,.032,0x79797a)
  link([.504,1.244,-2.006],[.504,1.374,-1.862],.067,0x24252a)
  for(const s of [-1,1]){
    link([.504,1.315,-1.92],[.504+s*.243,1.376,-1.944],.011,rubber)
    link([.504+s*.196,1.366,-1.939],[.504+s*.244,1.376,-1.945],.017,gun)
  }
}

function linings(b){
  const {pad,box,link,oval}=b
  const liner=0x9f9b92
  box(0,2.004,.309,1.579,.097,4.326,liner)
  box(0,1.948,-1.849,1.463,.081,.191,0x847f75)
  box(0,1.951,-1.728,1.505,.059,.086,0xb5afa5)
  for(const z of [-1.155,-.201,.55,1.394,2.11]){
    box(0,1.948,z,1.568,.027,.097,0x918b81)
    box(0,1.931,z,.261,.018,.09,0x4b4a48)
    box(0,1.922,z,.222,.008,.079,0xe3d9bd)
  }
  for(const s of [-1,1]){
    // Angled A-pillar with windscreen gasket and passenger assist grip.
    link([.834*s,1.237,-2.352],[.778*s,1.934,-1.875],.085,liner,.117)
    link([.771*s,1.316,-2.371],[.725*s,1.907,-1.954],.027,0x26272b,.048)
    link([.831*s,1.272,-2.333],[.831*s,1.267,-1.195],.047,ash,.076)
    link([.812*s,1.915,-1.908],[.812*s,1.915,2.399],.094,0x777268,.098)
    link([.804*s,1.92,-1.235],[.849*s,1.276,-1.235],.061,0x494840,.071)
    box(.861*s,.963,-1.789,.084,.532,1.09,0x46464a)
    box(.787*s,1.069,-1.647,.091,.096,.557,ash)
    box(.8*s,1.223,-1.633,.04,.027,.178,steel)
    box(.799*s,1.261,-1.667,.053,.037,.882,0x202226)
    box(.805*s,1.437,-1.225,.026,.383,.05,0x242529)
    pad(.808*s,1.696,-1.216,.052,.078,.036,.012,ash)
    const a=[.747*s,1.561,-2.047],h=[.716*s,1.754,-1.902]
    link([.821*s,1.538,-2.125],a,.014,liner)
    link(a,h,.016,0xb9b1a0)
    link(h,[.785*s,1.82,-1.951],.014,liner)
    // Folded visors and clips.
    pad(.431*s,1.901,-1.903,.463,.112,.043,.022,0xaaa496,.43)
    box(.431*s,1.868,-1.874,.357,.006,.014,0x8a8579)
    box(.226*s,1.919,-1.867,.026,.036,.035,0x66635e)
    // The two left mullions at the sliding door belong to door.js.
    for(const z of [.505,1.708,2.097]){
      if(s<0&&z<.55)continue
      link([s*.866,1.255,z],[s*.805,1.913,z],.042,rubber,.048)
      link([s*.845,1.255,z],[s*.788,1.913,z],.018,gun,.022)
    }
    for(const z of s>0?[-.568,.018,1.077]:[1.077]){
      link([s*.871,1.284,z],[s*.814,1.911,z],.022,rubber,.022)
    }
  }
  // Rear-view mirror casts a silhouette from outside the windscreen.
  link([0,1.96,-1.951],[0,1.792,-2.01],.018,rubber)
  pad(0,1.807,-2.009,.274,.086,.048,.023,0x222428)
  pad(0,1.807,-1.987,.257,.069,.019,.017,0x687986)
  box(0,1.773,-1.981,.058,.012,.029,black)
  // Upper edge of the rear aperture and distant headrests in the mirror.
  box(.006,1.826,-1.976,.196,.01,.003,0x3d4043)
  box(.004,1.785,-1.976,.233,.011,.003,0x383a3d)
  for(const x of [-.078,-.028,.023,.072]){
    pad(x,1.793,-1.974,.037,.024,.006,.004,0x827967,0,0,1)
  }
  box(.002,1.051,-1.501,.435,.144,.462,0x34353b)
  pad(.002,1.126,-1.478,.421,.063,.354,.029,0x575759)
  box(.002,1.097,-1.258,.089,.033,.036,0x131518)
  for(const x of [-.088,.088]){
    link([x,1.154,-1.446],[x,1.165,-1.446],.057,gun)
    link([x,1.161,-1.446],[x,1.166,-1.446],.049,black)
  }
}

function driverDetail(b){
  const {link,oval,box}=b
  // Continue the original driver's torso below the waist to the footwell.
  for(const s of [-1,1]){
    const x=.504+s*.105
    link([x,1.157,-1.49],[x,1.145,-1.858],.088,0x283040)
    oval(x,1.144,-1.858,.086,.09,.091,0x2b3444)
    link([x,1.145,-1.858],[x,.775,-2.034],.069,0x242c3d)
    oval(x,.745,-2.087,.075,.05,.143,0x15171b)
  }
  // Temple pieces and the translucent grey-green highlight on each lens.
  for(const s of [-1,1]){
    const x=.504+s*.039
    oval(x,1.69,-1.662,.041,.025,.016,0x141416)
    oval(x,1.69,-1.667,.037,.022,.013,0x2b3034)
    link([x-.019,1.701,-1.678],[x+.018,1.701,-1.678],.0018,0x63707c)
    link([.504+s*.072,1.7,-1.665],[.504+s*.093,1.708,-1.548],.0037,0x191919)
    oval(.504+s*.094,1.676,-1.546,.014,.026,.019,0x794a36)
    oval(.504+s*.103,1.677,-1.546,.007,.017,.01,0x4b241a)
    // Collar, sleeve cuffs and fingers in front of the wheel rim.
    link([.504+s*.084,1.529,-1.483],[.504+s*.058,1.551,-1.596],.015,0x36435a)
    link([.504+s*.082,1.532,-1.55],[.504+s*.041,1.465,-1.66],.031,0x2c3748,.012)
    link([.504+s*.201,1.309,-1.640],[.504+s*.198,1.323,-1.663],.053,0x344258)
    for(let j=0;j<(compact?0:4);j++){
      const x=.504+s*(.193-.004*j),y=1.41+j*.015,z=-1.923-.005*j
      link([x-s*.023,y,z],[x+s*.006,y+.003,z-.003],.008,0x7c4833)
    }
    oval(.504+s*.151,1.431,-1.874,.013,.016,.025,0x794733)
  }
  box(.504,1.695,-1.678,.024,.006,.005,0x272524)
  oval(.504,1.651,-1.662,.024,.018,.023,0x794531)
  oval(.504,1.627,-1.665,.023,.006,.005,0x4f2a24)
  // Cap crown, rear strap and adjusting clasp.
  oval(.504,1.779,-1.546,.111,.071,.132,0x222631)
  oval(.504,1.761,-1.549,.108,.027,.123,0x181c24)
  oval(.504,1.843,-1.546,.013,.009,.013,0x131417)
  oval(.504,1.75,-1.437,.047,.031,.018,0x16191d)
  box(.504,1.749,-1.421,.094,.013,.009,0x3c3f46)
  box(.492,1.749,-1.414,.017,.017,.005,0x646a70)
  for(const s of [-1,1]){
    const path=[[.504,1.843,-1.546],[.504+s*.038,1.824,-1.473],[.504+s*.048,1.795,-1.439],[.504+s*.049,1.751,-1.441]]
    for(let j=1;j<path.length;j++)link(path[j-1],path[j],.0016,0x34353b)
  }
  // Outboard shoulder belt to opposite hip, routed over the shirt.
  const strap=[[.814,1.729,-1.222],[.689,1.494,-1.592],[.639,1.457,-1.682],[.479,1.306,-1.694],[.316,1.167,-1.644]]
  for(let j=1;j<strap.length;j++)link(strap[j-1],strap[j],.044,rubber,.011)
}

function handwheel(){
  const b=batch(),{put,pad,box}=b
  const rim=new T.TorusGeometry(.187,.019,compact?6:8,compact?28:40)
  put(rim,0,0,0,1,1,1,0x292a2f)
  for(const s of [-1,1]){
    box(.117*s,.023,-.009,.135,.055,.034,0x303237,0,s*.17)
    box(.121*s,.029,.009,.086,.014,.005,0x797b7e,0,s*.21)
    box(.117*s,.021,.013,.037,.014,.004,rubber,0,s*.21)
  }
  box(0,-.114,-.007,.061,.129,.037,0x292b30)
  box(0,-.119,.011,.034,.078,.006,0x53545a)
  pad(0,0,.007,.185,.15,.062,.066,0x37383c,0,.23,4)
  pad(0,-.001,.031,.162,.131,.031,.061,0x2c2d32,0,.23,4)
  // Three interlocking raised rings centred on the horn pad.
  const badge=new T.TorusGeometry(1,.073,3,compact?10:16)
  put(badge,0,.012,.047,.029,.019,.029,bright)
  put(badge,0,.012,.048,.009,.018,.025,bright)
  put(badge,0,.019,.049,.022,.008,.023,bright)
  return b.finish()
}

let kit
function build(original){
  const seats=batch(),cab=batch(),driver=batch()
  seats.retain(original)
  upholstery(seats)
  controls(cab)
  linings(cab)
  driver.retain(original,true)
  driverDetail(driver)
  return {seats:seats.finish(),cab:cab.finish(),wheel:handwheel(),driver:driver.finish()}
}

export function fitSesCabin(root){
  const original=root.getObjectByName('interior')
  if(!original||root.getObjectByName('Ses’fikile dashboard'))return
  kit??=build(original.geometry)
  original.geometry=kit.seats
  const glass=root.getObjectByName('inward')
  if(glass){
    glass.material=glass.material.clone()
    glass.material.opacity=.31
  }
  const dashboard=new T.Mesh(kit.cab,original.material)
  dashboard.name='Ses’fikile dashboard'
  dashboard.receiveShadow=true
  const wheel=new T.Mesh(kit.wheel,original.material)
  wheel.name='Right-hand steering wheel'
  wheel.position.set(.504,1.358,-1.847)
  wheel.rotation.x=-.64
  wheel.receiveShadow=true
  const driver=new T.Mesh(kit.driver,original.material)
  driver.name='Driver'
  driver.receiveShadow=true
  root.add(dashboard,wheel,driver)
  const drive=root.userData.drive
  root.userData.drive=(speed,steer,dt)=>{
    drive(speed,steer,dt)
    wheel.rotation.z=(steer||0)*3.41
  }
}

// The studio owns a separate model instance. Keep the driver's cushion,
// steering and shared geometry intact in the showroom and on the road.
export function emptySesCabin(root){
  if(root.getObjectByName('Ses’fikile dashboard'))root.getObjectByName('Driver')?.removeFromParent()
}
