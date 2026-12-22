import * as T from './three.module.js';
import {model,createLife,ambientMap} from './life.js';
import {night} from './time.js';

const stalls=[
  [43,-11.48,'BREE STREET BRAAI','SHISA NYAMA',0xad3526,0xf6b237,3],
  [103,-11.47,'MAMA’S VETKOEK','MAGWINYA',0x1c6553,0xf4b52c,15],
  [1138,-105.52,'NOORD KOTA STOP','KOTA & CHIPS',0xe48e18,0xb92d24,1],
  [1187,-105.41,'RANKSIDE BRAAI','HOT BOERIES',0x18516a,0xd1642d,18]
];
const wood=0x99643b,ash=0x332e2a,tin=0xabaea9,white=0xe7e3cf;
const mix=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const hex=c=>'#'+c.toString(16).padStart(6,'0');
function canvas(w,h,paint){
  const plate=document.createElement('canvas');
  plate.width=w;plate.height=h;paint(plate.getContext('2d'),w,h);
  const map=new T.CanvasTexture(plate);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
// Dry brush lettering, uneven spacing and scuffed paint on reused boards.
function line(ctx,text,mid,y,w,h,colour,rng){
  ctx.save();ctx.font='900 120px Arial,sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  const lengths=Array.from(text,v=>ctx.measureText(v).width+5);
  const width=lengths.reduce((a,b)=>a+b,0);
  ctx.translate(mid,y);ctx.scale(w/width,h/92);
  let x=-width*.5;
  lengths.forEach((n,k)=>{
    ctx.save();ctx.translate(x+.5*n,rng()*5-2);ctx.rotate(.065*(rng()-.5));
    ctx.fillStyle=colour;ctx.lineWidth=2.8;ctx.strokeStyle=colour;
    ctx.fillText(text[k],0,0);ctx.strokeText(text[k],0,0);ctx.restore();x+=n;
  });
  ctx.restore();
}
function paintSign(label,base,trim,menu=false){
  const rng=mix(467);
  return canvas(menu?512:1024,menu?684:156,(ctx,w,h)=>{
    ctx.fillStyle=menu?'#25332d':hex(base);ctx.fillRect(0,0,w,h);
    ctx.fillStyle=hex(trim);ctx.fillRect(0,0,w,8);ctx.fillRect(0,h-9,w,9);
    if(menu){
      line(ctx,'TODAY',251,71,349,81,'#ffc13b',rng);
      ctx.fillStyle='#f9dfac';ctx.fillRect(36,129,436,5);
      const meals=[['VETKOEK',8],['CHIPS',15],['KOTA',28],['BOERIE',25],['PAP + MEAT',45],['COLD DRINK',14]];
      meals.forEach(([text,price],j)=>{
        const y=182+j*84;
        const len=Math.min(308,text.length*41);
        line(ctx,text,29+len/2,y,len,49,'#f5edcf',rng);
        line(ctx,'R'+price,427,y,105,51,j%2?'#ffc448':'#ff976a',rng);
      });
      ctx.fillStyle='#f9dfac';ctx.fillRect(36,646,436,5);
    }else{
      let shade=base===0xe48e18?'#71371b':'#2c1712';
      line(ctx,label,w/2+3,h/2+7,w-60,102,shade,rng);
      line(ctx,label,w/2,h/2+1,w-60,102,base===0xe48e18?'#2c2621':'#fff2d1',rng);
    }
    for(let i=0;i<2700;i++){
      ctx.fillStyle=i%2?'rgba(255,244,213,.10)':'rgba(49,35,23,.14)';
      ctx.fillRect(rng()*w,rng()*h,rng()*5+1,rng()*2+.5);
    }
  });
}
// The same tiled wear map spans the canopy, the oilcloth and the
// weathered metal frame. Triplanar face selection avoids stretched corners.
function wearMap(){
  const rng=mix(424811),n=256,data=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(x+y*n)*4,t=x/n*Math.PI*2,u=y/n*Math.PI*2;
    const folds=6*Math.sin(t*9+.47*Math.sin(u*5))+3*Math.sin(17*u+3*Math.sin(t));
    const dust=3*Math.sin(t*3+u*2)*Math.sin(u*7-t)*(1+Math.sin(u*3));
    const value=232+folds+dust+13*rng()-(x%2===0||y%3===0?4:0);
    data[i]=data[i+1]=data[i+2]=Math.min(value,255);data[i+3]=255;
  }
  const texture=new T.DataTexture(data,n,n);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}
