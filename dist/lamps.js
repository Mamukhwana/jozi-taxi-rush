// A single camera-facing batch for headlights, running lamps, brake lights
// and the street lanterns. The same batch is visible in the wet road.
import * as T from './three.module.js'
import {blocks,northBlocks,HALF} from './roads.js'
import {night} from './time.js'
import {lampPositions} from './lamp-positions.js'

const locations=[]
for(const b of blocks.concat(northBlocks)){
  const w=b.w-2*HALF
  for(const s of [-1,1])for(let t=17;t<w;t+=47){
    locations.push({x:b.x+(t-w*.5)*s,z:b.z+s*(b.d/2-HALF+2.86),y:8.72,k:locations.length%4===0?-.9:1})
  }
}
// Canopy fittings over the two rank approaches.
for(const b of blocks)if(b.rank){
  for(let x=b.x-b.w/2+22;x<b.x+b.w/2-14;x+=17)
    for(const s of [-1,1])locations.push({x,y:4.03,z:b.z+s*(b.d/2-13.8),k:-1.2,canopy:true})
}
const vertexShader=`
attribute vec3 tint;
attribute vec3 lamp;
varying vec3 energy;
varying float shape;
varying vec2 coordinate;
void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  float extent=lamp.x+clamp(-p.z*.009,0.,1.1);
  p.xy+=uv*extent;
  gl_Position=projectionMatrix*p;
  energy=tint*lamp.y*(1.-smoothstep(102.,180.,-p.z));
  shape=lamp.z;coordinate=uv;
}`
const fragmentShader=`
varying vec3 energy;
varying float shape;
varying vec2 coordinate;
void main(){
  vec2 d=coordinate;
  float r=length(d);
  if(r>1.)discard;
  float glass=exp(-dot(d*vec2(1.,shape),d*vec2(1.,shape))*142.);
  float mist=.103*exp(-r*5.1)*(1.-r);
  float streak=.074*exp(-abs(d.y)*84.-abs(d.x)*3.);
  gl_FragColor=vec4(energy*(glass+mist+streak),1.);
}`
export function streetLamps(scene,uniforms){
  const capacity=450,g=new T.BufferGeometry(),idx=[]
  function attr(name,k){
    const a=new T.BufferAttribute(new Float32Array(capacity*4*k),k)
    g.setAttribute(name,a);a.setUsage(T.DynamicDrawUsage);return a
  }
  const pos=attr('position',3),tint=attr('tint',3),lamp=attr('lamp',3),uv=attr('uv',2)
  for(let n=0;n<capacity*4;n+=4){
    uv.setXY(n,-1,-1);uv.setXY(n+1,1,-1);uv.setXY(n+2,1,1);uv.setXY(n+3,-1,1)
    idx.push(n,n+1,n+2,n,n+2,n+3)
  }
  g.setIndex(idx)
  const mat=new T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const mesh=new T.Mesh(g,mat)
  mesh.renderOrder=15;mesh.frustumCulled=false;scene.add(mesh)
  let count=0
  const led=[.83,.931,1],warm=[1,.74,.414],tail=[1,.032,.004],amber=[1,.33,.018]
  function light(x,y,z,r,c,e,height){
    if(count>=capacity||e<.01)return
    for(let i=count*4;i<count*4+4;i++){
      pos.setXYZ(i,x,y,z)
      tint.setXYZ(i,c[0],c[1],c[2]);lamp.setXYZ(i,r,e,height)
    }
    count++
  }
  function car(c,model,brake,signal=false){
    const m=c.mesh?.userData?.patrolLenses||lampPositions[model]||lampPositions.sedan
    const sin=Math.sin(c.yaw),cos=Math.cos(c.yaw)
    for(const side of [-1,1]){
      const x=c.x+side*m[0]*cos-m[2]*sin,z=c.z+side*m[0]*sin+m[2]*cos
      light(x,m[1]+.01-(c.dropMetres||0),z,.81,model==='siyaya'||model==='citi'?warm:led,.72+night.value*4,1.6)
      light(c.x+side*m[3]*cos-m[5]*sin,m[4]+.01-(c.dropMetres||0),c.z+side*m[3]*sin+m[5]*cos,.61,tail,(brake?2.8:.23)+night.value*.99,1.05)
      if(signal)light(c.x+side*m[3]*cos-m[5]*sin,m[4]-.128-(c.dropMetres||0),c.z+side*m[3]*sin+m[5]*cos,.63,amber,2.85,1.24)
    }
  }
  const lamps=uniforms.lamps.value
  const local=[]
  return function update(game,active,camera,showTaxi){
    const p=game.walker||game.p
    count=0;local.length=0
    const dir=camera.matrixWorld.elements
    for(const a of locations){
      let x=a.x-camera.position.x,z=a.z-camera.position.z,d2=x*x+z*z
      if(d2>175*175)continue
      const facing=-x*dir[8]-z*dir[10]
      if(facing< -14)continue
      if(d2<94*94){a.distance=d2+Math.max(0,-facing)*28;local.push(a)}
      if(!a.canopy)light(a.x,a.y,a.z,1.75,a.k>0?warm:led,.14+night.value*6.6,1.63)
    }
    local.sort((a,b)=>a.distance-b.distance)
    for(let i=0;i<lamps.length;i++){
      const a=local[i];if(!a)lamps[i].set(0,0,0,0)
      else lamps[i].set(a.x,a.y,a.z,a.k)
    }
    uniforms.driver.value.set(game.p.x,game.p.z,Math.sin(game.p.yaw),-Math.cos(game.p.yaw))
    if(showTaxi){const p=game.p;car(p,p.kind||(p.siyaya?'siyaya':'taxi'),p.braking||p.v===0,game.hold>0&&Math.sin(game.time*12)>0)}
    for(const c of active)if(c.mesh.visible)car(c,c.model,c.braking)
    if(game.patrol?.active)car(game.patrol,'quest',game.patrol.braking)
    for(let a of [pos,tint,lamp]){
      a.clearUpdateRanges();a.addUpdateRange(0,count*12);a.needsUpdate=true
    }
    g.setDrawRange(0,count*6)
  }
}

