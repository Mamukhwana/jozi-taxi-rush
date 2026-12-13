// All impact coordinates stay in the vehicle's local frame. Neither parked
// taxis nor the showroom may inherit alterations to the shared body meshes.
import * as T from './three.module.js'
import {bodies} from './finish.js'

const states=new WeakMap()
const excluded=/^(?:tyre|(?:front|rear)-(?:left|right))$/
const skins=/^(?:Slider )?(?:face-paint|face-glass|rear|side|glass|paint|body|shell)$/
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const square=x=>x*x
function impact(hit,classic,body,traffic){
  const [w,l]=traffic&&body?[Math.max(.6,Math.abs(body.min.x),body.max.x),body.max.z]:bodies[classic?'siyaya':'taxi']
  const X=clamp(hit.x,-1,1),Z=clamp(hit.z,-1,1),s=clamp(hit.strength,0,1)
  const side=Math.abs(X)>Math.abs(Z)
  const sx=Math.sign(X)||1,sz=Math.sign(Z)||-1
  // The long-bonnet variants extend the front of the shell and use a
  // different wheelbase. Work in unscaled rig coordinates, like the slider.
  const end=body?(sz>0?body.max.z:body.min.z):l*sz
  const x=side?w*sx:X*w,z=side?Math.abs(Z)*end:end
  // Wrap the crush around a corner. Near the centre of a flat panel
  // the compression follows its surface normal.
  const a=side?sx:clamp((Math.abs(X)-.74)*3.7,0,.74)*sx
  const b=side?clamp((Math.abs(Z)-.84)*5,0,.74)*sz:sz
  const length=Math.hypot(a,b),nx=a/length,nz=b/length
  const seed=Math.imul(Math.round(x*101),4019)^Math.imul(Math.round(z*137),3053)
  const y=(classic?.70:.77)+.056*Math.sin(seed)+s*.074
  return {x,y,z,nx,nz,side,seed,s,classic,span:(side?.57:.42)+.53*s,
    depth:(side?.155:.238)*s+.027,high:.38+.37*s}
}

// Evaluate a compact displacement field. A broad bowl sets the crush
// depth and a narrow folded ridge catches the light across the crease.
function offset(x,y,z,hits,out){
  let dx=0,dy=0,dz=0
  for(let j=0;j<hits.length;j++){
    const h=hits[j],v=(y-h.y)/h.high
    if(v<=-1||v>=1)continue
    const rx=x-h.x,rz=z-h.z,u=(rx*h.nz-rz*h.nx)/h.span
    const w=(rx*h.nx+rz*h.nz)*1.65
    const f=1-u*u-v*v-w*w
    if(f<=0)continue
    const seam=v+.13*Math.sin(4.1*u+h.y*8)+.12*u
    const fold=1/(1+51*seam*seam)
    const d=h.depth*f*f*(.97+.38*fold+.067*Math.cos(13*u+6*v)-.44*(1-f))
    dx-=h.nx*d
    dz-=h.nz*d
    // The impact catches the bottom of the stamped panel, lifting the
    // bumper and buckling its lower edge along the contact line.
    dy+=d*(h.s*(.31+.15*Math.cos(6.7*u+h.y*2)-.28*v-.22*fold)-.033)
  }
  // Repeated hits accumulate without pushing the panel into the opposite wall.
  // The side sill and the sliding carriage limit intrusion. Allow
  // the door to slide over the rear wheel arch even after repeated hits.
  if(x<-.57&&dx>0){
    const door=clamp((1.73-Math.abs(z+.32))*2.25,0,1)
    dx/=Math.sqrt(1+door*178*dx*dx)
  }
  const k=1/Math.sqrt(1+9*(dx*dx+dz*dz))
  out.x=dx*k;out.y=dy*k;out.z=dz*k
}

