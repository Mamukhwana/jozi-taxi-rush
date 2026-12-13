import binary from './visuals-wasm.js'
import * as T from './three.module.js'
function load(){
  try{
    const wasm=new WebAssembly.Module(Uint8Array.from(atob(binary),c=>c.charCodeAt(0)))
    return new WebAssembly.Instance(wasm,{env:{sine:Math.sin,cosine:Math.cos}}).exports
  }catch{return null} // Existing geometry and finish on restricted browsers.
}
const core=load()
export const enabled=!!core
function view(n){return new Float32Array(core.memory.buffer,core.buffer(),n)}
export function castLace(mobile,face){
  if(!core)return false
  const a=view(core.lace(+mobile)),cols=mobile?4:6,rows=mobile?5:8
  const palette=mobile?[0x65676c,0xd1d1cc,0x77797c]:[0x63666a,0xa9abaf,0xd2d2cc,0xf1f1ee,0x727478]
  const point=i=>[a[i*3],a[i*3+1],a[i*3+2]]
  for(let s=0;s<36;s++)for(let j=1;j<rows;j++)for(let k=1;k<cols;k++){
    const i=(s*rows+j)*cols+k
    face(point(i-cols-1),point(i-1),point(i),point(i-cols),palette[k-1])
  }
  return true
}
let table
export function coatTable(){
  if(!core)return null
  if(!table){
    const pairs=view(core.reflectance()),pixels=new Uint8Array(96*3*4)
    for(let i=0;i<pairs.length;i+=2){
      pixels[2*i]=Math.round(255*pairs[i])
      pixels[2*i+1]=Math.round(255*pairs[i+1])
      pixels[2*i+3]=255
    }
    table=new T.DataTexture(pixels,96,3)
    table.minFilter=table.magFilter=T.LinearFilter
    table.needsUpdate=true
  }
  return table
}
export function foldedEdge(batch,left,width,height,depth,trim,mobile){
  if(!core)return false
  const a=view(core.fascia(height,depth,+mobile))
  const palette=[0x343434,0x888782,0xd2cdbf,trim]
  for(let i=3;i<a.length;i+=3){
    const y=a[i-3],z=a[i-2],Y=a[i],Z=a[i+1],d=Math.hypot(Y-y,Z-z)
    batch.q([left,y,z],[left+width,y,z],[left+width,Y,Z],[left,Y,Z],0,(z-Z)/d,(Y-y)/d,palette[a[i+2]])
  }
  return true
}

// Copy once per quality level. All members join the existing rank batch.
const supports=new Map()
export function rankFrame(batch,x,z,mobile){
  if(!core)return
  if(!supports.has(mobile))supports.set(mobile,view(core.braces(+mobile)).slice())
  const a=supports.get(mobile),steel=[0x79858a,0xa3aaa7,0x55616a,0x373f44]
  const p=i=>[x+a[i],a[i+1],z+a[i+2]]
  for(let i=0;i<a.length;i+=13)batch.quad(p(i),p(i+3),p(i+6),p(i+9),steel[a[i+12]])
  batch.box(x+4.425,5.038,z,8.85,.226,.205,0x454f52)
  batch.box(x+4.425,4.939,z,8.85,.043,.28,0x7d8988)
  for(const offset of [.21,8.64]){
    batch.box(x+offset,3.41,z,.1,.46,.34,0x424d50)
    batch.box(x+offset,3.48,z+.172,.094,.052,.01,0x9aa29d)
  }
}
