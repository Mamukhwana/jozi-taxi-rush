// Close-up hardware sits on a curved skin. Sample depth in the local XY
// projection, avoiding repeated full-model ray casts while loading a taxi.
// Each triangle occupies only the rows intersecting its projected bounds.
const projections=new WeakMap()
export function capDepth(mesh){
  const geometry=mesh.geometry
  if(projections.has(geometry))return projections.get(geometry)
  const pos=geometry.attributes.position.array,ix=geometry.index.array
  const cells=Array.from({length:128},()=>[])
  const bin=y=>Math.max(0,Math.min(63,Math.floor(y*24)))
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i]*3,b=ix[i+1]*3,d=ix[i+2]*3
    const x=pos[a],y=pos[a+1],z=pos[a+2]
    const ux=pos[b]-x,uy=pos[b+1]-y,uz=pos[b+2]-z
    const vx=pos[d]-x,vy=pos[d+1]-y,vz=pos[d+2]-z
    const det=ux*vy-uy*vx
    if(Math.abs(det)<1e-10)continue
    const side=det<0?0:64
    const low=bin(Math.min(y,y+uy,y+vy))+side,high=bin(Math.max(y,y+uy,y+vy))+side
    const tri={x,y,z,uz,vz,ax:vy/det,ay:-vx/det,bx:-uy/det,by:ux/det,
      min:Math.min(x,x+ux,x+vx)-1e-7,max:Math.max(x,x+ux,x+vx)+1e-7}
    for(let j=low;j<=high;j++)cells[j].push(tri)
  }
  const sample=(end,x,y)=>{
    let depth=null
    for(const t of cells[bin(y)+(end>0?64:0)]){
      if(x<t.min||x>t.max)continue
      const px=x-t.x,py=y-t.y
      const u=t.ax*px+t.ay*py,v=t.bx*px+t.by*py
      if(u< -1e-7||v< -1e-7||u+v>1.0000001)continue
      const z=t.z+u*t.uz+v*t.vz
      if(end*z>0&&(depth===null||end*z>end*depth))depth=z
    }
    return depth
  }
  projections.set(geometry,sample)
  return sample
}