// The van sides are metre-wide quads. Split long faces on a common set
// of planes before bending them. Interpolate the factory UVs, paint,
// normals and number plate at each cut so liveries follow every fold.
function subdivide(source,hits,skin,lining){
  const attrs=Object.entries(source.attributes),index=source.index.array
  const indices=[]
  let p=source.attributes.position.array,data=null
  function intersect(a,b,t){
    // Delay private arrays until the first cut. Decals, fittings and the
    // opposite doors often keep all of their existing triangles.
    if(!data){
      data=attrs.map(([,v])=>{
        const copy=[]
        for(let i=0;i<v.array.length;i++)copy.push(v.array[i])
        return copy
      })
      p=data[attrs.findIndex(([key])=>key==='position')]
    }
    const q=p.length/3
    for(let j=0;j<attrs.length;j++){
      const n=attrs[j][1].itemSize,values=data[j]
      for(let c=0;c<n;c++)values.push(values[a*n+c]+t*(values[b*n+c]-values[a*n+c]))
    }
    return q
  }
  function fan(ids,axis){
    for(let i=2;i<ids.length;i++){
      const a=ids[0],b=ids[i-1],c=ids[i]
      if(lining&&axis!==1){
        const lo=Math.min(p[3*a+1],p[3*b+1],p[3*c+1])
        const hi=Math.max(p[3*a+1],p[3*b+1],p[3*c+1])
        if(hi-lo>.164){slice(a,b,c,1,lo,hi);continue}
      }
      indices.push(a,b,c)
    }
  }
  function slice(a,b,c,axis,lo,hi){
    let right=[a,b,c]
    for(let j=Math.floor(lo*8)+1;j<hi*8-.0001;j++){
      const t=j/8,left=[],rest=[]
      let prev=right.at(-1),da=p[3*prev+axis]-t
      for(const id of right){
        const db=p[3*id+axis]-t
        if(da*db<0){
          const k=intersect(prev,id,da/(da-db))
          left.push(k);rest.push(k)
        }
        if(db<=0)left.push(id)
        if(db>=0)rest.push(id)
        prev=id;da=db
      }
      fan(left,axis)
      right=rest
    }
    fan(right,axis)
  }
  let changed=false
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2],A=a*3,B=b*3,C=c*3
    const x0=Math.min(p[A],p[B],p[C]),x1=Math.max(p[A],p[B],p[C])
    const z0=Math.min(p[A+2],p[B+2],p[C+2]),z1=Math.max(p[A+2],p[B+2],p[C+2])
    const y0=Math.min(p[A+1],p[B+1],p[C+1]),y1=Math.max(p[A+1],p[B+1],p[C+1])
    let near=false
    if(y0<1.69)for(const h of hits){
      if(y1<h.y-h.high||y0>h.y+h.high&&!(skin&&h.s>=.43))continue
      const d=square(clamp(h.x,x0,x1)-h.x)+square(clamp(h.z,z0,z1)-h.z)
      if(d<square(h.span+.25)){near=true;break}
    }
    if(!near){indices.push(a,b,c);continue}
    changed=true
    if(z1-z0>.164&&z1-z0>x1-x0)slice(a,b,c,2,z0,z1)
    else if(x1-x0>.164)slice(a,b,c,0,x0,x1)
    else if(y1-y0>.199)slice(a,b,c,1,y0,y1)
    else indices.push(a,b,c)
  }
  if(!changed)return null
  if(!data)return source.clone()
  const geo=new T.BufferGeometry()
  for(let j=0;j<attrs.length;j++){
    const [key,v]=attrs[j]
    geo.setAttribute(key,new T.Float32BufferAttribute(data[j],v.itemSize))
  }
  geo.setIndex(indices)
  return geo
}

