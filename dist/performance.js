// Select render work independently of the traffic simulation. Each row is
// [maximum pixels, DPR multiplier, shadow width, car budget, LOD distance
// multiplier, low-cost reflections]. Auto starts in a lean driving tier.
const gpu=[
  [470000,.72,768,27,1.7,true],
  [720000,.86,1024,34,1.42,true],
  [1080000,1,1536,42,1.24,true],
  [1490000,1,1536,52,1.1,false],
  [2110000,1,2048,60,1,false],
  [3420000,1,2048,65,1,false]
]
const software=[
  [148000,.65,0,12,1.4,true],
  [242000,.82,0,14,1.2,true],
  [360000,1,0,17,1,true],
  [535000,1,0,17,1,true],
  [770000,1,0,17,1,true]
]
export class FrameBudget {
  constructor(cpu=false,compact=false){
    this.cpu=cpu
    this.ceiling=compact?2:((cpu?software:gpu).length-1)
    this.tiers=cpu?software:gpu
    this.level=cpu||compact?1:2
    this.reset()
  }
  reset(){
    this.frames=0;this.seconds=0;this.slow=0;this.stable=0;this.cooldown=0
    this.skip=2;this.fps=0
  }
  settings(profile,photo=false){
    if(photo||profile==='High')return this.cpu?[1350000,1.34,0,17,1,false]:[5100000,1.34,3072,65,1,false]
    return this.tiers[profile==='Performance'?1:this.level]
  }
  sample(seconds){
    if(this.skip){this.skip--;return false}
    if(!Number.isFinite(seconds)||seconds<=0)return false
    // Account for visible stalls above the physics catch-up cap, but do
    // not let one frozen frame dominate several quality windows.
    seconds=Math.min(1,seconds)
    this.seconds+=seconds;this.frames++
    if(seconds>(this.cpu?.055:.032))this.slow++
    if(this.seconds<1.15)return false
    const fps=this.fps=this.frames/this.seconds,stutter=this.slow/this.frames
    this.frames=this.slow=this.seconds=0
    if(this.cooldown>0)this.cooldown--
    const dip=fps<(this.cpu?19:44)||stutter>.24
    const spare=fps>=(this.cpu?27:55)&&stutter<.045
    this.stable=spare?this.stable+1:0
    // React quickly during the peak. Only add detail after four fast
    // windows. Wait longer before retrying a tier which just ran slowly.
    if(dip&&this.level>0){
      this.level=Math.max(0,this.level-(fps<(this.cpu?11:25)?2:1))
      this.cooldown=10
    }else if(this.stable>=4&&!this.cooldown&&this.level<this.ceiling){
      this.level++
    }else return false
    this.stable=0;this.skip=2
    return true
  }
}
