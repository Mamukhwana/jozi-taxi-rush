/**
 * Extract the actual desktop hero mesh, in metres, as an editable glTF 2.0
 * binary with packed PNG images. Run from any folder with Node 20+ and
 * @napi-rs/canvas installed (or available on NODE_PATH).
 *   node tools/ses-export.cjs /tmp/Sesfikile.glb
 * Chrome mesh and factory height by default. RIM=factory|mesh|sport|dish
 * and DROP=factory|street|low select the game fitment.
 */
const cvs=require('@napi-rs/canvas'),fs=require('node:fs'),path=require('node:path')
const {fileURLToPath,pathToFileURL}=require('node:url')
const dest=path.resolve(process.argv[2]||'/tmp/Sesfikile.glb')
const rim=process.env.RIM||'mesh'
const dist=path.resolve(__dirname,'../dist')
process.chdir(dist)
const file=x=>String(x).startsWith('file:')?fileURLToPath(x):String(x)
global.document={createElement(){return cvs.createCanvas(300,150)}}
global.Image=class extends cvs.Image{
  get src(){return super.src}
  set src(x){super.src=fs.readFileSync(file(x))}
}
global.fetch=async x=>new Response(await fs.promises.readFile(file(x)))
const doc={asset:{generator:'Jozi Taxi Rush • Ses’fikile studio',version:'2.0'},scene:0,
  scenes:[{name:'Ses’fikile',nodes:[0]}],nodes:[{name:'Toyota Quantum Ses’fikile',children:[]}],
  buffers:[{byteLength:0}],bufferViews:[],accessors:[],meshes:[],materials:[],textures:[],images:[],
  samplers:[{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071},{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497}]}
