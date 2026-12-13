// Six CC0 donor meshes, metric rescaling, custom atlas bakes and three LoDs.
// See openfleet-sources.txt for the original models and adaptation notes.
import {compact} from './device.js'
import * as T from './three.module.js'
const order=['hatch','compact','sedan','suv','bakkie','classic']
const vehicles=new Map(),paints=new Map()
let loading
const panorama={value:null},probe={value:null}
export function setOpenFleetEnvironment(photo,cube){
  panorama.value=photo;probe.value=cube
}
async function picture(name){
  const im=new Image()
  const url=new URL('./openfleet-'+name+'.webp',import.meta.url)
  im.src=url.protocol==='file:'?decodeURIComponent(url.pathname):url.href
  if(im.decode)await im.decode()
  else if(!im.complete)await new Promise((ok,no)=>{im.onload=ok;im.onerror=no})
  return im
}
export function preloadOpenFleet(){
  return loading??=Promise.all([fetch(new URL('./openfleet.bin',import.meta.url)).then(r=>r.arrayBuffer()),...order.map(name=>picture(name).catch(()=>null))]).then(([binary,...images])=>{
    const header=new DataView(binary)
    if(header.getUint32(0,false)!==0x4a5a4631)throw Error('Invalid open fleet archive')
    let offset=4
    for(let k=0;k<order.length;k++){
      const levels=[]
      for(let level=0;level<3;level++){
        const vertices=header.getUint16(offset,true),count=header.getUint16(offset+2,true)
        offset+=4
        // Each vertex has three signed 0.1 mm positions, a pair of normalised
        // texture coordinates, and a smoothed normal in signed bytes.
        const pos=Float32Array.from(new Int16Array(binary,offset,vertices*3),v=>v*.0001);offset+=vertices*6
        const uv=Float32Array.from(new Uint16Array(binary,offset,vertices*2),v=>v/65535);offset+=vertices*4
        const idx=new Uint16Array(binary,offset,count);offset+=count*2
        const normals=new Int8Array(binary,offset,vertices*3);offset=(offset+vertices*3+3)&~3
        const geo=new T.BufferGeometry()
        geo.setAttribute('position',new T.BufferAttribute(pos,3))
        geo.setAttribute('uv',new T.BufferAttribute(uv,2))
        geo.setAttribute('normal',new T.BufferAttribute(normals,3,true))
        geo.setIndex(new T.BufferAttribute(idx,1));geo.computeBoundingSphere()
        levels.push(geo)
      }
      if(images[k])vehicles.set(order[k],{levels,image:images[k]})
    }
    for(const name of order){
      const model=vehicles.get(name)
      if(model)model.stop=brakeGeometry(new Int16Array(binary,offset,36))
      offset+=72
    }
    if(offset!==binary.byteLength)throw Error('Incomplete open fleet archive')
  }).catch(()=>{vehicles.clear()})
}
function bodyTexture(image,paint){
  const c=document.createElement('canvas');c.width=compact?512:768;c.height=c.width*9/16
  const ctx=c.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(image,0,0,c.width,c.height)
  const data=ctx.getImageData(0,0,c.width,c.height),d=data.data
  const r=(paint>>16)/239,g=(paint>>8&255)/239,b=(paint&255)/239
  // The atlas alpha channel encodes paint coverage. Preserve glass, plates,
  // lenses, chrome, rubber and detail textures when changing the body colour.
  for(let i=0;i<d.length;i+=4){
    const a=Math.min(1,(255-d[i+3])/150)
    if(a>0){
      const u=1-a,v=Math.max(0,d[i]-208)*.42*a
      d[i]=d[i]*(u+a*r)+v*(1-r)
      d[i+1]=d[i+1]*(u+a*g)+v*(1-g)
      d[i+2]=d[i+2]*(u+a*b)+v*(1-b)
    }
    d[i+3]=255
  }
  ctx.putImageData(data,0,0)
  const map=new T.CanvasTexture(c);map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
  return map
}
// Atlas hub centres (px), vertical tyre radius (px), aspect and effective
// tyre radius (m). Both visible sides sample the same longitudinal chart.
const wheels={
  hatch:   [[145,208,522,208],[60,.892,.321]],
  compact: [[136,210,532,210],[54,.892,.305]],
  sedan:   [[125,214,494,214],[55,.810,.315]],
  suv:     [[129,213,526,213],[55,.900,.353]],
  bakkie:  [[115,217,498,217],[52,.750,.367]],
  classic: [[134,220,522,220],[44,.892,.287]]
}
function rollingSpokes(shader,name,paint){
  // The traffic solver moves these cars on straight lanes. Project the
  // car's displacement onto its forward vector so shared paints still roll
  // independently, including during braking and after a pooled-car swap.
  const [centres,tyre]=wheels[name]
  if(paint!==undefined){
    shader.uniforms.topcoat={value:new T.Color(paint).multiplyScalar(1.159)}
    shader.fragmentShader='uniform vec3 topcoat;\n'+shader.fragmentShader
  }
  shader.uniforms.hubs={value:new T.Vector4(...centres)}
  shader.uniforms.tyre={value:new T.Vector3(...tyre)}
  shader.vertexShader='varying vec2 wheelTurn; uniform vec3 tyre;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    float distanceAlongLane=dot(modelMatrix[3].xyz,-modelMatrix[2].xyz);
    float angle=distanceAlongLane/tyre.z;
    wheelTurn=vec2(cos(angle),sin(angle));
    #include <project_vertex>
  `)
  const readMap=T.ShaderChunk.map_fragment.replace('vMapUv','rollingUV')
  shader.fragmentShader='varying vec2 wheelTurn; uniform vec4 hubs; uniform vec3 tyre;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    vec2 rollingUV=vMapUv;
    vec2 surfacePx=vec2(vMapUv.x,1.-vMapUv.y)*vec2(1024.,576.);
    vec2 hub=surfacePx.x<320.?hubs.xy:hubs.zw;
    vec2 rim=(surfacePx-hub)/vec2(tyre.y,1.);
    float dist2=dot(rim,rim)/(tyre.x*tyre.x);
    if(dist2<.65){
      vec2 spun=mat2(wheelTurn,vec2(-wheelTurn.y,wheelTurn.x))*rim;
      rollingUV+=(spun-rim)*vec2(tyre.y/1024.,-1./576.)*(1.-smoothstep(.48,.65,dist2));
    }
    ${readMap}
    ${paint!==undefined?`
      float coatMask=clamp((1.-diffuseColor.a)*1.7,0.,1.);
      vec3 gleam=max(diffuseColor.rgb-.63,vec3(0.))*.42;
      diffuseColor.rgb=mix(diffuseColor.rgb,gleam+(diffuseColor.rgb-gleam)*topcoat,coatMask);
      diffuseColor.a=1.;
    `:''}
  `)
}
function bodyMaterial(name,paint){
  const shared=!!(panorama.value||probe.value)
  const key=name+paint+'/'+shared
  if(paints.has(key))return paints.get(key)
  const donor=vehicles.get(name)
  if(shared&&!donor.atlas){
    // Reuse the original masked donor texture for every paint finish.
    // The software path alone needs a CPU-coloured copy.
    let image=donor.image
    if(compact){
      image=document.createElement('canvas');image.width=768;image.height=432
      image.getContext('2d').drawImage(donor.image,0,0,768,432)
    }
    const t=new T.Texture(image)
    t.anisotropy=4;t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true
    donor.atlas=t
  }
  const map=shared?donor.atlas:bodyTexture(donor.image,paint)
  const mat=new T.MeshPhongMaterial({map,specular:0x3a4049,shininess:68})
  mat.name='face-paint'
  mat.onBeforeCompile=shader=>{
    rollingSpokes(shader,name,shared?paint:undefined)
    shader.uniforms.street=panorama
    shader.uniforms.localReflection=probe
    const uniforms=(panorama.value?'uniform sampler2D street;\n':'')+(probe.value?'uniform samplerCube localReflection;\n':'')
    shader.fragmentShader=uniforms+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 gaze=normalize(vViewPosition);
      vec3 bounce=inverseTransformDirection(reflect(-gaze,normal),viewMatrix);
      float edge=1.-clamp(dot(normal,gaze),0.,1.);
      vec3 city=vec3(.15,.185,.24);
      ${panorama.value?'city=texture2D(street,equirectUv(bounce)).rgb;':''}
      ${probe.value?'city=mix(city,textureCube(localReflection,bounce).rgb,.63);':''}
      float pane=(1.-smoothstep(.045,.135,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))));
      pane*=smoothstep(.74,.79,vMapUv.y)+smoothstep(.26,.28,vMapUv.y)*(1.-smoothstep(.471,.49,vMapUv.y));
      float coat=.052+.16*pane+.28*edge*edge*edge;
      outgoingLight=outgoingLight*(.971-.23*edge)+city*coat;
      #include <opaque_fragment>
    `)
  }
  mat.customProgramCacheKey=()=> 'openfleet-'+!!panorama.value+'-'+!!probe.value+'-'+shared
  paints.set(key,mat)
  return mat
}
const lights=new T.MeshBasicMaterial({color:0xff2408})
lights.color.multiplyScalar(1.85)
// The six vertices of each brake light were ray-cast onto the relevant
// rear body panel and stored in the archive, in 0.1 millimetre units.
function brakeGeometry(xyz){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(Float32Array.from(xyz,v=>v*.0001),3))
  const idx=[]
  for(let k of [0,2,6,8])idx.push(k,k+1,k+2,k+2,k+1,k+3)
  geo.setIndex(idx)
  return geo
}
export function createOpenCar(kind,colour=0xeeeeee){
  let name=kind
  const white=colour===0xeeeeee||colour===0xfdfbf6||colour===0xeeeae6
  const silver=colour===0xbec3c7||colour===0xc8cace||colour===0xdcc8a1
  if(kind==='hatch')name=colour===0xeeeeee||colour===0xdcc8a1?'classic':colour===0xfdfbf6||colour===0x243248||colour===0x137098||colour===0xbec3c7?'compact':'hatch'
  const model=vehicles.get(name)
  if(!model)return null
  // Keep chalk and silver finishes on the canopy and the older two-tone hatch.
  const paint=white?0xf4f2ec:name==='bakkie'||name==='classic'||silver?0xb9bfc5:
    colour===0x737f84?0x777f85:colour===0x22252d?0x243248:colour
  const group=new T.Group();group.name=kind
  const body=new T.Mesh(model.levels[0],bodyMaterial(name,paint))
  body.castShadow=body.receiveShadow=true;body.name='paint'
  const lamp=new T.Mesh(model.stop,lights);lamp.visible=false;lamp.name='tail'
  group.add(body,lamp)
  group.userData.brake=on=>{lamp.visible=!!on}
  group.userData.lod=(distance,cpu=false)=>{
    const level=cpu?(distance<12?1:2):distance<32?0:distance<73?1:2
    body.geometry=model.levels[level]
    body.castShadow=distance<61
  }
  return group
}