function surfaceUV(geometry){
  const {position:p,normal:n}=geometry.attributes;
  const uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){
    const lateral=Math.abs(n.getX(i))>.72,top=Math.abs(n.getY(i))>.72;
    uv[i*2]=1.48*(lateral?p.getZ(i):p.getX(i));
    uv[i*2+1]=1.48*(top?p.getZ(i):p.getY(i));
  }
  geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
}
function gazebo(m,base,trim){
  for(const s of [-1,1]){
    for(const d of [-1,1]){
      const x=1.55*s,z=1.04*d;
      m.box(x,1.08,z,.036,2.16,.036,tin);
      m.box(x,.056,z,.091,.112,.091,ash);
      for(const y of [1.26,1.93,2.12])m.box(x,y,z,.057,.068,.057,ash);
      m.tube([x,1.91,z],[x*.45,2.4,z],.014,.013,tin,5);
      m.tube([x,1.91,z],[x,2.4,0],.014,.013,tin,5);
    }
    m.box(0,2.09,1.04*s,3.12,.039,.043,tin);
    m.box(1.55*s,2.09,0,.038,.039,2.12,tin);
    for(let j=0;j<8;j++){
      const x=k=>(k/4-1)*1.68;
      const lower=k=>2.515-.064*Math.sin(k*.785);
      const top=k=>[x(k)*.29,3.065,0];
      const a=[x(j),lower(j),1.154*s],b=[x(j+1),lower(j+1),1.154*s];
      m.quad(a,b,top(j+1),top(j),j===0||j===7?trim:base,j%2?.89:.99);
    }
    m.quad([1.68*s,2.515,-1.154],[1.68*s,2.515,1.154],[.489*s,3.065,.001],[.489*s,3.065,-.001],base,.9);
    m.box(1.665*s,2.25,0,.023,.435,2.31,base);
  }
  for(const z of [-1.143,1.143]){
    m.box(0,2.245,z,3.36,.511,.02,base);
    for(let i=0;i<16;i++){
      const x=i*.21-1.68;
      m.quad([x,2,z],[x+.21,2,z],[x+.174,1.96,z],[x+.036,1.96,z],trim,.91);
    }
  }
  // Trellis table and pleated oilcloth.
  for(let s of [-1,1]){
    m.tube([1.25*s,0,-.37],[.99*s,.84,.35],.024,.024,tin,6);
    m.tube([1.25*s,0,.37],[.99*s,.84,-.35],.024,.024,tin,6);
  }
  m.box(0,.834,0,2.87,.055,.82,white);
  for(let i=0;i<36;i++){
    const flap=(k,y)=>[(k/18-1)*1.435,y,.409+(k%2?.01:.032)];
    m.quad(flap(i,.13),flap(i+1,.13),flap(i+1,.862),flap(i,.862),i%4<2?base:trim,i%2?.78:1);
  }
  m.box(.73,.32,-.28,.66,.64,.54,0x2a6273);
  m.box(.73,.66,-.28,.68,.07,.57,white);
  m.box(.73,.31,-.565,.23,.04,.029,tin);
}
// A rounded, carriage-inspired canopy gives the Bree braai a silhouette
// of its own. The cart sits on the existing stall footprint and is not a
// replica of any branded rail carriage or an import into the road mesh.
function breeCarriage(m,d,base,trim){
  const frame=0x433c31,cream=0xead8ad,roof=0xe9dbbb,step=8;
  const end=1.68,edge=1.15;
  const profile=j=>{
    const z=(2*j/step-1)*edge;
    return [2.51+.43*Math.sin(Math.PI*j/step),z];
  };
  for(let j=0;j<step;j++){
    const [y0,z0]=profile(j),[y1,z1]=profile(j+1);
    m.quad([end,y0,z0],[-end,y0,z0],[-end,y1,z1],[end,y1,z1],roof,.90+.09*Math.sin(Math.PI*(j+.5)/step));
    for(const s of [-1,1]){
      const x=s*(end-.024);
      const ab=[x,2.482,z0],bc=[x,2.482,z1],cd=[x,y1,z1],da=[x,y0,z0];
      if(s<0)m.quad(ab,bc,cd,da,base);
      else m.quad(da,cd,bc,ab,base);
    }
    for(const x of [-1.615,-.56,.56,1.615])
      d.tube([x,y0+.014,z0],[x,y1+.014,z1],.009,.009,tin,4);
  }
  for(const s of [-1,1]){
    const z=s*1.148;
    m.box(0,2.244,z,3.36,.511,.025,base);
    m.box(0,2.495,z+s*.014,3.36,.044,.042,frame);
    m.box(0,1.989,z+s*.014,3.36,.029,.042,trim);
    m.box(s*1.65,2.244,0,.054,.45,2.30,base);
    m.box(s*1.665,2.485,0,.043,.04,2.32,trim);
    for(const x of [-1.53,1.53]){
      m.box(x,1.014,s*.951,.067,2.028,.066,frame);
      m.box(x,.065,s*.951,.129,.13,.129,ash);
      m.box(x,1.965,s*.951,.115,.056,.115,cream);
      d.tube([x,1.75,s*.951],[x*.858,1.987,s*.951],.018,.018,frame,5);
    }
    for(let i=0;i<9;i++)
      d.ell(-1.56+i*.39,2.486,z+s*.039,.019,.014,.009,tin,5);
  }
  // Low slatted kickboard and recessed painted corner stiles. Leave the
  // serving side and customer path as open as on the folding-table stalls.
  m.box(0,.23,-.91,2.97,.44,.043,base);
  for(const y of [.042,.171,.316,.44])m.box(0,y,-.939,2.97,.018,.021,frame);
  for(const x of [-1.44,1.44])m.box(x,.237,-.942,.057,.473,.024,cream);
}
function braai(m,detail,hot,rng){
  const x=-2.22,z=.35;
  for(let s of [-1,1]){
    for(let d of [-1,1])m.tube([x+s*.416,0,z+d*.26],[x+s*.4,.782,z+d*.253],.022,.025,ash,6);
    m.box(x,.269,z+s*.25,.85,.028,.031,ash);
    m.box(x,.777,z+s*.287,1.095,.034,.026,ash);
    m.box(x+s*.533,.74,z,.024,.104,.565,ash);
  }
  for(let k=0;k<10;k++){
    const lip=(n,s)=>[x+s*.533,.78-.29*Math.sin(n*Math.PI/10),z+.289*Math.cos(n*Math.PI/10)];
    m.quad(lip(k,-1),lip(k,1),lip(k+1,1),lip(k+1,-1),k%3?0x392e29:0x4b3d36);
    for(const s of [-1,1])m.quad(lip(k,s),lip(k+1,s),[x+s*.533,.78,z],[x+s*.533,.78,z],ash);
  }
  for(let i=0;i<48;i++){
    const a=x+(i%8-3.5)*.114,b=z+(Math.floor(i/8)-2.5)*.076;
    (i%3?detail:hot).ell(a,.71+rng()*.024,b,.076,.038,.055,i%3?ash:0xff5820,5);
  }
  for(let i=-11;i<=11;i++)detail.box(x+.045*i,.79,z,.009,.009,.56,tin);
  // Coiled boerewors and seared portions on the grate.
  const sausage=i=>[x-.244+(.04+.003*i)*Math.cos(.33*i),.818,z+(.04+.003*i)*Math.sin(.33*i)];
  for(let i=0;i<57;i++)detail.tube(sausage(i),sausage(i+1),.028,.028,i%4===2?0x673426:0xb0512a,7);
  for(let i=0;i<6;i++){
    const a=x+.137+.235*(i%2),b=z+(Math.floor(i/2)-1)*.157;
    detail.ell(a,.823,b,.099,.047,.071,0xb85629,7);
    for(let q=-1;q<=1;q++)detail.tube([a+q*.04-.015,.863,b-.04],[a+q*.04+.015,.862,b+.04],.005,.004,ash,4);
  }
}

