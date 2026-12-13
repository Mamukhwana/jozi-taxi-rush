import {coatTable} from './precision.js'
import {night} from './time.js'
// Environment clear coat and contact occlusion shared between the garage,
// the drive camera, parked vehicles and photo mode. Surface maps are RGB^1/4
// encoded linear light, derived from Poly Haven's CC0 HDR panoramas.
import * as T from './three.module.js'

let promise
const radiance={value:null},studio={value:0},facade={value:null}
let road,room
export async function loadFinish(){
  return promise??=Promise.all(['street','studio'].map(async name=>{
    if(typeof Image==='undefined')return null
    const img=new Image(),url=new URL(name+'-radiance.webp',import.meta.url)
    img.src=url.protocol==='file:'?decodeURIComponent(url.pathname):url.href
    try{
      if(img.decode)await img.decode()
      else if(!img.complete)await new Promise((ok,no)=>{img.onload=ok;img.onerror=no})
    }catch{return null}
    const t=new T.Texture(img);t.wrapS=T.RepeatWrapping;t.anisotropy=4;t.needsUpdate=true
    return t
  })).then(([a,b])=>{road=a;room=b;useStudio(false)})
}
export function useStudio(on,outdoors=false){
  studio.value=on?(outdoors?1:.999):0
  facade.value=outdoors||null
  radiance.value=on&&!outdoors?room||road:road
  return radiance.value
}
const treated=new WeakSet()
// Preserve the individual models' local reflection probe and painted masks.
// Add sharper reflected light sources on the clear layer above that paint.
export function finishVehicle(model){
  model.traverse(o=>{
    if(!o.isMesh)return
    for(const mat of Array.isArray(o.material)?o.material:[o.material]){
      if(!mat||treated.has(mat))continue
      const name=mat.name||''
      const glass=/glass|glaz|windshield/i.test(name)
      const sesGlass=name.startsWith('Sesfikile ')&&glass
      const trim=/chrome|metal|wheel-rim|reflector|polished/i.test(name)
      const paint=/paint|enamel|bodywork|bodycolour|coachwork/i.test(name)
      if(!(glass||paint||trim)||!mat.isMeshPhongMaterial&&!mat.isMeshStandardMaterial)continue
      treated.add(mat)
      mat.userData.surface=glass?2:paint?1:3
      const prev=mat.onBeforeCompile.bind(mat),prevKey=mat.customProgramCacheKey.bind(mat)
      const layer=sesGlass?'ses-pane':glass?'glass':trim?'trim':'paint'
      mat.onBeforeCompile=(s,r)=>{
        prev(s,r)
        if(!radiance.value)return
        const coat=coatTable()
        if(coat)s.uniforms.coatLUT={value:coat}
        s.uniforms.carNight=night;s.uniforms.autoHDR=radiance;s.uniforms.showroom=studio;s.uniforms.forecourt=facade
        s.vertexShader='varying vec3 carWorld;\n'+s.vertexShader.replace('#include <project_vertex>',`
          #include <project_vertex>
          carWorld=(modelMatrix*vec4(transformed,1.)).xyz;
        `)
        s.fragmentShader=(coat?'uniform sampler2D coatLUT;':'')+'varying vec3 carWorld;uniform float carNight;uniform sampler2D autoHDR;uniform float showroom;uniform sampler2D forecourt;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 carEye=normalize(vViewPosition);
          vec3 carN=inverseTransformDirection(normal,viewMatrix);
          float heightOnRoad=clamp(carWorld.y,0.,2.4);
          vec3 carRay=inverseTransformDirection(reflect(-carEye,normal),viewMatrix);
          // Stamped panels have a slight crown. This alters only reflection
          // direction and keeps body contours and decals in place.
          carRay.y+=(heightOnRoad-${glass?'1.34':'.84'})*${glass?'.09':'.146'}*(1.-abs(carN.y));
          carRay=normalize(carRay);
          vec2 paintUV=equirectUv(carRay);
          paintUV.x+=mix(.132,.024,showroom);
          vec3 incident=texture2D(autoHDR,paintUV,${glass?'-.16':trim?'.12':'.46'}).rgb;
          incident*=incident;incident=16.*incident*incident;incident/=1.+showroom*incident*.23;
          float viewEdge=1.-clamp(dot(normal,carEye),0.,1.);
          float fres=pow(viewEdge,4.0);
          float tone=dot(diffuseColor.rgb,vec3(.23,.64,.13));
          float darkPane=(1.-smoothstep(.029,.132,tone))*smoothstep(.88,1.21,heightOnRoad);
          float ks=${glass?'.079+.19*fres':trim?'.178+.21*fres':'.034+.154*fres+darkPane*.039'};
          ${coat?`
          vec2 split=texture2D(coatLUT,vec2(1.-viewEdge,${glass?'0.5':trim?'0.833333':'0.166667'})).rg;
          float energy=dot(split,vec2(${glass?'.058':trim?'.39':'.045'},1.));
          ks=mix(ks,min(energy,${glass?'.52':trim?'.69':'.36'}),.64);
          `:''}
          float footAO=smoothstep(.025,.82,heightOnRoad);
          float skyFactor=smoothstep(-.155,.37,carRay.y);
          vec3 openLight=mix(vec3(.78,.81,.855),vec3(1.),footAO);
          vec3 thermal=mix(vec3(1.09,1.,.94),vec3(.93,.99,1.085),skyFactor);
          float dusk=carNight;
          incident*=1.-.93*dusk;
          outgoingLight*=1.-.34*dusk;
          outgoingLight*=openLight*(1.-ks*.72);
          outgoingLight+=thermal*incident*ks*(.50+.42*footAO)*mix(1.,.67,showroom);
          // The street in the showroom is close enough for parallax
          // across the bonnet and windows. Reflected facades move as
          // the viewing ray changes. The drive uses its live probe.
          if(showroom>.9995){
            vec2 st=vec2(fract(.48+.38*carRay.x+.34*carRay.z+.13*(carWorld.x+carWorld.z)),clamp(.51+.40*(heightOnRoad-1.26)+.16*carRay.y,.46,.99));
            ${sesGlass?`
            float screen=smoothstep(.38,.78,abs(carN.z));
            // Sweep the buildings up the glass on a different tangent
            // from the flat side panels. Keep the lower glass transparent.
            st.x=fract(.24+.21*(carRay.x+.5*carRay.z)+.18*carWorld.z+.22*carWorld.x-.136*(heightOnRoad-1.32));
            st.y=clamp(.769+.285*(heightOnRoad-1.53)+.028*carRay.y,.55,.986);
            `:''}
            vec3 streetImage=texture2D(forecourt,st).rgb;
            ${sesGlass?`
            float paneL=dot(streetImage,vec3(.22,.68,.1));
            streetImage=mix(streetImage,vec3(paneL),.80)*vec3(.74,.88,1.02);
            float clarity=.12+.12*screen+.24*smoothstep(1.45,1.84,heightOnRoad)+.16*fres;
            outgoingLight*=vec3(.30,.37,.43);
            `:`
            float clarity=${glass?'.42+.18*fres':trim?'.11':'.056+.093*(1.-smoothstep(.04,.44,tone))'};
            `}
            outgoingLight=mix(outgoingLight,streetImage*vec3(.79,.91,.99),clarity);
          }
          #include <opaque_fragment>
        `)
      }
      mat.customProgramCacheKey=()=>prevKey()+'-coat5-'+layer+Number(!!radiance.value)
      mat.needsUpdate=true
    }
  })
  return model
}
// Half width and length, half track, front & rear axle, tyre width.
export const bodies={
  taxi:[.94,2.69,.826,-1.505,1.605,.195],
  siyaya:[.86,2.36,.7,-1.334,1.161,.195],
  polo:[.841,1.986,.73,-1.17,1.3,.185],
  citi:[.805,1.908,.69,-1.17,1.23,.18],
  hilux:[.95,2.663,.77,-1.6725,1.4125,.265],
  quest:[.888,2.31,.76,-1.38,1.32,.205],
  bakkie:[.948,2.62,.78,-1.59,1.47,.25],suv:[.91,2.2,.762,-1.34,1.29,.23],
  sedan:[.89,2.25,.735,-1.32,1.34,.21],hatch:[.86,2,.72,-1.23,1.25,.19]
}
const footprints=new Map()
export function tyreContact(type){
  let entry=footprints.get(type)
  if(!entry){
    const [hw,hl,track,front,rear,tyre]=bodies[type]||bodies.sedan
    const w=2*hw+1.45,l=2*hl+1.5
    const c=document.createElement('canvas');c.width=192;c.height=384
    const ctx=c.getContext('2d'),buf=ctx.createImageData(c.width,c.height)
    for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
      const a=Math.abs(((x+.5)/c.width-.5)*w),b=((y+.5)/c.height-.5)*l
      const outside=Math.hypot(Math.max(0,a-hw+.25),Math.max(0,Math.abs(b)-hl+.36))
      const dx=Math.max(0,Math.abs(track-a)-tyre*.39),dz=Math.min(Math.abs(front-b),Math.abs(rear-b))
      const curve=Math.exp(-(dx*dx*26+dz*dz*8)),contact=Math.exp(-(dx*dx*460+dz*dz*70))
      const ambient=.56*Math.exp(-5.35*outside*outside)+.32*Math.exp(-14*outside*outside)
      const i=(x+y*c.width)*4
      buf.data[i]=2;buf.data[i+1]=4;buf.data[i+2]=7
      buf.data[i+3]=Math.round(255*(1-(1-ambient)*(1-.71*curve)*(1-.99*contact)))
    }
    ctx.putImageData(buf,0,0)
    const texture=new T.CanvasTexture(c);texture.anisotropy=8;texture.colorSpace=T.SRGBColorSpace
    const mat=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false})
    const geo=new T.PlaneGeometry(w,l);geo.rotateX(-Math.PI/2)
    entry={geo,mat};footprints.set(type,entry)
  }
  const m=new T.Mesh(entry.geo,entry.mat);m.position.y=.027;m.renderOrder=-4
  return m
}