const chunks=[],textures=new Map(),materials=new Map()
function store(arr,target){
  const buffer=doc.buffers[0],index=doc.bufferViews.length
  const bytes=Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength)
  doc.bufferViews.push({buffer:0,byteOffset:buffer.byteLength,byteLength:bytes.length,target})
  const pad=(4-bytes.length%4)%4
  chunks.push(bytes,Buffer.alloc(pad))
  buffer.byteLength+=bytes.length+pad
  return index
}
function attribute(array,size,indices=false,bounds=false){
  const data=indices?Uint32Array.from(array):Float32Array.from(array)
  const item={bufferView:store(data,indices?34963:34962),componentType:indices?5125:5126,
    count:data.length/size,type:['','SCALAR','VEC2','VEC3','VEC4'][size]}
  if(bounds){item.min=[Infinity,Infinity,Infinity];item.max=item.min.map(()=>-Infinity)}
  for(let i=0;i<data.length;i++){
    if(!Number.isFinite(data[i]))throw Error('Non-finite attribute')
    if(bounds){item.min[i%3]=Math.min(item.min[i%3],data[i]);item.max[i%3]=Math.max(item.max[i%3],data[i])}
  }
  doc.accessors.push(item)
  return doc.accessors.length-1
}
function texture(tex,name){
  if(textures.has(tex.image))return textures.get(tex.image)
  let src=tex.image
  if(!src.toBuffer){
    const c=cvs.createCanvas(src.width,src.height)
    c.getContext('2d').drawImage(src,0,0);src=c
  }
  const source=doc.images.length,index=doc.textures.length
  doc.images.push({name,bufferView:store(src.toBuffer('image/png')),mimeType:'image/png'})
  doc.textures.push({name,sampler:tex.wrapT===1000||tex.wrapS===1000?1:0,source})
  textures.set(tex.image,index)
  return index
}
const labels={
  registration:'Gauteng registration plates',paint:'Roof and body',trim:'Bumpers and trim',
  rear:'Front and rear body',side:'Side panels and livery',windshield:'Front and cab glazing',
  privacy:'Rear privacy glazing',interior:'Cabin and seating','Taxi stickers':'Permit decals'
}
function glazing(name){
  return name==='windshield'||name==='privacy'||name==='Lamp covers'
}
// UVs already follow glTF's top-left origin. Sample only the single lamp
// shared by both sides, retaining a two-texel guard for bilinear filtering.
// Never embed the full reference picture in the exported model.
function cropOptics(m,uv){
  const src=m.map?.image
  if(!src||src.width!==1344||src.height!==858)return m
  if(!uv.length||m.normalMap)throw Error('Unsupported headlamp UV layout')
  const bounds=[src.width,src.height,0,0]
  for(let i=0;i<uv.length;i++){
    const axis=i%2,px=uv[i]*(axis?src.height:src.width)
    bounds[axis]=Math.min(bounds[axis],Math.floor(px)-2)
    bounds[axis+2]=Math.max(bounds[axis+2],Math.ceil(px)+2)
  }
  const [x,y,x1,y1]=bounds,w=x1-x,h=y1-y
  if(w>src.width/3||h>src.height/3)throw Error('Unexpected headlamp crop')
  const image=cvs.createCanvas(w,h)
  image.getContext('2d').drawImage(src,-x,-y)
  for(let i=0;i<uv.length;i+=2){
    uv[i]=(uv[i]*src.width-x)/w
    uv[i+1]=(uv[i+1]*src.height-y)/h
  }
  return {...m,map:{image}}
}
function material(m,part,hasUV){
  const key=m.uuid+part+hasUV
  if(materials.has(key))return materials.get(key)
  const glass=glazing(part),panel=['rear','paint','side','Pressed liftgate and lamp pods'].includes(part)
  const chrome=part==='rim'&&rim==='mesh'
  const metal=part==='rim'||/polished|chrome|alloy|metal|reflector/i.test(part)
  const rubber=part==='rubber'||part==='shoulder'
  const name=labels[part]||({shoulder:'Sidewall and shoulder',rubber:'Radial tyre',rim:'Wheel metal'})[part]||part||m.name
  let alpha=m.opacity??1
  if(glass)alpha=part==='windshield' ? .27 : part==='privacy' ? .53 : .105
  const pbr={baseColorFactor:[...(m.color?.toArray()||[1,1,1]).map(x=>Math.min(1,x)),alpha],
    metallicFactor:chrome ? .71 : part==='rim' ? .23 : metal ? .62 : panel ? .055 : 0,
    roughnessFactor:glass ? .085 : chrome ? .214 : part==='rim' ? .34 : metal ? .23 : panel ? .295 : rubber ? .58 :
      part==='interior' ? .68 : part==='Grille louvres' ? .54 : .398}
  const mat={name,pbrMetallicRoughness:pbr,doubleSided:true}
  if(m.map&&hasUV)pbr.baseColorTexture={index:texture(m.map,name)}
  if(m.name==='H200 reflector cells'){
    // Retain some of the baked chrome reflection in the shaded bowls,
    // corresponding to the game's custom day shader.
    mat.emissiveTexture=pbr.baseColorTexture
    mat.emissiveFactor=[.43,.43,.43]
  }
  if(m.normalMap&&hasUV)mat.normalTexture={index:texture(m.normalMap,name+' • normal'),texCoord:1,scale:m.normalScale.x*.72}
  if(m.alphaTest>0){mat.alphaMode='MASK';mat.alphaCutoff=m.alphaTest}
  else if(alpha<1||m.transparent)mat.alphaMode='BLEND'
  if(panel){
    doc.extensionsUsed=['KHR_materials_clearcoat']
    mat.extensions={KHR_materials_clearcoat:{clearcoatFactor:.37,clearcoatRoughnessFactor:.19}}
  }
  const i=doc.materials.push(mat)-1
  materials.set(key,i)
  return i
}
function assemble(T,root){
  root.updateMatrixWorld(true)
  const point=new T.Vector3(),normal=new T.Vector3()
  root.traverseVisible(obj=>{
    // The game has an identical, reversed copy of each window for its
    // single-sided shaders. A single two-sided sheet avoids overdraw.
    if(!obj.isMesh||obj.name==='inward')return
    const g=obj.geometry,{position:p,normal:n,color,uv}=g.attributes
    const shoulder=obj.name==='Ses’fikile shoulder and hub'
    const wheel=shoulder||/^(tyre|(front|rear)-(left|right))$/.test(obj.name)
    const origin=obj.getWorldPosition(new T.Vector3()),reversed=obj.matrixWorld.determinant()<0
    const nm=new T.Matrix3().getNormalMatrix(obj.matrixWorld)
    const ix=g.index?.array
    const count=ix?ix.length:p.count
    const groups=Array.isArray(obj.material)&&g.groups.length?g.groups:[{start:0,count,materialIndex:0}]
    const role=wheel?(origin.z<0?'Front':'Rear')+(origin.x<0?' left':' right'):null
    for(const group of groups){
      const mat=Array.isArray(obj.material)?obj.material[group.materialIndex]:obj.material
      if(!mat||!mat.visible)continue
      const bins=new Map()
      for(let f=group.start;f<group.start+group.count;f+=3){
        const a=ix?ix[f]:f,b=ix?ix[f+1]:f+1,d=ix?ix[f+2]:f+2
        const ab=new T.Vector3().fromBufferAttribute(p,b).sub(point.fromBufferAttribute(p,a))
        const ad=new T.Vector3().fromBufferAttribute(p,d).sub(point)
        if(ab.cross(ad).lengthSq()<1e-20)continue
        let part=obj.name||mat.name||'Part'
        if(wheel){
          let r=0
          for(const i of [a,b,d])r+=Math.hypot(p.getY(i),p.getZ(i))
          part=shoulder?'shoulder':r/3 < obj.position.y*({mesh:.822,sport:.83,dish:.846}[rim]||.666)?'rim':'rubber'
        }
        if(!bins.has(part))bins.set(part,[])
        bins.get(part).push(a,reversed?d:b,reversed?b:d)
      }
      for(const [part,triangles] of bins){
        const index=[],remap=new Map(),positions=[],normals=[],colours=[],tex=[],relief=[]
        for(const id of triangles){
          if(!remap.has(id)){
            remap.set(id,remap.size)
            point.fromBufferAttribute(p,id).applyMatrix4(obj.matrixWorld).sub(origin)
            positions.push(...point.toArray())
            if(n){
              normal.fromBufferAttribute(n,id).applyNormalMatrix(nm)
              if(!normal.lengthSq())normal.set(0,1,0)
              normals.push(...normal.toArray())
            }
            if(color&&mat.vertexColors){
              for(const x of [color.getX(id),color.getY(id),color.getZ(id)])colours.push(Math.min(1,Math.max(x,0)))
            }
            if(uv){
              const u=uv.getX(id),v=uv.getY(id)
              tex.push(u,mat.map?.flipY===false?v:1-v)
              if(mat.normalMap){
                const t=mat.normalMap
                const y=v*t.repeat.y+t.offset.y
                relief.push(u*t.repeat.x+t.offset.x,t.flipY?1-y:y)
              }
            }
          }
          index.push(remap.get(id))
        }
        const finish=part==='Twin headlamp reflectors'?cropOptics(mat,tex):mat
        const attributes={POSITION:attribute(positions,3,false,true)}
        if(normals.length)attributes.NORMAL=attribute(normals,3)
        if(colours.length)attributes.COLOR_0=attribute(colours,3)
        if(tex.length)attributes.TEXCOORD_0=attribute(tex,2)
        if(relief.length)attributes.TEXCOORD_1=attribute(relief,2)
        const name=role?role+(part==='rim'?' • Rim':part==='shoulder'?' • Shoulder and hub':' • Tyre'):labels[part]||part
        const primitive={attributes,indices:attribute(index,1,true),material:material(finish,part,!!uv)}
        const mesh=doc.meshes.push({name,primitives:[primitive]})-1
        doc.nodes[0].children.push(doc.nodes.push({name,mesh,translation:origin.toArray(),extras:{part,role:role||''}})-1)
      }
    }
  })
}
function save(){
  let text=Buffer.from(JSON.stringify(doc))
  text=Buffer.concat([text,Buffer.alloc((4-text.length%4)%4,32)])
  const bin=Buffer.concat(chunks)
  const words=(...arr)=>Buffer.from(Uint32Array.from(arr).buffer)
  fs.writeFileSync(dest,Buffer.concat([words(0x46546c67,2,28+text.length+bin.length,text.length,0x4e4f534a),text,words(bin.length,0x004e4942),bin]))
  console.log(dest,doc.meshes.length,'objects,',doc.images.length,'packed textures,',
    doc.meshes.reduce((n,m)=>n+doc.accessors[m.primitives[0].indices].count/3,0),'triangles')
}
;(async()=>{
  const T=await import(pathToFileURL(path.join(dist,'three.module.js')))
  const {loadFleet,vehicle}=await import(pathToFileURL(path.join(dist,'fleet.js')))
  await loadFleet()
  const root=vehicle('taxi',0xfafaf7,true,undefined,{rim,drop:process.env.DROP||'factory'})
  root.userData.lod?.(0,false);root.userData.drive?.(0,0,0);root.userData.brake?.(false)
  assemble(T,root)
  if(doc.images.length<4)throw Error('Missing atlas images. Verify the desktop graphics assets.')
  save()
})().catch(e=>{console.error(e);process.exitCode=1})
