// Offline camera-to-panel calibration. Run with sharp installed, passing
// the approved A,B,C,D,E,F concept sheets (1536 x 1024) as arguments.
// Each sample is [height mm, centre X/Y, outer shoulder X/Y] in the
// front-left quarter view. Work from the near half to avoid foreshortening.
const sharp=require('sharp')
const path=require('node:path')
const frames=[
  // Ses'fikile, textured black bumper and small horizontal grille.
  {rows:[[235,133,429,313,434],[320,133,414,314,421],[496,136,381,316,387],[658,137,347,316,351],[762,137,322,315,319],[927,138,284,315,286],[1046,139,272,314,257],[1160,148,245,315,234],[1350,168,205,315,201]],
   plate:[.29,.50,0x151619],gain:1.09,span:[.54,.55,.74,.75]},
  // Commuter, floating chrome, body-colour bumper.
  {rows:[[235,108,410,277,417],[321,110,397,276,407],[492,113,367,276,372],[648,117,339,276,341],[762,119,311,275,309],[963,120,268,274,263],[1063,121,259,274,246],[1160,131,234,275,227],[1350,146,208,277,201]],
   plate:[.313,.495,0xe0dace],gain:1.10,span:[.5,.5,.78,.77]},
  // Hiace GL, chrome bar and circular fog lamps.
  {rows:[[235,120,423,294,426],[318,123,408,294,415],[478,126,378,294,383],[627,129,354,294,358],[764,132,328,294,321],[971,135,286,294,275],[1060,136,276,294,257],[1160,146,248,292,233],[1350,164,222,298,214]],
   plate:[.30,.49,0x92939a],gain:1.14,span:[.51,.52,.77,.76]},
  // Quantum GL, long bonnet, swept lamps, tall recesses.
  {rows:[[235,88,415,255,421],[314,88,401,256,410],[447,89,373,257,384],[605,90,346,261,350],[775,91,310,261,301],[907,91,289,266,271],[988,92,274,285,240],[1078,97,259,292,226],[1190,126,236,313,215],[1350,195,216,344,208]],
   plate:[.442,.61,0x151618],gain:1.06,span:[.525,.51,.8,.795]},
  // VX, broad chrome ribs, lower ride silhouette and graphite pearl.
  {rows:[[235,104,413,312,422],[309,105,397,313,408],[458,108,368,315,378],[612,109,333,316,349],[793,111,294,320,280],[910,113,270,324,249],[1017,114,234,333,205],[1090,121,218,339,194],[1200,153,200,342,180],[1350,211,183,369,172]],
   plate:[.447,.619,0x212023],gain:1.05,span:[.52,.50,.79,.8]},
  // Impendulo, tall chrome V surround, oversized lamps.
  {rows:[[235,125,394,302,390],[312,126,377,302,383],[494,126,345,303,349],[665,127,316,303,315],[779,127,310,303,286],[894,127,283,303,261],[1037,129,256,304,233],[1170,140,230,305,218],[1350,168,199,315,191]],
   plate:[.316,.493,0x232427],gain:1.11,span:[.485,.46,.772,.77]}
]
const w=1024,h=600,clamp=x=>Math.min(1,Math.max(0,x)),mix=(x,y,t)=>x+(y-x)*t
async function project(frame,file){
  const {rows,plate,gain,span:[x1,a,x2,b]}=frame
  const pixels=await sharp(file).removeAlpha().raw().toBuffer()
  const tile=Buffer.alloc(w*h*3)
  for(let j=0;j<h;j++){
    const y=1350-(j+.5)*1115/h,i=rows.findIndex(k=>k[0]>=y),lo=rows[i-1],hi=rows[i]
    const [,x0,y0,x3,y3]=lo.map((v,k)=>mix(v,hi[k],(y-lo[0])/(hi[0]-lo[0])))
    for(let n=0;n<w;n++){
      const u=Math.min(1,Math.abs((n+.5)/w-.5)*2.10/.94)
      // Unroll the rounded bumper return and shoulder. Maintain scale
      // across the centre badge and compensate the receding lamp lens.
      const f=u<x1?u*a/x1:u<x2?mix(a,b,(u-x1)/(x2-x1)):mix(b,1,(u-x2)/(1-x2))
      const x=mix(x0,x3,f),v=mix(y0,y3,f*f)
      const k=3*(Math.floor(x)+1536*Math.floor(v)),tx=x%1,ty=v%1
      for(let c=0;c<3;c++){
        let sample=d=>mix(pixels[k+c+d],pixels[k+c+3+d],tx)
        let src=mix(sample(0),sample(4608),ty)
        // Resample the adjacent slat behind the lettering, allowing
        // the raised, undistorted metal badge to catch the scene light.
        const emblem=[963,1061,1061,981,958][frames.indexOf(frame)]
        if(emblem&&Math.abs(y-emblem)<110&&u<.112){
          const edge=Math.round(mix(x0,x3,.118))
          const hide=clamp((.105-u)*65)*clamp((97-Math.abs(y-emblem))/9)
          src=mix(src,pixels[3*(Math.floor(v)*1536+edge)+c],hide)
        }
        if(frames.indexOf(frame)===3&&u>.89&&y>1135)src=[232,231,232][c]
        if(frames.indexOf(frame)===3&&u>.928&&y>816&&y<890)src=[230,228,227][c]
        const mask=clamp((.328-u)*50)*clamp((y-plate[0]*1000)*.12)*clamp((plate[1]*1000-y)*.12)
        src=mix(src,(plate[2]>>(16-8*c))&255,mask)
        const level=src*(1+(gain-1)*clamp((src-20)/132))
        tile[(j*w+n)*3+c]=Math.min(255,Math.round(level))
      }
    }
  }
  return tile
}
;(async()=>{
  const tiles=await Promise.all(frames.map(async(f,i)=>({input:await project(f,process.argv[i+2]),
    raw:{width:w,height:h,channels:3},left:(i%2)*w,top:(i>>1)*h})))
  await sharp({create:{width:w*2,height:h*3,channels:3,background:'black'}}).composite(tiles)
    .webp({quality:94,effort:6}).toFile(path.resolve(__dirname,'../dist/fascias.webp'))
})()
