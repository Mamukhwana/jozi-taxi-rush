// A triangle renderer for browsers without WebGL 2. Uses the same camera,
// meshes, textures, depth and visibility as the accelerated driving view.
import { Matrix4, Vector3, Frustum, Sphere, Color, DoubleSide, BackSide, RepeatWrapping } from './three.module.js';
import {lampPositions} from './lamp-positions.js';
import {taxiNames} from './variants.js';
import {lensPoint} from './damage.js';
import {night} from './time.js';
import {blocks,HALF} from './roads.js';

const white = new Color(0xffffff);
const gamma = new Float32Array(4096);
for (let i=0; i<gamma.length; ++i) {
  const x = i/2048;
  gamma[i] = x<0.0031308 ? x*12.92 : 1.055*Math.pow(x,1/2.4)-.055;
}
function encode(x) {
  return gamma[Math.min(4095,Math.max(0,x*2048|0))];
}
function rgba(r,g,b) {
  return 0xff000000 | (Math.min(255,b|0)<<16) | (Math.min(255,g|0)<<8) | Math.min(255,r|0);
}

// CanvasTexture pixels are read once. Coarser levels reduce shimmer when a
// distant wall or bit of tarmac is seen nearly edge-on.
const texCache = new WeakMap();
function pixels(tex) {
  if (!tex || !tex.image || !tex.image.width) return null;
  const cached = texCache.get(tex);
  if (cached && cached.version===tex.version) return cached;
  const src=tex.image, levels=[];
  let w=src.width,h=src.height,raw;
  try {
    if(tex.isDataTexture && src.data?.length===w*h*4) raw=src.data;
    else {
      let ctx=src.getContext?.('2d');
      if(!ctx) {
        const temp=document.createElement('canvas');
        temp.width=w;temp.height=h;
        ctx=temp.getContext('2d');
        ctx.drawImage(src,0,0,w,h);
      }
      raw=ctx.getImageData(0,0,w,h).data;
    }
  } catch { return null; }
  let data=new Uint32Array(raw.buffer,raw.byteOffset,w*h);
  levels.push({w,h,data});
  // Downsample by 2 using packed red/blue and green/alpha pairs. Building
  // the pyramid in place avoids multiple GPU readbacks for large atlases.
  const mask=0x00ff00ff;
  while(Math.min(w,h)>4 && levels.length<8) {
    const scaled=new Uint32Array((w>>1)*(h>>1));
    for(let y=0,i=0;y<h-1;y+=2) {
      for(let x=0,k=y*w;x<w-1;x+=2,k+=2) {
        const a=data[k],b=data[k+1],c=data[k+w],d=data[k+w+1];
        const rb=((a&mask)+(b&mask)+(c&mask)+(d&mask)+0x20002)>>>2;
        const ga=((a>>>8&mask)+(b>>>8&mask)+(c>>>8&mask)+(d>>>8&mask)+0x20002)>>>2;
        scaled[i++]=(rb&mask)|((ga&mask)<<8);
      }
    }
    w>>=1; h>>=1; data=scaled;
    levels.push({w,h,data});
  }
  const rec={levels,version:tex.version};
  texCache.set(tex,rec);
  return rec;
}

