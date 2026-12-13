// Keep the garage identifiers on the bonnet and hatch when a minibus
// becomes the active vehicle. Other drivers still use the fleet atlas.
export const busPlates=Object.freeze({
  taxi:'HS 73 FZ',commuter:'BK 73 YZ',hiacegl:'HN 36 FP',quantumgl:'KB 72 VG',
  quantumvx:'KZ 76 BG',impendulo:'JK 82 XT',inyathi:'HX 73 BC',siyaya:'KZ 56 FG'
})
const ids=Object.keys(busPlates)
export const plateSlot=id=>ids.indexOf(id)
export const plateNumbers=Object.values(busPlates)

// Draw once in a 256 × 64 pixel cell. The small crest and reflective
// rim are included in the print, so they cost no additional material.
export function printGP(c,reg){
  c.fillStyle='#141b24';c.fillRect(0,0,256,64)
  c.fillStyle='#17335a';c.fillRect(4,3,248,58)
  const g=c.createLinearGradient(0,4,0,59)
  g.addColorStop(0,'#b2b9c0');g.addColorStop(.18,'#f7f7f3');g.addColorStop(1,'#dbe0eb')
  c.fillStyle=g;c.fillRect(7,6,242,52)
  c.font='bold 46px Arial, sans-serif';c.textAlign='center'
  c.strokeStyle='#0c2447';c.lineWidth=.7
  c.strokeText(reg,83,48,137);c.strokeText('GP',218,48,47)
  c.fillStyle='#0b2448';c.fillText(reg,83,48,137);c.fillText('GP',218,48,47)
  c.fillStyle='#9c7528';c.beginPath()
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12,r=(i%2)?9:14
    c.lineTo(174+r*Math.sin(a),28+r*Math.cos(a))
  }
  c.fill();c.fillStyle='#37567c';c.fillRect(170,23,8,11)
  c.font='bold 7px Arial, sans-serif';c.fillStyle='#222831';c.fillText('GAUTENG',174,49,35)
  c.fillStyle='#686d78'
  for(const k of [10,243])for(const j of [9,53])c.fillRect(k,j,2,2)
}
