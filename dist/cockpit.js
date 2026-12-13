import {compact} from './device.js'
import {estimatedRPM} from './motor.js'
// Driver's eye view. The vinyl mouldings, dials and windscreen are cached.
// Only the instruments and steering wheel have to move on each frame.
export function createCockpit(canvas) {
  const ctx=canvas.getContext('2d'),pi=Math.PI;
  let c,W,H,scale,ox,dpr,glass,wheel,grain,lastV,lastSteer,lastRPM;
  const rect=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h)};
  function gradient(g,cols){
    cols.forEach((col,i)=>Array.isArray(col)?g.addColorStop(...col):g.addColorStop(i/(cols.length-1),col));
    return g;
  }
  const grad=(x,y,a,b,...colors)=>gradient(c.createLinearGradient(x,y,a,b),colors);
  const vert=(y,b,...colors)=>grad(0,y,0,b,...colors);
  const radial=(x,y,a,b,...colors)=>gradient(c.createRadialGradient(x,y,a,x,y,b),colors);
  function path(nodes,fill,stroke,w=1){
    c.beginPath();
    for(let i=0;i<nodes.length;i++){
      let p=nodes[i];
      if(!i)c.moveTo(...p);
      else if(p.length===6)c.bezierCurveTo(...p);
      else if(p.length===4)c.quadraticCurveTo(...p);
      else c.lineTo(...p);
    }
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
  }
  function disc(x,y,r,fill,stroke,w=1){
    c.beginPath();c.arc(x,y,r,0,2*pi);
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}
  }
  const round=(x,y,w,h,r,col)=>{
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=col;c.fill();
  };
  function speckle(strength){
    c.save();c.clip();c.globalAlpha=strength;
    c.fillStyle=grain;c.fillRect(-W,-1000,2*W,2200);c.restore();
  }
  function texture(){
    let a=document.createElement('canvas');a.width=a.height=192;
    const b=a.getContext('2d'),im=b.createImageData(192,192);
    let seed=777;
    for(let i=0;i<im.data.length;i+=4){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      im.data[i]=im.data[i+1]=im.data[i+2]=seed>>>24;im.data[i+3]=255;
    }
    b.putImageData(im,0,0);return c.createPattern(a,'repeat');
  }
  function wiper(x,y,w,tilt){
    c.save();c.translate(x,y);c.rotate(tilt);
    const blade=[[-w*.95,0],[-w*.6,-8,-w*.18,-5],[0,-3],[0,1],[-w*.16,0,-w*.58,-3,-w*.95,4]];
    path(blade,vert(-7,3,'#555758','#090b0e','#0b1014'));
    path([[-w*.92,.5],[-w*.61,-7,-w*.27,-4]],null,'#91969a',.87);
    path([[-w*.74,-1],[-w*.65,-7],[-w*.37,-7],[-w*.31,-2]],null,'#161a1d',3.2);
    round(-w*.53,-10,31,10,2,vert(-10,0,'#45494c','#161a1b','#0a0b0e'));
    path([[-w*.49,-5],[-w*.25,-3,w*.22,22],[w*.195,29],[-w*.12,7,-w*.49,.7]],'#17191a');
    path([[-w*.48,-5],[-w*.21,-2,w*.22,22]],null,'#656565',1.15);
    c.restore();
  }
  function vents(x,y,w,h,count){
    round(x-2,y-2,w+4,h+6,13,vert(y,y+h,'#131518','#706e6c'));
    round(x,y,w,h,11,vert(y,y+h,'#55585a','#222327'));
    round(x+3,y+3,w-6,h-6,9,'#090b0d');
    for(let i=1;i<=count;i++) {
      const top=y+2+(h-8)*i/(count+1);
      round(x+6,top,w-12,5,2,vert(top,top+5,'#565b5d','#22262b','#121317'));
    }
    round(x+w*.48-13,y+h*.46,32,9,3,vert(y+h*.46,y+h*.46+9,'#777b7d','#4a4d50','#111316'));
  }
  function marker(v,max){
    return .78*pi+v/max*1.44*pi;
  }
  function dial(x,y,r,max,step,title) {
    c.save();c.translate(x,y);
    disc(0,0,r+7,'#030405','#2e3134',2);
    disc(0,0,r+4,grad(-r*.48,-r,r*.38,r,'#353a40','#9da1a7','#24272b','#74787d','#303437'));
    disc(0,0,r+1,'#101217','#07080a',1);
    disc(0,0,r,radial(0,-r*.19,0,r,'#232833','#0b0e12','#111820'));
    disc(0,0,r*.625,radial(0,0,0,r*.625,'#22252a','#101215'),'#1c232d',1);
    c.textAlign='center';c.textBaseline='middle';
    c.font='600 '+(r*.166)+'px Arial, sans-serif';
    const sub=max===8?5:4;
    for(let i=0;i<=max/step*sub;i++){
      let v=i*step/sub,a=marker(v,max),x=Math.cos(a),y=Math.sin(a),len=i%sub===0?.824:.887;
      const col=max===8&&v>=6?'#fe633f':v===120?'#ffb544':'#dde9eb';
      path([[x*r*len,y*r*len],[x*r*.944,y*r*.944]],null,col,i%sub?1.05:2.18);
      if(i%sub===0){c.fillStyle=col;c.fillText(String(v),x*r*.694,y*r*.694);}
    }
    c.font='500 '+(r*.117)+'px Arial, sans-serif';
    c.fillStyle='#d0d7d8';c.fillText(title,0,r*.344);
    c.restore();
  }
  function backdrop(){
    const left=-ox,right=W-ox;
    // Tinted upper section and side seals, viewed obliquely from the right seat.
    rect(left,0,W,H,vert(0,H*.22,'#06213085','#14344928','#20364200'));
    for(const sign of [-1,1]) {
      c.save();c.translate(sign<0?left:right,0);c.scale(-sign,1);
      let width=W*(sign===1?.071:.045);
      rect(0,0,width*1.46,H,grad(0,0,width*1.46,0,'#171a224d','#171a2200'));
      path([[0,0],[width,0],[width*.76,H*.21,width*.1,H-294,width*.215,H-234],[width*.31,H-160],[0,H-160]],
        grad(0,0,width,0,'#3c3936','#27282a','#101214','#181b1d'),'#0c0d0f',2.6);
      path([[width-6,0],[width*.76-6,H*.21,width*.1-6,H-294,width*.215-6,H-234]],null,'#66605a',1.4);
      c.restore();
    }
    // Small licensing disc behind the glass.
    c.save();c.translate(right-66,H-260);c.rotate(.105);
    disc(0,0,29,'#d4ccc1c4','#382f2b72',1.4);
    disc(0,0,25.6,'#d5d4bb','#a8a792',1.3);
    for(let j=0;j<4;j++) {
      rect(-16,1+j*2.7,31-j*1.6,1,'#77796a');
    }
    for(let j=0;j<21;j++)rect(j*1.1-11.5,13,.3+(j%3)*.24,3.7,'#4c4d41');
    rect(-13,-16,26,7,'#a12e22');rect(-13,-9,26,7,'#273974');
    path([[-13,-16],[-2,-11],[13,-11],[13,-7],[-2,-7],[-13,-2]],'#177459','#eeeada',.8);
    path([[-13,-14],[-5,-9],[-13,-4]],'#191c18','#e3ac35',.8);
    c.restore();
    const edge=[[left,H-245],[left+W*.066,H-186,-W*.25,H-193,0,H-185],
      [W*.22,H-182,right-44,H-200,right,H-241]];
    path([...edge,[right,H],[left,H]],'#111519','#393831',4);
    wiper(-W*.18,H-203,W*.323,.011);
    wiper(W*.187,H-204,W*.293,.009);
    // Padded dash with warm window light and cooler shadow on the fascia.
    const line=[[left,H-209],[left+W*.112,H-187,-W*.183,H-185,0,H-185],[W*.171,H-184,right-64,H-187,right,H-221]];
    path([...line,[right,H],[left,H]],vert(H-205,H-52,'#22252a','#5e5b55','#434548','#15181d','#282b2f'));
    speckle(.063);
    path([[left,H-195],[left+W*.17,H-141,-W*.27,H-175,-W*.12,H-154]],null,'#aaa28e51',1.4);
    const l2=[[left,H-131],[left+W*.15,H-123,-W*.214,H-142,-W*.1,H-130],[W*.14,H-112,right-38,H-168,right,H-158]];
    path([...l2,[right,H],[left,H]],vert(H-153,H+2,'#34363b','#17191c','#212227','#191b1f'),'#15191b',3);
    speckle(.045);
    path(l2,null,'#767575',1);
    for(const side of [-1,1]) {
      c.save();c.scale(side,1);
      const end=side===1?right:-left;
      const x=end*.67,y=H-169,w=Math.min(end*.38,313);
      c.transform(1,-.03,-.37,1,.37*y,.03*x);
      round(x-w*.52,y,w,10,4,'#22252a');
      for(let i=0;i<w-5;i+=6)rect(x-w*.52+2+i,y+1,2.5,7,'#444549');
      c.restore();
    }
    // Central stack and air outlets to the driver's left.
    c.save();c.translate(-420,H-111);c.rotate(.019);
    round(-176,-15,350,222,22,grad(-175,0,172,0,'#0e1014','#494c4e','#292b30','#1a1f22','#606468','#15171b'));
    round(-151,-6,306,211,20,'#171a1e');
    vents(-143,3,122,70,5);vents(22,3,122,70,5);
    round(-15,16,30,40,6,vert(17,55,'#535659','#1f2326'));
    path([[-8,42],[0,28],[8,42],[-8,42]],null,'#df5945',2);
    round(-138,89,276,80,6,'#0b0c0d');
    round(-91,96,187,68,3,'#1a2932');
    c.restore();
    if(right>386)vents(Math.min(right-165,347),H-126,134,81,6);

    // Cluster hood and inset brushed metal surround.
    c.save();c.translate(0,H);
    const hood=[[-264,8],[-253,-68,-249,-150,-212,-179],[-178,-209,-116,-215,-25,-215],[95,-216,174,-210,213,-182],[242,-157,252,-99,267,8]];
    path(hood,vert(-215,-55,'#77736e','#454549','#292c30','#131519','#14161b'),'#25272b',1.7);
    speckle(.063);
    path([[-252,-4],[-243,-92,-237,-146,-203,-172],[-173,-196,-104,-202,0,-202],[128,-202,185,-195,211,-162],[240,-126,247,-47,252,5]],vert(-204,-69,'#434649','#15171a','#090b0e'),'#656568',1.5);
    path([[-226,8],[-222,-90,-209,-147,-187,-162],[-150,-184,-99,-184,0,-184],[123,-184,184,-177,198,-150],[215,-128,224,-40,226,8]],'#07090b','#13171b',5);
    dial(-99,-85,72,8,1,'×1000 r/min');
    dial(96,-88,78,180,20,'km/h');
    // Narrow backlit display and a stepped fuel gauge.
    round(-19,-127,30,62,4,'#1a1b1f');
    round(-17,-125,26,58,3,vert(-125,-67,'#100f10','#29251f'));
    for(let i=0;i<6;i++)rect(-14+i*3.5,-79-i*.77,2.6,4+i*.77,'#dfa857');
    // Stalks and hub carrier
    for(const s of [-1,1]){
      c.save();c.scale(s*.9,1);c.rotate(-.125);
      round(181,-11,156,23,10,vert(-11,13,'#5f6061','#2a2b2f','#0e1012','#15171b'));
      round(298,-18,68,35,9,vert(-18,17,'#595a5b','#24272c','#0e1014','#181a20'));
      for(let j=1;j<=7;j++)rect(297+j*2.6,-15,1.3,29,'#101216');
      for(let j=0;j<3;j++)rect(325+j*6,-7,2.6,4+j*1.7,'#d5d8d6');
      c.restore();
    }
    c.restore();
  }
  function steering(){
    // Wheel centred just below the lower frame. Cache stitching and spokes
    // separately so leather texture and the centre stripe rotate together.
    for(const dir of [-1,1]){
      c.save();c.scale(dir,1);
      path([[85,-46],[129,-66,205,-72,278,-71],[281,18],[191,2,149,12,76,50]],vert(-70,53,'#393b40','#1f2124','#0f1014','#282a2c'),'#0d1013',3);
      path([[108,-35],[150,-53,202,-57,244,-55],[231,-35],[161,-21],[124,5]],grad(118,-54,224,0,'#afb1b2','#494d52','#24272c','#797e80'));
      path([[134,-33],[208,-48],[216,-20],[155,-7]],'#141619','#32373d',2.2);
      for(let i=0;i<3;i++)round(153+i*17,-31-i*2,13,13,3,vert(-38,-15,'#484b4d','#191b20'));
      c.restore();
    }
    path([[-48,90],[-24,268],[24,268],[48,90]],vert(82,266,'#141619','#55595a','#1e2023'));
    disc(0,0,110,radial(-17,-76,10,174,'#34373a','#1d2025','#121418'),'#101214',2.1);
    speckle(.047);
    disc(0,0,100,null,'#16181a',2.4);
    const rim=radial(0,0,241,304,'#08090a','#101215','#26272b','#323335','#282a2e','#111317','#08090b');
    disc(0,0,273,null,rim,62);
    c.beginPath();c.arc(0,0,303,0,2*pi);c.arc(0,0,243,0,2*pi,true);speckle(.064);
    c.save();
    c.setLineDash([5,3]);disc(0,0,251,null,'#0b0c0e',3.5);disc(0,0,251,null,'#706858',1.3);
    c.restore();
    for(let i=0;i<4;i++){
      c.rotate(pi*.5);
      for(let side of [-1,1]){
        c.save();c.rotate(side*.524);
        path([[-4,-243],[-1,-264,2,-299,7,-302]],null,'#111014',3);
        path([[-2,-243],[1,-264,4,-299,9,-302]],null,'#45454a',1);
        c.restore();
      }
    }
    path([[-5,-303],[5,-303],[5,-243],[-5,-243]],vert(-303,-243,'#8c5a18','#e7a641','#dc8d33','#6d441e'));
  }
  function needle(x,y,r,a) {
    c.save();c.translate(x,y);c.rotate(a);
    path([[-11,-3],[r,-.7],[r,1.1],[-11,3]],'#ff4527','#e6351d',1);
    path([[9,-.9],[r,-.55]],null,'#ffc490',1);
    disc(0,0,7.8,radial(-1,-2,1,8,'#373c43','#191d20','#08090a'),'#575a61',1.4);
    c.restore();
  }
  function setup(w,h,d) {
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    dpr=d;
    scale=Math.min(canvas.height/1000,canvas.width/780);
    W=canvas.width/scale;H=canvas.height/scale;
    ox=W*(W<1160?.525:.58);
    glass=document.createElement('canvas');
    glass.width=canvas.width;glass.height=canvas.height;
    c=glass.getContext('2d');c.scale(scale,scale);c.translate(ox,0);grain=texture();backdrop();
    wheel=document.createElement('canvas');wheel.width=wheel.height=Math.ceil(622*scale);
    c=wheel.getContext('2d');c.translate(wheel.width*.5,wheel.height*.5);c.scale(scale,scale);steering();
    c=ctx;
    c.drawImage(glass,0,0);
  }
  return function draw(p,width,height,rpm){
    if(!width||!height)return;
    // Match the engine through shifts, including clutch slip. Ignore
    // tiny idle fluctuations below one pixel on the cached instrument.
    const revs=Number.isFinite(rpm)?rpm:estimatedRPM(p.kind,p.v,p.throttle);
    const d=Math.min(compact?1.25:1.75,globalThis.devicePixelRatio||1);
    if(!glass||canvas.width!==Math.round(width*d)||canvas.height!==Math.round(height*d)||d!==dpr)setup(width,height,d);
    else if(p.v===lastV&&p.steer===lastSteer&&Math.abs(revs-lastRPM)<32)return;
    lastV=p.v;lastSteer=p.steer;lastRPM=revs;
    // Repaint the small moving area over the cached windscreen.
    const x=Math.floor((ox-322)*scale),y=Math.floor((H-271)*scale);
    const w=Math.ceil(644*scale),h=canvas.height-y;
    c.clearRect(x,y,w,h);c.drawImage(glass,x,y,w,h,x,y,w,h);
    const speed=Math.abs(p.v)*3.6,steer=p.steer||0;
    c.save();c.scale(scale,scale);c.translate(ox,H);
    needle(-99,-85,61,marker(revs,8000));
    needle(96,-88,68,marker(Math.min(180,speed),180));
    c.font='bold 17px Arial,sans-serif';c.textAlign='center';
    c.fillStyle=p.v<-.15?'#ff7b4b':'#f7ca88';
    c.fillText(p.v<-.15?'R':speed<.5?'N':'D',-4,-98);
    c.translate(0,60);
    c.save();c.rotate(steer*1.16);
    c.drawImage(wheel,-311,-311,622,622);c.restore();
    // Reflected daylight stays fixed against the rotating leather.
    disc(0,0,273,null,grad(-295,-35,284,-103,'#00000066','#00000009','#ffd69c14','#110e0b33'),61);
    disc(0,0,301,null,grad(-288,0,288,0,'#252326','#aaa59b','#777770','#242326'),1.6);
    c.restore();
  };
}
