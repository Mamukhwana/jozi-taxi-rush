// Single compositor-friendly layer; never sits above cockpit or HUD.
export function weatherLayer(canvas){
  const style=document.createElement('style')
  style.textContent=`
    #weather-rain{position:absolute;inset:0;overflow:hidden;pointer-events:none;opacity:0}
    body:not(.play) #weather-rain{display:none}
    #weather-rain::after{content:'';position:absolute;inset:-40px;
      background:repeating-linear-gradient(108deg,transparent 0 24px,#b8d0e46b 25px,transparent 26px 36px);
      mask-image:linear-gradient(transparent,#000 35%,#000 70%,transparent);
      animation:weather-rain-drift .36s linear infinite;animation-play-state:paused}
    #weather-rain.active::after{animation-play-state:running}
    @keyframes weather-rain-drift{to{transform:translate(-37.85px,0)}}
    @media(prefers-reduced-motion:reduce){#weather-rain::after{animation:none}}
  `
  document.head.append(style)
  const layer=document.createElement('div')
  layer.id='weather-rain';layer.setAttribute('aria-hidden','true');canvas.after(layer)
  let prev=-1
  return (frame,enabled)=>{
    const amount=enabled?Math.round((frame?.rainMotion??0)*42):0
    if(amount===prev)return
    prev=amount
    layer.style.opacity=String(amount/100)
    layer.classList.toggle('active',amount>0)
  }
}
