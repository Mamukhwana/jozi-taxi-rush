import {compact} from './device.js'
import {night,darkness} from './time.js'
import {lightingGLSL} from './lamps.js'
// Linear-light rendering with a local, moving environment probe. The raw
// cube excludes the fleet so no draw samples its own render target.
import {RoadMirror,roadReflection} from './after-rain.js'
import {curbWater} from './weather-effects.js'
import * as T from './three.module.js'
// A representative Highveld day, in the game's straightened grid.
// East is +X, north is -Z. The noon arc tilts towards the equator.
export const sunPosition=new T.Vector3(-162,90,28)
const solar=new T.Vector3(1,0,0)
const skyTone=new T.Vector4(),stormSky={value:0}
const tint={
  daylight:0xfff4de,sunset:0xff994c,dawn:0xffae68,moon:0xa2c0fb,
  zenith:0xc2ddff,rose:0xe4c2d7,dusk:0x839ede,ground:0xbcaea0,
  amber:0xe59f7b,shadow:0x826767,haze:0xc0d9ee,pink:0xffc1a3,
  saffron:0xffae6d,night:0x253653
}
for(const key in tint)tint[key]=new T.Color(tint[key])
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
export function sunDirection(minutes,out=new T.Vector3()){
  const h=(minutes-345)*Math.PI/720
  const high=Math.sin(h)
  return out.set(Math.cos(h),.897*high,-.442*high).normalize()
}
export function updateDaylight(world,game){
  const t=game.minutes,k=night.value=darkness(t)
  const {sun,fill,scene,renderer,optics}=world
  const weatherState=game.weather?.update(game.time)
  const cloud=stormSky.value=weatherState?.cloud??0
  const mist=weatherState?.fog??0,glow=weatherState?.light??0
  game.drawWeather?.(weatherState,!world.photo&&!world.cpu)
  curbWater(scene,weatherState?.floodDepth)
  sunDirection(t,solar)
  const rise=1-smooth(650,780,t)
  const gold=1-smooth(.085,.54-.125*rise,solar.y)
  const twilight=gold*smooth(-.26,-.033,solar.y)
  skyTone.set(rise,twilight,game.time||0,smooth(-.045,.047,solar.y))
  // Maintain a stable overhead moonlight source while the solar disc is
  // below the horizon. The sky and flare always use true solar elevation.
  sunPosition.copy(solar)
  sunPosition.y=Math.max(.081,solar.y,.08-.85*solar.y)
  sunPosition.normalize().multiplyScalar(182)
  const dip=smooth(-.13,.11,solar.y)
  const duskTint=rise>.5?tint.dawn:tint.sunset
  sun.color.copy(tint.daylight).lerp(duskTint,gold).lerp(tint.moon,1-dip)
  sun.intensity=.36+(4.91-.53*gold)*dip*(1-k*.74)
  fill.color.copy(tint.zenith).lerp(tint.rose,twilight*.28).lerp(tint.dusk,k)
  fill.groundColor.copy(tint.ground).lerp(tint.amber,twilight*.66).lerp(tint.shadow,k)
  fill.intensity=1.72+.10*gold-.99*k
  scene.fog.color.copy(tint.haze).lerp(rise>.5?tint.pink:tint.saffron,twilight).lerp(tint.night,k)
  scene.fog.density=world.cpu?.0057:.00252+.00087*k+.00049*twilight
  if(cloud||mist||glow){
    sun.intensity*=1-cloud*.66
    fill.intensity*=1-cloud*.24
    fill.intensity+=glow*.45
    scene.fog.density*=1+mist*.85
  }
  if(world.cpu){
    // Avoid continuous re-bakes of the CPU fog lookup table.
    const col=scene.fog.color
    col.setRGB(Math.round(col.r*64)/64,Math.round(col.g*64)/64,Math.round(col.b*64)/64)
    renderer.setSunlight?.(solar,sunPosition,skyTone)
  }
  if(optics){
    const dt=Math.abs(t-(world.probeTime??-1e4))
    const dk=Math.abs(k-(world.probeNight??-1))
    if(dt>7||dk>.075){
      optics.pending=6
      if(dt>45||dk>.5)optics.x=Infinity
      world.probeNight=k;world.probeTime=t
    }
  }
  world.darkness=k
}