function counter(m,d,rng){
  // Enamel pot and lid. Wire handles and condiment nozzles keep a clean silhouette.
  const x=-1.167,z=-.045;
  m.loft([[.859,.187,.187,x,z,.7],[.89,.201,.201,x,z],[1.1,.216,.216,x,z],[1.122,.221,.221,x,z]],0x2e4247,16);
  m.loft([[1.119,.224,.224,x,z],[1.148,.21,.21,x,z],[1.17,.101,.101,x,z],[1.17,.001,.001,x,z]],tin,16);
  m.ell(x,1.191,z,.039,.029,.039,ash);
  for(let s of [-1,1]){
    d.tube([x+.199*s,1.064,z],[x+.273*s,1.083,z],.019,.017,tin);
    d.box(x+.257*s,1.085,z,.064,.029,.106,ash);
  }
  for(const [j,col] of [0xc5361c,0xeea926,0x8c4830,0xe9dfb7].entries()){
    const x=.791+j*.13,z=.23+.056*Math.sin(j*4),h=1.09-rng()*.04;
    d.loft([[.863,.043,.043,x,z,.61],[.89,.05,.05,x,z],[h,.048,.048,x,z],[h+.029,.028,.028,x,z]],col);
    d.loft([[h+.029,.032,.032,x,z],[h+.044,.032,.032,x,z],[h+.046,.012,.012,x,z],[h+.086,.006,.006,x,z]],0xf5e4c7);
    d.loft([[.92,.051,.051,x,z],[.995,.05,.05,x,z]],white);
    d.box(x,.963,z+.052,.047,.024,.003,col);
  }
  for(let i=0;i<10;i++)d.box(1.03,.87+i*.027,-.149,.32,.024,.237,i%2?white:0xe0dac7);
  // Heaped magwinya in a steel tray.
  m.box(-.571,.881,.12,.636,.039,.412,tin);
  for(let i=0;i<3;i++)for(let j=0;j<4-i;j++)for(let k=0;k<3-i;k++){
    const x=-.571+(j-1.5+i*.5)*.148+rng()*.013,z=.126+(k-1+i*.5)*.137+rng()*.013;
    d.ell(x,.935+i*.085,z,.083+rng()*.009,.056,.074,[0xc9772c,0xeea545,0xd5872e][Math.floor(rng()*3)],8);
  }
  // Bread quarters filled with polony, lettuce, cheese, chips and a vienna.
  m.box(.199,.877,.128,.835,.031,.379,tin);
  for(let i=0;i<4;i++){
    const x=-.089+.196*i,z=.124+.026*Math.sin(i*2);
    d.box(x,.958,z,.17,.135,.168,0xd99141);
    d.box(x,.978,z+.009,.157,.107,.164,0xfce4ac);
    d.box(x,1.036,z,.164,.016,.183,0xad4433);
    d.box(x,1.047,z,.174,.01,.188,0xffb41f);
    for(let k=0;k<5;k++)d.ell(x+.16*(rng()-.5),1.055,z+.154*(rng()-.5),.04,.021,.038,0x72963b,5);
    for(let k=0;k<15;k++){
      const b=x+.128*(rng()-.5),a=z+.124*(rng()-.5);
      d.tube([b,1.052,a],[b+.073*(rng()-.5),1.13+.053*rng(),a+.058*(rng()-.5)],.012,.009,k%3?0xffc458:0xe18f2e,4);
    }
    d.tube([x-.08,1.14,z-.024],[x+.088,1.168,z+.033],.018,.018,0xbd4b2b);
  }
  // Stack of take-away crates beside the table.
  for(let i=0;i<3;i++){
    const x=1.864,y=.017+.284*i,z=-.38;
    const col=i===2?0xa1392a:0x23684e;
    m.box(x,y+.124,z,.492,.241,.45,col);
    m.box(x,y+.245,z,.505,.041,.462,col);
    for(let k=-2;k<=2;k++)d.box(x+.11*k,y+.123,z,.017,.24,.464,col);
    for(let s of [-1,1])d.box(x,y+.178,z+s*.226,.144,.061,.007,ash);
    if(i===2)for(let j=-2;j<=2;j++)for(let k=-1;k<=1;k++)d.ell(x+j*.089,y+.281,z+k*.115,.057,.056,.061,k===0?0xec8d22:0xde6d20,6);
  }
}