// Transform smooth normals using the local change in slope, preserving
// panel seams and coherent environment reflections across adjacent faces.
function bend(geo,hits){
  const {position:p,normal:n,color}=geo.attributes
  const shift=new T.Vector3(),dx=new T.Vector3(),dy=new T.Vector3(),dz=new T.Vector3()
  const u=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3(),normal=new T.Vector3()
  const step=.003
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(y>1.69)continue
    offset(x,y,z,hits,shift)
    if(!shift.x&&!shift.z)continue
    p.setXYZ(i,x+shift.x,y+shift.y,z+shift.z)
    if(color){
      const shade=1-Math.min(.41,shift.length()*1.85)
      color.setXYZ(i,color.getX(i)*shade,color.getY(i)*shade,color.getZ(i)*shade)
    }
    if(!n)continue
    offset(x+step,y,z,hits,dx)
    offset(x,y+step,z,hits,dy)
    offset(x,y,z+step,hits,dz)
    dx.sub(shift);dx.x+=step
    dy.sub(shift);dy.y+=step
    dz.sub(shift);dz.z+=step
    normal.copy(u.crossVectors(dy,dz)).multiplyScalar(n.getX(i))
    normal.addScaledVector(v.crossVectors(dz,dx),n.getY(i))
    normal.addScaledVector(w.crossVectors(dx,dy),n.getZ(i)).normalize()
    n.setXYZ(i,normal.x,normal.y,normal.z)
  }
  geo.computeBoundingSphere()
}