export function sky(scene,photo){
  const sphere=new T.Mesh(new T.SphereGeometry(1370,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{night,photo:{value:photo},sunDir:{value:solar},weather:{value:skyTone},stormSky},
    vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v;
    uniform sampler2D photo;uniform vec3 sunDir;uniform float night;
    uniform vec4 weather;uniform float stormSky;
    float starHash(vec2 c){
      vec3 r=fract(c.xyx*vec3(.1031,.1030,.0973));
      r+=dot(r,r.yzx+33.33);
      return fract((r.x+r.y)*r.z);
    }
    float stars(vec2 p,float time){
      vec2 grid=p*vec2(514.,135.);
      vec2 id=floor(grid);
      float strength=starHash(id);
      vec2 point=vec2(starHash(id+61.),starHash(id-23.))*.66+.17;
      float size=clamp(length(fwidth(grid))*.48,.04,.17);
      float spot=1.-smoothstep(.0,size,length(fract(grid)-point));
      return spot*smoothstep(.95,1.,strength)*(.71+.20*sin(time*(.93+strength)+id.x+id.y));
    }
    void main(){
      vec3 q=normalize(v);
      float y=clamp(q.y,0.,1.),mu=clamp(dot(q,sunDir),-1.,1.);
      float am=weather.x,warm=weather.y;
      float alt=asin(y)*.63661977,az=atan(q.z,q.x)*.159154943;
      float vSky=alt*(1.0+.99*(1.-alt));
      // Keep the photographed bank of clouds fixed above the streets.
      vec2 uvSky=vec2(az+.122,clamp(vSky,.002,.998));
      vec3 encoded=${photo?'texture2D(photo,uvSky).rgb':'vec3(.33,.39,.46)'};
      vec3 radiance=16.*encoded*encoded*encoded*encoded;
      float facing=smoothstep(-.38,1.,mu);
      float clouds=smoothstep(.32,1.45,radiance.g);
      float air=pow(1.-y,3.8);
      vec3 base=radiance*vec3(.87,1.12,1.42);
      vec3 haze=mix(vec3(1.19,1.38,1.61),vec3(1.94,1.67,1.29),facing);
      vec3 clear=mix(haze,base,smoothstep(0.,.36,y));
      // Warm, dusty western horizon and a cooler rose-coloured eastern dawn.
      vec3 rim=mix(vec3(2.81,.59,.116),vec3(2.34,.79,.39),am);
      vec3 rose=mix(vec3(1.43,.295,.148),vec3(1.16,.318,.465),am);
      vec3 top=mix(vec3(.115,.175,.44),vec3(.095,.21,.54),am);
      vec3 tint=mix(top,rose,pow(1.-y,2.4)*(.53+.36*facing));
      tint=mix(tint,rim,air*(.12+.88*facing));
      float shade=clamp(.36+1.04*radiance.g,.48,1.27);
      vec3 gilded=tint*shade+clouds*mix(vec3(.38,.18,.17),vec3(1.,.43,.14),facing)*(.44+.56*air);
      vec3 daylight=mix(clear,gilded,warm);
      float m=max(mu,0.);
      vec3 source=mix(vec3(1.,.85,.65),vec3(1.,.46,.126),warm);
      daylight+=source*(.28*pow(m,12.)+1.11*pow(m,142.));
      vec3 deep=mix(vec3(.055,.051,.089),vec3(.002,.005,.018),smoothstep(0.,.54,y));
      deep+=min(radiance,vec3(2.))*vec3(.009,.014,.026);
      float starlight=night>.15?stars(vec2(az,alt),weather.z)*smoothstep(.09,.35,y)*(1.-clouds*.86):0.;
      deep+=vec3(.64,.77,1.)*starlight*.8;
      vec3 colour=mix(daylight,deep,night);
      colour+=night*warm*(tint*.30+.13*air*rose);
      float disc=smoothstep(.999935,.999982,mu);
      colour+=weather.w*(source*(1.53*pow(m,1430.))+vec3(15.,10.,4.)*disc);
      colour=mix(colour,vec3(.35,.44,.53)*(1.-night*.87),stormSky*.72);
      gl_FragColor=vec4(colour,1.);
    }`
  }))
  sphere.renderOrder=-100;sphere.userData.skipCPU=true;sphere.layers.enable(1)
  scene.add(sphere);return sphere
}
const vert='varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}'
const bright=`varying vec2 coord;uniform sampler2D base;uniform vec2 pixel;
vec3 highlights(vec2 d){
  vec3 s=texture2D(base,coord+d*pixel).rgb;
  if(any(isnan(s))||any(isinf(s)))return vec3(0.);
  return min(s,vec3(3.5))*smoothstep(.65,1.65,max(s.r,max(s.g,s.b)));
}
void main(){
  gl_FragColor=vec4(.25*(highlights(vec2(-1.,1.))+highlights(vec2(1.))+highlights(vec2(-1.))+highlights(vec2(1.,-1.))),1.);
}`
const composite=`varying vec2 coord;
uniform sampler2D base,zMap,glow;
uniform vec2 pixel,planes;
uniform float motion,sunlight,detail,focus;
uniform vec3 sunScreen;
uniform vec3 sunVector;
uniform vec4 timeOfDay;
${roadReflection}
${lightingGLSL}

float metres(vec2 pt){
  float d=texture2D(zMap,pt).x;
  return planes.x*planes.y/(planes.y-d*(planes.y-planes.x));
}
float occlusion(vec2 dir,float depth){
  float difference=depth-metres(coord+dir);
  return smoothstep(.022,.17,difference)*(1.-smoothstep(.24,1.6,difference));
}
float localLuma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
// Half-float buffers can contain non-finite glints on subpixel chrome.
vec3 imageAt(vec2 p){
  vec3 c=texture2D(base,p).rgb;
  if(any(isnan(c))||any(isinf(c))){
    c=texture2D(base,p+pixel*vec2(4.,0.)).rgb;
    if(any(isnan(c))||any(isinf(c)))return vec3(.025,.034,.047);
  }
  return clamp(c,vec3(0.),vec3(24.));
}
vec3 antiAlias(vec3 centre){
  vec3 n=imageAt(coord+vec2(0.,pixel.y)),s=imageAt(coord-vec2(0.,pixel.y));
  vec3 e=imageAt(coord+vec2(pixel.x,0.)),w=imageAt(coord-vec2(pixel.x,0.));
  float a=localLuma(n),b=localLuma(s),c=localLuma(e),d=localLuma(w),m=localLuma(centre);
  float hi=max(max(a,b),max(c,d)),lo=min(min(a,b),min(c,d));
  float range=max(hi,m)-min(lo,m);
  if(range<max(.019,hi*.08))return centre;
  vec2 normal=vec2(c-d,a-b);
  vec2 dir=vec2(-normal.y,normal.x)/max(length(normal),.0001);
  vec3 along=.5*(imageAt(coord-dir*pixel*.94)+imageAt(coord+dir*pixel*.94));
  vec3 neighbours=.25*(n+s+e+w);
  float subpixel=smoothstep(.09,.8,abs(m-localLuma(neighbours))/range);
  vec3 crisp=centre+.17*(centre-neighbours);
  return max(vec3(.0),mix(crisp,mix(along,neighbours,.29),.22+.41*subpixel));
}
vec3 film(vec3 light){
  light=max(vec3(0.),light-.004)*1.12;
  // Soft shoulder preserves the texture in white paint and store signs.
  vec3 low=light*(1.09-.07*light);
  vec3 t=max(light-.48,vec3(0.));
  vec3 high=.507+t/(1.+1.98*t);
  return mix(low,high,step(.48,light));
}
void main(){
  vec2 p=coord-.5;
  vec3 col=antiAlias(imageAt(coord));
  float z=metres(coord);
  vec3 ray=worldRay(coord);
  vec3 xyz=eye+ray*z;
  col=streetLight(wetRoad(col,xyz,ray,z),xyz,z);
  if(z<63.&&detail>.5){
    vec2 r=pixel*clamp(.103/(z*pixel.y),1.3,10.);
    vec2 d=vec2(r.x,-r.y)*.46;
    float nearAO=occlusion(d,z)+occlusion(-d,z)+occlusion(r*.46,z)+occlusion(-r*.46,z);
    float farAO=occlusion(vec2(r.x,0.),z)+occlusion(vec2(-r.x,0.),z)+occlusion(vec2(0.,r.y),z)+occlusion(vec2(0.,-r.y),z);
    col*=1.-.068*(nearAO+.9*farAO)*(1.-smoothstep(26.,63.,z));
  }
  // Thin-lens approximation. Restrict it to stills, exclude foreground
  // edges from background samples and retain the full length of the taxi.
  if(focus>0.&&abs(z-focus)>3.){
    float coc=smoothstep(.32,.97,abs(z-focus)/max(z,focus));
    float radius=min(7.,.005/pixel.y)*coc;
    if(radius>.35){
      vec3 sum=col;
      float weights=1.;
      vec2 spoke=vec2(.866,.50);
      for(int i=0;i<16;i++){
        float r=sqrt((float(i)+.5)/16.);
        vec2 sampleAt=coord+spoke*pixel*radius*r;
        vec3 photo=imageAt(sampleAt);
        float accept=smoothstep(2.9,4.5,abs(metres(sampleAt)-focus));
        float wt=accept*(1.+.40*min(1.,localLuma(photo)));
        sum+=photo*wt;weights+=wt;
        spoke=mat2(-.73737,-.67549,.67549,-.73737)*spoke;
      }
      col=sum/weights;
    }
  }
  float rim=smoothstep(.075,.37,dot(p,p));
  if(motion>.001&&rim>.01){
    vec2 move=motion*rim*p*.018;
    col=mix(col,.5*(imageAt(coord-move)+imageAt(coord-.48*move)),.42);
  }
  if(detail>.5){
    vec2 offset=pixel*7.;
    vec3 haze=texture2D(glow,coord).rgb*2.;
    haze+=texture2D(glow,coord+offset).rgb+texture2D(glow,coord-offset).rgb;
    offset.x=-offset.x;
    haze+=texture2D(glow,coord+offset).rgb+texture2D(glow,coord-offset).rgb;
    col+=haze*(.014+.022*night);
    // Anamorphic glints from distant shop lights and office windows.
    if(night>.4&&z>23.&&z<510.){
      vec2 star=vec2(pixel.x*5.,0.);
      vec3 flare=texture2D(glow,coord+star).rgb+texture2D(glow,coord-star).rgb;
      flare+=.38*(texture2D(glow,coord+star*2.8).rgb+texture2D(glow,coord-star*2.8).rgb);
      col+=night*.031*flare;
    }
    // Occlude the light shaft samples with the depth buffer. Headlights
    // have their own bloom and cannot create shafts through a building.
    vec2 shaft=sunScreen.xy-coord;
    if(sunScreen.z>0.&&sunlight>.02&&dot(shaft,shaft)<1.34){
      vec2 stride=shaft*.065;
      float phase=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      float lit=0.;
      for(int i=0;i<14;i++){
        vec2 at=coord+stride*(float(i)+phase);
        if(any(lessThan(at,vec2(0.)))||any(greaterThan(at,vec2(1.))))break;
        float depth=texture2D(zMap,at).x;
        lit+=smoothstep(.99968,.99991,depth)*(.45+.048*float(i));
      }
      col+=mix(vec3(.018,.016,.012),vec3(.023,.010,.004),timeOfDay.y)*sunlight*lit*(1.-smoothstep(.07,1.34,dot(shaft,shaft)));
    }
  }
  float toward=pow(max(0.,dot(normalize(ray),sunVector)),5.)*(1.-night);
  float air=(1.-exp(-min(z,260.)*.00125))*(1.-smoothstep(380.,1170.,z));
  col=mix(col,mix(mix(vec3(.40,.49,.63),vec3(.049,.064,.13),night),mix(vec3(.98,1.03,1.13),vec3(1.46,.73,.34),timeOfDay.y),toward),air);
  col+=vec3(.112,.052,.013)*toward*smoothstep(.00,1.,air*5.);
  col*=1.-.16*rim;
  col=max(vec3(.0),col-.003+night*vec3(.008,.0083,.0095));
  col*=mix(vec3(.90,.983,1.064),vec3(1.056,1.006,.961),smoothstep(.045,.61,localLuma(col)));
  // A shallow toe and a long, neutral roll-off to retain white panels.
  col=film(max(vec3(.0),col-vec3(.004,.0034,.0024)));
  col*=.935+.08*smoothstep(.012,.35,localLuma(col));
  col*=mix(vec3(.945,.976,1.01),vec3(1.016,1.,.974),smoothstep(.04,.58,localLuma(col)));
  col=mix(vec3(localLuma(col)),col,1.07);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
  float dither=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
  gl_FragColor.rgb+=dither/255.;
}`
function screenPass(fragmentShader,uniforms){
  let screen=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader:vert,fragmentShader,depthWrite:false,depthTest:false,uniforms}))
  screen.frustumCulled=false
  return screen
}
export class Optics{
  constructor(renderer,camera){
    this.renderer=renderer
    const floating=renderer.extensions.has('EXT_color_buffer_float')
    const type=floating?T.HalfFloatType:T.UnsignedByteType
    this.hdr=new T.WebGLRenderTarget(4,4,{type,depthTexture:new T.DepthTexture(4,4,T.UnsignedIntType)})
    this.road=new RoadMirror(type)
    this.bloom=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false})
    this.view=new T.OrthographicCamera(-1,1,1,-1,0,1)
    this.env=new T.WebGLCubeRenderTarget(compact?160:320,{type,minFilter:T.LinearFilter,generateMipmaps:false})
    this.probe=new T.CubeCamera(.45,1570,this.env)
    this.probe.layers.set(1)
    this.probe.coordinateSystem=T.WebGLCoordinateSystem;this.probe.updateCoordinateSystem()
    this.probeStep=0;this.shadowStep=0
    this.face=0;this.x=Infinity;this.z=Infinity;this.pending=0
    this.dir=solar
    this.look=new T.Vector3()
    this.sunRay=new T.Vector3()
    const u=this.u={night,timeOfDay:{value:skyTone},lamps:{value:Array.from({length:12},()=>new T.Vector4())},driver:{value:new T.Vector4()},sunVector:{value:this.dir},sunScreen:{value:new T.Vector3()},puddles:{value:this.road.target.texture},reflecting:{value:0},
      viewToWorld:{value:camera.matrixWorld},eye:{value:camera.position},invFocal:{value:new T.Vector2()},
      base:{value:this.hdr.texture},zMap:{value:this.hdr.depthTexture},glow:{value:this.bloom.texture},
      planes:{value:new T.Vector2(camera.near,camera.far)},pixel:{value:new T.Vector2()},focus:{value:0},motion:{value:0},sunlight:{value:0},detail:{value:1}}
    this.prefilter=screenPass(bright,{base:u.base,pixel:u.pixel})
    this.display=screenPass(composite,u)
  }
  resize(w,h,high=false){
    // Allocate MSAA only on explicit High quality and when taking a still.
    const cap=this.renderer.capabilities.maxSamples
    const samples=high&&w*h<3700000?Math.min(4,cap):0
    if(this.hdr.samples!==samples){
      this.hdr.dispose()
      this.hdr.samples=samples
    }
    this.road.resize(w,h,high)
    this.hdr.setSize(w,h);this.bloom.setSize(Math.max(1,w>>2),Math.max(1,h>>2))
    this.u.pixel.value.set(1/w,1/h)
  }
  capture(scene,p,fast){
    // Spread probe updates over multiple frames on constrained devices.
    let moved=Math.hypot(this.x-p.x,this.z-p.z)
    const all=moved>30
    if(moved>(fast?5:.68))this.pending=6
    if(!this.pending||fast&&!all&&++this.probeStep%2===1)return
    this.x=p.x;this.z=p.z
    let r=this.renderer
    this.probe.position.set(p.x,1.8,p.z)
    this.probe.updateMatrixWorld(true)
    scene.matrixWorldAutoUpdate=false;r.shadowMap.autoUpdate=false
    do{
      let face=this.face
      r.setRenderTarget(this.env,face)
      r.render(scene,this.probe.children[face])
      this.face=(this.face+1)%6
      this.pending--
    }while(all&&this.pending)
    scene.matrixWorldAutoUpdate=true;r.shadowMap.autoUpdate=true
  }
  draw(scene,camera,p,fast,focus=0){
    this.u.focus.value=focus
    const r=this.renderer
    r.setRenderTarget(this.hdr)
    // Reuse one shadow pass on alternate driving frames, except for
    // camera cuts, full detail, and freshly resized shadow maps.
    const sun=scene.children.find(o=>o.isDirectionalLight)
    const refresh=!fast||!sun?.shadow.map||Math.abs(p.x-this.x)+Math.abs(p.z-this.z)>25||++this.shadowStep%2===0
    r.shadowMap.autoUpdate=refresh
    r.render(scene,camera)
    r.shadowMap.autoUpdate=true
    this.u.invFocal.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
    this.sunRay.copy(this.dir).transformDirection(camera.matrixWorldInverse)
    this.u.sunScreen.value.set(.5-.5*this.sunRay.x/(this.sunRay.z||.0001)/this.u.invFocal.value.x,.5-.5*this.sunRay.y/(this.sunRay.z||.0001)/this.u.invFocal.value.y,-this.sunRay.z)
    this.u.reflecting.value=fast?0:1
    if(!fast)this.road.draw(r,scene,camera)
    this.capture(scene,p,fast)
    if(!fast){
      r.setRenderTarget(this.bloom)
      r.render(this.prefilter,this.view)
    }
    this.u.detail.value=fast?0:1
    this.u.motion.value=focus?0:T.MathUtils.clamp((Math.abs(p.v)-10)/15,0,1)
    this.u.sunlight.value=Math.pow(Math.max(0,camera.getWorldDirection(this.look).dot(this.dir)),4)*(1-night.value)*skyTone.w
    r.setRenderTarget(null)
    r.render(this.display,this.view)
  }
}
