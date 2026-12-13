const sharp=require('sharp')
const W=1536,H=620,img=new Uint8Array(W*H*3)
const g=(v,w)=>Math.exp(-(v*v)/(w*w)),s=x=>.5+.5*Math.tanh(x)
function panel(x,y){
 // Values in millimetres. Stamped fender, lower swage, upper reveal and roof channel.
 let ar=Math.hypot(Math.min(Math.abs(x-1245),Math.abs(x-4355)),Math.min(0,y-1973))
 let base=s((ar-604)/41)
 let fender=10*(1-s((ar-556)/27))-1.75*g(ar-586,18)
 let edge=5.5*g(y-1760,69)+2.65*g(y-1752,22)-3.4*g(y-1728,31)
 let lower=3*g(y-2011,17)-5*s((y-2039)/8)
 let upper=2.35*g(y-1196,43)-1.86*g(y-1214,17)
 let crown=10*g(y-1477,388)+4.2*g(x-2494,2077)
 let roof=3.5*g(y-357,80)-2.2*g(y-288,11)
 return base*edge+lower+upper+roof+crown+fender
}
for(let j=0;j<H;j++)for(let i=0;i<W;i++){
 const x=(i+.5)*5500/W,y=(j+.5)*2220/H
 const v=[panel(x-2,y)-panel(x+2,y),panel(x,y+2)-panel(x,y-2),4],mag=Math.hypot(...v)
 for(let k=0;k<3;k++)img[(j*W+i)*3+k]=Math.round(127.5*(1+v[k]/mag))
}
sharp(img,{raw:{width:W,height:H,channels:3}}).webp({lossless:true,effort:4}).toFile(''+require('node:path').resolve(__dirname,'../dist')+'/side-relief.webp').then(console.log)
