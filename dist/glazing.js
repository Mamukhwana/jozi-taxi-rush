// The window grid is part of the façade atlas. Keep brick, spandrels,
// mullions and blinds separate from the glass response. All panels share
// the existing city probe, with no additional captures or transparent draws.
import {Color,DataTexture,LinearFilter,LinearMipmapLinearFilter,RedFormat,RepeatWrapping} from './three.module.js'
import {night} from './time.js'
import {reflections} from './fleet.js'

const common=`
uniform samplerCube jhbStreet;
uniform sampler2D jhbBackground;
uniform float jhbLive,jhbNight;
varying vec3 jhbPoint;

vec3 cityInGlass(vec3 eye,vec3 front,float facing,vec2 skew) {
  vec3 r=reflect(-eye,front);
  // A small change of angle between panes breaks the perfect mirror.
  r=normalize(r+vec3(front.z*skew.x,skew.y,-front.x*skew.x));
  vec3 environment=texture2D(jhbBackground,equirectUv(r),.93).rgb;
  environment*=mix(vec3(1.),vec3(.022,.038,.082),jhbNight);
  if(jhbLive>0.){
    // Intersect the reflected ray with a proxy for the opposite street
    // wall. Compensate for the probe height at the centre of the taxi.
    vec3 offset=jhbPoint-cameraPosition;
    offset.y=jhbPoint.y-1.8;
    vec3 towards=offset+r*(28./max(.13,facing));
    float proximity=smoothstep(0.,.19,facing)*(1.-smoothstep(60.,150.,length(offset)));
    vec3 street=textureCube(jhbStreet,normalize(mix(r,normalize(towards),.78*proximity))).rgb;
    environment=mix(environment,street,.77+.13*jhbNight);
  }
  #if NUM_DIR_LIGHTS > 0
    vec3 sun=inverseTransformDirection(directionalLights[0].direction,viewMatrix);
    float gold=max(dot(sun,r),0.);
    environment+=(1.-jhbNight)*vec3(1.,.57,.22)*(.27*pow(gold,19.)+2.75*pow(gold,580.));
  #endif
  return environment;
}
`
const office=`
varying vec4 jhbBay;

float officeNoise(vec2 p) {
  vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
  a+=dot(a,a.yzx+19.19);
  return fract((a.x+a.y)*a.z);
}

vec3 officeGlass(vec3 light,vec3 diffuseSample,vec2 uv,vec3 n) {
  vec2 grid=uv*16.,pane=fract(grid);
  vec2 footprint=min(vec2(.31),fwidth(grid)*.7+.006);
  vec2 radius=jhbBay.xy;
  vec2 d=abs(pane-vec2(.5,jhbBay.z));
  vec2 inside=1.-smoothstep(radius-footprint,radius+footprint,d);
  float detail=1.-smoothstep(.09,.25,max(footprint.x,footprint.y));
  float frame=smoothstep(.008,.022+footprint.x,d.x);
  // Pale curtains and metallic frames stay visible behind the reflection.
  float luma=dot(diffuseSample,vec3(.21,.72,.07));
  float mask=inside.x*inside.y*mix(.62,1.,detail)*mix(.21,1.,frame)*(1.-.83*smoothstep(.15,.39,luma));
  if(mask<.018)return light;

  vec3 eye=normalize(cameraPosition-jhbPoint);
  float facing=clamp(dot(eye,n),0.,1.);
  float edge=pow(1.-facing,4.);
  float bay=officeNoise(floor(grid)+jhbBay.w*113.);
  float randomBay=mix(.47,bay,detail);
  vec2 skew=vec2(randomBay-.5,fract(randomBay*7.13)-.5)*.022*detail;
  vec3 reflected=cityInGlass(eye,n,facing,skew);
  // Ray-box intersection in a bay's local frame. Lit ceilings, dark
  // side returns and back walls slide behind the outer frame as you pass.
  vec3 right=vec3(n.z,0.,-n.x);
  vec3 dir=vec3(-dot(eye,right),-eye.y,max(facing,.005));
  vec2 reach=(.5-sign(dir.xy)*(pane-.5))/max(abs(dir.xy),vec2(.0001));
  float depth=min(1.24/dir.z,min(reach.x,reach.y));
  vec3 hit=vec3(pane,0.)+dir*depth;
  float ceiling=smoothstep(.992,1.,hit.y);
  float back=smoothstep(1.22,1.24,hit.z);
  float occupied=smoothstep(.76,.79,randomBay);
  vec3 temperature=mix(vec3(1.,.54,.205),vec3(.79,.925,1.),step(.941,randomBay));
  float strip=(1.-smoothstep(.14,.18,abs(hit.x-.5)))*
    (1.-smoothstep(.065,.115,abs(fract(hit.z*1.85)-.5)));
  vec3 interior=light*mix(.83,.54,step(.42,radius.x));
  interior*=.77+.19*randomBay+.19*back+.085*ceiling;
  interior+=(1.-jhbNight)*temperature*occupied*(.043+.066*back+.105*ceiling+.68*ceiling*detail*strip);
  if(jhbNight>.001){
    // Floors tend to share office lighting. Give each suite a separate
    // occupancy, with warm apartments and cooler fluorescent work areas.
    float floorLight=officeNoise(vec2(floor(grid.y)*1.49,jhbBay.w*179.));
    float lit=smoothstep(.588,.626,.617*bay+.383*floorLight);
    float cool=smoothstep(.5,.77,floorLight+.21*fract(bay*29.));
    vec3 lamp=mix(vec3(1.,.478,.155),vec3(.69,.873,1.),cool);
    float furniture=smoothstep(.32,.39,hit.y+fract(bay*8.52)*.13);
    float walls=(.092+.22*furniture+.143*back+.33*ceiling);
    float blinds=smoothstep(.21,.5,fract(bay*37.))*(1.-smoothstep(.023,.105,footprint.y));
    float slats=.5+.5*cos(pane.y*104.);
    float surface=.47+min(1.,luma*5.7)+.19*fract(19.*bay);
    float suite=walls*surface*(1.-blinds*(.23+.29*slats))+ceiling*strip*2.8;
    // Preserve the average energy of distant floors without one-pixel
    // lights switching on and off as the camera advances.
    interior+=jhbNight*mix(vec3(.102,.072,.045),lamp*lit*suite,detail);
  }
  float fresnel=.135+.089*step(.42,radius.x)+.39*edge;
  return mix(light,mix(interior,reflected*vec3(.86,.973,1.),fresnel),mask);
}
`
const retail=`
vec3 shopGlass(vec3 light,vec3 albedo,vec2 uv,vec3 n) {
  vec2 cell=uv*vec2(4.,8.);
  vec2 p=fract(cell);
  float whiteInk=smoothstep(.34,.91,max(max(albedo.r,albedo.g),albedo.b));
  float ink=mix(whiteInk*.21+.057,.7+1.08*whiteInk,jhbNight);
  if(uv.y<.25)return light+albedo*ink*.66;
  if(p.y>.673)return light+albedo*ink;
  float index=floor(cell.x)+(7.-floor(cell.y))*4.;
  // The two painted shutters have no glazed area.
  if(index==15.||index==21.)return light+albedo*vec3(.21,.142,.081)*p.y*jhbNight;
  vec3 eye=normalize(cameraPosition-jhbPoint);
  float facing=clamp(dot(eye,n),0.,1.);
  float edge=pow(1.-facing,4.);
  float side=abs(p.x-.5);
  float glazed=smoothstep(.07,.15,side)*(1.-smoothstep(.424,.476,side));
  glazed*=smoothstep(.04,.08,p.y)*(1.-smoothstep(.6,.657,p.y));
  vec3 interior=albedo*vec3(.21,.175,.143)*(.42+whiteInk);
  if(jhbNight>.001){
    // Pool the light beneath the canopy. The central doorway stays darker.
    vec2 local=(p-vec2(.5,.601))*vec2(1.25,1.93);
    float spill=max(0.,1.-dot(local,local));
    float fluorescent=step(.51,fract(index*.327));
    vec3 lamp=mix(vec3(1.,.68,.39),vec3(.764,.919,1.),fluorescent);
    float ceiling=1.-smoothstep(.006,.014,abs(p.y-.608));
    float fixture=(1.-smoothstep(.12,.136,abs(side-.272)))*ceiling;
    interior+=jhbNight*lamp*(albedo*(.404+spill*.774+whiteInk*.61)+fixture*.88*spill);
  }
  if(glazed<.01)return light+interior;
  vec3 reflection=cityInGlass(eye,n,facing,vec2((step(.5,p.x)-.5)*.012,.007));
  return mix(light+interior,reflection,(.076+.28*edge)*glazed);
}
`
function glaze(material,panorama,officeType){
  const cube={value:null},live={value:0}
  material.onBeforeRender=renderer=>{
    // Never sample the same target we are currently rendering into. Set
    // this on every pass, including the six separate cube faces.
    const target=renderer.getRenderTarget()
    const probe=reflections()[1]
    cube.value=target?.isWebGLCubeRenderTarget||target?.texture===probe?null:probe
    live.value=cube.value?1:0
  }
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{jhbNight:night,jhbBackground:{value:panorama},jhbStreet:cube,jhbLive:live})
    s.vertexShader='varying vec3 jhbPoint;\n'+(officeType?'attribute vec4 paneData;varying vec4 jhbBay;\n':'')+
      s.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        jhbPoint=(modelMatrix*vec4(transformed,1.)).xyz;
        ${officeType?'jhbBay=paneData;':''}
      `)
    s.fragmentShader=s.fragmentShader.replace('void main() {',common+(officeType?office:retail)+'\nvoid main() {')
      .replace('#include <opaque_fragment>',`
        outgoingLight=${officeType?'officeGlass':'shopGlass'}(outgoingLight,diffuseColor.rgb,vMapUv,inverseTransformDirection(normal,viewMatrix));
        #include <opaque_fragment>
      `)
  }
  material.customProgramCacheKey=()=>officeType?'jhb-bays-1':'jhb-retail-1'
}
// The reserved shade is restricted to the thin under-canopy luminaires.
// It also works as an unlit appearance in the software rasterizer.
export const stripLight=0xfff4d1
function exposedConcrete(material){
  // A single small mipmapped noise strip is shared by concrete, plaster,
  // and painted metal. Sample at two scales in metres, including gutters
  // and sills which are only a few centimetres deep.
  const data=new Uint8Array(128*128)
  let state=38147
  for(let i=0;i<data.length;i++){
    state=(Math.imul(state,1664525)+1013904223)>>>0
    data[i]=state>>>24
  }
  const pore=new DataTexture(data,128,128,RedFormat)
  pore.generateMipmaps=true
  pore.wrapS=pore.wrapT=RepeatWrapping
  pore.magFilter=LinearFilter
  pore.minFilter=LinearMipmapLinearFilter
  pore.needsUpdate=true
  material.onBeforeCompile=shader=>{
    shader.uniforms.jhbNight=night
    shader.uniforms.concretePores={value:pore}
    shader.uniforms.tubeTint={value:new Color(stripLight)}
    shader.vertexShader='varying vec3 frontage;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      frontage=(modelMatrix*vec4(transformed,1.)).xyz;
    `)
    shader.fragmentShader='uniform float jhbNight;varying vec3 frontage; uniform sampler2D concretePores;uniform vec3 tubeTint;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        vec3 axis=abs(inverseTransformDirection(normal,viewMatrix));
        vec2 st=axis.y>.8?frontage.xz:vec2(axis.x>.7?frontage.z:frontage.x,frontage.y);
        float pore=texture2D(concretePores,st*.417).r;
        float drip=texture2D(concretePores,st*vec2(.088,.0036)).r;
        float dust=(1.-smoothstep(.08,.8+drip,frontage.y))*(.28+.32*drip);
        outgoingLight*=1.+.29*(pore-.5)-.16*drip*drip-dust;
        if(jhbNight>.001){
          float spill=1.-smoothstep(.13,2.67,abs(frontage.y-2.91));
          outgoingLight+=jhbNight*diffuseColor.rgb*vec3(.18,.127,.081)*spill;
        }
        if(distance(diffuseColor.rgb,tubeTint)<.0045)
          outgoingLight+=(2.42+1.68*jhbNight)*tubeTint;
        #include <opaque_fragment>
      `)
  }
  material.customProgramCacheKey=()=> 'jhb-concrete-1'
}
export function shopLighting(wall,print,solid,panorama){
  wall.userData.cityWall=true
  print.userData.cityShop=true
  if(!panorama){
    // The CPU path uses the shared print bitmap and a diffuse emissive
    // term in place of the GPU lighting on shopfronts.
    print.emissive.setRGB(.106,.087,.058)
    return
  }
  exposedConcrete(solid)
  glaze(wall,panorama,true)
  glaze(print,panorama,false)
}
