const sharp=require('sharp')
const w=1250,h=1500,dm=5000/w
const map=Buffer.alloc(w*h*3),z=new Float32Array(w*h)
const band=(x,a,k=12)=>Math.exp(-(((x-a)/k)**2))
const ramp=(x,l,h)=>Math.min(1,Math.max(0,(x-l)/(h-l)))
function height(X,Y){
 if(Y<4000){
   const y=Y%2000
   if(y>1800||X<80||X>4820)return 0
   let v=0
   const x=X-2450
   v+=6*band(y,780,660)*ramp(y,50,174)
   v+=3*band(y,158,9)-2*band(y,178,12)
   v+=3*band(y,848,24)-1.9*band(y,872,10)
   v-=3*band(y,1094,16)
   v+=1.1*band(y,1008,26)
   v+=2.2*band(y,1390,14)
   v-=2.0*band(y,1660,16)
   v-=4.5*band(X,1510,11)*ramp(y,144,172)
   v-=3.0*band(X,1462,12)*ramp(y,1490,1158)*ramp(y,150,170)
   if(Y<2000){
    v-=4*band(X,2766,12)*ramp(y,144,193)
    v-=6*band(X,1663,52)*band(y,940,95)
   }
   v-=4.8*band(X,1286,82)*band(y,902,41)
   for(const axle of [-1334,1161]){
     const a=Math.abs(x-axle),r=Math.hypot(Math.max(0,a-92),Math.max(0,1630-y))
     v+=6*band(r,332,36)
     v-=3*band(r,361,22)
     v+=2*band(r,322,9)
   }
   v-=5.4*band(X,4380,420)*ramp(y,200,870)
   return v
 }
 if(Y>5730||X>3820)return 0
 const rear=X>1920,x=Math.abs(X-(rear?2900:980)),y=5980-Y
 let v=2.2*band(y,359,68)-1.9*band(y,504,10)
 if(!rear){
   v+=6*band(x,527,211)*band(y,711,104)-3*band(x,727,10)*band(y,711,142)
   v-=3*band(x,629+(y-852)*.13,10)*ramp(y,810,894)*ramp(y,1211,1122)
   v-=3*band(y,855,14)
   v+=4*band(y,1029,200)
   v-=3*band(y,1156,14)
 }else{
   v-=4*band(x,690,10)*ramp(y,465,530)
   v+=1.5*band(y,955,14)
   v+=4*band(y,390,94)
   v-=4*band(y,539,14)
 }
 return v
}
for(let j=0;j<h;j++)for(let i=0;i<w;i++)z[i+j*w]=height((i+.5)*dm,(j+.5)*dm)
for(let j=0;j<h;j++)for(let i=0;i<w;i++){
 const k=j*w+i,X=(i?z[k-1]-z[k+1]:0)/(2*dm),Y=(j>0&&j<h-1?z[k+w]-z[k-w]:0)/(2*dm)
 const l=127.5/Math.sqrt(1+X*X+Y*Y)
 map[k*3]=Math.round(127.5+X*l)
 map[k*3+1]=Math.round(127.5+Y*l)
 map[k*3+2]=Math.round(127.5+l)
}
sharp(map,{raw:{width:w,height:h,channels:3}}).webp({lossless:true}).toFile('dist/classic-relief.webp').then(console.log)
