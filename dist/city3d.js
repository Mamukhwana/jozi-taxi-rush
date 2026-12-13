// Street elevations of central Joburg. Envelopes and mapped POIs are in
// city3d-data.js. Details between them are an interpretation for the game.
import * as THREE from './three.module.js';
import {night} from './time.js';
import {stripLight} from './glazing.js';
import {footprints,places} from './city3d-data.js';

const ivory=0xded8c9,cream=0xece5d4,slate=0x51575b,coal=0x292f35,stone=0xbaae97,glass=0x36424a;
const colors={
  'KFC':['#b92229'],'McDonald’s':['#322d29','#ffca24'],'Absa Bank ATM':['#b91a33'],
  'FNB':['#007e83','#ffcb5d'],'Capitec Bank':['#126294'],'African Bank':['#223385'],
  'PEP':['#1664a2','#fee455'],'PEP Home':['#0869ab','#ffe977'],'Usave':['#e8d129','#173b89'],
  'Akhona Furnishers':['#ebc348','#213f8b'],'Akhona':['#ebc348','#213f8b'],
  'Russells':['#c82427'],'Bradlows':['#8c1827'],'Sheet Street':['#44444b'],'Ackermans':['#38853e'],
  'Studio 88':['#1b2429'],'Chicken Licken':['#c53422','#fed75a'],'Vector College':['#293f74','#ffc652'],
  'Jeppe Education Centre':['#1b4690'],'FNB  •  BANKCITY':['#007c7b','#ffe3af'],
  'Rand Inn Hotel':['#763d33','#f0d3aa'],'ESSENBY HOUSE':['#6c1922'],
  'VUSELELA    PLACE':['#eae6de','#163f93'],'LISTER  MEDICAL  CENTRE':['#12758b'],
  'Spar Lister Pharmacy':['#227347'],'MARBLE TOWERS':['#dbd9d1','#515055'],
  'METRO MALL':['#a44632','#f6e8d5'],'PARK STATION':['#243b57','#f3e6cc'],
  'HOTPOINT HOUSE':['#e2ddcc','#333537'],'PETERHOUSE':['#32414a','#e5dfc8'],
  'JEPPE HOUSE':['#393a40','#e8d5b6'],'JOHANNESBURG ROADS AGENCY':['#1f272d','#ffd03e'],
  'KINE  CENTRE':['#831c2a'],'ST MARY’S CATHEDRAL':['#544138','#ecdcaf'],
};
function lettering(){
  // Shared 64 fascias and four 512 px architectural materials. Avoid a
  // draw call or downloaded bitmap per sign.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=2048;
  const c=canvas.getContext('2d'),cache=new Map();
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
  let seed=13671;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let t=0;t<4;t++){
    c.save();c.translate(t*512,1536);
    const bw=[54,126,252,124][t],bh=[19,62,124,62][t],base=['#a04d32','#c5bdaa','#726e6a','#ded9d0'][t];
    c.fillStyle=['#c08865','#888175','#514e4c','#968e84'][t];c.fillRect(0,0,512,512);
    c.beginPath();c.rect(0,0,512,512);c.clip();
    for(let j=0;j<512/bh;j++)for(let i=-1;i<512/bw;i++){
      const x=i*bw+(t?0:j%2*bw/2),y=j*bh;
      c.fillStyle=base;c.fillRect(x,y,bw-1,bh-1);
      c.fillStyle='rgba(30,20,21,'+random()*(t?.065:.19)+')';c.fillRect(x,y,bw-1,bh-1);
      c.fillStyle='#fff6de48';c.fillRect(x,y,bw-1,1);
    }
    const data=c.getImageData(t*512,1536,512,512);
    for(let k=0;k<data.data.length;k+=4){
      const value=(random()+random()-1)*(t===0?23:14);
      for(let i=k;i<k+3;i++)data.data[i]+=value;
    }
    c.putImageData(data,t*512,1536);c.restore();
  }
  function card(label){
    if(cache.has(label))return cache.get(label);
    const n=cache.size;
    if(n>=64)return;
    const u=(n%4)*512,v=(n>>2)*96;
    const [base,ink='#fffbf2']=colors[label]||['#22282d'];
    c.save();c.translate(u,v);
    c.fillStyle=base;c.fillRect(0,0,512,96);
    const shade=c.createLinearGradient(0,0,0,96);
    shade.addColorStop(0,'#02091888');shade.addColorStop(.1,'#0507151f');shade.addColorStop(.58,'#fbefdf17');shade.addColorStop(1,'#382b2538');
    c.fillStyle=shade;c.fillRect(0,0,512,96);
    c.fillStyle='#fff3d92f';c.fillRect(0,4,512,1);c.fillRect(0,90,512,1);
    const vuse=label==='VUSELELA    PLACE',short=label.length<5;
    c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';
    c.font=(label==='KFC'?'italic bold 78px Georgia':(short?'900 76px':label.length<14?'bold 62px':'bold 52px')+' Arial, sans-serif');
    c.shadowColor='#0d090660';c.shadowBlur=1.7;c.shadowOffsetY=2;
    if(vuse){
      c.fillText('VUSELELA',142,50,232);c.fillText('PLACE',405,50,167);
      c.strokeStyle='#9c1829';c.lineWidth=6;c.beginPath();c.arc(288,48,26,0,Math.PI*2);c.stroke();
      c.beginPath();c.arc(288,48,15,0,Math.PI*1.6);c.stroke();
    } else c.fillText(label,256,50,460);
    c.restore();map.needsUpdate=true;
    const coords=[u,v,512,96];cache.set(label,coords);return coords;
  }
  const material=new THREE.MeshLambertMaterial({vertexColors:true,map});
  material.userData.cityLetters=true;
  material.onBeforeCompile=shader=>{
    shader.uniforms.jhbNight=night;
    shader.fragmentShader='uniform float jhbNight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      // Atlas bottom quarter is stonework. Only lettering and painted
      // storefront fascias above it catch the diffuse backlight.
      if(vMapUv.y>.25){
        float brightInk=smoothstep(.33,.93,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)));
        outgoingLight+=diffuseColor.rgb*vec3(1.,.96,.86)*mix(.056+.244*brightInk,.71+1.26*brightInk,jhbNight);
      }
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey=()=> 'jhb-building-letters';
  return {material,card};
}