// Preserve the input buffers and share supporting data across repeating props.
const geoCache = new WeakMap();
function prepare(g) {
  const pos=g.attributes.position;
  const old=geoCache.get(g);
  if (old && old.version===pos.version && old.count===pos.count) return old;
  const n=g.attributes.normal, c=g.attributes.color;
  let ix=g.index?.array;
  if(!ix) {
    ix = new Uint32Array(pos.count);
    for (let i=0;i<ix.length;i++) ix[i]=i;
  }
  const count=ix.length-ix.length%3, normal=new Float32Array(count);
  const color=c ? new Float32Array(count) : null;
  const p=pos.array;
  // Face constants avoid expensive normal transforms per pixel.
  for(let i=0;i<count;i+=3){
    const a=ix[i], b=ix[i+1], d=ix[i+2];
    if(c) {
      color[i]=(c.getX(a)+c.getX(b)+c.getX(d))/3;
      color[i+1]=(c.getY(a)+c.getY(b)+c.getY(d))/3;
      color[i+2]=(c.getZ(a)+c.getZ(b)+c.getZ(d))/3;
    }
    let x,y,z;
    if(n){
      x=n.getX(a)+n.getX(b)+n.getX(d);
      y=n.getY(a)+n.getY(b)+n.getY(d);
      z=n.getZ(a)+n.getZ(b)+n.getZ(d);
    } else {
      const u=p[b*3]-p[a*3],v=p[b*3+1]-p[a*3+1],w=p[b*3+2]-p[a*3+2];
      const l=p[d*3]-p[a*3],m=p[d*3+1]-p[a*3+1],o=p[d*3+2]-p[a*3+2];
      x=v*o-w*m; y=w*l-u*o; z=u*m-v*l;
    }
    const inv=1/Math.sqrt(x*x+y*y+z*z||1);
    normal[i]=x*inv;normal[i+1]=y*inv;normal[i+2]=z*inv;
  }
  const info={ix,p,normal,color,count:pos.count,version:pos.version,uv:g.attributes.uv?.array};
  geoCache.set(g,info);
  return info;
}
// A compact reflection panorama. With the vehicle turning in the world, the
// reflected high-rises scroll across the glass even on the CPU renderer.
function panorama() {
  const w=2048,h=384,data=new Uint32Array(w*h);
  let seed=84;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let x=0;x<w;) {
    const width=23+Math.floor(random()*69),top=34+Math.floor(random()*216);
    const step=4+Math.floor(random()*11),warm=random()*23, tint=random()*37;
    for(let i=x;i<Math.min(w,x+width);i++)for(let j=0;j<h;j++) {
      let r,g,b;
      if(j<top) {
        const k=j/256;
        r=80+k*68; g=112+k*42; b=143+k*27;
      } else {
        const panel=(i-x)%step>1 && (j-top)%14>2;
        const dim=panel?.57:1;
        r=(32+tint+warm)*dim;g=(50+tint+warm*.4)*dim;b=(71+tint)*dim;
      }
      const ramp=Math.max(.17,Math.min(1,(331-j)*.012));
      data[j*w+i]=rgba(r*ramp+7,g*ramp+10,b*ramp+16);
    }
    x+=width;
  }
  return {levels:[{w,h,data}]};
}
// Static buildings are projected once into a local light-space heightfield.
// The texture follows the driver in large steps. Each texel covers 25 cm,
// and records the uppermost surface along a ray towards the sun.
const MAP=2048, RES=4;
class Sunlight {
  constructor(){
    this.buffer=new Uint16Array(MAP*MAP);
    this.cx=this.cz=Infinity;
    this.slopeX=-162/90;this.slopeZ=28/90;
    this.direction=new Vector3(-.864,.48,.149);
    this.baked=new WeakSet();
  }
  orient(light) {
    // Reproject the cached shadow field only when the arc moves by about
    // two degrees. Limit very long grazing projections on slow devices.
    const k=1/Math.max(light.y,38);
    const x=light.x*k,z=light.z*k;
    this.direction.copy(light).normalize();
    if(Math.abs(x-this.slopeX)+Math.abs(z-this.slopeZ)<.07)return;
    this.slopeX=x;this.slopeZ=z;
    this.cx=Infinity;
  }
  position(x,z) {
    if(Math.abs(x-this.cx)<100 && Math.abs(z-this.cz)<100) return;
    this.cx=Math.round(x);this.cz=Math.round(z);
    this.x0=this.cx-MAP/(2*RES);this.z0=this.cz-MAP/(2*RES);
    this.buffer.fill(0);
    this.baked=new WeakSet();
    this.active=false;
  }
  add(mesh,renderer) {
    if(this.baked.has(mesh)) return;
    const e=mesh.matrixWorld.elements;
    if(Math.abs(e[12]-this.cx)>290||Math.abs(e[14]-this.cz)>290)return;
    this.baked.add(mesh);
    this.active=true;
    const {p,count,ix}=prepare(mesh.geometry);
    if(count+2>renderer.capacity)renderer.reserve(count);
    const {sx,sy,iz}=renderer;
    const SUN_X=this.slopeX,SUN_Z=this.slopeZ;
    for(let i=0,k=0;i<count;i++,k+=3) {
      const a=p[k],b=p[k+1],c=p[k+2];
      const x=e[0]*a+e[4]*b+e[8]*c+e[12];
      const y=e[1]*a+e[5]*b+e[9]*c+e[13];
      const z=e[2]*a+e[6]*b+e[10]*c+e[14];
      sx[i]=(x-y*SUN_X-this.x0)*RES;
      sy[i]=(z-y*SUN_Z-this.z0)*RES;
      iz[i]=y*128;
    }
    for(let n=0;n<ix.length;n+=3) {
      let a=ix[n],b=ix[n+1],c=ix[n+2];
      if(sy[a]>sy[b]){const t=a;a=b;b=t}
      if(sy[b]>sy[c]){const t=b;b=c;c=t}
      if(sy[a]>sy[b]){const t=a;a=b;b=t}
      const xa=sx[a],xb=sx[b],xc=sx[c],ya=sy[a],yb=sy[b],yc=sy[c];
      const top=Math.max(0,Math.ceil(ya-.5)),bot=Math.min(MAP,Math.ceil(yc-.5));
      if(top>=bot)continue;
      const bx=xb-xa,cx=xc-xa,by=yb-ya,cy=yc-ya;
      const det=bx*cy-cx*by;
      if(Math.abs(det)<.015)continue;
      const long=cx/cy,first=by>0?bx/by:0,last=yc>yb?(xc-xb)/(yc-yb):0;
      const za=iz[a],zb=iz[b],zc=iz[c];
      const zx=((zb-za)*cy-(zc-za)*by)/det;
      const zy=((zc-za)*bx-(zb-za)*cx)/det;
      for(let y=top;y<bot;y++){
        const dy=y+.5-ya;
        const e1=xa+dy*long,e2=y+.5<yb?xa+dy*first:xb+(y+.5-yb)*last;
        const left=Math.max(0,Math.ceil(Math.min(e1,e2)-.5));
        const right=Math.min(MAP,Math.ceil(Math.max(e1,e2)-.5));
        let z=za+(left+.5-xa)*zx+dy*zy;
        for(let j=y*MAP+left,end=y*MAP+right;j<end;j++,z+=zx) {
          if(z>this.buffer[j])this.buffer[j]=z;
        }
      }
    }
  }
}
// A seam-free strip of layered value noise approximates the GPU sky shader.
// Sample only pixels where the depth buffer still shows open sky.
function skyClouds() {
  const field=new Float32Array(1024*256);
  let state=482;
  for(let size=64,weight=.52;size>=2;size>>=1,weight*=.57) {
    const w=1024/size,h=256/size,grid=new Float32Array(w*(h+1));
    for(let i=0;i<grid.length;i++) grid[i]=((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
    for(let y=0,i=0;y<256;y++) {
      const row=(y/size|0)*w,v=(y%size)/size,sy=v*v*(3-2*v);
      for(let x=0;x<1024;x++,i++) {
        const k=x/size|0,l=row+k,r=row+((k+1)%w),u=(x%size)/size,sx=u*u*(3-2*u);
        const a=grid[l]+sx*(grid[r]-grid[l]),b=grid[l+w]+sx*(grid[r+w]-grid[l+w]);
        field[i]+=weight*(a+sy*(b-a));
      }
    }
  }
  const cloud=new Uint8Array(field.length);
  for(let i=0;i<cloud.length;i++) {
    const k=Math.min(1,Math.max(0,(field[i]-.54)*3.16));
    cloud[i]=Math.round(143*k*k*(3-2*k));
  }
  return cloud;
}
// Same four world-space noise bands as the WebGL road shader. Quantise
// just the moisture field, caching a moving 64 m square around the player.
// Each cell stores a tile tag so crossing a tile never resets all the water.
function tarHash(x,y){
  let j=Math.imul(x,0x9e3779b1)^Math.imul(y,0x85ebca77);
  j=Math.imul(j^(j>>>16),0x7feb352d);
  j=Math.imul(j^(j>>>15),0x846ca68b);
  return ((j^(j>>>16))>>>8)/16777216;
}
function tarNoise(x,y){
  const a=Math.floor(x),b=Math.floor(y),s=x-a,t=y-b;
  const u=s*s*(3-2*s),v=t*t*(3-2*t);
  const lo=tarHash(a,b),hi=tarHash(a,b+1);
  return (lo+(tarHash(a+1,b)-lo)*u)*(1-v)+(hi+(tarHash(a+1,b+1)-hi)*u)*v;
}
function waterAt(x,z){
  const a=.47*tarNoise(.136*x-.080*z+38,.092*x+.192*z-84)
    +.287*tarNoise(.374*x+.156*z,-.166*x+.437*z)
    +.163*tarNoise(1.17*x-.29*z,.55*x+1.21*z)
    +.08*tarNoise(3.46*x+3.46*z,-3.84*x+3.84*z);
  const f=Math.max(0,Math.min(1,(a-.358)*4)),p=Math.max(0,Math.min(1,(a-.568)/.038));
  return Math.round(255*(.34*f*f*(3-2*f)+.66*p*p*(3-2*p)));
}
// Decode the packed Kloofendal panorama once, using the same warping,
// sunlight and tone curve as the WebGL sky rather than per-frame HDR math.
function cloudLight(tex){
  const src=pixels(tex)?.levels[0];
  if(!src)return null;
  const {w,h,data}=src,out=new Uint32Array(w*h);
  const rads=new Float32Array(256);
  for(let j=0;j<256;j++)rads[j]=16*(j/255)**4;
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  function film(x){
    const l=Math.max(0,(x-.004)*1.12),t=l-.48;
    return 255*encode(t>0?.507+t/(1+1.98*t):l*(1.09-.07*l));
  }
  for(let j=0,i=0;j<h;j++){
    const alt=(1.99-Math.sqrt(.0001+3.96*(j+.5)/h))/1.98*Math.PI*.5;
    const y=Math.sin(alt),clear=ease(y/.22),air=(1-y)**5;
    for(let x=0;x<w;x++,i++){
      const c=data[i],r=rads[c&255],g=rads[c>>8&255],b=rads[c>>16&255];
      const h0=1.19*(1-clear),p=ease((g-.5)/1.3);
      out[i]=rgba(film(1.10*h0+clear*(r*(1+.19*p)+.28*air)),
        film(1.24*h0+clear*(g*(1.15+.12*p)+.13*air)),
        film(1.48*h0+clear*(b*1.34+.09*air)));
    }
  }
  return {w,h,data:out};
}
// Night lighting uses a small, horizontal light map centred on the camera.
// Three independent layers represent warm streetlamps, headlamps and the
// red glow behind the fleet. Rebuild only while playing after sundown.
function bilinear(map,j,x,y){
  const a=map[j],b=map[j+256];
  return (a+(map[j+1]-a)*x)*(1-y)+(b+(map[j+257]-b)*x)*y;
}
class RoadLights{
  constructor(){
    this.amber=new Float32Array(256*256);
    this.white=new Float32Array(256*256);
    this.red=new Float32Array(256*256);
    this.lamps=[];
    let fixture=0;
    for(const block of blocks){
      const w=block.w-2*HALF,d=block.d-2*HALF;
      for(const side of [-1,1]){
        for(let u=17;u<w;u+=47){
          this.lamps.push([block.x+(u-w*.5)*side,block.z+(d*.5+2.86)*side,14,fixture++%4===0?-.61:.99]);
        }
        if(block.rank)for(let x=block.x-block.w*.5+22;x<block.x+block.w*.5-14;x+=17){
          this.lamps.push([x,block.z+(block.d*.5-13.8)*side,12,-.91]);
        }
      }
    }
  }
  // Rounded pools with a taper along the headlamp's optical axis.
  pool(map,x,z,nx,nz,length,width,k,beam=false){
    const u=(x-this.x)*2,v=(z-this.z)*2;
    const dx=(Math.abs(nx)*length+Math.abs(nz)*width)*2;
    const dz=(Math.abs(nz)*length+Math.abs(nx)*width)*2;
    const right=Math.min(255,u+dx),end=Math.min(255,v+dz);
    for(let j=Math.max(0,v-dz|0);j<=end;j++)for(let i=Math.max(0,u-dx|0);i<=right;i++){
      const a=((i-u)*nx+(j-v)*nz)*.5/length;
      const b=((i-u)*nz-(j-v)*nx)*.5/(beam?width*(1+.53*a):width);
      const r=1-a*a-b*b;
      if(r>0)map[j*256+i]+=k*r*r*(beam?1-.66*a:1);
    }
  }
  update(scene,cam){
    this.x=Math.floor(cam[12])-64;this.z=Math.floor(cam[14])-64;
    this.amber.fill(0);this.white.fill(0);this.red.fill(0);
    for(const [x,z,size,k] of this.lamps){
      if(Math.abs(x-cam[12])>64+size||Math.abs(z-cam[14])>64+size)continue;
      this.pool(k<0?this.white:this.amber,x,z,1,0,size,size,Math.abs(k));
    }
    for(const car of scene.children){
      const hero=car.userData.projectShade;
      if(!hero&&(!car.visible||!car.userData.brake))continue;
      const {x,z}=car.position,axis=car.matrixWorld.elements;
      const nx=-axis[8],nz=-axis[10],length=hero?13:6.5,r=length+2;
      this.pool(this.white,x+nx*r,z+nz*r,nx,nz,length,hero?5.3:2.85,hero?1.78:.94,true);
      if(car.visible)for(const s of [-.68,.68])
        this.pool(this.red,x-nx*3.25+nz*s,z-nz*3.25-nx*s,nx,nz,1.93,.69,.49);
    }
  }
}
const vehicleAliases={'Jozi Quantum':'taxi','Jozi Siyaya':'siyaya','Citi Golf':'citi','Taxi marshal':'quest'};
for(const [kind,name] of Object.entries(taxiNames))vehicleAliases[name]=kind;
const lensCentre=new Vector3();
const compare=(a,b)=>a.d-b.d;
export class SoftwareRenderer {
  constructor({canvas,transparent=false}) {
    this.transparent=transparent;
    this.domElement=canvas;
    this.ctx=canvas.getContext('2d',{alpha:transparent});
    this.frustum=new Frustum();
    this.sphere=new Sphere();
    this.mvp=new Matrix4();
    this.instance=new Matrix4();
    this.view=new Matrix4();
    this.capacity=0;
    this.visible=[];
    this.alpha=[];
    this.items=[];
    this.counter=0;
    this.skyline=panorama();
    this.clouds=skyClouds();
    this.sun=new Sunlight();
    this.fogTable=new Float32Array(4096);
    for(let i=0;i<4096;i++)this.fogTable[i]=.93*(1-Math.exp(-i*i/1048576));
    this.info={render:{calls:0,triangles:0}};
    this.setSize(canvas.width||1,canvas.height||1,false);
  }
  setRadiance(tex,studio=false,facade=null){
    this.facade=facade?pixels(facade)?.levels[0]:null
    this.irradiance=pixels(tex)?.levels[0]
    this.studio=studio
  }
  setSunlight(solar,light,weather) {
    this.solar=solar;this.weather=weather;
    this.sun.orient(light)
  }
  setEnvironment(daylight,streets,clouds) {
    this.cloudMap=cloudLight(clouds);
    this.pools??=new Uint32Array(1024*1024)
    this.skyPhoto=pixels(daylight)?.levels[0]
    this.skyline=pixels(streets)||this.skyline
  }
  setSize(width,height,css=true) {
    const el=this.domElement;
    this.w=el.width=Math.max(1,width|0);
    this.h=el.height=Math.max(1,height|0);
    if(css){el.style.width=width+'px';el.style.height=height+'px'}
    this.image=this.ctx.createImageData(this.w,this.h);
    this.pixels=new Uint32Array(this.image.data.buffer);
    this.zbuf=new Float32Array(this.w*this.h);
    this.skyX=new Uint16Array(this.w);
    this.glare=new Float32Array(this.w);
  }
  reserve(size) {
    this.capacity=size+8;
    for (const key of ['px','py','pz','sx','sy','iz','u','v','coatX','coatY']) this[key]=new Float32Array(this.capacity);
    this.flags=new Uint8Array(this.capacity);
  }
  queue(mesh,mat,matrix,group,instance) {
    if(!mat?.visible || mat.opacity<=0) return;
    const g=mesh.geometry;
    if(!g.boundingSphere) g.computeBoundingSphere();
    const sphere=this.sphere.copy(g.boundingSphere).applyMatrix4(matrix);
    if(mesh.frustumCulled && !this.frustum.intersectsSphere(sphere)) return;
    const v=this.view.elements, c=sphere.center;
    const d=-(v[2]*c.x+v[6]*c.y+v[10]*c.z+v[14]);
    if(sphere.radius*this.fy<.36*d) return;
    const i=this.counter++;
    let item=this.items[i];
    if(!item) item=this.items[i]={world:new Matrix4(),tint:new Color()};
    item.geom=g;item.mat=mat;item.world.copy(matrix);
    item.group=group;item.d=d;
    if(instance!==-1 && mesh.instanceColor) mesh.getColorAt(instance,item.tint);
    else item.tint.copy(white);
    (mat.transparent ? this.alpha : this.visible).push(item);
  }
  gather(obj) {
    if(!obj.visible || obj.userData?.skipCPU) return;
    if(obj.isMesh && obj.geometry?.attributes.position){
      if(this.dark<1&&(obj.userData.shadowCaster||obj.parent?.name?.startsWith('CBD • ')))this.sun.add(obj,this);
      const m=obj.material;
      if(obj.isInstancedMesh){
        for(let i=0;i<obj.count;i++){
          obj.getMatrixAt(i,this.instance);
          this.instance.premultiply(obj.matrixWorld);
          if(Array.isArray(m)) {
            for(const g of obj.geometry.groups) this.queue(obj,m[g.materialIndex],this.instance,g,i);
          } else this.queue(obj,m,this.instance,null,i);
        }
      }else if(Array.isArray(m)){
        for(const g of obj.geometry.groups) this.queue(obj,m[g.materialIndex],obj.matrixWorld,g,-1);
      }else this.queue(obj,m,obj.matrixWorld,null,-1);
    }
    for(let i=0;i<obj.children.length;i++)this.gather(obj.children[i]);
  }
  render(scene,camera) {
    if(scene.matrixWorldAutoUpdate)scene.updateMatrixWorld();
    if(!camera.parent) camera.updateMatrixWorld();
    const fog=scene.fog, col=fog?.color || (scene.background?.isColor?scene.background:white);
    this.fogR=255*encode(col.r);this.fogG=255*encode(col.g);this.fogB=255*encode(col.b);
    if(this.pools&&!this.studio){
      this.fogR=.75*this.fogR+62;
      this.fogG=.75*this.fogG+52;
      this.fogB=.75*this.fogB+44;
    }
    this.rho=fog?.density || (fog?.far?1.6/fog.far:0);
    this.view.copy(camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.mvp.multiplyMatrices(camera.projectionMatrix,this.view));
    const p=camera.projectionMatrix.elements;
    this.ox=this.w*.5*(1-p[8]);this.oy=this.h*.5*(1+p[9]);
    this.fx=this.w*.5*p[0];this.fy=this.h*.5*p[5];
    this.near=Math.max(.02,camera.near);
    this.far=camera.far;
    this.zbuf.fill(0);
    const cam=camera.matrixWorld.elements;this.eye=cam;
    this.dark=this.pools&&!this.studio?night.value:0;
    if(this.dark>0){
      this.lamps??=new RoadLights();
      this.lamps.update(scene,cam);
      const t=Math.round(this.dark*24)/24;
      const twilight=4*t*(1-t);
      this.fogR+=(29-this.fogR)*t+56*twilight;
      this.fogG+=(44-this.fogG)*t+18*twilight;
      this.fogB+=(70-this.fogB)*t;
    }
    if(this.pools&&!this.studio){
      this.fogR=Math.round(this.fogR);
      this.fogG=Math.round(this.fogG);
      this.fogB=Math.round(this.fogB);
    }
    this.sun.position(cam[12],cam[14]);
    const horizon=this.oy-this.fy*cam[9]/Math.max(.1,cam[5]);
    const heading=Math.atan2(-cam[8],-cam[10]);
    if(!this.cloudMap)for(let x=0;x<this.w;x++){
      const a=(heading+Math.atan((x-this.ox)/this.fx))
      const u=.348+a/(Math.PI*2)
      const mu=Math.max(0,this.solar?Math.sin(a)*this.solar.x-Math.cos(a)*this.solar.z:Math.cos(a+1.742));
      this.glare[x]=mu*mu*mu*mu
      this.skyX[x]=this.skyPhoto?Math.floor((u-Math.floor(u))*this.skyPhoto.w):Math.floor(a*1024/Math.PI)&1023;
    }
    this.horizon=horizon;
    if(!this.transparent&&!this.skyPhoto)for(let y=0;y<this.h;y++){
      const elev=Math.max(0,(horizon-y)/this.fy);
      const blue=1-Math.exp(-elev*4.6),warm=10*Math.exp(-elev*7);
      const c=rgba(this.fogR*(1-blue)+52*blue+warm,this.fogG*(1-blue)+143*blue+warm*.6,this.fogB*(1-blue)+220*blue);
      this.pixels.fill(c,y*this.w,(y+1)*this.w);
    }
    this.visible.length=this.alpha.length=this.counter=0;
    this.gather(scene);
    this.visible.sort(compare);this.alpha.sort(compare);
    this.info.render.calls=this.counter;this.info.render.triangles=0;
    for(let i=0;i<this.visible.length;i++) this.mesh(this.visible[i]);
    for(let i=this.alpha.length-1;i>=0;i--) this.mesh(this.alpha[i]);
    this.atmosphere(cam);
    if(this.dark)this.runningLights(scene,cam);
    if(this.pools&&!this.studio)this.rain(cam);
    this.ctx.putImageData(this.image,0,0);
  }
  // Sunlit and fully shaded pixels use a precomputed version of the same
  // fog and contrast calculation. Only shadow edges require interpolation.
  gradeColors() {
    const {fogR,fogG,fogB,fogTable}=this;
    if(this.gradeR===fogR&&this.gradeG===fogG&&this.gradeB===fogB)return;
    this.gradeR=fogR;this.gradeG=fogG;this.gradeB=fogB;
    // Bake a warm sun, blue skylight and a soft highlight shoulder into
    // colour tables. Both direct light and shade use the same fog falloff.
    // The garage keeps its neutral studio response.
    const table=this.grade??=new Uint8Array(1024*256*3*2);
    const shoulder=c=>c<187?Math.max(0,c):187+(c-187)/(1+.0037*(c-187));
    const tones=new Float32Array(768*2);
    for(let shadow=0;shadow<=1;shadow++)for(let c=0;c<256;c++){
      const j=shadow*768+c;
      if(!this.pools||this.studio){
        tones[j]=Math.max(0,1.065*(c-shadow*(c*.339-2))-4);
        tones[j+256]=Math.max(0,1.052*(c-shadow*(c*.28-2))-4);
        tones[j+512]=Math.max(0,1.043*(c-shadow*(c*.201-2))-2);
      }else{
        tones[j]=shoulder(shadow?.682*c-3:1.119*c-7);
        tones[j+256]=shoulder(shadow?.764*c-1:1.048*c-5);
        tones[j+512]=shoulder(shadow?.839*c+3:.973*c-1);
      }
    }
    for(let depth=0,idx=0;depth<1024;depth++){
      const a=fogTable[depth],k=1-a;
      for(let shadow=0;shadow<=1;shadow++,idx+=768){
        for(let c=0;c<256;c++){
          const j=shadow*768+c;
          table[idx+c]=Math.min(255,tones[j]*k+fogR*a);
          table[idx+256+c]=Math.min(255,tones[j+256]*k+fogG*a);
          table[idx+512+c]=Math.min(255,tones[j+512]*k+fogB*a);
        }
      }
    }
  }
  atmosphere(cam) {
    this.gradeColors();
    const grade=this.grade;
    // Recover world position from reciprocal depth for both haze and shadow.
    // Applying these after rasterisation keeps lighting continuous across
    // road triangles spanning the full length of the map.
    const {pixels,zbuf,fogR,fogG,fogB,fogTable,sun,ox,oy,fx,fy,w,h,clouds,skyX,horizon}=this;
    const factor=1024*this.rho, sky=this.skyPhoto, upper=this.cloudMap;
    const light=sun.buffer, dark=this.dark, lamps=this.lamps, active=sun.active&&dark<1;
    const wx=(cam[12]-(lamps?.x||0))*2,wz=(cam[14]-(lamps?.z||0))*2;
    const SUN_X=sun.slopeX,SUN_Z=sun.slopeZ;
    const solar=this.solar,weather=this.weather;
    const warmth=weather?.y||0,am=weather?.x||0;
    const tx=(cam[12]-cam[13]*SUN_X-sun.x0)*RES;
    const tz=(cam[14]-cam[13]*SUN_Z-sun.z0)*RES;
    const ty=cam[13]*128+76;
    const dx=(cam[0]-cam[1]*SUN_X)*RES/fx;
    const dz=(cam[2]-cam[1]*SUN_Z)*RES/fx;
    const dy=cam[1]*128/fx;
    for(let y=0,i=0;y<h;y++){
      const ray=(oy-y-.5)/fy,up=ray*cam[5]-cam[9];
      const elev=Math.max(0,(horizon-y)/fy);
      const line=Math.min(255,Math.floor(295*Math.sqrt(elev)))*1024;
      const amount=Math.min(1,elev*4)/255;
      const skyLine=sky?Math.floor(sky.h*(.284-Math.atan(elev)*.178))*sky.w:0
      const skyMix=Math.min(1,elev*6),haze=1-skyMix;
      const gold=Math.exp(-elev*4);
      const shaft=Math.exp(-Math.abs(.37-elev)*3);
      let rx=(ray*cam[4]-cam[8]-up*SUN_X)*RES+(.5-ox)*dx;
      let rz=(ray*cam[6]-cam[10]-up*SUN_Z)*RES+(.5-ox)*dz;
      let ry=up*128+(.5-ox)*dy;
      for(let x=0;x<w;x++,i++,rx+=dx,ry+=dy,rz+=dz){
        if(zbuf[i]<=0){
          if(this.transparent){pixels[i]=0;continue}
          if(upper){
            const a=(x+.5-ox)/fx,wx=a*cam[0]+ray*cam[4]-cam[8],wz=a*cam[2]+ray*cam[6]-cam[10],wy=up+a*cam[1];
            const len=1/Math.sqrt(1+a*a+ray*ray);
            const u=Math.atan2(wz,wx)*.159154943+.122;
            const alt=Math.asin(Math.min(1,Math.max(0,wy*len)))*.63661977;
            const row=Math.max(0,Math.min(upper.h-1,(1-alt*(1.99-.99*alt))*upper.h|0));
            const index=row*upper.w+((u-Math.floor(u))*upper.w|0);
            const c=upper.data[index];
            const k=(c>>8&255)/255,glow=1/(1+alt*12);
            const mu=solar?Math.max(0,(wx*solar.x+wy*solar.y+wz*solar.z)*len):0;
            const rim=gold*(.36+.64*mu),sunshine=warmth*rim;
            const spot=mu>.96?Math.max(0,1-(1-mu)*28):0;
            const beam=spot*spot*84+Math.max(0,(mu-.99987)*2400000);
            let star=0;
            if(dark>.68&&alt>.09){
              let q=Math.imul(index^(index>>>13),0x7feb352d);
              q=Math.imul(q^(q>>>15),0x846ca68b);
              if((q&2047)<4)star=36+((q>>>11)&63);
            }
            const r=(c&255)*(1-.19*warmth)+144*sunshine+beam;
            const g=(c>>8&255)*(1-.38*warmth)+46*sunshine+beam*.73;
            const b=(c>>16&255)*(1-.41*warmth)+am*29*sunshine+beam*.45;
            pixels[i]=rgba(r*(1-dark)+dark*(6+14*k+28*glow+star+129*sunshine+6*warmth),
              g*(1-dark)+dark*(9+24*k+19*glow+star+48*sunshine+4*warmth),
              b*(1-dark)+dark*(27+41*k+14*glow+star+39*am*sunshine));
            continue;
          }
          if(sky){
            const col=sky.data[skyLine+skyX[x]]
            const west=this.glare[x]*shaft,heat=(gold*.68+west)*skyMix;
            if(dark>.5){pixels[i]=rgba(17+gold*23,28+gold*18,56+gold*23);continue}
            pixels[i]=rgba((col&255)*skyMix*1.23+haze*252+heat*95,
              (col>>8&255)*skyMix*1.15+haze*212+heat*38,
              (col>>16&255)*skyMix*1.12+haze*174-heat*13)
            continue
          }
          const a=clouds[line+skyX[x]]*amount;
          if(a>0){
            const c=pixels[i],q=1-a;
            pixels[i]=rgba((c&255)*q+252*a,(c>>8&255)*q+248*a,(c>>16&255)*q+245*a);
          }
          continue;
        }
        const z=1/zbuf[i], c=pixels[i];
        let r=c&255,g=c>>8&255,b=c>>16&255,shade=0;
        if(active && z<148){
          const xf=tx+rx*z-.5,yf=tz+rz*z-.5,u=xf|0,v=yf|0;
          if((u>>>0)<MAP-1&&(v>>>0)<MAP-1){
            const j=v*MAP+u,level=ty+ry*z,X=xf-u,Y=yf-v;
            const q0=light[j]>level,q1=light[j+1]>level;
            const q2=light[j+MAP]>level,q3=light[j+MAP+1]>level;
            if(q0===q1&&q0===q2&&q0===q3)shade=q0?1:0;
            else shade=((q0?1-X:0)+(q1?X:0))*(1-Y)+((q2?1-X:0)+(q3?X:0))*Y;
          }
        }
        if(dark){
          shade*=1-dark;
          const height=cam[13]+z*ry/128;
          if(height<6&&z<56){
            // Reuse the shadow coordinates to reconstruct world XZ.
            const u=wx+(rx/RES+ry*(SUN_X/128))*z*2;
            const v=wz+(rz/RES+ry*(SUN_Z/128))*z*2;
            if(u>=0&&u<255&&v>=0&&v<255){
              const j=(v|0)*256+(u|0);
              const strength=dark*Math.min(1,(56-z)*.095);
              const du=u-(u|0),dv=v-(v|0);
              const amber=bilinear(lamps.amber,j,du,dv)*strength*(1-height*.16);
              const close=strength*Math.max(0,1-height*.53);
              const white=bilinear(lamps.white,j,du,dv)*close;
              const red=height<.13?bilinear(lamps.red,j,du,dv)*close:0;
              r=Math.min(255,r+(r+16)*(1.32*amber+1.28*white+2.93*red))|0;
              g=Math.min(255,g+(g+13)*(.78*amber+1.09*white+.13*red))|0;
              b=Math.min(255,b+(b+8)*(.31*amber+.91*white+.06*red))|0;
            }
          }
        }
        const depth=factor*z|0;
        if(depth<1024 && shade>0 && shade<1){
          const j=depth*1536;
          const r0=grade[j+r],g0=grade[j+256+g],b0=grade[j+512+b];
          pixels[i]=rgba(r0+shade*(grade[j+768+r]-r0),g0+shade*(grade[j+1024+g]-g0),b0+shade*(grade[j+1280+b]-b0));
          continue;
        }
        if(depth<1024){
          const j=(depth*2+(shade|0))*768;
          pixels[i]=0xff000000|(grade[j+512+b]<<16)|(grade[j+256+g]<<8)|grade[j+r];
          continue;
        }
        r-=shade*(r*.339-2);g-=shade*(g*.28-2);b-=shade*(b*.201-2);
        const a=fogTable[Math.min(4095,depth)],k=1-a;
        pixels[i]=rgba(Math.max(0,1.065*r-4)*k+fogR*a,Math.max(0,1.052*g-4)*k+fogG*a,Math.max(0,1.043*b-2)*k+fogB*a);
      }
    }
  }
  // Project the actual lamp centres. Checking their reciprocal scene depth
  // first keeps halos behind vehicles and buildings. Both the glass core
  // and soft penumbra are rendered before the reflection pass.
  lens(x,y,z,kind,power){
    const m=this.view.elements;
    const depth=-(m[2]*x+m[6]*y+m[10]*z+m[14]);
    if(depth<.9||depth>122)return;
    const {w,h,pixels,zbuf}=this;
    const u=this.ox+(m[0]*x+m[4]*y+m[8]*z+m[12])*this.fx/depth;
    const v=this.oy-(m[1]*x+m[5]*y+m[9]*z+m[13])*this.fy/depth;
    if(u<0||u>=w||v<0||v>=h||zbuf[(v|0)*w+(u|0)]>1/(depth-.13))return;
    const head=kind===0||kind===3,tail=kind===1;
    const size=Math.max(.82,this.fy*(tail?.054:kind===0?.077:.174)/depth);
    const radius=Math.min(48,Math.ceil(size*3.6+3)),falloff=1/(radius*radius);
    const inv=1/(size*size);
    const strength=power*this.dark*Math.min(1,38/depth);
    const left=Math.max(0,u-radius|0),right=Math.min(w-1,u+radius|0);
    const top=Math.max(0,v-radius|0),bottom=Math.min(h-1,v+radius|0);
    for(let j=top;j<=bottom;j++){
      const dy=j+.5-v,yy=dy*dy;
      for(let k=left,i=j*w+left;k<=right;k++,i++){
        const dx=k+.5-u,xx=dx*dx;
        const d=(yy+xx)*falloff;
        if(d>=1)continue;
        const halo=(1-d)*(1-d)/(1+9*d);
        const core=Math.max(0,1-(yy*(tail?1.46:2.04)+xx*(tail?.77:.46))*inv);
        const t=strength*(halo+core*1.85),c=pixels[i];
        pixels[i]=rgba((c&255)+t*(tail?144:92),(c>>8&255)+t*(tail?12:head?102:62),
          (c>>16&255)+t*(tail?5:head?112:29));
      }
    }
  }
  runningLights(scene,cam){
    for(const [x,z,size,k] of this.lamps.lamps){
      if(size===14&&Math.abs(cam[12]-x)<115&&Math.abs(cam[14]-z)<115)this.lens(x,8.72,z,k<0?3:2,1.57);
    }
    for(const car of scene.children){
      if(!car.visible||!car.userData.brake)continue;
      const p=car.userData.patrolLenses||lampPositions[vehicleAliases[car.name]||car.name]||lampPositions.sedan;
      const m=car.matrixWorld.elements;
      const a=cam[12]-m[12],b=cam[14]-m[14],distance=Math.sqrt(a*a+b*b);
      const side=(m[8]*a+m[10]*b)/(distance||1);
      if(Math.abs(side)<.14||distance<2||distance>126)continue;
      if(car.name==='Taxi marshal'){
        for(const s of [-.478,.478])this.lens(m[12]+s*m[0]+.195*m[8],m[13]+1.60,m[14]+s*m[2]+.195*m[10],2,1.03);
      }
      const rear=side>0;
      const j=rear?3:0;
      const power=(rear?.89:1.4)*Math.min(1,(Math.abs(side)-.14)*1.8);
      for(const s of [-1,1]){
        const {x:px,y:py,z:pz}=lensPoint(car,p[j]*s,p[j+1],p[j+2],lensCentre);
        this.lens(m[12]+m[0]*px+m[4]*py+m[8]*pz,m[13]+m[1]*px+m[5]*py+m[9]*pz,
          m[14]+m[2]*px+m[6]*py+m[10]*pz,rear?1:0,power);
      }
    }
  }
  // A second, forward scan through the graded image samples only asphalt.
  // Mirror a camera ray across Y=0 and intersect it with scene depth. Along
  // the projected line, reciprocal distance falls linearly to zero. Process
  // adjacent pixels together, preserving each one's depth, paint and grit.
  rain(cam){
    const {w,h,ox,oy,fx,fy,zbuf,pixels,pools}=this;
    const h0=cam[13];
    const backdrop=rgba(136-109*this.dark,150-106*this.dark,167-94*this.dark);
    if(h0<.1)return;
    const xd=cam[0]/fx,yd=cam[1]/fx,zd=cam[2]/fx;
    const half=ox-.5,slope=yd*(half-1);
    for(let y=Math.max(0,(this.horizon-Math.abs(slope*fy)-2)|0);y<h;y++){
      const ay=(oy-y-.5)/fy;
      let ry=ay*cam[5]-cam[9]-half*yd;
      if(ry>-h0/48&&ry+w*yd>-h0/48)continue;
      const rx=ay*cam[4]-cam[8],rz=ay*cam[6]-cam[10];
      for(let x=0,i=y*w;x<w-1;x+=2,i+=2,ry+=2*yd){
        const iz=zbuf[i];
        if(iz<1/45||Math.abs(h0*iz+ry)>.032*iz)continue;
        const dx=x-half,z=1/iz;
        const a=Math.floor((cam[12]+(rx+dx*xd)*z)*16),b=Math.floor((cam[14]+(rz+dx*zd)*z)*16);
        const index=(a&1023)|((b&1023)<<10),tag=32768+(a>>10)+((b>>10)<<8);
        let value=pools[index];
        if(value>>>8!==tag)pools[index]=value=(tag<<8)|waterAt((a+.5)/16,(b+.5)/16);
        const damp=(value&255)/255;
        if(damp<.04)continue;
        const fade=Math.max(0,Math.min(1,(45-z)*.065));
        const rough=((Math.imul(a,461)^Math.imul(b,1777))&31)-15.5;
        const film=damp*fade,glaze=.26+.74*damp;
        const ripple=rough*(1.16-.93*damp)*(.0016*fy);
        const inv=1/(1+2*cam[9]*ry);
        // Screen vector to the reflected vanishing point.
        const vx=(dx-2*cam[1]*ry*fx)*inv-dx+ripple*.28;
        const vy=(ay-(ay-2*cam[5]*ry)*inv)*fy+ripple;
        let t=.105,hit=0;
        for(let n=0;n<8;n++,t+=.125){
          const u=(x+vx*t+.5)|0,v=(y+vy*t+.5)|0;
          if((u>>>0)>=w||v<0||v>=y)break;
          const k=v*w+u,depth=zbuf[k];
          if(depth<iz*(1-t)||depth>iz*1.01)continue;
          // Refine once from this surface's measured depth, rejecting
          // surfaces between the camera and the first point of reflection.
          const f=Math.max(t-.124,1-depth*z),q=(y+vy*f+.5)|0,r=(x+vx*f+.5)|0;
          const j=q*w+r;
          hit=q>=0&&r>=0&&r<w&&Math.abs(zbuf[j]-depth)<iz*.105?pixels[j]:pixels[k];
          break;
        }
        if(!hit){
          const u=(x+vx+.5)|0,v=(y+vy+.5)|0,j=v*w+u;
          if((u>>>0)<w&&v>=0&&v<y&&zbuf[j]<iz*.22)hit=pixels[j];
          else hit=backdrop;
        }
        const fresnel=1+ry;
        const strength=film*glaze*(.34+.54*fresnel*fresnel);
        const rr=(hit&255)*.88,gg=(hit>>8&255)*.95,bb=hit>>16&255;
        for(let j=i;j<i+2;j++){
          if(j!==i&&Math.abs(h0*zbuf[j]+ry+yd)>.032*zbuf[j])break;
          const c=pixels[j],r=c&255,g=c>>8&255,bl=c>>16&255;
          const marking=Math.min(1,Math.max(0,(Math.max(r,g,bl)-110)/55));
          const spec=strength*(1-.68*marking),base=1-.29*film*(1-.65*marking)-spec*.70;
          pixels[j]=rgba(r*base+rr*spec,g*base+gg*spec,bl*base+bb*spec);
        }
      }
    }
  }
  mesh(item) {
    const {geom,mat,world,tint,group}=item;
    const {ix,p,normal,color,count,uv}=prepare(geom);
    if(count+2>this.capacity) this.reserve(count);
    const {px,py,pz,sx,sy,iz,flags,u,v,fx,fy,ox,oy,w,h,near,far}=this;
    const e=this.mvp.multiplyMatrices(this.view,world).elements;
    let mask=63;
    for(let i=0,k=0;i<count;i++,k+=3){
      const a=p[k],b=p[k+1],c=p[k+2];
      const x=(e[0]*a+e[4]*b+e[8]*c+e[12])*fx;
      const y=-(e[1]*a+e[5]*b+e[9]*c+e[13])*fy;
      const z=-(e[2]*a+e[6]*b+e[10]*c+e[14]);
      px[i]=x;py[i]=y;pz[i]=z;
      const f=(z<near?1:0)|(x<-ox*z?2:0)|(x>(w-ox)*z?4:0)|(y<-oy*z?8:0)|(y>(h-oy)*z?16:0)|(z>far?32:0);
      mask&=f;flags[i]=f;
      const q=z>0?1/z:0;
      iz[i]=q;sx[i]=ox+x*q;sy[i]=oy+y*q;
    }
    if(mask)return;
    const mapped=mat.map && uv ? pixels(mat.map) : null;
    this.tex=mapped;
    if(mapped){
      const t=mat.map;
      this.rx=t.wrapS===RepeatWrapping; this.ry=t.wrapT===RepeatWrapping;
      const xu=t.repeat.x, yu=t.offset.x, xv=t.repeat.y*(t.flipY?-1:1), yv=t.flipY?1-t.offset.y:t.offset.y;
      for(let i=0;i<count;i++){
        u[i]=uv[2*i]*xu+yu;
        v[i]=uv[2*i+1]*xv+yv;
      }
    }
    const m=world.elements;
    // Inverse-transpose of rotation and nonuniform scale, for local normals.
    const ia=1/(m[0]*m[0]+m[1]*m[1]+m[2]*m[2]||1);
    const ib=1/(m[4]*m[4]+m[5]*m[5]+m[6]*m[6]||1);
    const ic=1/(m[8]*m[8]+m[9]*m[9]+m[10]*m[10]||1);
    const keyLight=this.sun.direction;
    const ax=(m[0]*keyLight.x+m[1]*keyLight.y+m[2]*keyLight.z)*ia;
    const ay=(m[4]*keyLight.x+m[5]*keyLight.y+m[6]*keyLight.z)*ib;
    const az=(m[8]*keyLight.x+m[9]*keyLight.y+m[10]*keyLight.z)*ic;
    const gold=this.weather?.y||0;
    const hx=m[1]*ia,hy=m[5]*ib,hz=m[9]*ic;
    const c=mat.color||white, ca=c.r*tint.r, cb=c.g*tint.g, cc=c.b*tint.b;
    const emit=mat.emissive, ei=mat.emissiveIntensity||0;
    const er=emit?emit.r*ei:0,eg=emit?emit.g*ei:0,eb=emit?emit.b*ei:0;
    const side=mat.side, lit=!mat.isMeshBasicMaterial;
    const vc=mat.vertexColors&&color;
    const dark=this.dark,shop=mat.userData.cityShop;
    const pane=dark&&mat.userData.cityWall?geom.attributes.paneData?.array:null;
    this.signage=dark&&mat.userData.cityLetters;
    this.panes=pane;
    this.opacity=mat.opacity;this.cutoff=255*mat.alphaTest;
    this.write=mat.depthWrite;this.blend=mat.transparent;
    this.bias=mat.polygonOffset ? -mat.polygonOffsetFactor*.00002 : 0;
    const start=Math.max(geom.drawRange.start,group?group.start:0);
    const end=Math.min(geom.drawRange.start+geom.drawRange.count,group?group.start+group.count:Infinity,ix.length);
    const reverse=world.determinant()<0;
    const glass=mat.isMeshPhongMaterial && mat.shininess>=100 && !mapped;
    const enamel=mat.name==='body-paint'||mat.name==='face-paint';
    const glazing=mat.name==='face-glass';
    // Expensive directional reflections are local to the nearest cars.
    // Interpolate equirectangular UVs across the face, conserving the seam.
    this.surface=this.irradiance&&item.d<25&&geom.attributes.normal?mat.userData.surface||0:0
    if(this.surface){
      const n=geom.attributes.normal,eye=this.eye
      const off=this.studio?.024:.132,centre=this.surface===2?1.34:.84
      for(let i=0,k=0;i<count;i++,k+=3){
        const a=p[k],b=p[k+1],c=p[k+2]
        const x=m[0]*a+m[4]*b+m[8]*c+m[12]-eye[12]
        const y=m[1]*a+m[5]*b+m[9]*c+m[13]-eye[13]
        const z=m[2]*a+m[6]*b+m[10]*c+m[14]-eye[14]
        const l=n.getX(i)*ia,o=n.getY(i)*ib,t=n.getZ(i)*ic
        const nx=m[0]*l+m[4]*o+m[8]*t,ny=m[1]*l+m[5]*o+m[9]*t,nz=m[2]*l+m[6]*o+m[10]*t
        const d=2*(nx*x+ny*y+nz*z)/(nx*nx+ny*ny+nz*nz||1)
        const rx=x-d*nx,ry=y-d*ny,rz=z-d*nz
        const up=ry/Math.sqrt(rx*rx+ry*ry+rz*rz||1)+(y+eye[13]-centre)*.105*(1-Math.abs(ny))
        this.coatX[i]=.5+off+Math.atan2(rz,rx)*.15915494
        this.coatY[i]=.5-.31831*Math.asin(Math.max(-1,Math.min(1,up)))
        if(this.facade){
          const inv=1/Math.sqrt(rx*rx+ry*ry+rz*rz||1)
          this.coatX[i]=.48+(.38*rx+.34*rz)*inv+.13*(x+eye[12]+z+eye[14])
          this.coatY[i]=Math.max(.01,Math.min(.54,.49-.4*(y+eye[13]-1.26)-.16*up))
        }
      }
    }else if(glass) {
      this.tex=this.skyline; this.rx=true; this.ry=false;
      const heading=Math.atan2(m[8],m[10])/(2*Math.PI);
      for(let i=0;i<count;i++){
        const u0=(sx[i]-ox)/fx, v0=(sy[i]-oy)/fy;
        u[i]=heading+Math.atan(u0)*.235;
        v[i]=.32+.326*v0;
      }
    }
    for(let i=start;i<end;i+=3){
      let a=ix[i],b=ix[i+1],d=ix[i+2];
      if((flags[a]&flags[b]&flags[d])!==0)continue;
      const clip=(flags[a]|flags[b]|flags[d])&1;
      let dir=1;
      if(!clip){
        const area=(sx[b]-sx[a])*(sy[d]-sy[a])-(sy[b]-sy[a])*(sx[d]-sx[a]);
        if(Math.abs(area)<.025)continue;
        const front=(area<0)!==reverse;
        if(side!==DoubleSide && (front===(side===BackSide)))continue;
        if(!front)dir=-1;
      }
      let r=ca,g=cb,bl=cc;
      if(vc){r*=color[i];g*=color[i+1];bl*=color[i+2]}
      if(lit){
        const nx=normal[i],ny=normal[i+1],nz=normal[i+2];
        const norm=dir/Math.sqrt(nx*nx*ia+ny*ny*ib+nz*nz*ic||1);
        const light=Math.max(0,(ax*nx+ay*ny+az*nz)*norm);
        const top=(hx*nx+hy*ny+hz*nz)*norm;
        r*=.42+.112*top+(1.023+.15*gold)*light;
        g*=.456+.122*top+(.849-.12*gold)*light;
        bl*=.51+.148*top+(.695-.29*gold)*light;
        if(this.studio){
          const key=Math.max(0,(nx*.38+ny*.71-nz*.6)*norm)
          const sk=this.facade?1.08+.17*key-.34*light:1.08+.23*key-.20*light
          r*=sk;g*=sk;bl*=sk
        }
        if(this.surface){
          const facing=Math.min(1,Math.abs((nx*e[2]*ia+ny*e[6]*ib+nz*e[10]*ic)*norm))
          const edge=1-facing
          this.sheen=(this.surface===2?.37:.157)+(this.surface===2?.23:.195)*edge*edge
          const culling=1-.12*Math.max(0,1-(p[3*a+1]+p[3*b+1]+p[3*d+1])/1.9)
          r*=culling;g*=culling;bl*=culling
          if(glass&&this.surface===2){r=.026;g=.038;bl=.057}
        }else if(glass){
          const k=Math.max(.20,.31+top*.26+light*.19);
          r=k*.8; g=k*.91; bl=k;
        }else if(enamel||glazing){
          const facing=Math.min(1,Math.abs((nx*e[2]*ia+ny*e[6]*ib+nz*e[10]*ic)*norm))
          const edge=1-facing,glint=edge*edge*edge*.122+Math.max(top,0)*.017
          r=r*(1-glint)+glint*.78;g=g*(1-glint)+glint*.875;bl=bl*(1-glint)+glint;
        }
      }
      this.r=encode(r+er);this.g=encode(g+eg);this.b=encode(bl+eb);
      if(dark){
        // Keep existing signs, brake lights, turn indicators and route
        // guidance emissive. The shopfronts have their own warm light.
        if(pane)this.paneIndex=(a>>2)<<4;
        const tube=vc&&color[i]>.988&&color[i+1]>.86&&color[i+1]<.92&&color[i+2]>.58&&color[i+2]<.66;
        if(tube){
          this.r+=dark*(1.32-this.r);this.g+=dark*(1.10-this.g);this.b+=dark*(.79-this.b);
        }else if(shop){
          this.r+=dark*(1.17-this.r);this.g+=dark*(1.12-this.g);this.b+=dark*(1.06-this.b);
        }else if(lit||mat.alphaTest>.1){
          const car=this.surface||enamel||glazing,ambient=car?.199:0;
          this.r*=1+dark*(ambient-.75);
          this.g*=1+dark*(ambient-.664);
          this.b*=1+dark*(ambient-.516);
        }
      }
      if(!clip) this.raster(a,b,d);
      else {
        // Rotate the triangle to put the lone vertex on one side of the
        // camera's near plane first, then split the resulting quad if needed.
        if((flags[a]&1)===(flags[b]&1)){const t=a;a=d;d=b;b=t}
        else if((flags[a]&1)===(flags[d]&1)){const t=a;a=b;b=d;d=t}
        this.cut(a,b,count);this.cut(a,d,count+1);
        if(flags[a]&1){
          this.raster(count,b,d);
          this.raster(count,d,count+1);
        }else this.raster(a,count,count+1);
      }
    }
  }
  cut(a,b,k) {
    const t=(this.near-this.pz[a])/(this.pz[b]-this.pz[a]);
    const q=this.iz[k]=1/this.near;
    this.sx[k]=this.ox+(this.px[a]+(this.px[b]-this.px[a])*t)*q;
    this.sy[k]=this.oy+(this.py[a]+(this.py[b]-this.py[a])*t)*q;
    this.u[k]=this.u[a]+(this.u[b]-this.u[a])*t;
    this.v[k]=this.v[a]+(this.v[b]-this.v[a])*t;
    if(this.surface){
      this.coatX[k]=this.coatX[a]+(this.coatX[b]-this.coatX[a])*t
      this.coatY[k]=this.coatY[a]+(this.coatY[b]-this.coatY[a])*t
    }
  }
  raster(a,b,c) {
    const {sx,sy,iz,w,h,tex,opacity,cutoff,blend,write}=this;
    if(sy[a]>sy[b]){const t=a;a=b;b=t}
    if(sy[b]>sy[c]){const t=b;b=c;c=t}
    if(sy[a]>sy[b]){const t=a;a=b;b=t}
    const xa=sx[a],xb=sx[b],xc=sx[c],ya=sy[a],yb=sy[b],yc=sy[c];
    const minY=Math.max(0,Math.ceil(ya-.5)), maxY=Math.min(h,Math.ceil(yc-.5));
    if(minY>=maxY)return;
    const abx=xb-xa,acx=xc-xa,aby=yb-ya,acy=yc-ya;
    const det=abx*acy-acx*aby;
    if(Math.abs(det)<.022)return;
    this.info.render.triangles++;
    const longSlope=acx/acy;
    const topSlope=aby>0?abx/aby:0,botSlope=yc>yb?(xc-xb)/(yc-yb):0;
    const za=iz[a],zb=iz[b],zc=iz[c];
    const zx=((zb-za)*acy-(zc-za)*aby)/det;
    const zy=((zc-za)*abx-(zb-za)*acx)/det;
    const {r,g,b:blue,pixels,zbuf,bias}=this;
    const fill=rgba(r*255,g*255,blue*255);
    let ua=0,va=0,ux=0,uy=0,vx=0,vy=0,mip=0;
    if(tex){
      const {u,v}=this;
      ua=u[a]*za;va=v[a]*za;
      const du=u[b]*zb-ua,eu=u[c]*zc-ua,dv=v[b]*zb-va,ev=v[c]*zc-va;
      ux=(du*acy-eu*aby)/det;uy=(eu*abx-du*acx)/det;
      vx=(dv*acy-ev*aby)/det;vy=(ev*abx-dv*acx)/det;
      const jac=Math.abs(((u[b]-u[a])*(v[c]-v[a])-(u[c]-u[a])*(v[b]-v[a]))/det);
      mip=jac*tex.levels[0].w*tex.levels[0].h*za*zb*zc*.61;
    }
    const rx=this.rx,ry=this.ry;
    const coat=this.surface,light=this.facade||this.irradiance
    const pane=this.panes,k=this.paneIndex,dark=this.dark;
    const pw=pane?pane[k]/255:0,ph=pane?pane[k+1]/255:0,py=pane?1-pane[k+2]/255:0;
    const seed=pane?pane[k+3]:0;
    let cua=0,cva=0,cux=0,cuy=0,cvx=0,cvy=0
    if(coat){
      const u=this.coatX,v=this.coatY
      cua=u[a]*za;cva=v[a]*za
      const du=(u[b]-Math.round(u[b]-u[a]))*zb-cua,eu=(u[c]-Math.round(u[c]-u[a]))*zc-cua
      const dv=v[b]*zb-cva,ev=v[c]*zc-cva
      cux=(du*acy-eu*aby)/det;cuy=(eu*abx-du*acx)/det
      cvx=(dv*acy-ev*aby)/det;cvy=(ev*abx-dv*acx)/det
    }
    for(let y=minY;y<maxY;y++){
      const dy=y+.5-ya;
      const e1=xa+dy*longSlope,e2=y+.5<yb?xa+dy*topSlope:xb+(y+.5-yb)*botSlope;
      const left=Math.max(0,Math.ceil(Math.min(e1,e2)-.5));
      const right=Math.min(w,Math.ceil(Math.max(e1,e2)-.5));
      if(right<=left)continue;
      const dx=left+.5-xa;
      let z=za+dx*zx+dy*zy;
      let i=y*w+left;
      const end=y*w+right;
      if(!tex&&!blend&&write&&!coat){
        for(;i<end;i++,z+=zx){
          if(z+bias<zbuf[i]) continue;
          pixels[i]=fill; zbuf[i]=z+bias;
        }
        continue;
      }
      let xuv=ua+dx*ux+dy*uy,yuv=va+dx*vx+dy*vy;
      let tw=0,th=0,data;
      if(tex){
        const depth=z+zx*(right-left)*.5;
        let level=0,ratio=mip/(depth*depth*depth);
        while(ratio>2.5 && level+1<tex.levels.length){level++;ratio*=.25}
        const source=tex.levels[level];tw=source.w;th=source.h;data=source.data;
      }
      // Both repeat axes on power-of-two street textures can wrap by
      // masking texel coordinates directly, including negative UVs.
      const wrap=rx&&ry&&(tw&(tw-1))===0&&(th&(th-1))===0;
      for(;i<end;i++,z+=zx,xuv+=ux,yuv+=vx){
        if(z+bias<zbuf[i])continue;
        let val=fill,alpha=opacity;
        if(tex){
          const inv=1/z,tu=xuv*inv,tv=yuv*inv;
          const tx=wrap?Math.floor(tu*tw)&(tw-1):rx?((tu-Math.floor(tu))*tw)|0:Math.min(tw-1,Math.max(0,tu*tw|0));
          const ty=wrap?Math.floor(tv*th)&(th-1):ry?((tv-Math.floor(tv))*th)|0:Math.min(th-1,Math.max(0,tv*th|0));
          const t=data[ty*tw+tx],sa=t>>>24;
          if(sa<cutoff||sa===0)continue;
          val=rgba((t&255)*r,(t>>8&255)*g,(t>>16&255)*blue);
          if(pane&&pw>0){
            const x=tu*16,y=tv*16,l=Math.floor(x),f=Math.floor(y);
            const localX=Math.abs(x-l-.5),localY=y-f;
            if(localX<pw&&Math.abs(localY-py)<ph){
              const h=tarHash(l+seed*7,f+seed*3);
              if(h>.675){
                const brightness=(.70+.30*(1-y+f))*(.65+.35*(t>>8&255)/160);
                const lit=dark*brightness*(localX<.024?.22:1);
                const hot=(h-.675)*180+165;
                val=rgba((val&255)+hot*lit,(val>>8&255)+hot*lit*(h>.933?.93:.72),
                  (val>>16&255)+hot*lit*(h>.933?1.03:.39));
              }
            }
          }else if(this.signage&&tv<.75){
            val=rgba((val&255)+dark*(t&255)*.78,(val>>8&255)+dark*(t>>8&255)*.67,
              (val>>16&255)+dark*(t>>16&255)*.52);
          }
          if(blend)alpha*=sa/255;
        }
        if(coat){
          const edge=i-y*w+.5-xa
          const su=(cua+edge*cux+dy*cuy)/z,sv=(cva+edge*cvx+dy*cvy)/z
          const idx=(((su-Math.floor(su))*light.w)|0)+Math.max(0,Math.min(light.h-1,(sv*light.h)|0))*light.w
          const hd=light.data[idx],red=val&255,green=val>>8&255,blu=val>>16&255
          const spec=this.facade?(coat===2?.62:coat===3?.18:.072+.086*(1-red/255)):this.sheen*(coat===2?1:.70)*(this.studio?.82:1-dark*.19)
          const base=1-(this.facade?.76:.31)*spec
          const hr=(hd&255),hg=hd>>8&255,hb=hd>>16&255
          val=this.facade?rgba(red*base+spec*hr*.85,green*base+spec*hg*.93,blu*base+spec*hb):rgba(red*base+spec*hr*hr/209,green*base+spec*hg*hg/203,blu*base+spec*hb*hb/199)
        }
        if(blend && alpha<.998){
          const old=pixels[i],q=1-alpha;
          val=rgba((val&255)*alpha+(old&255)*q,(val>>8&255)*alpha+(old>>8&255)*q,(val>>16&255)*alpha+(old>>16&255)*q);
        }
        pixels[i]=val;
        if(write) zbuf[i]=z+bias;
      }
    }
  }
}
