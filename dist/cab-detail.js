// Fixed door fittings and front quarter lights. One draw for the pair,
// sharing the same street and forecourt reflections as the polished trim.
import * as T from './three.module.js'
import {capDepth} from './cap-depth.js'

const material=new T.MeshPhongMaterial({vertexColors:true,shininess:95,specular:0x45484d})
material.name='Cab reflector and door fittings'
const templates=new Map()
const black=0x121417,rubber=0x222328,satin=0x323338
const normal=(a,b,c)=>new T.Vector3().subVectors(b,a).cross(new T.Vector3().subVectors(c,a)).normalize()
const ring=[[-.98,-.62],[-.94,-.81],[-.78,-.96],[-.49,-1],[.68,-.99],[.88,-.89],[.98,-.72],[1,-.41],
  [.99,.58],[.90,.84],[.72,.96],[.43,1],[-.48,.99],[-.78,.92],[-.95,.75],[-1,.52]]
function fittings(id,shell){
  const classic=id==='inyathi'||id==='siyaya',gd=id==='quantumgl'||id==='quantumvx'
  const van=id==='impendulo',cam=id==='inyathi',chrome=id==='hiacegl'||id==='quantumvx'
  const p=[],n=[],c=[],index=[]
  function quad(a,b,d,e,face,tone){
    const points=[a,b,d,e].map(v=>new T.Vector3(...v)),i=p.length/3
    const axis=normal(...points),col=new T.Color(tone).toArray()
    if(axis.dot(new T.Vector3(...face))<0){
      axis.negate()
      index.push(i,i+2,i+1,i,i+3,i+2)
    }else index.push(i,i+1,i+2,i,i+2,i+3)
    for(const v of points){
      p.push(v.x,v.y,v.z);n.push(axis.x,axis.y,axis.z);c.push(...col)
    }
  }
  for(const s of [-1,1]){
    const x=classic?.995:gd?1.112:1.106,y=classic?(cam?1.314:1.344):gd?1.426:1.464
    const z=classic?-1.878:gd?-1.886:van?-2.114:-2.116
    const w=classic?.115:gd?.128:.121,h=classic?(cam?.091:.079):gd?.108:.133
    const mount=classic?.83:.921
    // Tapered arm and a cast lower pivot, with a rubber pad on the door.
    function arm(x0,y0,x1,y1,t,b,d,col){
      const row=(x,y,t)=>[[s*x,y-t,z-d],[s*x,y-t,z+d],[s*x,y+t,z+d],[s*x,y+t,z-d]]
      const a=row(x0,y0,t),v=row(x1,y1,b)
      for(let i=0;i<4;i++){
        const k=(i+1)%4
        quad(a[i],a[k],v[k],v[i],[[0,-1,0],[0,0,1],[0,1,0],[0,0,-1]][i],i===2?satin:col)
      }
      quad(...v,[s,0,0],col)
    }
    const ledge=y-h
    arm(mount-.014,ledge-.051,mount+.038,ledge-.048,.05,.04,.085,rubber)
    arm(mount+.019,ledge-.054,x-.015,ledge-.008,.034,.022,.039,black)
    arm(x-.063,ledge+.002,x+.012,ledge+.004,.028,.027,.036,rubber)
    // The outboard edge sweeps back and the top tapers inboard.
    const point=(i,k,d)=>{
      const [u,v]=ring[i%ring.length]
      return [s*(x+(u*w-v*.008)*k),y+(v*h+u*.005)*k,z+d+k*(u*.026-v*.006)]
    }
    const cap=chrome?0xb0b8c1:id==='quantumgl'?0xf3f0eb:satin
    const lower=new T.Color(chrome?0x55585a:id==='quantumgl'?0x868689:0x1a1b20),top=new T.Color(cap)
    const rings=[[0,-.087],[.63,-.08],[.868,-.062],[.977,-.034],[1,-.012],[1,.023],[.978,.032],[.899,.032],[.883,.024],[0,.03]]
    for(let i=0;i<ring.length;i++){
      const [u,v]=ring[i],cover=cap
      const colours=[cover,cover,cover,cover,0x22242a,0x393b3e,0x151619,0x282828,v>0?0x83929e:0x69737e]
      for(let j=1;j<rings.length;j++){
        const a=rings[j-1],b=rings[j]
        const A=point(i,...a),B=point(i+1,...a),C=point(i+1,...b),D=point(i,...b)
        // For the centre triangles, use the outer edge first.
        const dir=j<5?[s*u,v,-1]:j===5?[s*u,v,0]:[0,0,1]
        if(j===1)quad(C,D,A,A,dir,colours[j-1])
        else quad(A,B,C,D,dir,colours[j-1])
        if(j<=4||j===9)for(let r=n.length-12;r<n.length;r+=3){
          const u=(p[r]*s-x)/w,v=(p[r+1]-y)/h
          if(j===9){
            new T.Vector3(s*(u*.12-.21),v*.09+.04,1).normalize().toArray(n,r)
            new T.Color(0x566371).lerp(new T.Color(0x9cabb9),.5+.5*v).toArray(c,r)
          }else{
            const k=(p[r+2]-z-.026*u+.006*v+.087)*16
            new T.Vector3(s*(.21+k*u),k*v,-1+k*.65).normalize().toArray(n,r)
            lower.clone().lerp(top,Math.min(1,Math.max(0,.82+v*.85))).toArray(c,r)
          }
        }
      }
    }
    if(classic)continue
    // A hooked handle with an inset finger pocket on each front door.
    const bright=chrome||id==='commuter'||id==='quantumgl'
    const centre=gd?(id==='quantumgl'?-1.235:-1.223):-1.278
    const side=(x,y,z)=>[x*s,y,centre+z]
    const section=[[-.075,.939],[-.061,.966],[-.045,.973],[.045,.973],[.061,.966],[.075,.939]]
    for(let k=1;k<section.length;k++){
      const [a,b]=section[k-1],[d,e]=section[k]
      quad(side(b,1.212,a),side(e,1.212,d),side(e,1.237,d),side(b,1.237,a),[s,0,0],bright?0xa1a6ad:rubber)
      quad(side(b,1.237,a),side(e,1.237,d),side(e-.014,1.241,d),side(b-.014,1.241,a),[0,1,0],bright?0xedeff2:0x54565a)
      quad(side(b,1.212,a),side(e,1.212,d),side(e-.014,1.212,d),side(b-.014,1.212,a),[0,-1,0],black)
    }
    // Wrap the ribbed return lens around the wing, exactly across the
    // discontinuity between the front and side paint UVs.
    const depth=capDepth(shell)
    const lo=gd?.912:van?.785:.766,hi=gd?1.05:van?1.05:id==='taxi'?1.052:.977
    const extension=gd?.123:van?.079:.099
    const strips=gd?[0,.04,.09,.18,.32,.45,.52,.66,.72,.85,.95,1]:
      [0,.028,.055,.11,.16,.23,.33,.41,.48,.53,.59,.68,.75,.83,.9,.95,.978,1]
    const tones=gd?[rubber,0xd8dbdd,0xb9b1aa,0x64616a,0xc3bbb4,0xd1d5de,0x81818a,0xb1b5b8,0x66646b,0xbec4cd,black]:
      [rubber,0xbcbdbd,0xe3e1db,0xaca9a9,0x898688,0xb9b7b6,0xdfdad1,0xa29a92,0x797171,0x968678,0xc3b8a9,0xf3eadf,0xb6afad,0x99979a,0x6d6d73,0xd4d5dd,black]
    const path=t=>{
      const y=lo+(hi-lo)*t
      const back=depth(-1,.938*s,y)
      if(back===null)return
      const dz=back+.03+extension-(gd?.096*(1-t):.011*Math.abs(2*t-1))
      return [[.897,.898],[.919,.918],[.94,.932],[.947,.938]].map(([x,k])=>[s*x,y,(depth(-1,s*k,y)??back)-.006]).concat([
        [s*.948,y,back+.046],[s*.946,y,dz-.009],[s*.939,y,dz]])
    }
    let prev=path(0)
    for(let j=1;j<strips.length;j++){
      const row=path(strips[j])
      if(prev&&row)for(let k=0;k<row.length-1;k++){
        const tone=k===row.length-2?rubber:k===4?(j>3&&j<strips.length-3?0xaaa8a8:tones[j-1]):gd&&k===1&&j>3&&j<9?0xd9964c:tones[j-1]
        quad(prev[k],prev[k+1],row[k+1],row[k],[s,0,0],tone)
      }
      prev=row
    }
    // Finish the top of the bumper with a rolled dark seam and a narrow lip.
    const bottom=gd?.858:.748
    for(let j=0;j<2;j++){
      const path=y=>{
        const anchor=depth(-1,s*.938,y)
        if(!anchor)return
        return [[.91,(depth(-1,s*.907,y)??anchor)-.004],[.938,(depth(-1,s*.933,y)??anchor)-.006],[.945,anchor+.045],[.944,gd?-2.45:-2.211]].map(([x,z])=>[s*x,y,z])
      }
      const a=path(bottom+j*.008),b=path(bottom+(j+1)*.008)
      if(a&&b)for(let k=0;k<3;k++)quad(a[k],a[k+1],b[k+1],b[k],[s,0,0],j?0x363439:id==='taxi'||van?0x555354:0xc2c2bf)
    }
  }
  const geo=new T.BufferGeometry()
  for(const [k,v] of Object.entries({position:p,color:c,normal:n}))geo.setAttribute(k,new T.Float32BufferAttribute(v,3))
  geo.setIndex(index)
  return geo
}

export function fitCab(root,id){
  const shell=root.getObjectByName('rear')||root.getObjectByName('face-paint')
  if(!shell)return
  if(!templates.has(id))templates.set(id,fittings(id,shell))
  const mesh=new T.Mesh(templates.get(id),material)
  mesh.name='Wing mirrors and quarter lights'
  mesh.castShadow=mesh.receiveShadow=true
  root.add(mesh)
}