export const lightingGLSL=`
uniform float night;
uniform vec4 lamps[12];
uniform vec4 driver;
vec3 streetLight(vec3 col,vec3 point,float z){
  if(night<=.003||z>112.||point.y>13.)return col;
  vec3 lit=vec3(0.);
  for(int i=0;i<12;i++){
    vec4 street=lamps[i];
    vec3 offset=street.xyz-point;
    float r2=dot(offset.xz,offset.xz);
    float radius=offset.y>0.?186.:38.;
    float att=clamp(1.-r2/radius,0.,1.);
    att*=att*smoothstep(-1.4,3.1,offset.y)*abs(street.w);
    lit+=mix(vec3(.58,.79,1.),vec3(1.,.55,.20),step(0.,street.w))*att;
  }
  vec2 d=point.xz-driver.xy;
  vec2 f=driver.zw;
  float along=dot(d,f)-1.96,across=abs(dot(d,vec2(f.y,-f.x)));
  float aim=(across-.68)/max(1.,along);
  float reach=smoothstep(.06,1.85,along)*(1.-smoothstep(5.,32.,along));
  float beam=exp(-aim*aim*8.)*reach*(1.-smoothstep(.35,1.26+.047*along,point.y));
  float shine=exp(-aim*aim*43.)*reach*(1.-smoothstep(.18,1.+.02*along,point.y));
  lit+=vec3(1.,.918,.756)*(1.31*beam+.74*shine);
  return col+night*lit*(vec3(.016)+2.7*min(col,vec3(.155)))*(1.-smoothstep(72.,112.,z));
}`
