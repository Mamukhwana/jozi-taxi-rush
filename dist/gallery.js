// Map save-game IDs to the approved garage catalogue. The four quadrants
// are ordered left to right, then top to bottom. Only the current vehicle's
// sheet is requested, and only if the player explicitly chooses Concept.
export const catalogue=Object.freeze({
  taxi:'A',commuter:'B',hiacegl:'C',quantumgl:'D',quantumvx:'E',
  impendulo:'F',inyathi:'G',siyaya:'H'
})
const rimOrder=['factory','mesh','sport','dish']
const options=names=>Object.entries(names).map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('')

export function garageLayout(rims,heights){
  const wheels=rimOrder.map((key,n)=>`<button data-rim="${key}" aria-pressed="false">
    <i aria-hidden="true" style="background-position:${n%2*100}% ${n>1?100:0}%"></i>${rims[key]}</button>`).join('')
  return `<div class="fleet-tabs">
      <button id="minibuses" aria-pressed="true">Taxis</button>
      <button id="otherCars" aria-pressed="false">Traffic models</button>
      <div id="lookSwitch" role="group" aria-label="Preview type">
        <output id="lookCode" aria-label="Design code"></output>
        <button id="showModel" aria-pressed="true">3D</button>
        <button id="showConcept" aria-pressed="false">Concept</button>
      </div>
    </div>
    <div class="fleet-view">
      <div class="fleet-preview">
        <div class="stage">
          <canvas id="turntable" tabindex="0" aria-label="3D vehicle preview. Drag or use arrow keys to rotate and tilt. Home resets the view."></canvas>
          <div id="spinHint">Loading vehicles…</div>
          <div id="conceptView" hidden><div id="lookFrame"><img id="lookPhoto" draggable="false" decoding="async" alt=""></div></div>
        </div>
        <div class="angles" id="lookAngles" role="group" aria-label="Vehicle views">
          <button data-angle="-2.48" aria-pressed="true">Front ¾</button><button data-angle="3.14159265">Front</button>
          <button data-angle="-1.57079633">Left</button><button data-angle="1.57079633">Right</button>
          <button data-angle="0">Rear</button><button data-angle=".78">Rear ¾</button>
        </div>
        <div id="lookNote" role="status" hidden></div>
        <div id="rimChoices" role="group" aria-label="Rims">${wheels}</div>
      </div>
      <div class="fleet-picker">
        <div id="models" role="group" aria-label="Taxi models"></div>
        <div id="fitments">
          <select id="rims" aria-label="Rims" hidden>${options(rims)}</select>
          <label>Suspension<select id="suspension">${options(heights)}</select></label>
        </div>
      </div>
    </div>`
}

export function installGallery(panel,taxis,rims){
  const get=id=>panel.querySelector('#'+id)
  const photo=get('lookPhoto'),note=get('lookNote'),frame=get('lookFrame'),view=get('conceptView')
  const buttons=get('rimChoices').querySelectorAll('[data-rim]')
  let concept=false,kind,rim
  function paint(){
    const letter=catalogue[kind],index=Math.max(0,rimOrder.indexOf(rim))
    const visible=!!letter&&concept
    get('lookSwitch').hidden=get('rimChoices').hidden=!letter
    get('showConcept').setAttribute('aria-pressed',String(visible))
    get('showModel').setAttribute('aria-pressed',String(!visible))
    get('turntable').hidden=get('spinHint').hidden=get('lookAngles').hidden=visible
    view.hidden=note.hidden=!visible
    if(!letter)return
    get('lookCode').value=letter+'0'+(index+1)
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)))
    if(!visible)return
    photo.alt=taxis[kind]+' · '+rims[rimOrder[index]]+' · Concept at factory ride height'
    frame.style.setProperty('--x',index%2?'-101.35%':'-.45%')
    frame.style.setProperty('--y',index>=2?'-101.35%':'-.45%')
    const file='look-'+letter.toLowerCase()+'.webp'
    view.style.backgroundPosition=(index%2*100)+'% '+(index>1?100:0)+'%'
    if(photo.getAttribute('src')===file)return
    photo.hidden=true
    view.style.backgroundImage='url('+file+')'
    note.textContent='Loading concept…'
    photo.onload=()=>{
      photo.hidden=false
      note.textContent='Concept at factory ride height · Check suspension in 3D'
    }
    photo.onerror=()=>{
      photo.onerror=null
      photo.removeAttribute('src')
      view.style.backgroundImage='none'
      note.textContent='Concept unavailable. Switch to 3D to view this taxi.'
    }
    photo.src=file
  }
  buttons.forEach(button=>button.onclick=()=>{
    const control=get('rims')
    control.value=button.dataset.rim
    control.dispatchEvent(new Event('change',{bubbles:true}))
  })
  get('showConcept').onclick=()=>{concept=true;paint()}
  get('showModel').onclick=()=>{concept=false;paint()}
  return (type,wheel)=>{kind=type;rim=wheel;paint()}
}