function cloudTexture(){
  const rng=mix(481);
  return canvas(128,128,(c)=>{
    for(let n=0;n<24;n++){
      const x=36+rng()*56,y=36+rng()*56,r=14+rng()*20;
      const g=c.createRadialGradient(x,y,1,x,y,r);
      g.addColorStop(0,'rgba(233,232,228,.31)');
      g.addColorStop(.51,'rgba(224,224,225,.17)');
      g.addColorStop(1,'rgba(201,208,221,0)');
      c.fillStyle=g;c.fillRect(0,0,128,128);
    }
  });
}

// A whole plume is one transparent mesh in WebGL. The software rasterizer
// reads opacity per draw, so it keeps four separate, lower-cost quads.
function smokeBatch(count,source,map){
  const geometry=new T.BufferGeometry(),uv=[],index=[];
  for(let i=0;i<count;i++){
    uv.push(...source.attributes.uv.array);
    for(const k of source.index.array)index.push(i*4+k);
  }
  const pos=new T.BufferAttribute(new Float32Array(count*12),3).setUsage(T.DynamicDrawUsage);
  const col=new T.BufferAttribute(new Float32Array(count*16).fill(1),4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',pos);
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',col);geometry.setIndex(index);
  geometry.boundingSphere=new T.Sphere(new T.Vector3(-2.88,2.2,.47),2.87);
  const material=new T.MeshBasicMaterial({transparent:true,map,side:T.DoubleSide,vertexColors:true,depthWrite:false});
  material.forceSinglePass=true;
  const mesh=new T.Mesh(geometry,material),point=new T.Vector3();
  const update=puffs=>{
    for(let i=0;i<count;i++){
      const puff=puffs[i];
      puff.updateMatrix();
      for(let k=0;k<4;k++){
        point.fromBufferAttribute(source.attributes.position,k).applyMatrix4(puff.matrix);
        pos.setXYZ(i*4+k,point.x,point.y,point.z);col.setW(i*4+k,puff.userData.alpha);
      }
    }
    pos.needsUpdate=true;col.needsUpdate=true;
  };
  return {mesh,update};
}

export function foodStalls(scene,cpu=false){
  const life=createLife(9865,cpu);
  const finish=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const weathered=cpu?finish:new T.MeshLambertMaterial({map:wearMap(),vertexColors:true,side:T.DoubleSide});
  const light=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const chimney=cloudTexture(),smokeQuad=new T.PlaneGeometry(1,1);
  const contactPlane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const shadow=new T.MeshBasicMaterial({map:ambientMap(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  // The string lights cast a soft amber pool on the pavement. These use
  // the same fading daylight value as the scene without extra light passes.
  const pool=new T.MeshBasicMaterial({map:canvas(96,96,c=>{
    const g=c.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,'rgba(255,177,89,.16)');
    g.addColorStop(.54,'rgba(246,156,72,.069)');
    g.addColorStop(1,'rgba(241,135,65,0)');
    c.fillStyle=g;c.fillRect(0,0,96,96);
  }),transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const paints=[],litSurfaces=new Set([finish,weathered]);
  const boardMap=paintSign('',0x18282a,0xd89e44,true);
  const queue=[[5,12],[0,19],[9,11],[22,4]];
  const shops=stalls.map(([x,z,label,special,base,trim,seller],index)=>{
    const rng=mix(732+index),group=new T.Group();
    group.position.set(x,.146,z);
    const detail=new T.Group(),crowd=new T.Group();
    for(const [a,b,w,h] of [[0,.02,4.14,1.95],[-2.22,.35,1.96,1.17],[1.865,-.38,1.29,.923],[2.126,1.24,1.28,.667]]){
      const shade=new T.Mesh(contactPlane,shadow);
      shade.position.set(a,.01,b);shade.scale.set(w,1,h);group.add(shade);
    }
    if(!cpu){
      const halo=new T.Mesh(contactPlane,pool);
      halo.position.set(-.29,.005,.46);halo.scale.set(6.06,1,4.37);
      detail.add(halo);
    }
    const m=model(),d=model(),hot=model();
    const carriage=index===0;
    if(carriage)breeCarriage(m,d,base,trim);
    else gazebo(m,base,trim);
    braai(m,d,hot,rng);
    counter(m,d,rng);

    // Slung cable and small warm bulbs under the eaves.
    const socket=k=>[(k-4)*.388,2.038-.135*Math.sin(k*Math.PI/8),.912];
    for(let k=0;k<=8;k++){
      const point=socket(k),[a,b,c]=point;
      if(k<8)d.tube(point,socket(k+1),.006,.006,ash,4);
      d.box(a,b-.024,c,.033,.052,.033,ash);
      hot.ell(a,b-.07,c,.032,.043,.032,0xffd380,6);
    }
    function panel(map,w,h,x,y,z,yaw=0){
      const mat=new T.MeshLambertMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.13});
      paints.push(mat);
      const plane=new T.Mesh(new T.PlaneGeometry(w,h),mat);
      plane.position.set(x,y,z);plane.rotation.y=yaw;plane.receiveShadow=true;
      group.add(plane);return plane;
    }
    panel(paintSign(label,base,trim),3.34,.486,0,2.244,carriage?1.167:1.158);
    panel(paintSign(special,base,trim),2.3,.422,-1.682,2.25,0,-Math.PI*.5);
    // Menu on a hinged A-frame angled towards vehicles approaching the rank.
    const board=panel(boardMap,.791,1.033,2.117,.722,1.259,-.652);
    board.rotateX(-.145);
    const b=model();
    b.box(0,0,-.029,.869,1.115,.042,wood);
    for(let s of [-1,1]){
      b.box(0,s*.531,0,.868,.04,.039,wood);
      b.box(s*.411,-.086,0,.045,1.28,.047,wood);
      b.tube([s*.392,.535,-.065],[s*.392,-.664,-.41],.029,.029,wood,4);
      b.tube([s*.392,-.112,0],[s*.392,-.112,-.254],.005,.005,tin,4);
    }
    board.add(b.mesh(finish));
    // Handlers face the street, customers lean towards the counter.
    const cook=life.cook(seller);cook.position.set(-.41,-.002,-.522);crowd.add(cook);
    if(index!==1){
      const chef=life.cook([14,11,23,16][index],true);
      chef.position.set(-2.184,-.002,-.195);chef.rotation.y=.085;crowd.add(chef);
    }
    const customer=life.person(queue[index][0]);
    customer.position.set(-.664,-.002,.978);customer.rotation.y=Math.PI-.236;crowd.add(customer);
    const friend=life.person(queue[index][1]);
    friend.position.set(.727,-.002,.825);friend.rotation.y=-Math.PI+.326;
    crowd.add(friend);
    crowd.traverse(o=>{if(o.material?.isMeshLambertMaterial)litSurfaces.add(o.material)});
    const solids=m.mesh(weathered),food=d.mesh(finish),lit=hot.mesh(light);
    if(!cpu)surfaceUV(solids.geometry);
    food.castShadow=false;lit.castShadow=false;lit.receiveShadow=false;
    group.add(solids,lit,detail,crowd);detail.add(food);
    group.traverse(o=>{if(o.isMesh)o.layers.enable(1)});
    const count=cpu?4:9;
    const batch=cpu?null:smokeBatch(count,smokeQuad,chimney);
    if(batch)detail.add(batch.mesh);
    const plumes=Array.from({length:count},()=>{
      const puff=cpu?new T.Mesh(smokeQuad,new T.MeshBasicMaterial({
        map:chimney,transparent:true,depthWrite:false,side:T.DoubleSide
      })):new T.Object3D();
      puff.rotation.order='YXZ';
      if(cpu)detail.add(puff);
      return puff;
    });
    group.visible=false;scene.add(group);
    return {group,detail,crowd,plumes,batch};
  });

  // Animation is local to each stand. No smoke or skinning at a distance.
  const origin={x:0,z:0};
  let lastTime=-1;
  return game=>{
    const t=game.time,p=game.walker||game.p;
    let active=false;
    for(const [i,{group,detail,crowd,plumes,batch}] of shops.entries()){
      const dx=group.position.x-p.x,dz=group.position.z-p.z;
      const dist=dx*dx+dz*dz;
      group.visible=dist<(cpu?58:110)**2;
      crowd.visible=dist<(cpu?23:51)**2;
      detail.visible=dist<(cpu?22:42)**2;
      if(crowd.visible)active=true;
      if(!detail.visible)continue;
      for(let j=0;j<plumes.length;j++){
        const puff=plumes[j],u=(t*.367+j/plumes.length+.231*i)%1;
        const diameter=.49+1.44*u;
        puff.position.set(-2.29-1.034*u**1.25+.134*Math.sin(2.8*j+4*u),.879+2.51*u,.34+.237*u+.083*Math.sin(1.7*j+2*u));
        puff.scale.set(diameter,diameter*1.25,1);
        puff.rotation.set(.08,Math.atan2(-dx+2.23,-dz-.34),u*1.7+j*4.879);
        const alpha=(cpu?.442:.229)*Math.sin(Math.sqrt(u)*Math.PI);
        if(cpu)puff.material.opacity=alpha;
        else puff.userData.alpha=alpha;
      }
      batch?.update(plumes);
    }
    if(active&&t!==lastTime){life.update(t,origin);lastTime=t}
    light.color.setScalar(.93+2.45*night.value);
    for(const material of litSurfaces){
      const k=night.value;
      material.color.setRGB(1+2.44*k,1+1.05*k,1+.08*k);
    }
    pool.opacity=night.value;
    for(const paint of paints)paint.emissiveIntensity=.129+.27*night.value;
  };
}