// Unwrap the four body faces into two rows. Both the moving passenger
// door and the fixed panels sample this one sheet in their rest pose.
const width=1792,height=1024,scale=220
const atlasX=(side,t)=>(side?2.80+t*.92:6.8+t)*scale
const atlasY=(positive,y)=>(positive?512:0)+y*scale
function abrasion(hits,previous,traffic){
  // Keep impact coordinates in atlas units, but sample traffic scuffs
  // at quarter resolution. The full-size sheet is reserved for the taxi.
  const stride=traffic?4:1,w=width/stride,hgt=height/stride
  const bytes=previous?.map.image.data||new Uint8Array(w*hgt*4)
  if(previous)bytes.fill(0)
  const words=new Uint32Array(bytes.buffer)
  // Transparent pixels carry the appropriate edge colour for mipmapping.
  for(let row=0;row<2;row++)words.fill(0x00e2ddd0,(row*512+248)*w/stride,(row+1)*512*w/stride)
  let seed=1
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
  const jitter=()=>rand()-.5
  let left,right,top,bottom
  function ink(x,y,r,c,alpha){
    const x0=Math.max(left,Math.floor(x-r)),x1=Math.min(right,Math.ceil(x+r))
    const y0=Math.max(bottom,Math.floor(y-r)),y1=Math.min(top,Math.ceil(y+r))
    for(let j=y0;j<=y1;j+=stride)for(let i=x0;i<=x1;i+=stride){
      const d=square(x-i)+square(y-j)
      if(d>square(r+.5))continue
      const a=alpha*clamp(r+.5-Math.sqrt(d),0,1)
      const k=(Math.floor(j/stride)*w+Math.floor(i/stride))*4
      const b=(1-a)*bytes[k+3]/255,total=a+b
      if(!total)continue
      bytes[k]=((c>>16)*a+bytes[k]*b)/total
      bytes[k+1]=((c>>8&255)*a+bytes[k+1]*b)/total
      bytes[k+2]=((c&255)*a+bytes[k+2]*b)/total
      bytes[k+3]=Math.round(255*total)
    }
  }
  function line(x,y,X,Y,r,c,a){
    const count=Math.ceil(Math.max(Math.abs(X-x),Math.abs(Y-y)))||1
    for(let i=0;i<=count;i++)ink(x+(X-x)*i/count,y+(Y-y)*i/count,r,c,a)
  }
  function scrape(x,y,length,s){
    const slope=jitter()*.24,tilt=length*slope
    const rubbed=[0x525352,0x3c4145,0x767573,0x4e4342]
    // Feathered tyre transfer around torn lacquer. Vary the opacity along
    // the grain, leaving flecks of body colour inside the ground metal.
    const r=length*.51,h=length*.152
    for(let i=-r;i<r;i++){
      const k=i/r,delta=i*slope+2*Math.sin(k*5.5)
      const edge=h*(1-k*k)*(.71+.24*Math.sin(8*k)+.25*rand())
      for(let j=-edge;j<edge;j++){
        const f=1-square(j/edge)
        const q=clamp(f*(1-k*k)*(.55+rand()),0,1)
        ink(x+i,y+delta+j,.77,0x565556,q*.3)
      }
    }
    for(let j=0;j<5;j++){
      const u=x+(j-2)*length*.155,v=y+tilt*(j-2)*.155+jitter()*length*.185
      for(let n=0;n<14;n++){
        const start=jitter()*length*.18,dx=(.083+rand()*.45)*length
        const Y=v+jitter()*length*.072,X=u+start-dx*.5
        const t=.27+rand()*(n<4?1.6:.52)*(.48+s)
        const edge=n>3?rubbed[rand()*4|0]:0x21242b
        const alpha=(.24+.62*rand())*(.45+.55*s)
        const end=Y+dx*slope+jitter()*3
        line(X,Y,X+dx,end,t,edge,alpha)
        if(n%3===0)line(X+dx*.18,Y-t,X+dx*.83,end-t,.57,0xe4e2da,.74)
        if(n<3)for(let k=0;k<7;k++){
          const p=rand()
          ink(X+dx*p,Y+(end-Y)*p+3*jitter(),rand()*1.6,rand()>.6?0xebe7e3:0x1d2126,.66)
        }
      }
    }
    for(let j=0;j<195;j++){
      const u=jitter()*length,v=jitter()*length
      ink(x+u,y+u*slope+v*.345,.30+rand()*1.34,rand()>.35?0x28292b:0xa4a2a0,.22+.63*rand())
    }
  }
  function fracture(x,y,r){
    const rays=10+Math.floor(5*rand()),dark=0x23303a,frost=0xd6edfa
    const angles=Array.from({length:rays},(_,i)=>(i+jitter()*.64)*Math.PI*2/rays)
    const last=angles.map(()=>[x,y])
    for(let j=1;j<=7;j++){
      const ring=[]
      for(let i=0;i<rays;i++){
        const a=angles[i]+jitter()*.21,d=r*(.017*j*j+.032*j)*(.82+rand()*.4)
        const end=[x+Math.cos(a)*d,y+Math.sin(a)*d]
        const [X,Y]=last[i]
        if(j<5||rand()>.16){
          line(X,Y,...end,j<4?1.55:1.08,dark,.74)
          line(X+.52,Y+.36,...end,j<3?1.13:.66,frost,.83)
          if(j>=3&&rand()<.5){
            const t=a+jitter()*1.66
            line(X,Y,X+r*.21*Math.cos(t),Y+r*.21*Math.sin(t),.48,0xcce2ee,.78)
          }
        }
        ring.push(end)
      }
      for(let i=0;i<rays;i++){
        if(j<6&&rand()>.13*j)line(...ring[i],...ring[(i+1)%rays],.32+rand()*.52,0xbad2dd,.85)
        last[i]=ring[i]
      }
    }
    for(let i=0;i<72;i++){
      const a=rand()*2*Math.PI,d=r*(.06+.17*rand())
      ink(x+Math.cos(a)*d,y+Math.sin(a)*d,.5+rand()*1.4,rand()>.38?frost:dark,.82)
    }
    if(r>49){
      ink(x,y,r*.088,0x15212a,.94)
      for(let i=0;i<14;i++){
        const a=rand()*2*Math.PI
        ink(x+Math.cos(a)*r*.078,y+Math.sin(a)*r*.078,rand()*2.15,0x20303a,.93)
      }
    }
  }
  for(const h of hits){
    seed=h.seed
    const {s,side,classic}=h
    const positive=(side?h.x:h.z)>0
    const x=atlasX(side,side?h.z:h.x),y=atlasY(positive,h.y)
    left=side?9:1260;right=side?1224:1722
    bottom=(positive?512:0)+56
    top=bottom+(classic?187:219)
    scrape(x,y,(side?1.26:1)*(.2+.56*s)*scale,s)
    if(s<.43)continue
    // A harder knock propagates into the nearest glazing. Keep the
    // fractures between the window seals and away from the pillars.
    let u=side?clamp(h.z,classic?-1.73:-2.01,classic?1.78:2.19):clamp(h.x,-.49,.49)
    if(side){
      const posts=classic?[-.99,-.29,.347,1.14]:[-1.17,-.579,-.03,.5,.98,1.55,2.09]
      for(const post of posts)if(Math.abs(u-post)<.114)u=post+(u>post?.134:-.134)
    }
    const gy=classic?1.418:positive&&!side?1.561:1.603
    const cx=atlasX(side,u),cy=atlasY(positive,gy+jitter()*.116)
    bottom=atlasY(positive,classic?1.208:1.367)|0
    top=atlasY(positive,classic?1.714:positive&&!side?1.798:1.838)|0
    if(!side){left=atlasX(false,-.692)|0;right=atlasX(false,.692)|0}
    fracture(cx,cy,scale*(.123+.293*(s-.43)))
  }
  if(previous){previous.map.needsUpdate=true;return previous}
  const map=new T.DataTexture(bytes,w,hgt)
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter;map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4;map.needsUpdate=true
  const mat=new T.MeshPhongMaterial({map,transparent:true,alphaTest:.014,depthWrite:false,
    specular:0x272a2e,shininess:32,polygonOffset:true,polygonOffsetUnits:-2,polygonOffsetFactor:-.42})
  mat.name='Scuffed enamel and fractured safety glass'
  return mat
}

