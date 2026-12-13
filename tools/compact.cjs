// Offline mobile asset pass. Run with Node and sharp after revising paint maps.
// UVs use fractions, so changing resolution preserves a shared 3D model.
const sharp=require('sharp'),fs=require('fs'),path=require('path')
const root=path.resolve(__dirname,'../dist'),read=name=>fs.readFileSync(path.join(root,name))
const targets={quantum:1728,'quantum-side':1280,'quantum-fleet':960,
  'classic-inyathi':1200,'classic-siyaya':1200,highveld:1280,streetlight:1280,
  'asphalt-lanes':1024,'asphalt-pavers':896,'asphalt-normal':768,
  ...Object.fromEntries(Array.from('abcdef',letter=>['side-'+letter,1152]))}
async function run(){
  let saved=0,bytes=0
  for(const [name,size] of Object.entries(targets)){
    const buf=read(name+'.webp'),im=sharp(buf),meta=await im.metadata()
    const small=await im.resize({width:size,withoutEnlargement:true}).webp({quality:86,alphaQuality:95}).toBuffer({resolveWithObject:true})
    saved+=(meta.width*meta.height-small.info.width*small.info.height)*4; bytes+=buf.length-small.data.length
    fs.writeFileSync(path.join(root,'m-'+name+'.webp'),small.data)
  }
  // Keep the binary vertex buffers and JSON metadata. Only the final,
  // embedded paint atlas changes in the mobile Siyaya.
  const glb=read('siyaya.glb'),start=glb.readUInt32LE(12)+20
  const doc=JSON.parse(glb.subarray(20,start).toString())
  const view=doc.bufferViews[doc.images[0].bufferView],p=start+8+view.byteOffset
  if(view!==doc.bufferViews.at(-1)||glb.length-p-view.byteLength>3)throw Error('Expected last buffer to contain the paint atlas')
  const img=sharp(glb.subarray(p,p+view.byteLength)),meta=await img.metadata()
  const tex=await img.resize(1280).jpeg({quality:89}).toBuffer({resolveWithObject:true})
  saved+=4*(meta.width*meta.height-tex.info.width*tex.info.height)
  view.byteLength=tex.data.length
  const len=doc.buffers[0].byteLength=(view.byteOffset+view.byteLength+3)&~3
  const json=Buffer.from(JSON.stringify(doc)),pad=Buffer.alloc((4-json.length%4)%4,32)
  const header=Buffer.from(glb.subarray(0,20)),binHeader=Buffer.from(glb.subarray(start,start+8))
  header.writeUInt32LE(28+json.length+pad.length+len,8);header.writeUInt32LE(json.length+pad.length,12)
  binHeader.writeUInt32LE(len,0)
  const mob=Buffer.concat([header,json,pad,binHeader,glb.subarray(start+8,p),tex.data],header.readUInt32LE(8))
  fs.writeFileSync(path.join(root,'m-siyaya.glb'),mob)
  bytes+=glb.length-mob.length
  console.log('Saved',saved,'decoded RGBA bytes and',bytes,'transfer bytes')
}
run().catch(e=>{console.error(e);process.exitCode=1})
