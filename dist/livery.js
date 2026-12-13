import {compact,compactFile} from './device.js'
// Double-height UV layouts follow the two 5.50 × 2.22 m panel templates.
// Upper half is the driver's side, lower half contains the passenger rail.
// The alpha cut-outs leave actual wheels, the cabin and glass visible.
// Keeping these in the paint UVs lets door and impact cuts carry the vinyl.
import * as T from './three.module.js'

const models=['taxi','commuter','hiacegl','quantumgl','quantumvx','impendulo']

const finish=new Map(),atlas=new Map()
let relief,ready

async function readPanel(file,normal=false){
  const url=new URL(normal?'side-relief.webp':compactFile('side-'+file+'.webp'),import.meta.url)
  const img=new Image()
  img.src=url.protocol==='file:'?decodeURIComponent(url.pathname):url.href
  if(img.decode)await img.decode()
  else if(!img.complete)await new Promise((ok,no)=>{img.onload=ok;img.onerror=no})
  let src=img
  if(compact&&!normal&&img.width>1280){
    src=document.createElement('canvas')
    src.width=1280;src.height=1034
    const ctx=src.getContext('2d')
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(img,0,0,src.width,src.height)
  }
  const map=new T.Texture(src)
  map.name='side-'+file
  if(normal){
    // The stamped body is symmetric, so both doors share one field.
    map.wrapT=T.RepeatWrapping
    map.repeat.y=2
  }else map.colorSpace=T.SRGBColorSpace
  map.anisotropy=compact?4:8
  map.needsUpdate=true
  return map
}

export function loadSides(){
  if(typeof Image==='undefined')return Promise.resolve()
  // Any one file may fail independently. Keep the donor paint for that
  // vehicle so a failed texture never blocks a shift or the garage.
  return ready??=Promise.all([
    ...models.map(async(id,i)=>{
      try{atlas.set(id,await readPanel('abcdef'[i]))}catch{}
    }),
    readPanel('relief',true).then(t=>{relief=t}).catch(()=>{})
  ])
}

export function dressSides(root,id,hero){
  const map=atlas.get(id)
  if(!map)return
  const panel=root.getObjectByName('side')
  if(!panel)return
  // Share the same albedo and lower-detail material across rank traffic.
  // The close vehicle adds tangent-space fender rolls and sill relief.
  const key=id+(hero?'-close':'-fleet')
  if(!finish.has(key)){
    const mat=panel.material.clone()
    mat.map=map
    mat.name='enamel-paint-'+id
    mat.color.setHex(0xffffff)
    mat.specular.setHex(id==='quantumvx'?0x3d3938:0x202229)
    mat.shininess=id==='quantumvx'?94:79
    mat.alphaTest=.52
    if(hero&&relief){
      mat.normalMap=relief
      mat.normalScale.set(.92,.92)
    }
    finish.set(key,mat)
  }
  panel.material=finish.get(key)
}

export function sideAvailable(id){return atlas.has(id)}