// Copy only the portions of the damaged outer shell which contain marks.
// Position comes from the bent panel, UVs from the original metal. A single
// transparent draw follows the shell, with one more if the door is open.
function addMarks(geo,base,hits,layer){
  const {position,normal}=geo.attributes
  const ix=geo.index.array
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2]
    const x=(base[3*a]+base[3*b]+base[3*c])/3
    const y=(base[3*a+1]+base[3*b+1]+base[3*c+1])/3
    const z=(base[3*a+2]+base[3*b+2]+base[3*c+2])/3
    if(y>1.96||y<.23)continue
    const side=Math.abs(normal.getX(a))>Math.abs(normal.getZ(a))
    const positive=(side?x:z)>0
    let needed=false
    for(const h of hits){
      if(h.side!==side||((side?h.x:h.z)>0)!==positive)continue
      if(y>1.26&&h.s<.43)continue
      if(Math.abs(side?z-h.z:x-h.x)<h.span+.27){needed=true;break}
    }
    if(!needed)continue
    for(let j=i;j<i+3;j++){
      const k=ix[j]
      const nx=normal.getX(k),ny=normal.getY(k),nz=normal.getZ(k)
      layer.pos.push(position.getX(k)+nx*.0025,position.getY(k)+ny*.0025,position.getZ(k)+nz*.0025)
      layer.norm.push(nx,ny,nz)
      layer.uv.push(atlasX(side,base[3*k+(side?2:0)])/width,atlasY(positive,base[3*k+1])/height)
    }
  }
}
function variant(root,state,opened){
  const replacements=[],overlays=[]
  function apply(parent,markable){
    if(!parent)return
    const layer={pos:[],norm:[],uv:[]}
    for(const mesh of parent.children){
      if(!mesh.isMesh||!mesh.geometry.index||excluded.test(mesh.name))continue
      const original=mesh.geometry,skin=markable&&skins.test(mesh.name)
      const geo=subdivide(original,state.hits,skin,mesh.name==='Pressed door lining')
      if(!geo)continue
      const base=skin?geo.attributes.position.array.slice():null
      bend(geo,state.hits)
      if(skin)addMarks(geo,base,state.hits,layer)
      replacements.push({mesh,original,geo})
    }
    if(layer.pos.length){
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(layer.pos,3))
      geo.setAttribute('normal',new T.Float32BufferAttribute(layer.norm,3))
      geo.setAttribute('uv',new T.Float32BufferAttribute(layer.uv,2))
      const decal=new T.Mesh(geo,state.mat)
      decal.name='Collision marks'
      decal.renderOrder=6;decal.receiveShadow=true
      overlays.push({parent,decal})
    }
  }
  apply(root,true)
  if(opened){
    apply(state.frame,false)
    apply(state.frame.getObjectByName('Left sliding door'),true)
  }
  return {replacements,overlays}
}
function detach(current){
  for(const {mesh,original,geo} of current.replacements){
    // Opening or closing the door may already have installed a new panel.
    if(mesh.geometry===geo)mesh.geometry=original
  }
  for(const {parent,decal} of current.overlays)parent.remove(decal)
}
function release(root,state,keepMaterial){
  for(const current of state.variants)if(current){
    for(const {geo} of current.replacements)geo.dispose()
    for(const {decal} of current.overlays)decal.geometry.dispose()
  }
  if(!keepMaterial){state.mat.map.dispose();state.mat.dispose()}
  states.delete(root)
}
function unchanged(state,dents){
  if(state.snapshot.length!==dents.length)return false
  for(let j=0;j<dents.length;j++){
    const a=state.snapshot[j],b=dents[j]
    if(a.x!==b.x||a.z!==b.z||a.strength!==b.strength)return false
  }
  return true
}

