// The camera looks back up through the road plane. This retains reflections
// of side streets and cars that are outside the driving camera's field of view.
import * as T from './three.module.js'
import {wetGLSL} from './asphalt.js'

export class RoadMirror{
  constructor(type){
    this.target=new T.WebGLRenderTarget(2,2,{type})
    this.target.texture.name='Wet road reflection'
    this.mirror=new T.PerspectiveCamera()
    this.mirror.matrixAutoUpdate=false
    this.flip=new T.Matrix4().makeScale(1,-1,1)
    this.normal=new T.Vector3(0,1,0)
    this.clip=new T.Plane()
    this.v=new T.Vector4();this.q=new T.Vector4()
  }
  resize(w,h,high){
    const factor=Math.min(high?.60:.39,(high?1344:788)/Math.max(w,h))
    this.target.setSize(Math.max(2,Math.ceil(w*factor)),Math.max(2,Math.ceil(h*factor)))
  }
  draw(r,scene,cam){
    const m=this.mirror
    m.matrix.multiplyMatrices(this.flip,cam.matrixWorld).multiply(this.flip)
    m.matrix.decompose(m.position,m.quaternion,m.scale)
    m.updateMatrixWorld(true)
    m.near=cam.near;m.far=cam.far
    m.projectionMatrix.copy(cam.projectionMatrix)
    // Make y=0.08 the near plane in reflected view space. This excludes
    // the road itself, road markings, projected light pools and route arrows.
    const plane=this.clip.set(this.normal,-.08).applyMatrix4(m.matrixWorldInverse)
    const v=this.v.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
    const e=m.projectionMatrix.elements
    this.q.set((Math.sign(v.x)+e[8])/e[0],(Math.sign(v.y)+e[9])/e[5],-1,(1+e[10])/e[14])
    v.multiplyScalar(2/v.dot(this.q))
    e[2]=v.x;e[6]=v.y;e[10]=v.z+1;e[14]=v.w
    m.projectionMatrixInverse.copy(m.projectionMatrix).invert()
    const updates=scene.matrixWorldAutoUpdate,shadows=r.shadowMap.autoUpdate
    scene.matrixWorldAutoUpdate=false;r.shadowMap.autoUpdate=false
    try{
      r.setRenderTarget(this.target)
      r.render(scene,m)
    }finally{
      scene.matrixWorldAutoUpdate=updates;r.shadowMap.autoUpdate=shadows
    }
  }
}

export const roadReflection=wetGLSL+`
uniform sampler2D puddles;
uniform mat4 viewToWorld;
uniform vec3 eye;
uniform vec2 invFocal;
uniform float reflecting;
vec3 worldRay(vec2 uv){
  return mat3(viewToWorld)*vec3((uv*2.-1.)*invFocal,-1.);
}
vec3 wetRoad(vec3 original,vec3 hit,vec3 ray,float z){
  // A depth-derived mask keeps the road treatment off the vehicles,
  // pedestrians, pavement and route overlays.
  if(reflecting<.5||hit.y>.058||hit.y<-.055||z>95.||ray.y>=-.013)return original;
  float water=wetness(hit.xz);
  if(water<.018)return original;
  float shallow=1.-smoothstep(.27,.90,water);
  float edge=1.-smoothstep(.026,.056,abs(hit.y));
  float grazing=pow(1.-clamp(-normalize(ray).y,0.,1.),4.);
  vec2 ripple=vec2(tarNoise(hit.xz*vec2(19.,7.)),tarNoise(hit.zx*vec2(23.,14.)))-.5;
  ripple+=.42*(vec2(tarNoise(hit.xz*2.6),tarNoise(hit.zx*3.7))-.5);
  vec2 uv=vec2(coord.x,1.-coord.y)+ripple*vec2(.008,.023)*(.24+shallow)*min(1.,13./z);
  vec2 spread=vec2(.00073,.0014)+vec2(.0019,.0076)*shallow;
  vec3 reflected=texture2D(puddles,uv).rgb*.32;
  reflected+=.17*(texture2D(puddles,uv+spread).rgb+texture2D(puddles,uv-spread).rgb);
  spread.x=-spread.x;
  reflected+=.17*(texture2D(puddles,uv+spread).rgb+texture2D(puddles,uv-spread).rgb);
  if(any(isnan(reflected))||any(isinf(reflected)))return original;
  float alpha=(.142+.48*grazing)*water*edge*(1.-smoothstep(47.,95.,z));
  return mix(original,reflected*vec3(.93,.98,1.),alpha);
}`