export function createCBD(Batch,wall,print,solid,shopHardware){
  const atlas=lettering();
  const index=new Map(footprints.map(f=>[f[0],f]));
  return function district(out,x,z,w,d){
    const labels=new Batch(atlas.material),windows=new Batch(wall),retail=new Batch(print),
          forms=new Batch(solid),detail=new Batch(solid);
    const near=places.filter(([,name,px,pz])=>Math.abs(px-x)<w/2+12&&Math.abs(pz-z)<d/2+12);
    const measured=footprints.filter(([,name,l,r,t,b,h,s])=>(h||s)&&r>x-w/2&&l<x+w/2&&b>z-d/2&&t<z+d/2);
    const used=new Set(),names=new Set();
    // Snap mapped units to the closest outside wall of this straightened block.
    const outlets=near.map(([id,name,px,pz])=>{
      const dx=px-x,dz=pz-z,s=w/2-Math.abs(dx)<d/2-Math.abs(dz)?(dx>0?1:3):(dz>0?2:0);
      return {name:name.replace("'","’"),s,p:[-dx,-dz,dx,dz][s]};
    });
    function address(a,b,span,side){
      let best=span*.75+.35,result=null;
      const offset=a.nz*a.x-a.nx*a.z;
      for(const item of outlets){
        if(used.has(item.name)||item.s!==side)continue;
        const delta=Math.abs(item.p-(offset+b+span/2));
        if(delta<best){best=delta;result=item.name;}
      }
      return result;
    }
    function fascia(name,left,y,depth,bw,h){
      const uv=atlas.card(name);if(!uv)return;
      labels.panel(left,y,depth,bw,h,0xffffff,...uv);
      used.add(name);
    }
    function shop(a,pos,y,span,h,side){
      const match=address(a,pos,span,side);if(!match)return;
      labels.basis(a.x,a.z,a.nx,a.nz);
      fascia(match,pos+.01,y,.097,span-.02,h);
    }
    function height(cx,cz){
      const p=measured.find(([,name,l,r,t,b])=>x+cx>=l&&x+cx<=r&&z+cz>=t&&z+cz<=b);
      if(!p)return;
      return p[6]||p[7]*3.45+1;
    }
    function finish(){
      const sign=labels.mesh(out,false);
      if(names.size){
        windows.mesh(out);forms.mesh(out);
        const lower=retail.mesh(out,false),ornament=detail.mesh(out,false);
        out.userData.landmarks=[...names];
        out.userData.lod=metres=>{
          if(ornament)ornament.visible=metres<170;
          if(lower)lower.visible=metres<295;
          if(sign)sign.visible=metres<395;
        };
      }else if(sign){
        const original=out.userData.lod;
        out.userData.lod=metres=>{original(metres);sign.visible=metres<220;};
      }
    }
    function basis(cx,cz,nx=0,nz=1){
      for(const b of [forms,windows,labels,retail,detail])b.basis(cx,cz,nx,nz);
    }
    function sides(cx,cz,bw,bd,f){
      for(let s=0;s<4;s++){
        const nx=[0,1,0,-1][s],nz=[-1,0,1,0][s],span=nx?bd:bw;
        basis(cx+nx*bw/2,cz+nz*bd/2,nx,nz);
        f(span,-span/2,s);
      }
      basis(0,0);
    }
    function slab(cx,cz,bw,bd,y,h,tint){
      basis(0,0);forms.box(cx-bw/2,y,cz+bd/2,bw,h,bd,tint,true,true);
    }
    function batten(left,y,depth,bw,h,projection,tint){
      forms.box(left,y,depth,bw,h,projection,tint,true);
    }
    function wallTile(left,y,depth,bw,h,material=1,tint=0xffffff){
      const step=material===0?6:12;
      for(let t=0;t<h;t+=step)for(let j=0;j<bw;j+=step){
        const a=Math.min(step,bw-j),b=Math.min(step,h-t);
        labels.panel(left+j,y+t,depth,a,b,tint,material*512,1536,512*a/step,512*b/step,.83,1);
      }
    }
    function grid(left,y,depth,bw,h,style,bays,floors,tint=0xffffff){
      const ux=bw/bays,uy=h/floors;
      for(let k=0;k<floors;k+=4)for(let j=0;j<bays;j+=4){
        const a=Math.min(4,bays-j),b=Math.min(4,floors-k);
        windows.panel(left+j*ux,y+k*uy,depth,a*ux,b*uy,tint,style%4*512,(style>>2)*512,a*128,b*128,.82,1);
      }
    }
    function storefront(span,left,s,base=4.8,overrides={},tint=stone,projection=1.9){
      const n=Math.max(2,Math.round(span/8.7)),unit=span/n,y=base-1.46;
      for(const name of Object.values(overrides))if(name)used.add(name);
      forms.panel(left,0,-.51,span,base,coal);
      for(let i=0;i<n;i++){
        const shopNo=(s*7+i*5+Math.floor(x+z+300))%24,u=shopNo%4*512,v=(shopNo>>2)*256;
        const pos=left+i*unit;
        const name=Object.hasOwn(overrides,i)?overrides[i]:address(retail,pos,unit,s);
        retail.panel(pos,.09,-.43,unit,y-.09,0xf4efe9,u,v+84,512,172,.74,.98);
        if(name==='')forms.panel(pos,y,.075,unit,base-y,tint);
        else if(name)fascia(name,pos,y,.075,unit,base-y);
        else retail.panel(pos,y,.075,unit,base-y,0xffffff,u,v,512,84,.9,1);
        detail.box(pos+.12,0,-.06,unit-.24,.14,.43,0x7d756c);
        detail.box(pos+.03,.09,-.37,unit-.06,.14,.1,slate);
        detail.box(pos+.04,y-.15,-.27,unit-.08,.16,.18,0x534e46,true);
        shopHardware(detail,pos,y,unit,-.43,shopNo);
        batten(pos-.095,0,.135,.23,base,.64,tint);
      }
      if(projection>0){
        batten(left,y-.12,projection,span,.16,projection+.45,tint);
        detail.panel(left,y-.112,projection+.013,span,.055,slate);
        for(let i=0;i<n;i++){
          const a=left+(i+.5)*unit;
          detail.box(a-1.07,y-.195,projection*.8,2.14,.095,.28,slate,true);
          detail.panel(a-1,y-.185,projection*.8+.02,2,.062,stripLight);
          detail.cap(a-1,y-.199,projection*.8-.015,2,.24,stripLight,false);
        }
      }
      batten(left,base-.09,.21,span,.15,.71,tint);
    }
    function podium(h=4.8,fill=()=>({}),tint=stone){
      sides(0,0,w,d,(span,l,s)=>storefront(span,l,s,h,fill(s),tint));
      forms.cap(-w/2,h,d/2,w,d,0x827a6d);
    }
    function tower(cx,cz,bw,bd,base,top,floors,style,trim,mode='bands',tint=0xffffff){
      const h=top-base,f=h/floors;
      sides(cx,cz,bw,bd,(span,l,s)=>{
        const n=Math.max(2,Math.round(span/(mode==='fins'?2.48:3.1)));
        grid(l,base,0,span,h,style,n,floors,tint);
        if(mode==='fins'||mode==='deco'||mode==='stone'){
          const fin=mode==='fins'?.92:mode==='deco'?.41:.32;
          for(let i=0;i<=n;i++){
            const p=l+i*span/n;
            batten(p-fin/2,base,.38,fin,h,.54,trim);
            if(mode==='fins'){
              wallTile(p-fin/2,base,.395,fin,h,3);
              detail.box(p-fin/2-.035,base,.22,.06,h,.13,slate);
            }
          }
        }
        if(mode==='bands'||mode==='deco'||mode==='balcony'||mode==='glass'){
          for(let i=0;i<floors;i++){
            const y=base+i*f;
            if(mode==='glass')detail.panel(l,y,.018,span,.095,trim);
            else {
              const ext=mode==='balcony'?.98:.33;
              batten(l-ext,y,ext,span+ext*2,mode==='balcony'?.22:.34,ext+.1,trim);
              detail.panel(l-ext,y+.032,ext+.013,span+ext*2,.062,coal);
              if(mode==='balcony'){
                detail.box(l-ext,y+.94,ext,span+ext*2,.07,.09,trim,true);
                for(let j=0;j<=n;j++)detail.box(l-ext+j*(span+ext*2)/n,y+.19,ext,.072,.81,.092,trim);
              }
            }
          }
        }
        if(mode==='glass'){
          for(let j=1;j<n*2;j++)detail.panel(l+j*span/(n*2),base,.025,.064,h,trim);
        }else if(mode!=='fins'){
          for(const p of [l,l+span-.35])batten(p,base,.23,.35,h,.36,trim);
        }
      });
      slab(cx,cz,bw+.66,bd+.66,top,.52,trim);
      slab(cx,cz,bw*.46,bd*.47,top+.52,2.2,0x968e80);
      slab(cx,cz,bw*.46+.34,bd*.47+.34,top+2.72,.18,trim);
    }
    // Use the geographic footprint, clipped to the street setback.
    function plot(id){
      const [,name,l,r,t,b,h]=index.get(id);
      if(name)names.add(name);
      const xmin=Math.max(-w/2,l-x),xmax=Math.min(w/2,r-x),zmin=Math.max(-d/2,t-z),zmax=Math.min(d/2,b-z);
      return [(xmin+xmax)/2,(zmin+zmax)/2,xmax-xmin,zmax-zmin,h];
    }
    function mark(name,bw,y,bh,depth=.7,at=0,tint=coal){
      batten(at-bw/2-.12,y-.1,depth-.025,bw+.24,bh+.2,.56,tint);
      fascia(name,at-bw/2,y,depth,bw,bh);
    }
    function metro(){
      names.add('Metro Mall');
      sides(0,0,w,d,(span,l,s)=>{
        storefront(span,l,s,4.65,{},ivory,2.28);
        // The covered sidewalk sits under the deep cream lintel, below the
        // red face brick on the next level.
        batten(l-.13,4.63,.55,span+.26,2.42,.79,stone);
        wallTile(l,4.63,.57,span,2.4,3);
        const n=Math.round(span/5.4);
        for(let i=0;i<=n;i++){
          const p=l+i*span/n;
          batten(p-.21,0,2.28,.41,5,.48,ivory);
          detail.box(p-.26,0,2.32,.52,.55,.54,stone);
        }
        batten(l,6.93,.75,span,.22,.92,cream);
        wallTile(l,7.1,0,span,5.46,0);
        for(let i=0;i<n;i++){
          const p=l+(i+.5)*span/n;
          grid(p-1.2,7.7,.04,2.4,3.57,14,1,1);
          batten(p-1.34,7.55,.78,2.68,.19,.85,ivory);
          detail.box(p-.055,7.7,.13,.11,3.57,.13,slate);
          if(!(i%3))batten(p-.096,7.03,.37,.19,5.48,.45,ivory);
        }
        batten(l,12.47,.18,span,.89,.32,coal);
        for(let i=0;i<=n;i++)batten(l+i*span/n-.1,11.97,.38,.2,1.36,.47,slate);
        if(s===2||s===3)mark('METRO MALL',13,4.93,1.84,.86,0,ivory);
      });
      slab(0,0,w+2.36,d+2.36,13.28,.24,0x887f73);
      slab(0,0,w+1.96,d+1.96,13.53,.09,ivory);
      slab(-w*.2,0,w*.18,d*.7,13.6,.47,slate);
    }
    function vuselela(){
      const [tx,tz,bw,bd,h]=plot(761660836);
      podium(5,s=>s===0?{0:'Original Alberts',4:'',5:''}:{},ivory);
      tower(tx,tz-bd*.27,bw,bd*.46,5,h,16,3,ivory,'bands');
      tower(tx,tz+bd*.23,bw*.31,bd*.54,5,h,16,9,ivory,'stone');
      // Slim lift shaft rising above the roof parapet.
      slab(tx,tz+bd*.18,9,6,5,h-1,0xb1a694);
      tower(-23.4,8,20,48,5,21,5,10,0xa7816d,'bands');
      tower(10.2,23,47,20,5,26,6,1,stone,'deco');
      basis(0,-d/2,0,-1);mark('VUSELELA    PLACE',16.91,3.47,1.56,.62,8.5,ivory);
      for(const p of [.16,16.84])batten(p,0,.49,.43,4.94,.94,slate);
    }
    function usave(){
      names.add('Usave');used.add('Usave');
      podium(4.5,s=>s===2?{4:'Absa Bank ATM',5:'',6:''}:{},0xbbb392);
      sides(0,0,w,d,(span,l,s)=>{
        batten(l,4.54,.12,span,1.5,.34,0xe6d9bb);
        wallTile(l,4.57,.14,span,1.41,1);
        for(let i=0;i<8;i++)grid(l+(i+.17)*span/8,4.75,.17,span*.08,1.05,14,2,1);
        if(s===2)mark('Usave',16.96,3.27,2.52,.58,17,slate);
      });
      slab(0,0,w+.5,d+.5,6,.25,ivory);
      for(let j=-1;j<2;j++){
        slab(j*16,0,11,48,6.25,1.1,slate);
        slab(j*16,0,11.5,48.4,7.35,.24,0x858c89);
      }
    }
    function jeppe(){
      const [a,b,c,e,h]=plot(681559144),[g,m,n,o,h2]=plot(623468980);
      podium(4.75,s=>s===3?{2:'PEP',3:'',4:'',5:'Jeppe Education Centre'}:s===2?{0:'Studio 88',3:'',4:''}:{});
      tower(a,b,c,e,4.75,h,11,7,0xb8a692,'bands');
      tower(g,m,n,o,4.75,h2,11,12,0xb8ac9e,'bands');
      tower(26,3,15.6,59,4.75,23,5,6,0x8e7460,'stone');
      tower(2,-20.5,32,25,4.75,24,6,5,0xc4a47b,'deco');
      basis(-w/2,0,-1,0);mark('JEPPE HOUSE',16.7,3.35,1.45,.56,0);
      basis(0,d/2);mark('ESSENBY HOUSE',16.92,3.32,1.56,.56,0);
    }
    function peterhouse(){
      names.add('Peterhouse');names.add('Hotpoint House');
      podium(4.8,s=>s===1?{4:'Akhona Furnishers'}:s===2?{1:'',2:'',5:'',6:''}:{});
      // The horizontal spandrels of the inter-war International Style corner.
      tower(16.6,21.5,34,23.4,4.8,32,8,3,0xe0dcca,'bands');
      tower(-17.6,18.6,32,29.4,4.8,30,7,1,ivory,'deco');
      tower(20.3,-11.9,26,42,4.8,23.5,6,10,0x985b45,'bands');
      tower(-13,-16.4,40,33.5,4.8,19,4,9,0xc4b29a,'stone');
      basis(0,d/2);
      mark('HOTPOINT HOUSE',16.95,3.39,1.55,.69,17,ivory);
      mark('PETERHOUSE',16.95,3.39,1.55,.69,-17,stone);
    }
    function lister(){
      names.add('Lister Building');
      podium(5,s=>s===2?{4:'KFC',6:'McDonald’s'}:s===1?{1:'Spar Lister Pharmacy',2:'Lancet Laboratories'}:{});
      tower(-17.1,-13.2,32.5,39.5,5,32.5,8,1,0xc2b08b,'bands');
      tower(17.9,-16.9,31.7,32.5,5,12,2,10,0xac6048,'stone');
      // Long weathered projecting sunshades, with an ochre screen at the
      // edge of every floor, distinctive above the green shop cornice.
      tower(9.4,16.2,44.6,31.1,8.1,64.2,16,7,0x9e7d57,'balcony',0xf2debe);
      tower(-24.9,20.8,17.1,24.1,5,23,5,12,0xaba08b,'bands');
      slab(10.23,16.1,47.6,34.7,5,3.1,0x617d4a);
      for(const side of [1,2]){
        if(side===2)basis(10.23,d/2);else basis(w/2,16.1,1,0);
        const span=side===2?47.6:34.7;
        for(let i=0;i<span;i+=.62)detail.box(i-span/2,5,.11,.082,2.8,.19,0x98ac62);
        batten(-span/2,7.97,1.22,span,.35,1.48,slate);
        mark('LISTER  MEDICAL  CENTRE',19,5.38,1.98,.64,0,ivory);
      }
    }
    function sun(){
      const [tx,tz,bw,bd,h]=plot(760394322);
      podium(4.6);
      tower(0,0,w-.2,d-.2,4.6,11.8,2,14,0x857969,'bands');
      tower(tx,tz,bw,bd,12.3,h-5,37,2,0x546e79,'glass',0xb3def0);
      slab(tx,tz,bw+1,bd+1,h-5,4.4,0xe2dcca);
      slab(tx,tz,bw*.71,bd*.68,h-.6,3.25,ivory);
      // The second hotel tower is set back on the same podium, behind the
      // main curtain wall when seen from the taxi rank.
      tower(19.8,19.6,24,24,12.3,68,18,8,0x53727a,'glass',0xb4e4ed);
      slab(19.8,19.6,24.8,24.8,68,3.4,cream);
    }
    function carpark(cx,cz,bw,bd,base,levels){
      const h=levels*3.22;
      slab(cx,cz,bw,bd,base,h,0x232934);
      sides(cx,cz,bw,bd,(span,l)=>{
        for(let j=0;j<levels;j++){
          batten(l-.28,base+j*3.22,.28,span+.56,1.93,.51,ivory);
          wallTile(l,base+j*3.22,.294,span,1.89,3);
        }
        for(let i=1;i<span/6;i++)detail.box(l+i*6,base,.08,.23,h,.11,slate);
      });
      slab(cx,cz,bw+.57,bd+.57,base+h,.6,ivory);
    }
    function marble(){
      names.add('Marble Towers');
      podium(5.2);
      if(z>190){carpark(3.5,0,59,d-.35,5.2,8);return;}
      carpark(0,-18.7,w-.2,29,5.2,7);
      tower(2,14.7,51.8,36.9,5.2,157,32,14,0xe3dfd7,'fins',0xa5adc4);
      slab(2,14.7,40,29,157.5,7.55,0xe1ded5);
      slab(2,14.7,28,21,165,.43,0xa4a195);
      basis(0,-d/2,0,-1);
      mark('MARBLE TOWERS',21.4,4.96,2.26,.57,1,ivory);
      basis(-w/2,0,-1,0);mark('MARBLE TOWERS',18,3.88,1.68,.66,-16,ivory);
    }
    function bank(){
      names.add('FNB BankCity');
      const floors=8,top=32.8;
      sides(0,0,w,d,(span,l,s)=>{
        const arch=span*.19,radius=arch/2;
        const n=Math.round(span/3.8),bay=span/n;
        forms.panel(l,0,-.14,span,top,0xa59787);
        wallTile(l,0,0,span,10,2);
        wallTile(l,10,0,span,top-10,1);
        for(let i=0;i<n;i++){
          let p=l+(i+.5)*bay;
          for(let k=0;k<floors;k++){
            if(k<3&&Math.abs(p)<radius+1.65)continue;
            const bw=k===0?bay*.78:bay*.5,y=k?5.35+(k-1)*3.72:.27,bh=k===0?4.23:2.28;
            if(k===0){
              const name=address(retail,p-bw/2,bw,s);
              grid(p-bw/2,y,.027,bw,bh,14,1,1,0x87979b);
              if(name)mark(name,bay*.93,3.84,.92,.47,p);
            }else grid(p-bw/2,y,.027,bw,bh,8,1,1,0x969b98);
            detail.box(p-bw/2-.11,y-.17,.39,bw+.22,.14,.4,k<2?0x908b82:cream,true);
            if(k>0)for(const offset of [-bw/2-.12,bw/2])detail.panel(p+offset,y,.09,.12,bh,ivory);
          }
          if(i%4===0&&Math.abs(p)>radius+1.5)batten(p-bay/2-.18,9.73,.31,.36,top-10,.45,0xc7baa2);
        }
        batten(l,9.82,.59,span,.41,.76,ivory);
        batten(l,top-.73,.62,span,.74,.76,stone);
        // Stone ring around the glazed double-height arch.
        const cy=6.29;
        grid(-radius,0,.63,arch,cy,14,5,2,0xa3a7ad);
        for(let j=0;j<20;j++){
          const v=j/20*Math.PI,u=(j+1)/20*Math.PI;
          const pt=(a,r,z)=>[Math.cos(a)*r,cy+Math.sin(a)*r,z];
          forms.q(pt(v,0,.636),pt(v,radius,.636),pt(u,radius,.636),pt(u,0,.636),0,0,1,glass);
          forms.q(pt(v,radius,.72),pt(v,radius+.84,.72),pt(u,radius+.84,.72),pt(u,radius,.72),0,0,1,j%2?ivory:stone);
        }
        for(const p of [-radius-.85,radius])batten(p,0,.74,.85,cy,.88,ivory);
        for(let j=-3;j<=3;j++){
          const p=j*arch/8;
          batten(p-.055,0,.68,.115,cy+Math.sqrt(radius**2-p**2),.1,0x2c353d);
        }
        batten(-radius-.8,4.23,1.98,arch+1.6,.31,2.25,0x484f4e);
        if((z<190?s===0:s===2)||s===(x<335?3:1))mark('FNB  •  BANKCITY',10.1,4.69,1.59,.93,0,0x918b80);
      });
      slab(0,0,w+.85,d+.85,top,.44,0x8b8074);
      slab(0,0,w*.6,d*.65,top+.44,2.52,stone);
    }
    function firstPlace(){
      names.add('5 First Place');names.add('Johannesburg Roads Agency');
      podium(4.7);
      tower(-10.9,0,20.7,d-.72,4.7,52,14,3,0xb7b4aa,'bands');
      tower(10.95,0,21,d-.3,4.7,41,10,1,0xc9bea3,'stone');
      basis(0,-d/2,0,-1);
      mark('JOHANNESBURG ROADS AGENCY',17,3.45,1.62,.64,10.7);
      mark('FNB  •  BANKCITY',9.6,3.45,1.62,.69,-11.1);
    }
    // Classical and civic buildings share dressed-stone bays, keystones,
    // arcades and drums. All surfaces are indexed into the block meshes.
    function drum(cx,cz,y,h,r,rt,col,n=14){
      for(let i=0;i<n;i++){
        const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2,m=(a+b)*.5,
              slope=(r-rt)/h,len=Math.hypot(1,slope);
        const pt=(theta,R,H)=>[cx+Math.sin(theta)*R,H,cz+Math.cos(theta)*R];
        forms.q(pt(a,r,y),pt(b,r,y),pt(b,rt,y+h),pt(a,rt,y+h),
          Math.sin(m)/len,slope/len,Math.cos(m)/len,col);
      }
    }
    function dome(cx,cz,y,r,tint){
      for(let j=0;j<7;j++){
        const a=j*Math.PI/14,b=(j+1)*Math.PI/14;
        drum(cx,cz,y+r*Math.sin(a),r*(Math.sin(b)-Math.sin(a)),r*Math.cos(a),r*Math.cos(b),tint,20);
      }
    }
    function arch(cx,y,z,bw,h,tone=ivory,bronze=0x2e3334){
      const r=bw/2,t=y+h-r,ring=Math.max(.16,r*.16);
      grid(cx-r,y,z,bw,h-r,14,2,2,0x97979a);
      for(let j=0;j<14;j++){
        const a=j/14*Math.PI,b=(j+1)/14*Math.PI;
        const pt=(u,R,dep)=>[cx+Math.cos(u)*R,t+Math.sin(u)*R,dep];
        forms.q(pt(a,0,z),pt(a,r,z),pt(b,r,z),pt(b,0,z),0,0,1,bronze);
        forms.q(pt(a,r,z+.16),pt(a,r+ring,z+.16),pt(b,r+ring,z+.16),pt(b,r,z+.16),0,0,1,j%3?tone:0xc4b9a5);
      }
      for(const a of [cx-r-ring,cx+r])batten(a,y,z+.16,ring,h-r,.19,tone);
      batten(cx-ring*.6,y+h-ring*.24,z+.26,ring*1.2,ring*1.6,.34,tone);
      for(let j=-1;j<2;j++)detail.box(cx+j*bw*.267-.05,y,z+.085,.1,h-r,.105,0x615f5a);
    }
    function colonnade(count,span,y,h,dep){
      for(let i=0;i<count;i++){
        const a=-span/2+i*span/(count-1);
        drum(a,dep,y,1.2,.94,.9,stone,10);
        drum(a,dep,y+1.2,.35,.92,.73,cream,10);
        drum(a,dep,y+1.55,h-2.5,.72,.58,ivory,10);
        drum(a,dep,y+h-.95,.37,.58,.91,cream,10);
        batten(a-.96,y+h-.58,dep+.96,1.92,.58,1.92,stone);
      }
    }
    function civicBody(cx,cz,bw,bd,h,mat=1,tint=stone,levels=3){
      slab(cx,cz,bw,bd,0,h,tint);
      sides(cx,cz,bw,bd,(span,l,s)=>{
        wallTile(l,0,.018,span,h,mat);
        const n=Math.round(span/4.6),u=span/n,hf=(h-3)/levels;
        for(let i=0;i<n;i++){
          const a=l+(i+.5)*u;
          for(let k=0;k<levels;k++){
            const y=1.1+k*hf;
            grid(a-u*.22,y,.05,u*.44,hf*.67,1,1,1,0xc7bca8);
            detail.box(a-u*.26,y-.17,.31,u*.52,.19,.32,ivory,true);
          }
          if(i%3===0)batten(a-u*.5,0,.29,.52,h-.9,.36,tint);
        }
        batten(l,0,.33,span,.85,.53,0x938772);
        batten(l,h*.52,.39,span,.42,.56,tint);
        batten(l,h-1.53,.45,span,.42,.59,ivory);
        batten(l,h-.68,.88,span,.65,1.05,tint);
      });
      slab(cx,cz,bw+.8,bd+.8,h,.51,0x785d48);
    }
    function cityHall(){
      names.add('Johannesburg City Hall');
      if(x>525){
        civicBody(-10,0,47,63,20);
        civicBody(16,0,19,33,16);
        return;
      }
      civicBody(4.3,0,57.5,63.6,22,1,0xcdc0a6,4);
      for(const s of [-1,1])civicBody(-25,s*26.5,9.4,10.6,23);
      const tx=-18.1;
      slab(tx,0,15.8,16.8,0,31,ivory);
      slab(tx,0,17.3,18.1,30.5,1.02,stone);
      sides(tx,0,15,16,(span,l)=>{
        for(let i=0;i<4;i++){
          batten(l+i*span/3-.57,31.5,.52,1.15,9.6,1.28,cream);
          if(i<3)grid(l+(i+.5)*span/3-1.61,31.55,-.52,3.22,9.5,1,1,2,0x8f8875);
        }
        for(let i=0;i<7;i++)batten(l,22+i*1.14,.7,span,.18,.31,0xb5a48a);
      });
      slab(tx,0,17.4,18.2,41,1.25,stone);
      drum(tx,0,42.25,3.65,7.5,7.3,ivory,16);
      drum(tx,0,45.9,.55,7.32,7.54,stone,16);
      dome(tx,0,46.45,7.43,0x80988b);
      drum(tx,0,53.88,2.8,.47,.17,0xa28b54,8);
      basis(-24.5,0,-1,0);
      for(let j=0;j<6;j++)batten(-22,j*.185,8.45-j*.47,44,.185,8.55-j*.47,0xa69f90);
      for(let j=-3;j<=3;j++)arch(j*5.2,1.12,Math.abs(j)<2?1.55:.49,3.11,9.55);
      wallTile(-8.39,14.4,1.52,16.77,15.91,3);
      for(let j=-1;j<=1;j++){
        arch(j*4.27,15.29,1.56,2.45,6.19);
        grid(j*4.27-1.14,24.41,1.56,2.28,3.79,1,1,1);
      }
      batten(-8.71,22.28,1.96,17.42,.58,.63,stone);
      colonnade(10,42.5,1.11,11.16,5.22);
      batten(-22.5,12.27,6.44,45,1.67,6.54,0xc1b09a);
      for(let j=0;j<36;j++)detail.box(-21.69+j*1.23,13.29,6.66,.33,.28,.5,ivory,true);
      batten(-22.7,13.93,6.89,45.4,.48,7.1,ivory);
      mark('GAUTENG PROVINCIAL LEGISLATURE',19.6,12.27,1.32,6.63);
    }
    function library(){
      names.add('Johannesburg City Library');
      civicBody(-4.9,0,32.2,64,22.35,3,ivory);
      basis(11.35,0,1,0);
      for(let j=0;j<12;j++)batten(-16.4,j*.18,9.9-j*.59,32.8,.18,10-j*.59,0xb5ada0);
      batten(-15.2,2.15,2.5,30.4,20.4,2.98,ivory);
      wallTile(-15.2,2.16,2.53,30.4,20.33,3);
      for(let j=-1;j<=1;j++){
        const a=j*8.75;
        arch(a,2.16,2.64,6.47,16.85,cream);
        batten(a-1.85,2.16,3.05,3.7,4.6,.52,stone);
        grid(a-1.55,2.18,3.08,3.1,4.19,14,2,1);
        batten(a-2.22,6.76,3.35,4.44,.43,.91,cream);
      }
      mark('JOHANNESBURG  CITY  LIBRARY',23.6,20.1,1.61,2.75,0,stone);
    }
    function square(){
      names.add('Beyers Naudé Square');
      slab(0,0,w,d,0,.12,0xc4916e);
      for(let j=-3;j<=3;j++){
        forms.cap(-w/2,.135,j*9+.2,w,.47,ivory);
        forms.cap(j*8,.139,d*.5,.47,d,ivory);
      }
      for(let a of [-1,1])for(let b of [-1,1]){
        slab(a*w*.26,b*21,w*.42,11,.14,.71,stone);
        slab(a*w*.26,b*21,w*.42-.53,10.6,.85,.18,0x727139);
        const nx=a*w*.26;
        for(let j=-1;j<=1;j++){
          const p=nx+j*6.5;
          detail.box(p-2.11,.14,b*12.6,4.22,.41,.59,0x9f8a77,false,true);
          detail.box(p-2.22,.55,b*12.6+.17,4.44,.14,.86,0xc5ad93,true,true);
        }
      }
      for(let a of [-1,1]){
        slab(0,a*9.25,21,3.2,.14,.44,stone);
        slab(0,a*9.25,20.4,2.61,.58,.03,0x557779);
        for(let j=-3;j<=3;j++){
          drum(j*2.93,a*9.25,.61,.74+.46*Math.cos(j*.5),.047,.072,0xbcd2d0,6);
          drum(j*2.93,a*9.25,.615,.035,.87,.51,0x91aeac,9);
        }
      }
    }
    function highCourt(){
      names.add('High Court');
      civicBody(-7.9,-2,50,58,17.5,1,0xbc9971);
      civicBody(24.6,-5,14,54,14,1,0xc3a784);
      slab(-7,-1,27,35,17.5,6,0xb89c7a);
      drum(-7,-1,23.5,1.4,13.2,13.2,0x876a51,22);
      dome(-7,-1,24.9,12.8,0x6c897c);
      basis(-7.9,27);
      for(let j=0;j<8;j++)batten(-13.4,j*.2,6.3-j*.45,26.8,.2,6.4-j*.45,stone);
      batten(-13,1.6,1.81,26,20.3,1.98,0xb39572);
      wallTile(-13,1.61,1.83,26,20.2,1,0xe2c798);
      arch(0,1.6,2,11.92,17.89,0xcdad83);
      for(const a of [-10,10]){
        for(const b of [-1,1])drum(a+b*1.42,2.45,1.6,10,.86,.67,0xd6b88c,10);
        batten(a-2.52,11.6,3.22,5.04,.84,2.18,0xad8c68);
        arch(a*1.8,2,.51,3.61,10.9,0xd3b78e);
      }
      mark('HIGH  COURT',7.92,6.59,1.06,2.31,0,0xba9e75);
    }
    function cathedral(){
      names.add('St Mary’s Cathedral');
      civicBody(0,19,66,27.8,10.9,1,stone,2);
      civicBody(0,-13,60.2,33,17.7,1,0xb7a286,2);
      // Narrow clerestory between raised stone buttresses.
      slab(0,-13,59.2,18,17.9,7.3,0xb99f7c);
      for(const a of [-1,1]){
        basis(0,-13+a*9,0,a);
        wallTile(-29.65,17.9,.017,59.3,7.3,1,0xd2b58f);
        for(let j=-4;j<=4;j++){
          arch(j*6.39,18.4,.16,2.61,5.83,0xc5b194);
          batten(j*6.39-3.3,17.7,.77,.61,7.51,1,stone);
        }
      }
      slab(0,-13,61,19,25.18,.46,0x6d6356);
      basis(-30.11,-13,-1,0);
      batten(-10,1,.8,20,24,.93,0xaf967b);
      wallTile(-10,1,.823,20,24,1,0xdcba98);
      arch(0,1,.9,9.14,18,0xcdad82);
      mark('ST MARY’S CATHEDRAL',10.6,6.23,1.19,1.23);
      batten(-.15,20.4,1.2,.3,6.6,.45,0x524a3e);
      batten(-1.9,24.17,1.21,3.8,.29,.46,0x524a3e);
    }
    function station(){
      names.add('Park Station');
      slab(0,-6,w,54.3,0,14.8,0xb6a993);
      sides(0,-6,w,54.3,(span,l,s)=>{
        wallTile(l,.1,.05,span,14.6,1);
        grid(l,1,.12,span,6.2,14,Math.round(span/2.96),2);
        grid(l,10.31,.12,span,2.04,8,Math.round(span/2.96),1);
        for(let j=l+.2;j<span/2;j+=5.95)batten(j,0,.42,.46,7.01,.56,stone);
        if(s===2){
          for(let j=l+4;j<span/2;j+=8){
            drum(j,10.15,0,4.47,.42,.4,stone,9);
            drum(j,10.15,4.47,1.94,.41,3.69,ivory,9);
          }
          batten(l,6.4,12.3,span,.37,12.6,cream);
          batten(l,6.76,1.13,span,2.57,1.23,glass);
          mark('PARK STATION',21.24,6.99,2.09,1.24);
        }
      });
      slab(0,-6,w+.94,55.1,14.8,.52,ivory);
      slab(0,-13,w*.79,37.7,15.32,2.81,0x938573);
    }
    function diagonal(){
      names.add('11 Diagonal Street');
      podium(4.61,s=>s===2?{3:'',4:''}:{});
      tower(53.2,1,43.7,64,4.61,21,5,0,0x96624c,'deco');
      tower(6.5,19.84,48.8,26.1,4.61,12,2,10,0xb88e72,'bands');
      const cx=-45,cz=-8.7;
      // Helmut Jahn's two folded mirrored faces. A narrow ridge at each
      // end splays out into two cut facets, sloping towards the roof.
      for(const s of [-1,1]){
        basis(cx,cz,s,0);
        const cuts=[[-24,0],[-18,9],[-5,18],[5,18],[18,9],[24,0]];
        const interpolate=(i,f)=>{
          const [u,a]=cuts[i];
          return [u,4.6+70.4*f,a*(1-.68*Math.max(0,(f-.55)/.45))];
        };
        for(let j=0;j<20;j++)for(let i=0;i<cuts.length-1;i++){
          const a=interpolate(i,j/20),b=interpolate(i+1,j/20),c=interpolate(i+1,(j+1)/20),e=interpolate(i,(j+1)/20);
          const vx=b[0]-a[0],vz=b[2]-a[2],vy=e[1]-a[1],z0=e[2]-a[2];
          const n=[-vy*vz,-vx*z0,vx*vy],len=Math.hypot(...n);
          windows.q(a,b,c,e,...n.map(v=>v/len),[0x72a9bd,0xb1d9e4,0x7cbece,0xf8fafa,0x9fc4e1][i],
            1024,(j%4)*128,512,128,.81,1);
          const edge=a=>[a[0],a[1]+.096,a[2]+.06];
          detail.q(a,b,edge(b),edge(a),0,0,1,0x789499);
        }
        for(let i=0;i<cuts.length-1;i++){
          const a=interpolate(i,1),b=interpolate(i+1,1);
          forms.q(a,b,[b[0],75,0],[a[0],75,0],0,1,0,slate);
        }
        forms.box(-24.14,4.61,.31,.42,72.94,.62,slate,true,true);
        forms.box(-24.04,77.55,.12,.21,2.45,.24,0xab6e46,true,true);
      }
      basis(-42.5,d/2);mark('11   DIAGONAL   STREET',16.91,3.19,1.44,.66);
    }
    function kine(){
      const [cx,cz,bw,bd,h]=plot(759858680);
      podium(4.62,s=>s===2?{5:'',6:''}:{});
      tower(-12.8,0,41.4,66,4.62,18,4,5,stone);
      tower(cx,cz,bw,bd,4.62,h-4,33,12,stone,'stone');
      slab(cx,cz,bw+.72,bd+.72,h-4,4,slate);
      basis(0,d/2);mark('KINE  CENTRE',16.94,3.18,1.54,.76,17);
    }
    const key=Math.round(x)+','+z;
    const model={
      '215,423':library,'293,423':square,'383,423':square,'478,423':cityHall,
      '573,423':cityHall,'1048,235':highCourt,'953,-141':cathedral,
      '763,-235':station,'858,-235':station,'90,329':diagonal,'1048,517':kine,
      '215,-47':metro,'293,-47':metro,'478,47':vuselela,'573,-47':usave,
      '858,47':jeppe,'1048,-47':peterhouse,'1048,47':lister,'1143,141':sun,
      '1238,141':marble,'1238,235':marble,'215,141':firstPlace,
      '293,141':bank,'383,141':bank,'293,235':bank,'383,235':bank,
    }[key];
    if(model)model();
    return {custom:!!model,height,shop,finish};
  };
}