// Lamp glows use the identical displacement field as their housings.
// The light table uses final vehicle dimensions, the body uses rig metres.
export function lensPoint(root,x,y,z,out){
  x/=root.scale.x;z/=root.scale.z
  const state=states.get(root)
  if(!state)return out.set(x,y-(root.userData.dropMetres||0),z)
  offset(x,y,z,state.hits,out)
  out.x+=x;out.y+=y-(root.userData.dropMetres||0);out.z+=z
  return out
}

// Called after the door controller. During normal driving, only the tiny
// collision log and the door's open / closed state are checked. Repair
// puts the original shared meshes back and frees all private resources.
export function showDamage(root,game){
  let state=states.get(root)
  const damaged=game.damage>0&&game.dents?.length
  if(!damaged&&!state)return
  const previous=state?.mat
  const same=state&&damaged&&unchanged(state,game.dents)
  if(same&&state.opened===!!state.frame?.visible)return
  if(state){
    detach(state.current)
    if(!same){release(root,state,damaged);state=null}
  }
  if(!damaged)return
  if(!state){
    const classic=!!root.getObjectByName('face-glass')
    const panel=root.getObjectByName(classic?'face-paint':'rear')||(game.model&&(root.getObjectByName('paint')||root.getObjectByName('body')||root.getObjectByName('shell')))
    const body=panel?new T.Box3().setFromBufferAttribute(panel.geometry.attributes.position):null
    const snapshot=game.dents.map(({x,z,strength})=>({x,z,strength}))
    const hits=snapshot.map(h=>impact(h,classic,body,game.model))
    state={snapshot,hits,variants:[],mat:abrasion(hits,previous,game.model),frame:root.getObjectByName('Passenger entrance')}
    states.set(root,state)
  }
  state.opened=!!state.frame?.visible
  const current=state.current=state.variants[Number(state.opened)]??=variant(root,state,state.opened)
  for(const {mesh,geo} of current.replacements)mesh.geometry=geo
  for(const {parent,decal} of current.overlays)parent.add(decal)
}
